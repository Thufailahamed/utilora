export * from "./core.ts";
export * from "./ai.ts";
export * from "./runtime.ts";
export * from "./filters.ts";
export * from "./processing.ts";
export * from "./gif.ts";
export * from "./heic.ts";
export * from "./metadata.ts";
export * from "./presets.ts";
export * from "./compositing.ts";
export * from "./formats.ts";
export * from "./ocr.ts";

import {
  inspectImage,
  type ImageInfo,
  type ImageRuntimeEnvironment,
  type RasterImage,
} from "./core.ts";
import {
  decodeRaster,
  encodeRaster,
  isNodeEnvironment,
  type ImageEncodeFormat,
} from "./runtime.ts";
import {
  readImageMetadata,
  stripJpegMetadataLossless,
  stripPngMetadataLossless,
  stripWebpMetadataLossless,
} from "./metadata.ts";
import { decodeGifFrames, encodeGifAnimation } from "./gif.ts";
import { flattenAlpha } from "./core.ts";
import { resizeHighQuality } from "./filters.ts";

/* Metadata removal */

export type RemoveMetadataOptions = {
  quality?: number;
  /** Preserve ICC color profile chunks where the container supports it. */
  keepColorProfile?: boolean;
  /** Force decode + re-encode instead of container-level stripping. */
  reencode?: boolean;
  environment?: ImageRuntimeEnvironment;
  signal?: AbortSignal;
};

export type RemoveMetadataResult = {
  bytes: Uint8Array;
  format: string;
  width: number;
  height: number;
  method: "lossless-container" | "reencode";
  orientationApplied: boolean;
  originalSize: number;
  resultSize: number;
  remaining: {
    exif: boolean;
    gps: boolean;
    xmp: boolean;
    iptc: boolean;
    icc: boolean;
    text: boolean;
    thumbnail: boolean;
  };
  warnings: string[];
};

/**
 * Remove EXIF, GPS, XMP, IPTC, comments/text chunks, embedded thumbnails and
 * (by default) ICC profiles. When no orientation/format constraint requires
 * re-encoding, metadata is stripped at the container level so pixels remain
 * bit-identical. When EXIF orientation is not 1 the pixels are rotated to
 * preserve the visual orientation before removing the orientation tag.
 */
