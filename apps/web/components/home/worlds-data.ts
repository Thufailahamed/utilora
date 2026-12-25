// Server-only: these catalogues must not enter a client bundle.
import "server-only";
import { communityTemplates } from "@utilora/tool-registry/community-templates";
import { sites } from "@utilora/tool-registry/discover";
import { gradients } from "@/lib/gradient-data";
import { categories, games } from "@/lib/play/games";
import { productsBySlug } from "@/lib/tech/data";

export type TableGame = {
  slug: string;
  title: string;
  category: string;
  minutes: number;
};
/** Games with clear cover art, a few per kind. Unpublished ones drop out. */
const DEALT: Record<string, string[]> = {
  puzzle: [
    "gem-cascade",
    "2048",
    "water-sort",
    "mahjong-solitaire",
    "nonogram",
    "sudoku",
    "bubble-pop",
  ],
  board: [
    "chess",
    "backgammon",
    "checkers",
    "connect-four",
    "reversi",
    "mancala",
    "battleships",
  ],
  card: [
    "klondike",
    "spider",
    "freecell",
    "golf",
    "crazy-eights",
    "speed",
    "pyramid-solitaire",
  ],
  arcade: [
    "pinball",
    "snake",
    "wheelie",
    "tower-stacker",
    "breakout",
    "dino-run",
    "star-defender",
  ],
  word: [
    "word-search",
    "mini-crossword",
    "cryptogram",
    "word-ladder",
    "typing-speed",
    "word-scramble",
    "synonym-match",
  ],
};
export function tableGames() {
  const bySlug = new Map(games.map((game) => [game.slug, game]));
  return Object.entries(DEALT).map(([id, slugs]) => ({
    id,
    name: categories.find((category) => category.id === id)?.name ?? id,
    games: slugs.flatMap((slug): TableGame[] => {
      const game = bySlug.get(slug);
      return game
        ? [{ slug, title: game.title, category: id, minutes: game.minutes }]
        : [];
    }),
  }));
}
export type TableSuit = ReturnType<typeof tableGames>[number];

export type LabGradient = {
  id: string;
  name: string;
  preview: string;
  full: string;
  colors: string[];
};
const LAB = [
  "festival-liquid",
  "orchid-silk",
  "jade-silk",
  "cobalt-bloom",
  "dusk-glass",
  "citrus-borealis",
  "candy-foil",
  "coral-halo",
];
export const labGradients = () =>
  LAB.flatMap((id): LabGradient[] => {
    const found = gradients.find((gradient) => gradient.id === id);
    return found?.file
      ? [
          {
            id,
            name: found.name,
            preview: found.file.preview,
            full: found.file.path,
            colors: found.colors.slice(0, 5),
          },
        ]
      : [];
  });

export type Phone = {
  slug: string;
  name: string;
  year?: number;
  photo: { file: string; author: string; license: string; url: string };
  values: Record<PhoneMetric, number>;
};
export type PhoneMetric = "screen" | "battery" | "weight" | "ppi" | "ram";
const PHONES = [
  "samsung-galaxy-s23-ultra",
  "google-nexus-4",
  "sony-xperia-1-iv",
  "oneplus-6t",
  "sony-xperia-z",
];
/** Phones with a photo of their own and every compared value on file. */
export async function duelPhones(): Promise<Phone[]> {
  const products = await productsBySlug(PHONES).catch(() => []);
  return products.flatMap((product): Phone[] => {
    const value = (key: string) => Number(product.specs[key]?.[0]);
    const values = {
      screen: value("screen"),
      battery: value("battery"),
      weight: value("weight"),
      ppi: value("ppi"),
      ram: value("ram"),
    };
    if (!product.photo || Object.values(values).some((v) => !(v > 0)))
      return [];
    const { file, author, license, url } = product.photo;
    return [
      {
        slug: product.slug,
        name: product.name,
        year: product.year,
        photo: { file, author, license, url },
        values,
      },
    ];
  });
}

const SHEETS = [
  "tu-altacv",
  "tu-breezy-report",
  "tu-light-cv",
  "tu-ledger-rail",
  "tu-isc-hei-poster",
];
export const shelfSheets = () =>
  SHEETS.flatMap((id) => {
    const found = communityTemplates.find((template) => template.id === id);
    return found ? [{ id, title: found.title }] : [];
  });

const WINDOWS = [
  "verdiqt",
  "rove",
  "obsidian",
  "krita",
  "humo",
  "star-party-silverlake",
  "a-soft-murmur",
  "silencio-supermarket",
  "the-spark",
  "voyc",
  "wikipedia",
  "the-moral-catch",
];
export const shelfSites = () =>
  WINDOWS.flatMap((slug) => {
    const found = sites.find((site) => site.slug === slug);
    return found ? [{ slug, name: found.name }] : [];
  });
