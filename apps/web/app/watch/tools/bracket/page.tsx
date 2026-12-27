"use client";

import { useEffect, useState } from "react";
import { Trophy, RotateCcw } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";
import { ToolShell } from "@/components/watch/ToolShell";

export default function BracketPage() {
  const [seedPool, setSeedPool] = useState<TitleCard[]>([]);
  const [round, setRound] = useState<TitleCard[]>([]);
  const [winners, setWinners] = useState<TitleCard[]>([]);
  const [pairIndex, setPairIndex] = useState(0);
  const [champion, setChampion] = useState<TitleCard | null>(null);

  useEffect(() => {
    fetch("/api/watch/discover?limit=8")
      .then((r) => r.json())
      .then((d: { items: TitleCard[] }) => {
        const eight = d.items.slice(0, 8);
        setSeedPool(eight);
        setRound(eight);
      });
  }, []);

  function pick(chosen: TitleCard) {
    const nextWinners = [...winners, chosen];
    if (pairIndex + 2 < round.length) {
      setWinners(nextWinners);
      setPairIndex(pairIndex + 2);
    } else if (nextWinners.length === 1) {
      setChampion(nextWinners[0]!);
    } else {
      setRound(nextWinners);
      setWinners([]);
      setPairIndex(0);
    }
  }

  function reset() {
    setRound(seedPool);
    setWinners([]);
    setPairIndex(0);
    setChampion(null);
  }

  const left = round[pairIndex];
  const right = round[pairIndex + 1];

  return (
    <ToolShell
      title="Movie Bracket Tournament"
      description="Pit 8 titles head-to-head in an elimination bracket to crown tonight's winner."
    >
      {champion ? (
        <div className="space-y-4 rounded-2xl border border-[#c2fb55]/40 bg-[#151619] p-8 text-center">
          <Trophy className="mx-auto h-10 w-10 text-[#c2fb55]" />
          <h2 className="text-2xl font-bold text-white">
            Tournament Champion: {champion.title}
          </h2>
          <button
            type="button"
            onClick={reset}
            className="uw-btn uw-btn-primary"
          >
            <RotateCcw className="h-4 w-4" /> Play Again
          </button>
        </div>
      ) : left && right ? (
        <div className="space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-[#c2fb55]">
            Round of {round.length} · Match {pairIndex / 2 + 1}
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            {[left, right].map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => pick(c)}
                className="rounded-2xl border border-white/15 bg-[#151619] p-6 text-left transition hover:border-[#c2fb55]"
              >
                <span className="text-xs uppercase text-[#c2fb55]">
                  {c.media_type} · {c.release_year ?? "TBA"}
                </span>
                <h3 className="mt-1 text-xl font-bold text-white">{c.title}</h3>
                {c.tagline ? (
                  <p className="mt-2 text-xs text-[#acadb1]">{c.tagline}</p>
                ) : null}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <p className="text-sm text-[#acadb1]">Loading tournament bracket...</p>
      )}
    </ToolShell>
  );
}
