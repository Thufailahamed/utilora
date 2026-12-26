"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Check, Share2 } from "lucide-react";
import type { Card } from "@/lib/play/games";
import { dailyPick, today } from "@/lib/play/progress";
import { useProgress } from "@/lib/play/store";
import { GameCard } from "./game-card";

export function Daily({ all }: { all: Card[] }) {
  const progress = useProgress();
  const [date, setDate] = useState("");
  const [note, setNote] = useState("");
  useEffect(() => setDate(today()), []);
  if (!date) return <p className="pl-muted">Loading today’s challenges…</p>;

  const solvedToday = progress.daily[date] ?? [];
  const done = (slug: string) =>
    solvedToday.some((x) => x.startsWith(`${slug}:`));
  const boards = all.filter((g) => g.daily);
  const program = (["brain", "puzzle", "word"] as const).flatMap((id) => {
    const pool = all.filter((g) => g.category === id && !g.daily);
    return pool.length ? [dailyPick(pool, date, id)] : [];
  });
  const month = Array.from({ length: 35 }, (_, i) =>
    today(new Date(Date.parse(`${date}T00:00:00Z`) - (34 - i) * 864e5)),
  );
  const week = month.slice(-7);
  const weekSolved = week.reduce(
    (n, d) => n + (progress.daily[d]?.length ?? 0),
    0,
  );

  async function share() {
    const names = solvedToday.map((x) => {
      const [slug, diff] = x.split(":");
      return `${all.find((g) => g.slug === slug)?.title ?? slug} (${diff})`;
    });
    const text = `ZappyKit Play ${date}: solved ${names.join(", ")}`;
    try {
      if (navigator.share) await navigator.share({ text });
      else {
        await navigator.clipboard.writeText(text);
        setNote("Result copied");
      }
    } catch {
      /* cancelled */
    }
  }

  return (
    <>
      <div className="pl-stats">
        <div>
          <strong>
            {boards.filter((g) => done(g.slug)).length}/{boards.length}
          </strong>
          <span>boards solved today</span>
        </div>
        <div>
          <strong>{weekSolved}</strong>
          <span>solved in 7 days</span>
        </div>
        <div>
          <strong>
            {week.filter((d) => progress.days.includes(d)).length}/7
          </strong>
          <span>days played this week</span>
        </div>
      </div>
      {solvedToday.length > 0 && (
        <p>
          <button type="button" className="pl-btn" onClick={share}>
            <Share2 size={16} aria-hidden /> Share today’s result
          </button>{" "}
          <span role="status" className="pl-muted">
            {note}
          </span>
        </p>
      )}

      <section className="pl-section">
        <h2>Today’s training</h2>
        <p className="pl-muted">
          Three games picked for {date}. The same for everyone.
        </p>
        <div className="pl-grid">
          {program.map((g) => (
            <div key={g.slug} className="pl-mark">
              <GameCard game={g} />
              {progress.games[g.slug]?.last === date && (
                <span className="pl-done">
                  <Check size={14} aria-hidden /> Played
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="pl-section">
        <h2>Daily boards</h2>
        <p className="pl-muted">
          A new board at midnight UTC. Choose the difficulty inside the game.
        </p>
        <div className="pl-grid">
          {boards.map((g) => (
            <div key={g.slug} className="pl-mark">
              <GameCard game={g} />
              {done(g.slug) && (
                <span className="pl-done">
                  <Check size={14} aria-hidden /> Solved
                </span>
              )}
            </div>
          ))}
        </div>
      </section>

      <section className="pl-section">
        <h2>Your last five weeks</h2>
        <ol className="pl-calendar">
          {month.map((d) => {
            const n = progress.daily[d]?.length ?? 0;
            const played = progress.days.includes(d);
            return (
              <li
                key={d}
                data-level={n > 2 ? 3 : n ? 2 : played ? 1 : 0}
                aria-label={`${d}: ${n} boards solved${played ? ", played" : ""}`}
              >
                <span aria-hidden>{Number(d.slice(8))}</span>
                {n > 0 && <small aria-hidden>{n}</small>}
              </li>
            );
          })}
        </ol>
        <p className="pl-muted">
          Saved on this device{" "}
          <Link href="/play/profile">or in your profile</Link>.
        </p>
      </section>
    </>
  );
}
