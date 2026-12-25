"use client";

import {
  fontUrl,
  type DesignSummary,
  type FontBrief,
  type ListedBrief,
  type ListedCategory,
  type Vector,
  type VectorIndex,
  type VectorPack,
  type VectorSet,
} from "@utilora/tool-registry/design";
import { effectPoster, type EffectBrief } from "@utilora/tool-registry/effects";
import { loadEffects } from "@/lib/effect-browser";
import { readJSON, readSettings, writeJSON } from "@/lib/local-store";

const cache = new Map<string, Promise<unknown>>();
function load<T>(path: string): Promise<T> {
  let request = cache.get(path);
  if (!request) {
    request = fetch(`/design/${path}`)
      .then((r) => {
        if (!r.ok) throw Error("Design library unavailable");
        return r.json();
      })
      .catch((error) => {
        cache.delete(path);
        throw error;
      });
    cache.set(path, request);
  }
  return request as Promise<T>;
}
export const loadList = (c: ListedCategory) => load<ListedBrief[]>(`${c}.json`);
export const loadIndex = (c: VectorSet["category"]) =>
  load<VectorIndex>(`${c}-index.json`);
export const loadSets = () => load<VectorSet[]>("sets.json");
export const loadSummary = () => load<DesignSummary>("summary.json");
export async function loadVector(
  set: VectorSet,
  name: string,
  at: number,
): Promise<Vector | undefined> {
  const pack = await load<VectorPack>(
    `packs/${set.id}/${Math.floor(at / set.pack)}.json`,
  );
  return pack[name];
}

/** Register the preview file under a private family name. */
const faces = new Map<string, Promise<string>>();
export function loadFont(
  font: Pick<FontBrief, "id" | "link" | "axes" | "weights">,
) {
  const family = `design-${font.id}`;
  let ready = faces.get(font.id);
  if (!ready) {
    const weight = font.axes.find((a) => a.tag === "wght");
    const width = font.axes.find((a) => a.tag === "wdth");
    ready = new FontFace(family, `url("${fontUrl(font)}")`, {
      ...(weight && { weight: `${weight.min} ${weight.max}` }),
      ...(width && { stretch: `${width.min}% ${width.max}%` }),
    })
      .load()
      .then((face) => {
        document.fonts.add(face);
        return family;
      });
    ready.catch(() => faces.delete(font.id));
    faces.set(font.id, ready);
  }
  return ready;
}

/** Keys look like "wallpapers/<id>" or "icons/<set>/<name>". */
export type DesignList = "favorites" | "recent";
export function readDesignList(name: DesignList): string[] {
  const value = readJSON<unknown>(`design-${name}`, []);
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : [];
}
export function toggleFavorite(key: string) {
  const list = readDesignList("favorites");
  const next = list.includes(key)
    ? list.filter((k) => k !== key)
    : [key, ...list].slice(0, 500);
  writeJSON("design-favorites", next);
  return next;
}
export function rememberDesign(key: string) {
  if (!readSettings().saveRecentTools) return;
  writeJSON(
    "design-recent",
    [key, ...readDesignList("recent").filter((k) => k !== key)].slice(0, 40),
  );
}
export const selectForEditor = (key: string) =>
  writeJSON("design-selected", key);

/** Draw a same-origin image or an SVG data URI at a given size. */
export async function rasterise(
  source: string,
  width: number,
  height: number,
): Promise<HTMLCanvasElement> {
  const image = new Image();
  image.src = source;
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d")!.drawImage(image, 0, 0, width, height);
  return canvas;
}

export type Resolved = {
  key: string;
  name: string;
  author: string;
  license: ListedBrief["license"];
  href: string;
  item?: ListedBrief;
  vector?: Vector;
  set?: VectorSet;
  poster?: string;
};
export const resolveEffect = (e: EffectBrief): Resolved => ({
  key: `effects/${e.id}`,
  name: e.name,
  author: e.author,
  license: e.license,
  href: `/design/effects/${e.id}`,
  poster: effectPoster(e.id),
});
/** Turn stored keys back into resources; withdrawn ones are dropped. */
export async function resolveKeys(keys: string[]): Promise<Resolved[]> {
  const found = await Promise.all(
    keys.map(async (key): Promise<Resolved | null> => {
      const [category, first, name] = key.split("/");
      try {
        if (category === "icons" || category === "illustrations") {
          const [sets, index] = await Promise.all([
            loadSets(),
            loadIndex(category),
          ]);
          const set = sets.find((s) => s.id === first);
          const at = index[first!]?.split("\n").indexOf(name!) ?? -1;
          if (!set || at < 0) return null;
          const vector = await loadVector(set, name!, at);
          return vector
            ? {
                key,
                name: name!,
                author: vector.by ?? set.author,
                license: vector.l ?? set.license,
                href: `/design/${category}/${set.id}?i=${name}`,
                vector,
                set,
              }
            : null;
        }
        if (category === "effects") {
          const effect = (await loadEffects()).find((e) => e.id === first);
          return effect ? resolveEffect(effect) : null;
        }
        const item = (await loadList(category as ListedCategory)).find(
          (r) => r.id === first,
        );
        return item
          ? {
              key,
              name: item.name,
              author: item.author,
              license: item.license,
              href: `/design/${category}/${item.id}`,
              item,
            }
          : null;
      } catch {
        return null;
      }
    }),
  );
  return found.filter((r) => r !== null);
}
