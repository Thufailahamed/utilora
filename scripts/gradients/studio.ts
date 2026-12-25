// Renders the Utilora Studio originals and merges them into the gradient
// catalog. Run: node --experimental-strip-types scripts/gradients/studio.ts
// Safe to rerun: earlier studio entries are replaced, imported ones are kept.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  STUDIO_FAMILIES,
  type Gradient,
} from "../../packages/tool-registry/gradients/index.ts";
import {
  STUDIO_DESIGNS,
  type StudioDesign,
} from "../../packages/tool-registry/gradients/studio.ts";
import { analyse, classify, SIZE } from "./analyse.ts";
import { studioPage } from "./browser.ts";

const WIDTH = 2400;
const HEIGHT = 1500;
const PAGES = 3;
const root = new URL("../..", import.meta.url).pathname;
const publicDir = join(root, "apps/web/public/gradients");
const dataDir = join(root, "packages/tool-registry/gradients");
const json = (path: string) => JSON.parse(readFileSync(path, "utf8"));

const kept = (json(join(dataDir, "catalog.json")) as Gradient[]).filter(
  (g) => g.source !== "utilora",
);
const review = json(join(root, "scripts/gradients/review.json")) as {
  rejected: Record<string, string>;
};
const taken = new Set(kept.map((g) => g.id));
for (const d of STUDIO_DESIGNS) {
  if (taken.has(d.id)) throw Error(`Duplicate gradient id ${d.id}`);
  taken.add(d.id);
}
const designs = STUDIO_DESIGNS.filter((d) => !review.rejected[d.id]);
for (const dir of ["files", "previews", "licenses"])
  mkdirSync(join(publicDir, dir), { recursive: true });

type Render = { file: string; preview: string; pixels: number[] };
async function render(
  page: { evaluate(run: unknown, arg: unknown): Promise<Render> },
  design: StudioDesign,
): Promise<Gradient> {
  const out = await page.evaluate(
    async (input: {
      design: StudioDesign;
      width: number;
      height: number;
      size: number;
    }) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const scope = window as any;
      const canvas: HTMLCanvasElement = (scope.canvas ??=
        document.createElement("canvas"));
      scope.renderer ??= scope.studio.studioRenderer(canvas);
      const encode = async (width: number, height: number, quality: number) => {
        canvas.width = width;
        canvas.height = height;
        scope.renderer.draw(input.design, 0);
        return canvas.toDataURL("image/webp", quality).split(",")[1]!;
      };
      const file = await encode(input.width, input.height, 0.9);
      const small = document.createElement("canvas");
      small.width = small.height = input.size;
      const context = small.getContext("2d")!;
      context.drawImage(canvas, 0, 0, input.size, input.size);
      const { data } = context.getImageData(0, 0, input.size, input.size);
      return {
        file,
        preview: await encode(800, 500, 0.82),
        pixels: Array.from(data),
      };
    },
    { design, width: WIDTH, height: HEIGHT, size: SIZE },
  );
  const bytes = Buffer.from(out.file, "base64");
  writeFileSync(join(publicDir, "files", `${design.id}.webp`), bytes);
  writeFileSync(
    join(publicDir, "previews", `${design.id}.webp`),
    Buffer.from(out.preview, "base64"),
  );
  const { colors, grid, deviation } = analyse(Uint8Array.from(out.pixels));
  if (deviation < 3) throw Error(`${design.id}: flat render`);
  const family = STUDIO_FAMILIES.find((f) => f.slug === design.family)!;
  return {
    id: design.id,
    name: design.name,
    source: "utilora",
    creator: "Utilora",
    sourceUrl: "/gradients/sources",
    license: "MIT",
    type: "raster",
    file: {
      path: `/gradients/files/${design.id}.webp`,
      preview: `/gradients/previews/${design.id}.webp`,
      width: WIDTH,
      height: HEIGHT,
      bytes: bytes.length,
      sha256: createHash("sha256").update(bytes).digest("hex"),
    },
    colors,
    categories: classify({ colors, grid, type: "raster" }, [
      family.slug,
      ...family.tags,
      "original",
      "wallpaper",
    ]),
    grid,
    rich: true,
  };
}

const originals: Gradient[] = new Array(designs.length);
let next = 0;
await Promise.all(
  Array.from({ length: PAGES }, async () => {
    const { browser, page } = await studioPage();
    try {
      for (let i = next++; i < designs.length; i = next++)
        originals[i] = await render(page, designs[i]!);
    } finally {
      await browser.close();
    }
  }),
);

writeFileSync(
  join(publicDir, "licenses/utilora.txt"),
  `MIT License

Copyright (c) 2026 Utilora

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
`,
);

const all = [...originals, ...kept];
const reportPath = join(dataDir, "report.json");
const report = json(reportPath);
const before = report.sources.find((s: { id: string }) => s.id === "utilora");
report.sources = [
  {
    id: "utilora",
    name: "Utilora Studio",
    repo: "",
    commit: "",
    creator: "Utilora",
    license: "MIT",
    licenseFile: "",
    note: "Original procedural artwork rendered by scripts/gradients/studio.ts.",
    discovered: STUDIO_DESIGNS.length,
    published: originals.length,
    rejected: STUDIO_DESIGNS.length - originals.length,
  },
  ...report.sources.filter((s: { id: string }) => s.id !== "utilora"),
];
report.totals = {
  ...report.totals,
  discovered:
    report.totals.discovered -
    (before?.discovered ?? 0) +
    STUDIO_DESIGNS.length,
  published: all.length,
  rich: all.filter((g) => g.rich).length,
  plainLinear: all.filter((g) => !g.rich).length,
  raster: all.filter((g) => g.file).length,
  originalBytes: all.reduce((sum, g) => sum + (g.file?.bytes ?? 0), 0),
};
writeFileSync(join(dataDir, "catalog.json"), JSON.stringify(all));
writeFileSync(reportPath, JSON.stringify(report, null, 1) + "\n");
writeFileSync(join(publicDir, "index.json"), JSON.stringify(all));
console.log(report.totals);
