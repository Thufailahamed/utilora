// Openly licensed photos that stand in for products without a photo of their
// own. They always carry a label, because they show another product.
import file from "@utilora/tech-engine/data/examples.json";

export type Example = {
  id: string;
  /** What the photo shows. */
  title: string;
  brand?: string;
  /** Words that tie the photo to a series, in lower case. */
  words: string[];
  /** The words name a wide family, so a match is not called similar. */
  loose?: boolean;
  file: string;
  w: number;
  h: number;
  author: string;
  license: string;
  url: string;
};
export const EXAMPLES = file as unknown as Record<string, Example[]>;

const split = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9+.]+/g, " ")
    .trim()
    .split(" ");
function hash(s: string) {
  let h = 7;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h;
}
/**
 * The closest photo for a product: the same series first, then the same brand,
 * then any product of that kind. The same product always gets the same photo.
 */
export function exampleFor(
  category: string,
  p: { slug: string; name: string; brand: string },
): { photo: Example; similar: boolean } | null {
  const pool = EXAMPLES[category];
  if (!pool?.length) return null;
  const words = new Set(split(p.name));
  const brand = p.brand.toLowerCase();
  let best: Example[] = [];
  let top = -1;
  let similar = false;
  for (const e of pool) {
    const series = e.words.length > 0 && e.words.every((w) => words.has(w));
    const maker = e.brand?.toLowerCase() === brand;
    const score = (series ? 2 + e.words.length : 0) + (maker ? 1 : 0);
    if (score > top) {
      top = score;
      best = [];
      similar = series && !e.loose;
    }
    if (score === top) best.push(e);
  }
  return { photo: best[hash(p.slug) % best.length]!, similar };
}
/** A few photos of one kind, or the first photo of several kinds. */
export const photosOf = (category: string, count = 4) =>
  (EXAMPLES[category] ?? []).slice(0, count);
export const coversOf = (...categories: string[]) =>
  categories.flatMap((c) => EXAMPLES[c]?.[0] ?? []);
