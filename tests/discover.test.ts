import { existsSync, readdirSync } from "node:fs";
import { expect, it } from "vitest";
import {
  sites,
  bySlug,
  collections,
  editors,
  guides,
  awards,
  subjects,
  previews,
  search,
} from "../packages/tool-registry/discover/index.ts";
import {
  designs,
  similarDesigns,
} from "../packages/tool-registry/discover/design.ts";
it("resolves every curated entry and keeps distinct official addresses", () => {
  for (const slug of [
    ...Object.keys(previews),
    ...Object.values(subjects).flat(),
  ])
    expect(bySlug.has(slug), slug).toBe(true);
  expect(bySlug.size).toEqual(sites.length);
  expect(new Set(sites.map((s) => s.url)).size).toEqual(sites.length);
  for (const slug of [
    ...collections.flatMap((c) => c.slugs),
    ...editors,
    ...Object.keys(guides),
    ...Object.keys(awards),
  ])
    expect(bySlug.has(slug), slug).toBe(true);
});
it.each([
  ["free websites for learning English", "bbc-learning-english"],
  ["websites to visit when bored", "neal-fun"],
  ["beautiful websites with 3D animations", "the-aviator"],
  ["free tools without registration", "project-gutenberg"],
  ["websites for planning a holiday", "openstreetmap"],
  ["free alternatives to Photoshop", "photopea"],
])("matches %s", (q, slug) =>
  expect(search({ q }).map((s) => s.slug)).toContain(slug),
);
it("fills every category with sites that have a homepage preview", () => {
  for (const [name, slugs] of Object.entries(subjects)) {
    const shown = slugs.filter((slug) => previews[slug]);
    expect(shown.length, name).toBeGreaterThanOrEqual(2);
  }
});
it("ships exactly one thumbnail for every published preview", () => {
  const directory = new URL(
    "../apps/web/public/discover/sites/",
    import.meta.url,
  );
  expect(existsSync(directory)).toBe(true);
  expect(readdirSync(directory).sort()).toEqual(
    Object.keys(previews)
      .map((slug) => slug + ".webp")
      .sort(),
  );
});
it("ships measured designs and exactly their reviewed views", () => {
  expect(Object.keys(designs).sort()).toEqual(Object.keys(previews).sort());
  for (const [slug, design] of Object.entries(designs)) {
    expect(design.colors.length, slug).toBeGreaterThan(0);
    for (const { hex } of design.colors) expect(hex).toMatch(/^#[\da-f]{6}$/);
  }
  expect(
    readdirSync(
      new URL("../apps/web/public/discover/pages/", import.meta.url),
    ).sort(),
  ).toEqual(
    Object.entries(designs)
      .flatMap(([slug, d]) => d.views.map((v) => slug + "-" + v + ".webp"))
      .sort(),
  );
  const site = bySlug.get("loopsii")!;
  const similar = similarDesigns(site);
  expect(similar).toHaveLength(3);
  expect(similar).not.toContain(site);
});
