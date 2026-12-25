import { formatValue, type Units } from "./format.ts";
import type { Product, SpecDef, SpecValue, TechCategory } from "./types.ts";

export const COMPARE_MIN = 2;
export const COMPARE_MAX = 6;
export type Cell = {
  text: string | null;
  value?: SpecValue;
  best: boolean;
  source?: string;
};
export type Line = {
  def: SpecDef;
  cells: Cell[];
  same: boolean;
  known: number;
};
export type Comparison = { group: string; lines: Line[] }[];

export function compare(
  category: TechCategory,
  products: Product[],
  units: Units = "metric",
): Comparison {
  const groups = new Map<string, Line[]>();
  for (const def of category.specs) {
    const values = products.map((p) => p.specs[def.key]?.[0]);
    const known = values.filter((v) => v !== undefined).length;
    if (!known) continue;
    const texts = values.map((v) => formatValue(def, v, units));
    const same = known === products.length && new Set(texts).size === 1;
    const numbers = values.filter((v): v is number => typeof v === "number");
    // "Better" needs two known numbers that differ, and a field where the direction holds for everyone.
    const target =
      def.better && numbers.length > 1 && new Set(numbers).size > 1
        ? def.better === "high"
          ? Math.max(...numbers)
          : Math.min(...numbers)
        : undefined;
    const line: Line = {
      def,
      same,
      known,
      cells: products.map((p, i) => ({
        text: texts[i]!,
        value: values[i],
        best: target !== undefined && values[i] === target,
        source: p.specs[def.key] && p.sources[p.specs[def.key]![1]]?.id,
      })),
    };
    groups.set(def.group, [...(groups.get(def.group) ?? []), line]);
  }
  return [...groups].map(([group, lines]) => ({ group, lines }));
}

export type Difference = { text: string; winner: string; key: string };
/** Plain sentences for the largest measurable gaps. */
export function differences(
  category: TechCategory,
  products: Product[],
  limit = 6,
): Difference[] {
  const found: (Difference & { gap: number })[] = [];
  const add = (
    key: string,
    label: string,
    better: "high" | "low",
    values: (number | undefined)[],
    show: (v: number) => string,
  ) => {
    const known = values
      .flatMap((v, i) => (v === undefined || v <= 0 ? [] : [{ v, i }]))
      .sort((a, b) => (better === "high" ? b.v - a.v : a.v - b.v));
    if (known.length < 2) return;
    const [first] = known;
    const last = known.at(-1)!;
    const gap = Math.max(first!.v, last.v) / Math.min(first!.v, last.v) - 1;
    if (gap < 0.05) return;
    const names = products[first!.i]!.name;
    const percent = Math.round(
      (better === "high" ? first!.v / last.v - 1 : 1 - first!.v / last.v) * 100,
    );
    const amount =
      percent >= 200
        ? `${(first!.v / last.v).toFixed(1)} times`
        : `${percent}% ${better === "high" ? "more" : "less"}`;
    found.push({
      key,
      winner: products[first!.i]!.slug,
      gap,
      text: `${names}: ${label.toLowerCase()} ${show(first!.v)}, against ${show(last.v)} on ${products[last.i]!.name} (${amount}).`,
    });
  };
  const shared = products[0]?.bench?.[0]?.id;
  if (shared && products.every((p) => p.bench?.[0]?.id === shared))
    add(
      "bench",
      "Blender rendering score",
      "high",
      products.map((p) => p.bench?.[0]?.median),
      (v) => Math.round(v).toLocaleString("en-US"),
    );
  for (const s of category.specs)
    if (s.kind === "n" && s.better)
      add(
        s.key,
        s.label,
        s.better,
        products.map((p) => p.specs[s.key]?.[0] as number | undefined),
        (v) => formatValue(s, v)!,
      );
  const rank = (d: { key: string }) => (d.key === "bench" ? 0 : 1);
  return found
    .sort((a, b) => rank(a) - rank(b) || b.gap - a.gap)
    .slice(0, limit);
}

/** Sorted, so that every order of the same products has one address. */
export const compareSlug = (slugs: string[]) =>
  [...new Set(slugs)].sort().join("-vs-");
export const splitCompare = (slug: string) =>
  slug.split("-vs-").filter(Boolean);
/** Only pairs with enough known on both sides may be indexed. */
export const worthIndexing = (products: Product[]) =>
  products.length === 2 &&
  products.every((p) => p.complete >= 45) &&
  Object.keys(products[0]!.specs).filter((k) => products[1]!.specs[k]).length >=
    8;
