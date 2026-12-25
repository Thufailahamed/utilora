"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import type { Card } from "@/lib/play/games";
import { Grid } from "./game-card";

/** True when the words differ by at most one edit or one swapped pair. */
function near(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (i === a.length) return true;
  return (
    a.slice(i + 1) === b.slice(i + 1) ||
    a.slice(i + 1) === b.slice(i) ||
    a.slice(i) === b.slice(i + 1) ||
    (a[i] === b[i + 1] &&
      a[i + 1] === b[i] &&
      a.slice(i + 2) === b.slice(i + 2))
  );
}

/** Substring first, then small typos. */
export function score(game: Card, query: string): number {
  const q = query.toLowerCase().trim();
  if (!q) return 1;
  const title = game.title.toLowerCase();
  if (title.startsWith(q)) return 4;
  if (title.includes(q)) return 3;
  if (
    `${game.category} ${game.tags.join(" ")} ${game.description}`
      .toLowerCase()
      .includes(q)
  )
    return 2;
  if (q.length < 4) return 0;
  return title.split(/[^a-z0-9]+/).some((w) => near(w, q)) ? 1 : 0;
}

export function Browse({
  all,
  categories,
}: {
  all: Card[];
  categories: { id: string; name: string }[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [difficulty, setDifficulty] = useState("");
  const [mode, setMode] = useState("");
  const [sort, setSort] = useState("best");
  const [duration, setDuration] = useState("");

  useEffect(() => {
    const sync = () =>
      setQuery(new URLSearchParams(location.search).get("q") ?? "");
    sync();
    window.addEventListener("popstate", sync);
    window.addEventListener("play-search", sync);
    return () => {
      window.removeEventListener("popstate", sync);
      window.removeEventListener("play-search", sync);
    };
  }, []);

  const results = useMemo(
    () =>
      all
        .map((g) => ({ g, s: score(g, query) }))
        .filter(
          ({ g, s }) =>
            s > 0 &&
            (!category || g.category === category) &&
            (!difficulty || g.difficulty === difficulty) &&
            (!duration ||
              (duration === "short"
                ? g.minutes <= 5
                : duration === "medium"
                  ? g.minutes > 5 && g.minutes <= 10
                  : g.minutes > 10)) &&
            (!mode ||
              (mode === "2p"
                ? g.players > 1
                : mode === "daily"
                  ? g.daily
                  : mode === "online"
                    ? Boolean(g.capabilities.online)
                    : mode === "touch"
                      ? g.input.includes("t")
                      : g.input.includes("k"))),
        )
        .sort((a, b) =>
          sort === "az"
            ? a.g.title.localeCompare(b.g.title)
            : sort === "quick"
              ? a.g.minutes - b.g.minutes
              : b.s - a.s,
        )
        .map(({ g }) => g),
    [all, query, category, difficulty, duration, mode, sort],
  );

  const select = (
    label: string,
    value: string,
    set: (v: string) => void,
    options: [string, string][],
  ) => (
    <label className="pl-filter">
      <span className="sr-only">{label}</span>
      <select value={value} onChange={(e) => set(e.target.value)}>
        {options.map(([v, t]) => (
          <option key={v} value={v}>
            {t}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <>
      <div className="pl-filters">
        <label className="pl-filter pl-search-field">
          <Search size={16} aria-hidden />
          <span className="sr-only">Search games</span>
          <input
            type="search"
            placeholder="Search games"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {select("Category", category, setCategory, [
          ["", "All categories"],
          ...categories.map((c) => [c.id, c.name] as [string, string]),
        ])}
        {select("Difficulty", difficulty, setDifficulty, [
          ["", "Any difficulty"],
          ["Easy", "Easy"],
          ["Medium", "Medium"],
          ["Hard", "Hard"],
        ])}
        {select("Length", duration, setDuration, [
          ["", "Any length"],
          ["short", "Up to 5 minutes"],
          ["medium", "6 to 10 minutes"],
          ["long", "Over 10 minutes"],
        ])}
        {select("Play style", mode, setMode, [
          ["", "Any play style"],
          ["touch", "Touch"],
          ["keys", "Keyboard"],
          ["2p", "Two players"],
          ["online", "Online with a friend"],
          ["daily", "Daily board"],
        ])}
        {select("Sort", sort, setSort, [
          ["best", "Best match"],
          ["az", "A to Z"],
          ["quick", "Quickest first"],
        ])}
      </div>
      {query.trim().length > 1 && results.length > 0 && (
        <p className="pl-suggest">
          {results.slice(0, 5).map((g) => (
            <Link key={g.slug} href={`/play/${g.slug}`}>
              {g.title}
            </Link>
          ))}
        </p>
      )}
      <p className="pl-muted" role="status">
        {results.length} games
      </p>
      {results.length ? (
        <Grid games={results} />
      ) : (
        <div className="pl-empty">
          <p>No games match. Try fewer filters.</p>
        </div>
      )}
    </>
  );
}
