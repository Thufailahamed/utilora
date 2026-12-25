import {
  PdfEngineError,
  loadPdfDocument,
  loadPdfLib,
  serializePdf,
  type PdfDocumentType,
} from "./core.ts";
import { renderPdfPages } from "./rendering.ts";
import {
  buildPdfFromRasterPages,
  type RasterPageInput,
} from "./raster-utils.ts";
import { clamp } from "./utils.ts";

export type CompressionPreset = "low" | "balanced" | "high" | "custom";

export type CompressOptions = {
  preset?: CompressionPreset;
  quality?: number;
  maxDimension?: number;
  stripMetadata?: boolean;
  /** Destructive: rasterize every page into a new image-only PDF. */
  rasterize?: boolean;
  dpi?: number;
  progress?: (value: number) => void;
  signal?: AbortSignal;
};

export type CompressionResult = {
  bytes: Uint8Array;
  pageCount: number;
  originalSize: number;
  resultSize: number;
  savedBytes: number;
  reduction: number;
  keptOriginal: boolean;
  preset: CompressionPreset;
  strategy: "image-optimization" | "rasterization" | "none";
  imagesOptimized: number;
  imagesResampled: number;
  imagesSkipped: number;
  rasterized: boolean;
  warnings: string[];
};

const PRESETS: Record<
  Exclude<CompressionPreset, "custom">,
  { quality: number; maxDimension: number; dpi: number }
> = {
  low: { quality: 88, maxDimension: 3000, dpi: 150 },
  balanced: { quality: 75, maxDimension: 2000, dpi: 120 },
  high: { quality: 55, maxDimension: 1400, dpi: 85 },
};

type StreamStats = {
  optimized: number;
  resampled: number;
  skipped: number;
};

type ImageStream = {
  contents: Uint8Array;
  dict: ReturnType<PdfDocumentType["context"]["obj"]> & {
    get: (key: unknown) => unknown;
    set: (key: unknown, value: unknown) => void;
    delete: (key: unknown) => void;
    lookup: (key: unknown) => unknown;
    has: (key: unknown) => boolean;
  };
};

