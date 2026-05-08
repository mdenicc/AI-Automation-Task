"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

type SubmitState = {
  type: "success" | "error";
  message: string;
} | null;

export default function Home() {
  const router = useRouter();
  const [brandName, setBrandName] = useState("");
  const [url, setUrl] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitState, setSubmitState] = useState<SubmitState>(null);

  const onSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsSubmitting(true);
    setSubmitState(null);

    try {
      const response = await fetch("/api/submit-brand", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          brandName: brandName.trim(),
          url: url.trim(),
        }),
      });

      const data = (await response.json()) as {
        message: string;
        sessionId?: string;
      };

      if (!response.ok) {
        throw new Error(data.message || "An error occurred while submitting.");
      }

      if (!data.sessionId) {
        throw new Error("Webhook nije vratio session_id.");
      }

      setSubmitState({
        type: "success",
        message: "Research started. Redirecting you to the live progress screen...",
      });
      router.push(`/research/${data.sessionId}`);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "An unexpected error occurred.";

      setSubmitState({
        type: "error",
        message,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 px-4 py-12 text-slate-100 sm:px-6 lg:px-8">
      <main className="mx-auto w-full max-w-2xl">
        <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-slate-900 via-slate-900 to-indigo-950 p-6 shadow-2xl shadow-indigo-950/40 sm:p-10">
          <p className="inline-block rounded-full border border-indigo-400/40 bg-indigo-500/10 px-3 py-1 text-xs font-semibold tracking-wide text-indigo-200">
            Brand Webhook Form
          </p>
          <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Submit brand details
          </h1>
          <p className="mt-3 text-sm leading-6 text-slate-300 sm:text-base">
            Enter a brand name and URL. The system tries the primary webhook
            first, then automatically falls back to the secondary webhook.
          </p>

          <form onSubmit={onSubmit} className="mt-8 space-y-5">
            <div className="space-y-2">
              <label
                htmlFor="brandName"
                className="text-sm font-medium text-slate-200"
              >
                Brand name
              </label>
              <input
                id="brandName"
                name="brandName"
                type="text"
                value={brandName}
                onChange={(event) => setBrandName(event.target.value)}
                placeholder="Npr. Nova Brand"
                required
                className="w-full rounded-xl border border-white/10 bg-slate-900/70 px-4 py-3 text-slate-100 outline-none ring-0 transition placeholder:text-slate-500 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>

            <div className="space-y-2">
              <label htmlFor="url" className="text-sm font-medium text-slate-200">
                URL
              </label>
              <input
                id="url"
                name="url"
                type="url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                placeholder="https://example.com"
                required
                className="w-full rounded-xl border border-white/10 bg-slate-900/70 px-4 py-3 text-slate-100 outline-none ring-0 transition placeholder:text-slate-500 focus:border-indigo-400 focus:ring-2 focus:ring-indigo-500/40"
              />
            </div>

            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex w-full items-center justify-center rounded-xl bg-indigo-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-400 disabled:cursor-not-allowed disabled:bg-indigo-700/60"
            >
              {isSubmitting ? "Starting research..." : "Start Research"}
            </button>

          </form>

          {submitState && (
            <div
              className={`mt-6 rounded-xl border px-4 py-3 text-sm ${
                submitState.type === "success"
                  ? "border-emerald-400/30 bg-emerald-500/10 text-emerald-200"
                  : "border-rose-400/30 bg-rose-500/10 text-rose-200"
              }`}
            >
              {submitState.message}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
