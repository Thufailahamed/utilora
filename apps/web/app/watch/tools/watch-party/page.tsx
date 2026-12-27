"use client";

import { useEffect, useState } from "react";
import { Users, ThumbsUp, Trophy } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";

export default function WatchPartyPage() {
  const [candidates, setCandidates] = useState<TitleCard[]>([]);
  const [votes, setVotes] = useState<Record<string, number>>({});

  useEffect(() => {
    fetch("/api/watch/discover?limit=6")
      .then((r) => r.json())
      .then((d: { items: TitleCard[] }) => setCandidates(d.items));
  }, []);

  function vote(id: string) {
    setVotes((prev) => ({ ...prev, [id]: (prev[id] ?? 0) + 1 }));
  }

  const sorted = [...candidates].sort(
    (a, b) => (votes[b.id] ?? 0) - (votes[a.id] ?? 0),
  );
  const leader = sorted[0];

  return (
    <div className="space-y-8">
      <div>
        <h1 className="flex items-center gap-2 font-serif text-3xl font-bold text-white">
          <Users className="h-7 w-7 text-amber-400" /> Watch Party Picker
        </h1>
        <p className="mt-1 text-sm text-zinc-400">
          Pass the device or share your screen so everyone can vote on
          tonight&apos;s shortlist.
        </p>
      </div>

      {leader && (votes[leader.id] ?? 0) > 0 ? (
        <div className="flex items-center gap-3 rounded-xl border border-amber-400/40 bg-amber-400/10 p-4 text-sm text-amber-200">
          <Trophy className="h-5 w-5 text-amber-400" />
          <span>
            Current Leader: <strong>{leader.title}</strong> ({votes[leader.id]}{" "}
            votes)
          </span>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {candidates.map((c) => (
          <div
            key={c.id}
            className="flex items-center justify-between rounded-xl border border-white/10 bg-zinc-900/60 p-4"
          >
            <div>
              <p className="font-semibold text-white">{c.title}</p>
              <p className="text-xs text-zinc-400">
                {c.release_year ?? "TBA"} · {c.runtime_minutes ?? "—"}m
              </p>
            </div>
            <button
              type="button"
              onClick={() => vote(c.id)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-amber-400 hover:text-zinc-950"
            >
              <ThumbsUp className="h-3.5 w-3.5" /> {votes[c.id] ?? 0}
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
