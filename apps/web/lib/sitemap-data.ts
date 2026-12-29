import {
  sites,
  guides,
  pathFor as sitePath,
} from "@utilora/tool-registry/discover";
import { repos, guide, pathFor } from "@utilora/tool-registry/opensource";
import { COLLECTIONS, inCollection } from "@utilora/tool-registry/gradients";
import { folderFile, FOLDERS } from "@utilora/tool-registry/folders";
import { gradients, indexable } from "@/lib/gradient-data";
import { designs } from "@utilora/tool-registry/templates";
import {
  editorialCollections,
  getSubcategoryRoutes,
  productCategories,
  registry,
} from "@utilora/tool-registry";
import {
  DAILY_WORKFLOWS,
  FINANCE_WORKFLOWS,
  GENERATOR_WORKFLOWS,
  IMAGE_WORKFLOWS,
  MEDIA_WORKFLOWS,
} from "@utilora/workflow-engine";
import { TECH_CATEGORIES } from "@utilora/tech-engine/categories";
import techSummary from "@utilora/tech-engine/data/summary.json";
import { developerNav } from "@/lib/developer-nav";
import { siteOrigin } from "@/lib/seo";
import { agentPages } from "@/lib/agent-content";
import { blogPosts, helpArticles } from "@/lib/site-content";
import { CONVERTER_PAIRS } from "@/lib/converter-pairs";
import { LANDING_PAGES, landingPagePath } from "@/lib/landing-pages";
import {
  categories as playCategories,
  collections as playCollections,
  games,
  gamesOrigin,
} from "@/lib/play/games";

const techCounts: Record<string, { count: number } | undefined> =
  techSummary.categories;

// One file for the pages of Tech, and one for the products of each category.
// Categories with a handful of products are noindex and have nothing to list.
export const TECH_SITEMAPS = [
  "pages",
  ...TECH_CATEGORIES.filter((c) => (techCounts[c.slug]?.count ?? 0) > 20).map(
    (c) => c.slug,
  ),
].map((name) => `tech/${name}.xml`);

const noIndexDeveloperSlugs = new Set([
  "playground",
  "dashboard",
  "api-keys",
  "usage",
  "executions",
  "settings",
]);

export type SitemapEntry = {
  path: string;
  lastModified?: string;
  changeFrequency?:
    "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
  priority?: number;
  image?: string;
};

const SITEMAP_LASTMOD =
  process.env.NEXT_PUBLIC_BUILD_DATE ?? new Date().toISOString().slice(0, 10);

export function sitemapBaseUrl() {
  return siteOrigin();
}

