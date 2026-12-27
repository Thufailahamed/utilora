import type { Product, Row, TechCategory } from "@utilora/tech-engine";
import { formatValue } from "@utilora/tech-engine";

export const productPath = (slug: string) => `/tech/products/${slug}`;
export const photoPath = (slug: string) => `/tech/photos/${slug}.webp`;
/** The few values that describe a product at a glance. */
export function facts(
  category: TechCategory,
  get: (key: string) => Row["v"][string] | undefined,
  limit = 3,
) {
  return category.specs
    .filter((s) => s.card)
    .flatMap((def) => {
      const text = formatValue(def, get(def.key));
      // "6" alone says nothing, "6 cores" does.
      return text
        ? [
            {
              key: def.key,
              label: def.label,
              text: /^[\d,.]+$/.test(text)
                ? `${text} ${def.label.toLowerCase()}`
                : text,
            },
          ]
        : [];
    })
    .slice(0, limit);
}
export const valuesOf = (p: Product): Row["v"] =>
  Object.fromEntries(Object.entries(p.specs).map(([k, f]) => [k, f[0]]));
export const rowOf = (p: Product): Row => ({
  s: p.slug,
  n: p.name,
  b: p.brand,
  y: p.year,
  d: p.released,
  k: p.kind,
  v: valuesOf(p),
  c: p.complete,
  o: p.overall,
  g: p.scores,
  r: p.bench?.[0]?.median,
  ...(p.photo && { p: 1 }),
});
/** Pages with too little to say stay out of search engines. */
export const indexable = (complete: number) => complete >= 45;
/**
 * Products for the sitemap: those with a photo or a benchmark, and the best
 * ones in our own order. The rest stay reachable through links and search. A
 * list of 40,000 similar pages would hide the good ones from search engines.
 */
export function sitemapRows(rows: Row[], best = 60) {
  const listed = rows.filter((r) => indexable(r.c));
  const top = new Set(
    [...listed]
      .sort((a, b) => (b.q ?? 0) - (a.q ?? 0) || a.s.localeCompare(b.s))
      .slice(0, best),
  );
  return listed.filter((r) => r.p || r.r !== undefined || top.has(r));
}
/** Black does not show on the dark parts of a drawing, so those categories use blue. */
export const toneOf = (c: TechCategory) =>
  c.tone === "#242424" || c.tone === "#565866" ? "#425bff" : c.tone;
