import { describe, expect, it } from "vitest";
import * as E from "../packages/image-engine/index.ts";
import {
  exampleAvifBytes,
  exampleBmpBytes,
  exampleExifJpegBytes,
  exampleGifBytes,
  exampleHeic10BitBytes,
  exampleHeicBytes,
  exampleJpegBytes,
  exampleOcrPngBytes,
  examplePngBytes,
  exampleProgressiveJpegBytes,
  exampleSvgBytes,
  exampleTiffBytes,
  exampleWebpBytes,
} from "../packages/tool-registry/fixtures.ts";

type Raster = E.RasterImage;

function makeRaster(
  width: number,
  height: number,
  fn: (x: number, y: number) => [number, number, number, number],
): Raster {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++)
    for (let x = 0; x < width; x++) {
      const [r, g, b, a] = fn(x, y);
      const i = (y * width + x) * 4;
      data[i] = r;
      data[i + 1] = g;
      data[i + 2] = b;
      data[i + 3] = a;
    }
  return { width, height, data };
}

function meanLuma(image: Raster) {
  let sum = 0;
  for (let i = 0; i < image.data.length; i += 4)
    sum +=
      0.2126 * image.data[i]! +
      0.7152 * image.data[i + 1]! +
      0.0722 * image.data[i + 2]!;
  return sum / (image.width * image.height);
}

function pixelDiff(a: Raster, b: Raster) {
  let diff = 0;
  for (let i = 0; i < a.data.length; i++)
    diff += Math.abs(a.data[i]! - b.data[i]!);
  return diff;
}

/** Build a JPEG with a minimal EXIF block setting orientation. */
function withExifOrientation(jpeg: Uint8Array, orientation: number) {
  const tiff = new Uint8Array([
    0x49,
    0x49,
    0x2a,
    0x00,
    0x08,
    0x00,
    0x00,
    0x00,
    0x01,
    0x00, // 1 entry
    0x12,
    0x01,
    0x03,
    0x00,
    0x01,
    0x00,
    0x00,
    0x00,
    orientation,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
    0x00,
  ]);
  const payload = new Uint8Array(6 + tiff.length);
  payload.set([0x45, 0x78, 0x69, 0x66, 0, 0]);
  payload.set(tiff, 6);
  const length = payload.length + 2;
  const segment = new Uint8Array(4 + payload.length);
  segment[0] = 0xff;
  segment[1] = 0xe1;
  segment[2] = length >> 8;
  segment[3] = length & 255;
  segment.set(payload, 4);
  const output = new Uint8Array(jpeg.length + segment.length);
  output.set(jpeg.subarray(0, 2));
  output.set(segment, 2);
  output.set(jpeg.subarray(2), 2 + segment.length);
  return output;
}

async function textFixture(lines: string[], fontPx = 42) {
  const width = 1100;
  const height = Math.max(240, 120 + lines.length * Math.round(fontPx * 1.7));
  const surface = await E.createDrawCanvas(width, height, "node");
  const ctx = surface.context;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, width, height);
  ctx.fillStyle = "#111111";
  ctx.font = `bold ${fontPx}px Arial`;
  lines.forEach((line, index) => {
    ctx.fillText(line, 48, 90 + index * Math.round(fontPx * 1.7));
  });
  const image = ctx.getImageData(0, 0, width, height);
  return E.encodeRaster(
    {
      width,
      height,
      data: new Uint8ClampedArray(image.data),
    },
    { format: "png" },
  );
}

function pngWithTextChunks(png: Uint8Array) {
  const text = new TextEncoder().encode("Comment\0Private note");
  const chunk = E.pngChunk("tEXt", text);
  const phys = new Uint8Array(9);
  const view = new DataView(phys.buffer);
  view.setUint32(0, Math.round(300 / 0.0254));
  view.setUint32(4, Math.round(300 / 0.0254));
  phys[8] = 1;
  const physChunk = E.pngChunk("pHYs", phys);
  // Insert before IDAT.
  const idat = png.indexOf(0x49); // not safe; locate chunk type properly
  void idat;
  const pngView = new DataView(png.buffer, png.byteOffset, png.byteLength);
  let offset = 8;
  const parts: Uint8Array[] = [png.subarray(0, 8)];
  while (offset + 12 <= png.length) {
    const length = pngView.getUint32(offset);
    const type = String.fromCharCode(
      png[offset + 4]!,
      png[offset + 5]!,
      png[offset + 6]!,
      png[offset + 7]!,
    );
    if (type === "IDAT") parts.push(chunk, physChunk);
    parts.push(png.subarray(offset, offset + 12 + length));
    offset += 12 + length;
  }
  return Uint8Array.from(Buffer.concat(parts.map((part) => Buffer.from(part))));
}

function noiseRaster(width: number, height: number, seed = 42): Raster {
  let state = seed >>> 0;
  const next = () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
  return makeRaster(width, height, (x, y) => [
    Math.round(120 + 60 * Math.sin(x / 9) + next() * 60),
    Math.round(120 + 50 * Math.cos(y / 11) + next() * 60),
    Math.round(100 + 70 * Math.sin((x + y) / 13) + next() * 60),
    255,
  ]);
}

