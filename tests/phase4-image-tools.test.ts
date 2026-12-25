import { describe, expect, it, vi } from "vitest";
import { randomUUID } from "node:crypto";
import {
  getTool,
  registry,
  validateRegistry,
} from "../packages/tool-registry/index.ts";
import {
  BLOCKED_IMAGE_TOOLS,
  IMAGE_TOOL_IDS,
} from "../packages/tool-registry/image-tools/index.ts";
import { execute } from "../packages/tool-runtime/index.ts";
import { inspectZip } from "../packages/archive-engine/index.ts";
import * as E from "../packages/image-engine/index.ts";
import {
  exampleExifJpegBytes,
  exampleHeic10BitBytes,
  exampleHeicBytes,
  exampleJpegBytes,
  examplePngBytes,
  exampleSvgBytes,
} from "../packages/tool-registry/fixtures.ts";

const options = { environment: "node" as const, randomUUID };

async function run(id: string, input: Record<string, unknown>) {
  return execute(id, input, {
    ...options,
    timeoutMs: Math.max(getTool(id)?.timeoutMs ?? 60_000, 60_000) + 2000,
  });
}

async function outputOf(id: string, input: Record<string, unknown>) {
  const result = await run(id, input);
  if (result.state !== "completed")
    throw new Error(
      `${id} failed: ${result.error.code} ${result.error.message}`,
    );
  return result.output as Record<string, unknown>;
}

function bytesOf(output: Record<string, unknown>) {
  return Uint8Array.from(output.bytes as number[]);
}

