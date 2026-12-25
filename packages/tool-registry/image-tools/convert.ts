import { z } from "../zod-setup.ts";
import type { ToolDefinition } from "../index.ts";
import {
  field,
  mimeForFormat,
  safeOutName,
  toolError,
  type ImageHelpers,
} from "./helpers.ts";

const OUTPUT_FORMATS = ["png", "jpeg", "webp", "avif", "bmp", "gif"] as const;

export function createConvertTools(h: ImageHelpers): ToolDefinition[] {
  const { kit } = h;
  const f = kit.fixtures;

  const convert = async (
    args: Parameters<
      NonNullable<Parameters<typeof h.defineSingle>[0]["run"]>
    >[0],
    to: string,
    options: {
      quality?: number;
      background?: string;
      fallbackName?: string;
      outputName?: unknown;
      targetWidth?: number;
      targetHeight?: number;
      width?: number;
      height?: number;
      extra?: Record<string, unknown>;
    } = {},
  ) => {
    const { bytes, info, ctx, engine } = args;
    const decoded = await engine.decodeRaster(bytes, {
      environment: ctx.environment,
      signal: ctx.signal,
      targetWidth: options.targetWidth,
      targetHeight: options.targetHeight,
      progress: (value) => ctx.progress(value * 0.45),
    });
    ctx.progress(0.55);
    const background = engine.colorToRgb(options.background ?? "#ffffff");
    const outBytes = await engine.encodeRaster(decoded, {
      format: to as "png" | "jpeg" | "webp" | "avif" | "bmp" | "gif",
      quality: options.quality ?? 90,
      background,
      environment: ctx.environment,
      signal: ctx.signal,
    });
    ctx.progress(1);
    return {
      bytes: outBytes,
      filename: safeOutName(
        typeof options.outputName === "string" ? options.outputName : undefined,
        options.fallbackName ?? "converted-image",
        to,
      ),
      format: to,
      mime: mimeForFormat(to),
      width: decoded.width,
      height: decoded.height,
      extra: {
        originalFormat: info.format,
        ...(options.extra ?? {}),
      },
    };
  };

  const convertHeic = async (
    args: Parameters<
      NonNullable<Parameters<typeof h.defineSingle>[0]["run"]>
    >[0],
    to: "jpeg" | "png",
    options: {
      quality?: number;
      background?: string;
      fallbackName?: string;
      outputName?: unknown;
    } = {},
  ) => {
    const { bytes, info, ctx, engine } = args;
    ctx.progress(0.05);
    const decoded = await engine.decodeHeic(bytes, {
      environment: ctx.environment === "node" ? "node" : "browser",
      signal: ctx.signal,
      progress: (value) => ctx.progress(0.05 + value * 0.55),
    });
    ctx.progress(0.65);
    const background = engine.colorToRgb(options.background ?? "#ffffff");
    const outBytes = await engine.encodeRaster(decoded.image, {
      format: to,
      quality: options.quality ?? 90,
      background,
      environment: ctx.environment,
      signal: ctx.signal,
    });
    ctx.progress(1);
    return {
      bytes: outBytes,
      filename: safeOutName(
        typeof options.outputName === "string" ? options.outputName : undefined,
        options.fallbackName ?? "heic-converted",
        to,
      ),
      format: to,
      mime: mimeForFormat(to),
      width: decoded.width,
      height: decoded.height,
      extra: {
        originalFormat: info.format,
        method: decoded.method,
        decoder: decoded.decoder,
        orientationApplied: decoded.orientationApplied,
        sourceWidth: decoded.sourceWidth,
        sourceHeight: decoded.sourceHeight,
        warnings: decoded.warnings,
      },
    };
  };

  const heicExtras = {
    originalFormat: z.string().optional(),
    method: z.string().optional(),
    decoder: z.string().optional(),
    orientationApplied: z.boolean().optional(),
    sourceWidth: z.number().int().positive().optional(),
    sourceHeight: z.number().int().positive().optional(),
  };

  const tools: ToolDefinition[] = [
    h.defineSingle({
      id: "image_converter",
      name: "Universal image converter",
      slug: "convert",
      description:
        "Convert PNG, JPG, WebP, AVIF, GIF, BMP, TIFF, ICO and sanitized SVG images between PNG, JPG, WebP, AVIF, BMP and GIF with real decoding and encoding.",
      topics: ["convert"],
      inputShape: {
        format: z.enum(OUTPUT_FORMATS).default("jpeg"),
        quality: z.number().int().min(1).max(100).default(88),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        format: "jpeg",
        quality: 90,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("format", "Output format", "select", OUTPUT_FORMATS),
        field("quality", "Quality (1–100)", "number"),
        field("background", "Background for non-transparent output"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convert(
          { input: input as Record<string, unknown>, ...args },
          String(input.format),
          {
            quality: Number(input.quality),
            background: String(input.background),
            fallbackName: "converted-image",
            outputName: input.outputName,
          },
        ),
      workerSafe: true,
      timeoutMs: 45_000,
      notes: [
        "Animated GIF/WebP/TIFF inputs are converted from their first frame only; animation is not silently carried into static formats.",
        "Transparency is preserved in PNG/WebP/AVIF/GIF. JPEG flattens transparency against the chosen background color.",
        "Metadata is not preserved after re-encoding; use Remove Image Metadata explicitly when privacy matters.",
      ],
    }),
    h.defineSingle({
      id: "jpg_to_png",
      name: "JPG to PNG converter",
      slug: "jpg-to-png",
      description:
        "Convert a JPG/JPEG photo to a lossless PNG while preserving dimensions and applying EXIF orientation.",
      topics: ["convert"],
      inputShape: {
        outputName: z.string().max(100).optional(),
      },
      outputExtras: { originalFormat: z.string().optional() },
      expectedFormats: ["jpeg"],
      example: { bytes: f.exampleJpegBytes },
      fields: [
        field("bytes", "JPG image", "file"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convert({ input: input as Record<string, unknown>, ...args }, "png", {
          fallbackName: "image",
          outputName: input.outputName,
        }),
      filenameBase: "image",
      notes: [
        "JPEG pixels are decoded once and written as lossless PNG; no EXIF metadata is copied.",
      ],
    }),
    h.defineSingle({
      id: "png_to_jpg",
      name: "PNG to JPG converter",
      slug: "png-to-jpg",
      description:
        "Convert a PNG image to JPG with adjustable quality and a chosen background color for transparent areas.",
      topics: ["convert"],
      inputShape: {
        quality: z.number().int().min(1).max(100).default(90),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: { originalFormat: z.string().optional() },
      expectedFormats: ["png"],
      example: {
        bytes: f.examplePngBytes,
        quality: 90,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "PNG image", "file"),
        field("quality", "JPG quality (1–100)", "number"),
        field("background", "Transparent background color"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convert({ input: input as Record<string, unknown>, ...args }, "jpeg", {
          quality: Number(input.quality),
          background: String(input.background),
          fallbackName: "image",
          outputName: input.outputName,
        }),
      notes: [
        "Transparent PNG pixels are flattened against the selected background color before JPEG encoding.",
      ],
    }),
    h.defineSingle({
      id: "webp_to_jpg",
      name: "WebP to JPG converter",
      slug: "webp-to-jpg",
      description:
        "Convert WebP images to JPG with quality control and background flattening for transparent areas.",
      topics: ["convert"],
      inputShape: {
        quality: z.number().int().min(1).max(100).default(90),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: { originalFormat: z.string().optional() },
      expectedFormats: ["webp"],
      example: {
        bytes: f.exampleWebpBytes,
        quality: 90,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "WebP image", "file"),
        field("quality", "JPG quality (1–100)", "number"),
        field("background", "Transparent background color"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convert({ input: input as Record<string, unknown>, ...args }, "jpeg", {
          quality: Number(input.quality),
          background: String(input.background),
          fallbackName: "image",
          outputName: input.outputName,
        }),
    }),
    h.defineSingle({
      id: "webp_to_png",
      name: "WebP to PNG converter",
      slug: "webp-to-png",
      description:
        "Convert WebP images to lossless PNG and keep transparency intact.",
      topics: ["convert"],
      inputShape: {
        outputName: z.string().max(100).optional(),
      },
      outputExtras: { originalFormat: z.string().optional() },
      expectedFormats: ["webp"],
      example: { bytes: f.exampleWebpBytes },
      fields: [
        field("bytes", "WebP image", "file"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convert({ input: input as Record<string, unknown>, ...args }, "png", {
          fallbackName: "image",
          outputName: input.outputName,
        }),
    }),
    h.defineSingle({
      id: "jpg_to_webp",
      name: "JPG to WebP converter",
      slug: "jpg-to-webp",
      description:
        "Convert JPG photos to modern WebP images with adjustable quality and typically smaller file sizes.",
      topics: ["convert"],
      inputShape: {
        quality: z.number().int().min(1).max(100).default(82),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: { originalFormat: z.string().optional() },
      expectedFormats: ["jpeg"],
      example: { bytes: f.exampleJpegBytes, quality: 82 },
      fields: [
        field("bytes", "JPG image", "file"),
        field("quality", "WebP quality (1–100)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convert({ input: input as Record<string, unknown>, ...args }, "webp", {
          quality: Number(input.quality),
          fallbackName: "image",
          outputName: input.outputName,
        }),
      notes: [
        "WebP encoding uses browser Canvas or Node Canvas; Workers without Canvas are unsupported.",
      ],
    }),
    h.defineSingle({
      id: "png_to_webp",
      name: "PNG to WebP converter",
      slug: "png-to-webp",
      description:
        "Convert PNG images to WebP with transparency preserved and adjustable quality.",
      topics: ["convert"],
      inputShape: {
        quality: z.number().int().min(1).max(100).default(85),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: { originalFormat: z.string().optional() },
      expectedFormats: ["png"],
      example: { bytes: f.examplePngBytes, quality: 85 },
      fields: [
        field("bytes", "PNG image", "file"),
        field("quality", "WebP quality (1–100)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convert({ input: input as Record<string, unknown>, ...args }, "webp", {
          quality: Number(input.quality),
          fallbackName: "image",
          outputName: input.outputName,
        }),
    }),
    h.defineSingle({
      id: "avif_to_jpg",
      name: "AVIF to JPG converter",
      slug: "avif-to-jpg",
      description:
        "Decode an AVIF image and convert it to a widely compatible JPG with quality and background controls.",
      topics: ["convert"],
      inputShape: {
        quality: z.number().int().min(1).max(100).default(90),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: { originalFormat: z.string().optional() },
      expectedFormats: ["avif"],
      example: {
        bytes: f.exampleAvifBytes,
        quality: 90,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "AVIF image", "file"),
        field("quality", "JPG quality (1–100)", "number"),
        field("background", "Transparent background color"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convert({ input: input as Record<string, unknown>, ...args }, "jpeg", {
          quality: Number(input.quality),
          background: String(input.background),
          fallbackName: "image",
          outputName: input.outputName,
        }),
      notes: [
        "AVIF decoding uses browser Canvas/Skia or Node Skia; browsers without AVIF decoding return a clear error.",
      ],
    }),
    h.defineSingle({
      id: "avif_to_png",
      name: "AVIF to PNG converter",
      slug: "avif-to-png",
      description:
        "Convert AVIF images to lossless PNG with alpha transparency preserved.",
      topics: ["convert"],
      inputShape: {
        outputName: z.string().max(100).optional(),
      },
      outputExtras: { originalFormat: z.string().optional() },
      expectedFormats: ["avif"],
      example: { bytes: f.exampleAvifBytes },
      fields: [
        field("bytes", "AVIF image", "file"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convert({ input: input as Record<string, unknown>, ...args }, "png", {
          fallbackName: "image",
          outputName: input.outputName,
        }),
    }),
    h.defineSingle({
      id: "jpg_to_avif",
      name: "JPG to AVIF converter",
      slug: "jpg-to-avif",
      description:
        "Encode JPG photos as AVIF for modern compression, using browser WASM or Node Skia encoders.",
      topics: ["convert"],
      inputShape: {
        quality: z.number().int().min(1).max(100).default(55),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: { originalFormat: z.string().optional() },
      expectedFormats: ["jpeg"],
      example: { bytes: f.exampleJpegBytes, quality: 55 },
      fields: [
        field("bytes", "JPG image", "file"),
        field("quality", "AVIF quality (1–100)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convert({ input: input as Record<string, unknown>, ...args }, "avif", {
          quality: Number(input.quality),
          fallbackName: "image",
          outputName: input.outputName,
        }),
      timeoutMs: 90_000,
      notes: [
        "AVIF encoding loads a ~3.3 MB WASM encoder lazily in browsers or uses Node Skia; it is not loaded until you convert to AVIF.",
      ],
    }),
    h.defineSingle({
      id: "png_to_avif",
      name: "PNG to AVIF converter",
      slug: "png-to-avif",
      description:
        "Convert PNG images to AVIF with transparency support and adjustable quality.",
      topics: ["convert"],
      inputShape: {
        quality: z.number().int().min(1).max(100).default(55),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: { originalFormat: z.string().optional() },
      expectedFormats: ["png"],
      example: { bytes: f.examplePngBytes, quality: 55 },
      fields: [
        field("bytes", "PNG image", "file"),
        field("quality", "AVIF quality (1–100)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convert({ input: input as Record<string, unknown>, ...args }, "avif", {
          quality: Number(input.quality),
          fallbackName: "image",
          outputName: input.outputName,
        }),
      timeoutMs: 90_000,
    }),
    h.defineSingle({
      id: "svg_to_png",
      name: "SVG to PNG converter",
      slug: "svg-to-png",
      description:
        "Safely rasterize sanitized SVG artwork to transparent PNG at its intrinsic or custom pixel dimensions.",
      topics: ["convert"],
      inputShape: {
        width: z.number().int().min(0).max(8000).default(0),
        height: z.number().int().min(0).max(8000).default(0),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: { originalFormat: z.string().optional() },
      expectedFormats: ["svg"],
      example: { bytes: f.exampleSvgBytes, width: 128, height: 128 },
      fields: [
        field("bytes", "SVG image", "file"),
        field("width", "Output width (px, 0 = intrinsic)", "number"),
        field("height", "Output height (px, 0 = intrinsic)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convert({ input: input as Record<string, unknown>, ...args }, "png", {
          targetWidth: Number(input.width) || undefined,
          targetHeight: Number(input.height) || undefined,
          fallbackName: "image",
          outputName: input.outputName,
        }),
      notes: [
        "SVG is sanitized before rasterization: scripts, event handlers, foreignObject, external references and CSS url()/@import are rejected.",
        "Filter effects, web fonts and advanced CSS may render differently between browsers and Node Skia.",
      ],
    }),
    h.defineSingle({
      id: "svg_to_jpg",
      name: "SVG to JPG converter",
      slug: "svg-to-jpg",
      description:
        "Rasterize sanitized SVG artwork onto a solid background and export as JPG.",
      topics: ["convert"],
      inputShape: {
        width: z.number().int().min(0).max(8000).default(0),
        height: z.number().int().min(0).max(8000).default(0),
        quality: z.number().int().min(1).max(100).default(90),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: { originalFormat: z.string().optional() },
      expectedFormats: ["svg"],
      example: {
        bytes: f.exampleSvgBytes,
        width: 128,
        height: 128,
        quality: 90,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "SVG image", "file"),
        field("width", "Output width (px, 0 = intrinsic)", "number"),
        field("height", "Output height (px, 0 = intrinsic)", "number"),
        field("quality", "JPG quality (1–100)", "number"),
        field("background", "Background color"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convert({ input: input as Record<string, unknown>, ...args }, "jpeg", {
          quality: Number(input.quality),
          background: String(input.background),
          targetWidth: Number(input.width) || undefined,
          targetHeight: Number(input.height) || undefined,
          fallbackName: "image",
          outputName: input.outputName,
        }),
    }),
    h.defineSingle({
      id: "tiff_to_jpg",
      name: "TIFF to JPG converter",
      slug: "tiff-to-jpg",
      description:
        "Decode TIFF images (first page) and convert them to JPG with adjustable quality and background.",
      topics: ["convert"],
      inputShape: {
        quality: z.number().int().min(1).max(100).default(90),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        originalFormat: z.string().optional(),
        sourcePages: z.number().optional(),
      },
      expectedFormats: ["tiff"],
      example: {
        bytes: f.exampleTiffBytes,
        quality: 90,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "TIFF image", "file"),
        field("quality", "JPG quality (1–100)", "number"),
        field("background", "Background color"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ...args }) => {
        const pages = await args.engine.countTiffPages(args.bytes);
        const result = await convert(
          { input: input as Record<string, unknown>, ...args },
          "jpeg",
          {
            quality: Number(input.quality),
            background: String(input.background),
            fallbackName: "image",
            outputName: input.outputName,
            extra: {
              sourcePages: pages,
              ...(pages > 1
                ? {
                    warnings: [
                      `This TIFF has ${pages} pages; only the first page was converted.`,
                    ],
                  }
                : {}),
            },
          },
        );
        return result;
      },
      notes: [
        "Multi-page TIFF files are reported and the first page is converted; other pages are not silently flattened.",
      ],
    }),
    h.defineSingle({
      id: "tiff_to_png",
      name: "TIFF to PNG converter",
      slug: "tiff-to-png",
      description:
        "Convert TIFF images to lossless PNG using the UTIF decoder, reporting multi-page TIFF inputs.",
      topics: ["convert"],
      inputShape: {
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        originalFormat: z.string().optional(),
        sourcePages: z.number().optional(),
      },
      expectedFormats: ["tiff"],
      example: { bytes: f.exampleTiffBytes },
      fields: [
        field("bytes", "TIFF image", "file"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ...args }) => {
        const pages = await args.engine.countTiffPages(args.bytes);
        return convert(
          { input: input as Record<string, unknown>, ...args },
          "png",
          {
            fallbackName: "image",
            outputName: input.outputName,
            extra: {
              sourcePages: pages,
              ...(pages > 1
                ? {
                    warnings: [
                      `This TIFF has ${pages} pages; only the first page was written to PNG.`,
                    ],
                  }
                : {}),
            },
          },
        );
      },
    }),
    h.defineSingle({
      id: "bmp_to_png",
      name: "BMP to PNG converter",
      slug: "bmp-to-png",
      description:
        "Convert uncompressed BMP bitmaps to lossless PNG with exact pixel dimensions.",
      topics: ["convert"],
      inputShape: {
        outputName: z.string().max(100).optional(),
      },
      outputExtras: { originalFormat: z.string().optional() },
      expectedFormats: ["bmp"],
      example: { bytes: f.exampleBmpBytes },
      fields: [
        field("bytes", "BMP image", "file"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convert({ input: input as Record<string, unknown>, ...args }, "png", {
          fallbackName: "image",
          outputName: input.outputName,
        }),
    }),
    h.defineSingle({
      id: "heic_to_jpg",
      name: "HEIC to JPG converter",
      slug: "heic-to-jpg",
      description:
        "Decode iPhone HEIC/HEIF photos locally with libheif WebAssembly and convert them to JPG with adjustable quality and background color.",
      topics: ["convert"],
      inputShape: {
        quality: z.number().int().min(1).max(100).default(90),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: heicExtras,
      expectedFormats: ["heic"],
      example: {
        bytes: f.exampleHeicBytes,
        quality: 90,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "HEIC/HEIF image", "file"),
        field("quality", "JPG quality (1–100)", "number"),
        field("background", "Transparent background color"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convertHeic(
          { input: input as Record<string, unknown>, ...args },
          "jpeg",
          {
            quality: Number(input.quality),
            background: String(input.background),
            fallbackName: "heic-converted",
            outputName: input.outputName,
          },
        ),
      timeoutMs: 60_000,
      processingOverrides: { wasm: true },
      notes: [
        "HEIC decoding uses libheif 1.23.7 + libde265 1.1.3 WebAssembly (LGPL-3.0; see /heic licenses) loaded lazily from same-origin assets. No upload occurs.",
        "Primary image only; animated/multi-image HEIC containers decode the primary still. HDR gain maps are reported but output uses the SDR base layer (no HDR tone mapping).",
        "TIFF/JPEG-style EXIF orientation is applied; output has no copied metadata. Available in browser and Node/local MCP/CLI — not in Workers or remote API/MCP.",
      ],
    }),
    h.defineSingle({
      id: "heic_to_png",
      name: "HEIC to PNG converter",
      slug: "heic-to-png",
      description:
        "Decode iPhone HEIC/HEIF photos locally with libheif WebAssembly and export lossless PNG with transparency preserved when present.",
      topics: ["convert"],
      inputShape: {
        outputName: z.string().max(100).optional(),
      },
      outputExtras: heicExtras,
      expectedFormats: ["heic"],
      example: { bytes: f.exampleHeicBytes },
      fields: [
        field("bytes", "HEIC/HEIF image", "file"),
        field("outputName", "Output filename (optional)"),
      ],
      run: ({ input, ...args }) =>
        convertHeic(
          { input: input as Record<string, unknown>, ...args },
          "png",
          {
            fallbackName: "heic-converted",
            outputName: input.outputName,
          },
        ),
      timeoutMs: 60_000,
      processingOverrides: { wasm: true },
      notes: [
        "HEIC decoding uses libheif 1.23.7 + libde265 1.1.3 WebAssembly (LGPL-3.0; see /heic licenses) loaded lazily from same-origin assets. No upload occurs.",
        "Primary image only; HDR gain maps are reported but PNG uses the SDR base layer (no HDR tone mapping).",
        "Output is real lossless PNG without copied metadata. Available in browser and Node/local MCP/CLI — not in Workers or remote API/MCP.",
      ],
    }),
    h.defineSingle({
      id: "image_to_ico",
      name: "Image to ICO converter",
      slug: "image-to-ico",
      description:
        "Create a genuine multi-resolution ICO favicon from an image by cropping square and encoding PNG-compressed icon entries.",
      topics: ["convert"],
      inputShape: {
        sizes: z.string().max(80).default("16,32,48,64"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        originalFormat: z.string().optional(),
        entryCount: z.number().int().positive().optional(),
        iconSizes: z.array(z.number().int().positive()).optional(),
      },
      example: { bytes: f.examplePngBytes, sizes: "16,32,48,64" },
      fields: [
        field("bytes", "Source image", "file"),
        field("sizes", "ICO sizes in px (comma separated, 1–256)"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const sizes = String(input.sizes ?? "16,32,48,64")
          .split(/[,\s]+/)
          .filter(Boolean)
          .map((value) => Number(value));
        const unique = [...new Set(sizes)].sort((a, b) => a - b);
        if (
          !unique.length ||
          unique.length > 8 ||
          unique.some(
            (size) => !Number.isInteger(size) || size < 1 || size > 256,
          )
        )
          throw toolError(
            "INVALID_INPUT",
            "Provide up to 8 whole-number ICO sizes between 1 and 256 pixels.",
          );
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const square = engine.cropToAspectRatio(raster, 1, 1);
        const entries = [];
        for (const size of unique) {
          ctx.progress(0.2 + (unique.indexOf(size) / unique.length) * 0.6);
          const icon = engine.resizeHighQuality(square, {
            width: size,
            height: size,
          });
          const png = await engine.encodeRaster(icon, {
            format: "png",
            environment: ctx.environment,
            signal: ctx.signal,
          });
          entries.push({ size, pngBytes: png });
        }
        const ico = engine.encodeIco(entries);
        ctx.progress(1);
        const maxSize = unique[unique.length - 1]!;
        return {
          bytes: ico,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "favicon",
            "ico",
          ),
          format: "ico",
          mime: "image/x-icon",
          width: maxSize,
          height: maxSize,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            originalFormat: info.format,
            entryCount: entries.length,
            iconSizes: unique,
          },
        };
      },
      workerSafe: false,
      notes: [
        "ICO entries are PNG-compressed icon images inside a real ICO container with directory offsets — not a renamed PNG.",
      ],
    }),
  ];

  // Non-file output: Base64 data URL
  tools.push(
    kit.define({
      id: "image_to_base64",
      name: "Image to Base64 converter",
      slug: "image-to-base64",
      category: "image",
      description:
        "Encode an image file as a Base64 data URL or raw Base64 string locally without re-encoding pixels.",
      topics: ["convert"],
      platforms: h.platformsLocal,
      environments: h.environmentsLocal,
      timeoutMs: 20_000,
      maxInputBytes: kit.maxLocalFileBytes + 500_000,
      maxOutputBytes: 24_000_000,
      input: h.withFileSource({}),
      output: h.looseOutput(
        z.object({
          dataUrl: z.string(),
          base64: z.string(),
          mime: z.string(),
          format: z.string(),
          filename: z.string(),
          width: z.number().int().positive(),
          height: z.number().int().positive(),
          size: z.number().int().nonnegative(),
          orientation: z.number().int(),
        }),
      ),
      example: { bytes: f.examplePngBytes },
      fields: [field("bytes", "Image file", "file")],
      execute: async (input, ctx) => {
        const bytes = await h.readBytes(input, ctx);
        const engine = await import("@utilora/image-engine");
        const info = engine.inspectImage(bytes);
        ctx.progress(0.5);
        const base64 = engine.bytesToBase64(bytes);
        ctx.progress(1);
        return {
          dataUrl: `data:${info.mime};base64,${base64}`,
          base64,
          mime: info.mime,
          format: info.format,
          filename: `image.${info.format === "jpeg" ? "jpg" : info.format}`,
          width: info.width,
          height: info.height,
          size: info.size,
          orientation: info.orientation,
        };
      },
      processing: {
        ...h.localFile,
        workerCompatible: true,
        complexity: "light",
        notes: [
          "Byte-for-byte Base64 encoding; EXIF metadata present in the original file is preserved in the data URL because pixels are not re-encoded.",
        ],
      },
    }),
  );

  return tools;
}
