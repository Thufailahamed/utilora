import { z } from "../zod-setup.ts";
import type { ToolDefinition } from "../index.ts";
import {
  field,
  mimeForFormat,
  safeOutName,
  toolError,
  type ImageHelpers,
} from "./helpers.ts";

const nullableString = z.string().nullable();
const nullableNumber = z.number().nullable();

const exifSchema = z.object({
  present: z.boolean(),
  make: nullableString,
  model: nullableString,
  software: nullableString,
  dateTime: nullableString,
  dateTimeOriginal: nullableString,
  artist: nullableString,
  copyright: nullableString,
  exposureTime: nullableString,
  fNumber: nullableString,
  iso: nullableNumber,
  focalLength: nullableString,
  lensModel: nullableString,
  flash: nullableString,
  gps: z
    .object({
      latitude: z.number(),
      longitude: z.number(),
      altitude: nullableNumber,
      raw: z.string(),
    })
    .nullable(),
});

const metadataOutputSchema = z.object({
  format: z.string(),
  mime: z.string(),
  width: z.number().int().positive(),
  height: z.number().int().positive(),
  aspectRatio: z.number(),
  size: z.number().int().nonnegative(),
  bitDepth: nullableNumber,
  hasAlpha: z.boolean().nullable(),
  orientation: z.number().int(),
  frames: z.number().int().positive(),
  animated: z.boolean(),
  progressive: z.boolean().nullable(),
  colorSpace: nullableString,
  channels: nullableNumber,
  dpi: z
    .object({
      x: z.number(),
      y: z.number(),
      source: z.string(),
    })
    .nullable(),
  exif: exifSchema,
  pngText: z.record(z.string(), z.string()),
  iccProfile: z
    .object({
      present: z.boolean(),
      bytes: z.number().int().nonnegative(),
      description: nullableString,
    })
    .nullable(),
  xmp: z
    .object({
      present: z.boolean(),
      bytes: z.number().int().nonnegative(),
    })
    .nullable(),
  iptc: z.object({ present: z.boolean() }).nullable(),
  embeddedThumbnail: z.boolean(),
  embeddedColorProfile: z.boolean(),
  chunks: z.array(z.string()),
  warnings: z.array(z.string()),
});

