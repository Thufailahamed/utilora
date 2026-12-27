"use client";

import { useEffect, useState } from "react";
import { Gamepad2, CheckCircle2, XCircle } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";

export default function DailyQuizPage() {
  const [pool, setPool] = useState<TitleCard[]>([]);
  const [target, setTarget] = useState<TitleCard | null>(null);
  const [guess, setGuess] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/watch/discover?limit=12")
      .then((r) => r.json())
      .then((d: { items: TitleCard[] }) => {
        const withTagline = d.items.filter((t) => Boolean(t.tagline));
        setPool(withTagline.slice(0, 4));
        if (withTagline[0]) setTarget(withTagline[0]);
      });
  }, []);

  if (!target) {
    return (
      <div className="p-8 text-sm text-zinc-400">
        Loading today&apos;s movie challenge...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-2xl space-y-6 rounded-2xl border border-white/10 bg-zinc-900/60 p-8">
      <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-amber-400">
        <Gamepad2 className="h-4 w-4" /> Daily Movie Challenge
      </div>
      <h1 className="font-serif text-2xl font-bold text-white">
        Which {target.release_year} {target.media_type} has this tagline?
      </h1>
      <blockquote className="rounded-xl border border-amber-400/20 bg-black/40 p-5 font-serif text-lg italic text-amber-200">
        &ldquo;{target.tagline}&rdquo;
      </blockquote>

      <div className="grid gap-3 sm:grid-cols-2">
        {pool.map((opt) => {
          const picked = guess === opt.id;
          const isCorrect = opt.id === target.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setGuess(opt.id)}
              className={`flex items-center justify-between rounded-xl border p-4 text-left text-sm font-semibold transition ${
                guess === null
                  ? "border-white/10 bg-zinc-950 text-white hover:border-amber-400/50"
                  : isCorrect
                    ? "border-emerald-400 bg-emerald-400/15 text-emerald-300"
                    : picked
                      ? "border-rose-400 bg-rose-400/15 text-rose-300"
                      : "border-white/10 bg-zinc-950/40 text-zinc-500"
              }`}
            >
              <span>{opt.title}</span>
              {guess !== null && isCorrect ? (
                <CheckCircle2 className="h-4 w-4" />
              ) : null}
              {guess !== null && picked && !isCorrect ? (
                <XCircle className="h-4 w-4" />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
