// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./shims.d.ts" />
import { detectFileFormat, toUint8Array } from "@utilora/file-core";
import { decodeHeic } from "./heic.ts";
import {
  MAX_DIMENSION,
  MAX_PIXELS,
  applyExifOrientation,
  clampByte,
  decodePng,
  encodePng,
  flattenAlpha,
  inspectImage,
  validateRaster,
  type ImageInfo,
  type ImageOptions,
  type ImageProgress,
  type ImageRuntimeEnvironment,
  type RasterImage,
  type ResizeFit,
} from "./core.ts";

export type ImageEncodeFormat =
  "png" | "jpeg" | "webp" | "avif" | "bmp" | "gif";

export type EncodeRasterOptions = {
  format: ImageEncodeFormat;
  quality?: number;
  environment?: ImageRuntimeEnvironment;
  signal?: AbortSignal;
  /** Background used when flattening transparency for JPEG. */
  background?: [number, number, number];
  /** Flip to lossless mode for AVIF/WebP/PNG where supported. */
  lossless?: boolean;
  /** Encode JPEG in progressive mode (MozJPEG WASM). */
  progressive?: boolean;
};

export type LoadedDrawable = {
  width: number;
  height: number;
  draw: (
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    width: number,
    height: number,
  ) => void;
  close?: () => void;
  /** True when the backend already applied EXIF orientation to pixels. */
  orientationApplied?: boolean;
};

type NodeCanvasModule = {
  createCanvas: (
    width: number,
    height: number,
  ) => {
    width: number;
    height: number;
    getContext: (type: "2d") => CanvasRenderingContext2D;
    toBuffer: (mime: string, quality?: number) => Uint8Array;
  };
  loadImage: (source: Uint8Array | ArrayBuffer | string) => Promise<{
    width: number;
    height: number;
    close?: () => void;
  }>;
  GlobalFonts?: unknown;
};

type CanvasLike =
  | HTMLCanvasElement
  | OffscreenCanvas
  | {
      width: number;
      height: number;
      getContext: (type: "2d") => unknown;
    };

function isBrowserLike(environment?: ImageRuntimeEnvironment) {
  if (environment === "node") return false;
  if (environment === "native") return typeof document !== "undefined";
  if (environment === "worker") return typeof OffscreenCanvas !== "undefined";
  if (environment === "browser") return true;
  return (
    typeof OffscreenCanvas !== "undefined" ||
    (typeof document !== "undefined" &&
      typeof (document as Document).createElement === "function")
  );
}

export function isNodeEnvironment(environment?: ImageRuntimeEnvironment) {
  if (environment === "browser" || environment === "native") return false;
  if (environment === "node") return true;
  return !isBrowserLike(environment);
}

let nodeCanvasPromise: Promise<NodeCanvasModule> | null = null;

async function loadNodeCanvas(): Promise<NodeCanvasModule> {
  if (!nodeCanvasPromise) {
    nodeCanvasPromise = (async () => {
      // Resolved only in Node/CLI; kept non-literal so server bundlers (OpenNext)
      // do not try to bundle the native canvas module into Workers.
      const moduleName = String.fromCharCode(
        64,
        110,
        97,
        112,
        105,
        45,
        114,
        115,
        47,
        99,
        97,
        110,
        118,
        97,
        115,
      );
      const mod = (await import(/* webpackIgnore: true */ moduleName)) as
        NodeCanvasModule | { default: NodeCanvasModule };
      const resolved =
        "createCanvas" in mod
          ? mod
          : (mod as { default: NodeCanvasModule }).default;
      if (!resolved?.createCanvas || !resolved?.loadImage)
        throw new Error("Node Canvas backend is unavailable.");
      return resolved;
    })();
  }
  return nodeCanvasPromise;
}

export type DrawCanvas = {
  width: number;
  height: number;
  context: CanvasRenderingContext2D;
  raw: unknown;
  toBytes: (format: ImageEncodeFormat, quality?: number) => Promise<Uint8Array>;
};

function browserCanvasToBytes(
  canvas: CanvasLike,
  format: ImageEncodeFormat,
  quality: number,
): Promise<Uint8Array> {
  const mime = format === "jpeg" ? "image/jpeg" : `image/${format}`;
  const normalizedQuality = Math.max(0.01, Math.min(1, quality / 100));
  const scope = globalThis as unknown as Record<string, unknown>;
  if (
    typeof scope.OffscreenCanvas === "function" &&
    canvas instanceof (scope.OffscreenCanvas as typeof OffscreenCanvas)
  ) {
    return (canvas as OffscreenCanvas)
      .convertToBlob({ type: mime, quality: normalizedQuality })
      .then(async (blob) => new Uint8Array(await blob.arrayBuffer()));
  }
  const htmlCanvas = canvas as HTMLCanvasElement;
  return new Promise((resolve, reject) => {
    htmlCanvas.toBlob(
      (blob) =>
        blob
          ? blob.arrayBuffer().then((buffer) => resolve(new Uint8Array(buffer)))
          : reject(
              new Error(`Browser could not encode ${format.toUpperCase()}.`),
            ),
      mime,
      normalizedQuality,
    );
  });
}

