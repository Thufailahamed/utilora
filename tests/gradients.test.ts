import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  cssSvg,
  cssText,
  gridDistance,
  inCollection,
  isHex,
  isSafeCss,
  isSafeGradientValue,
  searchGradients,
  similar,
  STUDIO_FAMILIES,
  type Gradient,
} from "../packages/tool-registry/gradients/index.ts";
import { STUDIO_DESIGNS } from "../packages/tool-registry/gradients/studio.ts";
import {
  findGradients,
  getGradient,
} from "../packages/tool-registry/gradients/server.ts";
import catalog from "../packages/tool-registry/gradients/catalog.json";
import report from "../packages/tool-registry/gradients/report.json";

const all = catalog as unknown as Gradient[];
const publicFile = (path: string) =>
  readFileSync(new URL(`../apps/web/public${path}`, import.meta.url));

describe("gradient catalog", () => {
  it("has unique ids and complete attribution", () => {
    expect(new Set(all.map((g) => g.id)).size).toBe(all.length);
    expect(all.length).toBe(report.totals.published);
    for (const g of all) {
      expect([
        "MIT",
        "BSD-3-Clause",
        "CC BY 3.0",
        "CC BY 4.0",
        "CC0 1.0",
        "Public domain",
      ]).toContain(g.license);
      expect(g.creator).toBeTruthy();
      if (g.source === "utilora")
        expect(g.sourceUrl).toBe("/gradients/sources");
      else
        expect(g.sourceUrl).toMatch(
          /^https:\/\/(github|gitlab)\.com\/[^/]+\/[^/]+\/(-\/)?blob\/[0-9a-f]{40}\//,
        );
      expect(
        publicFile(`/gradients/licenses/${g.source}.txt`).length,
      ).toBeGreaterThan(300);
      expect(Boolean(g.css) !== Boolean(g.file)).toBe(true);
    }
  });
  it("contains only safe definitions", () => {
    for (const g of all) if (g.css) expect(isSafeCss(g.css), g.id).toBe(true);
  });
  it("matches hosted files to recorded hashes and pins linked ones", () => {
    for (const g of all.filter((x) => x.file)) {
      expect(g.file!.sha256).toMatch(/^[0-9a-f]{64}$/);
      if (g.source !== "utilora") {
        expect(g.file!.path).toMatch(
          /^https:\/\/cdn\.jsdelivr\.net\/gh\/[^@]+@[0-9a-f]{40}\//,
        );
        continue;
      }
      const bytes = publicFile(g.file!.path);
      expect(createHash("sha256").update(bytes).digest("hex")).toBe(
        g.file!.sha256,
      );
    }
  });
  it("keeps the public index in step", () => {
    expect(publicFile("/gradients/index.json").toString()).toBe(
      JSON.stringify(all),
    );
  });
});

describe("studio originals", () => {
  it("publishes every design with its family collection", () => {
    const originals = all.filter((g) => g.source === "utilora");
    expect(originals.map((g) => g.id).sort()).toEqual(
      STUDIO_DESIGNS.map((d) => d.id).sort(),
    );
    for (const f of STUDIO_FAMILIES)
      expect(
        originals.filter((g) => inCollection(g, f.slug)),
        f.slug,
      ).toHaveLength(12);
  });
  it("gives every design five valid colours", () => {
    for (const d of STUDIO_DESIGNS) {
      expect(d.colors, d.id).toHaveLength(5);
      expect(d.colors.every(isHex), d.id).toBe(true);
    }
  });
});

describe("safe CSS", () => {
  it.each([
    "url(https://evil.test/x.png)",
    "linear-gradient(red, blue); background:url(x)",
    'linear-gradient(red, blue)"><script>',
    "var(--x)",
    "expression(alert(1))",
    "linear-gradient(red, blue",
    "image-set('a' 1x)",
    "linear-gradient(red/*, blue)",
  ])("rejects %s", (value) => {
    expect(isSafeGradientValue(value)).toBe(false);
  });
  it("accepts gradient syntax", () => {
    expect(
      isSafeGradientValue(
        "radial-gradient(125% 125% at 50% 10%, #fff 40%, rgba(1,2,3,.5) 100%)",
      ),
    ).toBe(true);
  });
});

describe("search and output", () => {
  it("filters by text, colour, type and category", () => {
    const g = all[0]!;
    expect(searchGradients(all, { q: g.name })).toContain(g);
    expect(searchGradients(all, { colors: [g.colors[0]!] })).toContain(g);
    expect(
      searchGradients(all, { type: "conic" }).every((x) => x.type === "conic"),
    ).toBe(true);
    expect(searchGradients(all, { format: "webp" }).every((x) => x.file)).toBe(
      true,
    );
    expect(
      searchGradients(all, { minSize: 3840 }).some(
        (x) => x.file && x.source !== "utilora",
      ),
    ).toBe(false);
  });
  it("ranks similar designs by rendered distance", () => {
    const [near, far] = similar(all, all[0]!, all.length).filter(
      (_, i, list) => i === 0 || i === list.length - 1,
    );
    expect(gridDistance(near!.grid, all[0]!.grid)).toBeLessThan(
      gridDistance(far!.grid, all[0]!.grid),
    );
  });
  it("builds attributed CSS and SVG", () => {
    const g = all.find((x) => x.css)!;
    expect(cssText(g)).toContain(g.creator);
    expect(cssSvg(g.css!, 1920, 1080)).toContain('width="1920"');
  });
  it("serves bounded API and MCP results", () => {
    expect(findGradients({ limit: 5 }).items).toHaveLength(5);
    expect(() => findGradients({ limit: 500 })).toThrow();
    expect(getGradient("does-not-exist")).toBeUndefined();
    expect(getGradient(all[0]!.id)?.license).toBe("MIT");
  });
});
