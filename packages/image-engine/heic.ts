import {
  MAX_DIMENSION,
  MAX_PIXELS,
  applyExifOrientation,
  type RasterImage,
} from "./core.ts";

export type DecodeHeicOptions = {
  environment?: "browser" | "node";
  signal?: AbortSignal;
  progress?: (value: number) => void;
  /** Base directory/URL containing heic-decoder.wasm (defaults: /heic or repo public/heic). */
  assetBase?: string;
};

export type DecodeHeicResult = {
  image: RasterImage;
  width: number;
  height: number;
  sourceWidth: number;
  sourceHeight: number;
  orientationApplied: boolean;
  method: "libheif-wasm";
  decoder: string;
  warnings: string[];
};

function ascii(bytes: Uint8Array, start: number, length: number) {
  let value = "";
  for (let i = 0; i < length; i++)
    value += String.fromCharCode(bytes[start + i] ?? 0);
  return value;
}

/**
 * Validate that bytes are a HEIC/HEIF (HEVC) ISO-BMFF container rather than
 * an unrelated file, AVIF, or truncated buffer. Never trusts filenames/MIME.
 */
export function looksLikeHeic(bytes: Uint8Array) {
  if (bytes.length < 16) return false;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const size = view.getUint32(0);
  if (size < 12 || size > bytes.length) return false;
  if (ascii(bytes, 4, 4) !== "ftyp") return false;
  const brands: string[] = [];
  for (let offset = 8; offset + 4 <= Math.min(size, bytes.length); offset += 4)
    brands.push(ascii(bytes, offset, 4).trim());
  if (brands.some((brand) => brand === "avif" || brand === "avis"))
    return false;
  return brands.some((brand) =>
    ["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs"].includes(
      brand,
    ),
  );
}

function heicWasmPath(assetBase?: string) {
  const configured =
    assetBase ??
    (() => {
      const env = (
        globalThis as unknown as {
          process?: { env?: Record<string, string | undefined> };
        }
      ).process?.env;
      return env?.UTILORA_HEIC_ASSETS?.replace(/\/$/, "");
    })();
  if (configured)
    return configured.endsWith(".wasm")
      ? configured
      : `${configured.replace(/\/$/, "")}/heic-decoder.wasm`;
  if (typeof window !== "undefined" && typeof location !== "undefined")
    return `${location.origin}/heic/heic-decoder.wasm`;
  const nodeDir = ["..", "..", "apps", "web", "public", "heic"].join("/");
  return new URL(`${nodeDir}/heic-decoder.wasm`, import.meta.url);
}

/**
 * Decode a HEIC/HEIF still image locally with libheif + libde265 WebAssembly
 * (via @keeratita/heic-converter, dynamically imported). Applies container
 * transforms via libheif and any EXIF-only orientation here. Rejects malformed,
 * non-HEIC and over-limit images before returning pixels. Never uploads data.
 */
export async function decodeHeic(
  input: Uint8Array | ArrayLike<number>,
  options: DecodeHeicOptions = {},
): Promise<DecodeHeicResult> {
  const bytes =
    input instanceof Uint8Array
      ? input
      : Uint8Array.from(input as ArrayLike<number>);
  if (!looksLikeHeic(bytes))
    throw new Error(
      "Invalid HEIC/HEIF input: file signature is not an HEVC HEIC container.",
    );
  if (options.signal?.aborted) throw new Error("Cancelled");
  const mod = await import("@keeratita/heic-converter");
  const info = await mod.getHeicInfo(bytes).catch(() => null);
  if (
    info &&
    (info.width > MAX_DIMENSION ||
      info.height > MAX_DIMENSION ||
      info.width * info.height > MAX_PIXELS)
  ) {
    throw new Error(
      `HEIC dimensions ${info.width}×${info.height} exceed the 12,000 px / 16 megapixel limit.`,
    );
  }
  const browser =
    typeof window !== "undefined" && options.environment !== "node";
  let wasmBinary: Uint8Array | undefined;
  let locateFile: ((path: string, prefix: string) => string) | undefined;
  if (browser) {
    const base =
      options.assetBase?.replace(/\/$/, "") ??
      (typeof location !== "undefined" ? `${location.origin}/heic` : "/heic");
    locateFile = (path: string) => `${base}/${path}`;
  } else {
    const path = heicWasmPath(options.assetBase);
    const fsName = "node:fs/promises";
    const fs = (await import(/* webpackIgnore: true */ fsName)) as {
      readFile: (target: string | URL) => Promise<Uint8Array>;
    };
    wasmBinary = await fs.readFile(path);
  }
  const decoder = new mod.LibheifDecoder({
    ...(locateFile ? { locateFile } : {}),
    ...(wasmBinary ? { wasmBinary } : {}),
  });
  let decoded: Awaited<ReturnType<typeof decoder.decode>>;
  try {
    await decoder.initialize();
    if (options.signal?.aborted) throw new Error("Cancelled");
    decoded = await decoder.decode(bytes, (percent) => {
      options.progress?.(Math.max(0, Math.min(1, percent / 100)));
    });
  } catch (error) {
    if (options.signal?.aborted) throw new Error("Cancelled");
    const message =
      error instanceof Error && error.message
        ? error.message
        : "HEIC decoding failed.";
    throw new Error(`HEIC decoding failed: ${message}`);
  } finally {
    try {
      decoder.free();
    } catch {
      // Ignore cleanup errors after decoding failures.
    }
  }
  if (options.signal?.aborted) throw new Error("Cancelled");
  if (
    decoded.width <= 0 ||
    decoded.height <= 0 ||
    decoded.width > MAX_DIMENSION ||
    decoded.height > MAX_DIMENSION ||
    decoded.width * decoded.height > MAX_PIXELS
  ) {
    throw new Error(
      `HEIC dimensions ${decoded.width}×${decoded.height} are invalid or exceed the 12,000 px / 16 megapixel limit.`,
    );
  }
  const expected = decoded.width * decoded.height * 4;
  if (decoded.data.length < expected)
    throw new Error("HEIC pixel data is incomplete.");
  let image: RasterImage = {
    width: decoded.width,
    height: decoded.height,
    data: new Uint8ClampedArray(decoded.data.subarray(0, expected)),
  };
  const orientation = decoded.orientation ?? 1;
  const orientationApplied = orientation > 1;
  if (orientationApplied) image = applyExifOrientation(image, orientation);
  const warnings: string[] = [];
  if (info?.hasGainMap)
    warnings.push(
      "HDR gain map detected; the exported image uses the SDR base layer (HDR tone mapping is not applied).",
    );
  if (info && info.imageCount > 1)
    warnings.push(
      `Container holds ${info.imageCount} images; decoded the primary image only.`,
    );
  options.progress?.(1);
  return {
    image,
    width: image.width,
    height: image.height,
    sourceWidth: decoded.width,
    sourceHeight: decoded.height,
    orientationApplied,
    method: "libheif-wasm",
    decoder: "libheif 1.23.7 + libde265 1.1.3 (LGPL-3.0 WebAssembly)",
    warnings,
  };
}
