"use client";
import { useEffect, useState } from "react";
import { hasPlayApi, playApi } from "@/lib/play/api";

const periods = [
  ["day", "Today"],
  ["week", "Week"],
  ["month", "Month"],
  ["all", "All time"],
] as const;

export function Leaderboard({ slug, title }: { slug: string; title: string }) {
  const [period, setPeriod] = useState<string>("week");
  const [rows, setRows] = useState<
    { nickname: string; score: number }[] | null
  >(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (!hasPlayApi) return;
    let live = true;
    setRows(null);
    setFailed(false);
    playApi<{ entries: { nickname: string; score: number }[] }>(
      `/leaderboards/${slug}?period=${period}`,
    )
      .then((r) => live && setRows(r.entries))
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [slug, period]);

  if (!hasPlayApi)
    return (
      <p className="pl-muted">
        Leaderboards are not switched on for this site.
      </p>
    );
  return (
    <section className="pl-board" aria-label={`${title} leaderboard`}>
      <div className="pl-periods">
        {periods.map(([id, name]) => (
          <button
            key={id}
            type="button"
            className="pl-tool"
            aria-pressed={period === id}
            onClick={() => setPeriod(id)}
          >
            {name}
          </button>
        ))}
      </div>
      {failed ? (
        <p role="alert">The leaderboard could not be loaded.</p>
      ) : !rows ? (
        <p className="pl-muted">Loading…</p>
      ) : rows.length ? (
        <ol>
          {rows.map((r) => (
            <li key={r.nickname + r.score}>
              <span>{r.nickname}</span>
              <strong>{r.score.toLocaleString("en-US")}</strong>
            </li>
          ))}
        </ol>
      ) : (
        <p className="pl-muted">No scores yet. Be the first.</p>
      )}
      <p className="pl-muted">
        Scores are sent by players’ browsers and are not verified.
      </p>
    </section>
  );
}

export function FoldedLeaderboard({
  slug,
  title,
  children,
}: {
  slug: string;
  title: string;
  children?: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <details
      className="pl-fold"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>{title}</summary>
      {children}
      {open && <Leaderboard slug={slug} title={title} />}
    </details>
  );
}