describe("Phase 4 image engine — codecs and formats", () => {
  it("decodes and encodes PNG, JPEG, WebP, AVIF, GIF and BMP with real signatures", async () => {
    const raster = makeRaster(8, 6, (x, y) => [x * 30, y * 40, 120, 255]);
    const png = await E.encodeRaster(raster, { format: "png" });
    expect(png[0]).toBe(0x89);
    expect((await E.decodeRaster(png)).width).toBe(8);
    const jpeg = await E.encodeRaster(raster, { format: "jpeg", quality: 85 });
    expect(jpeg[0]).toBe(0xff);
    expect(jpeg[1]).toBe(0xd8);
    expect((await E.decodeRaster(jpeg)).height).toBe(6);
    const webp = await E.encodeRaster(raster, { format: "webp", quality: 80 });
    expect(E.inspectImage(webp).format).toBe("webp");
    expect((await E.decodeRaster(webp)).width).toBe(8);
    const avif = await E.encodeRaster(raster, { format: "avif", quality: 55 });
    expect(E.inspectImage(avif).format).toBe("avif");
    expect((await E.decodeRaster(avif)).width).toBe(8);
    const gif = await E.encodeRaster(raster, { format: "gif" });
    expect(E.inspectImage(gif).format).toBe("gif");
    expect((await E.decodeRaster(gif)).height).toBe(6);
    const bmp = await E.encodeRaster(raster, { format: "bmp" });
    expect(E.inspectImage(bmp).format).toBe("bmp");
    expect(pixelDiff(await E.decodeRaster(bmp), raster)).toBeLessThan(16);
  });

  it("decodes 8-bit and 10-bit HEIC locally with the libheif WASM decoder", async () => {
    for (const bytes of [exampleHeicBytes, exampleHeic10BitBytes]) {
      const decoded = await E.decodeHeic(Uint8Array.from(bytes));
      expect(decoded.method).toBe("libheif-wasm");
      expect(decoded.image.width).toBe(64);
      expect(decoded.image.height).toBe(48);
      expect(decoded.image.data.length).toBe(64 * 48 * 4);
      expect(decoded.image.data[3]).toBe(255);
      expect(Array.isArray(decoded.warnings)).toBe(true);
      const raster = await E.decodeRaster(Uint8Array.from(bytes), {
        environment: "node",
      });
      expect(raster.width).toBe(64);
      expect(raster.height).toBe(48);
    }
  }, 60_000);

  it("removes backgrounds with the local U²-Netp neural model", async () => {
    const scene = makeRaster(96, 96, (x, y) => {
      const dx = x - 48;
      const dy = y - 48;
      if (dx * dx + dy * dy < 24 * 24) return [30, 120, 70, 255];
      if (x > 64 && x < 88 && y > 20 && y < 76) return [220, 40, 40, 255];
      return [245, 245, 245, 255];
    });
    const result = await E.removeBackgroundNeural(scene);
    expect(result.method).toBe("neural-u2netp");
    expect(result.model).toContain("u2netp");
    expect(result.image.width).toBe(96);
    expect(result.image.height).toBe(96);
    const alphas = new Set<number>();
    for (let i = 3; i < result.image.data.length; i += 4)
      alphas.add(result.image.data[i]!);
    expect(alphas.size).toBeGreaterThan(1);
    expect(result.warnings.join(" ")).toMatch(/U²-Netp|U2-Netp|neural/i);
  }, 90_000);

  it("inpaints selected regions with local MI-GAN while preserving pixels outside the mask", async () => {
    const source = makeRaster(64, 64, (x, y) => [
      (x * 4) % 256,
      (y * 4) % 256,
      128,
      255,
    ]);
    const region = { x: 16, y: 16, width: 24, height: 24 };
    const result = await E.inpaintRegionsNeural(source, [region]);
    expect(result.method).toBe("neural-migan");
    expect(result.model).toContain("migan");
    expect(result.image.width).toBe(64);
    expect(result.image.height).toBe(64);
    let insideChanged = 0;
    let outsideChanged = 0;
    for (let y = 0; y < 64; y++) {
      for (let x = 0; x < 64; x++) {
        const i = (y * 64 + x) * 4;
        const inside =
          x >= region.x &&
          x < region.x + region.width &&
          y >= region.y &&
          y < region.y + region.height;
        let changed = false;
        for (let c = 0; c < 3; c++)
          if (result.image.data[i + c] !== source.data[i + c]) changed = true;
        if (inside && changed) insideChanged++;
        if (!inside && changed) outsideChanged++;
      }
    }
    expect(outsideChanged).toBe(0);
    expect(insideChanged).toBeGreaterThan(0);
    await expect(
      E.inpaintRegionsNeural(source, [{ x: 60, y: 60, width: 20, height: 20 }]),
    ).rejects.toThrow(/region|bounds|outside|dimension/i);
  }, 120_000);

  it("upscales 2x with the local tiled Swin2SR neural model", async () => {
    const source = makeRaster(64, 48, (x, y) => [
      (x * 5 + y * 3) % 256,
      (y * 7) % 256,
      (x * 11) % 256,
      255,
    ]);
    const result = await E.upscaleNeural2x(source);
    expect(result.method).toBe("neural-swin2sr");
    expect(result.model).toContain("swin2sr");
    expect(result.image.width).toBe(128);
    expect(result.image.height).toBe(96);
    expect(result.image.data.length).toBe(128 * 96 * 4);
    expect(result.tiles).toBeGreaterThan(0);
    expect(result.image.data[3]).toBe(255);
    expect(result.warnings.join(" ")).toMatch(/Swin2SR|2×|neural/i);
  }, 120_000);

  it("reports a clear error when neural model assets are unavailable", async () => {
    const source = makeRaster(16, 16, () => [100, 100, 100, 255]);
    await expect(
      E.removeBackgroundNeural(source, { assetBase: "/nonexistent-models" }),
    ).rejects.toThrow(/model|asset|unavailable|load/i);
  });

  it("rejects malformed or non-HEIC data with a clear error", async () => {
    await expect(
      E.decodeHeic(Uint8Array.from([0, 1, 2, 3, 4, 5, 6, 7])),
    ).rejects.toThrow(/HEIC|HEIF|format|signature|ftyp/i);
    await expect(
      E.decodeHeic(Uint8Array.from(examplePngBytes)),
    ).rejects.toThrow(/HEIC|HEIF|format|signature|ftyp/i);
  });

  it("encodes real progressive JPEG and detects the SOF2 marker", async () => {
    const png = Uint8Array.from(examplePngBytes);
    const raster = await E.decodeRaster(png);
    const progressive = await E.encodeRaster(raster, {
      format: "jpeg",
      quality: 80,
      progressive: true,
    });
    expect(E.readImageMetadata(progressive).progressive).toBe(true);
    expect(
      E.readImageMetadata(Uint8Array.from(exampleProgressiveJpegBytes))
        .progressive,
    ).toBe(true);
  });

  it("decodes every registry fixture for the format it represents", async () => {
    const fixtures: [Uint8Array | number[], string, number, number][] = [
      [examplePngBytes, "png", 2, 2],
      [exampleJpegBytes, "jpeg", 2, 2],
      [exampleWebpBytes, "webp", 4, 4],
      [exampleAvifBytes, "avif", 2, 2],
      [exampleGifBytes, "gif", 16, 16],
      [exampleBmpBytes, "bmp", 2, 2],
      [exampleTiffBytes, "tiff", 4, 4],
      [exampleSvgBytes, "svg", 64, 64],
      [exampleProgressiveJpegBytes, "jpeg", 2, 2],
      [exampleExifJpegBytes, "jpeg", 2, 2],
    ];
    for (const [bytes, format, width, height] of fixtures) {
      const info = E.inspectImage(bytes);
      expect(info.format, format).toBe(format);
      expect(info.width, format).toBe(width);
      expect(info.height, format).toBe(height);
      const raster = await E.decodeRaster(bytes, {
        targetWidth: format === "svg" ? 32 : undefined,
        targetHeight: format === "svg" ? 32 : undefined,
      });
      expect(raster.width, format).toBe(format === "svg" ? 32 : width);
      expect(raster.height, format).toBe(format === "svg" ? 32 : height);
    }
  });

  it("builds valid ICO containers with PNG entries and decodes them", async () => {
    const raster = makeRaster(12, 12, () => [211, 250, 114, 255]);
    const entries = [];
    for (const size of [16, 32]) {
      entries.push({
        size,
        pngBytes: await E.encodeRaster(
          E.resizeHighQuality(raster, { width: size, height: size }),
          { format: "png" },
        ),
      });
    }
    const ico = E.encodeIco(entries);
    const parsed = E.inspectIco(ico);
    expect(parsed.valid).toBe(true);
    expect(parsed.entries.map((entry) => entry.width)).toEqual([16, 32]);
    expect(parsed.entries.every((entry) => entry.format === "png")).toBe(true);
    expect(ico[0]).toBe(0);
    expect(ico[2]).toBe(1);
    const decoded = await E.decodeRaster(ico);
    expect(decoded.width).toBe(32);
  });

  it("sanitizes and rejects unsafe SVG constructs", async () => {
    const unsafe = [
      '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><rect width="4" height="4"/></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg"><foreignObject><div>x</div></foreignObject></svg>',
      '<svg xmlns="http://www.w3.org/2000/svg"><image href="https://example.com/a.png"/></svg>',
      '<!DOCTYPE svg [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><svg xmlns="http://www.w3.org/2000/svg"/>',
    ];
    for (const svg of unsafe)
      expect(() => E.sanitizeSvgForRaster(svg)).toThrow();
    const safe = E.sanitizeSvgForRaster(
      '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="#000"/></svg>',
    );
    expect(safe).toContain("<svg");
  });

  it("preserves animation when decoding and compressing GIF frames", async () => {
    const gif = Uint8Array.from(exampleGifBytes);
    const decoded = await E.decodeGifFrames(gif);
    expect(decoded.frames).toHaveLength(2);
    const compressed = await E.compressGif(
      gif,
      { colors: 16, scale: 0.5, dropEvery: 1, delayMs: 120 },
      (image, width, height) => E.resizeHighQuality(image, { width, height }),
    );
    expect(compressed.frameCount).toBe(2);
    expect(compressed.width).toBe(8);
    expect(compressed.height).toBe(8);
    const frames = await E.decodeGifFrames(compressed.bytes);
    expect(frames.frames).toHaveLength(2);
    expect(frames.frames[0]!.delayMs).toBeGreaterThanOrEqual(100);
    const dropped = await E.compressGif(gif, { dropEvery: 2 });
    expect(dropped.frameCount).toBe(1);
    expect(dropped.originalFrameCount).toBe(2);
  });

  it("reports TIFF page counts from UTIF decode", async () => {
    expect(await E.countTiffPages(Uint8Array.from(exampleTiffBytes))).toBe(1);
  });
});

