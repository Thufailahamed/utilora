import { describe, expect, it } from "vitest";
import {
  categorySeo,
  getCategory,
  getSubcategoryRoute,
  getSubcategoryRoutes,
  getToolsForTopic,
  registry,
  subcategorySeo,
  validateRegistry,
} from "../packages/tool-registry/index.ts";
import {
  adsTxtRecord,
  parseAdConsent,
  parseAdsConfig,
  resolveAdSlot,
} from "../apps/web/lib/ads.ts";
import {
  buildPublicationAudit,
  buildSeoAudit,
} from "../apps/admin/lib/registry-audit.ts";

describe("Website-first subcategory routes", () => {
  it("derives only populated subcategories of published categories", () => {
    expect(() => validateRegistry()).not.toThrow();
    const routes = getSubcategoryRoutes();
    expect(routes).toHaveLength(112);
    const keys = new Set<string>();
    for (const route of routes) {
      expect(route.category.published).toBe(true);
      expect(route.subcategory.id).toBeTruthy();
      expect(route.tools.length).toBeGreaterThan(0);
      for (const tool of route.tools) {
        expect(tool.category).toBe(route.category.id);
        expect(tool.topics).toContain(route.subcategory.id);
      }
      const key = `${route.category.slug}/${route.subcategory.id}`;
      expect(keys.has(key)).toBe(false);
      keys.add(key);
    }
  });

  it("covers every published tool topic and resolves routes canonically", () => {
    const routeKeys = new Set(
      getSubcategoryRoutes().map(
        ({ category, subcategory }) => `${category.id}/${subcategory.id}`,
      ),
    );
    for (const tool of registry) {
      for (const topic of tool.topics) {
        expect(routeKeys.has(`${tool.category}/${topic}`)).toBe(true);
      }
    }
    const everyday = getSubcategoryRoute("calculators", "everyday");
    expect(everyday?.tools.map((tool) => tool.id)).toContain(
      "percentage_calculator",
    );
    expect(
      getToolsForTopic("developer", "encode").map((tool) => tool.id),
    ).toEqual(["base64_converter", "url_converter"]);
    expect(getSubcategoryRoute("converters", "length")?.tools[0]?.id).toBe(
      "unit_converter",
    );
    expect(
      getSubcategoryRoute("pdf", "convert")?.tools.map((tool) => tool.id),
    ).toContain("pdf_jpg_to_pdf");
    expect(
      getSubcategoryRoute("pdf", "inspect")?.tools.map((tool) => tool.id),
    ).toEqual([
      "pdf_page_previewer",
      "pdf_inspector",
      "pdf_repair",
      "pdf_compare",
    ]);
    expect(getSubcategoryRoute("image", "resize")?.tools[0]?.id).toBe(
      "image_resizer",
    );
    expect(getSubcategoryRoute("archive", "inspect")).toBeUndefined();
    expect(getSubcategoryRoute("calculators", "not-a-topic")).toBeUndefined();
    expect(getSubcategoryRoute("missing", "everyday")).toBeUndefined();
  });

  it("produces unique, bounded SEO metadata for every subcategory and category", () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const route of getSubcategoryRoutes()) {
      const seo = subcategorySeo(route);
      expect(seo.title).toContain(route.category.name);
      expect(seo.description.length).toBeGreaterThan(60);
      expect(seo.description.length).toBeLessThanOrEqual(158);
      expect(titles.has(seo.title)).toBe(false);
      expect(descriptions.has(seo.description)).toBe(false);
      titles.add(seo.title);
      descriptions.add(seo.description);
    }
    for (const category of [getCategory("calculators"), getCategory("pdf")]) {
      expect(category).toBeTruthy();
      const seo = categorySeo(category!);
      expect(seo.title.length).toBeGreaterThan(5);
      expect(seo.description.length).toBeGreaterThan(30);
    }
  });
});