async function optimizeImageStreams(
  doc: PdfDocumentType,
  options: { quality: number; maxDimension: number; signal?: AbortSignal },
  progress?: (value: number) => void,
): Promise<StreamStats> {
  const lib = await loadPdfLib();
  const { PDFName, PDFRawStream, PDFNumber } = lib;
  const imageEngine = await import("@utilora/image-engine");
  const stats: StreamStats = { optimized: 0, resampled: 0, skipped: 0 };
  // Use raw object references so replacing contents mutates the real stream.
  const rawStreams: { contents: Uint8Array; dict: unknown }[] = [];
  for (const [, obj] of doc.context.enumerateIndirectObjects())
    if (obj instanceof PDFRawStream) rawStreams.push(obj as never);
  const candidateStreams = rawStreams.filter(
    (stream) =>
      (stream.dict as unknown as ImageStream["dict"])
        .get(PDFName.of("Subtype"))
        ?.toString() === "/Image",
  );
  const decodeFunction = lib.decodePDFRawStream;
  let index = 0;
  for (const stream of candidateStreams) {
    index++;
    if (options.signal?.aborted)
      throw new PdfEngineError("CANCELLED", "Compression was cancelled.");
    const dict = stream.dict as unknown as ImageStream["dict"];
    try {
      if (dict.get(PDFName.of("ImageMask"))?.toString() === "true") {
        stats.skipped++;
        continue;
      }
      if (dict.get(PDFName.of("SMask")) || dict.get(PDFName.of("Mask"))) {
        stats.skipped++;
        continue;
      }
      const filter = dict.get(PDFName.of("Filter"))?.toString() ?? "";
      const colorSpace = dict.get(PDFName.of("ColorSpace"))?.toString() ?? "";
      const bits = Number(
        (
          dict.get(PDFName.of("BitsPerComponent")) as unknown as {
            asNumber?: () => number;
          }
        )?.asNumber?.() ?? 8,
      );
      const width = Number(
        (
          dict.get(PDFName.of("Width")) as unknown as {
            asNumber?: () => number;
          }
        )?.asNumber?.() ?? 0,
      );
      const height = Number(
        (
          dict.get(PDFName.of("Height")) as unknown as {
            asNumber?: () => number;
          }
        )?.asNumber?.() ?? 0,
      );
      if (!(width > 0 && height > 0) || bits !== 8) {
        stats.skipped++;
        continue;
      }
      let raster: {
        width: number;
        height: number;
        data: Uint8ClampedArray;
      } | null = null;
      let isAlreadyJpeg = false;
      if (filter === "/DCTDecode") {
        if (colorSpace !== "/DeviceRGB" && colorSpace !== "/DeviceGray") {
          stats.skipped++;
          continue;
        }
        // Embedded JPEGs contain no EXIF orientation; decode as-is.
        const decoded = await imageEngine.decodeImage(stream.contents, {
          environment: "node",
        });
        // In browsers the Node/pure path is unavailable for canvas-only; the
        // pure JPEG path is used above, which works in every runtime.
        raster = {
          width: decoded.width,
          height: decoded.height,
          data: decoded.data,
        };
        isAlreadyJpeg = true;
      } else if (
        filter === "/FlateDecode" &&
        (colorSpace === "/DeviceRGB" || colorSpace === "/DeviceGray")
      ) {
        const raw = decodeFunction(stream as never).decode();
        const channels = colorSpace === "/DeviceRGB" ? 3 : 1;
        if (raw.length < width * height * channels) {
          stats.skipped++;
          continue;
        }
        const rgba = new Uint8ClampedArray(width * height * 4);
        for (let i = 0; i < width * height; i++) {
          if (channels === 3) {
            rgba[i * 4] = raw[i * 3]!;
            rgba[i * 4 + 1] = raw[i * 3 + 1]!;
            rgba[i * 4 + 2] = raw[i * 3 + 2]!;
          } else {
            const value = raw[i]!;
            rgba[i * 4] = value;
            rgba[i * 4 + 1] = value;
            rgba[i * 4 + 2] = value;
          }
          rgba[i * 4 + 3] = 255;
        }
        raster = { width, height, data: rgba };
      } else {
        stats.skipped++;
        continue;
      }
      let finalRaster = raster;
      let resampled = false;
      const longest = Math.max(raster.width, raster.height);
      if (longest > options.maxDimension) {
        const scale = options.maxDimension / longest;
        const targetWidth = Math.max(1, Math.round(raster.width * scale));
        const targetHeight = Math.max(1, Math.round(raster.height * scale));
        finalRaster = imageEngine.resizeImage(raster, {
          width: targetWidth,
          height: targetHeight,
          fit: "stretch",
        });
        resampled = true;
      }
      const flattened = imageEngine.flattenAlpha(finalRaster, 255, 255, 255);
      const encoded = await imageEngine.encodeImage(flattened, {
        format: "jpeg",
        quality: options.quality,
        environment: "node",
      });
      const replace =
        encoded.length <
          stream.contents.length * (isAlreadyJpeg ? 0.985 : 1.005) ||
        (resampled && encoded.length < stream.contents.length * 1.15);
      if (replace) {
        stream.contents = encoded;
        dict.set(PDFName.of("Length"), PDFNumber.of(encoded.length));
        dict.set(PDFName.of("Filter"), PDFName.of("DCTDecode"));
        dict.set(PDFName.of("ColorSpace"), PDFName.of("DeviceRGB"));
        dict.set(PDFName.of("BitsPerComponent"), PDFNumber.of(8));
        dict.set(PDFName.of("Width"), PDFNumber.of(finalRaster.width));
        dict.set(PDFName.of("Height"), PDFNumber.of(finalRaster.height));
        if (dict.has(PDFName.of("DecodeParms")))
          dict.delete(PDFName.of("DecodeParms"));
        if (dict.has(PDFName.of("Decode"))) dict.delete(PDFName.of("Decode"));
        stats.optimized++;
        if (resampled) stats.resampled++;
      } else {
        stats.skipped++;
      }
    } catch {
      stats.skipped++;
    }
    progress?.(0.2 + (0.6 * index) / Math.max(1, candidateStreams.length));
  }
  return stats;
}

