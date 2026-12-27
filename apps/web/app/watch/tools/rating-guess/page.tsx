"use client";

import { useEffect, useState } from "react";
import { Star, RotateCcw } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";
import { ToolShell } from "@/components/watch/ToolShell";

export default function RatingGuessPage() {
  const [pool, setPool] = useState<TitleCard[]>([]);
  const [idx, setIdx] = useState(0);
  const [guess, setGuess] = useState(8.0);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    fetch("/api/watch/discover?limit=12")
      .then((r) => r.json())
      .then((d: { items: TitleCard[] }) =>
        setPool(d.items.filter((t) => t.vote_average > 0)),
      );
  }, []);

  const current = pool[idx];
  const diff = current ? Math.abs(current.vote_average - guess) : 0;

  return (
    <ToolShell
      title="Movie Rating Guessing Challenge"
      description="Guess the verified rating (1–10) within ±0.5 to score a bullseye."
    >
      {!current ? (
        <p className="text-sm text-[#acadb1]">Loading rated titles...</p>
      ) : (
        <div className="max-w-xl space-y-5 rounded-2xl border border-white/10 bg-[#151619] p-6">
          <span className="text-xs uppercase tracking-wider text-[#c2fb55]">
            {current.media_type} · {current.release_year}
          </span>
          <h2 className="text-2xl font-bold text-white">{current.title}</h2>

          <div className="space-y-2">
            <label className="block text-sm text-[#acadb1]">
              Your guess:{" "}
              <strong className="text-[#c2fb55]">
                {guess.toFixed(1)} / 10
              </strong>
            </label>
            <input
              type="range"
              min={1}
              max={10}
              step={0.1}
              value={guess}
              disabled={submitted}
              onChange={(e) => setGuess(Number(e.target.value))}
              className="w-full accent-[#c2fb55]"
            />
          </div>

          {submitted ? (
            <div className="rounded-xl bg-black/30 p-4 text-sm">
              <p className="flex items-center gap-2 font-semibold text-white">
                <Star className="h-4 w-4 text-[#c2fb55] fill-current" /> Actual
                Rating: {current.vote_average.toFixed(1)} / 10
              </p>
              <p className="mt-1 text-xs text-[#acadb1]">
                {diff <= 0.5
                  ? "Bullseye! Within ±0.5."
                  : `Off by ${diff.toFixed(1)}.`}
              </p>
            </div>
          ) : null}

          <div className="flex gap-3">
            {!submitted ? (
              <button
                type="button"
                onClick={() => setSubmitted(true)}
                className="uw-btn uw-btn-primary"
              >
                Lock In Guess
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setIdx((i) => (i + 1) % pool.length);
                  setSubmitted(false);
                }}
                className="uw-btn uw-btn-primary"
              >
                <RotateCcw className="h-4 w-4" /> Next Title
              </button>
            )}
          </div>
        </div>
      )}
    </ToolShell>
  );
}
