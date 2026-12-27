"use client";

import { useState } from "react";
import { Shuffle } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";
import { ToolShell } from "@/components/watch/ToolShell";
import { PosterCard } from "@/components/watch/PosterCard";

const GENRES = [
  { slug: "science-fiction", name: "Science Fiction" },
  { slug: "thriller", name: "Thriller" },
  { slug: "drama", name: "Drama" },
  { slug: "animation", name: "Animation" },
  { slug: "documentary", name: "Documentary" },
  { slug: "mystery", name: "Mystery" },
  { slug: "romance", name: "Romance" },
];

export default function GenrePickerPage() {
  const [picked, setPicked] = useState<{ slug: string; name: string } | null>(
    null,
  );
  const [items, setItems] = useState<TitleCard[]>([]);

  async function spin() {
    const g = GENRES[Math.floor(Math.random() * GENRES.length)]!;
    setPicked(g);
    const res = await fetch(
      `/api/watch/discover?genre=${encodeURIComponent(g.slug)}&limit=6`,
    );
    if (res.ok) {
      const d = (await res.json()) as { items: TitleCard[] };
      setItems(d.items);
    }
  }

  return (
    <ToolShell
      title="Random Genre Picker"
      description="Spin a random genre and immediately see top verified titles in that category."
    >
      <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-white/10 bg-[#151619] p-6">
        <button
          type="button"
          onClick={() => void spin()}
          className="uw-btn uw-btn-primary"
        >
          <Shuffle className="h-4 w-4" /> Pick a Random Genre
        </button>
        {picked ? (
          <span className="text-lg font-bold text-[#c2fb55]">
            Selected: {picked.name}
          </span>
        ) : null}
      </div>

      {items.length > 0 ? (
        <div className="grid grid-cols-2 gap-5 sm:grid-cols-3 md:grid-cols-6">
          {items.map((item) => (
            <PosterCard key={item.id} item={item} />
          ))}
        </div>
      ) : null}
    </ToolShell>
  );
}
