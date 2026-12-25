import type { Row, SpecValue, TechCategory } from "./types.ts";

/** Lower case, no accents, letters and digits kept together: "RTX 4060Ti" becomes "rtx 4060 ti". */
export const fold = (text: string) =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9.+]+/g, " ")
    .replace(/(\d)([a-z]{2,})/g, "$1 $2")
    .replace(/([a-z]{2,})(\d)/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
const pack = (text: string) => fold(text).replace(/ /g, "");

/** True when `a` and `b` differ by one edit or one swap. */
export function near(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (i === a.length && i === b.length) return true;
  const rest = (x: string, n: number) => x.slice(i + n);
  return (
    rest(a, 1) === rest(b, 1) ||
    rest(a, 1) === rest(b, 0) ||
    rest(a, 0) === rest(b, 1) ||
    (a[i] === b[i + 1] && a[i + 1] === b[i] && rest(a, 2) === rest(b, 2))
  );
}
const STOP = new Set(
  "a an the with and or for of in to my is are best good top which what".split(
    " ",
  ),
);

export type Entry = {
  name: string;
  words: string[];
  packed: string;
  mpn: string;
};
export const entry = (name: string, mpn = ""): Entry => {
  const f = fold(name);
  return {
    name: f,
    words: f.split(" "),
    packed: f.replace(/ /g, ""),
    mpn: pack(mpn),
  };
};
/**
 * Score of a name for a query, 0 when it does not match. Every word must be
 * found. Words of five or more letters may contain one typing mistake, but
 * model numbers must be exact: a 4070 is not a 4060.
 */
export function match(e: Entry, query: string): number {
  const words = fold(query)
    .split(" ")
    .filter((w) => w && !STOP.has(w));
  if (!words.length) return 0;
  const packed = words.join("");
  if (e.mpn && packed.length >= 5 && e.mpn.includes(packed)) return 90;
  let score = 0;
  for (const w of words) {
    let best = 0;
    for (let i = 0; i < e.words.length; i++) {
      const x = e.words[i]!;
      const first = Math.max(0, 3 - i * 0.4);
      if (x === w) best = Math.max(best, 10 + first);
      else if (x.startsWith(w)) best = Math.max(best, 7 + first);
      else if (w.length > 4 && !/\d/.test(w) && near(w, x))
        best = Math.max(best, 4 + first);
    }
    if (!best && w.length > 2 && e.packed.includes(w)) best = 3;
    if (!best) return 0;
    score += best;
  }
  if (e.packed === packed) score += 60;
  else if (e.packed.endsWith(packed)) score += 25;
  else if (e.packed.includes(packed)) score += 12;
  return score / words.length + words.length - e.words.length * 0.12;
}

export type Range = { min?: number; max?: number };
export type Filters = {
  q?: string;
  brands?: string[];
  /** Year of release. */
  year?: Range;
  numbers?: Record<string, Range>;
  options?: Record<string, string[]>;
  flags?: Record<string, boolean>;
  kind?: string;
  sort?: string;
};
export type Facet =
  | {
      key: string;
      label: string;
      type: "options";
      options: { value: string; count: number }[];
    }
  | {
      key: string;
      label: string;
      type: "range";
      unit?: string;
      min: number;
      max: number;
    }
  | { key: string; label: string; type: "flag"; count: number };

const has = (v: SpecValue | undefined, wanted: string[]) =>
  v !== undefined &&
  (Array.isArray(v)
    ? v.some((x) => wanted.includes(x))
    : wanted.includes(String(v)));
const inside = (v: SpecValue | number | undefined, r: Range) =>
  typeof v === "number" &&
  (r.min === undefined || v >= r.min) &&
  (r.max === undefined || v <= r.max);

const entries = new WeakMap<Row, Entry>();
const entryOf = (r: Row) => {
  let e = entries.get(r);
  if (!e) entries.set(r, (e = entry(r.n, r.m)));
  return e;
};
export function filterRows(rows: Row[], f: Filters, skip?: string): Row[] {
  return rows.filter(
    (r) =>
      (!f.kind || r.k === f.kind) &&
      (skip === "brand" || !f.brands?.length || f.brands.includes(r.b)) &&
      (!f.year || inside(r.y, f.year)) &&
      Object.entries(f.numbers ?? {}).every(
        ([k, range]) => k === skip || inside(r.v[k], range),
      ) &&
      Object.entries(f.options ?? {}).every(
        ([k, list]) => k === skip || !list.length || has(r.v[k], list),
      ) &&
      Object.entries(f.flags ?? {}).every(
        ([k, on]) => k === skip || r.v[k] === on,
      ) &&
      (!f.q || match(entryOf(r), f.q) > 0),
  );
}
const num = (v: SpecValue | undefined) =>
  typeof v === "number" ? v : undefined;
/** Rows without the value always come last. */
function by(get: (r: Row) => number | undefined, up = false) {
  return (a: Row, b: Row) => {
    const x = get(a);
    const y = get(b);
    if (x === undefined || y === undefined)
      return x === y ? 0 : x === undefined ? 1 : -1;
    return up ? x - y : y - x;
  };
}
const when = (r: Row) =>
  r.d
    ? Date.parse(r.d.length === 4 ? `${r.d}-01-01` : r.d)
    : r.y
      ? Date.UTC(r.y, 0)
      : undefined;
export const SORTS = [
  { id: "relevance", label: "Best documented" },
  { id: "new", label: "Newest" },
  { id: "score", label: "Highest score" },
  { id: "name", label: "Name" },
];
export function sortRows(rows: Row[], sort = "relevance", q = "") {
  const list = [...rows];
  const spec = /^([a-zA-Z0-9]+)\.(up|down)$/.exec(sort);
  if (spec) return list.sort(by((r) => num(r.v[spec[1]!]), spec[2] === "up"));
  if (sort === "new") return list.sort(by(when));
  if (sort === "score") return list.sort(by((r) => r.o));
  if (sort === "bench") return list.sort(by((r) => r.r));
  if (sort === "name")
    return list.sort((a, b) => a.n.localeCompare(b.n, "en", { numeric: true }));
  if (q) {
    const rank = new Map(list.map((r) => [r, match(entryOf(r), q)]));
    return list.sort(
      (a, b) => rank.get(b)! - rank.get(a)! || (b.q ?? 0) - (a.q ?? 0),
    );
  }
  return list.sort((a, b) => (b.q ?? 0) - (a.q ?? 0));
}
/** Filter options with counts that keep each filter's own choices open. */
export function facets(
  rows: Row[],
  category: TechCategory,
  f: Filters,
): Facet[] {
  const out: Facet[] = [];
  const options = (
    key: string,
    label: string,
    values: (r: Row) => string[],
  ) => {
    const counts = new Map<string, number>();
    for (const r of filterRows(rows, f, key))
      for (const v of values(r)) counts.set(v, (counts.get(v) ?? 0) + 1);
    if (counts.size > 1 || f.options?.[key]?.length)
      out.push({
        key,
        label,
        type: "options",
        options: [...counts]
          .map(([value, count]) => ({ value, count }))
          .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value)),
      });
  };
  options("brand", "Brand", (r) => [r.b]);
  for (const s of category.specs) {
    if (!s.filter) continue;
    if (s.kind === "n") {
      let min = Infinity;
      let max = -Infinity;
      let count = 0;
      for (const r of rows) {
        const v = num(r.v[s.key]);
        if (v === undefined) continue;
        count++;
        if (v < min) min = v;
        if (v > max) max = v;
      }
      if (count > 4 && max > min)
        out.push({
          key: s.key,
          label: s.label,
          type: "range",
          unit: s.unit,
          min,
          max,
        });
    } else if (s.kind === "b") {
      const count = filterRows(rows, f, s.key).filter(
        (r) => r.v[s.key] === true,
      ).length;
      if (count || f.flags?.[s.key])
        out.push({ key: s.key, label: s.label, type: "flag", count });
    } else
      options(s.key, s.label, (r) => {
        const v = r.v[s.key];
        return Array.isArray(v) ? v : v === undefined ? [] : [String(v)];
      });
  }
  return out;
}

