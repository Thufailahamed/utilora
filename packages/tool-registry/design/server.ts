// Shared by the REST API and the MCP server. The catalogue is too large to
// bundle, so records are read from the published static files.
import { z } from "../zod-setup.ts";
import {
  creditLine,
  DESIGN_CATEGORIES,
  DESIGN_LICENSES,
  LISTED,
  PACKED,
  previewUrl,
  searchListed,
  searchNames,
  shardOf,
  vectorSvg,
  type ListedBrief,
  type ListedCategory,
  type ListedResource,
  type VectorIndex,
  type VectorPack,
  type VectorSet,
} from "./index.ts";

const slugs = DESIGN_CATEGORIES.map((c) => c.slug) as [string, ...string[]];
export const designSearch = z.object({
  category: z.enum(slugs),
  q: z.string().trim().max(80).optional(),
  set: z.string().max(60).optional(),
  license: z.string().max(20).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20),
  offset: z.coerce.number().int().min(0).max(200_000).default(0),
});
export type DesignSearch = z.infer<typeof designSearch>;
/** Reads one published file below /design and returns parsed JSON. */
export type DesignReader = <T>(path: string) => Promise<T>;

/** Reader over HTTP for a fixed origin that the operator configured. */
export const httpReader =
  (origin: string): DesignReader =>
  async <T>(path: string) => {
    const response = await fetch(new URL(`/design/${path}`, origin), {
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) throw Error("DESIGN_LIBRARY_UNAVAILABLE");
    return (await response.json()) as T;
  };

const isPacked = (c: string): c is (typeof PACKED)[number] =>
  (PACKED as readonly string[]).includes(c);
const isListed = (c: string): c is ListedCategory =>
  (LISTED as readonly string[]).includes(c);

export async function findDesign(input: DesignSearch, read: DesignReader) {
  const { category, limit, offset } = input;
  if (isPacked(category)) {
    const [index, sets] = await Promise.all([
      read<VectorIndex>(`${category}-index.json`),
      read<VectorSet[]>("sets.json"),
    ]);
    const allowed = new Map(
      sets
        .filter(
          (s) =>
            s.category === category &&
            (!input.set || s.id === input.set) &&
            (!input.license || s.license === input.license),
        )
        .map((s) => [s.id, s]),
    );
    const found = searchNames(index, input.q ?? "", new Set(allowed.keys()));
    return {
      total: found.length,
      results: found.slice(offset, offset + limit).map((f) => {
        const set = allowed.get(f.set)!;
        return {
          category,
          id: `${f.set}/${f.name}`,
          name: f.name,
          set: set.name,
          author: set.author,
          license: set.license,
        };
      }),
    };
  }
  if (!isListed(category)) throw Error("UNKNOWN_CATEGORY");
  const list = await read<ListedBrief[]>(`${category}.json`);
  const found = searchListed(list, input.q ?? "").filter(
    (r) => !input.license || r.license === input.license,
  );
  return {
    total: found.length,
    results: found.slice(offset, offset + limit).map((r) => ({
      category,
      id: r.id,
      name: r.name,
      kind: r.kind,
      author: r.author,
      license: r.license,
      ...("width" in r && { width: r.width, height: r.height }),
    })),
  };
}

/** One resource with its files, licence terms and credit line, or null. */
export async function getDesign(
  category: string,
  id: string,
  read: DesignReader,
) {
  if (!/^[a-z0-9][a-z0-9./_-]{0,160}$/i.test(id) || id.includes(".."))
    return null;
  if (isPacked(category)) {
    const [setId, name] = id.split("/");
    if (!setId || !name) return null;
    const [index, sets] = await Promise.all([
      read<VectorIndex>(`${category}-index.json`),
      read<VectorSet[]>("sets.json"),
    ]);
    const set = sets.find((s) => s.id === setId && s.category === category);
    const at = index[setId]?.split("\n").indexOf(name) ?? -1;
    if (!set || at < 0) return null;
    const pack = await read<VectorPack>(
      `packs/${setId}/${Math.floor(at / set.pack)}.json`,
    );
    const v = pack[name];
    if (!v) return null;
    const license = v.l ?? set.license;
    const author = v.by ?? set.author;
    return {
      category,
      id,
      name,
      set: set.name,
      author,
      sourceUrl: v.u ?? set.sourceUrl,
      license,
      terms: DESIGN_LICENSES[license].terms,
      credit: creditLine({ name, author, sourceUrl: set.sourceUrl, license }),
      trademark: Boolean(set.trademark),
      svg: vectorSvg(v),
    };
  }
  if (!isListed(category)) return null;
  const shard = await read<Record<string, ListedResource>>(
    `items/${category}/${shardOf(id)}.json`,
  );
  const r = Object.hasOwn(shard, id) ? shard[id]! : undefined;
  if (!r) return null;
  return {
    category,
    ...r,
    ...(!("body" in r) &&
      !("file" in r) && { preview: previewUrl(category, r) }),
    terms: DESIGN_LICENSES[r.license].terms,
    credit: creditLine(r),
  };
}
