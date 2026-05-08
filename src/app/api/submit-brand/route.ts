import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type Payload = {
  brandName: string;
  url: string;
};

type ResearchPayload = {
  session_id: string;
  brand_name: string;
  brand_url: string;
};

const isValidUrl = (value: string) => {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
};

const WEBHOOK_STEPS: Array<{ test: string; prod: string }> = [
  {
    test: "http://localhost:5678/webhook-test/meta-ads-analyzer",
    prod: "http://localhost:5678/webhook/meta-ads-analyzer",
  },
  {
    test: "http://localhost:5678/webhook-test/reddit-analyzer",
    prod: "http://localhost:5678/webhook/reddit-analyzer",
  },
  {
    test: "http://localhost:5678/webhook-test/amazon-trustpilot-analyzer",
    prod: "http://localhost:5678/webhook/amazon-trustpilot-analyzer",
  },
  {
    test: "http://localhost:5678/webhook-test/brand-research",
    prod: "http://localhost:5678/webhook/brand-research",
  },
];

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
const THREE_STEPS_TIMEOUT_MS = 5 * 60 * 1000;
const POLL_INTERVAL_MS = 5000;

const sendToWebhook = async (webhookUrl: string, payload: ResearchPayload) => {
  const response = await fetch(webhookUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Webhook odgovorio sa statusom ${response.status}`);
  }
};

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

const getLatestStepStatus = async (
  supabase: ReturnType<typeof createClient>,
  table: "meta_analysis" | "reddit_analysis" | "review_analysis",
  sessionId: string,
) => {
  const { data, error } = await supabase
    .from(table)
    .select("status")
    .eq("session_id", sessionId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (error || !data) {
    return "pending";
  }

  return String(data.status ?? "pending").toLowerCase();
};

const waitForThreeAnalyzers = async (
  supabase: ReturnType<typeof createClient>,
  sessionId: string,
) => {
  const start = Date.now();

  while (Date.now() - start < THREE_STEPS_TIMEOUT_MS) {
    const [metaStatus, redditStatus, reviewStatus] = await Promise.all([
      getLatestStepStatus(supabase, "meta_analysis", sessionId),
      getLatestStepStatus(supabase, "reddit_analysis", sessionId),
      getLatestStepStatus(supabase, "review_analysis", sessionId),
    ]);

    const hasFailed =
      metaStatus === "failed" ||
      redditStatus === "failed" ||
      reviewStatus === "failed";
    const isCompleted =
      metaStatus === "completed" &&
      redditStatus === "completed" &&
      reviewStatus === "completed";

    if (hasFailed) {
      return { ok: false as const, reason: "failed" as const };
    }

    if (isCompleted) {
      return { ok: true as const };
    }

    await sleep(POLL_INTERVAL_MS);
  }

  return { ok: false as const, reason: "timeout" as const };
};

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as Partial<Payload>;

    const brandName = body.brandName?.trim() ?? "";
    const url = body.url?.trim() ?? "";

    if (!brandName || !url) {
      return NextResponse.json(
        { message: "Brand name and URL are required." },
        { status: 400 },
      );
    }

    if (!isValidUrl(url)) {
      return NextResponse.json(
        { message: "URL format is invalid." },
        { status: 400 },
      );
    }

    const sessionId = crypto.randomUUID();
    const payload: ResearchPayload = {
      session_id: sessionId,
      brand_name: brandName,
      brand_url: url,
    };

    if (!supabaseUrl || !supabaseServiceRoleKey) {
      return NextResponse.json(
        {
          message:
            "Missing SUPABASE_SERVICE_ROLE_KEY. Add the service role key to server env so research_sessions insert/update can bypass RLS.",
        },
        { status: 500 },
      );
    }

    const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);
    const { error: insertSessionError } = await supabase
      .from("research_sessions")
      .insert({
        session_id: sessionId,
        brand_name: brandName,
        brand_url: url,
        status: "pending",
        meta_status: "pending",
        reddit_status: "pending",
        review_status: "pending",
        run_success: false,
        input_payload: payload,
      });

    if (insertSessionError) {
      return NextResponse.json(
        {
          message: `Failed to create research session row: ${insertSessionError.message}`,
        },
        { status: 500 },
      );
    }

    const runResearchInBackground = async () => {
      await supabase
        .from("research_sessions")
        .update({
          status: "running",
          started_at: new Date().toISOString(),
          error_message: null,
        })
        .eq("session_id", sessionId);

      const analysisSteps = WEBHOOK_STEPS.slice(0, 3);
      const finalSynthesisStep = WEBHOOK_STEPS[3];

      for (const step of analysisSteps) {
        try {
          await sendToWebhook(step.test, payload);
          continue;
        } catch {
          try {
            await sendToWebhook(step.prod, payload);
          } catch (error) {
            await supabase
              .from("research_sessions")
              .update({
                status: "failed",
                error_message: `Analyzer webhook failed: ${
                  error instanceof Error ? error.message : "unknown error"
                }`,
                completed_at: new Date().toISOString(),
              })
              .eq("session_id", sessionId);
            return;
          }
        }
      }

      const waitResult = await waitForThreeAnalyzers(supabase, sessionId);

      if (!waitResult.ok) {
        await supabase
          .from("research_sessions")
          .update({
            status: "failed",
            error_message:
              waitResult.reason === "timeout"
                ? "The first three analyzers did not finish within 5 minutes."
                : "One of the first three analyzers failed.",
            completed_at: new Date().toISOString(),
          })
          .eq("session_id", sessionId);
        return;
      }

      try {
        await sendToWebhook(finalSynthesisStep.test, payload);
      } catch {
        await sendToWebhook(finalSynthesisStep.prod, payload);
      }
    };

    void runResearchInBackground().catch((error: unknown) => {
      console.error("Background research pipeline failed:", error);
    });

    return NextResponse.json({
      ok: true,
      sessionId,
    });
  } catch {
    return NextResponse.json(
      { message: "Failed to start research process." },
      { status: 500 },
    );
  }
}
