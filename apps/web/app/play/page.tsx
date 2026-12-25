import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarDays } from "lucide-react";
import { GameCard, Grid, Rail } from "@/components/play/game-card";
import {
  ContinueRail,
  FeaturedRail,
  ForYouRail,
  PopularRail,
  RandomButton,
} from "@/components/play/library";
import { Showcase } from "@/components/play/showcase";
import { AdSlot } from "@/components/ads/ad-slot";
import { cards, categories, collections, games } from "@/lib/play/games";

export const metadata: Metadata = {
  title: "Play free online games",
  description: `${games.length} free open-source games in your browser: puzzles, chess, solitaire, arcade and more. No download or account needed.`,
  alternates: { canonical: "/play" },
};

const find = (slugs: string[]) =>
  slugs.flatMap((s) => cards.find((g) => g.slug === s) ?? []);
const by = (...ids: string[]) =>
  ids.flatMap((id) => cards.filter((g) => g.category === id));

const showcase = find([
  "hexgl",
  "gem-cascade",
  "chess",
  "second-look",
  "penalty-shootout",
]);
const picks = find([
  "klondike",
  "queens",
  "2048",
  "traffic-escape",
  "pinball",
  "checkers",
  "water-sort",
  "archery",
]);
const daily = find(["mini-sudoku", "star-battle", "tango", "tents"]);
const words = find([
  "mini-crossword",
  "word-search",
  "compound-words",
  "synonym-match",
  "word-ladder",
  "hidden-proverb",
  "pangram-hunt",
  "cryptogram",
  "letter-weaver",
  "word-scramble",
  "define-me",
  "proverb-match",
]);
/** The board shown on each category tile, from public/play/boards. */
const boards: Record<string, string> = {
  puzzle: "gem-cascade",
  brain: "lights-out",
  board: "chess",
  card: "klondike",
  arcade: "breakout",
  word: "mini-crossword",
  sports: "darts",
  action: "space-huggers",
  strategy: "turret-lines",
  racing: "hexgl",
  simulation: "parable-of-the-polygons",
};
const moods = [
  { slug: "relaxing", show: ["ball-sort", "mahjong-solitaire", "tango"] },
  { slug: "two-player", show: ["connect-four", "reversi", "checkers"] },
  { slug: "five-minute-breaks", show: ["snake", "darts", "lights-out"] },
].flatMap((m) => {
  const set = collections.find((c) => c.slug === m.slug);
  return set
    ? [{ ...set, show: m.show, count: cards.filter(set.match).length }]
    : [];
});
/** Rails are a taste; "See all" has the rest. */
const RAIL = 14;

export default function PlayPage() {
  return (
    <>
      <header className="pl-intro">
        <h1>{games.length} free games. Open and play.</h1>
        <p className="pl-muted">
          Open-source games, checked for licensing and credited to their makers.
          No download, no account.
        </p>
        <RandomButton slugs={cards.map((g) => g.slug)} />
      </header>

      <Showcase games={showcase} />
      <ContinueRail all={cards} />

      <nav className="pl-tiles" aria-label="Game categories">
        {categories.map((c) => (
          <Link
            key={c.id}
            href={`/play/category/${c.id}`}
            className="pl-tile"
            data-cat={c.id}
          >
            <span className="pl-tile-name">{c.name}</span>
            <span className="pl-tile-count">
              {by(c.id).length} {by(c.id).length === 1 ? "game" : "games"}
            </span>
            {boards[c.id] && (
              <img src={`/play/boards/${boards[c.id]}.webp`} alt="" />
            )}
          </Link>
        ))}
      </nav>

      <FeaturedRail all={cards} />
      <PopularRail all={cards} />
      <ForYouRail all={cards} />

      <section className="pl-section">
        <div className="pl-section-head">
          <h2>Editor’s picks</h2>
          <Link href="/play/games" className="pl-more">
            See all games
          </Link>
        </div>
        <Grid games={picks} />
      </section>

      <section className="pl-daily">
        <div className="pl-daily-copy">
          <CalendarDays size={26} aria-hidden />
          <h2>A new board every day</h2>
          <p>
            {cards.filter((g) => g.daily).length} games get a fresh board each
            day, the same one for every player.
          </p>
          <Link href="/play/daily" className="pl-btn pl-primary">
            Today’s boards <ArrowRight size={16} aria-hidden />
          </Link>
        </div>
        <div className="pl-daily-games">
          {daily.map((g) => (
            <GameCard key={g.slug} game={g} />
          ))}
        </div>
      </section>

      <Rail
        title="Puzzle games"
        href="/play/category/puzzle"
        games={by("puzzle").slice(0, RAIL)}
      />
      <Rail
        title="Board games"
        href="/play/category/board"
        games={by("board").slice(0, RAIL)}
      />
      <Rail
        title="Arcade and racing"
        href="/play/category/arcade"
        games={by("racing", "arcade").slice(0, RAIL)}
      />

      <section className="pl-section">
        <div className="pl-section-head">
          <h2>Pick by mood</h2>
        </div>
        <div className="pl-moods">
          {moods.map((m) => (
            <Link
              key={m.slug}
              href={`/play/collection/${m.slug}`}
              className="pl-mood"
            >
              <span className="pl-fan" aria-hidden>
                {m.show.map((slug) => (
                  <img
                    key={slug}
                    src={`/play/cards/${slug}.webp`}
                    alt=""
                    loading="lazy"
                  />
                ))}
              </span>
              <span className="pl-mood-name">
                {m.name} <ArrowRight size={18} aria-hidden />
              </span>
              <span className="pl-muted">{m.blurb}</span>
              <span className="pl-count">{m.count} games</span>
            </Link>
          ))}
        </div>
      </section>
      <AdSlot placement="category_infeed" pageType="directory" />

      <Rail
        title="Brain games"
        href="/play/category/brain"
        games={by("brain").slice(0, RAIL)}
      />
      <Rail title="Card games" href="/play/category/card" games={by("card")} />
      <Rail title="Word games" href="/play/category/word" games={words} />
      <Rail title="Sports" href="/play/category/sports" games={by("sports")} />
      <Rail
        title="Action and strategy"
        href="/play/category/action"
        games={by("action", "strategy")}
      />
      <p className="pl-note">
        <Link href="/play/credits">Credits and licences</Link> ·{" "}
        <Link href="/play/licensing">Licensing and takedowns</Link> ·{" "}
        <Link href="/play/policies">Privacy and community rules</Link>
      </p>
    </>
  );
}
