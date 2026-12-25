"use client";
import Link from "next/link";
import { Shuffle } from "lucide-react";
import { useRouter } from "next/navigation";
import type { Card } from "@/lib/play/games";
import { useList, write } from "@/lib/play/store";
import { useEffect, useState } from "react";
import { hasPlayApi, playApi } from "@/lib/play/api";
import { Grid, Rail } from "./game-card";
import { useConfig } from "./service";

const pick = (all: Card[], slugs: string[]) =>
  slugs.flatMap((s) => all.find((g) => g.slug === s) ?? []);

export function ContinueRail({ all }: { all: Card[] }) {
  return (
    <Rail
      title="Continue playing"
      href="/play/recent"
      games={pick(all, useList("play.recent"))}
    />
  );
}

export function Saved({
  all,
  kind,
}: {
  all: Card[];
  kind: "favorites" | "recent";
}) {
  const slugs = useList(`play.${kind}`);
  const games = pick(all, slugs);
  if (!games.length)
    return (
      <div className="pl-empty">
        <p>
          {kind === "favorites"
            ? "Tap the heart on any game to keep it here."
            : "Games you open will show up here."}
        </p>
        <Link href="/play/games" className="pl-btn pl-primary">
          Browse games
        </Link>
      </div>
    );
  return (
    <>
      <p className="pl-muted">Saved on this device only.</p>
      <Grid games={games} />
      <button
        type="button"
        className="pl-btn"
        onClick={() =>
          confirm(`Clear your ${kind} list?`) && write(`play.${kind}`, [])
        }
      >
        Clear list
      </button>
    </>
  );
}

export function RandomButton({
  slugs,
  className = "pl-btn",
}: {
  slugs: string[];
  className?: string;
}) {
  const router = useRouter();
  return (
    <button
      type="button"
      className={className}
      onClick={() =>
        router.push(`/play/${slugs[Math.floor(Math.random() * slugs.length)]}`)
      }
    >
      <Shuffle size={16} aria-hidden /> Random game
    </button>
  );
}

/** Suggestions from the categories you play most, computed on this device. */
export function ForYouRail({ all }: { all: Card[] }) {
  const recent = useList("play.recent");
  const tally = new Map<string, number>();
  for (const game of pick(all, recent))
    tally.set(game.category, (tally.get(game.category) ?? 0) + 1);
  const games = [...tally.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .flatMap(([id]) =>
      all
        .filter((g) => g.category === id && !recent.includes(g.slug))
        .slice(0, 6),
    );
  return <Rail title="Picked for you" games={games} />;
}

export function FeaturedRail({ all }: { all: Card[] }) {
  return <Rail title="Featured now" games={pick(all, useConfig().featured)} />;
}

/** Shown only when the service has real play counts. */
export function PopularRail({ all }: { all: Card[] }) {
  const [slugs, setSlugs] = useState<string[]>([]);
  useEffect(() => {
    if (!hasPlayApi) return;
    void playApi<{ entries: { slug: string }[] }>("/popular")
      .then((r) => setSlugs(r.entries.map((e) => e.slug)))
      .catch(() => {});
  }, []);
  return <Rail title="Popular this week" games={pick(all, slugs)} />;
}
