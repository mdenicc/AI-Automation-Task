"use client";

import { motion } from "framer-motion";
import { useParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type JsonObject = Record<string, unknown>;

type DashboardSection = {
  key: string;
  title: string;
  value: unknown;
  priority: number;
};

const prettifyKey = (key: string) =>
  key
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\b\w/g, (char) => char.toUpperCase());

const getPriority = (key: string) => {
  const normalized = key.toLowerCase();

  if (normalized.includes("strategic") || normalized.includes("signal")) return 1;
  if (normalized.includes("emotional") || normalized.includes("driver")) return 2;
  if (normalized.includes("objection")) return 3;
  if (normalized.includes("hook")) return 4;
  if (
    normalized.includes("voice_of_customer") ||
    normalized.includes("voice of customer") ||
    normalized === "voc" ||
    normalized.includes("customer_language")
  )
    return 5;
  if (normalized.includes("positioning") || normalized.includes("opportunit")) return 6;
  if (normalized.includes("recommendation") || normalized.includes("next_step")) return 7;

  return 50;
};

const getSectionsFromDashboard = (dashboardOutput: JsonObject | null) => {
  if (!dashboardOutput) return [];

  const sections: DashboardSection[] = Object.entries(dashboardOutput).map(
    ([key, value]) => ({
      key,
      title: prettifyKey(key),
      value,
      priority: getPriority(key),
    }),
  );

  return sections.sort((a, b) =>
    a.priority === b.priority
      ? a.title.localeCompare(b.title)
      : a.priority - b.priority,
  );
};

function DashboardValue({ value }: { value: unknown }) {
  if (value === null || value === undefined) {
    return <p className="text-sm text-slate-400">No data available.</p>;
  }

  if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return <p className="text-sm leading-6 text-slate-200">{String(value)}</p>;
  }

  if (Array.isArray(value)) {
    return (
      <ul className="space-y-2">
        {value.map((item, index) => (
          <li
            key={`${index}-${String(item).slice(0, 20)}`}
            className="rounded-lg border border-white/10 bg-slate-900/80 px-3 py-2 text-sm text-slate-200"
          >
            {typeof item === "object" && item !== null ? (
              <div className="space-y-2">
                {Object.entries(item as JsonObject).map(([itemKey, itemValue]) => (
                  <div key={itemKey}>
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-indigo-300">
                      {prettifyKey(itemKey)}
                    </p>
                    <div className="mt-1">
                      <DashboardValue value={itemValue} />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <span>{String(item)}</span>
            )}
          </li>
        ))}
      </ul>
    );
  }

  if (typeof value === "object") {
    const entries = Object.entries(value as JsonObject);
    return (
      <div className="space-y-3">
        {entries.map(([entryKey, entryValue]) => (
          <div key={entryKey} className="rounded-lg border border-white/10 bg-slate-900/80 p-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-indigo-300">
              {prettifyKey(entryKey)}
            </p>
            <div className="mt-2">
              <DashboardValue value={entryValue} />
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <pre className="overflow-x-auto whitespace-pre-wrap text-xs leading-5 text-slate-300">
      {JSON.stringify(value, null, 2)}
    </pre>
  );
}

export default function ResearchDashboardPage() {
  const params = useParams<{ id: string }>();
  const id = useMemo(() => params?.id?.toString().trim() ?? "", [params]);
  const [dashboardOutput, setDashboardOutput] = useState<JsonObject | null>(null);

  const sections = useMemo(
    () => getSectionsFromDashboard(dashboardOutput),
    [dashboardOutput],
  );

  useEffect(() => {
    if (!id) return;

    const loadDashboard = async () => {
      try {
        const response = await fetch(`/api/research-status/${id}`, {
          method: "GET",
          cache: "no-store",
        });
        if (!response.ok) return;

        const data = (await response.json()) as {
          session: JsonObject | null;
        };

        const dashboard =
          (data.session?.dashboard_output as JsonObject | null | undefined) ?? null;
        if (dashboard) {
          setDashboardOutput(dashboard);
        }
      } catch {
        // Best-effort polling.
      }
    };

    void loadDashboard();
    const intervalId = setInterval(() => {
      void loadDashboard();
    }, 3000);

    return () => clearInterval(intervalId);
  }, [id]);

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
            Research Dashboard
          </p>
          <h1 className="mt-2 text-2xl font-bold text-white sm:text-3xl">
            Final Dashboard Insights
          </h1>
          <p className="mt-2 text-sm text-slate-300 sm:text-base">
            Session ID: <span className="font-mono text-indigo-200">{id}</span>
          </p>
        </motion.div>

        {sections.length === 0 ? (
          <div className="rounded-2xl border border-white/10 bg-slate-900/60 p-5 text-sm text-slate-300">
            Waiting for `dashboard_output` from `research_sessions`...
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {sections.map((section, index) => (
              <motion.article
                key={section.key}
                initial={{ opacity: 0, y: 8, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.25, delay: index * 0.04 }}
                className="rounded-2xl border border-white/10 bg-slate-900/70 p-5"
              >
                <h3 className="text-base font-semibold text-white">{section.title}</h3>
                <div className="mt-3">
                  <DashboardValue value={section.value} />
                </div>
              </motion.article>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
