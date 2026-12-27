// Server-only access to the design library. Small summaries are bundled; the
// catalogue itself is read on demand.
import {
  DESIGN_CATEGORIES,
  isIndexable,
  LISTED,
  previewPath,
  SHARDS,
  shardOf,
  type DesignSummary,
  type ListedBrief,
  type ListedCategory,
  type ListedResource,
  type VectorPack,
  type VectorSet,
} from "@utilora/tool-registry/design";
import { readDesign } from "@/lib/design-files";
import { DESIGN_COLLECTIONS } from "@/lib/design-collections";
import { effectSitemap } from "@/lib/effect-data";
import featuredJson from "@utilora/tool-registry/design/featured.json";
import samplesJson from "@utilora/tool-registry/design/samples.json";
import setsJson from "@utilora/tool-registry/design/sets.json";
import summaryJson from "@utilora/tool-registry/design/summary.json";

export const designSummary = summaryJson as unknown as DesignSummary;
export const vectorSets = setsJson as unknown as VectorSet[];
export const vectorSamples = samplesJson as unknown as Record<
  string,
  VectorPack
>;
export const featured = featuredJson as unknown as Record<
  ListedCategory,
  ListedBrief[]
>;
export const total = Object.values(designSummary.counts).reduce(
  (a, b) => a + b,
  0,
);

export async function getListed(
  category: ListedCategory,
  id: string,
): Promise<ListedResource | undefined> {
  if (!/^[a-z0-9-]{1,120}$/.test(id)) return undefined;
  const shard = await readDesign<Record<string, ListedResource>>(
    `items/${category}/${shardOf(id)}.json`,
  );
  return Object.hasOwn(shard, id) ? shard[id] : undefined;
}

/**
 * Sitemap rows. Only the featured items of a large category are listed: most of
 * the others are one of thousands of similar pages. They stay reachable.
 */
export async function designSitemap(file: string) {
  if (file === "design.xml")
    return [
      { path: "/design", changeFrequency: "weekly" as const, priority: 0.8 },
      { path: "/design/collections" },
      { path: "/design/sources" },
      ...DESIGN_CATEGORIES.map((c) => ({ path: `/design/${c.slug}` })),
      ...DESIGN_COLLECTIONS.map((c) => ({
        path: `/design/collections/${c.slug}`,
      })),
      ...vectorSets.map((s) => ({ path: `/design/${s.category}/${s.id}` })),
    ];
  if (file === "design-effects.xml") return effectSitemap();
  const category = LISTED.find((c) => file === `design-${c}.xml`);
  if (!category) return [];
  const shards = await Promise.all(
    Array.from({ length: SHARDS }, (_, i) =>
      readDesign<Record<string, ListedResource>>(`items/${category}/${i}.json`),
    ),
  );
  const best = new Set(featured[category].map((r) => r.id));
  return shards
    .flatMap((s) => Object.values(s))
    .filter((r) => best.has(r.id) && isIndexable(r))
    .map((r) => ({
      path: `/design/${category}/${r.id}`,
      image:
        "body" in r || "file" in r || r.link
          ? undefined
          : previewPath(category, r.id),
    }));
}
