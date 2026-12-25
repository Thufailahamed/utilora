// Platform-neutral contract for Utilora Home: categories, licence rules, the
// resource record, search and comparison. Records are written only by
// scripts/home/*. The catalogue lives in apps/web/public/home-library.
import { DESIGN_LICENSES } from "../design/index.ts";

export const HOME_CATEGORIES = [
  { slug: "houses", title: "House designs", one: "house", target: 3000 },
  {
    slug: "floor-plans",
    title: "Floor plans",
    one: "floor plan",
    target: 2000,
  },
  { slug: "interiors", title: "Interiors", one: "interior", target: 5000 },
  { slug: "gardens", title: "Gardens", one: "garden", target: 2000 },
  { slug: "furniture", title: "Furniture", one: "piece", target: 2000 },
  { slug: "materials", title: "Materials", one: "material", target: 1500 },
  {
    slug: "organization",
    title: "Organization",
    one: "storage idea",
    target: 1500,
  },
  { slug: "renovation", title: "Renovation", one: "resource", target: 2000 },
  { slug: "exteriors", title: "Exteriors", one: "exterior", target: 1000 },
] as const;
export type HomeCategory = (typeof HOME_CATEGORIES)[number]["slug"];
export const isHomeCategory = (v: string): v is HomeCategory =>
  HOME_CATEGORIES.some((c) => c.slug === v);

const shareAlike =
  "Credit the author, link the licence and say if you changed the work. Adapted versions must keep this licence.";
const sa = (version: string) => ({
  label: `CC BY-SA ${version}`,
  url: `https://creativecommons.org/licenses/by-sa/${version}/`,
  credit: true,
  terms: shareAlike,
});
/**
 * Licences that allow a hosted copy, including commercial use and changes.
 * Share-alike is accepted here, unlike the design library, because photographs
 * are shown and credited one by one and are not merged into user documents.
 * NonCommercial and NoDerivatives are never accepted.
 */
export const HOME_LICENSES = {
  "CC0-1.0": DESIGN_LICENSES["CC0-1.0"],
  PD: DESIGN_LICENSES.PD,
  "CC-BY-4.0": DESIGN_LICENSES["CC-BY-4.0"],
  "CC-BY-3.0": DESIGN_LICENSES["CC-BY-3.0"],
  "CC-BY-2.5": DESIGN_LICENSES["CC-BY-2.5"],
  "CC-BY-2.0": DESIGN_LICENSES["CC-BY-2.0"],
  "CC-BY-SA-4.0": sa("4.0"),
  "CC-BY-SA-3.0": sa("3.0"),
  "CC-BY-SA-2.5": sa("2.5"),
  "CC-BY-SA-2.0": sa("2.0"),
} as const;
export type HomeLicense = keyof typeof HOME_LICENSES;
export const isHomeLicense = (v: string): v is HomeLicense =>
  Object.hasOwn(HOME_LICENSES, v);

/** A documented property and where it was documented. Nothing is inferred. */
export type HomeFact = { label: string; value: string; basis: string };

export type HomeResource = {
  id: string;
  category: HomeCategory;
  /**
   * hosted: a preview is stored here under a verified licence.
   * external: only a title, publisher and link to the original.
   */
  type: "hosted" | "external";
  name: string;
  author: string;
  source: string;
  sourceUrl: string;
  /** Missing for external listings, whose rights stay with the publisher. */
  license?: HomeLicense;
  /** Room, element or product type. */
  kind: string;
  styles: string[];
  country?: string;
  tags: string[];
  description?: string;
  /** Preview address, when it is not the default one. */
  preview?: string;
  width?: number;
  height?: number;
  colors: string[];
  /** Only when the source states them. */
  bedrooms?: number;
  floors?: number;
  areaM2?: number;
  architect?: string;
  /** Width, depth and height in metres. */
  size?: [number, number, number];
  /** Optimised GLB that the room planner can place. */
  model?: { path: string; bytes: number; triangles?: number };
  facts: HomeFact[];
  files: { label: string; url: string; format: string; bytes?: number }[];
};
/** What galleries, search and comparison load. */
export type HomeBrief = Omit<
  HomeResource,
  "facts" | "files" | "sourceUrl" | "description"
