"use client";

import { useEffect, useState } from "react";
import { HelpCircle, RotateCcw } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";
import { ToolShell } from "@/components/watch/ToolShell";

export default function TriviaPage() {
  const [items, setItems] = useState<TitleCard[]>([]);
  const [idx, setIdx] = useState(0);
  const [score, setScore] = useState(0);
  const [answered, setAnswered] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/watch/discover?limit=12")
      .then((r) => r.json())
      .then((d: { items: TitleCard[] }) =>
        setItems(d.items.filter((t) => Boolean(t.release_year))),
      );
  }, []);

  const current = items[idx];
  const years = current
    ? Array.from(
        new Set([
          String(current.release_year),
          String((current.release_year ?? 2025) - 2),
          String((current.release_year ?? 2025) + 1),
          String((current.release_year ?? 2025) - 4),
        ]),
      ).sort()
    : [];

  return (
    <ToolShell
      title="Movie & Series Trivia"
      description="Test your cinema knowledge against verified release years and formats."
    >
      {!current ? (
        <p className="text-sm text-[#acadb1]">Loading trivia questions...</p>
      ) : (
        <div className="max-w-xl space-y-5 rounded-2xl border border-white/10 bg-[#151619] p-6">
          <div className="flex items-center justify-between text-xs text-[#acadb1]">
            <span>
              Question {idx + 1} of {Math.min(items.length, 6)}
            </span>
            <span className="font-semibold text-[#c2fb55]">Score: {score}</span>
          </div>
          <h2 className="flex items-center gap-2 text-xl font-bold text-white">
            <HelpCircle className="h-5 w-5 text-[#c2fb55]" />
            In what year was &ldquo;{current.title}&rdquo; ({current.media_type}
            ) released?
          </h2>
          <div className="grid grid-cols-2 gap-3">
            {years.map((y) => {
              const correct = y === String(current.release_year);
              const picked = answered === y;
              return (
                <button
                  key={y}
                  type="button"
                  disabled={answered !== null}
                  onClick={() => {
                    setAnswered(y);
                    if (correct) setScore((s) => s + 1);
                  }}
                  className={`rounded-xl border p-3.5 text-sm font-semibold transition ${
                    answered === null
                      ? "border-white/15 bg-[#090a0c] text-white hover:border-[#c2fb55]"
                      : correct
                        ? "border-[#c2fb55] bg-[#c2fb55]/15 text-[#c2fb55]"
                        : picked
                          ? "border-rose-500 bg-rose-500/15 text-rose-300"
                          : "border-white/10 bg-[#090a0c]/50 text-zinc-500"
                  }`}
                >
                  {y}
                </button>
              );
            })}
          </div>
          <div className="flex gap-3">
            {answered !== null && idx + 1 < Math.min(items.length, 6) ? (
              <button
                type="button"
                onClick={() => {
                  setIdx((i) => i + 1);
                  setAnswered(null);
                }}
                className="uw-btn uw-btn-primary"
              >
                Next Question
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => {
                setIdx(0);
                setScore(0);
                setAnswered(null);
              }}
              className="uw-btn uw-btn-ghost"
            >
              <RotateCcw className="h-4 w-4" /> Restart
            </button>
          </div>
        </div>
      )}
    </ToolShell>
  );
}
