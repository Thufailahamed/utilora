import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  EFFECT_SOURCES,
  EFFECT_SUBJECTS,
  EFFECT_TRIGGERS,
  effectDocument,
  effectFile,
  isCollectedPage,
  isReactEffect,
  readCollectedPage,
  searchEffects,
  standalonePage,
  withAutoplay,
  type EffectSourceFiles,
  transitionUrl,
  type EffectBrief,
  type EffectCode,
} from "../packages/tool-registry/effects/index";
import {
  canRunTransition,
  transitionCode,
  transitionHeader,
  transitionOptions,
  transitionPictures,
} from "../packages/tool-registry/effects/transition";

const root = join(import.meta.dirname, "..");
const read = <T>(p: string) =>
  JSON.parse(readFileSync(join(root, p), "utf8")) as T;
const effects = read<EffectBrief[]>(
  "packages/tool-registry/effects/catalog.json",
);
const files = read<{
  pictures: string[];
  credits: { license: string; sourceUrl: string; author: string }[];
}>("packages/tool-registry/effects/files.json");
const shaders = read<Record<string, string>>(
  "scripts/effects/transitions.json",
);
const codes = read<Record<string, EffectCode>>("scripts/effects/codes.json");
const pub = join(root, "apps/web/public/design/effects");
const originals = effects.filter((e) => e.source === "utilora");
const collected = effects.filter((e) => e.file);
const pages = effects.filter(isCollectedPage);
const sources = read<Record<string, { commit: string; repo: string }>>(
  "packages/tool-registry/effects/sources.json",
);
const pageOf = (id: string) =>
  readFileSync(join(root, "apps/web/public", effectFile(id)), "utf8");