>;

export type HomeSource = {
  id: string;
  name: string;
  category: HomeCategory;
  url: string;
  method: string;
  license: string;
  evidence: string;
  found: number;
  published: number;
  duplicates: number;
  rejected: Record<string, number>;
  importedAt: string;
};
export type HomeSummary = {
  updatedAt: string;
  counts: Record<HomeCategory, { hosted: number; external: number }>;
  bytes: { previews: number; models: number; data: number };
  files: number;
  /** Materials that reuse a preview from the design library. */
  shared: number;
  licenses: Record<string, number>;
  sources: HomeSource[];
};

export const HOME_ROOT = "/home-library";
export const homePreview = (
  r: Pick<HomeBrief, "id" | "category" | "preview">,
) => r.preview ?? `${HOME_ROOT}/${r.category}/${r.id}.webp`;
export const homeHref = (r: Pick<HomeBrief, "id" | "category">) =>
  `/home/${r.category}/${r.id}`;

/** Pages with little to say stay out of search engines. */
export const isHomeIndexable = (r: HomeResource) =>
  r.type === "hosted" &&
  !r.preview &&
  (r.description?.length ?? 0) >= 80 &&
  r.facts.length >= 2;

export const homeCredit = (
  r: Pick<HomeResource, "name" | "author" | "sourceUrl" | "license">,
) => {
  const rule = r.license && HOME_LICENSES[r.license];
  return `"${r.name}" by ${r.author} (${r.sourceUrl})${rule ? `, ${rule.label} (${rule.url})` : ""}`;
};

/* ---------------------------------------------------------------- Search */

export type HomeQuery = {
  terms: string[];
  bedrooms?: number;
  floors?: number;
  maxAreaM2?: number;
  minAreaM2?: number;
};
const NUMBER: Record<string, number> = {
  one: 1,
  single: 1,
  two: 2,
  double: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
};
const count = (v: string) => NUMBER[v] ?? Number(v);
const NUM = "(\\d{1,2}|one|single|two|double|three|four|five|six)";
const FILLER = new Set(
  "a an and the for of in on with to under over below above less more than idea ideas design designs plan plans house houses home homes inspiration best small large affordable cheap budget".split(
    " ",
  ),
);
/** Words people use, mapped to the words that sources use. */
const SAME: Record<string, string[]> = {
  sofa: ["sofa", "couch", "settee"],
  couch: ["sofa", "couch", "settee"],
  wardrobe: ["wardrobe", "closet", "armoire"],
  closet: ["wardrobe", "closet"],
  landscaping: ["garden", "landscape"],
  lounge: ["living"],
  office: ["office", "study", "desk"],
  storage: ["storage", "shelf", "shelves", "cabinet", "drawer"],
  timber: ["timber", "wood"],
  wooden: ["wood", "timber"],
  modern: ["modern", "modernist", "contemporary"],
  minimalist: ["minimal", "minimalist"],
  renovation: ["renovation", "repair", "restoration"],
};
const M2_PER_FT2 = 0.09290304;

/** Reads room counts, storeys and area limits out of a plain request. */
export function parseHomeQuery(raw: string): HomeQuery {
  let q = ` ${raw
    .toLowerCase()
    .slice(0, 160)
    .replace(/,(?=\d{3})/g, "")} `;
  const out: HomeQuery = { terms: [] };
  const take = (pattern: RegExp, use: (m: RegExpMatchArray) => void) => {
    const m = q.match(pattern);
    if (!m) return;
    use(m);
    q = q.replace(m[0], " ");
  };
  take(new RegExp(`\\b${NUM}[- ]?bed(?:room)?s?\\b`), (m) => {
    out.bedrooms = count(m[1]!);
  });
  take(
    new RegExp(`\\b${NUM}[- ]?(?:stor(?:e?y|ies|eys|eyed|ied)|floors?)\\b`),
    (m) => {
      out.floors = count(m[1]!);
    },
  );
  take(
    /\b(under|below|less than|up to|over|above|more than|at least)?\s*(\d{2,5})\s*(sq(?:uare)?\.?\s*(?:feet|foot|ft|m(?:et(?:er|re)s?)?)|ft2|m2|m²|sqft|sqm)\b/,
    (m) => {
      const feet = /f/.test(m[3]!);
      const area = Number(m[2]) * (feet ? M2_PER_FT2 : 1);
      if (/over|above|more|least/.test(m[1] ?? "")) out.minAreaM2 = area;
      else out.maxAreaM2 = area;
    },
  );
  out.terms = q
    .split(/[^\p{L}\p{N}]+/u)
    .filter((t) => t.length > 1 && !FILLER.has(t))
    .slice(0, 8);
  return out;
}

