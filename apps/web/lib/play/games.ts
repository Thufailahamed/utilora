import data from "./registry.generated.json";

export interface Game {
  slug: string;
  source: string;
  title: string;
  category: string;
  description: string;
  entry: string;
  input: string;
  players: number;
  minutes: number;
  difficulty: string;
  daily: boolean;
  tags: string[];
  featured?: boolean;
  heavy?: boolean;
  sections: [string, string[]][];
  capabilities: { highScore: boolean; daily: boolean; online?: boolean };
  license: string;
  developer: string;
  repo: string;
  commit: string;
  attribution: string;
  assets: string;
  modifications: string;
  sourceRequired: boolean;
  reviewDate: string;
  status: string;
}

export const games = (data as unknown as Game[]).filter(
  (g) => g.status === "published",
);

export const categories = [
  {
    id: "puzzle",
    name: "Puzzle",
    hue: 262,
    blurb: "Grid, number and path puzzles with real logic behind every board.",
  },
  {
    id: "brain",
    name: "Brain",
    hue: 190,
    blurb: "Memory, deduction and spatial reasoning challenges.",
  },
  {
    id: "board",
    name: "Board",
    hue: 32,
    blurb:
      "Classic strategy games against the computer or a friend beside you.",
  },
  {
    id: "card",
    name: "Card",
    hue: 345,
    blurb: "Solitaire games with daily deals and unlimited undo.",
  },
  {
    id: "arcade",
    name: "Arcade",
    hue: 84,
    blurb: "Fast, score-chasing games you can pick up in seconds.",
  },
  {
    id: "word",
    name: "Word",
    hue: 120,
    blurb: "Spelling, vocabulary and wordplay.",
  },
  {
    id: "sports",
    name: "Sports",
    hue: 20,
    blurb: "Aim, throw, putt and steer.",
  },
  { id: "action", name: "Action", hue: 0, blurb: "Shooters and platformers." },
  {
    id: "strategy",
    name: "Strategy",
    hue: 232,
    blurb: "Plan, build and defend.",
  },
  { id: "racing", name: "Racing", hue: 210, blurb: "Speed and steering." },
  {
    id: "simulation",
    name: "Simulation",
    hue: 150,
    blurb: "Playable ideas and interactive explanations.",
  },
].filter((c) => games.some((g) => g.category === c.id));

/** Slim shape for client bundles. */
export type Card = Pick<
  Game,
  | "slug"
  | "title"
  | "category"
  | "description"
  | "input"
  | "players"
  | "minutes"
  | "difficulty"
  | "daily"
  | "tags"
  | "capabilities"
>;
export const toCard = ({
  slug,
  title,
  category,
  description,
  input,
  players,
  minutes,
  difficulty,
  daily,
  tags,
  capabilities,
}: Game): Card => ({
  slug,
  title,
  category,
  description,
  input,
  players,
  minutes,
  difficulty,
  daily,
  tags,
  capabilities,
});
export const cards = games.map(toCard);

export const collections = [
  {
    slug: "daily-challenges",
    name: "Daily challenges",
    blurb: "A new board every day, the same for every player (UTC).",
    match: (g: Card) => g.daily,
  },
  {
    slug: "five-minute-breaks",
    name: "Five-minute breaks",
    blurb: "Short games for a quick pause.",
    match: (g: Card) => g.minutes <= 5,
  },
  {
    slug: "two-player",
    name: "Play with a friend",
    blurb: "Two players on one device, and online by invite link where noted.",
    match: (g: Card) => g.players > 1,
  },
  {
    slug: "relaxing",
    name: "Relaxing games",
    blurb: "No clock pressure required.",
    match: (g: Card) => g.tags.includes("relaxing"),
  },
  {
    slug: "classics",
    name: "Evergreen classics",
    blurb: "Games people have played for decades.",
    match: (g: Card) => g.tags.includes("classic") || g.category === "board",
  },
  {
    slug: "brain-training",
    name: "Brain games",
    blurb: "Exercise memory and logic for fun.",
    match: (g: Card) => g.category === "brain" || g.tags.includes("maths"),
  },
];

export const siteUrl = (
  process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000"
).replace(/\/$/, "");
/** Empty in a production build until a games origin is configured. */
export const gamesOrigin = (
  process.env.NEXT_PUBLIC_GAMES_ORIGIN ??
  (process.env.NODE_ENV === "production" ? "" : "http://localhost:3061")
).replace(/\/$/, "");