export async function removeImageMetadata(
  input: Uint8Array | ArrayLike<number>,
  options: RemoveMetadataOptions = {},
): Promise<RemoveMetadataResult> {
  const bytes =
    input instanceof Uint8Array
      ? input
      : Uint8Array.from(input as ArrayLike<number>);
  const info = inspectImage(bytes);
  const orientation = info.orientation ?? 1;
  const originalSize = bytes.length;
  const warnings: string[] = [];
  let output: Uint8Array;
  let method: "lossless-container" | "reencode";
  let orientationApplied = false;

  if (options.reencode || orientation > 1 || info.format === "avif") {
    const raster = await decodeRaster(bytes, {
      environment: options.environment,
      signal: options.signal,
    });
    // decodeRaster already applies EXIF orientation.
    orientationApplied = orientation > 1;
    const format: ImageEncodeFormat =
      info.format === "png" ||
      info.format === "jpeg" ||
      info.format === "webp" ||
      info.format === "avif" ||
      info.format === "gif"
        ? info.format
        : "png";
    if (info.format === "gif") {
      const decoded = await decodeGifFrames(bytes);
      const minDelay = Math.min(
        ...decoded.frames.map((frame) => frame.delayMs),
      );
      output = await encodeGifAnimation(
        decoded.frames.map((frame) => ({
          image: frame.image,
          delayMs: frame.delayMs,
        })),
        { width: decoded.width, height: decoded.height, delayMs: minDelay },
      );
      warnings.push(
        `GIF re-encoded with ${decoded.frames.length} frame${decoded.frames.length === 1 ? "" : "s"}; comment and application extensions were dropped.`,
      );
    } else {
      output = await encodeRaster(raster, {
        format,
        quality:
          options.quality ??
          (format === "jpeg"
            ? 92
            : format === "webp"
              ? 90
              : format === "avif"
                ? 62
                : 90),
        environment: options.environment,
        signal: options.signal,
      });
    }
    if (options.keepColorProfile && info.format !== "gif")
      warnings.push(
        "The ICC color profile could not be preserved during re-encoding and was removed.",
      );
    method = "reencode";
    void raster;
  } else if (info.format === "png") {
    output = stripPngMetadataLossless(bytes, {
      keepColorProfile: options.keepColorProfile,
    });
    method = "lossless-container";
  } else if (info.format === "jpeg") {
    output = stripJpegMetadataLossless(bytes, {
      keepColorProfile: options.keepColorProfile,
    });
    method = "lossless-container";
  } else if (info.format === "webp") {
    output = stripWebpMetadataLossless(bytes, {
      keepColorProfile: options.keepColorProfile,
    });
    method = "lossless-container";
  } else {
    throw new Error(
      `Metadata removal supports JPEG, PNG, WebP, AVIF and GIF. ${info.format.toUpperCase()} is not supported; convert it first.`,
    );
  }

  const after = readImageMetadata(output);
  if (
    after.exif.present ||
    after.exif.gps ||
    after.xmp ||
    after.iptc ||
    after.pngText.Comment ||
    Object.keys(after.pngText).length > 0
  ) {
    warnings.push(
      "Some non-standard metadata may remain in an unsupported container segment.",
    );
  }
  return {
    bytes: output,
    format: info.format === "gif" ? "gif" : info.format,
    width: after.width,
    height: after.height,
    method,
    orientationApplied,
    originalSize,
    resultSize: output.length,
    remaining: {
      exif: after.exif.present,
      gps: Boolean(after.exif.gps),
      xmp: Boolean(after.xmp),
      iptc: Boolean(after.iptc),
      icc: Boolean(after.iccProfile?.present),
      text: Object.keys(after.pngText).length > 0,
      thumbnail: after.embeddedThumbnail,
    },
    warnings,
  };
}

/* PNG lossless optimisation via OxiPNG WASM */

export async function optimizePng(
  input: Uint8Array,
  options: {
    level?: number;
    environment?: ImageRuntimeEnvironment;
  } = {},
): Promise<{ bytes: Uint8Array; optimized: boolean; savedBytes: number }> {
  const original = input;
  try {
    const module = (await import("@jsquash/oxipng/optimise.js")) as unknown as {
      default: (
        data: ArrayBuffer,
        options?: {
          level?: number;
          interlace?: boolean;
          optimiseAlpha?: boolean;
        },
      ) => Promise<ArrayBuffer>;
      init: (input?: unknown) => Promise<unknown>;
    };
    if (isNodeEnvironment(options.environment)) {
      const moduleName = "node:module";
      const fsName = "node:fs";
      const { createRequire } = (await import(
        /* webpackIgnore: true */ moduleName
      )) as {
        createRequire: (url: string) => { resolve: (id: string) => string };
      };
      const fs = (await import(/* webpackIgnore: true */ fsName)) as {
        readFileSync: (path: string) => Uint8Array;
      };
      const require = createRequire(import.meta.url);
      const directory = require
        .resolve("@jsquash/oxipng/package.json")
        .replace(/package\.json$/, "");
      const wasm = fs.readFileSync(
        `${directory}codec/pkg/squoosh_oxipng_bg.wasm`,
      );
      await module.init(wasm);
    } else if (typeof location !== "undefined") {
      await module.init(`${location.origin}/image-wasm/squoosh_oxipng_bg.wasm`);
    }
    const buffer = input.buffer.slice(
      input.byteOffset,
      input.byteOffset + input.byteLength,
    ) as ArrayBuffer;
    const result = await module.default(buffer, {
      level: Math.max(0, Math.min(6, Math.round(options.level ?? 2))),
      interlace: false,
      optimiseAlpha: true,
    });
    const bytes = new Uint8Array(result);
    if (bytes.length > 8 && bytes.length < original.length && bytes[0] === 0x89)
      return {
        bytes,
        optimized: true,
        savedBytes: original.length - bytes.length,
      };
    return { bytes: original, optimized: false, savedBytes: 0 };
  } catch {
    return { bytes: original, optimized: false, savedBytes: 0 };
  }
}

