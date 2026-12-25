import { createRequire } from "node:module";
import { describe, expect, it } from "vitest";
import {
  editPdf,
  extractPdfImages,
  imagesToPdf,
  renderPdfPages,
} from "../packages/pdf-engine/index.ts";
import {
  decodeImage,
  encodeImage,
  encodePng,
} from "../packages/image-engine/index.ts";

const { PDFDocument, degrees } = createRequire(
  `${process.cwd()}/packages/pdf-engine/package.json`,
)("pdf-lib") as typeof import("pdf-lib");

type Raster = { width: number; height: number; data: Uint8ClampedArray };

async function look(bytes: Uint8Array): Promise<Raster> {
  const { pages } = await renderPdfPages(bytes, { format: "png", dpi: 72 });
  return (await decodeImage(pages[0]!.bytes)) as unknown as Raster;
}

function pixel(image: Raster, x: number, y: number) {
  const at =
    (Math.floor(y * image.height) * image.width + Math.floor(x * image.width)) *
    4;
  return [...image.data.slice(at, at + 3)];
}

const isRed = ([r, g, b]: number[]) => r! > 180 && g! < 80 && b! < 80;

describe("marks land where they were drawn on screen", () => {
  for (const angle of [0, 90, 180, 270])
    for (const cropped of [false, true])
      it(`page turned ${angle}°${cropped ? " and cropped" : ""}`, async () => {
        const doc = await PDFDocument.create();
        const page = doc.addPage([400, 600]);
        page.drawText(" ");
        page.setRotation(degrees(angle));
        if (cropped) page.setCropBox(50, 80, 300, 400);
        const { bytes } = await editPdf(await doc.save(), [
          {
            type: "rectangle",
            page: 1,
            x: 0.1,
            y: 0.1,
            width: 0.3,
            height: 0.2,
            color: "#ff0000",
            fill: "#ff0000",
            strokeWidth: 1,
          },
        ]);
        const image = await look(bytes);
        expect(image.width > image.height).toBe(angle % 180 === 90);
        expect(isRed(pixel(image, 0.25, 0.2))).toBe(true);
        for (const [x, y] of [
          [0.05, 0.2],
          [0.5, 0.2],
          [0.25, 0.04],
          [0.25, 0.4],
          [0.75, 0.8],
        ])
          expect(isRed(pixel(image, x!, y!))).toBe(false);
      });

  it("keeps a filling image inside the page margin", async () => {
    const data = new Uint8ClampedArray(300 * 60 * 4);
    for (let i = 0; i < data.length; i += 4) data.set([255, 0, 0, 255], i);
    const { bytes } = await imagesToPdf(
      [
        {
          name: "wide.png",
          bytes: encodePng({ width: 300, height: 60, data }),
        },
      ],
      { pageSize: "a4", orientation: "portrait", fit: "cover", margin: 60 },
    );
    const image = await look(bytes);
    expect(isRed(pixel(image, 0.5, 0.5))).toBe(true);
    expect(isRed(pixel(image, 0.04, 0.5))).toBe(false);
    expect(isRed(pixel(image, 0.96, 0.5))).toBe(false);
  });
});

it("extracts a picture that several pages share", async () => {
  const data = new Uint8ClampedArray(80 * 60 * 4);
  for (let i = 0; i < data.length; i += 4) data.set([200, 40, 40, 255], i);
  const jpeg = await encodeImage(
    { width: 80, height: 60, data },
    { format: "jpeg", quality: 80, environment: "node" },
  );
  const doc = await PDFDocument.create();
  const picture = await doc.embedJpg(jpeg);
  for (let i = 0; i < 4; i++)
    doc.addPage([200, 200]).drawImage(picture, { x: 20, y: 20 });
  const found = await extractPdfImages(await doc.save());
  expect(found.images.length).toBeGreaterThanOrEqual(1);
  expect(found.skipped).toBe(0);
});
