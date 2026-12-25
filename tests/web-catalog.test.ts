import { describe, expect, it } from "vitest";
import {
  catalogCategories,
  catalogCategoryGroups,
  catalogCollections,
  catalogProductCategories,
  catalogTools,
  getCatalogCategory,
  getCatalogCollection,
  getCatalogTool,
  searchCatalogCategories,
  searchCatalogTools,
} from "../packages/tool-registry/catalog.ts";
import {
  categories,
  categoryGroups,
  editorialCollections,
  featuredCollections,
  productCategories,
  registry,
  searchCategories,
  searchTools,
} from "../packages/tool-registry/index.ts";
import { CATEGORY_COLORS } from "../apps/web/lib/format.ts";

describe("generated lightweight web catalog", () => {
  it("matches the canonical registry tool summaries", () => {
    expect(catalogTools).toHaveLength(registry.length);
    expect(catalogTools.map((tool) => tool.id)).toEqual(
      registry.map((tool) => tool.id),
    );
    for (const tool of registry) {
      const entry = getCatalogTool(tool.id);
      expect(entry).toBeDefined();
      expect(entry).toMatchObject({
        id: tool.id,
        name: tool.name,
        slug: tool.slug,
        category: tool.category,
        description: tool.description,
        agentDescription: tool.agentDescription,
        credits: tool.credits,
        maxInputBytes: tool.maxInputBytes,
        maxOutputBytes: tool.maxOutputBytes,
        sideEffects: tool.sideEffects,
        timeoutMs: tool.timeoutMs,
        version: tool.version,
        status: tool.status,
        icon: tool.icon,
      });
      expect(entry?.aliases).toEqual(tool.aliases);
      expect(entry?.topics).toEqual(tool.topics);
      expect(entry?.platforms).toEqual(tool.platforms);
      expect(entry?.environments).toEqual(tool.environments);
    }
  });

  it("matches categories, groups and collections", () => {
    expect(catalogCategories).toEqual(categories);
    expect(catalogCategoryGroups).toEqual(categoryGroups);
    expect(catalogProductCategories).toEqual(productCategories);
    expect(catalogCollections).toEqual(editorialCollections);
    expect(
      catalogCollections.filter((collection) => collection.featured),
    ).toEqual(featuredCollections);
    expect(getCatalogCategory("image")?.name).toBe("Image");
    expect(getCatalogCollection("image-essentials")?.name).toBe(
      "Image essentials",
    );
    for (const category of categories) {
      expect(CATEGORY_COLORS[category.id]).toBe(category.color);
    }
  });

  it("matches registry search results for representative queries", () => {
    const queries = [
      "",
      "image",
      "resize",
      "HEIC",
      "ocr",
      "background remover",
      "percentage",
      "json formatter",
      "pdf merge",
      "zzzznotatool",
      "workflow",
    ];
    for (const query of queries) {
      expect(searchCatalogTools(query).map((tool) => tool.id)).toEqual(
        searchTools(query).map((tool) => tool.id),
      );
      expect(searchCatalogTools(query, "web").map((tool) => tool.id)).toEqual(
        searchTools(query, "web").map((tool) => tool.id),
      );
      expect(
        searchCatalogCategories(query).map((category) => category.id),
      ).toEqual(searchCategories(query).map((category) => category.id));
    }
  });
});