export function createInspectTools(h: ImageHelpers): ToolDefinition[] {
  const { kit } = h;
  const f = kit.fixtures;
  const tools: ToolDefinition[] = [];

  /* 77. Image metadata viewer */
  tools.push(
    kit.define({
      id: "image_inspector",
      name: "Image metadata viewer",
      slug: "metadata",
      category: "image",
      description:
        "Inspect real EXIF, GPS, camera settings, DPI, ICC, XMP, IPTC, comments, PNG text chunks and image properties locally without uploading.",
      topics: ["analyze"],
      platforms: [...h.platformsWebFirst, "ios", "android"],
      environments: ["browser", "native", "node", "worker"],
      timeoutMs: 30_000,
      maxInputBytes: kit.maxLocalFileBytes + 500_000,
      maxOutputBytes: 4_000_000,
      input: h.withFileSource({}),
      output: h.looseOutput(metadataOutputSchema),
      example: { bytes: f.exampleExifJpegBytes },
      fields: [field("bytes", "Image file", "file")],
      execute: async (input, ctx) => {
        const bytes = await h.readBytes(input, ctx);
        const engine = await import("@utilora/image-engine");
        ctx.progress(0.2);
        const info = engine.inspectImage(bytes);
        const report = engine.readImageMetadata(bytes);
        ctx.progress(1);
        return {
          ...report,
          aspectRatio: info.width / info.height,
        };
      },
      processing: {
        ...h.localFile,
        workerCompatible: true,
        complexity: "light",
        fileInput: true,
        notes: [
          "Reads headers only; only metadata actually present in the file is displayed. Missing fields stay null instead of showing sample values.",
          "Embedded thumbnail presence is detected from EXIF IFD1; thumbnail bytes are not extracted or exposed in the report.",
          "GPS coordinates are shown as parsed decimal degrees and raw degrees/minutes/seconds — review metadata before sharing photos publicly.",
        ],
      },
    }),
  );

  /* 78. Image metadata remover */
  tools.push(
    h.defineSingle({
      id: "image_remove_metadata",
      name: "Image metadata remover",
      slug: "remove-metadata",
      description:
        "Strip EXIF, GPS, XMP, IPTC, ICC, comments and thumbnails while preserving orientation and pixels where possible.",
      topics: ["privacy", "edit"],
      inputShape: {
        keepColorProfile: z.boolean().default(false),
        reencode: z.boolean().default(false),
        quality: z.number().int().min(1).max(100).default(92),
        outputName: z.string().max(100).optional(),
      },
      expectedFormats: ["jpeg", "png", "webp", "avif", "gif"],
      outputExtras: {
        method: z.enum(["lossless-container", "reencode"]).optional(),
        orientationApplied: z.boolean().optional(),
        remaining: z
          .object({
            exif: z.boolean(),
            gps: z.boolean(),
            xmp: z.boolean(),
            iptc: z.boolean(),
            icc: z.boolean(),
            text: z.boolean(),
            thumbnail: z.boolean(),
          })
          .optional(),
        originalFormat: z.string().optional(),
      },
      example: {
        bytes: f.exampleExifJpegBytes,
        keepColorProfile: false,
        reencode: false,
        quality: 92,
      },
      fields: [
        field("bytes", "JPEG, PNG, WebP, AVIF or GIF", "file"),
        field(
          "keepColorProfile",
          "Keep ICC color profile (where possible)",
          "boolean",
        ),
        field("reencode", "Force decode + re-encode", "boolean"),
        field("quality", "Re-encode quality if used (1–100)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const result = await engine.removeImageMetadata(bytes, {
          keepColorProfile: Boolean(input.keepColorProfile),
          reencode: Boolean(input.reencode),
          quality: Number(input.quality),
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(1);
        return {
          bytes: result.bytes,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "metadata-removed",
            result.format,
          ),
          format: result.format,
          mime: mimeForFormat(result.format),
          width: result.width,
          height: result.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            method: result.method,
            orientationApplied: result.orientationApplied,
            remaining: result.remaining,
            originalFormat: info.format,
            warnings: result.warnings,
          },
        };
      },
      timeoutMs: 60_000,
      notes: [
        "When EXIF orientation is 1, metadata is stripped at container level (JPEG APP segments, PNG ancillary chunks, WebP EXIF/XMP chunks) so image data stays bit-identical and no generational quality loss occurs.",
        "When EXIF orientation is not 1 or AVIF/GIF is selected, pixels are decoded and re-encoded with orientation baked in, then the new file is verified metadata-free.",
        "Removing metadata does not make a photo anonymous: visible content, clothing, background and watermarks can still identify people or places.",
      ],
    }),
  );

  /* 79. Color palette extractor */
  const paletteColorSchema = z.object({
    hex: z.string(),
    rgb: z.tuple([z.number(), z.number(), z.number()]),
    hsl: z.tuple([z.number(), z.number(), z.number()]),
    percentage: z.number(),
    pixels: z.number().int().nonnegative(),
  });
  tools.push(
    kit.define({
      id: "image_palette",
      name: "Image color palette extractor",
      slug: "color-palette",
      category: "image",
      description:
        "Extract dominant colors from an image with coverage, HEX, RGB and HSL values plus copyable CSS variables and JSON export.",
      topics: ["analyze", "creative"],
      platforms: h.platformsLocal,
      environments: h.environmentsLocal,
      timeoutMs: 45_000,
      maxInputBytes: kit.maxLocalFileBytes + 500_000,
      maxOutputBytes: 4_000_000,
      input: h.withFileSource({
        count: z.number().int().min(2).max(12).default(6),
        ignoreTransparent: z.boolean().default(true),
        alphaThreshold: z.number().int().min(0).max(255).default(16),
      }),
      output: h.looseOutput(
        z.object({
          palette: z.array(paletteColorSchema).max(12),
          count: z.number().int().nonnegative(),
          css: z.string(),
          json: z.string(),
          width: z.number().int().positive(),
          height: z.number().int().positive(),
          format: z.string(),
          size: z.number().int().nonnegative(),
          ignoredPixels: z.number().int().nonnegative(),
          warnings: z.array(z.string()),
        }),
      ),
      example: {
        bytes: f.examplePngBytes,
        count: 4,
        ignoreTransparent: true,
        alphaThreshold: 16,
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("count", "Palette colors (2–12)", "number"),
        field("ignoreTransparent", "Ignore transparent pixels", "boolean"),
        field(
          "alphaThreshold",
          "Transparent alpha threshold (0–255)",
          "number",
        ),
      ],
      execute: async (input, ctx) => {
        const bytes = await h.readBytes(input, ctx);
        const engine = await import("@utilora/image-engine");
        const info = engine.inspectImage(bytes);
        const raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
        });
        ctx.progress(0.5);
        const palette = engine.extractPalette(raster, {
          count: input.count,
          ignoreTransparent: input.ignoreTransparent,
          alphaThreshold: input.alphaThreshold,
        });
        let ignoredPixels = 0;
        if (input.ignoreTransparent) {
          for (let i = 3; i < raster.data.length; i += 4)
            if (raster.data[i]! < input.alphaThreshold) ignoredPixels++;
        }
        const css = engine.paletteToCss(palette);
        const json = JSON.stringify(
          {
            width: info.width,
            height: info.height,
            format: info.format,
            colors: palette,
          },
          null,
          2,
        );
        ctx.progress(1);
        return {
          palette,
          count: palette.length,
          css,
          json,
          width: info.width,
          height: info.height,
          format: info.format,
          size: info.size,
          ignoredPixels,
          warnings:
            palette.length === 0
              ? ["No opaque pixels were found to build a palette."]
              : [
                  "Palette colors are weighted by pixel area in RGB space after sampling large images; results are deterministic, not subjective design recommendations.",
                ],
        };
      },
      processing: {
        ...h.localFile,
        complexity: "light",
        notes: [
          "Deterministic 5-bit histogram + weighted k-means in RGB space; samples up to ~80,000 pixels for large images.",
        ],
      },
    }),
  );

  /* 80. Image comparison tool */
  tools.push(
    kit.define({
      id: "image_compare",
      name: "Image comparison tool",
      slug: "compare",
      category: "image",
      description:
        "Compare two images pixel by pixel with side-by-side previews, difference metrics, sensitivity threshold and a downloadable difference heatmap PNG.",
      topics: ["analyze", "privacy"],
      platforms: h.platformsLocal,
      environments: h.environmentsLocal,
      timeoutMs: 60_000,
      maxInputBytes: kit.maxLocalFileBytes * 2 + 1_000_000,
      maxOutputBytes: 24_000_000,
      input: z.object({
        files: z.array(h.multiFileItem).length(2),
        threshold: z.number().int().min(0).max(255).default(16),
      }),
      output: h.looseOutput(
        h.withOutputFile(
          h.baseOutputShape({
            widthA: z.number().int().positive().optional(),
            heightA: z.number().int().positive().optional(),
            widthB: z.number().int().positive().optional(),
            heightB: z.number().int().positive().optional(),
            dimensionsMatch: z.boolean().optional(),
            comparedPixels: z.number().int().nonnegative().optional(),
            changedPixels: z.number().int().nonnegative().optional(),
            unchangedPixels: z.number().int().nonnegative().optional(),
            changedPercent: z.number().optional(),
            meanAbsoluteError: z.number().optional(),
            similarityPercent: z.number().optional(),
            exactPixelMatch: z.boolean().optional(),
            maxChannelDifference: z.number().int().nonnegative().optional(),
            threshold: z.number().int().optional(),
            report: z.string().optional(),
          }),
        ),
      ),
      example: {
        files: [
          { name: "before.png", bytes: f.examplePngBytes },
          { name: "after.jpg", bytes: f.exampleJpegBytes },
        ],
        threshold: 16,
      },
      fields: [
        field("files", "Two images to compare (A then B)", "file"),
        field("threshold", "Difference sensitivity (0–255)", "number"),
      ],
      execute: async (input, ctx) => {
        const files = await h.readFileList(input.files, ctx);
        const engine = await import("@utilora/image-engine");
        const infoA = engine.inspectImage(files[0]!.bytes);
        let rasterA;
        let rasterB;
        try {
          rasterA = await engine.decodeRaster(files[0]!.bytes, {
            environment: ctx.environment,
            signal: ctx.signal,
          });
          ctx.progress(0.3);
          rasterB = await engine.decodeRaster(files[1]!.bytes, {
            environment: ctx.environment,
            signal: ctx.signal,
          });
        } catch (error) {
          throw toolError(
            "DECODE_FAILED",
            error instanceof Error
              ? error.message
              : "One of the images could not be decoded.",
          );
        }
        ctx.progress(0.65);
        const result = engine.compareImages(rasterA, rasterB, {
          threshold: input.threshold,
          generateDiff: true,
        });
        const diffImage = result.diffImage!;
        const encoded = await engine.encodeRaster(diffImage, {
          format: "png",
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const file = await h.emitFile(
          ctx,
          encoded,
          "image-difference.png",
          "image/png",
          "png",
        );
        const report = JSON.stringify(
          {
            widthA: result.widthA,
            heightA: result.heightA,
            widthB: result.widthB,
            heightB: result.heightB,
            dimensionsMatch: result.dimensionsMatch,
            comparedPixels: result.comparedPixels,
            changedPixels: result.changedPixels,
            changedPercent: result.changedPercent,
            meanAbsoluteError: result.meanAbsoluteError,
            similarityPercent: result.similarityPercent,
            exactPixelMatch: result.exactPixelMatch,
            maxChannelDifference: result.maxChannelDifference,
            threshold: input.threshold,
            note: "Similarity is derived from mean absolute pixel channel difference. Similar pixels do not prove semantic equivalence.",
          },
          null,
          2,
        );
        ctx.progress(1);
        return {
          ...file,
          width: diffImage.width,
          height: diffImage.height,
          originalWidth: infoA.width,
          originalHeight: infoA.height,
          originalSize: files[0]!.bytes.length + files[1]!.bytes.length,
          widthA: result.widthA,
          heightA: result.heightA,
          widthB: result.widthB,
          heightB: result.heightB,
          dimensionsMatch: result.dimensionsMatch,
          comparedPixels: result.comparedPixels,
          changedPixels: result.changedPixels,
          unchangedPixels: result.unchangedPixels,
          changedPercent: result.changedPercent,
          meanAbsoluteError: result.meanAbsoluteError,
          similarityPercent: result.similarityPercent,
          exactPixelMatch: result.exactPixelMatch,
          maxChannelDifference: result.maxChannelDifference,
          threshold: input.threshold,
          report,
          warnings: [
            "exactPixelMatch means every RGBA byte in the overlapping canvas is identical; similarityPercent is a numeric pixel-difference score, not semantic equivalence.",
            ...(result.dimensionsMatch
              ? []
              : [
                  "The images have different dimensions. Pixels outside the overlap are counted as changed and painted in the difference heatmap.",
                ]),
          ],
        };
      },
      processing: {
        ...h.localFile,
        complexity: "medium",
        notes: [
          "Compares RGBA pixels after EXIF orientation. Output is a PNG heatmap: red/magenta = changed beyond threshold, dim gray = unchanged, hot pink = area present in only one image.",
        ],
      },
    }),
  );

  return tools;
}
