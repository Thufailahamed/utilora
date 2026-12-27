"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  BarChart3,
  Clock,
  Film,
  Star,
  Tv,
  Flame,
  Download,
} from "lucide-react";
import type { EntertainmentStats } from "@utilora/watch-core";

export default function StatsPage() {
  const [stats, setStats] = useState<EntertainmentStats | null>(null);

  useEffect(() => {
    fetch("/api/watch/stats")
      .then(async (res) => {
        if (res.ok) {
          const d = (await res.json()) as { stats: EntertainmentStats };
          setStats(d.stats);
          return;
        }
        // Anonymous local fallback
        const raw = localStorage.getItem("utilora_library");
        const entries = raw
          ? Object.values(
              JSON.parse(raw) as Record<
                string,
                {
                  mediaType: string;
                  runtimeMinutes?: number | null;
                  status: string;
                  personalRating?: number;
                }
              >,
            )
          : [];
        const completed = entries.filter((e) => e.status === "completed");
        const moviesWatched = completed.filter(
          (e) => !["tv", "miniseries", "anime"].includes(e.mediaType),
        ).length;
        const seriesWatched = completed.filter((e) =>
          ["tv", "miniseries", "anime"].includes(e.mediaType),
        ).length;
        const totalHours = Number(
          (
            completed.reduce((s, e) => s + (e.runtimeMinutes ?? 100), 0) / 60
          ).toFixed(1),
        );
        const rated = entries.filter(
          (e) => typeof e.personalRating === "number" && e.personalRating > 0,
        );
        const avg =
          rated.length > 0
            ? Number(
                (
                  rated.reduce((s, e) => s + (e.personalRating ?? 0), 0) /
                  rated.length
                ).toFixed(1),
              )
            : null;
        setStats({
          moviesWatched,
          seriesWatched,
          episodesWatched: 0,
          totalHours,
          totalLibraryItems: entries.length,
          averageRating: avg,
          ratingDistribution: Array.from({ length: 10 }, (_, idx) => ({
            rating: idx + 1,
            count: rated.filter(
              (r) => Math.round(r.personalRating ?? 0) === idx + 1,
            ).length,
          })),
          topGenres: [],
          topLanguages: [],
          topCountries: [],
          topActors: [],
          topDirectors: [],
          monthlyActivity: [],
          yearlyActivity: [],
          currentStreakDays: completed.length > 0 ? 1 : 0,
        });
      })
      .catch(() => {});
  }, []);

  function downloadRecap() {
    if (!stats) return;
    const blob = new Blob([JSON.stringify(stats, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "zappykit-watch-2026-recap.json";
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!stats) {
    return <div className="h-48 animate-pulse rounded-2xl bg-[#151619]" />;
  }

  const maxRatingCount = Math.max(
    1,
    ...stats.ratingDistribution.map((r) => r.count),
  );

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-3xl font-bold tracking-tight text-white sm:text-5xl">
            <BarChart3 className="h-7 w-7 text-[#c2fb55]" /> Entertainment
            statistics
          </h1>
          <p className="mt-1 text-sm text-[#acadb1]">
            Computed from your actual watchlist completions, ratings, and
            episode logs.
          </p>
        </div>
        <button
          type="button"
          onClick={downloadRecap}
          className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-xs font-semibold text-white hover:border-[#c2fb55]"
        >
          <Download className="h-3.5 w-3.5 text-[#c2fb55]" /> Download 2026
          Recap
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-white/10 bg-[#151619] p-5">
          <Film className="h-5 w-5 text-[#c2fb55]" />
          <p className="mt-3 text-3xl font-bold text-white">
            {stats.moviesWatched}
          </p>
          <p className="text-xs text-[#acadb1]">Completed Titles</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#151619] p-5">
          <Tv className="h-5 w-5 text-[#c2fb55]" />
          <p className="mt-3 text-3xl font-bold text-white">
            {stats.seriesWatched}{" "}
            <span className="text-sm font-normal text-[#acadb1]">
              ({stats.episodesWatched} eps)
            </span>
          </p>
          <p className="text-xs text-[#acadb1]">Series &amp; Episodes</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#151619] p-5">
          <Clock className="h-5 w-5 text-[#c2fb55]" />
          <p className="mt-3 text-3xl font-bold text-white">
            {stats.totalHours}h
          </p>
          <p className="text-xs text-[#acadb1]">Total Viewing Hours</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#151619] p-5">
          <Star className="h-5 w-5 text-[#c2fb55]" />
          <p className="mt-3 text-3xl font-bold text-white">
            {stats.averageRating ?? "—"}
          </p>
          <p className="text-xs text-[#acadb1]">Average Rating</p>
        </div>
        <div className="rounded-2xl border border-white/10 bg-[#151619] p-5">
          <Flame className="h-5 w-5 text-[#c2fb55]" />
          <p className="mt-3 text-3xl font-bold text-white">
            {stats.currentStreakDays}
          </p>
          <p className="text-xs text-[#acadb1]">Active Viewing Days</p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-white/10 bg-[#151619] p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">
            Rating Distribution (1–10)
          </h2>
          <div className="flex h-36 items-end gap-2">
            {stats.ratingDistribution.map((b) => (
              <div
                key={b.rating}
                className="flex flex-1 flex-col items-center gap-1.5"
              >
                <div className="flex w-full flex-1 items-end">
                  <div
                    className="w-full rounded-t bg-[#c2fb55] transition-all duration-500"
                    style={{
                      height: `${Math.max(4, (b.count / maxRatingCount) * 100)}%`,
                      opacity: b.count > 0 ? 1 : 0.15,
                    }}
                  />
                </div>
                <span className="text-[11px] text-[#acadb1]">{b.rating}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-white/10 bg-[#151619] p-6 space-y-4">
          <h2 className="text-base font-semibold text-white">
            Top Genres, Languages &amp; Collaborators
          </h2>
          <div className="grid gap-4 sm:grid-cols-2 text-xs">
            <div>
              <p className="mb-1.5 font-semibold text-[#c2fb55]">
                Favourite Genres
              </p>
              {stats.topGenres.length === 0 ? (
                <p className="text-[#acadb1]">Complete titles to populate.</p>
              ) : (
                <ul className="space-y-1 text-zinc-300">
                  {stats.topGenres.map((g) => (
                    <li key={g.name}>
                      {g.name} ({g.count})
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div>
              <p className="mb-1.5 font-semibold text-[#c2fb55]">
                Languages &amp; Directors
              </p>
              {stats.topLanguages.length === 0 ? (
                <p className="text-[#acadb1]">Complete titles to populate.</p>
              ) : (
                <ul className="space-y-1 text-zinc-300">
                  {stats.topLanguages.map((l) => (
                    <li key={l.language}>
                      {l.language} ({l.count})
                    </li>
                  ))}
                  {stats.topDirectors.map((d) => (
                    <li key={d.slug}>
                      <Link
                        href={`/watch/people/${d.slug}`}
                        className="hover:text-[#c2fb55]"
                      >
                        Dir. {d.name} ({d.count})
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-[#c2fb55]/25 bg-[#151619] p-8">
        <span className="text-xs font-semibold uppercase tracking-widest text-[#c2fb55]">
          2026 Yearly Recap Card
        </span>
        <h2 className="mt-2 text-2xl font-bold text-white">
          {stats.moviesWatched + stats.seriesWatched > 0
            ? `You've completed ${stats.moviesWatched + stats.seriesWatched} titles (${stats.episodesWatched} episodes) and logged ${stats.totalHours} hours of cinema.`
            : "Mark titles as Completed in your library to generate your 2026 Recap Card."}
        </h2>
      </section>
    </div>
  );
}
