import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  DESIGN_CATEGORIES,
  DESIGN_LICENSES,
  LISTED,
  PACKED,
  SHARDS,
  creditLine,
  isDesignLicense,
  patternSvg,
  fontUrl,
  isLink,
  previewUrl,
  readableUrl,
  type ImageResource,
  searchListed,
  searchNames,
  shardOf,
  vectorSvg,
  type DesignSummary,
  type ListedBrief,
  type ListedResource,
  type PatternResource,
  type VectorIndex,
  type VectorPack,
  type VectorSet,
} from "../packages/tool-registry/design/index.ts";
import {
  designSearch,
  findDesign,
  getDesign,
} from "../packages/tool-registry/design/server.ts";
import { svgProblem } from "../packages/tool-registry/design/svg.ts";

const root = join(import.meta.dirname, "../apps/web/public/design");
const read = async <T>(path: string) =>
  JSON.parse(readFileSync(join(root, path), "utf8")) as T;
const now = <T>(path: string) =>
  JSON.parse(readFileSync(join(root, path), "utf8")) as T;
const summary = now<DesignSummary>("summary.json");
const sets = now<VectorSet[]>("sets.json");

const HOSTS =
  /^https:\/\/(upload\.wikimedia\.org|openaccess-cdn\.clevelandart\.org|images-assets\.nasa\.gov|cdn\.jsdelivr\.net|cdn\.eso\.org|cdn\.esahubble\.org|cdn\.esawebb\.org)\//;

describe("SVG checks", () => {
  it.each([
    ["script", "<script>alert(1)</script>"],
    ["event handler", '<path d="M0 0" onload="x()"/>'],
    ["foreignObject", "<foreignObject><p>x</p></foreignObject>"],
    ["remote image", '<image href="https://example.com/a.png"/>'],
    ["remote use", '<use href="https://example.com/a.svg#b"/>'],
    ["javascript link", '<a href="javascript:x()"><path d="M0 0"/></a>'],
    ["css import", "<style>@import url(https://example.com/a.css)</style>"],
    ["remote paint", '<path fill="url(https://example.com/a#b)" d="M0 0"/>'],
    ["entity", '<!DOCTYPE svg [<!ENTITY a "b">]><path d="M0 0"/>'],
    ["too large", `<path d="${"M0 0".repeat(50_000)}"/>`],
  ])("rejects %s", (_, body) => {
    expect(svgProblem(body)).toBeTruthy();
  });
  it("accepts plain drawings", () => {
    expect(
      svgProblem(
        '<g fill="none" stroke="currentColor"><path d="M1 1h2v2z"/><circle cx="4" cy="4" r="2"/></g>',
      ),
    ).toBeFalsy();
  });
});

describe("drawing and pattern output", () => {
  const v = {
    b: '<path stroke="currentColor" stroke-width="2" d="M0 0h9"/>',
    w: 24,
    h: 12,
  };
  it("applies size, colour and line width", () => {
    const svg = vectorSvg(v, { size: 48, color: "#ff0000", stroke: 1 });
    expect(svg).toContain('width="48" height="24"');
    expect(svg).toContain('stroke="#ff0000" stroke-width="1"');
  });
  it("replaces every pattern colour", () => {
    const p = { body: '<path fill="$1"/>', width: 10, height: 10 };
    const svg = patternSvg({ ...p, colors: ["#111111", "#222222"] }, [
      "#aaaaaa",
      "#bbbbbb",
    ]);
    expect(svg).toContain('fill="#aaaaaa"');
    expect(svg).toContain('fill="#bbbbbb"');
  });
});

