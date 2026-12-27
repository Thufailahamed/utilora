"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock } from "lucide-react";

interface ViewedItem {
  slug: string;
  title: string;
  media_type: string;
  release_year?: number | null;
}

export function RecentlyViewedRow() {
  const [items, setItems] = useState<ViewedItem[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("utilora_recently_viewed");
      if (raw) {
        const parsed = JSON.parse(raw) as ViewedItem[];
        setItems(parsed.slice(0, 6));
      }
    } catch {
      // Ignore storage errors
    }
  }, []);

  if (items.length === 0) return null;

  return (
    <section className="space-y-3 rounded-xl border border-white/10 bg-white/[0.02] p-5">
      <div className="flex items-center gap-2 text-sm font-semibold text-white">
        <Clock className="h-4 w-4 text-amber-400" />
        <h2>Continue Exploring · Recently Viewed</h2>
      </div>
      <div className="flex flex-wrap gap-2.5">
        {items.map((item) => {
          const isTv =
            item.media_type === "tv" ||
            item.media_type === "miniseries" ||
            item.media_type === "anime";
          const href = isTv
            ? `/watch/tv/${item.slug}`
            : `/watch/movie/${item.slug}`;
          return (
            <Link
              key={item.slug}
              href={href}
              className="rounded-lg border border-white/10 bg-zinc-900/80 px-3.5 py-2 text-xs font-medium text-zinc-200 transition hover:border-amber-400/40 hover:text-amber-300"
            >
              {item.title} {item.release_year ? `(${item.release_year})` : ""}
            </Link>
          );
        })}
      </div>
    </section>
  );
}