/* Compression */

export type CompressImageOptions = {
  /** Output format. "auto" keeps a supported input format. */
  format?: "auto" | "jpeg" | "webp" | "avif" | "png";
  quality?: number;
  lossless?: boolean;
  progressive?: boolean;
  /** Optional downscale constraints. Dimensions are never changed unless provided. */
  maxWidth?: number;
  maxHeight?: number;
  /** Background used when flattening transparency for JPEG. */
  background?: [number, number, number];
  /** Return original when re-encoding does not reduce size (same format). */
  keepOriginalIfSmaller?: boolean;
  stripMetadata?: boolean;
  environment?: ImageRuntimeEnvironment;
  signal?: AbortSignal;
  progress?: (value: number) => void;
};

export type CompressImageResult = {
  bytes: Uint8Array;
  format: ImageEncodeFormat;
  originalFormat: string;
  originalSize: number;
  resultSize: number;
  reduction: number;
  keptOriginal: boolean;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  quality: number;
  lossless: boolean;
  progressive: boolean;
  pngOptimized: boolean;
  warnings: string[];
};

function resolveOutputFormat(
  info: ImageInfo,
  requested: CompressImageOptions["format"],
  hasAlpha: boolean,
): ImageEncodeFormat {
  if (requested && requested !== "auto") return requested;
  if (info.format === "jpeg") return "jpeg";
  if (info.format === "webp") return "webp";
  if (info.format === "avif") return "avif";
  if (info.format === "png") return hasAlpha ? "png" : "png";
  return hasAlpha ? "webp" : "jpeg";
}

/** Genuine image compression with optional downscale, format change and PNG optimisation. */
export async function compressImage(
  input: Uint8Array | ArrayLike<number>,
  options: CompressImageOptions = {},
): Promise<CompressImageResult> {
  const bytes =
    input instanceof Uint8Array
      ? input
      : Uint8Array.from(input as ArrayLike<number>);
  const info = inspectImage(bytes);
  options.progress?.(0.05);
  let raster = await decodeRaster(bytes, {
    environment: options.environment,
    signal: options.signal,
    progress: (value) => options.progress?.(0.05 + value * 0.25),
  });
  const originalWidth = raster.width;
  const originalHeight = raster.height;
  const maxWidth =
    options.maxWidth && options.maxWidth > 0 ? options.maxWidth : 0;
  const maxHeight =
    options.maxHeight && options.maxHeight > 0 ? options.maxHeight : 0;
  if (
    (maxWidth && raster.width > maxWidth) ||
    (maxHeight && raster.height > maxHeight)
  ) {
    const scale = Math.min(
      maxWidth ? maxWidth / raster.width : 1,
      maxHeight ? maxHeight / raster.height : 1,
      1,
    );
    raster = resizeHighQuality(raster, {
      width: Math.max(1, Math.round(raster.width * scale)),
      height: Math.max(1, Math.round(raster.height * scale)),
    });
  }
  options.progress?.(0.4);
  const hasAlpha = (() => {
    for (let i = 3; i < raster.data.length; i += 4)
      if (raster.data[i]! < 250) return true;
    return info.hasAlpha === true && raster.width * raster.height > 0
      ? hasAlphaFromRaster(raster)
      : false;
  })();
  const format = resolveOutputFormat(info, options.format, hasAlpha);
  const quality = Math.max(1, Math.min(100, Math.round(options.quality ?? 80)));
  let output = await encodeRaster(raster, {
    format,
    quality,
    environment: options.environment,
    signal: options.signal,
    background: options.background,
    lossless: options.lossless && (format === "avif" || format === "webp"),
    progressive: options.progressive && format === "jpeg",
  });
  let pngOptimized = false;
  if (format === "png" && !options.lossless) {
    const optimized = await optimizePng(output, {
      level: 2 + Math.round((quality / 100) * 4),
      environment: options.environment,
    });
    if (optimized.optimized) {
      output = optimized.bytes;
      pngOptimized = true;
    }
  }
  options.progress?.(0.85);
  const keepOriginal = options.keepOriginalIfSmaller !== false;
  const sameFormat = format === info.format;
  let keptOriginal = false;
  const warnings: string[] = [];
  if (
    keepOriginal &&
    sameFormat &&
    !options.progressive &&
    output.length >= bytes.length
  ) {
    output = bytes;
    keptOriginal = true;
    warnings.push(
      "Re-encoding did not produce a smaller file, so the original bytes were kept.",
    );
  } else if (output.length >= bytes.length) {
    warnings.push(
      "The output is not smaller than the original. Keep the original if size matters, or lower quality or dimensions.",
    );
  }
  if (hasAlpha && format === "jpeg")
    warnings.push(
      "Transparent pixels were flattened against the chosen background color for JPEG output.",
    );
  options.progress?.(1);
  return {
    bytes: output,
    format,
    originalFormat: info.format,
    originalSize: bytes.length,
    resultSize: output.length,
    reduction: bytes.length ? 1 - output.length / bytes.length : 0,
    keptOriginal,
    width: keptOriginal ? info.width : raster.width,
    height: keptOriginal ? info.height : raster.height,
    originalWidth,
    originalHeight,
    quality,
    lossless: Boolean(options.lossless),
    progressive: Boolean(options.progressive && format === "jpeg"),
    pngOptimized,
    warnings,
  };
}