/** Create a drawing canvas backed by browser Canvas or Node Skia. */
export async function createDrawCanvas(
  width: number,
  height: number,
  environment?: ImageRuntimeEnvironment,
): Promise<DrawCanvas> {
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1
  )
    throw new Error("Canvas dimensions must be positive integers.");
  if (width * height > MAX_PIXELS)
    throw new Error("Canvas exceeds the image pixel limit.");
  if (isBrowserLike(environment)) {
    const scope = globalThis as unknown as Record<string, unknown>;
    let canvas: CanvasLike;
    if (typeof scope.OffscreenCanvas === "function") {
      canvas = new (
        scope.OffscreenCanvas as new (w: number, h: number) => OffscreenCanvas
      )(width, height);
    } else if (
      typeof document !== "undefined" &&
      typeof document.createElement === "function"
    ) {
      const element = document.createElement("canvas");
      element.width = width;
      element.height = height;
      canvas = element;
    } else {
      throw new Error("Canvas is unavailable in this environment.");
    }
    const context = canvas.getContext("2d") as CanvasRenderingContext2D | null;
    if (!context) throw new Error("2D canvas context is unavailable.");
    return {
      width,
      height,
      context,
      raw: canvas,
      toBytes: (format, quality = 90) => {
        if (format === "bmp" || format === "gif" || format === "avif")
          return encodeRaster(
            canvasToRasterSync(canvas, context, width, height),
            { format, quality, environment },
          );
        return browserCanvasToBytes(canvas, format, quality);
      },
    };
  }
  const backend = await loadNodeCanvas();
  const canvas = backend.createCanvas(width, height);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("2D canvas context is unavailable.");
  return {
    width,
    height,
    context,
    raw: canvas,
    toBytes: async (format, quality = 90) => {
      if (format === "bmp" || format === "gif")
        return encodeRaster(
          canvasToRasterSync(canvas, context, width, height),
          { format, quality, environment },
        );
      if (format === "avif") {
        const out = canvas.toBuffer("image/avif", quality);
        return new Uint8Array(out);
      }
      const mime = format === "jpeg" ? "image/jpeg" : `image/${format}`;
      return new Uint8Array(canvas.toBuffer(mime, quality));
    },
  };
}

function canvasToRasterSync(
  _canvas: unknown,
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
): RasterImage {
  const data = context.getImageData(0, 0, width, height);
  return {
    width,
    height,
    data: new Uint8ClampedArray(data.data),
  };
}

export async function rasterToDrawCanvas(
  image: RasterImage,
  environment?: ImageRuntimeEnvironment,
): Promise<DrawCanvas> {
  validateRaster(image);
  const surface = await createDrawCanvas(
    image.width,
    image.height,
    environment,
  );
  const imageData = surface.context.createImageData(image.width, image.height);
  imageData.data.set(image.data);
  surface.context.putImageData(imageData, 0, 0);
  return surface;
}

export async function drawableToRaster(
  drawable: LoadedDrawable,
): Promise<RasterImage> {
  const surface = await createDrawCanvas(drawable.width, drawable.height);
  drawable.draw(surface.context, 0, 0, drawable.width, drawable.height);
  return canvasToRasterSync(
    surface.raw,
    surface.context,
    drawable.width,
    drawable.height,
  );
}

/* SVG sanitization for rasterization */

