import "server-only";
import { SLOTS, techCategory, type SlotId } from "@utilora/tech-engine";
import type { ChosenBuild, Pick } from "./build-code";
import { productsBySlug } from "./data";
import { facts, valuesOf } from "./links";

/** Loads the picked parts. A slug that is unknown or in the wrong slot is dropped. */
export async function loadBuild(
  picks: (Pick & { price?: number })[],
): Promise<ChosenBuild> {
  const found = new Map(
    (await productsBySlug([...new Set(picks.map((p) => p.slug))])).map((p) => [
      p.slug,
      p,
    ]),
  );
  const out: ChosenBuild = {};
  for (const x of picks) {
    const p = found.get(x.slug);
    const slot = SLOTS.find((s) => s.id === x.slot)!;
    if (!p || p.category !== slot.category) continue;
    const v = valuesOf(p);
    (out[x.slot] ??= []).push({
      s: p.slug,
      n: p.name,
      v,
      count: x.count,
      facts: facts(techCategory(p.category)!, (k) => v[k]).map((f) => f.text),
      ...(x.price && { price: x.price }),
    });
  }
  return out;
}
export const slotOf = (category: string): SlotId | undefined =>
  SLOTS.find((s) => s.category === category)?.id;
