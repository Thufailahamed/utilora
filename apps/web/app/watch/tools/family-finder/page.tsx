"use client";

import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";
import { ToolShell } from "@/components/watch/ToolShell";
import { PosterCard } from "@/components/watch/PosterCard";

export default function FamilyFinderPage() {
  const [cert, setCert] = useState("G");
  const [maxRuntime, setMaxRuntime] = useState(120);
  const [items, setItems] = useState<TitleCard[]>([]);
  const [searched, setSearched] = useState(false);

  async function find() {
    setSearched(true);
    const res = await fetch(
      `/api/watch/discover?certification=${encodeURIComponent(cert)}&maxRuntime=${maxRuntime}&limit=12`,
    );
    if (res.ok) {
      const d = (await res.json()) as { items: TitleCard[] };
      setItems(d.items);
    }
  }

  return (
    <ToolShell
      title="Family Movie Finder"
      description="Filter exclusively by verified age classifications (G, PG, TV-PG) and runtime."
    >
      <div className="flex flex-wrap items-end gap-4 rounded-2xl border border-white/10 bg-[#151619] p-6">
        <div>
          <label className="mb-1.5 block text-xs text-[#acadb1]">
            Age Classification
          </label>
          <select
            value={cert}
            onChange={(e) => setCert(e.target.value)}
            className="rounded-lg border border-white/15 bg-[#090a0c] px-3 py-2 text-sm text-white"
          >
            <option value="G">G (All Ages)</option>
            <option value="PG">PG (Parental Guidance)</option>
            <option value="TV-PG">TV-PG</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-xs text-[#acadb1]">
            Max Runtime
          </label>
          <select
            value={maxRuntime}
            onChange={(e) => setMaxRuntime(Number(e.target.value))}
            className="rounded-lg border border-white/15 bg-[#090a0c] px-3 py-2 text-sm text-white"
          >
            <option value={90}>Under 90 min</option>
            <option value={120}>Under 2 hours</option>
            <option value={150}>Under 2.5 hours</option>
          </select>
        </div>
        <button
          type="button"
          onClick={() => void find()}
          className="uw-btn uw-btn-primary"
        >
          <ShieldCheck className="h-4 w-4" /> Find Family Titles
        </button>
      </div>

      {searched && items.length === 0 ? (
        <p className="text-sm text-[#acadb1]">
          No titles found for this certification &amp; runtime combination.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {items.map((item) => (
            <PosterCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </ToolShell>
  );
}