async function rebuildRasterized(
  input: Uint8Array,
  options: {
    dpi: number;
    quality: number;
    format?: "jpeg" | "png";
    stripMetadata?: boolean;
    progress?: (value: number) => void;
    signal?: AbortSignal;
  },
) {
  const format = options.format ?? "jpeg";
  const rendered = await renderPdfPages(input, {
    pages: "all",
    format,
    dpi: options.dpi,
    quality: options.quality,
    background: format === "jpeg" ? "#ffffff" : undefined,
    signal: options.signal,
    progress: (value) => options.progress?.(value * 0.9),
  });
  const rasterPages: RasterPageInput[] = rendered.pages.map((page) => ({
    widthPt: Math.round((page.width / (options.dpi / 72)) * 100) / 100,
    heightPt: Math.round((page.height / (options.dpi / 72)) * 100) / 100,
    bytes: page.bytes,
    format: page.format === "png" ? "png" : "jpeg",
  }));
  const bytes = await buildPdfFromRasterPages(rasterPages, {
    stripMetadata: options.stripMetadata !== false,
  });
  return { bytes, pageCount: rendered.pageCount };
}

async function optimizeDocument(
  input: Uint8Array,
  options: {
    quality: number;
    maxDimension: number;
    stripMetadata?: boolean;
    progress?: (value: number) => void;
    signal?: AbortSignal;
  },
) {
  const doc = await loadPdfDocument(input);
  const stats = await optimizeImageStreams(
    doc,
    {
      quality: options.quality,
      maxDimension: options.maxDimension,
      signal: options.signal,
    },
    options.progress,
  );
  if (options.stripMetadata) {
    doc.setTitle("");
    doc.setAuthor("");
    doc.setSubject("");
    doc.setKeywords([]);
    doc.setCreator("");
    doc.setProducer("Utilora PDF Engine");
    try {
      const { PDFName } = await loadPdfLib();
      doc.catalog.delete(PDFName.of("Metadata"));
    } catch {
      // ignore
    }
  }
  const bytes = await serializePdf(doc, { useObjectStreams: true });
  return { bytes, stats, pageCount: doc.getPageCount() };
}

/** Optimize a PDF with genuine image recompression/downsampling, or opt-in rasterization. */
export async function compressPdf(
  input: Uint8Array | ArrayLike<number>,
  options: CompressOptions = {},
): Promise<CompressionResult> {
  const original = input instanceof Uint8Array ? input : Uint8Array.from(input);
  const preset = options.preset ?? "balanced";
  const presetValues = preset === "custom" ? PRESETS.balanced : PRESETS[preset];
  const quality = clamp(
    Number(options.quality ?? presetValues.quality),
    10,
    100,
  );
  const maxDimension = Math.round(
    clamp(
      Number(options.maxDimension ?? presetValues.maxDimension),
      200,
      10000,
    ),
  );
  const dpi = clamp(Number(options.dpi ?? presetValues.dpi), 48, 300);
  // Validate input & page count up front.
  const sourceDoc = await loadPdfDocument(original);
  const pageCount = sourceDoc.getPageCount();
  const warnings: string[] = [];
  let resultBytes: Uint8Array;
  let strategy: CompressionResult["strategy"] = "none";
  let stats: StreamStats = { optimized: 0, resampled: 0, skipped: 0 };
  let rasterized = false;
  if (options.rasterize) {
    warnings.push(
      "Rasterization permanently converts every page to an image. Text is no longer searchable and links, forms, annotations and vector graphics are removed.",
    );
    const rebuilt = await rebuildRasterized(original, {
      dpi,
      quality,
      format: "jpeg",
      stripMetadata: options.stripMetadata !== false,
      progress: options.progress,
      signal: options.signal,
    });
    resultBytes = rebuilt.bytes;
    strategy = "rasterization";
    rasterized = true;
  } else {
    const optimized = await optimizeDocument(original, {
      quality,
      maxDimension,
      stripMetadata: options.stripMetadata,
      progress: options.progress,
      signal: options.signal,
    });
    resultBytes = optimized.bytes;
    stats = optimized.stats;
    strategy = "image-optimization";
    if (stats.optimized === 0)
      warnings.push(
        "No recompressible JPEG or RGB/grayscale Flate images were found. The PDF was structurally rewritten; for scanned or image-only PDFs, enable page rasterization (destructive) or Compress to target size.",
      );
  }
  const keptOriginal = resultBytes.length >= original.length;
  if (keptOriginal) {
    warnings.push(
      "The optimized document was not smaller than the original, so the original file is returned unchanged.",
    );
    resultBytes = original;
  }
  const resultSize = resultBytes.length;
  const reduction = original.length > 0 ? 1 - resultSize / original.length : 0;
  options.progress?.(1);
  return {
    bytes: resultBytes,
    pageCount,
    originalSize: original.length,
    resultSize,
    savedBytes: Math.max(0, original.length - resultSize),
    reduction: keptOriginal ? 0 : reduction,
    keptOriginal,
    preset,
    strategy: keptOriginal ? "none" : strategy,
    imagesOptimized: stats.optimized,
    imagesResampled: stats.resampled,
    imagesSkipped: stats.skipped,
    rasterized,
    warnings,
  };
}

