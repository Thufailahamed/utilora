"use client";

import { useState } from "react";
import { HeartHandshake } from "lucide-react";
import { ToolShell } from "@/components/watch/ToolShell";

const GENRE_OPTIONS = [
  "Sci-Fi",
  "Thriller",
  "Drama",
  "Comedy",
  "Anime",
  "Documentary",
  "Romance",
];

export default function CompatibilityPage() {
  const [personA, setPersonA] = useState<string[]>([
    "Sci-Fi",
    "Thriller",
    "Drama",
  ]);
  const [personB, setPersonB] = useState<string[]>([
    "Thriller",
    "Drama",
    "Romance",
  ]);

  function toggle(
    list: string[],
    setList: (v: string[]) => void,
    item: string,
  ) {
    setList(
      list.includes(item) ? list.filter((x) => x !== item) : [...list, item],
    );
  }

  const union = new Set([...personA, ...personB]);
  const shared = personA.filter((g) => personB.includes(g));
  const pct =
    union.size > 0 ? Math.round((shared.length / union.size) * 100) : 0;

  return (
    <ToolShell
      title="Movie Taste Compatibility Calculator"
      description="Compare two viewers' favourite genres to calculate shared taste overlap."
    >
      <div className="grid gap-6 md:grid-cols-2">
        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#151619] p-6">
          <h2 className="text-sm font-semibold text-white">
            Viewer A Favourite Genres
          </h2>
          <div className="flex flex-wrap gap-2">
            {GENRE_OPTIONS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => toggle(personA, setPersonA, g)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                  personA.includes(g)
                    ? "bg-[#c2fb55] text-[#0a1002]"
                    : "border border-white/15 text-zinc-300"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-white/10 bg-[#151619] p-6">
          <h2 className="text-sm font-semibold text-white">
            Viewer B Favourite Genres
          </h2>
          <div className="flex flex-wrap gap-2">
            {GENRE_OPTIONS.map((g) => (
              <button
                key={g}
                type="button"
                onClick={() => toggle(personB, setPersonB, g)}
                className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                  personB.includes(g)
                    ? "bg-[#c2fb55] text-[#0a1002]"
                    : "border border-white/15 text-zinc-300"
                }`}
              >
                {g}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4 rounded-2xl border border-[#c2fb55]/30 bg-[#151619] p-6">
        <HeartHandshake className="h-8 w-8 text-[#c2fb55]" />
        <div>
          <p className="text-2xl font-bold text-white">
            {pct}% Taste Compatibility
          </p>
          <p className="text-xs text-[#acadb1]">
            Shared genres:{" "}
            {shared.length > 0
              ? shared.join(", ")
              : "None yet — try discovering something new together!"}
          </p>
        </div>
      </div>
    </ToolShell>
  );
}