describe("Phase 4 image engine — transforms, filters and compositing", () => {
  it("resizes with Lanczos3 and implements contain/cover fit correctly", () => {
    const raster = makeRaster(100, 50, (x, y) => [x * 2, y * 4, 100, 255]);
    expect(
      E.resizeHighQuality(raster, { width: 50, height: 50 }),
    ).toMatchObject({
      width: 50,
      height: 50,
    });
    const contain = E.resizeHighQuality(raster, {
      width: 100,
      height: 100,
      fit: "contain",
    });
    expect(contain.width).toBe(100);
    // Centered 100x50 inside 100x100: top row is transparent padding.
    expect(contain.data[3]).toBe(0);
    const cover = E.resizeHighQuality(raster, {
      width: 50,
      height: 50,
      fit: "cover",
    });
    expect(cover.width).toBe(50);
    expect(cover.height).toBe(50);
  });

  it("crops, rotates, flips, pads, extends and rounds corners accurately", () => {
    const raster = makeRaster(4, 3, (x, y) => [x * 50, y * 60, 20, 255]);
    const cropped = E.cropBox(raster, { x: 1, y: 1, width: 2, height: 2 });
    expect(Array.from(cropped.data.subarray(0, 4))).toEqual([50, 60, 20, 255]);
    const rotated = E.rotateImage(raster, 90);
    expect(rotated.width).toBe(3);
    expect(rotated.height).toBe(4);
    expect(E.rotateImage(rotated, 270).data).toEqual(raster.data);
    expect(E.flipImage(raster, "horizontal").data[0]).toBe(
      raster.data[(4 * 1 - 1) * 4],
    );
    const padded = E.padImage(raster, {
      top: 1,
      right: 2,
      bottom: 3,
      left: 4,
      color: [255, 0, 0, 255],
    });
    expect(padded.width).toBe(10);
    expect(padded.height).toBe(7);
    expect(Array.from(padded.data.subarray(0, 4))).toEqual([255, 0, 0, 255]);
    const extended = E.extendCanvas(raster, {
      width: 6,
      height: 5,
      anchor: "bottom-right",
      color: [0, 0, 0, 255],
    });
    expect(extended.width).toBe(6);
    const big = makeRaster(32, 32, () => [100, 120, 140, 255]);
    const rounded = E.applyRoundedCorners(big, 8);
    expect(rounded.data[3]).toBe(0);
    expect(rounded.data[(16 * 32 + 16) * 4 + 3]).toBe(255);
    const circle = E.circleCropImage(raster, { diameter: 32 });
    expect(circle.width).toBe(32);
    expect(circle.data[3]).toBe(0);
    const aspect = E.cropToAspectRatio(raster, 1, 1);
    expect(aspect.width).toBe(aspect.height);
  });

  it("applies real brightness, contrast, saturation, exposure, temperature, grayscale, sepia and invert", () => {
    const base = makeRaster(4, 4, (x, y) => [
      40 + x * 40,
      60 + y * 30,
      120,
      255,
    ]);
    expect(meanLuma(E.adjustImage(base, { brightness: 40 }))).toBeGreaterThan(
      meanLuma(base),
    );
    expect(meanLuma(E.adjustImage(base, { exposure: 1 }))).toBeGreaterThan(
      meanLuma(base),
    );
    const contrast = E.adjustImage(base, { contrast: 50 });
    const spread = (image: Raster) => {
      let min = 255;
      let max = 0;
      for (let i = 0; i < image.data.length; i += 4) {
        min = Math.min(min, image.data[i]!);
        max = Math.max(max, image.data[i]!);
      }
      return max - min;
    };
    expect(spread(contrast)).toBeGreaterThanOrEqual(spread(base));
    const desat = E.adjustImage(base, { saturation: -100 });
    expect(Math.abs(desat.data[0]! - desat.data[2]!)).toBeLessThanOrEqual(2);
    const warm = E.adjustImage(base, { temperature: 60 });
    expect(warm.data[0]).toBeGreaterThan(base.data[0]);
    const gray = E.grayscaleImage(base);
    expect(gray.data[0]).toBe(gray.data[1]);
    expect(gray.data[1]).toBe(gray.data[2]);
    const sepia = E.sepiaImage(base);
    expect(sepia.data[0]).toBeGreaterThan(sepia.data[2]!);
    const inverted = E.invertImage(E.invertImage(base));
    expect(pixelDiff(inverted, base)).toBe(0);
  });

  it("sharpens, blurs, reduces noise, auto-enhances and pixelates pixels", () => {
    const base = makeRaster(32, 32, (x, y) =>
      (x + y) % 2 === 0 ? [40, 40, 40, 255] : [200, 200, 200, 255],
    );
    const blurred = E.blurImage(base, 2);
    const contrast = (image: Raster) => {
      let min = 255;
      let max = 0;
      for (let i = 0; i < image.data.length; i += 4) {
        min = Math.min(min, image.data[i]!);
        max = Math.max(max, image.data[i]!);
      }
      return max - min;
    };
    expect(contrast(blurred)).toBeLessThan(contrast(base));
    const sharpened = E.sharpenImage(base, 120, 1);
    expect(contrast(sharpened)).toBeGreaterThanOrEqual(contrast(base));
    const noisy = makeRaster(20, 20, (x, y) =>
      (x * 7 + y * 13) % 11 === 0 ? [230, 230, 230, 255] : [100, 100, 100, 255],
    );
    const cleaned = E.reduceNoiseImage(noisy, 100);
    expect(pixelDiff(cleaned, noisy)).toBeGreaterThan(0);
    const lowContrast = makeRaster(8, 8, (x, y) => [
      90 + ((x + y) % 5) * 6,
      95 + ((x * 3 + y) % 4) * 5,
      85 + ((x + y * 2) % 3) * 6,
      255,
    ]);
    const enhanced = E.autoEnhanceImage(lowContrast, { strength: 80 });
    expect(enhanced.analysis.low).toBeDefined();
    expect(pixelDiff(enhanced, lowContrast)).toBeGreaterThan(0);
    const mosaic = E.pixelateImage(noisy, 5);
    expect(pixelDiff(mosaic, noisy)).toBeGreaterThan(0);
    const partial = E.pixelateImage(noisy, 5, [
      { x: 0, y: 0, width: 5, height: 5 },
    ]);
    expect(partial.data[(19 * 20 + 19) * 4]).toBe(
      noisy.data[(19 * 20 + 19) * 4],
    );
  });

  it("extracts deterministic palettes, compares pixels and removes simple backgrounds", async () => {
    const image = makeRaster(24, 24, (x, y) => {
      if (x >= 6 && x < 18 && y >= 6 && y < 18) return [220, 40, 60, 255];
      return [255, 255, 255, 255];
    });
    const palette = E.extractPalette(image, { count: 3 });
    expect(palette.length).toBeGreaterThanOrEqual(2);
    expect(palette.length).toBeLessThanOrEqual(3);
    expect(palette[0]!.percentage).toBeGreaterThan(50);
    expect(E.extractPalette(image, { count: 3 })).toEqual(palette);
    const same = E.compareImages(image, image, { generateDiff: true });
    expect(same.exactPixelMatch).toBe(true);
    expect(same.changedPixels).toBe(0);
    expect(same.similarityPercent).toBe(100);
    const changed = makeRaster(24, 24, (x, y) =>
      x >= 6 && x < 18 && y >= 6 && y < 18
        ? [220, 40, 60, 255]
        : [0, 0, 0, 255],
    );
    const diff = E.compareImages(image, changed, {
      threshold: 16,
      generateDiff: true,
    });
    expect(diff.exactPixelMatch).toBe(false);
    expect(diff.changedPixels).toBeGreaterThan(0);
    expect(diff.diffImage).not.toBeNull();
    const sizeDiff = E.compareImages(
      image,
      E.cropBox(image, { x: 0, y: 0, width: 10, height: 10 }),
    );
    expect(sizeDiff.dimensionsMatch).toBe(false);
    expect(sizeDiff.changedPixels).toBeGreaterThan(0);

    const removed = E.removeBackground(image, { tolerance: 24, feather: 0 });
    expect(removed.backgroundColor).toEqual([255, 255, 255]);
    // Corner pixel becomes transparent; center stays opaque.
    expect(removed.image.data[3]).toBe(0);
    expect(removed.image.data[(12 * 24 + 12) * 4 + 3]).toBe(255);
    const transparent = E.makeColorTransparent(image, {
      tolerance: 10,
      softness: 4,
    });
    expect(transparent.removedPixels).toBeGreaterThan(0);
    const replaced = E.replaceBackground(removed.image, {
      type: "gradient",
      color1: [0, 0, 0, 255],
      color2: [211, 250, 114, 255],
    });
    expect(replaced.width).toBe(24);
    expect(replaced.data[3]).toBe(255);
    const inpainted = E.inpaintRegions(
      makeRaster(20, 20, (x, y) => [x * 10, y * 10, 128, 255]),
      [{ x: 8, y: 8, width: 4, height: 4 }],
      { iterations: 20 },
    );
    expect(inpainted.width).toBe(20);
    expect(inpainted.data[(9 * 20 + 9) * 4]).not.toBe(90);
  });

  it("renders text, watermarks, memes, thumbnails, collages, combine, grids and passport sheets", async () => {
    const bg = makeRaster(64, 48, (x, y) => [30 + x, 40 + y, 80, 255]);
    const text = await E.drawTextOnImage(bg, [
      {
        text: "Hello Utilora",
        xPercent: 50,
        yPercent: 50,
        fontSizePercent: 22,
        color: "#ffffff",
      },
    ]);
    expect(pixelDiff(text, bg)).toBeGreaterThan(0);
    const watermarked = await E.watermarkImage(bg, {
      text: "UTILORA",
      tile: true,
      opacity: 0.4,
      fontSizePercent: 12,
    });
    expect(pixelDiff(watermarked, bg)).toBeGreaterThan(0);
    const marked = await E.watermarkImage(bg, {
      text: "Single",
      position: "bottom-right",
    });
    expect(marked.width).toBe(64);
    const meme = await E.makeMeme(bg, { topText: "TOP", bottomText: "BOTTOM" });
    expect(meme.width).toBe(64);
    const thumb = await E.createYoutubeThumbnail(bg, {
      title: "A practical thumbnail headline",
      subtitle: "Subtitle",
      badgeText: "NEW",
      layout: "left",
    });
    expect(thumb.width).toBe(1280);
    expect(thumb.height).toBe(720);
    const collage = await E.makeCollage([bg, bg, bg], {
      layout: "3-horizontal",
      width: 300,
      height: 120,
      spacingPx: 6,
      outerMarginPx: 6,
      backgroundColor: "#ffffff",
    });
    expect(collage.width).toBe(300);
    const combined = await E.combineImages([bg, bg], {
      direction: "horizontal",
      gapPx: 10,
    });
    expect(combined.width).toBe(138);
    expect(combined.height).toBe(48);
    const grid = await E.splitImageGrid(bg, { columns: 2, rows: 2 });
    expect(grid.tiles).toHaveLength(4);
    expect(grid.tiles[0]!.image.width).toBe(32);
    const overlap = await E.splitImageGrid(bg, {
      columns: 2,
      rows: 1,
      overlapPx: 4,
    });
    expect(overlap.tiles[0]!.image.width).toBe(36);
    expect(overlap.tiles[1]!.image.width).toBe(36);
    const preset = E.getPassportPreset("us-passport")!;
    const sheet = await E.createPassportSheet(bg, preset, {
      copies: 2,
      sheetWidthMm: preset.printSheet.widthMm,
      sheetHeightMm: preset.printSheet.heightMm,
      dpi: 300,
    });
    expect(sheet.placed).toBe(2);
    expect(sheet.sheet.width).toBe(1200);
    expect(sheet.sheet.height).toBe(1800);
  });

  it("creates favicon package assets, manifest, HTML snippet and valid ICO", async () => {
    const icon = makeRaster(64, 64, (x, y) =>
      Math.abs(x - 32) + Math.abs(y - 32) < 22
        ? [24, 24, 24, 255]
        : [211, 250, 114, 255],
    );
    const pkg = await E.createFaviconPackage(
      icon,
      (image, size) =>
        E.resizeHighQuality(image, { width: size, height: size }),
      (image, format) => E.encodeRaster(image, { format }),
    );
    expect(pkg.assets.map((asset) => asset.name)).toEqual(
      expect.arrayContaining([
        "favicon.ico",
        "favicon-16x16.png",
        "favicon-32x32.png",
        "favicon-48x48.png",
        "favicon-64x64.png",
        "apple-touch-icon.png",
        "icon-192.png",
        "icon-512.png",
        "site.webmanifest",
      ]),
    );
    const ico = E.inspectIco(pkg.icoBytes);
    expect(ico.valid).toBe(true);
    expect(ico.entries.map((entry) => entry.width)).toEqual([16, 32, 48, 64]);
    expect(pkg.manifest).toContain("icon-512.png");
    expect(pkg.htmlSnippet).toContain('rel="icon"');
    expect(JSON.parse(pkg.manifest).icons.length).toBe(3);
  });

  it("aborts decoding when the signal is already cancelled", async () => {
    const controller = new AbortController();
    controller.abort();
    await expect(
      E.decodeRaster(Uint8Array.from(examplePngBytes), {
        signal: controller.signal,
      }),
    ).rejects.toThrow(/Cancelled/);
  });
});