export type Params = Record<string, string | string[] | undefined>;
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
const many = (v: string | string[] | undefined) =>
  (Array.isArray(v) ? v : [v])
    .flatMap((x) => (x ? x.split("~") : []))
    .filter(Boolean)
    .slice(0, 40);
/** Reads the address. Unknown names and broken numbers are ignored. */
export function readFilters(params: Params, category: TechCategory): Filters {
  const f: Filters = { numbers: {}, options: {}, flags: {} };
  const q = one(params.q)?.trim().slice(0, 120);
  if (q) f.q = q;
  const brands = many(params.brand);
  if (brands.length) f.brands = brands;
  const limit = (name: string): Range | undefined => {
    const read = (side: string) => {
      const raw = one(params[`${name}.${side}`]);
      const v = raw ? Number(raw) : NaN;
      return Number.isFinite(v) ? v : undefined;
    };
    const min = read("min");
    const max = read("max");
    return min === undefined && max === undefined ? undefined : { min, max };
  };
  f.year = limit("year");
  for (const s of category.specs) {
    if (!s.index && !s.filter) continue;
    if (s.kind === "n") {
      const r = limit(s.key);
      if (r) f.numbers![s.key] = r;
    } else if (s.kind === "b") {
      const v = one(params[s.key]);
      if (v === "yes" || v === "no") f.flags![s.key] = v === "yes";
    } else {
      const v = many(params[s.key]);
      if (v.length) f.options![s.key] = v;
    }
  }
  const kind = one(params.kind);
  if (kind) f.kind = kind.slice(0, 30);
  const sort = one(params.sort);
  if (
    sort &&
    (/^[a-zA-Z0-9]+\.(up|down)$/.test(sort) ||
      ["new", "score", "bench", "name"].includes(sort))
  )
    f.sort = sort;
  return f;
}
export function writeFilters(f: Filters): URLSearchParams {
  const p = new URLSearchParams();
  if (f.q) p.set("q", f.q);
  if (f.kind) p.set("kind", f.kind);
  if (f.brands?.length) p.set("brand", f.brands.join("~"));
  const range = (k: string, r?: Range) => {
    if (r?.min !== undefined) p.set(`${k}.min`, String(r.min));
    if (r?.max !== undefined) p.set(`${k}.max`, String(r.max));
  };
  range("year", f.year);
  for (const [k, r] of Object.entries(f.numbers ?? {})) range(k, r);
  for (const [k, v] of Object.entries(f.options ?? {}))
    if (v.length) p.set(k, v.join("~"));
  for (const [k, v] of Object.entries(f.flags ?? {}))
    p.set(k, v ? "yes" : "no");
  if (f.sort) p.set("sort", f.sort);
  return p;
}
export const activeCount = (f: Filters) =>
  (f.brands?.length ?? 0) +
  (f.year ? 1 : 0) +
  Object.keys(f.numbers ?? {}).length +
  Object.values(f.options ?? {}).reduce((n, v) => n + v.length, 0) +
  Object.keys(f.flags ?? {}).length;
