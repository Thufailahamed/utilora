// Pure progress rules: what happened on this device, and what it has earned.
export interface GameStat {
  plays: number;
  wins: number;
  best?: number;
  last: string;
}
export interface Progress {
  games: Record<string, GameStat>;
  /** Days with any play, newest last (UTC, YYYY-MM-DD). */
  days: string[];
  /** Daily boards solved: date to "slug:difficulty". */
  daily: Record<string, string[]>;
}
export type Happening =
  | { type: "play" }
  | { type: "result"; won: boolean }
  | { type: "score"; score: number }
  | { type: "daily"; diff: string; date: string };

export const emptyProgress: Progress = { games: {}, days: [], daily: {} };
export const today = (now = new Date()) => now.toISOString().slice(0, 10);
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const union = (a: string[], b: string[], keep: number) =>
  [...new Set([...a, ...b])].sort().slice(-keep);

export function apply(
  progress: Progress,
  slug: string,
  event: Happening,
  date = today(),
): Progress {
  const old = progress.games[slug] ?? { plays: 0, wins: 0, last: date };
  const stat = { ...old, last: date };
  let daily = progress.daily;
  if (event.type === "play") stat.plays++;
  if (event.type === "result" && event.won) stat.wins++;
  if (event.type === "score") stat.best = Math.max(stat.best ?? 0, event.score);
  if (event.type === "daily") {
    if (!DATE.test(event.date)) return progress;
    daily = {
      ...daily,
      [event.date]: union(
        daily[event.date] ?? [],
        [`${slug}:${event.diff.slice(0, 20)}`],
        60,
      ),
    };
  }
  return {
    games: { ...progress.games, [slug]: stat },
    days: union(progress.days, [date], 400),
    daily,
  };
}

/** Anything from storage or the server is reshaped before use. */
export function sanitize(value: unknown): Progress {
  const v = (value ?? {}) as Partial<Progress>;
  const games: Progress["games"] = {};
  for (const [slug, s] of Object.entries(v.games ?? {})) {
    if (!/^[a-z0-9-]{1,60}$/.test(slug) || !s) continue;
    games[slug] = {
      plays: Number(s.plays) || 0,
      wins: Number(s.wins) || 0,
      best: Number(s.best) || undefined,
      last: DATE.test(String(s.last)) ? s.last : today(),
    };
  }
  const days = Array.isArray(v.days) ? v.days.filter((d) => DATE.test(d)) : [];
  const daily: Progress["daily"] = {};
  for (const [date, list] of Object.entries(v.daily ?? {}))
    if (DATE.test(date) && Array.isArray(list))
      daily[date] = list.filter((x) => typeof x === "string").slice(0, 60);
  return { games, days, daily };
}

/** Combine two devices without double counting. */
export function merge(a: Progress, b: Progress): Progress {
  const games = { ...a.games };
  for (const [slug, s] of Object.entries(b.games)) {
    const x = games[slug];
    games[slug] = x
      ? {
          plays: Math.max(x.plays, s.plays),
          wins: Math.max(x.wins, s.wins),
          best: Math.max(x.best ?? 0, s.best ?? 0) || undefined,
          last: x.last > s.last ? x.last : s.last,
        }
      : s;
  }
  const daily = { ...a.daily };
  for (const [date, list] of Object.entries(b.daily))
    daily[date] = union(daily[date] ?? [], list, 60);
  return { games, days: union(a.days, b.days, 400), daily };
}

export function summary(p: Progress) {
  const stats = Object.values(p.games);
  const sum = (f: (s: GameStat) => number) =>
    stats.reduce((n, s) => n + f(s), 0);
  const solved = Object.values(p.daily).reduce((n, l) => n + l.length, 0);
  const played = stats.filter((s) => s.plays > 0).length;
  const wins = sum((s) => s.wins);
  // Replaying one game endlessly earns nothing extra.
  const xp = played * 20 + wins * 15 + solved * 40 + p.days.length * 10;
  const level = Math.floor(Math.sqrt(xp / 100)) + 1;
  return {
    played,
    plays: sum((s) => s.plays),
    wins,
    solved,
    days: p.days.length,
    xp,
    level,
    levelStart: (level - 1) ** 2 * 100,
    levelEnd: level ** 2 * 100,
  };
}

export function achievements(
  p: Progress,
  categoryOf: (slug: string) => string | undefined,
) {
  const s = summary(p);
  const inCategory = (id: string) =>
    Object.entries(p.games).filter(
      ([slug, g]) => g.plays > 0 && categoryOf(slug) === id,
    ).length;
  const explored = new Set(Object.keys(p.games).map(categoryOf)).size;
  return (
    [
      ["first", "First game", "Play any game.", s.played, 1],
      ["ten", "Getting around", "Play 10 different games.", s.played, 10],
      ["fifty", "Explorer", "Play 50 different games.", s.played, 50],
      ["wins", "On a roll", "Win 10 games.", s.wins, 10],
      [
        "puzzle",
        "Puzzle master",
        "Play 20 puzzle games.",
        inCategory("puzzle"),
        20,
      ],
      ["brain", "Sharp mind", "Play 10 brain games.", inCategory("brain"), 10],
      ["word", "Word wizard", "Play 10 word games.", inCategory("word"), 10],
      [
        "board",
        "Board regular",
        "Play 10 board games.",
        inCategory("board"),
        10,
      ],
      [
        "arcade",
        "Arcade explorer",
        "Play 10 arcade games.",
        inCategory("arcade"),
        10,
      ],
      ["all", "All-rounder", "Play games from 6 categories.", explored, 6],
      ["daily", "Daily solver", "Solve 7 daily boards.", s.solved, 7],
      ["month", "Regular", "Play on 30 different days.", s.days, 30],
    ] as const
  ).map(([id, name, description, value, target]) => ({
    id,
    name,
    description,
    value: Math.min(value, target),
    target,
    done: value >= target,
  }));
}

/** The same pick for everyone on a given date. */
export function dailyPick<T>(list: T[], date: string, salt: string): T {
  let h = 2166136261;
  for (const ch of `${date}:${salt}`)
    h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return list[h % list.length]!;
}
