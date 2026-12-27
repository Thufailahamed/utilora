"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Shuffle } from "lucide-react";
import { ToolShell } from "@/components/watch/ToolShell";

interface LibItem {
  titleId: string;
  slug: string;
  title: string;
  mediaType: string;
  status: string;
}

export default function WatchlistRandomizerPage() {
  const [pool, setPool] = useState<LibItem[]>([]);
  const [pick, setPick] = useState<LibItem | null>(null);

  useEffect(() => {
    fetch("/api/watch/library")
      .then(async (res) => {
        if (res.ok) {
          const d = (await res.json()) as {
            items: Array<{
              title_id: string;
              slug: string;
              title: string;
              media_type: string;
              status: string;
            }>;
          };
          setPool(
            d.items
              .filter((i) => i.status === "want_to_watch")
              .map((i) => ({
                titleId: i.title_id,
                slug: i.slug,
                title: i.title,
                mediaType: i.media_type,
                status: i.status,
              })),
          );
          return;
        }
        const raw = localStorage.getItem("utilora_library");
        if (raw) {
          const obj = JSON.parse(raw) as Record<string, LibItem>;
          setPool(
            Object.values(obj).filter((i) => i.status === "want_to_watch"),
          );
        }
      })
      .catch(() => {});
  }, []);

  function roll() {
    if (pool.length === 0) return;
    setPick(pool[Math.floor(Math.random() * pool.length)]!);
  }

  return (
    <ToolShell
      title="Watchlist Randomizer"
      description="Can't pick from your own Want to Watch list? Let the randomizer choose."
    >
      <div className="space-y-4 rounded-2xl border border-white/10 bg-[#151619] p-6">
        <p className="text-sm text-[#acadb1]">
          {pool.length} {pool.length === 1 ? "title" : "titles"} in your Want to
          Watch queue.
        </p>
        {pool.length === 0 ? (
          <Link href="/watch/discover" className="uw-btn uw-btn-primary">
            Add titles to your Watchlist first
          </Link>
        ) : (
          <button
            type="button"
            onClick={roll}
            className="uw-btn uw-btn-primary"
          >
            <Shuffle className="h-4 w-4" /> Pick from My Watchlist
          </button>
        )}
      </div>

      {pick ? (
        <div className="rounded-2xl border border-[#c2fb55]/40 bg-[#151619] p-6">
          <span className="text-xs font-semibold uppercase tracking-wider text-[#c2fb55]">
            Tonight&apos;s Pick
          </span>
          <h2 className="mt-1 text-2xl font-bold text-white">{pick.title}</h2>
          <Link
            href={
              ["tv", "miniseries", "anime"].includes(pick.mediaType)
                ? `/watch/tv/${pick.slug}`
                : `/watch/movie/${pick.slug}`
            }
            className="mt-4 inline-flex text-sm font-semibold text-[#c2fb55] hover:underline"
          >
            Open title details →
          </Link>
        </div>
      ) : null}
    </ToolShell>
  );
}
