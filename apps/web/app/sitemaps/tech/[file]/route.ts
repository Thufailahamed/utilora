import { techCategory, TECH_CATEGORIES } from "@utilora/tech-engine";
import { GAMES } from "@utilora/tech-engine/games";
import { TECH_TOOLS } from "@utilora/calculator-engine/tech";
import { renderUrlset, type SitemapEntry } from "@/lib/sitemap-data";
import { isLanguage } from "@/lib/tech/ai";
import {
  brands,
  exampleBuilds,
  models,
  rowsOf,
  summary,
} from "@/lib/tech/data";
import { TERMS } from "@/lib/tech/glossary";
import { GUIDES } from "@/lib/tech/guides";
import { indexable, photoPath, productPath } from "@/lib/tech/links";
import { pairs } from "@/lib/tech/pairs";
import { SPECIAL_TOOLS } from "@/lib/tech/special-tools";

export const dynamic = "force-dynamic";
const at = (paths: string[], priority = 0.6): SitemapEntry[] =>
  paths.map((p) => ({
    path: `/tech${p}`,
    changeFrequency: "weekly",
    priority,
  }));
async function pages() {
  const [makers, builds] = await Promise.all([brands(), exampleBuilds()]);
  return [
    ...at([""], 0.9),
    ...at(
      [
        "/compare",
        "/benchmarks",
        "/benchmarks/cpu",
        "/benchmarks/gpu",
        "/rankings",
        "/finder",
        "/brands",
        "/pc-builder",
        "/compatibility",
        "/ai-hardware",
        "/ai-models",
        "/games",
        "/tools",
        "/guides",
        "/glossary",
      ],
      0.8,
    ),
    ...at(
      TECH_CATEGORIES.filter(
        (c) => (summary.categories[c.slug]?.count ?? 0) > 20,
      ).map((c) => `/${c.slug}`),
      0.8,
    ),
    ...at(
      TECH_CATEGORIES.filter((c) => c.score).map((c) => `/rankings/${c.slug}`),
      0.7,
    ),
    ...at(
      [...SPECIAL_TOOLS, ...TECH_TOOLS].map((t) => `/tools/${t.slug}`),
      0.7,
    ),
    ...at(
      GUIDES.map((g) => `/guides/${g.slug}`),
      0.7,
    ),
    ...at(GAMES.map((g) => `/games/${g.slug}`)),
    ...at(builds.map((b) => `/pc-builder/${b.slug}`)),
    ...pairs.map((p): SitemapEntry => ({ path: p.href, priority: 0.6 })),
    ...at(
      models.models.filter(isLanguage).map((m) => `/ai-models/${m.slug}`),
      0.5,
    ),
    ...at(
      makers.filter((b) => b.total >= 8).map((b) => `/brands/${b.slug}`),
      0.5,
    ),
    ...at(
      TERMS.map((t) => `/glossary/${t.id}`),
      0.5,
    ),
    ...at(
      ["data-sources", "scoring", "benchmarks", "corrections"].map(
        (s) => `/about/${s}`,
      ),
      0.3,
    ),
  ];
}
export async function GET(
  _: Request,
  { params }: { params: Promise<{ file: string }> },
) {
  const name = /^([a-z-]+)\.xml$/.exec((await params).file)?.[1] ?? "";
  const entries =
    name === "pages"
      ? await pages()
      : techCategory(name)
        ? (await rowsOf(name))
            .filter((r) => indexable(r.c))
            .map((r): SitemapEntry => ({
              path: productPath(r.s),
              ...(r.p && { image: photoPath(r.s) }),
            }))
        : null;
  if (!entries) return new Response("Not found\n", { status: 404 });
  return new Response(renderUrlset(entries), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}
