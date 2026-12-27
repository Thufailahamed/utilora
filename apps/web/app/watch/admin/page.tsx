"use client";

import { useEffect, useState } from "react";
import {
  Shield,
  Play,
  FlaskConical,
  CheckCircle2,
  Database,
  Flag,
  FileText,
} from "lucide-react";

interface AdminOverview {
  counts: {
    total: number;
    wikidata: number;
    tvmaze: number;
    dev_fixture: number;
    users: number;
    collections: number;
    people: number;
  };
  completeness: {
    with_year: number;
    with_synopsis: number;
    with_runtime: number;
  };
  jobs: Array<{
    id: string;
    provider: string;
    mode: string;
    status: string;
    processed_count: number;
    created_count: number;
    failed_count: number;
    started_at: string;
  }>;
  reports: Array<{
    id: string;
    target_type: string;
    target_id: string;
    reason: string;
    status: string;
    created_at: string;
  }>;
  reviews: Array<{
    id: string;
    rating: number;
    body: string;
    status: string;
    username: string;
  }>;
  adPlacements: Array<{
    id: string;
    slot_key: string;
    page_type: string;
    format: string;
    enabled: number;
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    target_id: string;
    created_at: string;
  }>;
}

export default function AdminPage() {
  const [data, setData] = useState<AdminOverview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [running, setRunning] = useState(false);

  async function loadOverview() {
    const res = await fetch("/api/watch/admin/overview");
    if (!res.ok) {
      const d = await res.json().catch(() => ({}));
      setError(d.error ?? "Admin access restricted.");
      return;
    }
    setData(await res.json());
  }

  useEffect(() => {
    void loadOverview();
  }, []);

  async function triggerIngest(
    provider: "dev_fixture" | "wikidata" | "tvmaze",
    mode: "dry_run" | "bulk",
  ) {
    setRunning(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/watch/admin/ingest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ provider, mode }),
      });
      const d = await res.json();
      if (!res.ok) {
        setStatusMsg(d.error ?? "Ingestion failed.");
      } else {
        setStatusMsg(
          `Job ${d.jobId} (${provider}/${d.mode}): processed=${d.processedCount}, created=${d.createdCount}, updated=${d.updatedCount}, failed=${d.failedCount}`,
        );
        await loadOverview();
      }
    } finally {
      setRunning(false);
    }
  }

  async function moderate(action: string, targetId: string, value?: boolean) {
    const res = await fetch("/api/watch/admin/moderate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, targetId, value }),
    });
    if (res.ok) await loadOverview();
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-500/30 bg-[#151619] p-8 text-center">
        <Shield className="mx-auto h-8 w-8 text-rose-400" />
        <h1 className="mt-3 text-xl font-bold text-white">
          Administration Restricted
        </h1>
        <p className="mt-1 text-sm text-[#acadb1]">{error}</p>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="flex items-center gap-2.5 text-3xl font-bold tracking-tight text-white">
          <Shield className="h-7 w-7 text-[#c2fb55]" /> Administration &amp;
          Ingestion Console
        </h1>
        <p className="mt-1 text-sm text-[#acadb1]">
          Database overview, provider ingestion, moderation, ad policy controls,
          and audit logs.
        </p>
      </div>

      {data ? (
        <>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-white/10 bg-[#151619] p-5">
              <Database className="h-5 w-5 text-[#c2fb55]" />
              <p className="mt-3 text-3xl font-bold text-white">
                {data.counts.total}
              </p>
              <p className="text-xs text-[#acadb1]">
                Titles (Wikidata: {data.counts.wikidata}, TVmaze:{" "}
                {data.counts.tvmaze}, Fixture: {data.counts.dev_fixture})
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#151619] p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#c2fb55]">
                Completeness
              </p>
              <p className="mt-2 text-sm text-zinc-200">
                With year: {data.completeness.with_year}
              </p>
              <p className="text-sm text-zinc-200">
                With synopsis: {data.completeness.with_synopsis}
              </p>
              <p className="text-sm text-zinc-200">
                With runtime: {data.completeness.with_runtime}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#151619] p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#c2fb55]">
                Ecosystem
              </p>
              <p className="mt-2 text-sm text-zinc-200">
                People: {data.counts.people}
              </p>
              <p className="text-sm text-zinc-200">
                Collections: {data.counts.collections}
              </p>
              <p className="text-sm text-zinc-200">
                Registered Users: {data.counts.users}
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-[#151619] p-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-[#c2fb55]">
                Compliance
              </p>
              <p className="mt-2 text-xs text-zinc-300">
                IMDb Non-Commercial: Blocked
              </p>
              <p className="text-xs text-zinc-300">
                Live Ads: Disabled until approval
              </p>
              <p className="text-xs text-zinc-300">
                Trailer Audio Autoplay: Disabled
              </p>
            </div>
          </div>

          <div className="grid gap-6 md:grid-cols-2">
            <section className="space-y-4 rounded-2xl border border-white/10 bg-[#151619] p-6">
              <h2 className="text-lg font-semibold text-white">
                Ingestion Pipeline Controls
              </h2>
              <div className="flex flex-wrap gap-2.5">
                <button
                  type="button"
                  disabled={running}
                  onClick={() => void triggerIngest("dev_fixture", "dry_run")}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
                >
                  <FlaskConical className="h-3.5 w-3.5 text-[#c2fb55]" />{" "}
                  Fixture Dry-Run
                </button>
                <button
                  type="button"
                  disabled={running}
                  onClick={() => void triggerIngest("wikidata", "bulk")}
                  className="inline-flex items-center gap-2 rounded-full bg-[#c2fb55] px-4 py-2 text-xs font-semibold text-[#0a1002] hover:bg-[#d4ff83]"
                >
                  <Play className="h-3.5 w-3.5" /> Sync Wikidata (CC0)
                </button>
                <button
                  type="button"
                  disabled={running}
                  onClick={() => void triggerIngest("tvmaze", "bulk")}
                  className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:bg-white/10"
                >
                  <Play className="h-3.5 w-3.5 text-[#c2fb55]" /> Sync TVmaze
                </button>
              </div>
              {statusMsg ? (
                <div className="flex items-start gap-2 rounded-lg border border-emerald-400/30 bg-emerald-400/10 p-3 text-xs text-emerald-300">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>{statusMsg}</span>
                </div>
              ) : null}

              <h3 className="pt-2 text-xs font-semibold uppercase tracking-wider text-[#acadb1]">
                Recent Ingestion Jobs
              </h3>
              <div className="max-h-48 space-y-2 overflow-y-auto text-xs">
                {data.jobs.map((j) => (
                  <div
                    key={j.id}
                    className="flex items-center justify-between rounded-lg bg-black/30 px-3 py-2"
                  >
                    <span className="text-white">
                      {j.provider} · {j.mode}
                    </span>
                    <span className="text-[#c2fb55]">
                      {j.status} ({j.processed_count} proc / {j.failed_count}{" "}
                      fail)
                    </span>
                  </div>
                ))}
              </div>
            </section>

            <section className="space-y-4 rounded-2xl border border-white/10 bg-[#151619] p-6">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <Flag className="h-4 w-4 text-[#c2fb55]" /> Moderation &amp;
                Reports
              </h2>
              {data.reports.length === 0 ? (
                <p className="text-xs text-[#acadb1]">No open reports.</p>
              ) : (
                <div className="max-h-44 space-y-2 overflow-y-auto text-xs">
                  {data.reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="flex items-center justify-between gap-2 rounded-lg bg-black/30 p-3"
                    >
                      <div>
                        <p className="font-semibold text-white">
                          {rep.target_type}: {rep.reason}
                        </p>
                        <p className="text-[#acadb1]">Status: {rep.status}</p>
                      </div>
                      {rep.status === "open" ? (
                        <div className="flex gap-1.5">
                          <button
                            type="button"
                            onClick={() =>
                              void moderate("resolve_report", rep.id)
                            }
                            className="rounded bg-[#c2fb55] px-2 py-1 text-[11px] font-semibold text-[#0a1002]"
                          >
                            Resolve
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              void moderate("dismiss_report", rep.id)
                            }
                            className="rounded border border-white/15 px-2 py-1 text-[11px] text-zinc-300"
                          >
                            Dismiss
                          </button>
                        </div>
                      ) : null}
                    </div>
                  ))}
                </div>
              )}

              <h3 className="flex items-center gap-2 pt-2 text-xs font-semibold uppercase tracking-wider text-[#acadb1]">
                <FileText className="h-3.5 w-3.5" /> Admin Audit Log
              </h3>
              <div className="max-h-32 space-y-1.5 overflow-y-auto text-xs text-zinc-400">
                {data.auditLogs.length === 0 ? (
                  <p>No admin actions logged yet.</p>
                ) : (
                  data.auditLogs.map((a) => (
                    <div key={a.id} className="flex justify-between">
                      <span>
                        {a.action} → {a.target_id}
                      </span>
                      <span>{a.created_at.slice(0, 16)}</span>
                    </div>
                  ))
                )}
              </div>
            </section>
          </div>
        </>
      ) : (
        <div className="h-40 animate-pulse rounded-2xl bg-[#151619]" />
      )}
    </div>
  );
}