function hasAlphaFromRaster(raster: RasterImage) {
  for (let i = 3; i < raster.data.length; i += 4)
    if (raster.data[i]! < 250) return true;
  return false;
}

export type TargetSizeAttempt = {
  attempt: number;
  quality: number;
  width: number;
  height: number;
  size: number;
};

export type CompressToTargetOptions = {
  /** Target size in bytes (e.g. 50 * 1024). */
  targetBytes: number;
  format?: "auto" | "jpeg" | "webp" | "avif";
  minQuality?: number;
  maxIterations?: number;
  allowResize?: boolean;
  minDimension?: number;
  preserveTransparency?: boolean;
  background?: [number, number, number];
  environment?: ImageRuntimeEnvironment;
  signal?: AbortSignal;
  progress?: (value: number) => void;
};

export type CompressToTargetResult = {
  bytes: Uint8Array;
  format: ImageEncodeFormat;
  originalFormat: string;
  originalSize: number;
  resultSize: number;
  targetBytes: number;
  targetMet: boolean;
  keptOriginal: boolean;
  width: number;
  height: number;
  originalWidth: number;
  originalHeight: number;
  quality: number;
  attempts: TargetSizeAttempt[];
  attemptsUsed: number;
  finalQuality: number;
  finalWidth: number;
  finalHeight: number;
  warnings: string[];
};

/**
 * Bounded iterative optimization toward a target file size. Search is limited
 * by maxIterations (default 18, maximum 40). If the target is unreachable
 * within quality/dimension constraints, returns the smallest result found and
 * reports targetMet=false honestly.
 */
