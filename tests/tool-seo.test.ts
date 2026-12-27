import { describe, expect, it } from "vitest";
import {
  categorySeo,
  getRelatedTools,
  productCategories,
  registry,
  toolSeo,
} from "../packages/tool-registry/index.ts";
import { USED_TOGETHER } from "../packages/tool-registry/related.ts";
import {
  DESCRIPTION_LIMIT,
  TITLE_LIMIT,
  TOOL_SEO_KEYS,
} from "../packages/tool-registry/tool-seo.ts";

const routes = new Set(registry.map((tool) => `${tool.category}/${tool.slug}`));
const seo = registry.map((tool) => ({
  route: `${tool.category}/${tool.slug}`,
  ...toolSeo(tool),
}));

describe("Search titles and descriptions of tools", () => {
  it("fit a search result and end cleanly", () => {
    const wrong = seo.filter(
      ({ title, description }) =>
        title.length < 20 ||
        title.length > TITLE_LIMIT ||
        description.length < 50 ||
        description.length > DESCRIPTION_LIMIT ||
        !/[.!?…”)]$/.test(description),
    );
    expect(wrong).toEqual([]);
  });

  it("are different on every page", () => {
    for (const key of ["title", "description"] as const) {
      const seen = seo.map((item) => item[key].toLowerCase());
      expect(seen.filter((x, i) => seen.indexOf(x) !== i)).toEqual([]);
    }
  });

  it("belong to tools that exist", () => {
    expect(TOOL_SEO_KEYS.filter((route) => !routes.has(route))).toEqual([]);
  });

  it("do not promise editing on the video pages that only plan", () => {
    for (const tool of registry.filter((item) => item.id.endsWith("_planner")))
      expect(toolSeo(tool).title).toMatch(/Planner|Calculator/);
  });

  it("cover categories without cutting a word", () => {
    for (const category of productCategories.filter((c) => c.published)) {
      const { title, description } = categorySeo(category);
      expect(title.length).toBeLessThanOrEqual(TITLE_LIMIT);
      expect(description.length).toBeLessThanOrEqual(DESCRIPTION_LIMIT);
      expect(description).toMatch(/[.…]$/);
    }
  });
});

describe("Related tools", () => {
  it("chosen pairs exist and never point at themselves", () => {
    for (const [route, others] of Object.entries(USED_TOGETHER)) {
      expect(routes, route).toContain(route);
      for (const other of others) {
        expect(routes, `${route}: ${other}`).toContain(other);
        expect(other).not.toBe(route);
      }
    }
  });

  it("puts tools used together first", () => {
    const merge = registry.find((tool) => tool.id === "pdf_merge")!;
    expect(getRelatedTools(merge, 2).map((tool) => tool.slug)).toEqual([
      "split",
      "compress",
    ]);
  });

  it("gives every tool links from other tools", () => {
    const links = new Map(registry.map((tool) => [tool.id, 0]));
    for (const tool of registry)
      for (const item of getRelatedTools(tool, 10))
        links.set(item.id, links.get(item.id)! + 1);
    expect([...links].filter(([, n]) => n === 0)).toEqual([]);
  });
});
