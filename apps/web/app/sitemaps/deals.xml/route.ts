import { GUIDES } from "@/lib/deals/guides";
import { getDeals } from "@/lib/deals/server";
import { renderUrlset, type SitemapEntry } from "@/lib/sitemap-data";

export const dynamic = "force-dynamic";
interface Map {
  deals: { slug: string; updated: number }[];
  merchants: { slug: string }[];
  categories: string[];
  collections: string[];
  countries: string[];
}
export async function GET() {
  const map = await getDeals<Map>("/sitemap").catch(() => null);
  // A failed read must not look like a site without offers.
  if (!map)
    return new Response("Unavailable\n", {
      status: 503,
      headers: { "Retry-After": "600" },
    });
  const entries: SitemapEntry[] = [
    { path: "/deals", changeFrequency: "daily", priority: 0.9 },
    ...[
      "browse",
      "free",
      "stores",
      "collections",
      "countries",
      "pc-games",
      "how-it-works",
      "guides",
      "newsletter",
    ].map((p) => ({
      path: `/deals/${p}`,
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
    ...GUIDES.map((g) => ({ path: `/deals/guides/${g.slug}` })),
    ...map.categories.map((s) => ({
      path: `/deals/category/${s}`,
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
    ...map.collections.map((s) => ({
      path: `/deals/collection/${s}`,
      changeFrequency: "daily" as const,
      priority: 0.7,
    })),
    ...map.merchants.map((m) => ({
      path: `/deals/store/${m.slug}`,
      changeFrequency: "daily" as const,
      priority: 0.5,
    })),
    ...map.countries.map((c) => ({
      path: `/deals/country/${c.toLowerCase()}`,
      changeFrequency: "weekly" as const,
    })),
    ...map.deals.map((d) => ({ path: `/deals/${d.slug}`, priority: 0.6 })),
  ];
  return new Response(renderUrlset(entries), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=3600",
    },
  });
}
