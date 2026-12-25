import type { Product, TechCategory } from "./types.ts";

export const SCORE_VERSION = "1.0";
/** Sorted known values of one spec across a category. */
export type Scale = { values: number[]; better: "high" | "low" };
/** Share of the category at or below a value, 0 to 100. Ties take the middle. */
export function percentile(sorted: number[], v: number) {
  let below = 0;
  let same = 0;
  for (const x of sorted) {
    if (x < v) below++;
    else if (x === v) same++;
    else break;
  }
  return ((below + same / 2) / sorted.length) * 100;
}
const read = (p: Product, key: string): number | undefined => {
  if (key === "bench") return p.bench?.[0]?.median;
  if (key === "benchPerWatt") {
    const w = p.specs.tdp?.[0];
    const b = p.bench?.[0]?.median;
    return typeof w === "number" && w > 0 && b ? b / w : undefined;
  }
  const v = p.specs[key]?.[0];
  return typeof v === "number" ? v : undefined;
};
export function scales(
  category: TechCategory,
  products: Product[],
): Record<string, Scale> {
  const out: Record<string, Scale> = {};
  for (const key of new Set(category.score?.flatMap((g) => g.from) ?? [])) {
    const values = products
      .map((p) => read(p, key))
      .filter((v): v is number => v !== undefined);
    // A scale built from a handful of products says nothing.
    if (values.length < 25) continue;
    out[key] = {
      values: values.sort((a, b) => a - b),
      better: category.specs.find((s) => s.key === key)?.better ?? "high",
    };
  }
  return out;
}
export function groupScores(
  category: TechCategory,
  p: Product,
  scale: Record<string, Scale>,
) {
  const out: Record<string, number> = {};
  for (const g of category.score ?? []) {
    const parts = g.from.flatMap((key) => {
      const v = read(p, key);
      const s = scale[key];
      if (v === undefined || !s) return [];
      const at = percentile(s.values, v);
      return [s.better === "high" ? at : 100 - at];
    });
    if (parts.length)
      out[g.key] = Math.round(parts.reduce((a, b) => a + b, 0) / parts.length);
  }
  return out;
}
/**
 * Weighted mean of the groups that have evidence. Returns nothing when less
 * than 60% of the chosen weight is backed by data.
 */
export function overall(
  category: TechCategory,
  groups: Record<string, number>,
  weights?: Record<string, number>,
) {
  let total = 0;
  let known = 0;
  let sum = 0;
  for (const g of category.score ?? []) {
    const w = weights?.[g.key] ?? g.weight;
    total += w;
    const v = groups[g.key];
    if (v === undefined) continue;
    known += w;
    sum += w * v;
  }
  if (!total || known / total < 0.6) return undefined;
  return Math.round(sum / known);
}
/** Share of the weight that has evidence, in words. */
export function confidence(
  category: TechCategory,
  groups: Record<string, number>,
) {
  const all = category.score ?? [];
  const total = all.reduce((n, g) => n + g.weight, 0);
  const known = all.reduce(
    (n, g) => n + (groups[g.key] === undefined ? 0 : g.weight),
    0,
  );
  const share = total ? known / total : 0;
  return share >= 0.95
    ? "Full evidence"
    : share >= 0.75
      ? "Most evidence"
      : share >= 0.6
        ? "Partial evidence"
        : "Not enough evidence";
}
