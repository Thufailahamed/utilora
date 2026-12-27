"use client";

import { useEffect, useRef, useState } from "react";
import { CheckCircle2, Circle, Tv } from "lucide-react";

interface Season {
  id: string;
  season_number: number;
  name: string;
  episode_count: number;
}

interface Episode {
  id: string;
  season_number: number;
  episode_number: number;
  name: string;
  overview: string | null;
  air_date: string | null;
  runtime_minutes: number | null;
  vote_average: number;
}

export function TvEpisodeBrowser({
  titleId,
  seasons,
  episodes,
}: {
  titleId: string;
  seasons: Season[];
  episodes: Episode[];
}) {
  const [selectedSeason, setSelectedSeason] = useState(
    seasons[0]?.season_number ?? 1,
  );
  const [watchedIds, setWatchedIds] = useState<string[]>([]);
  const [isAuthed, setIsAuthed] = useState(false);
  const dirtyRef = useRef(false);

  useEffect(() => {
    fetch(`/api/watch/episodes?titleId=${encodeURIComponent(titleId)}`)
      .then(async (res) => {
        const authRes = await fetch("/api/auth/me");
        const authData = (await authRes.json()) as { user: unknown };
        if (authData.user) {
          setIsAuthed(true);
          const data = (await res.json()) as { watchedEpisodeIds: string[] };
          if (!dirtyRef.current) {
            setWatchedIds(data.watchedEpisodeIds ?? []);
          }
          return;
        }
        const raw = localStorage.getItem(`utilora_ep_progress_${titleId}`);
        if (raw && !dirtyRef.current)
          setWatchedIds(JSON.parse(raw) as string[]);
      })
      .catch(() => {});
  }, [titleId]);

  async function toggleEpisode(epId: string) {
    dirtyRef.current = true;
    const willWatch = !watchedIds.includes(epId);
    const next = willWatch
      ? [...watchedIds, epId]
      : watchedIds.filter((id) => id !== epId);
    setWatchedIds(next);

    if (isAuthed) {
      await fetch("/api/watch/episodes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ titleId, episodeId: epId, watched: willWatch }),
      });
    } else {
      try {
        localStorage.setItem(
          `utilora_ep_progress_${titleId}`,
          JSON.stringify(next),
        );
      } catch {
        // Ignore
      }
    }
  }

  if (seasons.length === 0) return null;
  const seasonEpisodes = episodes.filter(
    (e) => e.season_number === selectedSeason,
  );
  const progressPct =
    episodes.length > 0
      ? Math.round((watchedIds.length / episodes.length) * 100)
      : 0;

  return (
    <section className="space-y-4 rounded-xl border border-white/10 bg-[#111116] p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
            <Tv className="h-4 w-4 text-amber-400" /> Seasons & Episodes
          </h2>
          <p className="mt-0.5 text-xs text-zinc-400">
            Series progress: {watchedIds.length} / {episodes.length} episodes
            watched ({progressPct}%)
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {seasons.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setSelectedSeason(s.season_number)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                selectedSeason === s.season_number
                  ? "bg-amber-400 text-zinc-950"
                  : "border border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10"
              }`}
            >
              {s.name}
            </button>
          ))}
        </div>
      </div>

      <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
        <div
          className="h-full bg-amber-400 transition-all duration-300"
          style={{ width: `${progressPct}%` }}
        />
      </div>

      <div className="divide-y divide-white/10">
        {seasonEpisodes.map((ep) => {
          const isWatched = watchedIds.includes(ep.id);
          return (
            <div
              key={ep.id}
              className="flex items-start justify-between gap-4 py-3.5"
            >
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-amber-400">
                    S{ep.season_number}E{ep.episode_number}
                  </span>
                  <h3 className="text-sm font-medium text-white">{ep.name}</h3>
                  {ep.runtime_minutes ? (
                    <span className="text-xs text-zinc-500">
                      · {ep.runtime_minutes}m
                    </span>
                  ) : null}
                </div>
                {ep.overview ? (
                  <p className="text-xs leading-relaxed text-zinc-400">
                    {ep.overview}
                  </p>
                ) : null}
                {ep.air_date ? (
                  <p className="text-[11px] text-zinc-500">
                    Air date: {ep.air_date}
                  </p>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => void toggleEpisode(ep.id)}
                aria-label={`Mark ${ep.name} as watched`}
                className="shrink-0 rounded-lg p-1.5 text-zinc-400 transition hover:text-amber-400"
              >
                {isWatched ? (
                  <CheckCircle2 className="h-5 w-5 text-emerald-400" />
                ) : (
                  <Circle className="h-5 w-5" />
                )}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
