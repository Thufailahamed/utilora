"use client";

import { useEffect, useState } from "react";
import { RotateCcw, Layers } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";
import { ToolShell } from "@/components/watch/ToolShell";

const TIERS = ["S", "A", "B", "C", "D"] as const;

export default function TierListPage() {
  const [titles, setTitles] = useState<TitleCard[]>([]);
  const [tiers, setTiers] = useState<Record<string, string>>({});

  useEffect(() => {
    fetch("/api/watch/discover?limit=10")
      .then((r) => r.json())
      .then((d: { items: TitleCard[] }) => setTitles(d.items));
  }, []);

  return (
    <ToolShell
      title="Movie Tier List Maker"
      description="Rank films and series into S, A, B, C, and D tiers."
    >
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setTiers({})}
          className="uw-btn uw-btn-ghost"
        >
          <RotateCcw className="h-4 w-4" /> Reset Tiers
        </button>
      </div>

      <div className="space-y-3">
        {TIERS.map((tier) => {
          const inTier = titles.filter((t) => tiers[t.id] === tier);
          return (
            <div
              key={tier}
              className="flex min-h-[64px] items-center gap-4 rounded-xl border border-white/10 bg-[#151619] p-3"
            >
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#c2fb55] text-sm font-black text-[#0a1002]">
                {tier}
              </span>
              <div className="flex flex-wrap gap-2">
                {inTier.map((t) => (
                  <span
                    key={t.id}
                    className="rounded-lg border border-white/15 bg-[#090a0c] px-3 py-1.5 text-xs font-medium text-white"
                  >
                    {t.title}
                  </span>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <div className="space-y-3 rounded-2xl border border-white/10 bg-[#151619] p-5">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-white">
          <Layers className="h-4 w-4 text-[#c2fb55]" /> Assign Titles to Tiers
        </h2>
        <div className="grid gap-3 sm:grid-cols-2">
          {titles.map((t) => (
            <div
              key={t.id}
              className="flex items-center justify-between gap-2 rounded-lg bg-[#090a0c] px-3 py-2 text-xs"
            >
              <span className="truncate font-medium text-white">{t.title}</span>
              <div className="flex gap-1">
                {TIERS.map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => setTiers((p) => ({ ...p, [t.id]: tier }))}
                    className={`h-7 w-7 rounded font-bold ${
                      tiers[t.id] === tier
                        ? "bg-[#c2fb55] text-[#0a1002]"
                        : "border border-white/10 text-zinc-400 hover:text-white"
                    }`}
                  >
                    {tier}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </ToolShell>
  );
}