const textOf = (r: HomeBrief) =>
  `${r.name} ${r.kind} ${r.styles.join(" ")} ${r.country ?? ""} ${r.architect ?? ""} ${r.tags.join(" ")} ${r.category}`.toLowerCase();
const stem = (t: string) => t.replace(/(?:ies|y)$/, "").replace(/s$/, "");

/** Every term must match. Stated numbers are filters, never guesses. */
export function searchHome<T extends HomeBrief>(items: T[], raw: string): T[] {
  const q = parseHomeQuery(raw);
  const scored: { r: T; score: number }[] = [];
  for (const r of items) {
    if (q.bedrooms !== undefined && r.bedrooms !== q.bedrooms) continue;
    if (q.floors !== undefined && r.floors !== q.floors) continue;
    if (q.maxAreaM2 !== undefined && !(r.areaM2! <= q.maxAreaM2)) continue;
    if (q.minAreaM2 !== undefined && !(r.areaM2! >= q.minAreaM2)) continue;
    const text = textOf(r);
    const strong = `${r.kind} ${r.styles.join(" ")}`.toLowerCase();
    const name = r.name.toLowerCase();
    let score = 0;
    const all = q.terms.every((term) => {
      const options = SAME[term] ?? [stem(term)];
      if (!options.some((o) => text.includes(o))) return false;
      if (options.some((o) => strong.includes(o))) score += 3;
      if (options.some((o) => name.includes(o))) score += 1;
      return true;
    });
    if (all) scored.push({ r, score });
  }
  return scored.sort((a, b) => b.score - a.score).map((s) => s.r);
}

const rgb = (hex: string) =>
  [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
/** Distance that weighs hue above brightness. */
export function colorDistance(a: string, b: string) {
  const [x, y] = [rgb(a), rgb(b)];
  const mean = (v: number[]) => (v[0]! + v[1]! + v[2]!) / 3;
  const [mx, my] = [mean(x), mean(y)];
  return (
    Math.hypot(...x.map((v, i) => v - mx - (y[i]! - my))) * 1.6 +
    Math.abs(mx - my) * 0.6
  );
}
/** Average nearest-colour distance between two palettes. */
export function paletteDistance(a: string[], b: string[]) {
  if (!a.length || !b.length) return Infinity;
  const side = (x: string[], y: string[]) =>
    x.reduce((n, c) => n + Math.min(...y.map((d) => colorDistance(c, d))), 0) /
    x.length;
  return (side(a, b) + side(b, a)) / 2;
}

/** Same type and style first, then the closest palette. */
export function relatedHome<T extends HomeBrief>(
  r: HomeBrief,
  items: T[],
  limit = 8,
): T[] {
  return items
    .filter((o) => o.id !== r.id && o.type === "hosted")
    .map((o) => ({
      o,
      score:
        (o.kind === r.kind ? 60 : 0) +
        o.styles.filter((s) => r.styles.includes(s)).length * 30 +
        (o.country && o.country === r.country ? 15 : 0) +
        o.tags.filter((t) => r.tags.includes(t)).length * 5 -
        Math.min(
          80,
          paletteDistance(o.colors.slice(0, 3), r.colors.slice(0, 3)),
        ),
    }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((s) => s.o);
}
