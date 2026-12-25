// Server-only access to the effects library.
import { shardOf } from "@utilora/tool-registry/design";
import type {
  EffectBrief,
  EffectCode,
  EffectSourcePart,
} from "@utilora/tool-registry/effects";
import { readDesign } from "./design-files";
import catalog from "@utilora/tool-registry/effects/catalog.json";
import sources from "@utilora/tool-registry/effects/sources.json";
import files from "@utilora/tool-registry/effects/files.json";

export type EffectOrigin = {
  title: string;
  repo: string;
  license: string;
  commit: string;
  holder: string;
};
export const effectSources: Partial<
  Record<EffectBrief["source"], EffectOrigin>
> = sources;
export const effects = catalog as EffectBrief[];
export const effectPictures = files.pictures;
export const effectCredits = files.credits;

const sourcePart = (key: string) =>
  readDesign<EffectSourcePart>(`effects/source/${shardOf(key)}.json`);
export const effectCode = async (id: string): Promise<EffectCode | undefined> =>
  (await sourcePart(id)).codes[id];
export const effectShader = async (file: string): Promise<string | undefined> =>
  (await sourcePart(file)).shaders[file];

export const effectSitemap = () => [
  { path: "/design/effects" },
  ...effects.map((e) => ({
    path: `/design/effects/${e.id}`,
    image: `/design/effects/posters/${e.id}.webp`,
  })),
];

/** Closest effects: same subject and trigger first, then shared tags. */
export function relatedEffects(effect: EffectBrief, count: number) {
  const score = (e: EffectBrief) =>
    (e.subject === effect.subject ? 3 : 0) +
    e.triggers.filter((t) => effect.triggers.includes(t)).length * 2 +
    e.tags.filter((t) => effect.tags.includes(t)).length * 2;
  return effects
    .filter((e) => e.id !== effect.id)
    .map((e) => ({ e, s: score(e) }))
    .sort((a, b) => b.s - a.s)
    .slice(0, count)
    .map((x) => x.e);
}