function makeImage(
  width: number,
  height: number,
  fn: (x: number, y: number) => [number, number, number, number],
) {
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

describe("Phase 4 image tool catalog", () => {
  it("publishes 80 validated image tools including working HEIC converters", () => {
    expect(() => validateRegistry()).not.toThrow();
    const imageTools = registry.filter((tool) => tool.category === "image");
    expect(imageTools).toHaveLength(80);
    expect(IMAGE_TOOL_IDS).toHaveLength(80);
    expect(imageTools.map((tool) => tool.id)).toEqual([...IMAGE_TOOL_IDS]);
    expect(BLOCKED_IMAGE_TOOLS).toHaveLength(0);
    expect(getTool("heic_to_jpg")).toBeDefined();
    expect(getTool("heic_to_png")).toBeDefined();
    expect(new Set(imageTools.map((tool) => tool.slug)).size).toBe(80);
    for (const tool of imageTools) {
      expect(tool.status).toBe("published");
      expect(tool.fields.some((field) => field.kind === "file")).toBe(true);
      expect(tool.processing?.engine).toBeTruthy();
      expect(tool.agentDescription).toBeTruthy();
    }
  });

  it("keeps remote API exposure limited to Worker-feasible image tools", () => {
    const apiImageTools = registry
      .filter(
        (tool) => tool.category === "image" && tool.platforms.includes("api"),
      )
      .map((tool) => tool.id)
      .sort();
    expect(apiImageTools).toEqual(
      [
        "image_compressor",
        "image_converter",
        "image_cropper",
        "image_flip",
        "image_inspector",
        "image_resizer",
        "image_rotate",
      ].sort(),
    );
    for (const tool of registry.filter((item) => item.category === "image")) {
      if (tool.platforms.includes("api")) {
        expect(tool.platforms).toContain("remote-mcp");
        expect(tool.environments).toContain("worker");
      } else {
        expect(tool.platforms).not.toContain("remote-mcp");
        expect(tool.environments).not.toContain("worker");
      }
    }
  });

  it("does not call fetch/network during representative local image tool runs", async () => {
    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockRejectedValue(new Error("network must not be used"));
    try {
      for (const [id, input] of [
        [
          "image_converter",
          { bytes: examplePngBytes, format: "webp", quality: 80 },
        ],
        ["image_compressor", { bytes: exampleJpegBytes, quality: 60 }],
        ["progressive_jpeg", { bytes: exampleJpegBytes, quality: 70 }],
        ["image_remove_metadata", { bytes: exampleExifJpegBytes }],
        [
          "image_resizer",
          {
            bytes: examplePngBytes,
            width: 3,
            height: 3,
            scale: 0,
            fit: "stretch",
          },
        ],
      ] as const) {
        const result = await run(id, input as Record<string, unknown>);
        expect(result.state, id).toBe("completed");
      }
      expect(fetchSpy).not.toHaveBeenCalled();
    } finally {
      fetchSpy.mockRestore();
    }
  });

  it("executes every published image example with valid output", async () => {
    const imageTools = registry.filter((tool) => tool.category === "image");
    for (const tool of imageTools) {
      const result = await execute(tool.id, tool.example, options);
      expect(
        result.state,
        `${tool.id}: ${result.state === "failed" ? result.error.message : ""}`,
      ).toBe("completed");
    }
  }, 60_000);
});

describe("Phase 4 conversion tools", () => {
  it("converts 8-bit and 10-bit HEIC files to real JPG and PNG output", async () => {
    const jpg = await outputOf("heic_to_jpg", {
      bytes: exampleHeicBytes,
      quality: 90,
      background: "#ffffff",
    });
    const jpgBytes = bytesOf(jpg);
    expect(E.inspectImage(jpgBytes).format).toBe("jpeg");
    expect(E.inspectImage(jpgBytes)).toMatchObject({ width: 64, height: 48 });
    expect(jpg.decoder).toContain("libheif");
    expect(jpg.format).toBe("jpeg");

    const png = await outputOf("heic_to_png", {
      bytes: exampleHeic10BitBytes,
    });
    const pngBytes = bytesOf(png);
    expect(E.inspectImage(pngBytes).format).toBe("png");
    expect(E.inspectImage(pngBytes)).toMatchObject({ width: 64, height: 48 });
    expect(png.decoder).toContain("libheif");
    expect(png.format).toBe("png");

    const wrong = await run("heic_to_jpg", {
      bytes: examplePngBytes,
    });
    expect(wrong.state).toBe("failed");
    if (wrong.state === "failed")
      expect(wrong.error.code).toBe("UNSUPPORTED_FORMAT");
  }, 60_000);

  it("converts between formats and enforces expected input formats", async () => {
    const webp = await outputOf("png_to_webp", {
      bytes: examplePngBytes,
      quality: 80,
    });
    expect(webp.format).toBe("webp");
    expect(E.inspectImage(bytesOf(webp)).format).toBe("webp");
    const avif = await outputOf("jpg_to_avif", {
      bytes: exampleJpegBytes,
      quality: 50,
    });
    expect(E.inspectImage(bytesOf(avif)).format).toBe("avif");
    const jpg = await outputOf("avif_to_jpg", {
      bytes: bytesOf(avif),
      quality: 85,
      background: "#ffffff",
    });
    expect(E.inspectImage(bytesOf(jpg)).format).toBe("jpeg");
    const png = await outputOf("svg_to_png", {
      bytes: exampleSvgBytes,
      width: 48,
      height: 48,
    });
    expect(E.inspectImage(bytesOf(png))).toMatchObject({
      format: "png",
      width: 48,
      height: 48,
    });
    const wrong = await run("jpg_to_png", { bytes: examplePngBytes });
    expect(wrong.state).toBe("failed");
    expect(wrong.state === "failed" && wrong.error.code).toBe(
      "UNSUPPORTED_FORMAT",
    );
    const unsafeSvg = await run("svg_to_png", {
      bytes: Array.from(
        new TextEncoder().encode(
          '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
        ),
      ),
    });
    expect(unsafeSvg.state).toBe("failed");
  });

  it("creates genuine ICO containers and Base64 data URLs", async () => {
    const ico = await outputOf("image_to_ico", {
      bytes: examplePngBytes,
      sizes: "16,32",
    });
    const icoBytes = bytesOf(ico);
    const parsed = E.inspectIco(icoBytes);
    expect(parsed.valid).toBe(true);
    expect(parsed.entries.map((entry) => entry.width)).toEqual([16, 32]);
    expect(parsed.entries.every((entry) => entry.format === "png")).toBe(true);
    const base64 = await outputOf("image_to_base64", {
      bytes: examplePngBytes,
    });
    expect(String(base64.dataUrl)).toMatch(/^data:image\/png;base64,/);
    expect(base64.width).toBe(2);
  });
});

describe("Phase 4 compression tools", () => {
  it("reports real size changes and keeps the original when smaller", async () => {
    const raster = makeImage(200, 150, (x, y) => [
      (x * 7 + y * 3) % 256,
      (x * 5 + y * 11) % 256,
      (x * 13 + y * 17) % 256,
      255,
    ]);
    const jpeg = await E.encodeRaster(raster, { format: "jpeg", quality: 95 });
    const compressed = await outputOf("compress_jpg", {
      bytes: Array.from(jpeg),
      quality: 35,
      maxWidth: 0,
      maxHeight: 0,
      progressive: false,
      keepOriginalIfSmaller: true,
    });
    expect(Number(compressed.size)).toBeLessThan(jpeg.length);
    expect(compressed.keptOriginal).toBe(false);
    expect(Number(compressed.reduction)).toBeGreaterThan(0);
    const progressive = await outputOf("progressive_jpeg", {
      bytes: exampleJpegBytes,
      quality: 70,
      maxWidth: 0,
      maxHeight: 0,
      background: "#ffffff",
    });
    expect(progressive.verifiedProgressive).toBe(true);
    expect(E.readImageMetadata(bytesOf(progressive)).progressive).toBe(true);
  });

  it("reaches a reachable target size and honestly reports an unreachable one", async () => {
    let state = 123456789;
    const next = () => {
      state = (state * 1664525 + 1013904223) >>> 0;
      return state / 0xffffffff;
    };
    const raster = makeImage(420, 320, (x, y) => [
      Math.round(100 + 60 * Math.sin(x / 8) + next() * 70),
      Math.round(110 + 50 * Math.cos(y / 9) + next() * 70),
      Math.round(90 + 60 * Math.sin((x + y) / 11) + next() * 70),
      255,
    ]);
    const source = await E.encodeRaster(raster, {
      format: "jpeg",
      quality: 96,
    });
    const reachable = await outputOf("image_compress_to_size", {
      bytes: Array.from(source),
      targetSize: Math.max(10, Math.round((source.length * 0.4) / 1024)),
      format: "auto",
      minQuality: 15,
      allowResize: true,
      preserveTransparency: true,
      maxIterations: 18,
      background: "#ffffff",
    });
    expect(reachable.targetMet).toBe(true);
    expect(Number(reachable.size)).toBeLessThanOrEqual(
      Number(reachable.targetBytes),
    );
    expect((reachable.attempts as unknown[]).length).toBeLessThanOrEqual(18);
    const unreachable = await outputOf("image_compress_to_size", {
      bytes: Array.from(source),
      targetSize: 10,
      format: "auto",
      minQuality: 95,
      allowResize: false,
      preserveTransparency: true,
      maxIterations: 6,
      background: "#ffffff",
    });
    expect(unreachable.targetMet).toBe(false);
    expect(Number(unreachable.attemptsUsed)).toBeLessThanOrEqual(6);
    expect((unreachable.warnings as string[]).join(" ")).toMatch(
      /could not be reached/,
    );
  });

  it("optimizes PNG losslessly and compresses animated GIFs", async () => {
    const png = await outputOf("compress_png", {
      bytes: examplePngBytes,
      level: 3,
      maxWidth: 0,
      maxHeight: 0,
      keepOriginalIfSmaller: true,
    });
    expect(E.inspectImage(bytesOf(png)).format).toBe("png");
    expect(png.keptOriginal).toBe(true);
    const gif = await outputOf("compress_gif", {
      bytes: (await import("../packages/tool-registry/fixtures.ts"))
        .exampleGifBytes,
      colors: 32,
      scalePercent: 50,
      dropEvery: 1,
      delayMs: 100,
    });
    expect(gif.format).toBe("gif");
    const frames = await E.decodeGifFrames(bytesOf(gif));
    expect(frames.frames.length).toBeGreaterThanOrEqual(1);
  });

  it("produces ZIP archives for bulk compression and web optimization", async () => {
    const bulk = await outputOf("bulk_image_compressor", {
      files: [
        { name: "a.png", bytes: examplePngBytes },
        { name: "b.jpg", bytes: exampleJpegBytes },
      ],
      format: "jpeg",
      quality: 70,
      maxWidth: 0,
      maxHeight: 0,
      keepOriginalIfSmaller: true,
    });
    const zip = inspectZip(bytesOf(bulk));
    expect(zip.valid).toBe(true);
    expect(bulk.entryCount).toBe(2);
    const entries = bulk.entries as { name: string; status: string }[];
    expect(entries.every((entry) => entry.status === "completed")).toBe(true);
    const web = await outputOf("optimize_images_for_web", {
      files: [
        { name: "hero.png", bytes: examplePngBytes },
        { name: "card.jpg", bytes: exampleJpegBytes },
      ],
      maxWidth: 64,
      maxHeight: 64,
      quality: 70,
      format: "webp",
      background: "#ffffff",
    });
    expect(web.format).toBe("zip");
    expect(web.entryCount).toBe(2);
    expect(inspectZip(bytesOf(web)).valid).toBe(true);
  });
});

describe("Phase 4 transform and editing tools", () => {
  it("resizes with contain padding, crops accurately and rejects out-of-bounds crops", async () => {
    const resized = await outputOf("image_resizer", {
      bytes: examplePngBytes,
      width: 4,
      height: 3,
      scale: 0,
      fit: "contain",
      format: "png",
      quality: 90,
      background: "#ffffff",
    });
    expect(resized).toMatchObject({ width: 4, height: 3 });
    const decoded = await E.decodeRaster(bytesOf(resized));
    expect(decoded.width).toBe(4);
    expect(decoded.height).toBe(3);
    // Right column is transparent padding for 2x2 inside 4x3 contain.
    expect(decoded.data[(0 * 4 + 3) * 4 + 3]).toBe(0);
    expect(decoded.data[(0 * 4 + 0) * 4 + 3]).toBe(255);
    const cropped = await outputOf("image_cropper", {
      bytes: examplePngBytes,
      x: 0,
      y: 0,
      width: 1,
      height: 1,
      format: "png",
      quality: 90,
      background: "#ffffff",
    });
    expect(cropped).toMatchObject({ width: 1, height: 1 });
    const bad = await run("image_cropper", {
      bytes: examplePngBytes,
      x: 1,
      y: 1,
      width: 2,
      height: 2,
      format: "png",
      quality: 90,
      background: "#ffffff",
    });
    expect(bad.state).toBe("failed");
    expect(bad.state === "failed" && bad.error.message).toMatch(
      /extends beyond/,
    );
  });

  it("handles circle crop, rotation, flips, aspect ratios and padding", async () => {
    const circle = await outputOf("circle_crop", {
      bytes: examplePngBytes,
      diameter: 32,
      background: "transparent",
    });
    const circleRaster = await E.decodeRaster(bytesOf(circle));
    expect(circleRaster.width).toBe(32);
    expect(circleRaster.data[3]).toBe(0);
    const rotated = await outputOf("image_rotate", {
      bytes: examplePngBytes,
      degrees: "90",
      format: "png",
      quality: 90,
      background: "#ffffff",
    });
    expect(rotated).toMatchObject({ width: 2, height: 2 });
    const wide = await outputOf("image_resize_percentage", {
      bytes: examplePngBytes,
      percent: 200,
      format: "png",
      quality: 90,
      background: "#ffffff",
    });
    expect(wide).toMatchObject({ width: 4, height: 4 });
    const wideSource = E.encodePng(
      makeImage(64, 64, (x, y) => [x * 4, y * 4, 120, 255]),
    );
    const aspect = await outputOf("image_aspect_ratio", {
      bytes: Array.from(wideSource),
      ratio: "16:9",
      ratioWidth: 16,
      ratioHeight: 9,
      mode: "pad",
      background: "#ffffff",
      format: "png",
      quality: 90,
    });
    expect(aspect.width).toBe(114);
    expect(aspect.height).toBe(64);
    expect(Number(aspect.width) / Number(aspect.height)).toBeCloseTo(16 / 9, 1);
    const padded = await outputOf("add_padding", {
      bytes: examplePngBytes,
      top: 2,
      right: 1,
      bottom: 2,
      left: 1,
      background: "transparent",
      format: "png",
      quality: 90,
    });
    expect(padded).toMatchObject({ width: 4, height: 6 });
    const extended = await outputOf("extend_image_canvas", {
      bytes: examplePngBytes,
      width: 6,
      height: 4,
      anchor: "top-left",
      background: "#ffffff",
      format: "png",
      quality: 90,
    });
    expect(extended).toMatchObject({ width: 6, height: 4 });
  });

  it("computes physical dimensions at DPI and updates DPI metadata without changing pixels", async () => {
    const physical = await outputOf("image_physical_size", {
      bytes: examplePngBytes,
      widthValue: 2,
      heightValue: 2,
      unit: "cm",
      dpi: "72",
      fit: "stretch",
      format: "png",
      quality: 92,
      background: "#ffffff",
    });
    expect(physical).toMatchObject({ width: 57, height: 57, dpi: 72 });
    expect(E.readImageDpi(bytesOf(physical))?.x).toBeCloseTo(72, 0);
    const source = Uint8Array.from(examplePngBytes);
    const dpiResult = await outputOf("image_dpi", {
      bytes: examplePngBytes,
      dpi: 300,
    });
    expect(E.readImageDpi(bytesOf(dpiResult))?.x).toBeCloseTo(300, 0);
    const before = await E.decodeRaster(source);
    const after = await E.decodeRaster(bytesOf(dpiResult));
    expect(Array.from(after.data)).toEqual(Array.from(before.data));
    expect(dpiResult.pixelsChanged).toBe(false);
  });

  it("applies real editing filters and auto enhancement", async () => {
    const grayscale = await outputOf("image_grayscale", {
      bytes: examplePngBytes,
      intensity: 100,
      format: "png",
      quality: 90,
      background: "#ffffff",
    });
    const raster = await E.decodeRaster(bytesOf(grayscale));
    for (let i = 0; i < raster.data.length; i += 4)
      expect(raster.data[i]).toBe(raster.data[i + 1]);
    const inverted = await outputOf("image_invert", {
      bytes: examplePngBytes,
      format: "png",
      quality: 90,
      background: "#ffffff",
    });
    const base = await E.decodeRaster(examplePngBytes);
    const inv = await E.decodeRaster(bytesOf(inverted));
    expect(inv.data[0]).toBe(255 - base.data[0]!);
    const enhanced = await outputOf("image_auto_enhance", {
      bytes: examplePngBytes,
      strength: 60,
      format: "png",
      quality: 90,
      background: "#ffffff",
    });
    expect(enhanced.analysis).toBeTruthy();
    const blurred = await outputOf("image_blur", {
      bytes: examplePngBytes,
      radius: 3,
      format: "png",
      quality: 90,
      background: "#ffffff",
    });
    expect(E.inspectImage(bytesOf(blurred)).format).toBe("png");
  });
});

describe("Phase 4 background, privacy and inspection tools", () => {
  it("removes uniform backgrounds, changes background and makes colors transparent", async () => {
    const source = makeImage(24, 24, (x, y) =>
      x >= 6 && x < 18 && y >= 6 && y < 18
        ? [220, 40, 60, 255]
        : [255, 255, 255, 255],
    );
    const png = E.encodePng(source);
    const removed = await outputOf("image_remove_background", {
      bytes: Array.from(png),
      tolerance: 24,
      feather: 0,
      backgroundColor: "auto",
      edgeConnected: true,
      method: "classical",
    });
    expect(removed.method).toBe("classical-border-color-flood");
    const raster = await E.decodeRaster(bytesOf(removed));
    expect(raster.data[3]).toBe(0);
    expect(raster.data[(12 * 24 + 12) * 4 + 3]).toBe(255);
    expect((removed.warnings as string[]).join(" ")).toMatch(
      /color-based segmentation|classical/i,
    );
    const changed = await outputOf("image_change_background", {
      bytes: Array.from(png),
      backgroundColor: "#182018",
      color2: "#d3fa72",
      backgroundStyle: "solid",
      gradientDirection: "vertical",
      tolerance: 24,
      feather: 0,
      format: "png",
      quality: 92,
      method: "classical",
    });
    const changedRaster = await E.decodeRaster(bytesOf(changed));
    expect(Array.from(changedRaster.data.subarray(0, 3))).toEqual([24, 32, 24]);
    const transparent = await outputOf("image_make_transparent", {
      bytes: Array.from(png),
      color: "#ffffff",
      tolerance: 12,
      softness: 4,
    });
    const transparentRaster = await E.decodeRaster(bytesOf(transparent));
    expect(transparentRaster.data[3]).toBe(0);
  });

  it("applies manual privacy blur regions and keeps pixels outside regions intact", async () => {
    const source = makeImage(20, 20, (x, y) =>
      (x + y) % 2 === 0 ? [40, 40, 40, 255] : [210, 210, 210, 255],
    );
    const png = E.encodePng(source);
    const blurred = await outputOf("image_blur_face", {
      bytes: Array.from(png),
      mode: "blur",
      radius: 4,
      regions: JSON.stringify([{ x: 4, y: 4, width: 10, height: 10 }]),
      autoDetect: false,
      format: "png",
      quality: 92,
      background: "#ffffff",
    });
    const raster = await E.decodeRaster(bytesOf(blurred));
    expect(Array.from(raster.data.subarray(0, 4))).toEqual(
      Array.from(source.data.subarray(0, 4)),
    );
    expect(
      Array.from(raster.data.subarray((8 * 20 + 8) * 4, (8 * 20 + 8) * 4 + 4)),
    ).not.toEqual(
      Array.from(source.data.subarray((8 * 20 + 8) * 4, (8 * 20 + 8) * 4 + 4)),
    );
    expect(blurred.regionCount).toBe(1);
    const noRegions = await run("image_blur_face", {
      bytes: Array.from(png),
      mode: "pixelate",
      radius: 8,
      regions: "",
      autoDetect: false,
      format: "png",
      quality: 92,
      background: "#ffffff",
    });
    expect(noRegions.state).toBe("failed");
    expect(noRegions.state === "failed" && noRegions.error.code).toBe(
      "NO_PRIVACY_REGIONS",
    );
  });

  it("uses the local neural models for background, object removal and super-resolution", async () => {
    const source = makeImage(24, 24, (x, y) =>
      x >= 6 && x < 18 && y >= 6 && y < 18
        ? [220, 40, 60, 255]
        : [255, 255, 255, 255],
    );
    const png = E.encodePng(source);
    const removed = await outputOf("image_remove_background", {
      bytes: Array.from(png),
      method: "auto",
    });
    expect(removed.method).toBe("neural-u2netp");
    expect(String(removed.model)).toMatch(/U²-Netp|U2-Netp/u);
    expect((removed.warnings as string[]).join(" ")).toMatch(
      /U²-Netp|neural segmentation/i,
    );
    expect(E.inspectImage(bytesOf(removed)).format).toBe("png");

    const changed = await outputOf("image_change_background", {
      bytes: Array.from(png),
      method: "ai",
      backgroundColor: "#101820",
      color2: "#d3fa72",
      backgroundStyle: "solid",
      gradientDirection: "vertical",
      format: "png",
      quality: 92,
    });
    expect(changed.method).toBe("neural-u2netp+compositing");
    expect(String(changed.model)).toMatch(/U²-Netp|U2-Netp/u);

    const removedObject = await outputOf("image_remove_object", {
      bytes: Array.from(png),
      regions: JSON.stringify([{ x: 6, y: 6, width: 12, height: 12 }]),
      method: "auto",
      format: "png",
      quality: 90,
      background: "#ffffff",
    });
    expect(removedObject.method).toBe("neural-migan");
    expect(String(removedObject.model)).toMatch(/MI-GAN/i);
    expect((removedObject.warnings as string[]).join(" ")).toMatch(
      /MI-GAN|neural inpainting/i,
    );

    const upscaled = await outputOf("image_upscale", {
      bytes: examplePngBytes,
      scale: "2",
      method: "ai",
      sharpen: 0,
      format: "png",
      quality: 92,
      background: "#ffffff",
    });
    expect(upscaled).toMatchObject({
      width: 4,
      height: 4,
      method: "neural-swin2sr",
      aiUsed: true,
    });
    expect(String(upscaled.model)).toMatch(/Swin2SR/i);

    const upscaled3 = await outputOf("image_upscale", {
      bytes: examplePngBytes,
      scale: "3",
      method: "auto",
      sharpen: 0,
      format: "png",
      quality: 92,
      background: "#ffffff",
    });
    expect(upscaled3).toMatchObject({
      width: 6,
      height: 6,
      method: "neural-swin2sr+lanczos3-remainder",
      aiUsed: true,
    });
    expect(String(upscaled3.model)).toMatch(/Swin2SR/i);
    expect((upscaled3.warnings as string[]).join(" ")).toMatch(
      /two-stage|remainder|Lanczos/i,
    );
  }, 180_000);

  it("auto mode falls back to classical with an explicit warning when neural assets are unavailable, while ai mode fails honestly", async () => {
    const source = makeImage(24, 24, (x, y) =>
      x >= 6 && x < 18 && y >= 6 && y < 18
        ? [220, 40, 60, 255]
        : [255, 255, 255, 255],
    );
    const png = E.encodePng(source);
    const previous = process.env.UTILORA_IMAGE_MODELS;
    process.env.UTILORA_IMAGE_MODELS = "/nonexistent-image-models-dir";
    try {
      const fallback = await outputOf("image_remove_background", {
        bytes: Array.from(png),
        method: "auto",
        tolerance: 24,
        feather: 0,
        backgroundColor: "auto",
        edgeConnected: true,
      });
      expect(fallback.method).toBe("classical-border-color-flood");
      expect(fallback.aiUsed).toBe(false);
      expect(fallback.fallback).toBe(true);
      expect((fallback.warnings as string[]).join(" ")).toMatch(
        /unavailable.*fell back|fell back.*classical/i,
      );
      const failed = await run("image_remove_object", {
        bytes: Array.from(png),
        regions: JSON.stringify([{ x: 6, y: 6, width: 8, height: 8 }]),
        method: "ai",
        format: "png",
        quality: 90,
        background: "#ffffff",
      });
      expect(failed.state).toBe("failed");
      if (failed.state === "failed")
        expect(failed.error.code).toBe("AI_MODEL_UNAVAILABLE");
    } finally {
      if (previous === undefined) delete process.env.UTILORA_IMAGE_MODELS;
      else process.env.UTILORA_IMAGE_MODELS = previous;
    }
  }, 60_000);

  it("keeps classical fallback modes explicit and correctly labelled", async () => {
    const source = makeImage(20, 20, (x, y) => [x * 10, y * 10, 128, 255]);
    const png = E.encodePng(source);
    const removed = await outputOf("image_remove_object", {
      bytes: Array.from(png),
      regions: JSON.stringify([{ x: 8, y: 8, width: 4, height: 4 }]),
      iterations: 20,
      method: "classical",
      format: "png",
      quality: 90,
      background: "#ffffff",
    });
    expect(removed.method).toBe("diffusion-relaxation-inpaint");
    expect(String(removed.model)).toMatch(/none|classical/i);
    const upscaled = await outputOf("image_upscale", {
      bytes: examplePngBytes,
      scale: "2",
      sharpen: 20,
      method: "classical",
      format: "png",
      quality: 92,
      background: "#ffffff",
    });
    expect(upscaled).toMatchObject({ width: 4, height: 4 });
    expect(upscaled.aiUsed).toBe(false);
    expect(String(upscaled.method)).toMatch(/lanczos3/i);
    expect((upscaled.warnings as string[]).join(" ")).toMatch(
      /Lanczos3.*(no neural|classical)|no neural/i,
    );
  }, 60_000);

  it("views real EXIF/GPS metadata and removes it while preserving orientation", async () => {
    const report = await outputOf("image_inspector", {
      bytes: exampleExifJpegBytes,
    });
    expect((report.exif as Record<string, unknown>).make).toBe("Utilora");
    expect((report.exif as Record<string, unknown>).gps).toMatchObject({
      latitude: 51.5,
      longitude: -0.125,
    });
    expect(report).toMatchObject({ width: 2, height: 2, format: "jpeg" });
    const removed = await outputOf("image_remove_metadata", {
      bytes: exampleExifJpegBytes,
      keepColorProfile: false,
      reencode: false,
      quality: 92,
    });
    expect(removed.method).toBe("lossless-container");
    expect(removed.remaining).toMatchObject({
      exif: false,
      gps: false,
      xmp: false,
      iptc: false,
      icc: false,
      text: false,
      thumbnail: false,
    });
    expect(E.readImageMetadata(bytesOf(removed)).exif.present).toBe(false);
  });

  it("extracts palettes and compares images with real pixel metrics", async () => {
    const palette = await outputOf("image_palette", {
      bytes: examplePngBytes,
      count: 4,
      ignoreTransparent: true,
      alphaThreshold: 16,
    });
    const colors = palette.palette as { hex: string; percentage: number }[];
    expect(colors.length).toBeGreaterThan(0);
    expect(String(palette.css)).toContain("--palette-1");
    expect(String(palette.json)).toContain("colors");
    const same = await outputOf("image_compare", {
      files: [
        { name: "a.png", bytes: examplePngBytes },
        { name: "b.png", bytes: examplePngBytes },
      ],
      threshold: 0,
    });
    expect(same.exactPixelMatch).toBe(true);
    expect(same.changedPixels).toBe(0);
    expect(same.similarityPercent).toBe(100);
    const different = await outputOf("image_compare", {
      files: [
        { name: "a.png", bytes: examplePngBytes },
        { name: "b.jpg", bytes: exampleJpegBytes },
      ],
      threshold: 16,
    });
    expect(different.exactPixelMatch).toBe(false);
    expect(E.inspectImage(bytesOf(different)).format).toBe("png");
    const ocr = await outputOf("image_ocr", {
      bytes: (await import("../packages/tool-registry/fixtures.ts"))
        .exampleOcrPngBytes,
      language: "eng",
      preprocess: "grayscale",
      detectOrientation: false,
    });
    expect(String(ocr.text)).toMatch(/UTILORA OCR/i);
    expect(ocr.languageName).toContain("English");
    expect(ocr.osd).toMatchObject({ requested: false, available: false });
  });

  it("extracts Spanish text through the canonical OCR tool contract", async () => {
    const surface = await E.createDrawCanvas(1000, 260, "node");
    const ctx = surface.context;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 1000, 260);
    ctx.fillStyle = "#111111";
    ctx.font = "bold 48px Arial";
    ctx.fillText("HOLA MUNDO", 48, 90);
    ctx.fillText("TEXTO EN ESPANOL", 48, 175);
    const image = ctx.getImageData(0, 0, 1000, 260);
    const png = await E.encodeRaster(
      {
        width: 1000,
        height: 260,
        data: new Uint8ClampedArray(image.data),
      },
      { format: "png" },
    );
    const ocr = await outputOf("image_ocr", {
      bytes: png,
      language: "spa",
      preprocess: "grayscale",
      detectOrientation: false,
    });
    expect(ocr.language).toBe("spa");
    expect(String(ocr.text)).toMatch(/HOLA|MUNDO|ESPANOL/i);
    expect(ocr.languageName).toContain("Spanish");
    const invalid = await run("image_ocr", {
      bytes: png,
      language: "xx",
      preprocess: "grayscale",
      detectOrientation: false,
    });
    expect(invalid.state).toBe("failed");
    if (invalid.state === "failed")
      expect(invalid.error.code).toBe("INVALID_INPUT");
  }, 90_000);
});

