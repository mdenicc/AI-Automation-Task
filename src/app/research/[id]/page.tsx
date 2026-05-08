"use client";

import { motion } from "framer-motion";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type StepStatus = "pending" | "running" | "completed" | "failed";
type AnalysisRecord = Record<string, unknown> | null;

type StepState = {
  status: StepStatus;
  data: AnalysisRecord;
};

type AnalysisCardProps = {
  title: string;
  searchingText: string;
  state: StepState;
};

const fadeScale = {
  hidden: { opacity: 0, scale: 0.98, y: 12 },
  visible: { opacity: 1, scale: 1, y: 0 },
};

const Spinner = () => (
  <div className="h-6 w-6 animate-spin rounded-full border-2 border-indigo-300/40 border-t-indigo-300" />
);

const SkeletonBlock = () => (
  <div className="mt-4 space-y-2">
    <div className="h-3 w-full animate-pulse rounded bg-slate-700/70" />
    <div className="h-3 w-4/5 animate-pulse rounded bg-slate-700/60" />
    <div className="h-3 w-3/5 animate-pulse rounded bg-slate-700/50" />
  </div>
);

const CompletedIcon = () => (
  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/20">
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-4 w-4 text-emerald-300"
    >
      <path
        d="M5 10.5L8.2 13.5L15 6.5"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  </div>
);

const FailedIcon = () => (
  <div className="flex h-6 w-6 items-center justify-center rounded-full bg-rose-500/20">
    <svg
      viewBox="0 0 20 20"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="h-4 w-4 text-rose-300"
    >
      <path
        d="M6 6L14 14M14 6L6 14"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  </div>
);

const normalizeStatus = (value: unknown): StepStatus => {
  const raw = String(value ?? "").trim().toLowerCase();

  if (raw === "completed" || raw === "succeeded") return "completed";
  if (raw === "failed") return "failed";
  if (raw === "running" || raw === "in_progress") return "running";
  return "pending";
};

const getStatusText = (
  title: string,
  searchingText: string,
  status: StepStatus,
) => {
  if (status === "completed") return `${title} Completed`;
  if (status === "failed") return `${title} Failed`;
  return searchingText;
};

function AnalysisCard({ title, searchingText, state }: AnalysisCardProps) {
  const isCompleted = state.status === "completed";
  const isFailed = state.status === "failed";
  const showLoading = state.status === "pending" || state.status === "running";
  const statusText = getStatusText(title, searchingText, state.status);

  return (
    <motion.article
      variants={fadeScale}
      initial="hidden"
      animate="visible"
      transition={{ duration: 0.35, ease: "easeOut" }}
      className={`rounded-2xl border p-5 sm:p-6 ${
        isCompleted
          ? "border-emerald-400/35 bg-gradient-to-br from-slate-900 to-emerald-950/40 shadow-[0_0_35px_rgba(16,185,129,0.16)]"
          : isFailed
            ? "border-rose-400/35 bg-gradient-to-br from-slate-900 to-rose-950/40 shadow-[0_0_30px_rgba(244,63,94,0.16)]"
            : "border-white/10 bg-slate-900/70"
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-white">{title}</h2>
          <p
            className={`mt-1 text-sm ${
              isCompleted
                ? "text-emerald-300"
                : isFailed
                  ? "text-rose-300"
                  : "text-indigo-200"
            }`}
          >
            {statusText}
          </p>
        </div>
        {showLoading ? <Spinner /> : isCompleted ? <CompletedIcon /> : <FailedIcon />}
      </div>

      {showLoading && <SkeletonBlock />}
    </motion.article>
  );
}

export default function ResearchLoadingPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const id = useMemo(() => params?.id?.toString().trim() ?? "", [params]);

  const [metaState, setMetaState] = useState<StepState>({
    status: "pending",
    data: null,
  });
  const [redditState, setRedditState] = useState<StepState>({
    status: "pending",
    data: null,
  });
  const [reviewState, setReviewState] = useState<StepState>({
    status: "pending",
    data: null,
  });

  useEffect(() => {
    if (!id) return;

    const loadStatus = async () => {
      try {
        const response = await fetch(`/api/research-status/${id}`, {
          method: "GET",
          cache: "no-store",
        });
        if (!response.ok) return;

        const data = (await response.json()) as {
          meta: Record<string, unknown> | null;
          reddit: Record<string, unknown> | null;
          review: Record<string, unknown> | null;
        };

        if (data.meta) {
          setMetaState({ status: normalizeStatus(data.meta.status), data: data.meta });
        }
        if (data.reddit) {
          setRedditState({
            status: normalizeStatus(data.reddit.status),
            data: data.reddit,
          });
        }
        if (data.review) {
          setReviewState({
            status: normalizeStatus(data.review.status),
            data: data.review,
          });
        }
      } catch {
        // Best-effort polling.
      }
    };

    void loadStatus();
    const intervalId = setInterval(() => {
      void loadStatus();
    }, 3000);

    return () => clearInterval(intervalId);
  }, [id]);

  useEffect(() => {
    const allCompleted =
      metaState.status === "completed" &&
      redditState.status === "completed" &&
      reviewState.status === "completed";

    if (allCompleted && id) {
      router.replace(`/research/${id}/dashboard`);
    }
  }, [id, metaState.status, redditState.status, reviewState.status, router]);

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-10 text-slate-100 sm:px-6 lg:px-8">
      <main className="mx-auto w-full max-w-6xl">
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="mb-8 rounded-2xl border border-white/10 bg-slate-900/70 p-5 sm:p-6"
        >
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-300">
            Async Research Session
          </p>
          <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
            AI Research Progress
          </h1>
          <p className="mt-2 text-sm text-slate-300 sm:text-base">
            Session ID: <span className="font-mono text-indigo-200">{id}</span>
          </p>
        </motion.div>

        <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-6">
          <div className="md:col-span-1 lg:col-span-2">
            <AnalysisCard
              title="Meta AI Analyzer"
              searchingText="Searching Meta Ads..."
              state={metaState}
            />
          </div>
          <div className="md:col-span-1 lg:col-span-2">
            <AnalysisCard
              title="AI Reddit Analyzer"
              searchingText="Searching Reddit..."
              state={redditState}
            />
          </div>
          <div className="md:col-span-2 lg:col-span-2">
            <AnalysisCard
              title="Amazon/Trustpilot AI Analyzer"
              searchingText="Searching Amazon & Trustpilot Reviews..."
              state={reviewState}
            />
          </div>
        </section>
      </main>
    </div>
  );
}
