import { z } from "../zod-setup.ts";
import type { ToolDefinition } from "../index.ts";
import {
  field,
  mimeForFormat,
  safeOutName,
  toolError,
  type ImageHelpers,
} from "./helpers.ts";

const OUTPUT_CHOICES = ["auto", "png", "jpeg", "webp"] as const;
const FIT = ["stretch", "contain", "cover"] as const;
const ANCHORS = [
  "top-left",
  "top",
  "top-right",
  "left",
  "center",
  "right",
  "bottom-left",
  "bottom",
  "bottom-right",
] as const;

function formatExt(format: string) {
  return format === "jpeg" ? "jpg" : format;
}

function resolveFormat(
  requested: string,
  original: string,
  transparent = false,
): "png" | "jpeg" | "webp" {
  if (requested !== "auto") return requested as "png" | "jpeg" | "webp";
  if (transparent) return "png";
  if (original === "jpeg" || original === "png" || original === "webp")
    return original;
  return "png";
}

function colorOrTransparent(value: string): [number, number, number, number] {
  const raw = value.trim();
  if (!raw || raw.toLowerCase() === "transparent") return [0, 0, 0, 0];
  const hex = raw.replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(hex))
    return [
      parseInt(hex[0]! + hex[0]!, 16),
      parseInt(hex[1]! + hex[1]!, 16),
      parseInt(hex[2]! + hex[2]!, 16),
      255,
    ];
  if (/^[0-9a-f]{6}$/i.test(hex))
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
      255,
    ];
  throw toolError("INVALID_INPUT", "Enter a valid hex color such as #ffffff.");
}

