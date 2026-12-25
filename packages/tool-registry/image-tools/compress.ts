import { z } from "../zod-setup.ts";
import type { ToolDefinition } from "../index.ts";
import {
  field,
  mimeForFormat,
  safeOutName,
  toolError,
  type ImageHelpers,
} from "./helpers.ts";

const COMPRESSED_ENTRY = z.object({
  name: z.string(),
  filename: z.string().optional(),
  originalSize: z.number().int().nonnegative().optional(),
  size: z.number().int().nonnegative().optional(),
  reduction: z.number().optional(),
  format: z.string().optional(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  status: z.enum(["completed", "failed"]).optional(),
  error: z.string().optional(),
});

const COMPRESS_FORMATS = ["auto", "jpeg", "png", "webp", "avif"] as const;

export function createCompressTools(h: ImageHelpers): ToolDefinition[] {
  const { kit } = h;
  const f = kit.fixtures;
  const tools: ToolDefinition[] = [];

  const compressionCommonFields = (formatOptions?: readonly string[]) => [
    field("bytes", "Image file", "file"),
    ...(formatOptions
      ? [field("format", "Output format", "select", formatOptions)]
      : []),
    field("quality", "Quality (1–100)", "number"),
    field("maxWidth", "Max width px (0 = keep)", "number"),
    field("maxHeight", "Max height px (0 = keep)", "number"),
    field("background", "Background for transparent areas"),
    field("outputName", "Output filename (optional)"),
  ];

  const compressionExtras = {
    reduction: z.number().optional(),
    keptOriginal: z.boolean().optional(),
    originalFormat: z.string().optional(),
    quality: z.number().optional(),
    lossless: z.boolean().optional(),
    progressive: z.boolean().optional(),
    pngOptimized: z.boolean().optional(),
  };

  tools.push(
    h.defineSingle({
      id: "image_compressor",
      name: "Universal image compressor",
      slug: "compress",
      description:
        "Compress images with real quality-based encoding, optional lossless PNG optimisation, dimension limits and an honest size report.",
      topics: ["compress"],
      inputShape: {
        format: z.enum(COMPRESS_FORMATS).default("auto"),
        quality: z.number().int().min(1).max(100).default(80),
        lossless: z.boolean().default(false),
        progressive: z.boolean().default(false),
        maxWidth: z.number().int().min(0).max(12_000).default(0),
        maxHeight: z.number().int().min(0).max(12_000).default(0),
        background: z.string().max(20).default("#ffffff"),
        keepOriginalIfSmaller: z.boolean().default(true),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: compressionExtras,
      example: {
        bytes: f.examplePngBytes,
        format: "jpeg",
        quality: 80,
        lossless: false,
        progressive: false,
        maxWidth: 0,
        maxHeight: 0,
        background: "#ffffff",
        keepOriginalIfSmaller: true,
      },
      fields: [
        ...compressionCommonFields(COMPRESS_FORMATS),
        field(
          "lossless",
          "Lossless mode (WebP/AVIF; PNG always lossless)",
          "boolean",
        ),
        field("progressive", "Progressive JPEG", "boolean"),
        field(
          "keepOriginalIfSmaller",
          "Keep original when re-encoding is larger",
          "boolean",
        ),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const result = await engine.compressImage(bytes, {
          format: input.format as "auto" | "jpeg" | "png" | "webp" | "avif",
          quality: Number(input.quality),
          lossless: Boolean(input.lossless),
          progressive: Boolean(input.progressive),
          maxWidth: Number(input.maxWidth) || 0,
          maxHeight: Number(input.maxHeight) || 0,
          background: engine.colorToRgb(String(input.background ?? "#ffffff")),
          keepOriginalIfSmaller: Boolean(input.keepOriginalIfSmaller),
          environment: ctx.environment,
          signal: ctx.signal,
          progress: ctx.progress,
        });
        return {
          bytes: result.bytes,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "compressed-image",
            result.format,
          ),
          format: result.format,
          mime: mimeForFormat(result.format),
          width: result.width,
          height: result.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            reduction: result.reduction,
            keptOriginal: result.keptOriginal,
            originalFormat: result.originalFormat,
            quality: result.quality,
            lossless: result.lossless,
            progressive: result.progressive,
            pngOptimized: result.pngOptimized,
            warnings: result.warnings,
          },
        };
      },
      workerSafe: true,
      timeoutMs: 60_000,
      notes: [
        "When re-encoding would make the file larger and the output format matches the input, the original bytes are kept and reported via keptOriginal=true.",
        "PNG compression is lossless (OxiPNG WASM optimisation where available); JPEG/WebP/AVIF quality controls are lossy.",
        "Metadata is stripped by re-encoding. Dimensions are never reduced unless maxWidth or maxHeight is set.",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "compress_jpg",
      name: "JPG compressor",
      slug: "compress-jpg",
      description:
        "Reduce JPEG file size with adjustable quality, optional progressive encoding and maximum dimension limits.",
      topics: ["compress"],
      inputShape: {
        quality: z.number().int().min(1).max(100).default(78),
        progressive: z.boolean().default(false),
        maxWidth: z.number().int().min(0).max(12_000).default(0),
        maxHeight: z.number().int().min(0).max(12_000).default(0),
        keepOriginalIfSmaller: z.boolean().default(true),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: compressionExtras,
      expectedFormats: ["jpeg"],
      example: {
        bytes: f.exampleExifJpegBytes,
        quality: 78,
        progressive: false,
        maxWidth: 0,
        maxHeight: 0,
        keepOriginalIfSmaller: true,
      },
      fields: [
        field("bytes", "JPG image", "file"),
        field("quality", "JPG quality (1–100)", "number"),
        field("progressive", "Progressive JPEG", "boolean"),
        field("maxWidth", "Max width px (0 = keep)", "number"),
        field("maxHeight", "Max height px (0 = keep)", "number"),
        field(
          "keepOriginalIfSmaller",
          "Keep original when re-encoding is larger",
          "boolean",
        ),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const result = await engine.compressImage(bytes, {
          format: "jpeg",
          quality: Number(input.quality),
          progressive: Boolean(input.progressive),
          maxWidth: Number(input.maxWidth) || 0,
          maxHeight: Number(input.maxHeight) || 0,
          keepOriginalIfSmaller: Boolean(input.keepOriginalIfSmaller),
          environment: ctx.environment,
          signal: ctx.signal,
          progress: ctx.progress,
        });
        return {
          bytes: result.bytes,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "compressed-image",
            "jpeg",
          ),
          format: "jpeg",
          mime: "image/jpeg",
          width: result.width,
          height: result.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            reduction: result.reduction,
            keptOriginal: result.keptOriginal,
            originalFormat: result.originalFormat,
            quality: result.quality,
            progressive: result.progressive,
            warnings: result.warnings,
          },
        };
      },
      notes: [
        "Re-encoding a JPEG also removes EXIF/GPS metadata unless the original is kept unchanged.",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "compress_png",
      name: "PNG compressor",
      slug: "compress-png",
      description:
        "Losslessly optimize PNG files with OxiPNG WASM and keep the original when no smaller result exists.",
      topics: ["compress"],
      inputShape: {
        level: z.number().int().min(1).max(6).default(3),
        maxWidth: z.number().int().min(0).max(12_000).default(0),
        maxHeight: z.number().int().min(0).max(12_000).default(0),
        keepOriginalIfSmaller: z.boolean().default(true),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: compressionExtras,
      expectedFormats: ["png"],
      example: {
        bytes: f.examplePngBytes,
        level: 3,
        maxWidth: 0,
        maxHeight: 0,
        keepOriginalIfSmaller: true,
      },
      fields: [
        field("bytes", "PNG image", "file"),
        field("level", "Optimization effort (1–6)", "number"),
        field("maxWidth", "Max width px (0 = keep)", "number"),
        field("maxHeight", "Max height px (0 = keep)", "number"),
        field(
          "keepOriginalIfSmaller",
          "Keep original when optimization does not shrink",
          "boolean",
        ),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const hasResize =
          (Number(input.maxWidth) || 0) > 0 ||
          (Number(input.maxHeight) || 0) > 0;
        if (!hasResize) {
          ctx.progress(0.3);
          const optimized = await engine.optimizePng(bytes, {
            level: Number(input.level),
            environment: ctx.environment,
          });
          ctx.progress(1);
          const keptOriginal =
            optimized.bytes === bytes || optimized.bytes.length >= bytes.length;
          const output = keptOriginal ? bytes : optimized.bytes;
          return {
            bytes: output,
            filename: safeOutName(
              typeof input.outputName === "string"
                ? input.outputName
                : undefined,
              "compressed-image",
              "png",
            ),
            format: "png",
            mime: "image/png",
            width: info.width,
            height: info.height,
            originalWidth: info.width,
            originalHeight: info.height,
            extra: {
              reduction: bytes.length ? 1 - output.length / bytes.length : 0,
              keptOriginal,
              originalFormat: "png",
              quality: 100,
              lossless: true,
              pngOptimized: !keptOriginal,
              warnings:
                keptOriginal && optimized.bytes.length >= bytes.length
                  ? [
                      "OxiPNG did not reduce this PNG; the original file was kept.",
                    ]
                  : [],
            },
          };
        }
        const result = await engine.compressImage(bytes, {
          format: "png",
          maxWidth: Number(input.maxWidth) || 0,
          maxHeight: Number(input.maxHeight) || 0,
          quality: 50 + Number(input.level) * 8,
          keepOriginalIfSmaller: Boolean(input.keepOriginalIfSmaller),
          environment: ctx.environment,
          signal: ctx.signal,
          progress: ctx.progress,
        });
        return {
          bytes: result.bytes,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "compressed-image",
            "png",
          ),
          format: "png",
          mime: "image/png",
          width: result.width,
          height: result.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            reduction: result.reduction,
            keptOriginal: result.keptOriginal,
            originalFormat: "png",
            quality: 100,
            lossless: true,
            pngOptimized: result.pngOptimized,
            warnings: [
              ...result.warnings,
              ...(hasResize
                ? [
                    "Dimension reduction is lossy even though PNG encoding itself is lossless.",
                  ]
                : []),
            ],
          },
        };
      },
      timeoutMs: 90_000,
      notes: [
        "Lossless container-level optimization with OxiPNG WASM (lazy ~231 KB) preserves pixels and alpha exactly.",
        "If dimension limits are set, resizing changes pixels; without limits PNG stays bit-exact.",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "compress_webp",
      name: "WebP compressor",
      slug: "compress-webp",
      description:
        "Compress WebP images with adjustable quality and optional dimension limits, keeping the original if smaller.",
      topics: ["compress"],
      inputShape: {
        quality: z.number().int().min(1).max(100).default(75),
        maxWidth: z.number().int().min(0).max(12_000).default(0),
        maxHeight: z.number().int().min(0).max(12_000).default(0),
        keepOriginalIfSmaller: z.boolean().default(true),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: compressionExtras,
      expectedFormats: ["webp"],
      example: {
        bytes: f.exampleWebpBytes,
        quality: 75,
        maxWidth: 0,
        maxHeight: 0,
        keepOriginalIfSmaller: true,
      },
      fields: [
        field("bytes", "WebP image", "file"),
        field("quality", "WebP quality (1–100)", "number"),
        field("maxWidth", "Max width px (0 = keep)", "number"),
        field("maxHeight", "Max height px (0 = keep)", "number"),
        field(
          "keepOriginalIfSmaller",
          "Keep original when re-encoding is larger",
          "boolean",
        ),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const result = await engine.compressImage(bytes, {
          format: "webp",
          quality: Number(input.quality),
          maxWidth: Number(input.maxWidth) || 0,
          maxHeight: Number(input.maxHeight) || 0,
          keepOriginalIfSmaller: Boolean(input.keepOriginalIfSmaller),
          environment: ctx.environment,
          signal: ctx.signal,
          progress: ctx.progress,
        });
        return {
          bytes: result.bytes,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "compressed-image",
            "webp",
          ),
          format: "webp",
          mime: "image/webp",
          width: result.width,
          height: result.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            reduction: result.reduction,
            keptOriginal: result.keptOriginal,
            originalFormat: result.originalFormat,
            quality: result.quality,
            warnings: result.warnings,
          },
        };
      },
      notes: ["WebP re-encoding drops EXIF/XMP/ICC metadata chunks."],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "compress_avif",
      name: "AVIF compressor",
      slug: "compress-avif",
      description:
        "Re-encode AVIF images at lower quality or dimensions using local Skia or WASM AVIF encoding.",
      topics: ["compress"],
      inputShape: {
        quality: z.number().int().min(1).max(100).default(55),
        maxWidth: z.number().int().min(0).max(12_000).default(0),
        maxHeight: z.number().int().min(0).max(12_000).default(0),
        keepOriginalIfSmaller: z.boolean().default(true),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: compressionExtras,
      expectedFormats: ["avif"],
      example: {
        bytes: f.exampleAvifBytes,
        quality: 55,
        maxWidth: 0,
        maxHeight: 0,
        keepOriginalIfSmaller: true,
      },
      fields: [
        field("bytes", "AVIF image", "file"),
        field("quality", "AVIF quality (1–100)", "number"),
        field("maxWidth", "Max width px (0 = keep)", "number"),
        field("maxHeight", "Max height px (0 = keep)", "number"),
        field(
          "keepOriginalIfSmaller",
          "Keep original when re-encoding is larger",
          "boolean",
        ),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const result = await engine.compressImage(bytes, {
          format: "avif",
          quality: Number(input.quality),
          maxWidth: Number(input.maxWidth) || 0,
          maxHeight: Number(input.maxHeight) || 0,
          keepOriginalIfSmaller: Boolean(input.keepOriginalIfSmaller),
          environment: ctx.environment,
          signal: ctx.signal,
          progress: ctx.progress,
        });
        return {
          bytes: result.bytes,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "compressed-image",
            "avif",
          ),
          format: "avif",
          mime: "image/avif",
          width: result.width,
          height: result.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            reduction: result.reduction,
            keptOriginal: result.keptOriginal,
            originalFormat: result.originalFormat,
            quality: result.quality,
            warnings: result.warnings,
          },
        };
      },
      timeoutMs: 120_000,
    }),
  );

  tools.push(
    h.defineSingle({
      id: "compress_gif",
      name: "GIF compressor",
      slug: "compress-gif",
      description:
        "Compress animated GIFs by reducing colors, scaling frames and dropping every Nth frame while preserving animation.",
      topics: ["compress"],
      inputShape: {
        colors: z.number().int().min(2).max(256).default(64),
        scalePercent: z.number().int().min(10).max(200).default(100),
        dropEvery: z.number().int().min(1).max(10).default(1),
        delayMs: z.number().int().min(0).max(1000).default(0),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        ...compressionExtras,
        frameCount: z.number().int().positive().optional(),
        originalFrameCount: z.number().int().positive().optional(),
        delayMs: z.number().optional(),
      },
      expectedFormats: ["gif"],
      example: {
        bytes: f.exampleGifBytes,
        colors: 64,
        scalePercent: 100,
        dropEvery: 1,
        delayMs: 0,
      },
      fields: [
        field("bytes", "Animated GIF", "file"),
        field("colors", "Palette colors (2–256)", "number"),
        field("scalePercent", "Scale percent (10–200)", "number"),
        field("dropEvery", "Keep every Nth frame", "number"),
        field("delayMs", "Override frame delay ms (0 = keep)", "number"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const result = await engine.compressGif(
          bytes,
          {
            colors: Number(input.colors),
            scale: Number(input.scalePercent) / 100,
            dropEvery: Number(input.dropEvery),
            delayMs: Number(input.delayMs) || undefined,
          },
          (image, width, height) =>
            engine.resizeHighQuality(image, { width, height }),
        );
        ctx.progress(1);
        const keptOriginal = result.bytes.length >= bytes.length;
        const output = keptOriginal ? bytes : result.bytes;
        return {
          bytes: output,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "compressed-image",
            "gif",
          ),
          format: "gif",
          mime: "image/gif",
          width: keptOriginal ? info.width : result.width,
          height: keptOriginal ? info.height : result.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            reduction: bytes.length ? 1 - output.length / bytes.length : 0,
            keptOriginal,
            originalFormat: "gif",
            frameCount: result.frameCount,
            originalFrameCount: result.originalFrameCount,
            delayMs: result.delayMs,
            warnings: keptOriginal
              ? [
                  "Re-encoding did not make this GIF smaller; the original animated file was kept.",
                ]
              : [],
          },
        };
      },
      timeoutMs: 90_000,
      notes: [
        "All frames are decoded and re-encoded with gifenc; dropping frames or reducing colors is lossy and clearly reported.",
      ],
    }),
  );

  const targetExtras = {
    targetBytes: z.number().int().positive().optional(),
    targetMet: z.boolean().optional(),
    keptOriginal: z.boolean().optional(),
    finalQuality: z.number().optional(),
    finalWidth: z.number().int().positive().optional(),
    finalHeight: z.number().int().positive().optional(),
    attemptsUsed: z.number().int().nonnegative().optional(),
    attempts: z
      .array(
        z.object({
          attempt: z.number().int().positive(),
          quality: z.number(),
          width: z.number().int().positive(),
          height: z.number().int().positive(),
          size: z.number().int().nonnegative(),
        }),
      )
      .max(40)
      .optional(),
    originalFormat: z.string().optional(),
  };

  tools.push(
    h.defineSingle({
      id: "image_compress_to_size",
      name: "Compress image to target size",
      slug: "compress-to-size",
      description:
        "Iteratively compress an image toward 10 KB, 50 KB, 100 KB, 200 KB, 500 KB, 1 MB or a custom target and report honestly whether the target was reached.",
      topics: ["compress"],
      inputShape: {
        targetSize: z.number().min(10).max(102400).default(100),
        format: z.enum(["auto", "jpeg", "webp", "avif"]).default("auto"),
        minQuality: z.number().int().min(1).max(100).default(20),
        allowResize: z.boolean().default(true),
        preserveTransparency: z.boolean().default(true),
        maxIterations: z.number().int().min(4).max(40).default(18),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: targetExtras,
      example: {
        bytes: f.exampleExifJpegBytes,
        targetSize: 10,
        format: "auto",
        minQuality: 20,
        allowResize: true,
        preserveTransparency: true,
        maxIterations: 12,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("targetSize", "Target size (KB)", "number"),
        field("format", "Output format", "select", [
          "auto",
          "jpeg",
          "webp",
          "avif",
        ]),
        field("minQuality", "Minimum acceptable quality (1–100)", "number"),
        field("allowResize", "Allow dimension reduction", "boolean"),
        field(
          "preserveTransparency",
          "Preserve transparency (use WebP/AVIF or PNG auto)",
          "boolean",
        ),
        field("maxIterations", "Maximum attempts (4–40)", "number"),
        field("background", "Background for JPEG flattening"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        const targetBytes = Math.round(Number(input.targetSize) * 1024);
        const result = await engine.compressToTargetSize(bytes, {
          targetBytes,
          format: input.format as "auto" | "jpeg" | "webp" | "avif",
          minQuality: Number(input.minQuality),
          allowResize: Boolean(input.allowResize),
          preserveTransparency: Boolean(input.preserveTransparency),
          maxIterations: Number(input.maxIterations),
          background: engine.colorToRgb(String(input.background ?? "#ffffff")),
          environment: ctx.environment,
          signal: ctx.signal,
          progress: ctx.progress,
        });
        return {
          bytes: result.bytes,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "compressed-to-size",
            result.format,
          ),
          format: result.format,
          mime: mimeForFormat(result.format),
          width: result.width,
          height: result.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            resultSize: result.resultSize,
            targetBytes: result.targetBytes,
            targetMet: result.targetMet,
            keptOriginal: result.keptOriginal,
            finalQuality: result.finalQuality,
            finalWidth: result.finalWidth,
            finalHeight: result.finalHeight,
            attemptsUsed: result.attemptsUsed,
            attempts: result.attempts.slice(0, 40),
            originalFormat: result.originalFormat,
            warnings: result.warnings,
          },
        };
      },
      timeoutMs: 120_000,
      complexity: "heavy",
      notes: [
        "Bounded search (≤ maxIterations, hard cap 40) varies quality and, when allowed, dimensions. It never loops indefinitely.",
        "If the target cannot be reached within the quality and minimum-dimension constraints, the closest result is returned with targetMet=false and explained.",
        "Targets are best-effort: no compressor can guarantee an arbitrary exact byte size without destroying quality.",
      ],
    }),
  );

  const entryExtras = {
    entryCount: z.number().int().positive().optional(),
    failedCount: z.number().int().nonnegative().optional(),
    totalOriginal: z.number().int().nonnegative().optional(),
    totalResult: z.number().int().nonnegative().optional(),
    entries: z.array(COMPRESSED_ENTRY).max(20).optional(),
  };

  tools.push(
    h.defineSingle({
      id: "bulk_image_compressor",
      name: "Bulk image compressor",
      slug: "bulk-compress",
      description:
        "Compress up to 20 images with one shared setting, report per-file results and download all outputs as a ZIP archive.",
      topics: ["compress"],
      filesField: true,
      inputShape: {
        files: z.array(h.multiFileItem).min(1).max(20),
        format: z.enum(["auto", "jpeg", "webp", "avif", "png"]).default("auto"),
        quality: z.number().int().min(1).max(100).default(78),
        maxWidth: z.number().int().min(0).max(12_000).default(0),
        maxHeight: z.number().int().min(0).max(12_000).default(0),
        keepOriginalIfSmaller: z.boolean().default(true),
      },
      outputExtras: entryExtras,
      example: {
        files: [
          { name: "photo-a.png", bytes: f.examplePngBytes },
          { name: "photo-b.jpg", bytes: f.exampleJpegBytes },
        ],
        format: "jpeg",
        quality: 78,
        maxWidth: 0,
        maxHeight: 0,
        keepOriginalIfSmaller: true,
      },
      fields: [
        field("files", "Images to compress", "file"),
        field("format", "Output format", "select", [
          "auto",
          "jpeg",
          "webp",
          "avif",
          "png",
        ]),
        field("quality", "Quality (1–100)", "number"),
        field("maxWidth", "Max width px (0 = keep)", "number"),
        field("maxHeight", "Max height px (0 = keep)", "number"),
        field(
          "keepOriginalIfSmaller",
          "Keep original when re-encoding is larger",
          "boolean",
        ),
      ],
      run: async ({ input, ctx, engine }) => {
        const files = await h.readFileList(
          input.files as { name: string; bytes?: unknown; fileId?: string }[],
          ctx,
        );
        const entries: Record<string, unknown>[] = [];
        const successful: { name: string; bytes: Uint8Array }[] = [];
        let totalOriginal = 0;
        let totalResult = 0;
        let firstMeta: {
          width: number;
          height: number;
          originalWidth: number;
          originalHeight: number;
        } | null = null;
        for (const [index, file] of files.entries()) {
          totalOriginal += file.bytes.length;
          try {
            const result = await engine.compressImage(file.bytes, {
              format: input.format as "auto" | "jpeg" | "webp" | "avif" | "png",
              quality: Number(input.quality),
              maxWidth: Number(input.maxWidth) || 0,
              maxHeight: Number(input.maxHeight) || 0,
              keepOriginalIfSmaller: Boolean(input.keepOriginalIfSmaller),
              environment: ctx.environment,
              signal: ctx.signal,
            });
            const base =
              file.name.replace(/\.[^.]+$/, "") || `image-${index + 1}`;
            const outName = `${base}.${engineFormatExt(result.format)}`;
            successful.push({ name: outName, bytes: result.bytes });
            totalResult += result.bytes.length;
            entries.push({
              name: file.name,
              filename: outName,
              originalSize: file.bytes.length,
              size: result.bytes.length,
              reduction: result.reduction,
              format: result.format,
              width: result.width,
              height: result.height,
              status: "completed",
            });
            if (!firstMeta)
              firstMeta = {
                width: result.width,
                height: result.height,
                originalWidth: result.originalWidth,
                originalHeight: result.originalHeight,
              };
          } catch (error) {
            const message =
              error instanceof Error
                ? error.message
                : "This file could not be compressed.";
            entries.push({
              name: file.name,
              originalSize: file.bytes.length,
              status: "failed",
              error: message,
            });
          }
          ctx.progress(0.2 + ((index + 1) / files.length) * 0.7);
        }
        if (!successful.length)
          throw toolError(
            "ALL_FILES_FAILED",
            `No files could be compressed. ${String(entries[0]?.error ?? "")}`.trim(),
          );
        const zip = await h.zipBytes(successful);
        ctx.progress(1);
        const meta = firstMeta ?? {
          width: 1,
          height: 1,
          originalWidth: 1,
          originalHeight: 1,
        };
        return {
          bytes: zip,
          filename: "bulk-compressed.zip",
          format: "zip",
          mime: "application/zip",
          width: meta.width,
          height: meta.height,
          originalWidth: meta.originalWidth,
          originalHeight: meta.originalHeight,
          originalSize: totalOriginal,
          extra: {
            entryCount: successful.length,
            failedCount: entries.filter((entry) => entry.status === "failed")
              .length,
            totalOriginal,
            totalResult,
            entries,
            warnings: entries.some((entry) => entry.status === "failed")
              ? [
                  "Some files failed and are listed in entries with status=failed.",
                ]
              : [],
          },
        };
      },
      timeoutMs: 180_000,
      complexity: "heavy",
      notes: [
        "Files are processed sequentially to bound memory use, with per-file errors recorded instead of failing the whole batch.",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "optimize_images_for_web",
      name: "Optimize images for websites",
      slug: "optimize-for-web",
      description:
        "Resize oversized images to web-friendly dimensions, convert to WebP, JPEG or AVIF, compress and strip metadata for faster websites — packaged as ZIP.",
      topics: ["compress"],
      filesField: true,
      inputShape: {
        files: z.array(h.multiFileItem).min(1).max(20),
        maxWidth: z.number().int().min(64).max(8000).default(1920),
        maxHeight: z.number().int().min(64).max(8000).default(1920),
        quality: z.number().int().min(1).max(100).default(78),
        format: z.enum(["webp", "jpeg", "avif"]).default("webp"),
        background: z.string().max(20).default("#ffffff"),
      },
      outputExtras: {
        entries: z.array(COMPRESSED_ENTRY).max(20).optional(),
        entryCount: z.number().int().positive().optional(),
        totalOriginal: z.number().int().nonnegative().optional(),
        totalResult: z.number().int().nonnegative().optional(),
      },
      example: {
        files: [
          { name: "hero.png", bytes: f.examplePngBytes },
          { name: "card.jpg", bytes: f.exampleJpegBytes },
        ],
        maxWidth: 1920,
        maxHeight: 1920,
        quality: 78,
        format: "webp",
        background: "#ffffff",
      },
      fields: [
        field("files", "Images to optimize", "file"),
        field("maxWidth", "Max width px (64–8000)", "number"),
        field("maxHeight", "Max height px (64–8000)", "number"),
        field("quality", "Quality (1–100)", "number"),
        field("format", "Output format", "select", ["webp", "jpeg", "avif"]),
        field("background", "Background for JPEG flattening"),
      ],
      run: async ({ input, ctx, engine }) => {
        const files = await h.readFileList(
          input.files as { name: string; bytes?: unknown; fileId?: string }[],
          ctx,
        );
        const format = String(input.format) as "webp" | "jpeg" | "avif";
        const maxWidth = Number(input.maxWidth);
        const maxHeight = Number(input.maxHeight);
        const quality = Number(input.quality);
        const background = engine.colorToRgb(
          String(input.background ?? "#ffffff"),
        );
        const successful: { name: string; bytes: Uint8Array }[] = [];
        const entries: Record<string, unknown>[] = [];
        let totalOriginal = 0;
        let totalResult = 0;
        let firstMeta: {
          width: number;
          height: number;
          originalWidth: number;
          originalHeight: number;
        } | null = null;
        for (const [index, file] of files.entries()) {
          try {
            const raster = await engine.decodeRaster(file.bytes, {
              environment: ctx.environment,
              signal: ctx.signal,
            });
            const scale = Math.min(
              1,
              maxWidth / raster.width,
              maxHeight / raster.height,
            );
            const target =
              scale < 1
                ? engine.resizeHighQuality(raster, {
                    width: Math.max(1, Math.round(raster.width * scale)),
                    height: Math.max(1, Math.round(raster.height * scale)),
                  })
                : raster;
            const encoded = await engine.encodeRaster(target, {
              format,
              quality,
              background,
              environment: ctx.environment,
              signal: ctx.signal,
            });
            const base =
              file.name.replace(/\.[^.]+$/, "") || `image-${index + 1}`;
            const outName = `${base}-web.${engineFormatExt(format)}`;
            successful.push({ name: outName, bytes: encoded });
            totalOriginal += file.bytes.length;
            totalResult += encoded.length;
            entries.push({
              name: file.name,
              filename: outName,
              originalSize: file.bytes.length,
              size: encoded.length,
              reduction: file.bytes.length
                ? 1 - encoded.length / file.bytes.length
                : 0,
              format,
              width: target.width,
              height: target.height,
              status: "completed",
            });
            if (!firstMeta)
              firstMeta = {
                width: target.width,
                height: target.height,
                originalWidth: raster.width,
                originalHeight: raster.height,
              };
          } catch (error) {
            entries.push({
              name: file.name,
              status: "failed",
              error:
                error instanceof Error
                  ? error.message
                  : "This image could not be optimized.",
            });
          }
          ctx.progress(0.2 + ((index + 1) / files.length) * 0.7);
        }
        if (!successful.length)
          throw toolError(
            "ALL_FILES_FAILED",
            "No images could be optimized for the web.",
          );
        const zip = await h.zipBytes(successful);
        ctx.progress(1);
        const meta = firstMeta ?? {
          width: 1,
          height: 1,
          originalWidth: 1,
          originalHeight: 1,
        };
        return {
          bytes: zip,
          filename: "web-optimized-images.zip",
          format: "zip",
          mime: "application/zip",
          width: meta.width,
          height: meta.height,
          originalWidth: meta.originalWidth,
          originalHeight: meta.originalHeight,
          originalSize: totalOriginal,
          extra: {
            entries,
            entryCount: successful.length,
            totalOriginal,
            totalResult,
          },
        };
      },
      timeoutMs: 180_000,
      complexity: "heavy",
      notes: [
        "Every output is re-encoded, which strips EXIF/GPS/XMP metadata and applies EXIF orientation to pixels.",
        "Images already within both maximum dimensions keep their dimensions; larger images are scaled proportionally.",
      ],
    }),
  );

  tools.push(
    h.defineSingle({
      id: "progressive_jpeg",
      name: "Progressive JPEG converter",
      slug: "progressive-jpeg",
      description:
        "Encode images as genuinely progressive JPEG (MozJPEG WASM / Skia test path) for faster perceived loading.",
      topics: ["compress"],
      inputShape: {
        quality: z.number().int().min(1).max(100).default(82),
        maxWidth: z.number().int().min(0).max(12_000).default(0),
        maxHeight: z.number().int().min(0).max(12_000).default(0),
        background: z.string().max(20).default("#ffffff"),
        outputName: z.string().max(100).optional(),
      },
      outputExtras: {
        progressive: z.boolean().optional(),
        verifiedProgressive: z.boolean().optional(),
        originalFormat: z.string().optional(),
        reduction: z.number().optional(),
      },
      expectedFormats: ["jpeg", "png", "webp", "avif", "tiff", "bmp", "gif"],
      example: {
        bytes: f.exampleJpegBytes,
        quality: 82,
        maxWidth: 0,
        maxHeight: 0,
        background: "#ffffff",
      },
      fields: [
        field("bytes", "Image file", "file"),
        field("quality", "JPEG quality (1–100)", "number"),
        field("maxWidth", "Max width px (0 = keep)", "number"),
        field("maxHeight", "Max height px (0 = keep)", "number"),
        field("background", "Background for transparent areas"),
        field("outputName", "Output filename (optional)"),
      ],
      run: async ({ input, ctx, bytes, info, engine }) => {
        let raster = await engine.decodeRaster(bytes, {
          environment: ctx.environment,
          signal: ctx.signal,
          progress: (value) => ctx.progress(value * 0.4),
        });
        const maxWidth = Number(input.maxWidth) || 0;
        const maxHeight = Number(input.maxHeight) || 0;
        if (
          (maxWidth && raster.width > maxWidth) ||
          (maxHeight && raster.height > maxHeight)
        ) {
          const scale = Math.min(
            maxWidth ? maxWidth / raster.width : 1,
            maxHeight ? maxHeight / raster.height : 1,
            1,
          );
          raster = engine.resizeHighQuality(raster, {
            width: Math.max(1, Math.round(raster.width * scale)),
            height: Math.max(1, Math.round(raster.height * scale)),
          });
        }
        const out = await engine.encodeRaster(raster, {
          format: "jpeg",
          quality: Number(input.quality),
          progressive: true,
          background: engine.colorToRgb(String(input.background ?? "#ffffff")),
          environment: ctx.environment,
          signal: ctx.signal,
        });
        const meta = engine.readImageMetadata(out);
        ctx.progress(1);
        return {
          bytes: out,
          filename: safeOutName(
            typeof input.outputName === "string" ? input.outputName : undefined,
            "progressive-image",
            "jpeg",
          ),
          format: "jpeg",
          mime: "image/jpeg",
          width: raster.width,
          height: raster.height,
          originalWidth: info.width,
          originalHeight: info.height,
          extra: {
            progressive: true,
            verifiedProgressive: Boolean(meta.progressive),
            originalFormat: info.format,
            reduction: bytes.length ? 1 - out.length / bytes.length : 0,
          },
        };
      },
      timeoutMs: 90_000,
      notes: [
        "Progressive JPEG is encoded with MozJPEG WASM (lazy, ~246 KB) in browsers and Node; the SOF2 marker is verified after encoding.",
        "Progressive encoding improves perceived loading, not necessarily final file size.",
      ],
    }),
  );

  return tools;
}

function engineFormatExt(format: string) {
  if (format === "jpeg") return "jpg";
  return format;
}

// Unused helper wrappers kept internal to avoid tree-shaking ambiguity.
export const __compressInternals = {
  engineFormatExt,
  compressionExtrasPlaceholder: true,
};
