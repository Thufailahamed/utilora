// Server-only access to ZappyKit Home. Summaries are bundled; records are read
// from the published static files on demand.
import { SHARDS, shardOf } from "@utilora/tool-registry/design";
import {
  HOME_CATEGORIES,
  homeHref,
  homePreview,
  isHomeIndexable,
  type HomeBrief,
  type HomeCategory,
  type HomeResource,
  type HomeSummary,
} from "@utilora/tool-registry/home";
import { HOME_COLLECTIONS } from "@utilora/tool-registry/home/collections";
import collectionsJson from "@utilora/tool-registry/home/collections.json";
import featuredJson from "@utilora/tool-registry/home/featured.json";
import summaryJson from "@utilora/tool-registry/home/summary.json";
import { readStatic } from "@/lib/static-library";

export const homeSummary = summaryJson as unknown as HomeSummary;
export const homeFeatured = featuredJson as unknown as Record<
  HomeCategory,
  HomeBrief[]
>;
const found = collectionsJson as unknown as Record<
  string,
  { count: number; items: HomeBrief[] } | undefined
>;
/** Collections with enough entries to be useful. */
export const homeCollections = HOME_COLLECTIONS.flatMap(
  ({ slug, title, blurb }) => {
    const c = found[slug];
    return c ? [{ slug, title, blurb, ...c }] : [];
  },
);
export const homeCount = (slug: HomeCategory) =>
  homeSummary.counts[slug].hosted + homeSummary.counts[slug].external;
export const hostedTotal = Object.values(homeSummary.counts).reduce(
  (n, c) => n + c.hosted,
  0,
);
export const externalTotal = Object.values(homeSummary.counts).reduce(
  (n, c) => n + c.external,
  0,
);

const readHome = <T>(path: string) => readStatic<T>(`home-library/${path}`);
export const readHomeList = (category: HomeCategory) =>
  readHome<HomeBrief[]>(`${category}.json`);

export async function getHomeResource(
  category: HomeCategory,
  id: string,
): Promise<HomeResource | undefined> {
  if (!/^[a-z0-9-]{1,120}$/.test(id)) return undefined;
  const key = `${category}/${id}`;
  const shard = await readHome<Record<string, HomeResource>>(
    `items/${shardOf(key)}.json`,
  );
  return Object.hasOwn(shard, key) ? shard[key] : undefined;
}

export const HOME_PAGES = [
  "/home",
  "/home/planner",
  "/home/calculators",
  "/home/collections",
  "/home/sources",
];
/** Sitemap rows; pages without enough detail stay out. */
export async function homeSitemap(file: string) {
  if (file === "home.xml")
    return [
      ...HOME_PAGES.map((path, i) => ({
        path,
        changeFrequency: "weekly" as const,
        priority: i ? 0.7 : 0.8,
      })),
      ...HOME_CATEGORIES.map((c) => ({ path: `/home/${c.slug}` })),
      ...homeCollections.map((c) => ({ path: `/home/collections/${c.slug}` })),
    ];
  if (file !== "home-items.xml") return [];
  const shards = await Promise.all(
    Array.from({ length: SHARDS }, (_, i) =>
      readHome<Record<string, HomeResource>>(`items/${i}.json`),
    ),
  );
  return shards
    .flatMap((s) => Object.values(s))
    .filter(isHomeIndexable)
    .map((r) => ({ path: homeHref(r), image: homePreview(r) }));
}
