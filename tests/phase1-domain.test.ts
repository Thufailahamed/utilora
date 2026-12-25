import { describe, expect, it } from "vitest";
import {
  categories,
  productCategories,
  categoryGroups,
  editorialCollections,
  featuredCollections,
  getCollection,
  getRelatedTools,
  getToolsForCollection,
  registry,
  searchCategories,
  searchTools,
  validateRegistry,
} from "../packages/tool-registry/index.ts";
import {
  darkTheme,
  lightTheme,
  tokens,
} from "../packages/design-tokens/index.ts";

describe("Phase 1 information architecture", () => {
  it("validates the expanded canonical registry", () => {
    expect(() => validateRegistry()).not.toThrow();
    expect(registry).toHaveLength(935);
  });

  it("defines the 20 product categories across the six public groups", () => {
    expect(productCategories).toHaveLength(20);
    expect(categoryGroups).toHaveLength(6);
    const expected = [
      "pdf",
      "image",
      "video",
      "audio",
      "text",
      "files",
      "calculators",
      "converters",
      "developer",
      "generators",
      "studio",
      "finance",
      "learn",
      "games",
      "quizzes",
      "templates",
      "explore",
      "career",
      "daily",
      "wellness",
    ];
    for (const id of expected)
      expect(productCategories.some((category) => category.id === id)).toBe(
        true,
      );
    for (const category of productCategories) {
      expect(category.description.length).toBeGreaterThan(40);
      expect(category.summary.length).toBeGreaterThan(10);
      expect(category.subcategories.length).toBeGreaterThan(0);
    }
  });

  it("keeps internal surfaces out of product navigation groups", () => {
    const groups = new Set(productCategories.map((category) => category.group));
    expect(groups.has("internal")).toBe(false);
    expect(categories.find((category) => category.id === "agents")?.group).toBe(
      "internal",
    );
  });

  it("publishes only categories with validated tools", () => {
    for (const category of categories.filter((item) => item.published)) {
      expect(registry.some((tool) => tool.category === category.id)).toBe(true);
    }
  });

  it("ships actionable editorial collections with real tools only", () => {
    const ids = new Set(registry.map((tool) => tool.id));
    expect(editorialCollections.length).toBeGreaterThanOrEqual(8);
    expect(featuredCollections.length).toBeGreaterThan(0);
    for (const collection of editorialCollections) {
      expect(collection.toolIds.length).toBeGreaterThan(0);
      expect(collection.toolIds.every((id) => ids.has(id))).toBe(true);
      expect(getToolsForCollection(collection.slug)).toHaveLength(
        collection.toolIds.length,
      );
    }
    expect(getCollection("missing-collection")).toBeUndefined();
    expect(getToolsForCollection("missing-collection")).toEqual([]);
  });

  it("resolves related tools without returning the source tool", () => {
    const json = registry.find((tool) => tool.id === "json_formatter")!;
    const related = getRelatedTools(json, 4);
    expect(related).toHaveLength(4);
    expect(related.every((tool) => tool.id !== json.id)).toBe(true);
    expect(related.some((tool) => tool.category === "developer")).toBe(true);
  });
});

describe("Phase 1 discovery", () => {
  it("supports aliases, multi-word queries and typo tolerance", () => {
    expect(searchTools("percent change")[0]?.id).toBe("percentage_calculator");
    expect(searchTools("qr code maker")[0]?.id).toBe("qr_generator");
    expect(searchTools("base64 encode")[0]?.id).toBe("base64_converter");
    expect(searchTools("percentagee").map((tool) => tool.id)).toContain(
      "percentage_calculator",
    );
  });

  it("searches published categories and can include unpublished ones", () => {
    expect(searchCategories("percentage")[0]?.id).toBe("calculators");
    expect(
      searchCategories("documents").some((item) => item.id === "pdf"),
    ).toBe(true);
    expect(searchCategories("audio").some((item) => item.id === "audio")).toBe(
      true,
    );
    expect(
      searchCategories("audio", true).some((item) => item.id === "audio"),
    ).toBe(true);
    expect(searchCategories("")).toHaveLength(12);
  });
});

describe("Phase 1 design tokens", () => {
  it("mirrors the live neutral/lime theme", () => {
    expect(lightTheme.background).toBe("#f7f7f7");
    expect(lightTheme.surface).toBe("#ffffff");
    expect(lightTheme.accent).toBe("#d3fa72");
    expect(darkTheme.background).toBe("#181818");
    expect(darkTheme.text).toBe("#f4f4f0");
    expect(tokens.color.accent).toBe("#d3fa72");
    expect(tokens.font.heading).toBe("Geist");
    expect(tokens.touchTarget).toBeGreaterThanOrEqual(44);
  });
});
