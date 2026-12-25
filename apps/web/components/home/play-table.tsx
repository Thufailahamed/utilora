"use client";

import { useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, Shuffle } from "lucide-react";
import { motionOff } from "./motion";
import { WeightText } from "./weight-text";
import type { TableGame, TableSuit } from "./worlds-data";

const HAND = 7;
/** The opening hand is the same for everyone: one or two of each kind. */
const opening = (suits: TableSuit[]) =>
  [0, 1]
    .flatMap((round) => suits.map((suit) => suit.games[round]))
    .filter((game): game is TableGame => Boolean(game))
    .slice(0, HAND);

function shuffled<T>(items: T[]) {
  const deck = [...items];
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j]!, deck[i]!];
  }
  return deck;
}

/** A hand of real games. Deal again, or keep to one kind. */
export function PlayTable({
  suits,
  gameCount,
}: {
  suits: TableSuit[];
  gameCount: number;
}) {
  const [suit, setSuit] = useState("all");
  const [hand, setHand] = useState(() => opening(suits));
  const [deal, setDeal] = useState(0);
  const busy = useRef(false);
  const table = useRef<HTMLUListElement>(null);

  const dealFrom = (id: string) => {
    if (busy.current) return;
    const pool =
      id === "all"
        ? suits.flatMap((entry) => entry.games)
        : (suits.find((entry) => entry.id === id)?.games ?? []);
    const next = () => {
      busy.current = false;
      const fresh = pool.filter((game) => !hand.includes(game));
      setHand(
        [
          ...shuffled(fresh),
          ...shuffled(pool.filter((g) => hand.includes(g))),
        ].slice(0, HAND),
      );
      setDeal((n) => n + 1);
      table.current?.scrollTo({ left: 0 });
    };
    setSuit(id);
    const cards = Array.from(table.current?.children ?? []);
    if (motionOff() || !cards.length) return next();
    // The old hand is swept off the table before the new one lands.
    busy.current = true;
    const swept = cards.map(
      (card, i) =>
        card.animate(
          [{ translate: "0 0" }, { translate: "0 130%", opacity: 0 }],
          {
            duration: 260,
            delay: i * 24,
            easing: "cubic-bezier(.5,0,.8,.4)",
            fill: "forwards",
          },
        ).finished,
    );
    Promise.allSettled(swept).then(next);
  };

  return (
    <section className="wd pt" aria-labelledby="play-title">
      <div className="wd-panel">
        <header className="ut-head">
          <h2 id="play-title">
            <WeightText>Pick a card. Play it.</WeightText>
          </h2>
          <p>
            {gameCount} games that open in the tab. Nothing to download and
            nothing to sign up for.
          </p>
        </header>
        <ul
          ref={table}
          key={deal}
          className="pt-hand"
          style={{ "--count": hand.length } as CSSProperties}
        >
          {hand.map((game, i) => (
            <li
              key={game.slug}
              style={
                { "--i": i, "--at": i - (hand.length - 1) / 2 } as CSSProperties
              }
            >
              <Link
                href={`/play/${game.slug}`}
                prefetch={false}
                data-cur="Play"
              >
                <img
                  src={`/play/cards/${game.slug}.webp`}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
                <span>
                  <strong>{game.title}</strong>
                  <small>
                    {suits.find((entry) => entry.id === game.category)?.name},{" "}
                    {game.minutes} min
                  </small>
                </span>
              </Link>
            </li>
          ))}
        </ul>
        <div className="pt-bar">
          <div className="wd-chips" role="group" aria-label="Kind of game">
            {[{ id: "all", name: "Any kind" }, ...suits].map((entry) => (
              <button
                key={entry.id}
                type="button"
                aria-pressed={suit === entry.id}
                onClick={() => dealFrom(entry.id)}
              >
                {entry.name}
              </button>
            ))}
          </div>
          <div className="pt-actions">
            <button
              type="button"
              className="ut-btn is-lime"
              data-cur="Deal"
              onClick={() => dealFrom(suit)}
            >
              <Shuffle size={18} aria-hidden="true" /> Deal again
            </button>
            <Link className="ut-btn" href="/play">
              All games <ArrowRight size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
        <p className="sr-only" aria-live="polite">
          {deal > 0 && `New hand: ${hand.map((game) => game.title).join(", ")}`}
        </p>
      </div>
    </section>
  );
}