describe("Phase 4 image engine — metadata and compression", () => {
  it("reads real EXIF, GPS, DPI and PNG text metadata", () => {
    const report = E.readImageMetadata(Uint8Array.from(exampleExifJpegBytes));
    expect(report.format).toBe("jpeg");
    expect(report.exif).toMatchObject({
      present: true,
      make: "Utilora",
      model: "Test Camera",
      iso: 200,
      lensModel: "Utilora 50mm f/2.8",
      exposureTime: "0.008 s",
    });
    expect(report.exif.gps).toMatchObject({
      latitude: 51.5,
      longitude: -0.125,
      altitude: 35,
    });
    expect(report.dpi).toMatchObject({ x: 300, y: 300 });
    const withText = pngWithTextChunks(Uint8Array.from(examplePngBytes));
    const pngReport = E.readImageMetadata(withText);
    expect(pngReport.pngText.Comment).toBe("Private note");
    expect(pngReport.dpi?.x).toBeCloseTo(300, 0);
  });

  it("strips JPEG metadata losslessly at container level and verifies removal", async () => {
    const source = Uint8Array.from(exampleExifJpegBytes);
    const result = await E.removeImageMetadata(source);
    expect(result.method).toBe("lossless-container");
    expect(result.orientationApplied).toBe(false);
    expect(result.remaining).toEqual({
      exif: false,
      gps: false,
      xmp: false,
      iptc: false,
      icc: false,
      text: false,
      thumbnail: false,
    });
    expect(Array.from(result.bytes)).toEqual(Array.from(exampleJpegBytes));
  });

  it("strips PNG metadata without changing decoded pixels", async () => {
    const withText = pngWithTextChunks(Uint8Array.from(examplePngBytes));
    const before = await E.decodeRaster(withText);
    const result = await E.removeImageMetadata(withText);
    expect(result.method).toBe("lossless-container");
    expect(result.remaining.text).toBe(false);
    expect(E.readImageMetadata(result.bytes).pngText.Comment).toBeUndefined();
    const after = await E.decodeRaster(result.bytes);
    expect(pixelDiff(before, after)).toBe(0);
  });

  it("bakes EXIF orientation when removing metadata from rotated photos", async () => {
    const base = await E.encodeRaster(
      makeRaster(4, 2, (x, y) => [x * 60, y * 120, 80, 255]),
      { format: "jpeg", quality: 95 },
    );
    const oriented = withExifOrientation(base, 6);
    expect(E.inspectImage(oriented)).toMatchObject({
      width: 4,
      height: 2,
      orientation: 6,
    });
    const decoded = await E.decodeRaster(oriented);
    expect(decoded.width).toBe(2);
    expect(decoded.height).toBe(4);
    const result = await E.removeImageMetadata(oriented);
    expect(result.method).toBe("reencode");
    expect(result.orientationApplied).toBe(true);
    expect(E.inspectImage(result.bytes)).toMatchObject({
      width: 2,
      height: 4,
      orientation: 1,
    });
    expect(E.readImageMetadata(result.bytes).exif.present).toBe(false);
  });

  it("rewrites DPI metadata for PNG and JPEG without touching pixel data", async () => {
    for (const source of [
      Uint8Array.from(examplePngBytes),
      Uint8Array.from(exampleJpegBytes),
    ]) {
      const before = await E.decodeRaster(source);
      const updated = E.setImageDpiMetadata(source, 300);
      expect(updated.pixelsChanged).toBe(false);
      expect(E.readImageDpi(updated.bytes)?.x).toBeCloseTo(300, 0);
      const after = await E.decodeRaster(updated.bytes);
      expect(pixelDiff(before, after)).toBe(0);
    }
    expect(() =>
      E.setImageDpiMetadata(Uint8Array.from(exampleWebpBytes), 300),
    ).toThrow(/does not support/);
  });

  it("compresses images with honest original fallback and format conversion", async () => {
    const raster = noiseRaster(160, 120);
    const jpeg = await E.encodeRaster(raster, { format: "jpeg", quality: 95 });
    const compressed = await E.compressImage(jpeg, {
      quality: 40,
      format: "auto",
    });
    expect(compressed.format).toBe("jpeg");
    expect(compressed.resultSize).toBeLessThan(jpeg.length);
    expect(compressed.keptOriginal).toBe(false);
    const converted = await E.compressImage(jpeg, {
      quality: 80,
      format: "webp",
    });
    expect(converted.format).toBe("webp");
    expect(E.inspectImage(converted.bytes).format).toBe("webp");
    const png = await E.encodeRaster(raster, { format: "png" });
    const pngResult = await E.compressImage(png, {
      format: "png",
      quality: 80,
      keepOriginalIfSmaller: true,
    });
    expect(pngResult.resultSize).toBeLessThanOrEqual(png.length);
  });

  it("bounded target-size compression reaches achievable targets and reports unreachable ones honestly", async () => {
    const raster = noiseRaster(480, 360, 7);
    const source = await E.encodeRaster(raster, {
      format: "jpeg",
      quality: 96,
    });
    const reachable = await E.compressToTargetSize(source, {
      targetBytes: Math.round(source.length * 0.35),
      minQuality: 15,
      allowResize: true,
      maxIterations: 18,
    });
    expect(reachable.targetMet).toBe(true);
    expect(reachable.resultSize).toBeLessThanOrEqual(reachable.targetBytes);
    expect(reachable.attempts.length).toBeLessThanOrEqual(18);
    const tiny = await E.compressToTargetSize(source, {
      targetBytes: 1024,
      minQuality: 95,
      allowResize: false,
      maxIterations: 8,
    });
    expect(tiny.targetMet).toBe(false);
    expect(tiny.attemptsUsed).toBeLessThanOrEqual(8);
    expect(tiny.warnings.join(" ")).toMatch(/could not be reached/);
  });

  it("extracts OCR text locally with the installed English model", async () => {
    const result = await E.ocrImage(Uint8Array.from(exampleOcrPngBytes), {
      preprocess: "grayscale",
    });
    expect(result.language).toBe("eng");
    expect(result.text).toMatch(/UTILORA OCR/i);
    expect(result.confidence).toBeGreaterThan(0);
    expect(result.wordCount).toBeGreaterThanOrEqual(2);
    expect(result.osd.requested).toBe(true);
    await expect(
      E.ocrImage(Uint8Array.from(exampleOcrPngBytes), {
        language: "xyz" as unknown as "eng",
      }),
    ).rejects.toThrow(/not installed and tested/);
  });

  it("lists every installed multilingual OCR model", () => {
    expect(E.IMAGE_OCR_LANGUAGES.map((item) => item.code)).toEqual([
      "eng",
      "spa",
      "fra",
      "deu",
      "ita",
      "por",
      "rus",
      "ara",
      "hin",
      "chi_sim",
      "jpn",
      "kor",
    ]);
    for (const language of E.IMAGE_OCR_LANGUAGES) {
      expect(language.installed).toBe(true);
      expect(language.tested).toBe(true);
      expect(language.nativeName.length).toBeGreaterThan(0);
    }
  });

  it("extracts Spanish and French text with their installed models", async () => {
    const spanish = await textFixture([
      "HOLA MUNDO",
      "ESTE TEXTO ESTA EN ESPANOL",
    ]);
    const spanishResult = await E.ocrImage(spanish, {
      language: "spa",
      preprocess: "grayscale",
      detectOrientation: false,
    });
    expect(spanishResult.language).toBe("spa");
    expect(spanishResult.text).toMatch(/HOLA|MUNDO|ESPANOL/i);

    const french = await textFixture([
      "BONJOUR LE MONDE",
      "CE TEXTE EST EN FRANCAIS",
    ]);
    const frenchResult = await E.ocrImage(french, {
      language: "fra",
      preprocess: "grayscale",
      detectOrientation: false,
    });
    expect(frenchResult.language).toBe("fra");
    expect(frenchResult.text).toMatch(/BONJOUR|MONDE|FRANCAIS/i);
  }, 90_000);

  it("extracts text across the remaining installed script models", async () => {
    const samples: [string, string[]][] = [
      ["deu", ["HALLO WELT", "DIES IST EIN DEUTSCHER TEXT"]],
      ["ita", ["CIAO MONDO", "QUESTO E UN TESTO ITALIANO"]],
      ["por", ["OLA MUNDO", "ESTE E UM TEXTO EM PORTUGUES"]],
      ["rus", ["ПРИВЕТ МИР", "ЭТО РУССКИЙ ТЕКСТ"]],
      ["ara", ["مرحبا بالعالم", "هذا نص عربي للاختبار"]],
      ["hin", ["नमस्ते दुनिया", "यह हिंदी में एक परीक्षण है"]],
      ["chi_sim", ["你好世界", "这是一个中文测试"]],
      ["jpn", ["こんにちは世界", "これは日本語のテストです"]],
      ["kor", ["안녕하세요 세계", "이것은 한국어 테스트입니다"]],
    ];
    for (const [language, lines] of samples) {
      const png = await textFixture(lines, 54);
      const result = await E.ocrImage(png, {
        language: language as E.ImageOcrLanguage,
        preprocess: "grayscale",
        detectOrientation: false,
      });
      expect(result.language).toBe(language);
      expect(result.confidence).toBeGreaterThan(50);
      expect(result.text.replace(/\s+/g, "")).toContain(
        lines[0]!.replace(/\s+/g, ""),
      );
    }
  }, 120_000);

  it("detects orientation with OSD and rotates a sideways image upright", async () => {
    const upright = await textFixture(
      [
        "THE QUICK BROWN FOX JUMPS OVER",
        "THE LAZY DOG NEAR THE RIVER BANK.",
        "THIS TEXT TESTS ORIENTATION AND SCRIPT DETECTION",
        "BEFORE THE OCR ENGINE READS EVERY LINE.",
        "ANOTHER LINE OF ENGLISH TEXT FOR STABILITY.",
      ],
      40,
    );
    const uprightResult = await E.ocrImage(upright, {
      preprocess: "grayscale",
      detectOrientation: true,
    });
    expect(uprightResult.osd.available).toBe(true);
    expect(uprightResult.osd.orientationDegrees).toBe(0);
    expect(uprightResult.osd.rotatedDegrees).toBe(0);
    expect(uprightResult.text).toMatch(/QUICK|BROWN|TESSERACT|OCR|RIVER/i);

    const raster = await E.decodeRaster(upright, { environment: "node" });
    const sideways = await E.encodeRaster(E.rotateImage(raster, 90), {
      format: "png",
    });
    const sidewaysResult = await E.ocrImage(sideways, {
      preprocess: "grayscale",
      detectOrientation: true,
    });
    expect(sidewaysResult.osd.available).toBe(true);
    expect(sidewaysResult.osd.orientationDegrees).toBe(270);
    expect(sidewaysResult.osd.rotatedDegrees).toBe(270);
    expect(sidewaysResult.text).toMatch(/QUICK|BROWN|RIVER|ENGLISH|ANOTHER/i);
  }, 120_000);
});