function coreEntries(): SitemapEntry[] {
  const entries: SitemapEntry[] = [
    { path: "/", changeFrequency: "weekly", priority: 1 },
    { path: "/opensource" },
    ...[
      "",
      "/inspiration",
      "/collections",
      "/categories",
      "/free",
      "/interactive",
    ].map((path) => ({ path: "/discover" + path })),
    ...sites.filter((s) => guides[s.slug]).map((s) => ({ path: sitePath(s) })),
    ...repos.filter(guide).map((r) => ({ path: pathFor(r) })),
    { path: "/folders", changeFrequency: "monthly", priority: 0.8 },
    { path: "/gradients", changeFrequency: "weekly", priority: 0.8 },
    { path: "/gradients/sources", changeFrequency: "monthly", priority: 0.3 },
    ...COLLECTIONS.filter((c) =>
      gradients.some((g) => inCollection(g, c.slug)),
    ).map((c) => ({ path: `/gradients/collections/${c.slug}` })),
    { path: "/tools", changeFrequency: "weekly", priority: 0.9 },
    { path: "/explore", changeFrequency: "monthly", priority: 0.7 },
    { path: "/collections", changeFrequency: "monthly", priority: 0.7 },
    { path: "/workflows", changeFrequency: "monthly", priority: 0.6 },
    { path: "/workflows/templates", changeFrequency: "monthly", priority: 0.5 },
    ...[
      "about",
      "contact",
      "feedback",
      "faq",
      "pricing",
      "privacy",
      "terms",
      "cookies",
      "privacy-choices",
      "accessibility",
      "security",
      "changelog",
      "roadmap",
      "mobile",
    ].map((slug) => ({
      path: `/${slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.4,
    })),
  ];
  for (const category of productCategories.filter((item) => item.published)) {
    entries.push({
      path: `/${category.slug}`,
      changeFrequency: "weekly",
      priority: 0.8,
    });
  }
  for (const { category, subcategory } of getSubcategoryRoutes()) {
    entries.push({
      path: `/topics/${category.slug}/${subcategory.id}`,
      changeFrequency: "monthly",
      priority: 0.6,
    });
  }
  for (const collection of editorialCollections) {
    entries.push({
      path: `/collections/${collection.slug}`,
      changeFrequency: "monthly",
      priority: 0.6,
    });
  }
  for (const workflow of [
    ...IMAGE_WORKFLOWS,
    ...GENERATOR_WORKFLOWS,
    ...FINANCE_WORKFLOWS,
    ...DAILY_WORKFLOWS,
    ...MEDIA_WORKFLOWS,
  ]) {
    entries.push({
      path: `/workflows/run/${workflow.id}`,
      changeFrequency: "monthly",
      priority: 0.5,
    });
  }
  for (const pair of CONVERTER_PAIRS) {
    entries.push({
      path: `/converters/pairs/${pair.slug}`,
      changeFrequency: "monthly",
      priority: 0.7,
    });
  }
  for (const page of LANDING_PAGES) {
    entries.push({
      path: landingPagePath(page.slug),
      changeFrequency: "monthly",
      priority: 0.8,
    });
  }
  if (gamesOrigin) {
    for (const path of [
      "/play",
      "/play/games",
      "/play/daily",
      "/play/policies",
      "/play/credits",
      "/play/licensing",
      ...playCategories.map((c) => `/play/category/${c.id}`),
      ...playCollections.map((c) => `/play/collection/${c.slug}`),
      ...games.map((g) => `/play/${g.slug}`),
    ])
      entries.push({ path, changeFrequency: "monthly", priority: 0.6 });
  }
  return entries;
}

function toolEntries(categoryId: string): SitemapEntry[] {
  return registry
    .filter((tool) => tool.category === categoryId)
    .map((tool) => ({
      path: `/${tool.category}/${tool.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
    }));
}

function blogEntries(): SitemapEntry[] {
  return [
    { path: "/blog", changeFrequency: "weekly", priority: 0.6 },
    ...blogPosts.map((post) => ({
      path: `/blog/${post.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
    { path: "/help", changeFrequency: "weekly", priority: 0.6 },
    ...helpArticles.map((article) => ({
      path: `/help/${article.slug}`,
      changeFrequency: "monthly" as const,
      priority: 0.5,
    })),
  ];
}

function agentEntries(): SitemapEntry[] {
  const entries: SitemapEntry[] = [
    { path: "/agents", changeFrequency: "monthly", priority: 0.7 },
    { path: "/agents/tools", changeFrequency: "weekly", priority: 0.7 },
  ];
  for (const slug of Object.keys(agentPages)) {
    entries.push({
      path: `/agents/${slug}`,
      changeFrequency: "monthly",
      priority: 0.5,
    });
  }
  for (const tool of registry) {
    entries.push({
      path: `/agents/tools/${tool.id}`,
      changeFrequency: "monthly",
      priority: 0.4,
    });
  }
  return entries;
}

function developerEntries(): SitemapEntry[] {
  const entries: SitemapEntry[] = [
    { path: "/developers", changeFrequency: "monthly", priority: 0.7 },
  ];
  for (const group of developerNav) {
    for (const item of group.items) {
      if (!noIndexDeveloperSlugs.has(item.slug)) {
        entries.push({
          path: `/developers/${item.slug}`,
          changeFrequency: "monthly",
          priority: 0.5,
        });
      }
    }
  }
  for (const tool of registry) {
    entries.push({
      path: `/developers/tools/${tool.id}`,
      changeFrequency: "monthly",
      priority: 0.4,
    });
  }
  return entries;
}

function templateEntries(): SitemapEntry[] {
  return [
    { path: "/templates", changeFrequency: "weekly", priority: 0.8 },
    ...designs.map((design) => ({
      path: `/templates/${design.id}`,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}

/** Filled by designSitemap() in lib/design-data.ts, which finds no texture or
    mockup with enough text to list. */
export const DESIGN_SITEMAPS = [
  "design.xml",
  "design-effects.xml",
  "design-fonts.xml",
  "design-patterns.xml",
  "design-wallpapers.xml",
];

/** Filled by homeSitemap() in lib/home-data.ts. */
const HOME_SITEMAPS = ["home.xml", "home-items.xml"];

export function sitemapFiles() {
  const toolFiles = productCategories
    .filter((category) => category.published)
    .map((category) => `tools-${category.slug}.xml`);
  return [
    "core.xml",
    "templates.xml",
    "gradients.xml",
    "folders.xml",
    ...DESIGN_SITEMAPS,
    ...HOME_SITEMAPS,
    ...toolFiles,
    "blog.xml",
    "agents.xml",
    "developers.xml",
  ];
}

function dedupe(entries: SitemapEntry[]) {
  const seen = new Set<string>();
  return entries.filter((entry) => {
    if (seen.has(entry.path)) return false;
    seen.add(entry.path);
    return true;
  });
}

export function sitemapEntries(file: string): SitemapEntry[] {
  if (file === "core.xml") return dedupe(coreEntries());
  if (file === "templates.xml") return dedupe(templateEntries());
  if (file === "gradients.xml")
    return indexable.map((g) => ({
      path: `/gradients/${g.id}`,
      image: g.file?.path,
    }));
  if (file === "folders.xml")
    return FOLDERS.map(({ id }) => ({
      path: `/folders/${id}`,
      image: folderFile(id),
    }));
  if (file === "blog.xml") return dedupe(blogEntries());
  if (file === "agents.xml") return dedupe(agentEntries());
  if (file === "developers.xml") return dedupe(developerEntries());
  const toolMatch = file.match(/^tools-([a-z-]+)\.xml$/);
  if (toolMatch) {
    const category = productCategories.find(
      (item) => item.published && item.slug === toolMatch[1],
    );
    return category ? dedupe(toolEntries(category.id)) : [];
  }
  return [];
}

export function escapeXml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function renderUrlset(entries: SitemapEntry[]) {
  const base = sitemapBaseUrl();
  const urls = entries
    .map((entry) => {
      const loc = `${base}${entry.path === "/" ? "/" : entry.path}`;
      const lastmod = entry.lastModified ?? SITEMAP_LASTMOD;
      const extras = [
        lastmod ? `<lastmod>${escapeXml(lastmod)}</lastmod>` : "",
        entry.changeFrequency
          ? `<changefreq>${entry.changeFrequency}</changefreq>`
          : "",
        entry.priority !== undefined
          ? `<priority>${entry.priority}</priority>`
          : "",
      ].join("");
      const image = entry.image
        ? `<image:image><image:loc>${escapeXml(new URL(entry.image, base).href)}</image:loc></image:image>`
        : "";
      return `<url><loc>${escapeXml(loc)}</loc>${extras}${image}</url>`;
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">${urls}</urlset>\n`;
}

export function renderSitemapIndex() {
  const base = sitemapBaseUrl();
  // Offers change all day, so their sitemap is written on request.
  const files = [...sitemapFiles(), "deals.xml", ...TECH_SITEMAPS];
  const items = files
    .map(
      (file) =>
        `<sitemap><loc>${escapeXml(`${base}/sitemaps/${file}`)}</loc><lastmod>${escapeXml(SITEMAP_LASTMOD)}</lastmod></sitemap>`,
    )
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${items}</sitemapindex>\n`;
}
