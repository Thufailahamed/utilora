import data from "./design.json" with { type: "json" };
import { sites, type Site } from "./index.ts";

export type Typeface = {
  name: string;
  web: boolean;
  size: number;
  weight: number;
  line: number | null;
  tracking: number;
};
// Measured from the live homepage by scripts/discover/inspect.mjs.
export type Design = {
  date: string;
  theme: string;
  mood: string;
  colors: { hex: string; role: string }[];
  heading?: Typeface;
  body?: Typeface;
  button?: {
    background: string;
    color: string;
    radius: number;
    height: number;
  };
  pinned?: boolean;
  dark?: boolean;
  phone: boolean;
  tech: string[];
  screens: number;
  canvas?: boolean;
  video?: boolean;
  kilobytes: number;
  requests: number;
  views: string[];
};
export const designs: Record<string, Design> = data;

function mix(hex: string) {
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16) / 255);
}
function gap(a: Design, b: Design) {
  // Saturated colors count most: nearly every page has some white and black.
  const nearest = (from: Design, to: Design) => {
    let sum = 0;
    let total = 0;
    for (const { hex } of from.colors) {
      const x = mix(hex);
      const weight = 0.1 + Math.max(...x) - Math.min(...x);
      total += weight;
      sum +=
        weight *
        Math.min(
          ...to.colors.map((c) =>
            Math.hypot(...mix(c.hex).map((v, i) => v - x[i]!)),
          ),
        );
    }
    return sum / total;
  };
  return nearest(a, b) + nearest(b, a) + Number(a.theme !== b.theme) * 0.12;
}
/** Listings whose measured palette is closest to this one. */
export function similarDesigns(site: Site, exclude: Site[] = []) {
  const own = designs[site.slug];
  if (!own) return [];
  return sites
    .filter(
      (s) =>
        s.slug !== site.slug &&
        designs[s.slug] &&
        !exclude.some((x) => x.slug === s.slug),
    )
    .map((s) => ({ s, score: gap(own, designs[s.slug]!) }))
    .sort((a, b) => a.score - b.score)
    .slice(0, 3)
    .map((x) => x.s);
}
/** Everything a profile page shows, so clients do not load every design. */
export function profileFor(site: Site, topic: Site[]) {
  return {
    design: designs[site.slug],
    similar: similarDesigns(site, topic).map((s) => s.slug),
  };
}
export type Profile = ReturnType<typeof profileFor>;