export function sanitizeSvgForRaster(input: Uint8Array | string): string {
  const svg =
    typeof input === "string"
      ? input
      : new TextDecoder("utf-8", { fatal: false }).decode(input);
  if (svg.length > 4_000_000)
    throw new Error("SVG input is too large to rasterize safely.");
  const trimmed = svg.trim();
  if (!/<svg[\s>]/i.test(trimmed))
    throw new Error("File is not a valid SVG document.");
  const forbidden: [RegExp, string][] = [
    [/<\s*script\b/i, "script elements"],
    [/<\s*foreignObject\b/i, "foreignObject elements"],
    [/<\s*(iframe|object|embed|audio|video)\b/i, "embedded active content"],
    [/<\s*!doctype|<\s*!entity/i, "DOCTYPE or ENTITY declarations"],
    [/\son[a-z]+\s*=/i, "inline event handlers"],
    [/javascript\s*:/i, "javascript URLs"],
    [/@import|url\s*\(/i, "CSS @import or url() references"],
    [/expression\s*\(|behavior\s*:/i, "active CSS expressions"],
  ];
  for (const [pattern, label] of forbidden) {
    if (pattern.test(trimmed))
      throw new Error(`This SVG contains ${label} and was blocked for safety.`);
  }
  const hrefPattern = /\b(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  let match: RegExpExecArray | null;
  while ((match = hrefPattern.exec(trimmed))) {
    const target = (match[1] ?? match[2] ?? "").trim();
    if (!target || target.startsWith("#")) continue;
    if (
      /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(
        target,
      )
    )
      continue;
    throw new Error("External SVG resource references are blocked for safety.");
  }
  return trimmed;
}

function bufferFrom(bytes: Uint8Array): Buffer {
  const BufferCtor = (
    globalThis as unknown as {
      Buffer?: { from: (input: Uint8Array) => Buffer };
    }
  ).Buffer;
  if (BufferCtor) return BufferCtor.from(bytes);
  throw new Error("Buffer is unavailable.");
}

async function loadBrowserDrawable(
  bytes: Uint8Array,
  mime: string,
): Promise<LoadedDrawable> {
  const scope = globalThis as unknown as Record<string, unknown>;
  if (
    mime !== "image/svg+xml" &&
    typeof scope.createImageBitmap === "function" &&
    typeof Blob !== "undefined"
  ) {
    const blob = new Blob([bytes as unknown as BlobPart], { type: mime });
    try {
      let bitmap: ImageBitmap;
      let orientationApplied = false;
      try {
        bitmap = await (
          scope.createImageBitmap as (
            source: Blob,
            options?: { imageOrientation?: string },
          ) => Promise<ImageBitmap>
        )(blob, { imageOrientation: "none" });
      } catch {
        // Older browsers that reject the option decode with EXIF orientation
        // already applied, so skip the manual rotation step.
        bitmap = await (
          scope.createImageBitmap as (source: Blob) => Promise<ImageBitmap>
        )(blob);
        orientationApplied = true;
      }
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (context, x, y, width, height) => {
          context.drawImage(bitmap, x, y, width, height);
        },
        close: () => bitmap.close?.(),
        orientationApplied,
      };
    } catch (error) {
      // Fall through to HTMLImageElement for formats createImageBitmap rejects.
      if (typeof document === "undefined") throw error;
    }
  }
  if (typeof document === "undefined" && typeof scope.Image === "undefined")
    throw new Error("Browser image decoding is unavailable.");
  const url = URL.createObjectURL(
    new Blob([bytes as unknown as BlobPart], { type: mime }),
  );
  try {
    const image = await new Promise<{
      width: number;
      height: number;
      source: CanvasImageSource;
    }>((resolve, reject) => {
      const ImageCtor = (
        typeof scope.Image === "function"
          ? scope.Image
          : (globalThis as unknown as { Image: typeof Image }).Image
      ) as typeof Image;
      const element = new ImageCtor();
      element.onload = () =>
        resolve({
          width: element.naturalWidth || element.width,
          height: element.naturalHeight || element.height,
          source: element,
        });
      element.onerror = () =>
        reject(new Error("Image could not be decoded in this browser."));
      element.src = url;
    });
    return {
      width: image.width,
      height: image.height,
      draw: (context, x, y, width, height) => {
        context.drawImage(image.source, x, y, width, height);
      },
      orientationApplied: mime === "image/jpeg",
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}

async function loadNodeDrawable(
  bytes: Uint8Array,
  mime: string,
): Promise<LoadedDrawable> {
  const backend = await loadNodeCanvas();
  const image = await backend.loadImage(bufferFrom(bytes));
  return {
    width: image.width,
    height: image.height,
    draw: (context, x, y, width, height) => {
      context.drawImage(
        image as unknown as CanvasImageSource,
        x,
        y,
        width,
        height,
      );
    },
    close: () => image.close?.(),
    // Skia auto-applies JPEG EXIF orientation when loading images.
    orientationApplied: mime === "image/jpeg",
  };
}

export async function loadDrawable(
  bytes: Uint8Array,
  mime: string,
  environment?: ImageRuntimeEnvironment,
): Promise<LoadedDrawable> {
  if (isBrowserLike(environment)) return loadBrowserDrawable(bytes, mime);
  return loadNodeDrawable(bytes, mime);
}

/** Pure-JS BMP decoder for uncompressed 24/32-bit bitmaps (exact pixels). */
function decodeBmpPure(bytes: Uint8Array): RasterImage {
  if (bytes.length < 54 || bytes[0] !== 0x42 || bytes[1] !== 0x4d)
    throw new Error("Invalid BMP file.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const pixelOffset = view.getUint32(10, true);
  const headerSize = view.getUint32(14, true);
  if (headerSize < 40) throw new Error("Unsupported BMP header.");
  const width = view.getInt32(18, true);
  const heightRaw = view.getInt32(22, true);
  const height = Math.abs(heightRaw);
  const topDown = heightRaw < 0;
  const bitDepth = view.getUint16(28, true);
  const compression = view.getUint32(30, true);
  if (width < 1 || height < 1) throw new Error("Invalid BMP dimensions.");
  if (
    width > MAX_DIMENSION ||
    height > MAX_DIMENSION ||
    width * height > MAX_PIXELS
  )
    throw new Error("BMP exceeds the supported size limits.");
  if (![24, 32].includes(bitDepth) || ![0, 3].includes(compression))
    throw new Error("Unsupported BMP compression or bit depth.");
  const bytesPerPixel = bitDepth / 8;
  const rowSize = Math.ceil((width * bitDepth) / 32) * 4;
  if (pixelOffset + rowSize * height > bytes.length)
    throw new Error("BMP pixel data is truncated.");
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const sourceRow = topDown ? y : height - 1 - y;
    const rowStart = pixelOffset + sourceRow * rowSize;
    for (let x = 0; x < width; x++) {
      const src = rowStart + x * bytesPerPixel;
      const dst = (y * width + x) * 4;
      data[dst] = bytes[src + 2]!;
      data[dst + 1] = bytes[src + 1]!;
      data[dst + 2] = bytes[src]!;
      data[dst + 3] = bitDepth === 32 ? bytes[src + 3]! : 255;
    }
  }
  return { width, height, data };
}

/* TIFF via UTIF (pure JS, lazy) */

async function decodeTiff(bytes: Uint8Array): Promise<RasterImage> {
  const module = (await import("utif")) as unknown as {
    default?: {
      decode: (buffer: ArrayBuffer) => Record<string, unknown>[];
      decodeImage: (
        buffer: ArrayBuffer,
        ifd: Record<string, unknown>,
        ifds: Record<string, unknown>[],
      ) => void;
      toRGBA8: (ifd: Record<string, unknown>) => Uint8Array;
    };
  } & {
    decode?: (buffer: ArrayBuffer) => Record<string, unknown>[];
  };
  const UTIF = (module.default ?? module) as {
    decode: (buffer: ArrayBuffer) => Record<string, unknown>[];
    decodeImage: (
      buffer: ArrayBuffer,
      ifd: Record<string, unknown>,
      ifds: Record<string, unknown>[],
    ) => void;
    toRGBA8: (ifd: Record<string, unknown>) => Uint8Array;
  };
  const arrayBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  const ifds = UTIF.decode(arrayBuffer);
  if (!ifds.length) throw new Error("TIFF contains no readable image pages.");
  const ifd = ifds[0]!;
  UTIF.decodeImage(arrayBuffer, ifd, ifds);
  const rgba = UTIF.toRGBA8(ifd);
  const width = Number(ifd.width ?? ifd.t256 ?? 0);
  const height = Number(ifd.height ?? ifd.t257 ?? 0);
  if (!width || !height) throw new Error("TIFF dimensions could not be read.");
  if (width * height > MAX_PIXELS)
    throw new Error("TIFF image exceeds the pixel limit.");
  if (rgba.length < width * height * 4)
    throw new Error("TIFF image data is incomplete.");
  return {
    width,
    height,
    data: new Uint8ClampedArray(rgba.subarray(0, width * height * 4)),
  };
}

/** Count pages in a TIFF file (for honest multi-page reporting). */
export async function countTiffPages(bytes: Uint8Array): Promise<number> {
  try {
    const module = (await import("utif")) as unknown as {
      default?: { decode: (buffer: ArrayBuffer) => unknown[] };
      decode?: (buffer: ArrayBuffer) => unknown[];
    };
    const UTIF = module.default ?? module;
    const arrayBuffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
    const decode = UTIF.decode;
    if (typeof decode !== "function") return 1;
    return Math.max(1, decode(arrayBuffer).length);
  } catch {
    return 1;
  }
}

/** Decode ICO files, including PNG-embedded entries, with Canvas fallback. */
async function decodeIco(bytes: Uint8Array): Promise<RasterImage> {
  if (bytes.length < 6) throw new Error("ICO data is truncated.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint16(4, true);
  if (!count || bytes.length < 6 + count * 16)
    throw new Error("Invalid ICO directory.");
  const entries: {
    width: number;
    height: number;
    size: number;
    offset: number;
  }[] = [];
  for (let i = 0; i < count; i++) {
    const base = 6 + i * 16;
    entries.push({
      width: bytes[base] || 256,
      height: bytes[base + 1] || 256,
      size: view.getUint32(base + 8, true),
      offset: view.getUint32(base + 12, true),
    });
  }
  entries.sort((a, b) => b.width * b.height - a.width * a.height);
  for (const entry of entries) {
    if (
      entry.offset + entry.size <= bytes.length &&
      entry.size > 8 &&
      bytes[entry.offset] === 0x89 &&
      bytes[entry.offset + 1] === 0x50
    ) {
      return decodePng(bytes.subarray(entry.offset, entry.offset + entry.size));
    }
  }
  const drawable = await loadDrawable(bytes, "image/x-icon");
  try {
    return await drawableToRaster(drawable);
  } finally {
    drawable.close?.();
  }
}

export type DecodeRasterOptions = {
  environment?: ImageRuntimeEnvironment;
  progress?: ImageProgress;
  signal?: AbortSignal;
  /** Apply EXIF orientation while decoding (default true). */
  applyOrientation?: boolean;
  /** Override target size when rasterizing vector input (SVG). */
  targetWidth?: number;
  targetHeight?: number;
  /** Allow limited bitmaps smaller than max bounds (e.g., icons). */
  maxPixels?: number;
};

/**
 * Decode any supported image into RGBA pixels using the best available local
 * backend: browser Canvas, Node Skia (@napi-rs/canvas), UTIF for TIFF, and
 * pure PNG/JPEG codecs as a Worker-safe fallback.
 */
export async function decodeRaster(
  input: Uint8Array | ArrayLike<number>,
  options: DecodeRasterOptions = {},
): Promise<RasterImage> {
  const bytes = toUint8Array(input);
  const environment = options.environment;
  const detected = detectFileFormat({ bytes });
  let info: ImageInfo;
  try {
    info = inspectImage(bytes);
  } catch (error) {
    // Some Canvas-supported formats may still be decodable; preserve the clear
    // header error for invalid data.
    if (!["ico", "svg"].includes(detected.format)) {
      const drawable = await loadDrawable(bytes, detected.mime, environment);
      try {
        const raster = await drawableToRaster(drawable);
        if (raster.width * raster.height > MAX_PIXELS)
          throw new Error("Image exceeds the pixel limit.");
        options.progress?.(1);
        return raster;
      } finally {
        drawable.close?.();
      }
    }
    throw error;
  }
  const maxPixels = options.maxPixels ?? MAX_PIXELS;
  if (info.width * info.height > maxPixels)
    throw new Error("Image exceeds the pixel limit.");
  if (options.signal?.aborted) throw new Error("Cancelled");
  options.progress?.(0.05);

  if (detected.format === "heic") {
    if (environment === "worker")
      throw new Error(
        "HEIC decoding is not available in workers; use the browser or Node CLI/local MCP.",
      );
    try {
      const decoded = await decodeHeic(bytes, {
        environment:
          environment === "node"
            ? "node"
            : environment === "browser"
              ? "browser"
              : undefined,
        signal: options.signal,
        progress: options.progress,
      });
      return decoded.image;
    } catch (error) {
      if (options.signal?.aborted) throw error;
      if (isBrowserLike(environment)) {
        try {
          const drawable = await loadBrowserDrawable(bytes, "image/heic");
          try {
            const raster = await drawableToRaster(drawable);
            options.progress?.(1);
            return raster;
          } finally {
            drawable.close?.();
          }
        } catch {
          throw error;
        }
      }
      throw error;
    }
  }

  let raster: RasterImage;
  let orientationAppliedExternally = false;
  if (detected.format === "bmp") {
    try {
      raster = decodeBmpPure(bytes);
      options.progress?.(1);
      return raster;
    } catch {
      // Fall through to Canvas/Skia for exotic BMP variants.
    }
  }
  if (detected.format === "tiff") {
    raster = await decodeTiff(bytes);
  } else if (detected.format === "ico") {
    raster = await decodeIco(bytes);
  } else if (detected.format === "svg") {
    const sanitized = sanitizeSvgForRaster(bytes);
    const encoded = new TextEncoder().encode(sanitized);
    const drawable = await loadDrawable(encoded, "image/svg+xml", environment);
    const width = options.targetWidth ?? drawable.width ?? info.width;
    const height = options.targetHeight ?? drawable.height ?? info.height;
    if (
      width * height > maxPixels ||
      width > MAX_DIMENSION ||
      height > MAX_DIMENSION
    )
      throw new Error("SVG output dimensions exceed the supported limits.");
    const surface = await createDrawCanvas(width, height, environment);
    drawable.draw(surface.context, 0, 0, width, height);
    drawable.close?.();
    raster = canvasToRasterSync(surface.raw, surface.context, width, height);
    options.progress?.(1);
    return raster;
  } else {
    try {
      const drawable = await loadDrawable(bytes, detected.mime, environment);
      orientationAppliedExternally = Boolean(drawable.orientationApplied);
      try {
        if (drawable.width * drawable.height > maxPixels)
          throw new Error("Image exceeds the pixel limit.");
        raster = await drawableToRaster(drawable);
        if (
          drawable.width !== raster.width ||
          drawable.height !== raster.height
        )
          throw new Error("Image decode dimensions changed unexpectedly.");
      } finally {
        drawable.close?.();
      }
    } catch (error) {
      orientationAppliedExternally = false;
      if (detected.format === "png") raster = decodePng(bytes);
      else if (detected.format === "jpeg") {
        // Pure jpeg-js fallback needs its own orientation handling below.
        const module = (await import("jpeg-js")) as unknown as {
          default?: {
            decode: (
              data: Uint8Array,
              opts?: Record<string, unknown>,
            ) => { width: number; height: number; data: Uint8ClampedArray };
          };
          decode?: (
            data: Uint8Array,
            opts?: Record<string, unknown>,
          ) => { width: number; height: number; data: Uint8ClampedArray };
        };
        const jpeg = (module.default ?? module) as {
          decode: (
            data: Uint8Array,
            opts?: Record<string, unknown>,
          ) => {
            width: number;
            height: number;
            data: Uint8ClampedArray;
          };
        };
        const decoded = jpeg.decode(bytes, {
          useTArray: true,
          formatAsRGBA: true,
          maxMemoryUsageInMB: 128,
          maxResolutionInMP: MAX_PIXELS / 1_000_000,
        });
        raster = {
          width: decoded.width,
          height: decoded.height,
          data: new Uint8ClampedArray(decoded.data),
        };
      } else {
        throw error;
      }
    }
  }
  if (raster.width * raster.height > maxPixels)
    throw new Error("Image exceeds the pixel limit.");
  if (options.signal?.aborted) throw new Error("Cancelled");
  if (
    (options.applyOrientation ?? true) &&
    info.orientation > 1 &&
    !orientationAppliedExternally
  )
    raster = applyExifOrientation(raster, info.orientation);
  options.progress?.(1);
  return raster;
}

/* Encoding */

export function encodeBmp(image: RasterImage): Uint8Array {
  validateRaster(image);
  const { width, height, data } = image;
  const bytesPerPixel = 3;
  const unpaddedRow = width * bytesPerPixel;
  const rowPadding = (4 - (unpaddedRow % 4)) % 4;
  const rowSize = unpaddedRow + rowPadding;
  const pixelBytes = rowSize * height;
  const headerSize = 54;
  const output = new Uint8Array(headerSize + pixelBytes);
  const view = new DataView(output.buffer);
  output[0] = 0x42;
  output[1] = 0x4d;
  view.setUint32(2, output.length, true);
  view.setUint32(10, headerSize, true);
  view.setUint32(14, 40, true); // BITMAPINFOHEADER
  view.setInt32(18, width, true);
  view.setInt32(22, height, true); // bottom-up rows
  view.setUint16(26, 1, true); // planes
  view.setUint16(28, 24, true); // bits per pixel
  view.setUint32(30, 0, true); // BI_RGB
  view.setUint32(34, pixelBytes, true);
  view.setInt32(38, 2835, true); // 72 DPI
  view.setInt32(42, 2835, true);
  let offset = headerSize;
  for (let y = height - 1; y >= 0; y--) {
    for (let x = 0; x < width; x++) {
      const source = (y * width + x) * 4;
      const alpha = data[source + 3]! / 255;
      // BMP has no universally supported alpha with BI_RGB; composite over white.
      output[offset++] = clampByte(
        data[source + 2]! * alpha + 255 * (1 - alpha),
      );
      output[offset++] = clampByte(
        data[source + 1]! * alpha + 255 * (1 - alpha),
      );
      output[offset++] = clampByte(data[source]! * alpha + 255 * (1 - alpha));
    }
    for (let p = 0; p < rowPadding; p++) output[offset++] = 0;
  }
  return output;
}
async function loadJsquashWasm(
  packageName: string,
  relativeWasm: string,
): Promise<Uint8Array | null> {
  if (isBrowserLike()) return null;
  try {
    const moduleName = "node:module";
    const fsName = "node:fs";
    const { createRequire } = (await import(
      /* webpackIgnore: true */ moduleName
    )) as {
      createRequire: (url: string) => {
        resolve: (id: string) => string;
      };
    };
    const fs = (await import(/* webpackIgnore: true */ fsName)) as {
      readFileSync: (path: string) => Uint8Array;
    };
    const require = createRequire(import.meta.url);
    const packageJson = require.resolve(`${packageName}/package.json`);
    const directory = packageJson.replace(/package\.json$/, "");
    return fs.readFileSync(`${directory}${relativeWasm}`);
  } catch {
    return null;
  }
}

async function encodeJpegJsquash(
  image: RasterImage,
  quality: number,
  progressive: boolean,
): Promise<Uint8Array> {
  const encoder = (await import("@jsquash/jpeg/encode.js")) as unknown as {
    default: (
      data: { data: Uint8ClampedArray; width: number; height: number },
      options?: Record<string, unknown>,
    ) => Promise<ArrayBuffer>;
    init: (options?: Record<string, unknown>) => Promise<unknown>;
  };
  const wasmBinary = await loadJsquashWasm(
    "@jsquash/jpeg",
    "codec/enc/mozjpeg_enc.wasm",
  );
  if (wasmBinary) await encoder.init({ wasmBinary });
  else
    await encoder.init({ locateFile: (path: string) => `/image-wasm/${path}` });
  const output = await encoder.default(
    { data: image.data, width: image.width, height: image.height },
    {
      quality: Math.max(1, Math.min(100, Math.round(quality))),
      progressive,
      baseline: !progressive,
      optimize_coding: true,
    },
  );
  return new Uint8Array(output);
}

async function encodeAvifJsquash(
  image: RasterImage,
  quality: number,
  lossless: boolean,
): Promise<Uint8Array> {
  const encoder = (await import("@jsquash/avif/encode.js")) as unknown as {
    default: (
      data: { data: Uint8ClampedArray; width: number; height: number },
      options?: Record<string, unknown>,
    ) => Promise<ArrayBuffer>;
    init: (options?: Record<string, unknown>) => Promise<unknown>;
  };
  const wasmBinary = await loadJsquashWasm(
    "@jsquash/avif",
    "codec/enc/avif_enc.wasm",
  );
  if (wasmBinary) await encoder.init({ wasmBinary });
  else
    await encoder.init({ locateFile: (path: string) => `/image-wasm/${path}` });
  const output = await encoder.default(
    {
      data: new Uint8ClampedArray(image.data),
      width: image.width,
      height: image.height,
    },
    {
      quality: Math.max(1, Math.min(100, Math.round(quality))),
      speed: 6,
      subsample: 1,
      lossless,
    },
  );
  return new Uint8Array(output);
}

/** Encode RGBA pixels to a real image file in the requested format. */
export async function encodeRaster(
  image: RasterImage,
  options: EncodeRasterOptions,
): Promise<Uint8Array> {
  validateRaster(image);
  if (options.signal?.aborted) throw new Error("Cancelled");
  const format = options.format;
  const quality = options.quality ?? 85;
  const environment = options.environment;
  const browser = isBrowserLike(environment);

  if (format === "jpeg") {
    const prepared = flattenAlpha(
      image,
      ...(options.background ?? [255, 255, 255]),
    );
    if (options.progressive) {
      return encodeJpegJsquash(prepared, quality, true);
    }
    if (!browser) {
      try {
        const backend = await loadNodeCanvas();
        const canvas = backend.createCanvas(prepared.width, prepared.height);
        const context = canvas.getContext("2d");
        const imageData = context.createImageData(
          prepared.width,
          prepared.height,
        );
        imageData.data.set(prepared.data);
        context.putImageData(imageData, 0, 0);
        return new Uint8Array(canvas.toBuffer("image/jpeg", quality));
      } catch {
        // Worker-safe pure JavaScript fallback (no Canvas/Skia required).
        const module = (await import("jpeg-js")) as unknown as {
          default?: {
            encode: (
              image: { width: number; height: number; data: Uint8ClampedArray },
              quality?: number,
            ) => { data: Uint8Array };
          };
          encode?: (
            image: { width: number; height: number; data: Uint8ClampedArray },
            quality?: number,
          ) => { data: Uint8Array };
        };
        const jpeg = (module.default ?? module) as {
          encode: (
            image: { width: number; height: number; data: Uint8ClampedArray },
            quality?: number,
          ) => { data: Uint8Array };
        };
        return new Uint8Array(
          jpeg.encode(
            {
              width: prepared.width,
              height: prepared.height,
              data: prepared.data,
            },
            quality,
          ).data,
        );
      }
    }
    try {
      const surface = await rasterToDrawCanvas(prepared, environment);
      return await surface.toBytes("jpeg", quality);
    } catch {
      const jsquash = await encodeJpegJsquash(prepared, quality, false).catch(
        () => null,
      );
      if (jsquash) return jsquash;
      const module = (await import("jpeg-js")) as unknown as {
        default?: {
          encode: (
            image: RasterImage,
            quality?: number,
          ) => { data: Uint8Array };
        };
        encode?: (image: RasterImage, quality?: number) => { data: Uint8Array };
      };
      const jpeg = (module.default ?? module) as {
        encode: (image: RasterImage, quality?: number) => { data: Uint8Array };
      };
      return new Uint8Array(
        jpeg.encode(
          {
            width: prepared.width,
            height: prepared.height,
            data: prepared.data,
          },
          quality,
        ).data,
      );
    }
  }

  if (format === "png") {
    if (browser) {
      const surface = await rasterToDrawCanvas(image, environment);
      try {
        return await surface.toBytes("png");
      } catch {
        return encodePng(image, { quality, signal: options.signal });
      }
    }
    try {
      const backend = await loadNodeCanvas();
      const canvas = backend.createCanvas(image.width, image.height);
      const context = canvas.getContext("2d");
      const imageData = context.createImageData(image.width, image.height);
      imageData.data.set(image.data);
      context.putImageData(imageData, 0, 0);
      return new Uint8Array(canvas.toBuffer("image/png"));
    } catch {
      return encodePng(image, { quality, signal: options.signal });
    }
  }

  if (format === "bmp") return encodeBmp(image);

  if (format === "gif") {
    const { encodeGifSingleFrame } = await import("./gif.ts");
    return encodeGifSingleFrame(image, { colors: 256, environment });
  }

  if (format === "webp") {
    if (!browser) {
      const backend = await loadNodeCanvas();
      const canvas = backend.createCanvas(image.width, image.height);
      const context = canvas.getContext("2d");
      const imageData = context.createImageData(image.width, image.height);
      imageData.data.set(image.data);
      context.putImageData(imageData, 0, 0);
      return new Uint8Array(canvas.toBuffer("image/webp", quality));
    }
    const surface = await rasterToDrawCanvas(image, environment);
    try {
      return await surface.toBytes("webp", quality);
    } catch {
      throw new Error("WebP encoding is unavailable in this browser.");
    }
  }

  if (format === "avif") {
    if (!browser) {
      const backend = await loadNodeCanvas();
      const canvas = backend.createCanvas(image.width, image.height);
      const context = canvas.getContext("2d");
      const imageData = context.createImageData(image.width, image.height);
      imageData.data.set(image.data);
      context.putImageData(imageData, 0, 0);
      return new Uint8Array(canvas.toBuffer("image/avif", quality));
    }
    return encodeAvifJsquash(image, quality, options.lossless ?? false);
  }

  throw new Error(`Unsupported output format: ${String(format)}`);
}

/* Legacy-compatible decode/encode wrappers */

export async function decodeImage(
  input: Uint8Array | ArrayLike<number>,
  options: ImageOptions = {},
): Promise<RasterImage> {
  return decodeRaster(input, {
    environment: options.environment,
    progress: options.progress,
  });
}

export async function encodeImage(
  image: RasterImage,
  options: {
    format: "png" | "jpeg" | "webp";
    quality?: number;
    environment?: ImageRuntimeEnvironment;
    signal?: AbortSignal;
  },
): Promise<Uint8Array> {
  return encodeRaster(image, {
    format: options.format,
    quality: options.quality,
    environment: options.environment,
    signal: options.signal,
  });
}

export async function convertImage(
  input: Uint8Array,
  options: ImageOptions & {
    to: "png" | "jpeg" | "webp";
    quality?: number;
    flattenJpegBackground?: [number, number, number];
  },
): Promise<{
  bytes: Uint8Array;
  info: ImageInfo;
  width: number;
  height: number;
}> {
  const decoded = await decodeRaster(input, {
    environment: options.environment,
    progress: (value) => options.progress?.(value * 0.6),
  });
  const bytes = await encodeRaster(decoded, {
    format: options.to,
    quality: options.quality ?? 85,
    environment: options.environment,
    background: options.flattenJpegBackground,
  });
  options.progress?.(1);
  return {
    bytes,
    info: inspectImage(bytes),
    width: decoded.width,
    height: decoded.height,
  };
}

export type TransformOperations = {
  resize?: {
    width?: number;
    height?: number;
    scale?: number;
    fit?: ResizeFit;
  };
  crop?: { x: number; y: number; width: number; height: number };
  rotate?: number;
  flip?: "horizontal" | "vertical";
  output: "png" | "jpeg" | "webp" | "avif" | "bmp" | "gif";
  quality?: number;
  environment?: ImageRuntimeEnvironment;
  signal?: AbortSignal;
  background?: [number, number, number];
  progressive?: boolean;
};

/** High-level helper: decode, transform and encode with real progress steps. */
export async function transformImage(
  input: Uint8Array,
  operations: TransformOperations,
  progress?: ImageProgress,
): Promise<{
  bytes: Uint8Array;
  info: ImageInfo;
  originalSize: number;
  resultSize: number;
  width: number;
  height: number;
}> {
  const { cropImage, flipImage, resizeImage, rotateImage } =
    await import("./core.ts");
  progress?.(0.02);
  let image = await decodeRaster(input, {
    environment: operations.environment,
    signal: operations.signal,
    progress: (value) => progress?.(0.02 + value * 0.33),
  });
  if (operations.signal?.aborted) throw new Error("Cancelled");
  if (operations.crop) {
    image = cropImage(image, operations.crop);
    progress?.(0.4);
  }
  if (operations.rotate) {
    image = rotateImage(image, operations.rotate);
    progress?.(0.45);
  }
  if (operations.flip) {
    image = flipImage(image, operations.flip);
    progress?.(0.5);
  }
  if (operations.resize) {
    image = resizeImage(image, operations.resize, {
      progress: (value) => progress?.(0.5 + value * 0.25),
      signal: operations.signal,
    });
  }
  const bytes = await encodeRaster(image, {
    format: operations.output,
    quality: operations.quality ?? 85,
    environment: operations.environment,
    signal: operations.signal,
    background: operations.background,
    progressive: operations.progressive,
  });
  progress?.(0.95);
  const info = inspectImage(bytes);
  progress?.(1);
  return {
    bytes,
    info,
    originalSize: toUint8Array(input).length,
    resultSize: bytes.length,
    width: info.width,
    height: info.height,
  };
}

/** Helper: clamp a 0-255 color channel. */
export function colorToRgb(value: string): [number, number, number] {
  const hex = value.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    return [
      parseInt(hex[0]! + hex[0]!, 16),
      parseInt(hex[1]! + hex[1]!, 16),
      parseInt(hex[2]! + hex[2]!, 16),
    ];
  }
  if (/^[0-9a-f]{6}$/i.test(hex)) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  throw new Error(`Invalid hex color: ${value}`);
}
