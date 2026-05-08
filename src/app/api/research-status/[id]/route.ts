import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

type Params = {
  params: Promise<{ id: string }>;
};

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
const supabaseServiceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

export async function GET(_: Request, { params }: Params) {
  const { id } = await params;

  if (!id) {
    return NextResponse.json({ message: "Missing session id." }, { status: 400 });
  }

  if (!supabaseUrl || !supabaseServiceRoleKey) {
    return NextResponse.json(
      { message: "Missing Supabase server credentials." },
      { status: 500 },
    );
  }

  const supabase = createClient(supabaseUrl, supabaseServiceRoleKey);

  const [sessionResult, metaResult, redditResult, reviewResult] = await Promise.all([
    supabase.from("research_sessions").select("*").eq("session_id", id).maybeSingle(),
    supabase
      .from("meta_analysis")
      .select("*")
      .eq("session_id", id)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("reddit_analysis")
      .select("*")
      .eq("session_id", id)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
    supabase
      .from("review_analysis")
      .select("*")
      .eq("session_id", id)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);

  return NextResponse.json({
    session: sessionResult.data ?? null,
    meta: metaResult.data ?? null,
    reddit: redditResult.data ?? null,
    review: reviewResult.data ?? null,
  });
}