describe("effects catalogue", () => {
  it("has complete, unique entries with a still picture", () => {
    expect(new Set(effects.map((e) => e.id)).size).toBe(effects.length);
    expect(new Set(effects.map((e) => e.name)).size).toBe(effects.length);
    const triggers = new Set<string>(EFFECT_TRIGGERS.map((t) => t.slug));
    const subjects = new Set<string>(EFFECT_SUBJECTS.map((t) => t.slug));
    const posters = new Set(readdirSync(join(pub, "posters")));
    for (const e of effects) {
      expect(e.id).toMatch(/^[a-z0-9-]+$/);
      expect(e.summary.length, e.id).toBeGreaterThan(8);
      expect(e.author, e.id).toBeTruthy();
      expect(e.license).toBe("MIT");
      expect(
        e.triggers.every((t) => triggers.has(t)),
        e.id,
      ).toBe(true);
      expect(subjects.has(e.subject), e.id).toBe(true);
      expect(posters.has(`${e.id}.webp`), e.id).toBe(true);
    }
    expect(posters.size).toBe(effects.length);
  });

  it("publishes originals as one page without outside files", () => {
    for (const e of originals) {
      const html = pageOf(e.id);
      expect(html, e.id).toContain('content="noindex"');
      expect(html, e.id).not.toMatch(/\{\{|https?:\/\/(?!www\.w3\.org)/);
      expect(html, e.id).not.toMatch(/\beval\(|new Function|import\(/);
      for (const [, src] of html.matchAll(/"(\/design\/effects\/[^"]+)"/g))
        expect(existsSync(join(root, "apps/web/public", src!)), src).toBe(true);
      expect(codes[e.id], e.id).toBeTruthy();
    }
  });

  it("keeps the author and MIT licence of every collected shader", () => {
    for (const e of collected) {
      const h = transitionHeader(shaders[e.file!]!);
      expect(h.license, e.id).toBe("MIT");
      expect(h.author, e.id).toBe(e.author);
      const page = effectDocument(
        e,
        transitionCode(shaders[e.file!]!, files.pictures.slice(0, 2)),
      );
      expect(page).toContain("LICENSE");
    }
    expect(transitionUrl("Swap")).toMatch(/@[0-9a-f]{40}\/transitions\/Swap/);
  });

  it("accounts for every effect", () => {
    expect(originals.length + collected.length + pages.length).toBe(
      effects.length,
    );
    expect(pages.length).toBeGreaterThan(1000);
    expect(Object.keys(sources).sort()).toEqual([...EFFECT_SOURCES].sort());
    // Nothing but these pages may be published from the folder.
    expect(readdirSync(join(pub, "pages")).length).toBe(
      originals.length + pages.length,
    );
  });

  it("credits every collected page and keeps its licence", () => {
    for (const e of pages) {
      const from = sources[e.source]!;
      expect(from.commit).toMatch(/^[0-9a-f]{40}$/);
      expect(e.url, e.id).toContain(`${from.repo}/blob/${from.commit}/`);
      const html = pageOf(e.id);
      expect(html, e.id).toContain("Permission is hereby granted");
      expect(html, e.id).toMatch(/Copyright \(c\)/i);
      expect(html, e.id).toContain(e.url);
      expect(existsSync(join(pub, `licenses/${e.source}.txt`))).toBe(true);
    }
  });

  it("loads nothing from other sites in collected pages", () => {
    const outside =
      /(?:<(?:script|link|img|iframe|source|video)[^>]+(?:src|href)=["']?|url\(["']?|@import\s+["'])(?:https?:)?\/\//i;
    for (const e of pages) {
      const html = pageOf(e.id);
      const notice = html.indexOf("-->");
      const [markup] = html.slice(notice).split("<script>");
      expect(outside.test(markup!), e.id).toBe(false);
      expect(html, e.id).toContain("prefers-reduced-motion");
      for (const [, src] of html.matchAll(
        /["'`(](\/design\/effects\/(?:img|vendor)\/[\w./-]+)/g,
      ))
        expect(existsSync(join(root, "apps/web/public", src!)), src).toBe(true);
      if (!isReactEffect(e) && e.source !== "aos")
        expect(html, e.id).not.toMatch(/<script|\son\w+=|javascript:/i);
    }
  });

  it("ships the source of every React component", () => {
    for (const e of pages.filter(isReactEffect)) {
      const source = read<EffectSourceFiles>(
        `apps/web/public/design/effects/code/${e.id}.json`,
      );
      expect(source.files[source.demo], e.id).toBeTruthy();
      expect(source.lib).toBe(e.source);
      expect(existsSync(join(pub, `code/theme-${e.source}.css`))).toBe(true);
    }
  });

  it("uses only public domain pictures with a source", () => {
    for (const p of files.credits) {
      expect(["PD", "CC0-1.0"]).toContain(p.license);
      expect(p.sourceUrl).toMatch(/^https:/);
      expect(p.author).toBeTruthy();
    }
  });

  it("never plays flashing transitions by itself", () => {
    const flashing = effects.filter((e) => e.flashes);
    expect(flashing.length).toBeGreaterThan(0);
    for (const e of flashing) expect(e.autoplay).toBe("none");
  });
});

describe("UI components", () => {
  const parts = originals.filter((e) => e.subject === "components");
  it("are originals that respect reduced motion", () => {
    expect(parts.length).toBeGreaterThanOrEqual(22);
    for (const e of parts) {
      expect(e.source, e.id).toBe("utilora");
      expect(codes[e.id]!.css, e.id).toContain("prefers-reduced-motion");
    }
  });
  it("can be found by the usual name", () => {
    for (const [q, id] of [
      ["accordion", "open-question"],
      ["dock", "spring-dock"],
      ["toggle", "stretchy-switch"],
      ["tabs", "sliding-tabs"],
      ["notifications", "arriving-notes"],
    ])
      expect(
        searchEffects(effects, { q, subject: "components" }).map((e) => e.id),
        q,
      ).toContain(id);
  });
});

describe("search", () => {
  it("combines words, interaction and kind", () => {
    expect(searchEffects(effects, { q: "globe" })[0]!.name).toMatch(/globe/i);
    const drag = searchEffects(effects, { trigger: "drag" });
    expect(drag.length).toBeGreaterThan(5);
    expect(drag.every((e) => e.triggers.includes("drag"))).toBe(true);
    expect(searchEffects(effects, { q: "zzzz" })).toEqual([]);
    expect(
      searchEffects(effects, { q: "wave", subject: "text" }).every(
        (e) => e.subject === "text",
      ),
    ).toBe(true);
  });
});

describe("collected pages", () => {
  const plain = `<head><style data-page>\nbase\n</style>\n<style>\n.a { color: red; }\n</style></head><body>\n<p>Hi</p>\n</body>\n</html>`;
  it("splits a page into the parts people copy", () => {
    expect(readCollectedPage(plain)).toEqual({
      html: "<p>Hi</p>",
      css: ".a { color: red; }",
      js: "",
    });
  });
  it("writes shared scripts into a standalone copy", async () => {
    const page = await standalonePage(
      `<body><script src="/design/effects/vendor/react.js"></script><script>x=\`/design/effects/img/a.webp\`</script></body>`,
      "https://x.test",
      async (url) => `/* ${url.split("/").at(-1)} $& */`,
    );
    expect(page).toBe(
      "<body><script>/* react.js $& */</script><script>x=`https://x.test/design/effects/img/a.webp`</script></body>",
    );
  });
  it("adds the driver to the end, not inside a script", () => {
    expect(withAutoplay('<body><script>"</body>"</script></body>', "go")).toBe(
      '<body><script>"</body>"</script><script>go</script>\n</body>',
    );
  });
  it("can be filtered by the kind of code", () => {
    const react = searchEffects(effects, { format: "react" });
    expect(react.length).toBeGreaterThan(500);
    expect(react.every(isReactEffect)).toBe(true);
    expect(
      searchEffects(effects, { format: "plain" }).some(isReactEffect),
    ).toBe(false);
  });
});

describe("transition code", () => {
  const glsl = `// Author: A
// License: MIT
// Description: d
// @range(1, 9)
uniform int count; // = 4
uniform vec2 at; // = vec2(0.5, 0.25)
uniform bool on; // = true
vec4 transition(vec2 p) { return getToColor(p); } // \`x\` \${y} </script>`;
  it("reads defaults, ranges and settings", () => {
    expect(transitionOptions(glsl)).toEqual([
      expect.objectContaining({ name: "count", value: 4, min: 1, max: 9 }),
      expect.objectContaining({ name: "on", type: "bool", value: 1 }),
    ]);
    const { js } = transitionCode(glsl, ["/a.webp"], { count: 7 });
    expect(js).toContain('count: ["1i", 7]');
    expect(js).toContain('at: ["2f", 0.5, 0.25]');
  });
  it("cannot be broken out of by shader text", () => {
    const { js } = transitionCode(glsl, ["/a.webp"]);
    expect(js).not.toContain("</script");
    expect(js).toContain("\\`x\\` \\${y}");
  });
  it("refuses shaders it cannot run", () => {
    expect(canRunTransition(glsl)).toBe(true);
    expect(canRunTransition(glsl.replace("MIT", "GPL"))).toBe(false);
    expect(canRunTransition(`${glsl}\nuniform sampler2D luma;`)).toBe(false);
  });
  it("starts with four different pictures", () => {
    for (const e of collected)
      expect(new Set(transitionPictures(e.id, files.pictures)).size).toBe(4);
  });
});

it("makes picture addresses absolute in copies", () => {
  const page = effectDocument(
    { name: "A <b>", author: "Utilora", source: "utilora" },
    { html: '<img src="/design/effects/img/a.webp">', css: "", js: "" },
    { origin: "https://x.test" },
  );
  expect(page).toContain('"https://x.test/design/effects/img/a.webp"');
  expect(page).toContain("<title>A &#60;b&#62;</title>");
});
