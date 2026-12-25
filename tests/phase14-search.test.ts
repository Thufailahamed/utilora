import { describe, expect, it } from "vitest";
import {
  productCategories,
  registry,
  searchCategories,
  searchTools,
} from "../packages/tool-registry/index.ts";
import {
  searchCatalogCategories,
  searchCatalogTools,
} from "../packages/tool-registry/catalog.ts";

const ids = (query: string) => searchTools(query).map((tool) => tool.id);

describe("Phase 14 universal search intents", () => {
  it.each([
    ["Compress PDF to 200KB", "pdf_compress_to_size"],
    ["Convert HEIC to JPG", "heic_to_jpg"],
    ["Calculate monthly loan payment", "universal_loan"],
    ["Remove image background", "image_remove_background"],
    ["Convert 100 dollars to euros", "currency_converter"],
    ["Generate Wi-Fi QR code", "generator_codes"],
    ["Compress image to 100KB", "image_compress_to_size"],
    ["Mortgage payment calculator", "mortgage_calculator"],
    ["Trim audio", "audio_trimmer"],
    ["Password generator", "generator_random"],
  ])("routes natural-language query %s to %s", (query, expected) => {
    expect(ids(query)[0]).toBe(expected);
  });

  it.each([
    ["inches to centimeters", "unit_converter"],
    ["kg to lbs", "unit_converter"],
    ["celsius to fahrenheit", "unit_converter"],
    ["binary to decimal", "digital_converter"],
    ["jpg to png", "jpg_to_png"],
    ["png to jpg", "png_to_jpg"],
    ["merge pdf", "pdf_merge"],
    ["split pdf", "pdf_split"],
  ])("supports conversion pair query %s", (query, expected) => {
    expect(ids(query)).toContain(expected);
  });

  it("tolerates typos, abbreviations and natural-language filler", () => {
    expect(ids("percentagee")[0]).toBe("percentage_calculator");
    expect(ids("json formater")[0]).toBe("json_formatter");
    expect(ids("pfd merge")[0]).toBe("pdf_merge");
    expect(ids("qr maker")[0]).toBe("qr_generator");
    expect(ids("bg remover")).toContain("image_remove_background");
    expect(ids("how do i merge two pdfs online for free")[0]).toBe("pdf_merge");
  });

  it("searches categories with typo tolerance and hides unpublished categories publicly", () => {
    expect(searchCategories("calclators")[0]?.id).toBe("calculators");
    expect(searchCategories("picture")[0]?.id).toBe("image");
    expect(
      searchCategories("studio")
        .map((category) => category.id)
        .includes("studio"),
    ).toBe(false);
    expect(
      searchCategories("studio", true)
        .map((category) => category.id)
        .includes("studio"),
    ).toBe(true);
  });

  it("keeps browser catalog results identical to canonical registry search", () => {
    const queries = [
      "Compress PDF to 200KB",
      "Convert HEIC to JPG",
      "Calculate monthly loan payment",
      "Remove image background",
      "Convert 100 dollars to euros",
      "Generate Wi-Fi QR code",
      "percentagee",
      "json formater",
      "inches to centimeters",
      "kg to lbs",
      "pfd merge",
    ];
    for (const query of queries) {
      expect(searchCatalogTools(query).map((tool) => tool.id)).toEqual(
        ids(query),
      );
      expect(searchCatalogTools(query, "web").map((tool) => tool.id)).toEqual(
        searchTools(query, "web").map((tool) => tool.id),
      );
      expect(searchCatalogCategories(query).map((item) => item.id)).toEqual(
        searchCategories(query).map((item) => item.id),
      );
    }
  });

  it("only returns published tools in published categories", () => {
    const published = new Set(
      productCategories
        .filter((category) => category.published)
        .map((c) => c.id),
    );
    const registryIds = new Set(registry.map((tool) => tool.id));
    for (const query of [
      "pdf",
      "convert",
      "studio",
      "games",
      "percent",
      "qr",
    ]) {
      for (const tool of searchTools(query)) {
        expect(registryIds.has(tool.id)).toBe(true);
        expect(tool.status).toBe("published");
        expect(published.has(tool.category)).toBe(true);
      }
    }
  });

  it("returns bounded ranked results quickly for repeated queries", () => {
    const start = performance.now();
    for (let i = 0; i < 25; i += 1) {
      searchTools(i % 2 ? "compress pdf to 200kb" : "convert heic to jpg");
    }
    expect(performance.now() - start).toBeLessThan(1000);
    expect(searchTools("zzzzzznotatool")).toEqual([]);
  });
});
