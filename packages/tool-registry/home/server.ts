// Shared by the REST API and the MCP server. Records are read from the
// published static files because the catalogue is too large to bundle.
import { z } from "../zod-setup.ts";
import { shardOf } from "../design/index.ts";
import {
  HOME_CATEGORIES,
  HOME_LICENSES,
  homeCredit,
  homeHref,
  homePreview,
  isHomeCategory,
  searchHome,
  type HomeBrief,
  type HomeResource,
} from "./index.ts";

const slugs = HOME_CATEGORIES.map((c) => c.slug) as [string, ...string[]];
export const homeSearch = z.object({
  category: z.enum(slugs),
  q: z.string().trim().max(160).optional(),
  type: z.enum(["hosted", "external"]).optional(),
  kind: z.string().max(60).optional(),
  license: z.string().max(20).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(100_000).default(0),
});
export type HomeSearch = z.infer<typeof homeSearch>;
/** Reads one published file below /home-library and returns parsed JSON. */
export type HomeReader = <T>(path: string) => Promise<T>;

/** Reader over HTTP for a fixed origin that the operator configured. */
export const homeReader =
  (origin: string): HomeReader =>
  async <T>(path: string) => {
    const response = await fetch(new URL(`/home-library/${path}`, origin), {
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw Error("HOME_LIBRARY_UNAVAILABLE");
    return (await response.json()) as T;
  };

export async function findHome(input: HomeSearch, read: HomeReader) {
  const list = await read<HomeBrief[]>(`${input.category}.json`);
  const found = searchHome(list, input.q ?? "").filter(
    (r) =>
      (!input.type || r.type === input.type) &&
      (!input.license || r.license === input.license) &&
      (!input.kind || r.kind.toLowerCase() === input.kind.toLowerCase()),
  );
  return {
    total: found.length,
    results: found.slice(input.offset, input.offset + input.limit).map((r) => ({
      category: r.category,
      id: r.id,
      type: r.type,
      name: r.name,
      kind: r.kind,
      styles: r.styles,
      author: r.author,
      license: r.license ?? null,
      page: homeHref(r),
      ...(r.bedrooms !== undefined && { bedrooms: r.bedrooms }),
      ...(r.floors !== undefined && { floors: r.floors }),
      ...(r.areaM2 !== undefined && { areaM2: r.areaM2 }),
    })),
  };
}

/** One record with its evidence, licence terms and credit line, or null. */
export async function getHome(category: string, id: string, read: HomeReader) {
  if (!isHomeCategory(category) || !/^[a-z0-9-]{1,120}$/.test(id)) return null;
  const key = `${category}/${id}`;
  const shard = await read<Record<string, HomeResource>>(
    `items/${shardOf(key)}.json`,
  );
  const r = Object.hasOwn(shard, key) ? shard[key]! : undefined;
  if (!r) return null;
  return {
    ...r,
    page: homeHref(r),
    ...(r.type === "hosted" && { preview: homePreview(r) }),
    terms: r.license
      ? HOME_LICENSES[r.license].terms
      : "Listing only. The publisher holds all rights; open the original page.",
    credit: homeCredit(r),
  };
}
