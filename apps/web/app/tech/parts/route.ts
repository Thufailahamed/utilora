// Parts for the PC builder. With `fits=1`, parts that clearly conflict with the
// rest of the build are left out.
import {
  conflicts,
  entry,
  match,
  SLOTS,
  techCategory,
} from "@utilora/tech-engine";
import { expand, readPicks, type Chosen } from "@/lib/tech/build-code";
import { rowsOf } from "@/lib/tech/data";
import { facts } from "@/lib/tech/links";
import { loadBuild } from "@/lib/tech/parts";

const SIZE = 30;
export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const headers = {
    "Cache-Control": "public, max-age=300, s-maxage=3600",
    "X-Robots-Tag": "noindex",
  };
  const slot = SLOTS.find((s) => s.id === p.get("slot"));
  if (!slot)
    return Response.json({ error: { code: "INVALID_INPUT" } }, { status: 400 });
  const c = techCategory(slot.category)!;
  const q = (p.get("q") ?? "").trim().slice(0, 80);
  const from = Math.min(
    3000,
    Math.max(0, Math.floor(Number(p.get("from"))) || 0),
  );
  const all = (await rowsOf(slot.category)).filter((r) => r.k !== "chip");
  const build =
    p.get("fits") === "1"
      ? expand(
          await loadBuild(
            readPicks(p.get("b") ?? "").filter((x) => x.slot !== slot.id),
          ),
        )
      : null;
  const hits = q
    ? all
        .map((r) => ({ r, score: match(entry(r.n), q) }))
        .filter((x) => x.score > 0)
        .sort((a, b) => b.score - a.score)
        .map((x) => x.r)
    : all;
  const parts: Omit<Chosen, "count">[] = [];
  let at = from;
  for (; at < hits.length && parts.length < SIZE; at++) {
    const r = hits[at]!;
    const part = { s: r.s, n: r.n, v: r.v };
    if (build && conflicts(build, slot.id, part)) continue;
    parts.push({ ...part, facts: facts(c, (k) => r.v[k]).map((f) => f.text) });
  }
  return Response.json(
    { parts, next: at < hits.length ? at : null },
    { headers },
  );
}
