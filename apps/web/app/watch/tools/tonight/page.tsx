"use client";

import { useState } from "react";
import { Sparkles, RotateCcw } from "lucide-react";
import type { RecommendedTitle } from "@utilora/watch-core";
import { ToolShell } from "@/components/watch/ToolShell";
import { PosterCard } from "@/components/watch/PosterCard";

export default function WatchTonightPage() {
  const [mood, setMood] = useState("suspenseful");
  const [maxMinutes, setMaxMinutes] = useState(120);
  const [company, setCompany] = useState<"alone" | "friends" | "family">(
    "alone",
  );
  const [results, setResults] = useState<RecommendedTitle[]>([]);
  const [loading, setLoading] = useState(false);

  async function run() {
    setLoading(true);
    try {
      const res = await fetch("/api/watch/mood", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ moods: [mood], maxMinutes, company }),
      });
      if (res.ok) {
        const d = (await res.json()) as { items: RecommendedTitle[] };
        setResults(d.items.slice(0, 4));
      }
    } finally {
      setLoading(false);
    }
  }

  return (
    <ToolShell
      title="What Should I Watch Tonight?"
      description="Answer three quick questions to get deterministic, explainable picks for tonight."
    >
      <div className="grid gap-4 rounded-2xl border border-white/10 bg-[#151619] p-6 sm:grid-cols-3">
        <div>
          <label className="mb-1.5 block text-xs text-[#acadb1]">
            Tonight&apos;s Vibe
          </label>
          <select
            value={mood}
            onChange={(e) => setMood(e.target.value)}
            className="w-full rounded-lg border border-white/15 bg-[#090a0c] px-3 py-2 text-sm text-white"
          >
            <option value="suspenseful">Suspenseful</option>
            <option value="comforting">Comforting</option>
            <option value="thought-provoking">Thought-Provoking</option>
            <option value="happy">Happy &amp; Light</option>
            <option value="adventurous">Adventurous</option>
            <option value="romantic">Romantic</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-[#acadb1]">
            Time Available
          </label>
          <select
            value={maxMinutes}
            onChange={(e) => setMaxMinutes(Number(e.target.value))}
            className="w-full rounded-lg border border-white/15 bg-[#090a0c] px-3 py-2 text-sm text-white"
          >
            <option value={90}>Under 90 min</option>
            <option value={120}>Under 2 hours</option>
            <option value={180}>Any feature length</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-[#acadb1]">
            Watching With
          </label>
          <select
            value={company}
            onChange={(e) =>
              setCompany(e.target.value as "alone" | "friends" | "family")
            }
            className="w-full rounded-lg border border-white/15 bg-[#090a0c] px-3 py-2 text-sm text-white"
          >
            <option value="alone">Solo</option>
            <option value="friends">Friends</option>
            <option value="family">Family</option>
          </select>
        </div>
      </div>

      <div className="flex gap-3">
        <button
          type="button"
          onClick={() => void run()}
          disabled={loading}
          className="uw-btn uw-btn-primary"
        >
          <Sparkles className="h-4 w-4" />{" "}
          {loading ? "Finding picks..." : "Get Tonight's Picks"}
        </button>
        {results.length > 0 ? (
          <button
            type="button"
            onClick={() => setResults([])}
            className="uw-btn uw-btn-ghost"
          >
            <RotateCcw className="h-4 w-4" /> Reset
          </button>
        ) : null}
      </div>

      {results.length > 0 ? (
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {results.map((item) => (
            <div key={item.id} className="space-y-2">
              <PosterCard item={item} />
              <p className="text-xs text-[#c2fb55]">{item.reasons[0]}</p>
            </div>
          ))}
        </div>
      ) : null}
    </ToolShell>
  );
}
