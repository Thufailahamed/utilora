"use client";

import { useEffect, useState } from "react";
import { Sparkles, EyeOff, RotateCcw } from "lucide-react";
import type {
  PersonalizedShelves,
  RecommendedTitle,
} from "@utilora/watch-core";
import { PosterCard } from "@/components/watch/PosterCard";

export default function RecommendationsPage() {
  const [shelves, setShelves] = useState<PersonalizedShelves | null>(null);
  const [hideWatched, setHideWatched] = useState(true);

  async function load() {
    const res = await fetch(
      `/api/watch/recommendations?hideWatched=${hideWatched}`,
    );
    if (res.ok) setShelves(await res.json());
  }

  useEffect(() => {
    void load();
  }, [hideWatched]);

  async function dismiss(titleId: string) {
    await fetch("/api/watch/recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "dismiss", titleId }),
    });
    await load();
  }

  async function resetHistory() {
    await fetch("/api/watch/recommendations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset" }),
    });
    await load();
  }

  function renderShelf(heading: string, items: RecommendedTitle[]) {
    if (items.length === 0) return null;
    return (
      <section className="space-y-4">
        <h2 className="text-xl font-semibold text-white">{heading}</h2>
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-6">
          {items.map((item) => (
            <div key={item.id} className="space-y-2">
              <PosterCard item={item} />
              <p className="line-clamp-2 text-[11px] text-[#c2fb55]">
                {item.reasons[0]}
              </p>
              <button
                type="button"
                onClick={() => void dismiss(item.id)}
                className="text-[11px] text-[#acadb1] hover:text-white"
              >
                Not interested
              </button>
            </div>
          ))}
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2.5 text-3xl font-bold tracking-tight text-white sm:text-5xl">
            <Sparkles className="h-7 w-7 text-[#c2fb55]" /> For you
          </h1>
          <p className="mt-1 text-sm text-[#acadb1]">
            Deterministic recommendations explained by your ratings, genres,
            languages, and library.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setHideWatched((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-semibold ${
              hideWatched
                ? "bg-[#c2fb55] text-[#0a1002]"
                : "border border-white/15 text-white"
            }`}
          >
            <EyeOff className="h-3.5 w-3.5" />{" "}
            {hideWatched ? "Hiding Watched" : "Showing Watched"}
          </button>
          <button
            type="button"
            onClick={() => void resetHistory()}
            className="inline-flex items-center gap-1.5 rounded-full border border-white/15 px-4 py-2 text-xs text-zinc-300 hover:border-white/40"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Dismissed
          </button>
        </div>
      </div>

      {!shelves ? (
        <div className="h-60 animate-pulse rounded-2xl bg-[#151619]" />
      ) : (
        <div className="space-y-12">
          {renderShelf("Continue watching", shelves.continueWatching)}
          {renderShelf("Recommended tonight", shelves.recommendedTonight)}
          {renderShelf("Because you watched", shelves.becauseYouWatched)}
          {renderShelf("Because you liked", shelves.becauseYouLiked)}
          {renderShelf("Hidden gems for you", shelves.hiddenGems)}
          {renderShelf(
            "Discover something different",
            shelves.discoverDifferent,
          )}
        </div>
      )}
    </div>
  );
}
