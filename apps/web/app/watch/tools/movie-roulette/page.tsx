"use client";

import { useState } from "react";
import { Shuffle } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";
import { PosterCard } from "@/components/watch/PosterCard";

export default function MovieRoulettePage() {
  const [mediaType, setMediaType] = useState("");
  const [maxRuntime, setMaxRuntime] = useState("");
  const [pick, setPick] = useState<TitleCard | null>(null);
  const [loading, setLoading] = useState(false);

  async function spin() {
    setLoading(true);
    try {
      const sp = new URLSearchParams();
      if (mediaType) sp.set("mediaType", mediaType);
      if (maxRuntime) sp.set("maxRuntime", maxRuntime);
      const res = await fetch(`/api/watch/roulette?${sp.toString()}`);
      if (res.ok) {
        const data = (await res.json()) as { pick: TitleCard | null };
        setPick(data.pick);
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      <div className="rounded-2xl border border-white/10 bg-zinc-900/60 p-8 text-center space-y-5">
        <h1 className="font-serif text-3xl font-bold text-white">
          Movie Roulette
        </h1>
        <p className="text-sm text-zinc-400">
          Set optional constraints and let fate pick your next watch.
        </p>

        <div className="flex flex-wrap justify-center gap-3">
          <select
            value={mediaType}
            onChange={(e) => setMediaType(e.target.value)}
            className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white"
          >
            <option value="">Any Format</option>
            <option value="movie">Movies Only</option>
            <option value="tv">TV Series Only</option>
            <option value="anime">Anime Only</option>
            <option value="documentary">Documentaries</option>
          </select>

          <select
            value={maxRuntime}
            onChange={(e) => setMaxRuntime(e.target.value)}
            className="rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-xs text-white"
          >
            <option value="">Any Runtime</option>
            <option value="90">Under 90 min</option>
            <option value="120">Under 2 hours</option>
            <option value="150">Under 2.5 hours</option>
          </select>
        </div>

        <button
          type="button"
          onClick={spin}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-6 py-3 text-sm font-semibold text-zinc-950 transition hover:bg-amber-300"
        >
          <Shuffle className="h-4 w-4" />{" "}
          {loading ? "Spinning..." : "Spin the Wheel"}
        </button>
      </div>

      {pick ? (
        <div className="mx-auto max-w-xs">
          <PosterCard item={pick} />
        </div>
      ) : null}
    </div>
  );
}
