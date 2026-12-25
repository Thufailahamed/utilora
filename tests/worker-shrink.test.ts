import { realpathSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import { expect, it } from "vitest";
// @ts-expect-error A plain script that Wrangler runs with Node.
import * as shrink from "../apps/web/workers/shrink.mjs";

const { escapeRegexes, packPages, shrinkRouter, shrinkServer, unpackPages } =
  shrink;
const parser = createRequire(
  realpathSync(
    join(
      import.meta.dirname,
      "../apps/web/node_modules/@opennextjs/cloudflare/package.json",
    ),
  ),
)("@ast-grep/napi");

const page = { srcRoute: "/a/[id]", allowHeader: ["host"] };
const file = (tags: string) => ({
  initialHeaders: { "x-next-cache-tags": tags },
});
const manifest = {
  version: 4,
  routes: {
    "/a/1": { ...page, dataRoute: "/a/1.rsc", htmlSize: 10 },
    "/b.xml": { ...page, dataRoute: null },
    "/a/2": { ...page, dataRoute: "/a/2.rsc", htmlSize: 20 },
    "/c": { ...page, dataRoute: "/other.rsc", htmlSize: 0 },
    "/it's": { ...page },
    "/f/1": file("_N_T_/layout,_N_T_/f/1"),
    "/f/2": file("_N_T_/layout,_N_T_/f/2"),
    "/f/3": file("_N_T_/layout"),
  },
  dynamicRoutes: { "/a/[id]": { fallback: false } },
};

it("escapes wide characters in regular expressions only", () => {
  const code = String.raw`f(/[\p{L}'’]+\’/gu, /[。！]/, "caf\xE9", /plain/);`;
  const small: string = escapeRegexes(code, parser);
  expect(small).toBe(
    String.raw`f(/[\p{L}'\u2019]+\u2019/gu, /[\u3002\uff01]/, "caf\xE9", /plain/);`,
  );
  expect(new RegExp("^[\\p{L}'\\u2019]+$", "u").test("don’t")).toBe(true);
  expect(() => escapeRegexes('f("’")', parser)).toThrow("outside a regular");
});

it("keeps astral characters intact", () => {
  const small: string = escapeRegexes("x = /^[😀]$/u;", parser);
  expect(small).toBe(String.raw`x = /^[\ud83d\ude00]$/u;`);
  expect(/^[\ud83d\ude00]$/u.test("😀")).toBe(true);
});

it("packs the page list without losing anything", () => {
  const packed = JSON.parse(JSON.stringify(packPages(manifest)));
  expect(packed.routes).toHaveLength(6);
  expect(unpackPages(packed)).toStrictEqual(manifest);
});

it("gives the router and the server one shared list", () => {
  const router: string = shrinkRouter(
    `\nvar A = 1;\nvar PrerenderManifest = ${JSON.stringify(manifest)};\nvar B = PrerenderManifest;`,
    manifest,
  );
  const literal = `'${JSON.stringify(manifest).replaceAll("'", "\\'")}'`;
  const server: string = shrinkServer(
    `function read(path3){if(path3.endsWith("/prerender-manifest.json"))return${literal};return"{}"}` +
      `function load(p){let manifest=read(p);return manifest=JSON.parse(manifest),manifest}`,
    manifest,
  );
  // Runs the rewritten script to prove that it still works.
  const [fromRouter, fromServer, other] = new Function(
    `${router}${server};return [B, load("x/prerender-manifest.json"), load("y")]`,
  )();
  expect(fromRouter).toStrictEqual(manifest);
  expect(fromServer).toBe(fromRouter);
  expect(other).toEqual({});
});

it("stops when the OpenNext output has another shape", () => {
  expect(() => shrinkRouter("var x;", manifest)).toThrow("no page list");
  expect(() => shrinkServer("var x;", manifest)).toThrow("no page list");
  expect(() =>
    shrinkRouter(`\nvar PrerenderManifest = {};\nvar B;`, manifest),
  ).toThrow("not the one of this build");
});
