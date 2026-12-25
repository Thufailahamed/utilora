"use client";
import Link from "next/link";
import { Play } from "lucide-react";
import { useState } from "react";
import type { Card } from "@/lib/play/games";
import { useConfig } from "./service";

/** The large picture at the top of Play. The small pictures switch it. */
export function Showcase({ games }: { games: Card[] }) {
  const hidden = useConfig().hidden;
  const list = games.filter((g) => !hidden.includes(g.slug));
  const [chosen, setChosen] = useState(games[0]?.slug);
  const game = list.find((g) => g.slug === chosen) ?? list[0];
  if (!game) return null;
  const scene = game.slug === "hexgl";
  return (
    <section
      className="pl-show"
      data-cat={game.category}
      data-scene={scene || undefined}
      aria-label="Featured games"
    >
      <div className="pl-show-art" key={game.slug} aria-hidden>
        <img
          src={
            scene
              ? `/play/hero/${game.slug}.webp`
              : `/play/boards/${game.slug}.webp`
          }
          alt=""
          fetchPriority="high"
        />
      </div>
      <div className="pl-show-copy" aria-live="polite">
        <h2>{game.title}</h2>
        <p>{game.description}</p>
        <Link href={`/play/${game.slug}`} className="pl-btn pl-primary">
          <Play size={16} fill="currentColor" aria-hidden /> Play{" "}
          <span className="sr-only">{game.title}</span>
        </Link>
      </div>
      <div className="pl-show-strip" role="group" aria-label="Choose a game">
        {list.map((g) => (
          <button
            key={g.slug}
            type="button"
            aria-pressed={g.slug === game.slug}
            aria-label={`Show ${g.title}`}
            onClick={() => setChosen(g.slug)}
          >
            <img src={`/play/cards/${g.slug}.webp`} alt="" />
          </button>
        ))}
      </div>
    </section>
  );
}
