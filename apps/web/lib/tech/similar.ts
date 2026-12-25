import type { Row, TechCategory } from "@utilora/tech-engine";

/** Closest products by the numbers and options that shoppers filter on. */
export function similar(
  category: TechCategory,
  rows: Row[],
  me: Row,
  limit = 8,
): Row[] {
  const keys = category.specs.filter(
    (s) => s.filter && me.v[s.key] !== undefined,
  );
  if (!keys.length) return [];
  const span = new Map<string, number>();
  for (const s of keys) {
    if (s.kind !== "n") continue;
    let sum = 0;
    let n = 0;
    for (const r of rows) {
      const v = r.v[s.key];
      if (typeof v === "number") {
        sum += Math.abs(v - (me.v[s.key] as number));
        n++;
      }
    }
    span.set(s.key, n ? sum / n || 1 : 1);
  }
  const near = rows
    .filter((r) => r.s !== me.s && r.k === me.k && r.c >= 40)
    .map((r) => {
      let far = 0;
      for (const s of keys) {
        const [a, b] = [me.v[s.key], r.v[s.key]];
        if (b === undefined) far += 0.8;
        else if (typeof a === "number" && typeof b === "number")
          far += Math.min(3, Math.abs(a - b) / span.get(s.key)!);
        else if (JSON.stringify(a) !== JSON.stringify(b)) far += 1;
      }
      if (me.y && r.y) far += Math.min(2, Math.abs(me.y - r.y) * 0.25);
      return { r, far };
    })
    .sort((a, b) => a.far - b.far || (b.r.q ?? 0) - (a.r.q ?? 0));
  // One family can hold many near copies, so keep at most three of a brand.
  const seen = new Map<string, number>();
  const out: Row[] = [];
  for (const { r } of near) {
    const n = seen.get(r.b) ?? 0;
    if (n >= 3) continue;
    seen.set(r.b, n + 1);
    out.push(r);
    if (out.length === limit) break;
  }
  return out;
}
