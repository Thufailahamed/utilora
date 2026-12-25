import { existsSync, statSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  FOLDER_COLLECTIONS,
  folderDesigns,
  folderFile,
  FOLDERS,
  folderThumb,
  folderVersions,
  searchFolders,
  similarFolders,
} from "../packages/tool-registry/folders/index.ts";
import {
  encodeIcns,
  encodeIco,
} from "../packages/file-core/icon-containers.ts";

const file = (path: string) =>
  new URL(`../apps/web/public${path}`, import.meta.url);
const png = (length: number) =>
  new Uint8Array(length).fill(7).map((v, i) => [0x89, 0x50, 0x4e][i] ?? v);

describe("folder catalog", () => {
  it("has unique ids, real collections and rendered files", () => {
    expect(new Set(FOLDERS.map((f) => f.id)).size).toBe(FOLDERS.length);
    expect(new Set(FOLDERS.map((f) => f.art)).size).toBe(FOLDERS.length);
    for (const c of FOLDER_COLLECTIONS)
      expect(searchFolders("", c.slug).length, c.slug).toBeGreaterThan(0);
    for (const f of FOLDERS) {
      expect(FOLDER_COLLECTIONS.some((c) => c.slug === f.collection)).toBe(
        true,
      );
      expect(existsSync(file(folderFile(f.id))), f.id).toBe(true);
      expect(statSync(file(folderThumb(f.id))).size).toBeLessThan(90_000);
    }
  });
  it("searches names, tags and collections", () => {
    expect(searchFolders("koi pond").map((f) => f.id)).toEqual(["koi-pond"]);
    expect(searchFolders("christmas").length).toBeGreaterThan(2);
    expect(searchFolders("zzzz")).toEqual([]);
  });
  it("offers more than a thousand folders with their own names", () => {
    expect(FOLDERS.length).toBeGreaterThan(1000);
    expect(new Set(FOLDERS.map((f) => f.name)).size).toBe(FOLDERS.length);
  });
  it("groups versions, leaving hundreds of separate designs", () => {
    const designs = folderDesigns();
    expect(designs.length).toBeGreaterThanOrEqual(620);
    expect(designs.reduce((sum, d) => sum + d.versions, 0)).toBe(
      FOLDERS.length,
    );
    const neon = folderDesigns(searchFolders("neon mug"));
    expect(neon.map((d) => d.folder.id)).toEqual(["neon-warm-mug"]);
    expect(neon[0]!.versions).toBe(5);
  });
  it("suggests other subjects and lists versions separately", () => {
    for (const f of FOLDERS.filter((_, i) => i % 9 === 0)) {
      const similar = similarFolders(f);
      expect(similar).toHaveLength(6);
      expect(similar).not.toContain(f);
      if (f.family)
        expect(similar.some((other) => other.family === f.family)).toBe(false);
    }
    const mug = FOLDERS.find((f) => f.id === "warm-mug")!;
    expect(folderVersions(mug)).toHaveLength(4);
  });
});

describe("icon containers", () => {
  it("writes ICO directory entries that point at each PNG", () => {
    const out = encodeIco([
      { size: 16, bytes: png(20) },
      { size: 256, bytes: png(30) },
    ]);
    const view = new DataView(out.buffer);
    expect([view.getUint16(2, true), view.getUint16(4, true)]).toEqual([1, 2]);
    expect([out[6], out[22]]).toEqual([16, 0]);
    const second = view.getUint32(22 + 12, true);
    expect(out.slice(second)).toEqual(png(30));
  });
  it("writes ICNS chunks whose lengths add up", () => {
    const out = encodeIcns([
      { size: 32, bytes: png(20) },
      { size: 1024, bytes: png(40) },
    ]);
    const view = new DataView(out.buffer);
    expect(view.getUint32(4)).toBe(out.length);
    const types = [];
    for (let at = 8; at < out.length; at += view.getUint32(at + 4))
      types.push(String.fromCharCode(...out.slice(at, at + 4)));
    expect(types).toEqual(["icp5", "ic11", "ic10"]);
  });
  it("rejects bad input", () => {
    expect(() => encodeIco([])).toThrow();
    expect(() => encodeIco([{ size: 512, bytes: png(9) }])).toThrow();
    expect(() => encodeIcns([{ size: 48, bytes: png(9) }])).toThrow();
    expect(() =>
      encodeIcns([{ size: 32, bytes: new Uint8Array(9) }]),
    ).toThrow();
  });
});