describe("Phase 4 image engine — presets", () => {
  it("publishes a versioned, sourced social preset registry", () => {
    expect(E.PRESET_REGISTRY_VERSION).toBe("2026.12.21");
    expect(E.SOCIAL_PRESETS.length).toBeGreaterThanOrEqual(20);
    const ids = new Set(E.SOCIAL_PRESETS.map((preset) => preset.id));
    expect(ids.size).toBe(E.SOCIAL_PRESETS.length);
    for (const preset of E.SOCIAL_PRESETS) {
      expect(preset.width).toBeGreaterThan(0);
      expect(preset.height).toBeGreaterThan(0);
      expect(preset.source).toMatch(/^https:\/\//);
      expect(preset.verifiedAt).toBe("2026-12-21");
    }
    expect(E.getSocialPreset("youtube-thumbnail-hd")).toMatchObject({
      width: 1280,
      height: 720,
    });
    expect(E.getSocialPreset("instagram-story")).toMatchObject({
      width: 1080,
      height: 1920,
    });
    expect(E.getSocialPreset("pinterest-pin")).toMatchObject({
      width: 1000,
      height: 1500,
    });
  });

  it("publishes passport presets with official sources and verification dates", () => {
    const ids = E.PASSPORT_PRESETS.map((preset) => preset.id);
    expect(ids).toEqual(
      expect.arrayContaining([
        "us-passport",
        "uk-passport",
        "canada-passport",
        "australia-passport",
        "india-passport",
        "sri-lanka-passport",
        "uae-passport",
        "schengen-visa",
      ]),
    );
    for (const preset of E.PASSPORT_PRESETS) {
      expect(preset.source).toMatch(/^https:\/\//);
      expect(preset.verifiedAt).toBe("2026-12-21");
      expect(preset.widthPx300).toBeGreaterThan(100);
      expect(preset.heightPx300).toBeGreaterThan(100);
    }
    expect(E.getPassportPreset("us-passport")).toMatchObject({
      widthPx300: 600,
      heightPx300: 600,
    });
    expect(E.getPassportPreset("uk-passport")).toMatchObject({
      widthPx300: 413,
      heightPx300: 531,
    });
  });
});