export async function compressToTargetSize(
  input: Uint8Array | ArrayLike<number>,
  options: CompressToTargetOptions,
): Promise<CompressToTargetResult> {
  const bytes =
    input instanceof Uint8Array
      ? input
      : Uint8Array.from(input as ArrayLike<number>);
  const info = inspectImage(bytes);
  const targetBytes = Math.max(1, Math.round(options.targetBytes));
  const minQuality = Math.max(
    1,
    Math.min(100, Math.round(options.minQuality ?? 20)),
  );
  const maxIterations = Math.max(
    1,
    Math.min(40, Math.round(options.maxIterations ?? 18)),
  );
  const minDimension = Math.max(32, Math.round(options.minDimension ?? 320));
  const allowResize = options.allowResize ?? true;
  const originalSize = bytes.length;
  let raster = await decodeRaster(bytes, {
    environment: options.environment,
    signal: options.signal,
    progress: (value) => options.progress?.(value * 0.15),
  });
  const originalWidth = raster.width;
  const originalHeight = raster.height;
  let hasAlpha = hasAlphaFromRaster(raster);
  if (options.preserveTransparency === false && hasAlpha) {
    raster = flattenAlpha(raster, ...(options.background ?? [255, 255, 255]));
    hasAlpha = false;
  }
  const requested = options.format ?? "auto";
  let format: ImageEncodeFormat;
  if (requested !== "auto") format = requested;
  else if (
    (info.format === "jpeg" ||
      info.format === "webp" ||
      info.format === "avif") &&
    (hasAlpha ? info.format !== "jpeg" : true)
  )
    format = info.format;
  else format = hasAlpha ? "webp" : "jpeg";
  // If the original already satisfies the target and no conversion/dimension
  // reduction is required, keep it untouched.
  if (
    originalSize <= targetBytes &&
    (requested === "auto" || format === info.format) &&
    format === info.format
  ) {
    return {
      bytes,
      format,
      originalFormat: info.format,
      originalSize,
      resultSize: originalSize,
      targetBytes,
      targetMet: true,
      keptOriginal: true,
      width: originalWidth,
      height: originalHeight,
      originalWidth,
      originalHeight,
      quality: 100,
      attempts: [],
      attemptsUsed: 0,
      finalQuality: 100,
      finalWidth: originalWidth,
      finalHeight: originalHeight,
      warnings: [
        "The original file already meets the target size and was kept.",
      ],
    };
  }
  const attempts: TargetSizeAttempt[] = [];
  let attemptCount = 0;
  let best: {
    bytes: Uint8Array;
    quality: number;
    width: number;
    height: number;
  } | null = null;
  const encodeAt = async (
    image: RasterImage,
    quality: number,
  ): Promise<Uint8Array> => {
    attemptCount++;
    const output = await encodeRaster(image, {
      format,
      quality,
      environment: options.environment,
      signal: options.signal,
    });
    attempts.push({
      attempt: attemptCount,
      quality,
      width: image.width,
      height: image.height,
      size: output.length,
    });
    options.progress?.(0.15 + (attemptCount / maxIterations) * 0.8);
    return output;
  };
  const consider = (
    output: Uint8Array,
    quality: number,
    image: RasterImage,
  ) => {
    if (!best || output.length < best.bytes.length)
      best = {
        bytes: output,
        quality,
        width: image.width,
        height: image.height,
      };
  };
  // Phase 1: binary-ish quality search at full resolution.
  let low = minQuality;
  let high = 100;
  let foundAtFullSize = false;
  for (let step = 0; step < 7 && attemptCount < maxIterations; step++) {
    const quality = Math.round((low + high) / 2);
    const output = await encodeAt(raster, quality);
    consider(output, quality, raster);
    if (output.length <= targetBytes) {
      foundAtFullSize = true;
      low = Math.min(100, quality + 1);
      if (high - low <= 2) break;
    } else {
      high = quality - 1;
      if (high < low) break;
    }
  }
  // Phase 2: dimension reduction if still not reached.
  let scale = 1;
  const working = raster;
  while (
    !foundAtFullSize &&
    allowResize &&
    attemptCount < maxIterations &&
    Math.max(1, Math.round(originalWidth * scale)) > minDimension &&
    Math.max(1, Math.round(originalHeight * scale)) > minDimension
  ) {
    scale *= 0.8;
    const width = Math.max(minDimension, Math.round(originalWidth * scale));
    const height = Math.max(minDimension, Math.round(originalHeight * scale));
    const resized = resizeHighQuality(working, { width, height });
    // Try a quality sweep (3 probes) on the resized image.
    const probeQualities = [
      Math.min(95, Math.max(minQuality, 78)),
      Math.max(minQuality, 55),
      minQuality,
    ];
    let hit = false;
    for (const quality of [...new Set(probeQualities)]) {
      if (attemptCount >= maxIterations) break;
      const output = await encodeAt(resized, quality);
      consider(output, quality, resized);
      if (output.length <= targetBytes) {
        hit = true;
        foundAtFullSize = true;
        break;
      }
    }
    if (hit) break;
  }
  const bestResult = best as {
    bytes: Uint8Array;
    quality: number;
    width: number;
    height: number;
  } | null;
  if (!bestResult)
    throw new Error("No compression attempt could be completed.");
  let result: {
    bytes: Uint8Array;
    quality: number;
    width: number;
    height: number;
  } = bestResult;
  let keptOriginal = false;
  const targetMet = bestResult.bytes.length <= targetBytes;
  const originalAlreadyMeets = originalSize <= targetBytes;
  const sameFormat = format === info.format;
  if (
    (!targetMet || originalAlreadyMeets) &&
    sameFormat &&
    originalSize <= bestResult.bytes.length
  ) {
    result = {
      bytes,
      quality: 100,
      width: originalWidth,
      height: originalHeight,
    };
    keptOriginal = true;
  }
  const warnings: string[] = [];
  if (!targetMet) {
    warnings.push(
      `The ${sizeLabel(targetBytes)} target could not be reached within the selected quality and dimension constraints. The closest result is ${sizeLabel(result.bytes.length)}.`,
    );
  }
  if (keptOriginal)
    warnings.push(
      "The original file was kept because no compressed candidate was smaller.",
    );
  if (hasAlpha && format === "jpeg")
    warnings.push("Transparency was flattened for JPEG output.");
  options.progress?.(1);
  return {
    bytes: result.bytes,
    format,
    originalFormat: info.format,
    originalSize,
    resultSize: result.bytes.length,
    targetBytes,
    targetMet: result.bytes.length <= targetBytes,
    keptOriginal,
    width: result.width,
    height: result.height,
    originalWidth,
    originalHeight,
    quality: result.quality,
    attempts,
    attemptsUsed: attemptCount,
    finalQuality: result.quality,
    finalWidth: result.width,
    finalHeight: result.height,
    warnings,
  };
}

