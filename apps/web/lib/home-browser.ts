"use client";

import {
  HOME_CATEGORIES,
  homeHref,
  searchHome,
  type HomeBrief,
  type HomeCategory,
  type HomeResource,
} from "@utilora/tool-registry/home";
import { shardOf } from "@utilora/tool-registry/design";
import { readJSON, readSettings, writeJSON } from "@/lib/local-store";

const cache = new Map<string, Promise<unknown>>();
function load<T>(path: string): Promise<T> {
  let request = cache.get(path);
  if (!request) {
    request = fetch(`/home-library/${path}`)
      .then((r) => {
        if (!r.ok) throw Error("Home library unavailable");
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
export const loadHomeList = (c: HomeCategory) => load<HomeBrief[]>(`${c}.json`);
export const loadHomeResource = async (key: string) =>
  (await load<Record<string, HomeResource>>(`items/${shardOf(key)}.json`))[key];

/** Keys look like "houses/<id>". */
export const homeKey = (r: Pick<HomeBrief, "category" | "id">) =>
  `${r.category}/${r.id}`;
const strings = (name: string): string[] => {
  const v = readJSON<unknown>(name, []);
  return Array.isArray(v)
    ? v.filter((x): x is string => typeof x === "string")
    : [];
};
export const readSaved = () => strings("home-saved");
export function toggleSaved(key: string) {
  const list = readSaved();
  const next = list.includes(key)
    ? list.filter((k) => k !== key)
    : [key, ...list].slice(0, 500);
  writeJSON("home-saved", next);
  return next;
}
export const readViewed = () => strings("home-recent");
export function rememberViewed(key: string) {
  if (!readSettings().saveRecentTools) return;
  writeJSON(
    "home-recent",
    [key, ...readViewed().filter((k) => k !== key)].slice(0, 40),
  );
}
export const COMPARE_MAX = 4;
export const readCompare = () => strings("home-compare").slice(0, COMPARE_MAX);
export function toggleCompare(key: string) {
  const list = readCompare();
  const next = list.includes(key)
    ? list.filter((k) => k !== key)
    : list.length < COMPARE_MAX
      ? [...list, key]
      : list;
  writeJSON("home-compare", next);
  return next;
}

/** Turns stored keys back into entries. Withdrawn ones are dropped. */
export async function resolveHome(keys: string[]): Promise<HomeBrief[]> {
  const lists = new Map<string, HomeBrief[]>();
  await Promise.all(
    [...new Set(keys.map((k) => k.split("/")[0]!))].map(async (c) => {
      lists.set(c, await loadHomeList(c as HomeCategory).catch(() => []));
    }),
  );
  return keys.flatMap((key) => {
    const [category, id] = key.split("/");
    const r = lists.get(category!)?.find((x) => x.id === id);
    return r ? [r] : [];
  });
}

export function saveFile(data: Blob, name: string) {
  const url = URL.createObjectURL(data);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** Best matches across the library, for the site-wide search. */
export async function findHomeEntries(query: string, limit: number) {
  const lists = await Promise.all(
    HOME_CATEGORIES.filter((c) => c.slug !== "materials").map((c) =>
      loadHomeList(c.slug).catch(() => []),
    ),
  );
  return searchHome(lists.flat(), query)
    .slice(0, limit)
    .map((r) => ({ name: r.name, href: homeHref(r) }));
}