describe("Phase 4 creative and social tools", () => {
  it("creates collages, combined images, split grids, Instagram grids, memes and watermarks", async () => {
    const collage = await outputOf("photo_collage", {
      files: [
        { name: "a.png", bytes: examplePngBytes },
        {
          name: "b.png",
          bytes: (await import("../packages/tool-registry/fixtures.ts"))
            .examplePngAltBytes,
        },
      ],
      layout: "2-horizontal",
      width: 160,
      height: 90,
      spacingPx: 6,
      outerMarginPx: 6,
      backgroundColor: "#ffffff",
      cornerRadiusPx: 6,
      fit: "cover",
      format: "png",
      quality: 90,
    });
    expect(collage).toMatchObject({ width: 160, height: 90 });
    const combined = await outputOf("image_combine", {
      files: [
        { name: "a.png", bytes: examplePngBytes },
        { name: "b.png", bytes: examplePngBytes },
      ],
      direction: "horizontal",
      columns: 2,
      gapPx: 4,
      backgroundColor: "#ffffff",
      matchSize: true,
      thicknessPx: 0,
      align: "center",
      format: "png",
      quality: 90,
    });
    expect(combined).toMatchObject({ width: 8, height: 2 });
    const split = await outputOf("image_split_grid", {
      bytes: examplePngBytes,
      columns: 2,
      rows: 2,
      overlapPx: 0,
      trimPx: 0,
      format: "png",
      quality: 92,
    });
    expect(split.tileCount).toBe(4);
    expect(inspectZip(bytesOf(split)).valid).toBe(true);
    const instagram = await outputOf("instagram_grid", {
      bytes: examplePngBytes,
      layout: "2x1",
      tileSize: 64,
      format: "png",
      quality: 92,
    });
    expect(instagram.tileCount).toBe(2);
    expect(inspectZip(bytesOf(instagram)).valid).toBe(true);
    const meme = await outputOf("meme_generator", {
      bytes: examplePngBytes,
      topText: "TOP TEXT",
      bottomText: "BOTTOM TEXT",
      format: "png",
      quality: 90,
    });
    expect(E.inspectImage(bytesOf(meme)).format).toBe("png");
    const watermarked = await outputOf("image_watermark", {
      bytes: examplePngBytes,
      text: "UTILORA",
      tile: true,
      opacity: 0.5,
      format: "png",
      quality: 90,
    });
    expect(E.inspectImage(bytesOf(watermarked)).width).toBe(2);
  });

  it("formats passport photos and print sheets from verified presets", async () => {
    const photo = await outputOf("passport_photo", {
      bytes: examplePngBytes,
      preset: "us-passport",
      dpi: "300",
      outputMode: "photo",
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      backgroundMode: "solid",
      removeBackground: false,
      backgroundColor: "#ffffff",
      format: "jpeg",
      quality: 92,
      sheetSize: "4x6",
      copies: 0,
    });
    expect(photo).toMatchObject({
      width: 600,
      height: 600,
      format: "jpeg",
      dpi: 300,
    });
    expect(String(photo.presetSource)).toContain("travel.state.gov");
    const sheet = await outputOf("passport_photo", {
      bytes: examplePngBytes,
      preset: "us-passport",
      dpi: "300",
      outputMode: "sheet",
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      backgroundMode: "solid",
      removeBackground: false,
      backgroundColor: "#ffffff",
      format: "jpeg",
      quality: 92,
      sheetSize: "4x6",
      copies: 2,
    });
    expect(sheet).toMatchObject({ width: 1200, height: 1800, copiesPlaced: 2 });
  });

  it("resizes social presets, creates thumbnails, profile pictures and favicon packages", async () => {
    const social = await outputOf("social_media_resizer", {
      files: [{ name: "photo.png", bytes: examplePngBytes }],
      preset: "youtube-thumbnail-hd",
      customWidth: 64,
      customHeight: 64,
      fit: "cover",
      background: "#ffffff",
      format: "jpeg",
      quality: 85,
    });
    expect(social).toMatchObject({
      width: 1280,
      height: 720,
      presetWidth: 1280,
      presetHeight: 720,
    });
    const multi = await outputOf("social_media_resizer", {
      files: [
        { name: "a.png", bytes: examplePngBytes },
        { name: "b.png", bytes: examplePngBytes },
      ],
      preset: "custom",
      customWidth: 64,
      customHeight: 64,
      fit: "cover",
      background: "#ffffff",
      format: "png",
      quality: 85,
    });
    expect(multi.entryCount).toBe(2);
    expect(inspectZip(bytesOf(multi)).valid).toBe(true);
    const thumb = await outputOf("youtube_thumbnail", {
      bytes: examplePngBytes,
      title: "Build faster with Utilora",
      subtitle: "Local image tools",
      badgeText: "NEW",
      layout: "left",
      accent: "lime",
      overlayOpacity: 0.45,
      titleSizePercent: 11.5,
      textColor: "#ffffff",
      format: "jpeg",
      quality: 88,
    });
    expect(thumb).toMatchObject({ width: 1280, height: 720 });
    const profile = await outputOf("profile_picture", {
      bytes: examplePngBytes,
      size: "256",
      shape: "circle",
      zoom: 1,
      offsetX: 0,
      offsetY: 0,
      backgroundColor: "#d3fa72",
      transparentBackground: true,
      cornerRadiusPercent: 22,
      borderWidth: 0,
      borderColor: "#ffffff",
      format: "png",
      quality: 92,
    });
    expect(profile).toMatchObject({ width: 256, height: 256 });
    const favicon = await outputOf("favicon_generator", {
      bytes: examplePngBytes,
      paddingPercent: 0,
      backgroundColor: "transparent",
    });
    expect(favicon.format).toBe("zip");
    expect(favicon.icoEntries).toHaveLength(4);
    expect(inspectZip(bytesOf(favicon)).valid).toBe(true);
  });

  it("supports structured fileId inputs and reference outputs for a new image tool", async () => {
    const files = new Map<
      string,
      { bytes: Uint8Array; name: string; mime: string; format: string }
    >();
    let counter = 0;
    const filesApi = {
      preferReferences: true,
      async readFile(id: string) {
        const record = files.get(id);
        if (!record) throw new Error("missing");
        return record.bytes;
      },
      async writeFile(
        bytes: Uint8Array,
        meta: { name: string; mime?: string },
      ) {
        const fileId = `tmp_image_ref_${++counter}`;
        const detected = E.inspectImage(bytes);
        files.set(fileId, {
          bytes,
          name: meta.name,
          mime: meta.mime ?? detected.mime,
          format: detected.format,
        });
        return {
          fileId,
          name: meta.name,
          mime: detected.mime,
          size: bytes.length,
          format: detected.format,
        };
      },
    };
    files.set("tmp_image_input_1", {
      bytes: Uint8Array.from(exampleExifJpegBytes),
      name: "photo.jpg",
      mime: "image/jpeg",
      format: "jpeg",
    });
    const result = await execute(
      "image_remove_metadata",
      {
        fileId: "tmp_image_input_1",
        keepColorProfile: false,
        reencode: false,
        quality: 92,
      },
      { environment: "node", randomUUID, files: filesApi },
    );
    expect(result.state).toBe("completed");
    if (result.state !== "completed") return;
    const output = result.output as { fileId: string; size: number };
    expect(typeof output.fileId).toBe("string");
    expect(files.has(output.fileId)).toBe(true);
    expect(
      E.readImageMetadata(files.get(output.fileId)!.bytes).exif.present,
    ).toBe(false);
  });
});
