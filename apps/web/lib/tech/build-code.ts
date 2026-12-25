// A PC build as text in an address: "cpu:slug,ram:slug*2".
import {
  SLOTS,
  type Build,
  type Part,
  type SlotId,
} from "@utilora/tech-engine/compat";

export type Pick = { slot: SlotId; slug: string; count: number };
export type Chosen = Part & { count: number; price?: number; facts?: string[] };
export type ChosenBuild = Partial<Record<SlotId, Chosen[]>>;
const slots = new Map(SLOTS.map((s) => [s.id as string, s]));

export function readPicks(text: string): Pick[] {
  const out: Pick[] = [];
  for (const x of text.slice(0, 4000).split(",")) {
    const m = /^([a-z]+):([a-z0-9]+(?:-[a-z0-9]+)*)(?:\*([1-8]))?$/.exec(x);
    const slot = m && slots.get(m[1]!);
    if (!m || !slot || m[2]!.length > 140) continue;
    const same = out.filter((p) => p.slot === slot.id);
    if (same.length >= (slot.many ? 6 : 1) || same.some((p) => p.slug === m[2]))
      continue;
    out.push({
      slot: slot.id,
      slug: m[2]!,
      count: slot.many ? Number(m[3] ?? 1) : 1,
    });
  }
  return out;
}
export const writePicks = (b: ChosenBuild) =>
  SLOTS.flatMap((s) =>
    (b[s.id] ?? []).map(
      (p) => `${s.id}:${p.s}${p.count > 1 ? `*${p.count}` : ""}`,
    ),
  ).join(",");
/** The compatibility rules count parts, so two equal kits become two entries. */
export const expand = (b: ChosenBuild): Build =>
  Object.fromEntries(
    Object.entries(b).map(([k, list]) => [
      k,
      list.flatMap((p) =>
        Array.from({ length: p.count }, () => ({ s: p.s, n: p.n, v: p.v })),
      ),
    ]),
  );