describe("Consent-aware AdSense configuration", () => {
  const validClient = "ca-pub-1234567890123456";

  it("stays disabled by default and rejects incomplete configuration", () => {
    const unset = parseAdsConfig({});
    expect(unset.enabled).toBe(false);
    expect(resolveAdSlot(unset, "web-display", "allowed")).toBeNull();

    const flagOnly = parseAdsConfig({ enabled: "true" });
    expect(flagOnly.enabled).toBe(false);

    const invalidPublisher = parseAdsConfig({
      enabled: "true",
      client: "ca-pub-short",
      slots: { "web-display": "1234567890" },
    });
    expect(invalidPublisher.enabled).toBe(false);
    expect(invalidPublisher.client).toBeNull();

    const disabled = parseAdsConfig({
      enabled: "false",
      client: validClient,
      slots: { "web-display": "1234567890" },
    });
    expect(disabled.enabled).toBe(false);
  });

  it("resolves a slot only with valid publisher, ad unit and explicit consent", () => {
    const config = parseAdsConfig({
      enabled: "true",
      client: "pub-1234567890123456",
      slots: {
        "web-display": "1234567890",
        "web-sidebar": "1234567891",
        "below-results": "1234567892",
        category: "1234567893",
        anchor: "not-numeric",
      },
    });
    expect(config.enabled).toBe(true);
    expect(config.client).toBe(validClient);
    expect(config.slots.anchor).toBeNull();
    expect(resolveAdSlot(config, "web-display", "unset")).toBeNull();
    expect(resolveAdSlot(config, "web-display", "denied")).toBeNull();
    expect(resolveAdSlot(config, "web-display", "allowed")).toEqual({
      client: validClient,
      slot: "1234567890",
    });
    expect(resolveAdSlot(config, "web-sidebar", "allowed")?.slot).toBe(
      "1234567891",
    );
    expect(resolveAdSlot(config, "below-results", "allowed")?.slot).toBe(
      "1234567892",
    );
    expect(resolveAdSlot(config, "category", "allowed")?.slot).toBe(
      "1234567893",
    );
    expect(resolveAdSlot(config, "anchor", "allowed")).toBeNull();
  });

  it("parses consent safely and writes ads.txt only for a valid publisher", () => {
    expect(parseAdConsent("allowed")).toBe("allowed");
    expect(parseAdConsent("denied")).toBe("denied");
    expect(parseAdConsent("anything-else")).toBe("unset");
    expect(parseAdConsent(null)).toBe("unset");
    expect(adsTxtRecord(validClient)).toBe(
      "google.com, pub-1234567890123456, DIRECT, f08c47fec0942fa0\n",
    );
    expect(adsTxtRecord("invalid")).toBeNull();
    expect(adsTxtRecord(undefined)).toBeNull();
  });
});

describe("Admin registry audits", () => {
  it("marks every published tool ready against publication invariants", () => {
    const audit = buildPublicationAudit();
    expect(audit.toolCount).toBe(931);
    expect(audit.readyCount).toBe(931);
    expect(audit.allReady).toBe(true);
    expect(audit.liveCategories).toBe(12);
    expect(audit.plannedCategories).toBe(8);
    expect(audit.toolsInUnpublishedCategories).toEqual([]);
    expect(audit.checkLabels).toHaveLength(8);
    for (const row of audit.rows) {
      expect(row.failedChecks).toEqual([]);
    }
  });

  it("audits real registry-driven SEO metadata without errors", () => {
    const audit = buildSeoAudit();
    expect(audit.totals).toEqual({
      tool: 931,
      category: 12,
      subcategory: 112,
      collection: 8,
    });
    expect(audit.entries).toHaveLength(1063);
    expect(audit.errorCount).toBe(0);
    expect(audit.errors).toEqual([]);
    const titles = new Set(audit.entries.map((entry) => entry.title));
    const descriptions = new Set(
      audit.entries.map((entry) => entry.description),
    );
    expect(titles.size).toBe(audit.entries.length);
    expect(descriptions.size).toBe(audit.entries.length);
    expect(
      audit.entries.every(
        (entry) => entry.title.length > 0 && entry.description.length > 0,
      ),
    ).toBe(true);
  });
});
