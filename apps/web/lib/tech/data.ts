// Server-only access to the Tech catalogue. The files ship as static assets, so
// reading them costs no database query. Parsed lists stay in memory while the
// Worker lives, with a small limit because each list can be a few megabytes.
import "server-only";
import {
  entry,
  fold,
  match,
  techShard,
  TECH_CATEGORIES,
  type AiModel,
  type Entry,
  type Product,
  type Row,
} from "@utilora/tech-engine";
import summaryFile from "@utilora/tech-engine/data/summary.json";
import modelsFile from "@utilora/tech-engine/data/models.json";
import { readStatic } from "@/lib/static-library";

type Coverage = {
  count: number;
  chips?: number;
  complete: number;
  photos: number;
  benches: number;
  known: Record<string, number>;
  scales: Record<string, { n: number; min: number; mid: number; max: number }>;
};
export const summary = summaryFile as unknown as {
  built: string;
  total: number;
  chips: number;
  photos: number;
  benchmarks: { cpu: number; gpu: number; runs: number };
  categories: Record<string, Coverage>;
  sources: Record<string, number>;
  held: Record<string, Record<string, number>>;
};
export const models = modelsFile as unknown as {
  checked: string;
  total: number;
  withCache: number;
  models: AiModel[];
};
export const modelBySlug = (slug: string) =>
  models.models.find((m) => m.slug === slug);

const kept = new Map<string, Promise<unknown>>();
function keep<T>(path: string, limit: number): Promise<T> {
  const old = kept.get(path);
  if (old) {
    kept.delete(path);
    kept.set(path, old);
    return old as Promise<T>;
  }
  const next = readStatic<T>(`tech/data/${path}`);
  next.catch(() => kept.delete(path));
  kept.set(path, next);
  const group = path.split("/")[0]!;
  const same = [...kept.keys()].filter((k) => k.startsWith(`${group}/`));
  if (path.includes("/") && same.length > limit) kept.delete(same[0]!);
  return next;
}
export const rowsOf = (category: string) =>
  keep<Row[]>(`lists/${category}.json`, 4);
export async function productBySlug(slug: string): Promise<Product | null> {
  if (!/^[a-z0-9-]{2,140}$/.test(slug)) return null;
  const shard = await keep<Record<string, Product>>(
    `items/${techShard(slug)}.json`,
    12,
  );
  return Object.hasOwn(shard, slug) ? shard[slug]! : null;
}
export async function productsBySlug(slugs: string[]) {
  return (await Promise.all(slugs.map(productBySlug))).filter(
    (p): p is Product => p !== null,
  );
}
export type Brand = {
  name: string;
  slug: string;
  total: number;
  categories: Record<string, number>;
};
export const brands = () => keep<Brand[]>("brands.json", 1);
export type Result = {
  n: string;
  s?: string;
  m: number;
  lo: number;
  hi: number;
  c: number;
  a?: string;
};
export type Results = {
  version: string;
  minimum: number;
  cpu: Result[];
  gpu: Result[];
};
export const benchmarks = () => keep<Results>("bench.json", 1);

/* ---------- Search over every product ---------- */
export type Hit = {
  slug: string;
  name: string;
  category: string;
  year?: number;
  photo?: boolean;
};
type Line = { e: Entry; hit: Hit; quality: number };
let index: Promise<{ lines: Line[]; words: Map<string, number[]> }> | null =
  null;
async function load() {
  const raw = await keep<
    [string | 0, string, number, number, number, string][]
  >("search.json", 1);
  const words = new Map<string, number[]>();
  const lines = raw.map(([slug, name, c, year, quality, mpn], i): Line => {
    const e = entry(name, mpn);
    // Two letters are enough to skip almost every product that cannot match.
    for (const w of new Set([
      ...e.words.map((x) => x.slice(0, 2)),
      ...(e.mpn
        ? mpn.split(" ").map((m) => fold(m).replace(/ /g, "").slice(0, 2))
        : []),
    ])) {
      const list = words.get(w);
      if (list) list.push(i);
      else words.set(w, [i]);
    }
    return {
      e,
      quality,
      hit: {
        slug: slug || slugOf(name),
        name,
        category: TECH_CATEGORIES[c]!.slug,
        ...(year && { year }),
      },
    };
  });
  return { lines, words };
}
/** The same rule as the catalogue build, which stores 0 when it gives the right slug. */
function slugOf(name: string) {
  return name
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\+/g, " plus ")
    .replace(/&/g, " and ")
    .replace(/['’″"]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 90)
    .replace(/-+$/, "");
}
export async function searchProducts(
  q: string,
  options: { category?: string; limit?: number } = {},
): Promise<{ hits: Hit[]; total: number }> {
  const text = fold(q).slice(0, 80);
  if (text.length < 2) return { hits: [], total: 0 };
  index ??= load();
  index.catch(() => (index = null));
  const { lines, words } = await index;
  const score = (pool: Iterable<number>) => {
    const out: { i: number; score: number }[] = [];
    for (const i of pool) {
      const l = lines[i]!;
      if (options.category && l.hit.category !== options.category) continue;
      const m = match(l.e, text);
      if (m > 0) out.push({ i, score: m + l.quality / 400 });
    }
    return out;
  };
  const near = new Set<number>();
  for (const w of new Set(text.split(" ").map((x) => x.slice(0, 2))))
    for (const i of words.get(w) ?? []) near.add(i);
  let found = score(near);
  // A typo in the first letters needs the slower look at everything.
  if (!found.length) found = score(lines.keys());
  found.sort((a, b) => b.score - a.score);
  return {
    hits: found.slice(0, options.limit ?? 24).map((f) => lines[f.i]!.hit),
    total: found.length,
  };
}

/* ---------- Small files made for single pages ---------- */
export type HomeData = {
  newest: Record<string, Row[]>;
  samples: Record<string, Row[]>;
};
export const homeData = () => keep<HomeData>("home.json", 1);
export type BrandPage = {
  by: Record<string, Row[]>;
  years: Record<string, [string, string, string | null][]>;
};
export async function brandPage(slug: string) {
  const shard = await keep<Record<string, BrandPage>>(
    `brands/${techShard(slug) % 64}.json`,
    8,
  );
  return Object.hasOwn(shard, slug) ? shard[slug]! : null;
}
export type Example = {
  slug: string;
  title: string;
  use: string;
  parts: Record<string, { slug: string; count?: number }[]>;
};
export const exampleBuilds = () => keep<Example[]>("builds.json", 1);