function sizeLabel(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round((bytes / 1024) * 10) / 10} KB`;
  return `${Math.round((bytes / (1024 * 1024)) * 100) / 100} MB`;
}

/** Capability manifest used by admin monitoring, docs and tests. */
export const IMAGE_ENGINE_CAPABILITIES = {
  version: "2.0.0-phase4",
  decodeFormats: [
    "png",
    "jpeg",
    "webp",
    "gif",
    "bmp",
    "tiff",
    "avif",
    "svg",
    "ico",
    "heic-browser-only",
  ],
  encodeFormats: ["png", "jpeg", "webp", "avif", "bmp", "gif", "ico"],
  animatedGif: { decode: true, encode: true, compress: true },
  tiff: { decodeFirstPage: true, encode: false, multipage: "read-count-only" },
  svg: { rasterizeSanitized: true, encode: false },
  contentAware: {
    backgroundRemoval: "classical-color-flood",
    inpainting: "diffusion-relaxation",
    upscaling: "lanczos3-without-generative-ai",
    faceDetection: "browser-ShapeDetection-FaceDetector-where-available",
  },
  libraries: {
    nodeCanvas: "@napi-rs/canvas 1.2.1 (MIT)",
    tiff: "utif 3.1.0 (MIT)",
    gifDecode: "gifuct-js 2.1.2 (MIT)",
    gifEncode: "gifenc 1.0.3 (MIT)",
    avif: "@jsquash/avif 2.1.1 (Apache-2.0, libavif/BSD-2-Clause codec)",
    jpeg: "@jsquash/jpeg 1.6.0 (Apache-2.0, MozJPEG/IJG-style license)",
    png: "@jsquash/oxipng 2.3.0 (Apache-2.0, OxiPNG/MIT)",
    ocr: "tesseract.js 7.0.0 (Apache-2.0) + tessdata_fast eng (Apache-2.0)",
  },
  limits: {
    maxPixels: 16_000_000,
    maxDimension: 12_000,
    maxFileBytes: 16 * 1024 * 1024,
  },
} as const;