describe("published library", () => {
  it("has files in all seven categories and matching counts", () => {
    for (const c of DESIGN_CATEGORIES)
      expect(summary.counts[c.slug], c.slug).toBeGreaterThan(0);
    for (const c of LISTED)
      expect(now<unknown[]>(`${c}.json`)).toHaveLength(summary.counts[c]);
    for (const c of PACKED) {
      const own = sets.filter((s) => s.category === c);
      expect(own.reduce((n, s) => n + s.count, 0)).toBe(summary.counts[c]);
    }
  });

  it.each(LISTED)("%s: every record is licensed and has its files", (c) => {
    const ids = new Set<string>();
    const problems: string[] = [];
    for (let i = 0; i < SHARDS; i++)
      for (const [id, r] of Object.entries(
        now<Record<string, ListedResource>>(`items/${c}/${i}.json`),
      )) {
        if (ids.has(id) || r.id !== id || shardOf(id) !== i)
          problems.push(`${id}: id`);
        ids.add(id);
        if (!isDesignLicense(r.license)) problems.push(`${id}: licence`);
        if (!r.author || !r.sourceUrl.startsWith("https://"))
          problems.push(`${id}: origin`);
        if ("body" in r) {
          if (svgProblem((r as PatternResource).body))
            problems.push(`${id}: svg`);
        } else {
          const { link } = r as { link?: string };
          const file =
            "file" in r ? fontUrl(r) : previewUrl(c, r as ImageResource);
          if (link) {
            if (!HOSTS.test(file)) problems.push(`${id}: host ${file}`);
          } else if (!existsSync(join(root, "..", file)))
            problems.push(`${id}: ${file} missing`);
        }
      }
    expect(problems.slice(0, 5)).toEqual([]);
    expect(ids.size).toBe(summary.counts[c]);
  });

  it("packs hold exactly the indexed, safe drawings", () => {
    const problems: string[] = [];
    for (const c of PACKED) {
      const index = now<VectorIndex>(`${c}-index.json`);
      for (const set of sets.filter((s) => s.category === c)) {
        const names = index[set.id]!.split("\n");
        if (names.length !== set.count) problems.push(`${set.id}: count`);
        if (!isDesignLicense(set.license)) problems.push(`${set.id}: licence`);
        for (let p = 0; p * set.pack < names.length; p++) {
          const pack = now<VectorPack>(`packs/${set.id}/${p}.json`);
          for (const name of names.slice(p * set.pack, (p + 1) * set.pack)) {
            const v = pack[name];
            if (!v) problems.push(`${set.id}/${name}: missing`);
            else if (svgProblem(v.b)) problems.push(`${set.id}/${name}: svg`);
            else if (v.l && !isDesignLicense(v.l))
              problems.push(`${set.id}/${name}: licence`);
          }
        }
      }
    }
    expect(problems.slice(0, 5)).toEqual([]);
  }, 150_000);

  it("links only to known publishers", () => {
    const item = { id: "x", width: 3000 };
    expect(previewUrl("wallpapers", item)).toBe("/design/wallpapers/x.webp");
    expect(
      previewUrl("wallpapers", { ...item, link: "w:4/42/A_b.jpg" }, 1280),
    ).toBe(
      "https://upload.wikimedia.org/wikipedia/commons/thumb/4/42/A_b.jpg/1280px-A_b.jpg",
    );
    // A canvas needs readable pixels, so museum pictures go through the site.
    expect(readableUrl("patterns", { ...item, link: "c:1922.1" })).toBe(
      "/design/picture/patterns/x",
    );
    for (const bad of [
      "https://evil.example/a",
      "w:../x",
      "n:a/b",
      "g:a/b@main/c.svg",
    ]) {
      expect(isLink(bad), bad).toBe(false);
      expect(() => previewUrl("wallpapers", { ...item, link: bad })).toThrow();
    }
  });

  it("stays inside the static asset limits", () => {
    let files = 0;
    const walk = (dir: string) => {
      for (const e of readdirSync(dir, { withFileTypes: true }))
        if (e.isDirectory()) walk(join(dir, e.name));
        else {
          // The design library is left out of the upload (.assetsignore).
          if (!dir.startsWith(root)) files++;
          expect(statSync(join(dir, e.name)).size).toBeLessThan(25 * 2 ** 20);
        }
    };
    walk(join(root, ".."));
    expect(files).toBeLessThan(19_000);
  }, 60_000);

  it("ships a licence notice for every licence that needs credit", () => {
    const notice = readFileSync(join(root, "licenses/NOTICE.txt"), "utf8");
    for (const s of sets)
      if (DESIGN_LICENSES[s.license].credit)
        expect(notice, s.name).toContain(s.name);
  });
});

describe("search and API records", () => {
  it("ranks whole words first and needs every term", () => {
    const hits = searchNames(
      { a: "arrow-left\nsparrow\nleft-arrow-big" },
      "arrow left",
    );
    expect(hits.map((h) => h.name)).toEqual(
      expect.arrayContaining(["arrow-left", "left-arrow-big"]),
    );
    expect(hits).toHaveLength(2);
    const fonts = now<ListedBrief[]>("fonts.json");
    expect(searchListed(fonts, "inter")[0]!.name).toBe("Inter");
    expect(searchListed(fonts, "zzzz-none")).toEqual([]);
  });
  it("finds and reads vectors, fonts and pictures with credit", async () => {
    const icons = await findDesign(
      designSearch.parse({ category: "icons", q: "rocket", set: "lucide" }),
      read,
    );
    expect(icons.results[0]!.id).toBe("lucide/rocket");
    expect(await getDesign("icons", "lucide/rocket", read)).toMatchObject({
      license: "ISC",
      svg: expect.stringContaining("<svg"),
    });
    const font = await getDesign("fonts", "inter", read);
    expect(font).toMatchObject({ license: "OFL-1.1" });
    expect(font!.credit).toContain("Inter");
  });
  it("rejects unknown, hostile and prototype ids", async () => {
    for (const id of ["../sets", "constructor", "__proto__", "a/../b", "none"])
      expect(await getDesign("fonts", id, read)).toBeNull();
    expect(await getDesign("icons", "lucide/none", read)).toBeNull();
    expect(designSearch.safeParse({ category: "gifs" }).success).toBe(false);
  });
  it("writes author and licence into the credit line", () => {
    const line = creditLine({
      name: "Sample",
      author: "A. Person",
      license: "CC-BY-4.0",
      sourceUrl: "https://example.com/a",
    });
    expect(line).toContain("A. Person");
    expect(line).toContain("CC BY 4.0");
    expect(line).toContain("https://example.com/a");
  });
});