/* -------------------------------------------------------------------------- */
/* Target-size compression                                                    */
/* -------------------------------------------------------------------------- */

export type TargetSizeAttempt = {
  strategy: "image-optimization" | "rasterization";
  quality: number;
  maxDimension?: number;
  dpi?: number;
  size: number;
};

export type CompressToTargetOptions = {
  targetBytes: number;
  allowRasterize?: boolean;
  stripMetadata?: boolean;
  progress?: (value: number) => void;
  signal?: AbortSignal;
};

const IMAGE_ATTEMPTS: { quality: number; maxDimension: number }[] = [
  { quality: 80, maxDimension: 2400 },
  { quality: 65, maxDimension: 2000 },
  { quality: 50, maxDimension: 1600 },
  { quality: 38, maxDimension: 1200 },
  { quality: 28, maxDimension: 900 },
  { quality: 20, maxDimension: 700 },
];

const RASTER_ATTEMPTS: { dpi: number; quality: number }[] = [
  { dpi: 150, quality: 72 },
  { dpi: 120, quality: 62 },
  { dpi: 96, quality: 52 },
  { dpi: 72, quality: 42 },
  { dpi: 60, quality: 32 },
  { dpi: 48, quality: 24 },
  { dpi: 36, quality: 18 },
];

/** Bounded iterative optimization to reach a target byte size, returning the closest honest result. */
export async function compressPdfToTargetSize(
  input: Uint8Array | ArrayLike<number>,
  options: CompressToTargetOptions,
) {
  const original = input instanceof Uint8Array ? input : Uint8Array.from(input);
  const targetBytes = Math.round(Number(options.targetBytes));
  if (
    !Number.isInteger(targetBytes) ||
    targetBytes < 10_000 ||
    targetBytes > 100 * 1024 * 1024
  )
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Target size must be between 10 KB and 100 MB.",
    );
  const sourceDoc = await loadPdfDocument(original);
  const pageCount = sourceDoc.getPageCount();
  const allowRasterize = options.allowRasterize !== false;
  const attempts: TargetSizeAttempt[] = [];
  const warnings: string[] = [];
  if (original.length <= targetBytes) {
    return {
      bytes: original,
      pageCount,
      targetBytes,
      originalSize: original.length,
      resultSize: original.length,
      targetMet: true,
      keptOriginal: true,
      strategyUsed: "none" as const,
      rasterized: false,
      attempts,
      warnings: ["The original PDF is already at or below the target size."],
    };
  }
  let best: {
    bytes: Uint8Array;
    strategy: "image-optimization" | "rasterization";
    rasterized: boolean;
    description: string;
  } | null = null;
  const maxAttempts = allowRasterize ? 10 : IMAGE_ATTEMPTS.length;
  let attemptCount = 0;
  const record = (
    strategy: "image-optimization" | "rasterization",
    quality: number,
    size: number,
    bytes: Uint8Array,
    rasterized: boolean,
    extra: { maxDimension?: number; dpi?: number; description: string },
  ) => {
    attempts.push({
      strategy,
      quality,
      ...(extra.maxDimension ? { maxDimension: extra.maxDimension } : {}),
      ...(extra.dpi ? { dpi: extra.dpi } : {}),
      size,
    });
    if (!best || size < best.bytes.length)
      best = { bytes, strategy, rasterized, description: extra.description };
    return size <= targetBytes;
  };
  let met = false;
  for (const candidate of IMAGE_ATTEMPTS) {
    if (attemptCount >= maxAttempts) break;
    if (options.signal?.aborted)
      throw new PdfEngineError("CANCELLED", "Compression was cancelled.");
    attemptCount++;
    try {
      const optimized = await optimizeDocument(original, {
        quality: candidate.quality,
        maxDimension: candidate.maxDimension,
        stripMetadata: options.stripMetadata,
        signal: options.signal,
      });
      const size = Math.min(optimized.bytes.length, original.length);
      const bytes =
        optimized.bytes.length <= original.length ? optimized.bytes : original;
      if (
        record("image-optimization", candidate.quality, size, bytes, false, {
          maxDimension: candidate.maxDimension,
          description: `image-optimization q${candidate.quality} max ${candidate.maxDimension}px`,
        })
      ) {
        met = true;
        break;
      }
    } catch (error) {
      if (error instanceof PdfEngineError && error.code === "CANCELLED")
        throw error;
      warnings.push("An image-optimization attempt failed and was skipped.");
    }
    options.progress?.((attemptCount / maxAttempts) * 0.65);
    // Small yield so UI/progress can paint during iterative attempts.
    await Promise.resolve();
  }
  if (!met && allowRasterize) {
    for (const candidate of RASTER_ATTEMPTS) {
      if (attemptCount >= maxAttempts) break;
      if (options.signal?.aborted)
        throw new PdfEngineError("CANCELLED", "Compression was cancelled.");
      attemptCount++;
      try {
        const rebuilt = await rebuildRasterized(original, {
          dpi: candidate.dpi,
          quality: candidate.quality,
          format: "jpeg",
          stripMetadata: options.stripMetadata !== false,
          signal: options.signal,
        });
        const size = rebuilt.bytes.length;
        const bytes = size <= original.length ? rebuilt.bytes : original;
        if (
          record(
            "rasterization",
            candidate.quality,
            Math.min(size, original.length),
            bytes,
            true,
            {
              dpi: candidate.dpi,
              description: `rasterization ${candidate.dpi} DPI q${candidate.quality}`,
            },
          )
        ) {
          met = true;
          break;
        }
      } catch (error) {
        if (error instanceof PdfEngineError && error.code === "CANCELLED")
          throw error;
        warnings.push(
          `A ${candidate.dpi} DPI rasterization attempt failed and was skipped.`,
        );
      }
      options.progress?.(0.65 + (attemptCount / maxAttempts) * 0.3);
      await Promise.resolve();
    }
  }
  const finalBest = best as {
    bytes: Uint8Array;
    strategy: "image-optimization" | "rasterization";
    rasterized: boolean;
    description: string;
  } | null;
  if (!finalBest) {
    throw new PdfEngineError(
      "COMPRESSION_FAILED",
      "No compression strategy could produce a valid output for this PDF.",
    );
  }
  const resultBytes =
    finalBest.bytes.length <= original.length ? finalBest.bytes : original;
  const resultSize = resultBytes.length;
  const targetMet = resultSize <= targetBytes;
  if (targetMet && !met) met = true;
  if (!targetMet)
    warnings.push(
      `The target of ${(targetBytes / 1024).toFixed(0)} KB could not be reached. The closest achievable result is ${(resultSize / 1024).toFixed(0)} KB; reaching the exact target would require unacceptable quality loss or removing content.`,
    );
  if (finalBest.rasterized)
    warnings.push(
      "The result uses page rasterization: text is no longer searchable and forms, links and vector content are flattened.",
    );
  options.progress?.(1);
  return {
    bytes:
      finalBest.bytes.length <= original.length ? finalBest.bytes : original,
    pageCount,
    targetBytes,
    originalSize: original.length,
    resultSize,
    targetMet,
    keptOriginal: finalBest.bytes.length > original.length,
    strategyUsed: (finalBest.bytes.length <= original.length
      ? finalBest.strategy
      : "none") as "image-optimization" | "rasterization" | "none",
    rasterized:
      finalBest.rasterized && finalBest.bytes.length <= original.length,
    attempts,
    warnings: warnings.slice(0, 6),
  };
}
