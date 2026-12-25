"use client";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Heart,
  Play,
  Smartphone,
} from "lucide-react";
import { useRef } from "react";
import type { Card } from "@/lib/play/games";
import { useFavorite } from "@/lib/play/store";
import { useConfig } from "./service";

export function FavoriteButton({
  slug,
  title,
  className = "pl-fav",
}: {
  slug: string;
  title: string;
  className?: string;
}) {
  const [on, toggle] = useFavorite(slug);
  return (
    <button
      type="button"
      className={className}
      aria-pressed={on}
      aria-label={`Favorite ${title}`}
      onClick={toggle}
    >
      <Heart size={17} fill={on ? "currentColor" : "none"} aria-hidden />
    </button>
  );
}

export function GameCard({ game, eager }: { game: Card; eager?: boolean }) {
  // Operators can withdraw a game without a redeploy.
  if (useConfig().hidden.includes(game.slug)) return null;
  return (
    <article className="pl-card" data-cat={game.category}>
      <Link href={`/play/${game.slug}`} className="pl-card-link">
        <span className="pl-thumb">
          {/* Real boards, captured by apps/play-games/scripts/card-art.mjs */}
          <img
            src={`/play/cards/${game.slug}.webp`}
            alt=""
            width={800}
            height={600}
            loading={eager ? "eager" : "lazy"}
            decoding="async"
          />
          <span className="pl-play-pill" aria-hidden>
            <Play size={14} fill="currentColor" /> Play
          </span>
        </span>
        <span className="pl-card-title">{game.title}</span>
        <span className="pl-card-meta">
          <span className="pl-dot" aria-hidden />
          {game.category}
          {game.input.includes("t") && (
            <span title="Works with touch">
              <Smartphone size={12} aria-hidden />
              <span className="sr-only">Works with touch</span>
            </span>
          )}
          {game.daily && (
            <span title="Daily board">
              <CalendarDays size={12} aria-hidden />
              <span className="sr-only">Daily board</span>
            </span>
          )}
        </span>
      </Link>
      <FavoriteButton slug={game.slug} title={game.title} />
    </article>
  );
}

export function Grid({ games }: { games: Card[] }) {
  return (
    <div className="pl-grid">
      {games.map((g) => (
        <GameCard key={g.slug} game={g} />
      ))}
    </div>
  );
}

export function Rail({
  title,
  href,
  games,
}: {
  title: string;
  href?: string;
  games: Card[];
}) {
  const rail = useRef<HTMLDivElement>(null);
  if (!games.length) return null;
  const move = (way: number) =>
    rail.current?.scrollBy({ left: way * rail.current.clientWidth * 0.8 });
  return (
    <section className="pl-section">
      <div className="pl-section-head">
        <h2>{title}</h2>
        {href && (
          <Link
            href={href}
            className="pl-more"
            aria-label={`See all: ${title}`}
          >
            See all
          </Link>
        )}
        {games.length > 4 && (
          <span className="pl-arrows">
            <button
              type="button"
              aria-label={`Scroll ${title} back`}
              onClick={() => move(-1)}
            >
              <ArrowLeft size={17} aria-hidden />
            </button>
            <button
              type="button"
              aria-label={`Scroll ${title} forward`}
              onClick={() => move(1)}
            >
              <ArrowRight size={17} aria-hidden />
            </button>
          </span>
        )}
      </div>
      <div
        ref={rail}
        className="pl-rail"
        tabIndex={0}
        role="group"
        aria-label={title}
      >
        {games.map((g) => (
          <GameCard key={g.slug} game={g} />
        ))}
      </div>
    </section>
  );
}
