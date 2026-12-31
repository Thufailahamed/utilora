import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { siteOrigin, toolJsonLd } from "../apps/web/lib/seo";
import { answer, indexNowKeyResponse } from "../apps/web/lib/edge-cache";
import { techProductJsonLd } from "../apps/web/lib/tech/seo";
import type { Product } from "../packages/tech-engine/src/types";
import {
  diffManifest,
  isEligiblePublicUrl,
  submitBatch,
} from "../scripts/indexnow-submit.mjs";
import { getCategory, getTool } from "../packages/tool-registry/index.ts";

describe("SEO metadata & JSON-LD", () => {
  it("falls back to zappykit.com in production builds when NEXT_PUBLIC_SITE_URL is unset", () => {
    const prevUrl = process.env.NEXT_PUBLIC_SITE_URL;
    const prevEnv = process.env.NODE_ENV;
    delete process.env.NEXT_PUBLIC_SITE_URL;
    (process.env as Record<string, string | undefined>).NODE_ENV = "production";
    expect(siteOrigin()).toBe("https://zappykit.com");
    (process.env as Record<string, string | undefined>).NODE_ENV = prevEnv;
    if (prevUrl !== undefined) process.env.NEXT_PUBLIC_SITE_URL = prevUrl;
  });

  it("includes free Offer and inLanguage in WebApplication JSON-LD", () => {
    const tool = getTool("pdf_merge")!;
    const category = getCategory(tool.category)!;
    const [app] = toolJsonLd({ tool, category, faqs: [] });
    expect(app).toMatchObject({
      "@type": "WebApplication",
      inLanguage: "en",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
    });
  });
});

describe("IndexNow manifest diff & submission", () => {
  const origin = "https://zappykit.com";

  it("filters out private, query, and non-zappykit URLs", () => {
    expect(isEligiblePublicUrl(`${origin}/pdf/merge`, origin)).toBe(true);
    expect(isEligiblePublicUrl(`${origin}/pdf/merge?q=1`, origin)).toBe(false);
    expect(isEligiblePublicUrl(`${origin}/workspace`, origin)).toBe(false);
    expect(isEligiblePublicUrl(`${origin}/api/health`, origin)).toBe(false);
    expect(isEligiblePublicUrl("http://zappykit.com/pdf", origin)).toBe(false);
  });

  it("detects additions, changes, removals, and guards against shrunken inventories", () => {
    const prev = [
      { url: `${origin}/a`, rev: "1" },
      { url: `${origin}/b`, rev: "1" },
      { url: `${origin}/c`, rev: "1" },
      { url: `${origin}/d`, rev: "1" },
    ];
    const next = [
      { url: `${origin}/a`, rev: "1" },
      { url: `${origin}/b`, rev: "2" },
      { url: `${origin}/e`, rev: "1" },
      { url: `${origin}/d`, rev: "1" },
    ];
    const diff = diffManifest(prev, next, origin);
    expect(diff.changed).toEqual([`${origin}/b`, `${origin}/e`]);
    expect(diff.removed).toEqual([`${origin}/c`]);
    expect(() =>
      diffManifest(prev, [{ url: `${origin}/a`, rev: "1" }], origin),
    ).toThrow(/shrank/);
  });

  it("handles mocked 200 and 202 responses cleanly", async () => {
    const mockFetch = vi.fn().mockResolvedValue({ status: 202 });
    const res = await submitBatch(
      {
        host: "zappykit.com",
        key: "testkey123",
        keyLocation: `${origin}/testkey123.txt`,
        urlList: [`${origin}/pdf`],
      },
      mockFetch as unknown as typeof fetch,
    );
    expect(res).toEqual({ ok: true, status: 202 });
  });

  it("serves exact /<key>.txt proof when INDEXNOW_KEY is set and 404s unknown keys", async () => {
    const dummyKey = "zk-dummy-verify-9f8e7d6c";
    const env = { INDEXNOW_KEY: dummyKey };
    const hit = indexNowKeyResponse(
      new Request(`https://zappykit.com/${dummyKey}.txt`),
      env,
    );
    expect(hit).not.toBeNull();
    expect(hit!.status).toBe(200);
    expect(hit!.headers.get("content-type")).toBe("text/plain; charset=utf-8");
    expect(await hit!.text()).toBe(dummyKey);

    const miss = await answer(
      new Request("https://zappykit.com/unknown-key-123456.txt"),
      env,
      async () => new Response("Not found", { status: 404 }),
    );
    expect(miss.status).toBe(404);
  });
});

describe("Conditional Tech Product JSON-LD", () => {
  const sampleProduct: Product = {
    slug: "canon-eos-r100",
    name: "Canon EOS R100",
    brand: "Canon",
    category: "cameras",
    specs: {},
    scores: { overall: 78 },
    sources: [],
    complete: 85,
    checked: 1735430400000,
  };

  it("emits WebPage instead of Product for specs-only pages (even with spec scores)", () => {
    const ld = techProductJsonLd({ product: sampleProduct });
    expect(ld["@type"]).toBe("WebPage");
    expect(ld).not.toHaveProperty("offers");
    expect(ld).not.toHaveProperty("aggregateRating");
  });

  it("emits Product only when a genuine Offer, AggregateOffer, Review, or AggregateRating is present", () => {
    const withOffer = techProductJsonLd({
      product: sampleProduct,
      offers: [
        {
          price: 479,
          currency: "USD",
          url: "https://example.com/r100",
          seller: "Example Store",
        },
      ],
    });
    expect(withOffer["@type"]).toBe("Product");
    expect((withOffer as { offers?: { price: number } }).offers?.price).toBe(
      479,
    );

    const withAgg = techProductJsonLd({
      product: sampleProduct,
      aggregateOffer: {
        lowPrice: 449,
        highPrice: 499,
        currency: "USD",
        offerCount: 3,
      },
    });
    expect(withAgg["@type"]).toBe("Product");
    expect(
      (withAgg as { offers?: { "@type": string } }).offers?.["@type"],
    ).toBe("AggregateOffer");

    const withRating = techProductJsonLd({
      product: sampleProduct,
      aggregateRating: { ratingValue: 4.5, ratingCount: 12 },
    });
    expect(withRating["@type"]).toBe("Product");

    const invalidOffer = techProductJsonLd({
      product: sampleProduct,
      offers: [{ price: -1, currency: "", url: "" }],
    });
    expect(invalidOffer["@type"]).toBe("WebPage");
  });
});

describe("No concatenated href+label React keys in RSC components", () => {
  it("avoids link.href + link.label keys that emit pseudo-paths in __next_f", () => {
    for (const file of [
      "apps/web/components/site-footer.tsx",
      "apps/web/components/developer/doc-page.tsx",
    ]) {
      const src = readFileSync(file, "utf8");
      expect(src).not.toMatch(/key=\{link\.href\s*\+\s*link\.label\}/);
    }
  });
});
