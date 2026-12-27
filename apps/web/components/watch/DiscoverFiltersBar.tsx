"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { SlidersHorizontal, RotateCcw, X } from "lucide-react";

interface FilterOptions {
  genres: Array<{ slug: string; name: string }>;
  moods: Array<{ slug: string; name: string }>;
  providers: Array<{ slug: string; name: string }>;
}

export function DiscoverFiltersBar({
  options,
  basePath = "/watch/discover",
  hideMediaType = false,
}: {
  options: FilterOptions;
  basePath?: string;
  hideMediaType?: boolean;
}) {
  const router = useRouter();
  const params = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);

  function updateParam(key: string, value: string) {
    const next = new URLSearchParams(params.toString());
    if (value) {
      next.set(key, value);
    } else {
      next.delete(key);
    }
    next.delete("page");
    router.push(`${basePath}?${next.toString()}`);
  }

  const filterControls = (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {!hideMediaType ? (
        <select
          aria-label="Media Type"
          value={params.get("mediaType") ?? ""}
          onChange={(e) => updateParam("mediaType", e.target.value)}
          className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-zinc-200 focus:border-amber-400 focus:outline-none"
        >
          <option value="">All Formats</option>
          <option value="movie">Movies</option>
          <option value="tv">TV Series</option>
          <option value="miniseries">Miniseries</option>
          <option value="anime">Anime</option>
          <option value="documentary">Documentaries</option>
          <option value="animated">Animated</option>
          <option value="short">Short Films</option>
        </select>
      ) : null}

      <select
        aria-label="Genre"
        value={params.get("genre") ?? ""}
        onChange={(e) => updateParam("genre", e.target.value)}
        className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-zinc-200 focus:border-amber-400 focus:outline-none"
      >
        <option value="">All Genres</option>
        {options.genres.map((g) => (
          <option key={g.slug} value={g.slug}>
            {g.name}
          </option>
        ))}
      </select>

      <select
        aria-label="Mood"
        value={params.get("mood") ?? ""}
        onChange={(e) => updateParam("mood", e.target.value)}
        className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-zinc-200 focus:border-amber-400 focus:outline-none"
      >
        <option value="">Any Mood</option>
        {options.moods.map((m) => (
          <option key={m.slug} value={m.slug}>
            {m.name}
          </option>
        ))}
      </select>

      <select
        aria-label="Language"
        value={params.get("language") ?? ""}
        onChange={(e) => updateParam("language", e.target.value)}
        className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-zinc-200 focus:border-amber-400 focus:outline-none"
      >
        <option value="">All Languages</option>
        <option value="en">English</option>
        <option value="si">Sinhala</option>
        <option value="ta">Tamil</option>
        <option value="ml">Malayalam</option>
        <option value="hi">Hindi</option>
        <option value="ko">Korean</option>
        <option value="ja">Japanese</option>
        <option value="fr">French</option>
      </select>

      <select
        aria-label="Streaming Service"
        value={params.get("provider") ?? ""}
        onChange={(e) => updateParam("provider", e.target.value)}
        className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-zinc-200 focus:border-amber-400 focus:outline-none"
      >
        <option value="">All Platforms</option>
        {options.providers.map((p) => (
          <option key={p.slug} value={p.slug}>
            {p.name}
          </option>
        ))}
      </select>

      <select
        aria-label="Max Runtime"
        value={params.get("maxRuntime") ?? ""}
        onChange={(e) => updateParam("maxRuntime", e.target.value)}
        className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-zinc-200 focus:border-amber-400 focus:outline-none"
      >
        <option value="">Any Runtime</option>
        <option value="30">Under 30 min</option>
        <option value="90">Under 90 min</option>
        <option value="120">Under 2 hours</option>
        <option value="150">Under 2.5 hours</option>
      </select>

      <select
        aria-label="Sort By"
        value={params.get("sort") ?? "popular"}
        onChange={(e) => updateParam("sort", e.target.value)}
        className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-zinc-200 focus:border-amber-400 focus:outline-none"
      >
        <option value="popular">Most Popular</option>
        <option value="rating">Highest Rated</option>
        <option value="newest">Newest</option>
        <option value="oldest">Oldest</option>
        <option value="shortest">Shortest</option>
        <option value="longest">Longest</option>
        <option value="most_reviewed">Most Reviewed</option>
        <option value="random">Random</option>
      </select>
    </div>
  );

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#111116] p-3.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg bg-white/10 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#c2fb55] hover:text-[#0a1002]"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" /> Filters & Sort
          </button>
          <button
            type="button"
            onClick={() => router.push(basePath)}
            className="inline-flex items-center gap-1 rounded-lg px-2.5 py-2 text-xs text-zinc-400 hover:text-white"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        </div>
        <div className="hidden lg:block flex-1 max-w-4xl">{filterControls}</div>
      </div>

      {drawerOpen ? (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/75 backdrop-blur-sm"
          onClick={() => setDrawerOpen(false)}
        >
          <div
            className="h-full w-full max-w-sm border-l border-white/10 bg-[#101014] p-6 space-y-6 overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-white">
                Discovery Filters
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close filters"
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex flex-col gap-3">{filterControls}</div>
          </div>
        </div>
      ) : null}
    </>
  );
}