export function createTransformTools(h: ImageHelpers): ToolDefinition[] {
  const { kit } = h;
  const f = kit.fixtures;
  const tools: ToolDefinition[] = [];

  tools.push(
    h.defineSingle({
      id: "image_resizer",
      name: "Image resizer",
      slug: "resize",
      description:
        "Resize PNG, JPG, WebP, AVIF, GIF, BMP, TIFF or SVG images by width, height or scale with stretch, contain and cover fit.",
      topics: ["resize"],
      inputShape: {
        width: z.number().int().min(0).max(12_000).default(0),
        height: z.number().int().min(0).max(12_000).default(0),
        scale: z.number().min(0).max(10).default(0),
        fit: z.enum(FIT).default("stretch"),
        format: z.enum(OUTPUT_CHOICES).default("auto"),
        quality: z.number().int().min(1).max(100).default(90),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      inputRefine: {
        check: (value) =>
          Number(value.width) > 0 ||
          Number(value.height) > 0 ||
          Number(value.scale) > 0,
        message: "Enter a width, height or scale.",
      },
      outputExtras: { originalFormat: z.string().optional() },
      example: {
        bytes: f.examplePngBytes,
        width: 4,
        height: 4,
        scale: 0,
        fit: "stretch",
        format: "auto",
        quality: 90,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("width", "Width px (0 = auto)", "number"),
        field("height", "Height px (0 = auto)", "number"),
        field("scale", "Scale factor (0 = off)", "number"),
        field("fit", "Fit", "select", FIT),
        field("format", "Output format", "select", OUTPUT_CHOICES),
        field("quality", "Quality (1–100)", "number"),
        field("background", "Background for JPEG/contain"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
          progress: (value) => ctx.progress(value * 0.35),
        });
        const resized = engine.resizeHighQuality(raster, {
          width: Number(input.width) || undefined,
          height: Number(input.height) || undefined,
          scale: Number(input.scale) || undefined,
          fit: input.fit as "stretch" | "contain" | "cover",
          lobes: 3,
        });
        const hasTransparency =
          input.fit === "contain" || info.hasAlpha === true;
        const format = resolveFormat(
          String(input.format),
          info.format,
          hasTransparency && input.format === "auto",
        );
        const out = await engine.encodeRaster(resized, {
          format,
          quality: Number(input.quality),
          background: colorOrTransparent(
            String(input.background ?? "#ffffff"),
          ).slice(0, 3) as [number, number, number],
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "resized-image",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: resized.width,
          height: resized.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: { originalFormat: info.format },
        };
      },
      workerSafe: true,
      notes: [
        "Resampling uses Lanczos3 in all environments (deterministic across browser, Node and Workers).",
        "Contain fits inside the target and pads with transparency; cover fills the target and crops the overflow; neither distorts the image.",
        "Resizing changes pixel dimensions only; it does not claim to create missing detail.",
      ],
    }),
  );

  // Enforce the legacy "enter a width, height or scale" refinement.
  const resizer = tools[0]!;
  void resizer;

  const multiEntry = z.object({
    name: z.string(),
    filename: z.string().optional(),
    originalSize: z.number().int().nonnegative().optional(),
    size: z.number().int().nonnegative().optional(),
    width: z.number().int().positive().optional(),
    height: z.number().int().positive().optional(),
    status: z.enum(["completed", "failed"]).optional(),
    error: z.string().optional(),
  });

  tools.push(
    h.defineSingle({
      id: "bulk_image_resizer",
      name: "Bulk image resizer",
      slug: "bulk-resize",
      description:
        "Resize up to 20 images with shared dimensions, fit and format settings and download every result as a ZIP archive.",
      topics: ["resize"],
      filesField: true,
      inputShape: {
        files: z.array(h.multiFileItem).min(1).max(20),
        width: z.number().int().min(0).max(12_000).default(0),
        height: z.number().int().min(0).max(12_000).default(0),
        scale: z.number().min(0).max(10).default(0),
        fit: z.enum(FIT).default("stretch"),
        format: z.enum(OUTPUT_CHOICES).default("auto"),
        quality: z.number().int().min(1).max(100).default(88),
        background: z.string().max(20).default("#ffffff"),
      },
      outputExtras: {
        entryCount: z.number().int().positive().optional(),
        failedCount: z.number().int().nonnegative().optional(),
        entries: z.array(multiEntry).max(20).optional(),
      },
      example: {
        files: [
          { name: "photo-a.png", bytes: f.examplePngBytes },
          { name: "photo-b.jpg", bytes: f.exampleJpegBytes },
        ],
        width: 64,
        height: 64,
        scale: 0,
        fit: "stretch",
        format: "png",
        quality: 88,
        background: "#ffffff",
      },
      fields: [
        field("files", "Images to resize", "file"),
        field("width", "Width px (0 = auto)", "number"),
        field("height", "Height px (0 = auto)", "number"),
        field("scale", "Scale factor (0 = off)", "number"),
        field("fit", "Fit", "select", FIT),
        field("format", "Output format", "select", OUTPUT_CHOICES),
        field("quality", "Quality (1–100)", "number"),
        field("background", "Background for JPEG/contain"),
      ],
      run: async ({ input, ctx, engine }) => {
        if (
          !(Number(input.width) > 0) &&
          !(Number(input.height) > 0) &&
          !(Number(input.scale) > 0)
        )
          throw toolError(
            "INVALID_INPUT",
            "Enter a width, height or scale to resize the batch.",
          );
        const files = await h.readFileList(
          input.files as { name: string; bytes?: unknown; fileId?: string }[],
          ctx,
        );
        const entries: Record<string, unknown>[] = [];
        const outputs: { name: string; bytes: Uint8Array }[] = [];
        let firstMeta: {
          width: number;
          height: number;
          originalWidth: number;
          originalHeight: number;
        } | null = null;
        const background = colorOrTransparent(
          String(input.background ?? "#ffffff"),
        ).slice(0, 3) as [number, number, number];
        for (const [index, file] of files.entries()) {
          try {
            const info = engine.inspectImage(file.bytes);
            const raster = await engine.decodeRaster(file.bytes, {
              environment: ctx.environment,
              signal: ctx.signal,
            });
            const resized = engine.resizeHighQuality(raster, {
              width: Number(input.width) || undefined,
              height: Number(input.height) || undefined,
              scale: Number(input.scale) || undefined,
              fit: input.fit as "stretch" | "contain" | "cover",
              lobes: 3,
            });
            const format = resolveFormat(
              String(input.format),
              info.format,
              input.fit === "contain" && input.format === "auto",
            );
            const encoded = await engine.encodeRaster(resized, {
              format,
              quality: Number(input.quality),
              background,
              environment: ctx.environment,
              signal: ctx.signal,
            });
            const base =
              file.name.replace(/\.[^.]+$/, "") || `image-${index + 1}`;
            const outName = `${base}-resized.${formatExt(format)}`;
            outputs.push({ name: outName, bytes: encoded });
            entries.push({
              name: file.name,
              filename: outName,
              originalSize: file.bytes.length,
              size: encoded.length,
              width: resized.width,
              height: resized.height,
              status: "completed",
            });
            if (!firstMeta)
              firstMeta = {
                width: resized.width,
                height: resized.height,
                originalWidth: info.width,
                originalHeight: info.height,
              };
          } catch (error) {
            entries.push({
              name: file.name,
              status: "failed",
              error:
                error instanceof Error
                  ? error.message
                  : "This file could not be resized.",
            });
          }
          ctx.progress(0.15 + ((index + 1) / files.length) * 0.75);
        }
        if (!outputs.length)
          throw toolError(
            "ALL_FILES_FAILED",
            "No images could be resized with these settings.",
          );
        const zip = await h.zipBytes(outputs);
        ctx.progress(1);
        const meta = firstMeta ?? {
          width: 1,
          height: 1,
          originalWidth: 1,
          originalHeight: 1,
        };
        return {
          bytes: zip,
          filename: "resized-images.zip",
          format: "zip",
          mime: "application/zip",
          ...meta,
          originalSize: files.reduce((sum, file) => sum + file.bytes.length, 0),
          extra: {
            entryCount: outputs.length,
            failedCount: entries.filter((entry) => entry.status === "failed")
              .length,
            entries,
          },
        };
      },
      timeoutMs: 180_000,
      complexity: "heavy",
      notes: [
        "The batch runs sequentially to keep memory bounded, supports partial success and reports every failed file by name.",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "image_cropper",
      name: "Image cropper",
      slug: "crop",
      description:
        "Crop any supported image to an exact pixel rectangle, preserving format where possible and reporting the original and result dimensions.",
      topics: ["crop"],
      inputShape: {
        x: z.number().int().min(0).max(12_000).default(0),
        y: z.number().int().min(0).max(12_000).default(0),
        width: z.number().int().min(1).max(12_000),
        height: z.number().int().min(1).max(12_000),
        format: z.enum(OUTPUT_CHOICES).default("auto"),
        quality: z.number().int().min(1).max(100).default(90),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        originalFormat: z.string().optional(),
        crop: z
          .object({
            x: z.number(),
            y: z.number(),
            width: z.number(),
            height: z.number(),
          })
          .optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        x: 0,
        y: 0,
        width: 1,
        height: 1,
        format: "auto",
        quality: 90,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("x", "Left (px)", "number"),
        field("y", "Top (px)", "number"),
        field("width", "Width (px)", "number"),
        field("height", "Height (px)", "number"),
        field("format", "Output format", "select", OUTPUT_CHOICES),
        field("quality", "Quality (1–100)", "number"),
        field("background", "Background for transparent areas"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const x = Number(input.x);
        const y = Number(input.y);
        const width = Number(input.width);
        const height = Number(input.height);
        if (x + width > info.width || y + height > info.height)
          throw toolError(
            "INVALID_CROP",
            `Crop rectangle (${x}, ${y}, ${width}×${height}) extends beyond the ${info.width}×${info.height} image. Adjust the crop area to stay inside the image.`,
          );
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
          progress: (value) => ctx.progress(value * 0.4),
        });
        const cropped = engine.cropBox(raster, { x, y, width, height });
        const format = resolveFormat(String(input.format), info.format);
        const out = await engine.encodeRaster(cropped, {
          format,
          quality: Number(input.quality),
          background: engine.colorToRgb(String(input.background ?? "#ffffff")),
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "cropped-image",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: cropped.width,
          height: cropped.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            originalFormat: info.format,
            crop: { x, y, width, height },
          },
        };
      },
      workerSafe: true,
      notes: [
        "Crop coordinates are pixels measured from the top-left of the visually oriented image.",
        "Cropping discards pixels outside the rectangle; content outside the crop cannot be recovered from the output.",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "circle_crop",
      name: "Circle image cropper",
      slug: "circle-crop",
      description:
        "Crop an image to a centered square and mask it into a crisp anti-aliased circle with transparency.",
      topics: ["crop"],
      inputShape: {
        diameter: z.number().int().min(0).max(4096).default(0),
        background: z.string().max(20).default("transparent"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        diameter: z.number().int().positive().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        diameter: 64,
        background: "transparent",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("diameter", "Diameter px (0 = largest square)", "number"),
        field("background", "Outside circle color (hex or transparent)"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const circle = engine.circleCropImage(raster, {
          diameter: Number(input.diameter) || 0,
        });
        const backgroundHex = String(input.background ?? "transparent");
        let outputRaster = circle;
        if (backgroundHex.trim().toLowerCase() !== "transparent") {
          const color = engine.colorToRgb(backgroundHex);
          outputRaster = engine.replaceBackground(circle, {
            type: "color",
            color: [color[0], color[1], color[2], 255],
          });
        }
        const out = await engine.encodeRaster(outputRaster, {
          format: "png",
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "circle-image",
            "png",
          ),
          format: "png",
          mime: "image/png",
          width: circle.width,
          height: circle.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            diameter: circle.width,
            originalFormat: info.format,
          },
        };
      },
      notes: [
        "The centered square crop discards side areas outside the square before the circular mask is applied.",
        "PNG output keeps transparency outside the circle for avatars and profile pictures.",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "image_rotate",
      name: "Rotate image",
      slug: "rotate",
      description:
        "Rotate images clockwise by 90, 180 or 270 degrees with exact pixel mapping and transparent corner handling.",
      topics: ["resize"],
      inputShape: {
        degrees: z.enum(["90", "180", "270"]).default("90"),
        format: z.enum(OUTPUT_CHOICES).default("auto"),
        quality: z.number().int().min(1).max(100).default(90),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        degrees: z.number().int().positive().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        degrees: "90",
        format: "auto",
        quality: 90,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("degrees", "Clockwise rotation", "select", ["90", "180", "270"]),
        field("format", "Output format", "select", OUTPUT_CHOICES),
        field("quality", "Quality (1–100)", "number"),
        field("background", "Background for JPEG", "text"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const rotated = engine.rotateImage(raster, Number(input.degrees));
        const format = resolveFormat(String(input.format), info.format);
        const out = await engine.encodeRaster(rotated, {
          format,
          quality: Number(input.quality),
          background: engine.colorToRgb(String(input.background ?? "#ffffff")),
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "rotated-image",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: rotated.width,
          height: rotated.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            degrees: Number(input.degrees),
            originalFormat: info.format,
          },
        };
      },
      workerSafe: true,
    }),
  );

  tools.push(
    h.defineSingle({
      id: "image_flip",
      name: "Flip image",
      slug: "flip",
      description:
        "Mirror an image horizontally or vertically with exact pixel reversal.",
      topics: ["resize"],
      inputShape: {
        direction: z.enum(["horizontal", "vertical"]).default("horizontal"),
        format: z.enum(OUTPUT_CHOICES).default("auto"),
        quality: z.number().int().min(1).max(100).default(90),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        direction: z.enum(["horizontal", "vertical"]).optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        direction: "horizontal",
        format: "auto",
        quality: 90,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("direction", "Flip direction", "select", [
          "horizontal",
          "vertical",
        ]),
        field("format", "Output format", "select", OUTPUT_CHOICES),
        field("quality", "Quality (1–100)", "number"),
        field("background", "Background for JPEG"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const direction = input.direction as "horizontal" | "vertical";
        const flipped = engine.flipImage(raster, direction);
        const format = resolveFormat(String(input.format), info.format);
        const out = await engine.encodeRaster(flipped, {
          format,
          quality: Number(input.quality),
          background: engine.colorToRgb(String(input.background ?? "#ffffff")),
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "flipped-image",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: flipped.width,
          height: flipped.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: { direction, originalFormat: info.format },
        };
      },
      workerSafe: true,
    }),
  );

  const RATIO_PRESETS: Record<string, [number, number]> = {
    "1:1": [1, 1],
    "4:3": [4, 3],
    "3:2": [3, 2],
    "16:9": [16, 9],
    "9:16": [9, 16],
    "4:5": [4, 5],
    "2:3": [2, 3],
    "3:4": [3, 4],
  };
  const ratioChoices = [
    "1:1",
    "4:3",
    "3:2",
    "16:9",
    "9:16",
    "4:5",
    "2:3",
    "3:4",
    "custom",
  ] as const;

  tools.push(
    h.defineSingle({
      id: "image_aspect_ratio",
      name: "Change image aspect ratio",
      slug: "aspect-ratio",
      description:
        "Reframe an image to 1:1, 4:3, 3:2, 16:9, 9:16, 4:5, 2:3, 3:4 or a custom ratio by center-cropping or padding.",
      topics: ["resize", "crop"],
      inputShape: {
        ratio: z.enum(ratioChoices).default("16:9"),
        ratioWidth: z.number().min(0.1).max(100).default(16),
        ratioHeight: z.number().min(0.1).max(100).default(9),
        mode: z.enum(["crop", "pad"]).default("crop"),
        background: z.string().max(20).default("#ffffff"),
        format: z.enum(OUTPUT_CHOICES).default("auto"),
        quality: z.number().int().min(1).max(100).default(90),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        ratio: z.string().optional(),
        mode: z.enum(["crop", "pad"]).optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        ratio: "16:9",
        ratioWidth: 16,
        ratioHeight: 9,
        mode: "pad",
        background: "#ffffff",
        format: "png",
        quality: 90,
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("ratio", "Aspect ratio", "select", ratioChoices),
        field("ratioWidth", "Custom ratio width", "number"),
        field("ratioHeight", "Custom ratio height", "number"),
        field("mode", "Mode (crop cuts edges, pad adds space)", "select", [
          "crop",
          "pad",
        ]),
        field("background", "Padding color"),
        field("format", "Output format", "select", OUTPUT_CHOICES),
        field("quality", "Quality (1–100)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const ratioKey = String(input.ratio);
        let rw: number;
        let rh: number;
        if (ratioKey === "custom") {
          rw = Number(input.ratioWidth);
          rh = Number(input.ratioHeight);
        } else {
          [rw, rh] = RATIO_PRESETS[ratioKey] ?? [16, 9];
        }
        if (!(rw > 0) || !(rh > 0))
          throw toolError(
            "INVALID_INPUT",
            "Aspect ratio values must be positive.",
          );
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        let outputRaster;
        if (input.mode === "pad") {
          const target = rw / rh;
          const sourceRatio = raster.width / raster.height;
          const width =
            sourceRatio > target
              ? raster.width
              : Math.max(1, Math.round(raster.height * target));
          const height =
            sourceRatio > target
              ? Math.max(1, Math.round(raster.width / target))
              : raster.height;
          if (width > 12_000 || height > 12_000)
            throw toolError(
              "OUTPUT_TOO_LARGE",
              "Padded dimensions exceed the 12,000 px limit.",
            );
          const contained = engine.resizeHighQuality(raster, {
            width,
            height,
            fit: "contain",
          });
          const color = engine.colorToRgb(
            String(input.background ?? "#ffffff"),
          );
          const base = engine.createCanvasRaster(width, height, [
            color[0],
            color[1],
            color[2],
            255,
          ]);
          outputRaster = engine.compositeRaster(base, contained, 0, 0);
        } else {
          outputRaster = engine.cropToAspectRatio(raster, rw, rh);
        }
        const format = resolveFormat(String(input.format), info.format);
        const out = await engine.encodeRaster(outputRaster, {
          format,
          quality: Number(input.quality),
          background: engine.colorToRgb(String(input.background ?? "#ffffff")),
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        const ratioLabel = ratioKey === "custom" ? `${rw}:${rh}` : ratioKey;
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "aspect-ratio-image",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: outputRaster.width,
          height: outputRaster.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            ratio: ratioLabel,
            mode: input.mode as "crop" | "pad",
            originalFormat: info.format,
            warnings:
              input.mode === "crop"
                ? ["Crop mode discards pixels outside the new aspect ratio."]
                : [],
          },
        };
      },
      notes: [
        "Crop mode center-crops and discards pixels outside the selected ratio; pad mode adds background space without cropping.",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "image_resize_percentage",
      name: "Resize image by percentage",
      slug: "resize-percentage",
      description:
        "Scale an image up or down by a percentage with high-quality resampling and aspect ratio preserved.",
      topics: ["resize"],
      inputShape: {
        percent: z.number().min(1).max(800).default(50),
        format: z.enum(OUTPUT_CHOICES).default("auto"),
        quality: z.number().int().min(1).max(100).default(90),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        percent: z.number().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        percent: 200,
        format: "png",
        quality: 90,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("percent", "Scale percent (1–800)", "number"),
        field("format", "Output format", "select", OUTPUT_CHOICES),
        field("quality", "Quality (1–100)", "number"),
        field("background", "Background for JPEG"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const percent = Number(input.percent);
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const targetWidth = Math.max(
          1,
          Math.round((raster.width * percent) / 100),
        );
        const targetHeight = Math.max(
          1,
          Math.round((raster.height * percent) / 100),
        );
        const resized = engine.resizeHighQuality(raster, {
          width: targetWidth,
          height: targetHeight,
          lobes: 3,
        });
        const format = resolveFormat(String(input.format), info.format);
        const out = await engine.encodeRaster(resized, {
          format,
          quality: Number(input.quality),
          background: engine.colorToRgb(String(input.background ?? "#ffffff")),
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "scaled-image",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: resized.width,
          height: resized.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: { percent, originalFormat: info.format },
        };
      },
    }),
  );

  tools.push(
    h.defineSingle({
      id: "image_physical_size",
      name: "Resize image by physical dimensions",
      slug: "physical-size",
      description:
        "Create an image sized in centimetres, millimetres or inches at a chosen DPI and write matching DPI metadata.",
      topics: ["resize"],
      inputShape: {
        widthValue: z.number().min(0.1).max(500).default(10),
        heightValue: z.number().min(0.1).max(500).default(10),
        unit: z.enum(["cm", "mm", "inch"]).default("cm"),
        dpi: z.enum(["72", "96", "150", "300", "600"]).default("300"),
        fit: z.enum(FIT).default("stretch"),
        format: z.enum(["png", "jpeg", "webp"]).default("jpeg"),
        quality: z.number().int().min(1).max(100).default(92),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        dpi: z.number().optional(),
        widthValue: z.number().optional(),
        heightValue: z.number().optional(),
        unit: z.string().optional(),
        dpiMetadataApplied: z.boolean().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        widthValue: 2,
        heightValue: 2,
        unit: "cm",
        dpi: "72",
        fit: "stretch",
        format: "png",
        quality: 92,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("widthValue", "Width (physical value)", "number"),
        field("heightValue", "Height (physical value)", "number"),
        field("unit", "Unit", "select", ["cm", "mm", "inch"]),
        field("dpi", "DPI", "select", ["72", "96", "150", "300", "600"]),
        field("fit", "Fit", "select", FIT),
        field("format", "Output format", "select", ["png", "jpeg", "webp"]),
        field("quality", "Quality (1–100)", "number"),
        field("background", "Background for JPEG/contain"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const dpi = Number(input.dpi);
        const unit = String(input.unit);
        const toPixels = (value: number) =>
          unit === "cm"
            ? engine.cmToPixels(value, dpi)
            : unit === "mm"
              ? engine.mmToPixels(value, dpi)
              : engine.inchesToPixels(value, dpi);
        const targetW = toPixels(Number(input.widthValue));
        const targetH = toPixels(Number(input.heightValue));
        if (
          targetW > 12_000 ||
          targetH > 12_000 ||
          targetW * targetH > 16_000_000
        )
          throw toolError(
            "OUTPUT_TOO_LARGE",
            "The physical dimensions at this DPI exceed the supported pixel limits.",
          );
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const resized = engine.resizeHighQuality(raster, {
          width: targetW,
          height: targetH,
          fit: input.fit as "stretch" | "contain" | "cover",
        });
        const format = input.format as "png" | "jpeg" | "webp";
        let out = await engine.encodeRaster(resized, {
          format,
          quality: Number(input.quality),
          background: engine.colorToRgb(String(input.background ?? "#ffffff")),
          environment: ctx.environment,
          signal: ctx.signal,
        });
        let dpiMetadataApplied = false;
        if (format === "png" || format === "jpeg") {
          out = engine.setImageDpiMetadata(out, dpi).bytes;
          dpiMetadataApplied = true;
        }
        ctx.progress(1);
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "physical-size-image",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: resized.width,
          height: resized.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            dpi,
            widthValue: Number(input.widthValue),
            heightValue: Number(input.heightValue),
            unit,
            dpiMetadataApplied,
            originalFormat: info.format,
            warnings: [
              "Pixel dimensions are computed from physical size × DPI. If the target is larger than the source, pixels are interpolated and no new detail is created.",
            ],
          },
        };
      },
      notes: [
        "Pixel dimensions = physical size ÷ unit conversion × DPI. DPI metadata is then written to PNG (pHYs) or JPEG (JFIF density).",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "add_padding",
      name: "Add image padding",
      slug: "add-padding",
      description:
        "Add uniform or per-side padding around an image with a solid color or transparent background.",
      topics: ["resize", "crop"],
      inputShape: {
        top: z.number().int().min(0).max(4000).default(24),
        right: z.number().int().min(0).max(4000).default(24),
        bottom: z.number().int().min(0).max(4000).default(24),
        left: z.number().int().min(0).max(4000).default(24),
        background: z.string().max(20).default("#ffffff"),
        format: z.enum(OUTPUT_CHOICES).default("auto"),
        quality: z.number().int().min(1).max(100).default(90),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        padding: z
          .object({
            top: z.number(),
            right: z.number(),
            bottom: z.number(),
            left: z.number(),
          })
          .optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        top: 8,
        right: 8,
        bottom: 8,
        left: 8,
        background: "#ffffff",
        format: "auto",
        quality: 90,
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("top", "Top padding px", "number"),
        field("right", "Right padding px", "number"),
        field("bottom", "Bottom padding px", "number"),
        field("left", "Left padding px", "number"),
        field("background", "Padding color (hex or transparent)"),
        field("format", "Output format", "select", OUTPUT_CHOICES),
        field("quality", "Quality (1–100)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const padding = {
          top: Number(input.top),
          right: Number(input.right),
          bottom: Number(input.bottom),
          left: Number(input.left),
        };
        const color = colorOrTransparent(String(input.background ?? "#ffffff"));
        const transparent = color[3] === 0;
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const padded = engine.padImage(raster, { ...padding, color });
        if (
          padded.width > 12_000 ||
          padded.height > 12_000 ||
          padded.width * padded.height > 16_000_000
        )
          throw toolError(
            "OUTPUT_TOO_LARGE",
            "Padded dimensions exceed the 12,000 px or 16 MP limits.",
          );
        const format = resolveFormat(
          String(input.format),
          info.format,
          transparent,
        );
        if (format === "jpeg" && transparent)
          throw toolError(
            "INVALID_INPUT",
            "JPEG cannot store transparent padding. Choose PNG/WebP or a solid padding color.",
          );
        const out = await engine.encodeRaster(padded, {
          format,
          quality: Number(input.quality),
          background: color.slice(0, 3) as [number, number, number],
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "padded-image",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: padded.width,
          height: padded.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: { padding, originalFormat: info.format },
        };
      },
    }),
  );

  tools.push(
    h.defineSingle({
      id: "extend_image_canvas",
      name: "Extend image canvas",
      slug: "extend-canvas",
      description:
        "Enlarge the canvas around an image, anchor the original anywhere, and fill the extra space with color or transparency.",
      topics: ["resize", "crop"],
      inputShape: {
        width: z.number().int().min(1).max(12_000).default(1600),
        height: z.number().int().min(1).max(12_000).default(900),
        anchor: z.enum(ANCHORS).default("center"),
        background: z.string().max(20).default("#ffffff"),
        format: z.enum(OUTPUT_CHOICES).default("auto"),
        quality: z.number().int().min(1).max(100).default(90),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        anchor: z.string().optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.examplePngBytes,
        width: 6,
        height: 6,
        anchor: "center",
        background: "#ffffff",
        format: "png",
        quality: 90,
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("width", "New canvas width px", "number"),
        field("height", "New canvas height px", "number"),
        field("anchor", "Image anchor", "select", ANCHORS),
        field("background", "Canvas fill (hex or transparent)"),
        field("format", "Output format", "select", OUTPUT_CHOICES),
        field("quality", "Quality (1–100)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const width = Number(input.width);
        const height = Number(input.height);
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        if (width < raster.width || height < raster.height)
          throw toolError(
            "INVALID_CANVAS",
            `The new canvas (${width}×${height}) is smaller than the ${raster.width}×${raster.height} image. Use Crop or Resize instead, or choose a larger canvas.`,
          );
        const color = colorOrTransparent(String(input.background ?? "#ffffff"));
        const transparent = color[3] === 0;
        const extended = engine.extendCanvas(raster, {
          width,
          height,
          anchor: input.anchor as
            | "top-left"
            | "top"
            | "top-right"
            | "left"
            | "center"
            | "right"
            | "bottom-left"
            | "bottom"
            | "bottom-right",
          color,
        });
        const format = resolveFormat(
          String(input.format),
          info.format,
          transparent,
        );
        if (format === "jpeg" && transparent)
          throw toolError(
            "INVALID_INPUT",
            "JPEG cannot store a transparent canvas. Choose PNG/WebP or a solid background color.",
          );
        const out = await engine.encodeRaster(extended, {
          format,
          quality: Number(input.quality),
          background: color.slice(0, 3) as [number, number, number],
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "extended-canvas",
            format,
          ),
          format,
          mime: mimeForFormat(format),
          width: extended.width,
          height: extended.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: { anchor: input.anchor, originalFormat: info.format },
        };
      },
      notes: [
        "The image is not scaled; extra canvas area is filled and the original is placed at the chosen anchor.",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "image_dpi",
      name: "Image DPI metadata changer",
      slug: "dpi",
      description:
        "Change the DPI (print density) metadata of a PNG or JPEG without touching a single pixel, and report the stored value.",
      topics: ["resize", "edit"],
      inputShape: {
        dpi: z.number().int().min(1).max(2400).default(300),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        dpi: z.number().optional(),
        pixelsChanged: z.boolean().optional(),
        message: z.string().optional(),
      },
      expectedFormats: ["png", "jpeg"],
      example: {
        bytes: f.examplePngBytes,
        dpi: 300,
        outputName: "image-300dpi",
      },
      fields: [
        field("bytes", "PNG or JPG image", "file"),
        field("dpi", "DPI value (1–2400)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const result = engine.setImageDpiMetadata(bytes, Number(input.dpi));
        ctx.progress(1);
        return {
          bytes: result.bytes,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "dpi-updated",
            info.format,
          ),
          format: info.format,
          mime: mimeForFormat(info.format),
          width: info.width,
          height: info.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            dpi: result.dpi,
            pixelsChanged: false,
            message: result.message,
          },
        };
      },
      notes: [
        "DPI is print metadata: changing 72 → 300 DPI changes the printed size, not the pixel dimensions or image detail.",
        "PNG stores DPI in a pHYs chunk; JPEG stores it in JFIF APP0 density. Pixel data is left byte-for-byte intact.",
        "WebP/GIF/BMP do not have a standard DPI field here and return a clear error instead of faking one.",
      ],
    }),
  );

  // Width/height/scale validation for the legacy resizer contract.
  void resizer;
  return tools;
}
