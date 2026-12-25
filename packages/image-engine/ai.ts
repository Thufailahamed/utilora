import type { InferenceSession } from "onnxruntime-web";
import {
  MAX_DIMENSION,
  MAX_PIXELS,
  validateRaster,
  type RasterImage,
} from "./core.ts";
import { resizeHighQuality } from "./filters.ts";

export type AiModelOptions = {
  environment?: "browser" | "node";
  /** Directory/URL containing the ONNX models and `ort/` runtime assets. */
  assetBase?: string;
  signal?: AbortSignal;
  progress?: (value: number) => void;
};

export type NeuralBackgroundResult = {
  image: RasterImage;
  method: "neural-u2netp";
  model: string;
  warnings: string[];
};

export type NeuralInpaintResult = {
  image: RasterImage;
  method: "neural-migan";
  model: string;
  warnings: string[];
};

export type NeuralUpscaleResult = {
  image: RasterImage;
  method: "neural-swin2sr";
  model: string;
  tiles: number;
  warnings: string[];
};

type AiModelFile =
  "u2netp.onnx" | "migan_pipeline_v2.onnx" | "swin2sr_lightweight_x2.onnx";

type OrtModule = typeof import("onnxruntime-web");

const MODEL_FILES: Record<"u2netp" | "migan" | "swin2sr", AiModelFile> = {
  u2netp: "u2netp.onnx",
  migan: "migan_pipeline_v2.onnx",
  swin2sr: "swin2sr_lightweight_x2.onnx",
};

// Cloudflare Workers static assets cap each file at 25 MiB. The 28.1 MB
// MI-GAN model is stored as two binary parts and joined in memory before
// ONNX Runtime session creation (the joined bytes are byte-identical).
const MODEL_PARTS: Partial<Record<AiModelFile, readonly string[]>> = {
  "migan_pipeline_v2.onnx": [
    "migan_pipeline_v2.onnx.part1",
    "migan_pipeline_v2.onnx.part2",
  ],
};

function modelAssetFiles(file: AiModelFile): readonly string[] {
  return MODEL_PARTS[file] ?? [file];
}

function concatModelParts(parts: Uint8Array[]): Uint8Array {
  if (parts.length === 1) return parts[0]!;
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

export const AI_MODEL_INFO = {
  u2netp: {
    name: "U²-Netp",
    file: "u2netp.onnx",
    source: "https://huggingface.co/Heliosoph/u2net-onnx",
    license: "Apache-2.0",
  },
  migan: {
    name: "MI-GAN pipeline v2",
    file: "migan_pipeline_v2.onnx",
    source: "https://huggingface.co/andraniksargsyan/migan",
    license: "MIT",
  },
  swin2sr: {
    name: "Swin2SR lightweight x2",
    file: "swin2sr_lightweight_x2.onnx",
    source: "https://huggingface.co/caidas/swin2SR-lightweight-x2-64",
    license: "Apache-2.0",
  },
} as const;

const sessionCache = new Map<string, Promise<InferenceSession>>();
let ortPromise: Promise<OrtModule> | null = null;

function browserEnvironment(
  options: Pick<AiModelOptions, "environment">,
): boolean {
  if (options.environment === "node") return false;
  if (options.environment === "browser") return true;
  return typeof window !== "undefined";
}

function envModelBase() {
  const env = (
    globalThis as unknown as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process?.env;
  return env?.UTILORA_IMAGE_MODELS?.replace(/\/$/, "");
}

// Built dynamically so webpack does not treat the Node-only filesystem URL as
// a browser asset request.
const NODE_MODEL_DIR = [
  "..",
  "..",
  "apps",
  "web",
  "public",
  "image-models",
].join("/");

function nodeModelUrl(file = "") {
  return new URL(`${NODE_MODEL_DIR}/${file}`, import.meta.url);
}

function defaultAssetBase(browser: boolean) {
  if (browser) {
    if (typeof location !== "undefined")
      return `${location.origin}/image-models`;
    return "/image-models";
  }
  return envModelBase() ?? nodeModelUrl();
}

async function readModelFile(
  model: keyof typeof MODEL_FILES,
  options: AiModelOptions,
): Promise<{ bytes: Uint8Array; base: string }> {
  const file = MODEL_FILES[model];
  const browser = browserEnvironment(options);
  const configured = options.assetBase?.replace(/\/$/, "");
  const files = modelAssetFiles(file);
  if (browser) {
    const base =
      configured ?? String(defaultAssetBase(true)).replace(/\/$/, "");
    const chunks: Uint8Array[] = [];
    for (const asset of files) {
      let response: Response;
      try {
        response = await fetch(`${base}/${asset}`);
      } catch (error) {
        throw new Error(
          `Local neural model asset "${asset}" is unavailable: ${error instanceof Error ? error.message : "network error"}`,
        );
      }
      if (!response.ok)
        throw new Error(
          `Local neural model asset "${asset}" is unavailable (HTTP ${response.status}).`,
        );
      chunks.push(new Uint8Array(await response.arrayBuffer()));
      if (options.signal?.aborted) throw new Error("Cancelled");
    }
    return {
      bytes: concatModelParts(chunks),
      base,
    };
  }
  const fsName = "node:fs/promises";
  const fs = (await import(/* webpackIgnore: true */ fsName)) as {
    readFile: (target: string | URL) => Promise<Uint8Array>;
  };
  const effectiveBase = configured ?? envModelBase();
  const fsBase = effectiveBase ?? defaultAssetBase(false);
  const chunks: Uint8Array[] = [];
  try {
    for (const asset of files) {
      const target: string | URL = effectiveBase
        ? `${effectiveBase}/${asset}`
        : nodeModelUrl(asset);
      chunks.push(new Uint8Array(await fs.readFile(target)));
    }
  } catch (error) {
    throw new Error(
      `Local neural model asset "${file}" is unavailable: ${error instanceof Error ? error.message : "read failed"}`,
    );
  }
  return {
    bytes: concatModelParts(chunks),
    base: typeof fsBase === "string" ? fsBase : fsBase.toString(),
  };
}

async function loadOrt(): Promise<OrtModule> {
  if (!ortPromise) {
    ortPromise = import("onnxruntime-web").then((module) => {
      const ort = (module.default ?? module) as unknown as OrtModule;
      try {
        ort.env.wasm.numThreads = 1;
        // The single-threaded WASM build is used everywhere; threads would
        // require cross-origin isolation and harm determinism.
      } catch {
        // Ignore environment tuning failures; session creation reports errors.
      }
      return ort;
    });
  }
  return ortPromise;
}

async function loadSession(
  model: keyof typeof MODEL_FILES,
  options: AiModelOptions,
): Promise<InferenceSession> {
  const browser = browserEnvironment(options);
  const configured = options.assetBase?.replace(/\/$/, "");
  const cacheBase =
    configured ?? (!browser ? (envModelBase() ?? "default") : "default");
  const cacheKey = `${browser ? "web" : "node"}:${cacheBase}:${model}`;
  const existing = sessionCache.get(cacheKey);
  if (existing) return existing;
  const loading = (async () => {
    options.progress?.(0.08);
    const { bytes, base } = await readModelFile(model, options);
    if (options.signal?.aborted) throw new Error("Cancelled");
    options.progress?.(0.18);
    const ort = await loadOrt();
    if (browser) {
      try {
        (ort.env.wasm as { wasmPaths?: string }).wasmPaths =
          `${base.replace(/\/$/, "")}/ort/`;
      } catch {
        // Leave default resolution if the runtime env is read-only.
      }
    }
    const session = await ort.InferenceSession.create(bytes, {
      executionProviders: ["wasm"],
      graphOptimizationLevel: "all",
    });
    options.progress?.(0.28);
    return session;
  })();
  sessionCache.set(cacheKey, loading);
  try {
    return await loading;
  } catch (error) {
    sessionCache.delete(cacheKey);
    throw error;
  }
}

function resampleBilinear(
  source: Float32Array,
  srcWidth: number,
  srcHeight: number,
  dstWidth: number,
  dstHeight: number,
): Float32Array {
  const output = new Float32Array(dstWidth * dstHeight);
  for (let y = 0; y < dstHeight; y++) {
    const sy = ((y + 0.5) * srcHeight) / dstHeight - 0.5;
    const y0 = Math.max(0, Math.min(srcHeight - 1, Math.floor(sy)));
    const y1 = Math.max(0, Math.min(srcHeight - 1, y0 + 1));
    const fy = Math.max(0, Math.min(1, sy - y0));
    for (let x = 0; x < dstWidth; x++) {
      const sx = ((x + 0.5) * srcWidth) / dstWidth - 0.5;
      const x0 = Math.max(0, Math.min(srcWidth - 1, Math.floor(sx)));
      const x1 = Math.max(0, Math.min(srcWidth - 1, x0 + 1));
      const fx = Math.max(0, Math.min(1, sx - x0));
      const top =
        source[y0 * srcWidth + x0]! * (1 - fx) +
        source[y0 * srcWidth + x1]! * fx;
      const bottom =
        source[y1 * srcWidth + x0]! * (1 - fx) +
        source[y1 * srcWidth + x1]! * fx;
      output[y * dstWidth + x] = top * (1 - fy) + bottom * fy;
    }
  }
  return output;
}

/**
 * Remove the background using the local lightweight U²-Netp salient-object
 * segmentation ONNX model (Apache-2.0) via onnxruntime-web. Pixels keep their
 * original RGB; the model output becomes alpha. No data leaves the device.
 */
export async function removeBackgroundNeural(
  input: RasterImage,
  options: AiModelOptions = {},
): Promise<NeuralBackgroundResult> {
  validateRaster(input);
  if (options.signal?.aborted) throw new Error("Cancelled");
  const modelSize = 320;
  options.progress?.(0.02);
  const resized = resizeHighQuality(input, {
    width: modelSize,
    height: modelSize,
  });
  const mean = [0.485, 0.456, 0.406];
  const std = [0.229, 0.224, 0.225];
  const plane = modelSize * modelSize;
  const values = new Float32Array(3 * plane);
  for (let i = 0; i < plane; i++) {
    for (let c = 0; c < 3; c++) {
      values[c * plane + i] =
        (resized.data[i * 4 + c]! / 255 - mean[c]!) / std[c]!;
    }
  }
  const session = await loadSession("u2netp", options);
  if (options.signal?.aborted) throw new Error("Cancelled");
  const ort = await loadOrt();
  options.progress?.(0.35);
  const outputs = await session.run({
    [session.inputNames[0]!]: new ort.Tensor("float32", values, [
      1,
      3,
      modelSize,
      modelSize,
    ]),
  });
  if (options.signal?.aborted) throw new Error("Cancelled");
  options.progress?.(0.78);
  const output = outputs[session.outputNames[0]!];
  if (!output || output.data.length < plane)
    throw new Error("U²-Netp model returned unexpected output.");
  const raw = output.data as Float32Array;
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < plane; i++) {
    const value = raw[i]!;
    if (value < min) min = value;
    if (value > max) max = value;
  }
  const span = max - min || 1;
  const normalized = new Float32Array(plane);
  for (let i = 0; i < plane; i++)
    normalized[i] = Math.max(0, Math.min(1, (raw[i]! - min) / span));
  const matte = resampleBilinear(
    normalized,
    modelSize,
    modelSize,
    input.width,
    input.height,
  );
  const data = new Uint8ClampedArray(input.width * input.height * 4);
  for (let i = 0; i < input.width * input.height; i++) {
    const sourceAlpha = input.data[i * 4 + 3]! / 255;
    data[i * 4] = input.data[i * 4]!;
    data[i * 4 + 1] = input.data[i * 4 + 1]!;
    data[i * 4 + 2] = input.data[i * 4 + 2]!;
    data[i * 4 + 3] = Math.round(
      Math.max(0, Math.min(1, matte[i]! * sourceAlpha)) * 255,
    );
  }
  options.progress?.(1);
  return {
    image: { width: input.width, height: input.height, data },
    method: "neural-u2netp",
    model: "U²-Netp (u2netp.onnx, Apache-2.0)",
    warnings: [
      "Background removed locally with the lightweight U²-Netp neural segmentation model. Check edges, hair and low-contrast subjects; the classical color-flood method remains available.",
    ],
  };
}

function validateRegions(
  image: RasterImage,
  regions: { x: number; y: number; width: number; height: number }[],
) {
  if (!regions.length)
    throw new Error("At least one region is required for object removal.");
  for (const region of regions) {
    if (
      !Number.isFinite(region.x) ||
      !Number.isFinite(region.y) ||
      !Number.isFinite(region.width) ||
      !Number.isFinite(region.height) ||
      region.width <= 0 ||
      region.height <= 0 ||
      region.x < 0 ||
      region.y < 0 ||
      region.x + region.width > image.width + 1e-6 ||
      region.y + region.height > image.height + 1e-6
    ) {
      throw new Error(
        `Region (${region.x}, ${region.y}, ${region.width}×${region.height}) is outside the ${image.width}×${image.height} image bounds.`,
      );
    }
  }
}

function rasterFromPlanarRgb(
  planar: Uint8Array | Float32Array,
  width: number,
  height: number,
  floatRange = false,
): RasterImage {
  const data = new Uint8ClampedArray(width * height * 4);
  const plane = width * height;
  for (let i = 0; i < plane; i++) {
    for (let c = 0; c < 3; c++) {
      const raw = planar[c * plane + i]!;
      data[i * 4 + c] = Math.max(
        0,
        Math.min(255, Math.round(floatRange ? raw * 255 : raw)),
      );
    }
    data[i * 4 + 3] = 255;
  }
  return { width, height, data };
}

/**
 * Remove objects in selected regions using the local MI-GAN inpainting model
 * (MIT) via onnxruntime-web. Pixels outside the regions stay byte-identical;
 * large images are downscaled to a bounded working resolution before inference.
 */
export async function inpaintRegionsNeural(
  input: RasterImage,
  regions: { x: number; y: number; width: number; height: number }[],
  options: AiModelOptions = {},
): Promise<NeuralInpaintResult> {
  validateRaster(input);
  validateRegions(input, regions);
  if (options.signal?.aborted) throw new Error("Cancelled");
  const maxWorkingSide = 1024;
  const scale = Math.min(
    1,
    maxWorkingSide / Math.max(input.width, input.height),
  );
  const workWidth = Math.max(1, Math.round(input.width * scale));
  const workHeight = Math.max(1, Math.round(input.height * scale));
  const working =
    scale < 1
      ? resizeHighQuality(input, { width: workWidth, height: workHeight })
      : input;
  const paddedWidth = Math.ceil(workWidth / 8) * 8;
  const paddedHeight = Math.ceil(workHeight / 8) * 8;
  const plane = paddedWidth * paddedHeight;
  const planar = new Uint8Array(3 * plane);
  for (let y = 0; y < paddedHeight; y++) {
    const sy = Math.min(workHeight - 1, y);
    for (let x = 0; x < paddedWidth; x++) {
      const sx = Math.min(workWidth - 1, x);
      const src = (sy * workWidth + sx) * 4;
      const dst = y * paddedWidth + x;
      planar[dst] = working.data[src]!;
      planar[plane + dst] = working.data[src + 1]!;
      planar[2 * plane + dst] = working.data[src + 2]!;
    }
  }
  // MI-GAN mask convention: 255 = known pixel, 0 = area to inpaint.
  const mask = new Uint8Array(plane).fill(255);
  for (const region of regions) {
    const x0 = Math.max(0, Math.floor(region.x * scale));
    const y0 = Math.max(0, Math.floor(region.y * scale));
    const x1 = Math.min(
      workWidth,
      Math.ceil((region.x + region.width) * scale),
    );
    const y1 = Math.min(
      workHeight,
      Math.ceil((region.y + region.height) * scale),
    );
    for (let y = y0; y < y1; y++) {
      const row = y * paddedWidth;
      for (let x = x0; x < x1; x++) mask[row + x] = 0;
    }
  }
  const session = await loadSession("migan", options);
  if (options.signal?.aborted) throw new Error("Cancelled");
  const ort = await loadOrt();
  options.progress?.(0.35);
  let outputs: Record<
    string,
    { data: ArrayLike<number>; dims: readonly number[] }
  >;
  try {
    outputs = (await session.run({
      image: new ort.Tensor("uint8", planar, [1, 3, paddedHeight, paddedWidth]),
      mask: new ort.Tensor("uint8", mask, [1, 1, paddedHeight, paddedWidth]),
    })) as unknown as Record<
      string,
      { data: ArrayLike<number>; dims: readonly number[] }
    >;
  } catch (error) {
    throw new Error(
      `MI-GAN inpainting failed: ${error instanceof Error ? error.message : "inference error"}`,
    );
  }
  if (options.signal?.aborted) throw new Error("Cancelled");
  options.progress?.(0.78);
  const result = outputs[session.outputNames[0]!] ?? outputs.result;
  if (!result || result.data.length < 3 * plane)
    throw new Error("MI-GAN model returned unexpected output.");
  const resultData = result.data as ArrayLike<number>;
  const decoded = new Uint8Array(3 * plane);
  for (let i = 0; i < 3 * plane; i++) decoded[i] = Number(resultData[i] ?? 0);
  let neural = rasterFromPlanarRgb(decoded, paddedWidth, paddedHeight);
  if (paddedWidth !== workWidth || paddedHeight !== workHeight) {
    const full = {
      width: paddedWidth,
      height: paddedHeight,
      data: neural.data,
    };
    const cropped = new Uint8ClampedArray(workWidth * workHeight * 4);
    for (let y = 0; y < workHeight; y++) {
      cropped.set(
        full.data.subarray(
          y * paddedWidth * 4,
          (y * paddedWidth + workWidth) * 4,
        ),
        y * workWidth * 4,
      );
    }
    neural = { width: workWidth, height: workHeight, data: cropped };
  }
  if (scale < 1)
    neural = resizeHighQuality(neural, {
      width: input.width,
      height: input.height,
    });
  const data = new Uint8ClampedArray(input.data);
  for (const region of regions) {
    const x0 = Math.max(0, Math.floor(region.x));
    const y0 = Math.max(0, Math.floor(region.y));
    const x1 = Math.min(input.width, Math.ceil(region.x + region.width));
    const y1 = Math.min(input.height, Math.ceil(region.y + region.height));
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        const i = (y * input.width + x) * 4;
        data[i] = neural.data[i]!;
        data[i + 1] = neural.data[i + 1]!;
        data[i + 2] = neural.data[i + 2]!;
        // Preserve the original alpha channel; content inside the mask is
        // replaced with the model's RGB reconstruction.
      }
    }
  }
  const warnings = [
    "Selected regions were filled locally with the lightweight MI-GAN neural inpainting model. Results are best on simple/small regions; review texture and structure on complex scenes.",
  ];
  if (scale < 1)
    warnings.push(
      "This image was larger than 1024 px on its longest side, so neural inference ran on a downscaled copy and the inpainted regions were scaled back.",
    );
  options.progress?.(1);
  return {
    image: { width: input.width, height: input.height, data },
    method: "neural-migan",
    model: "MI-GAN pipeline v2 (migan_pipeline_v2.onnx, MIT)",
    warnings,
  };
}

/**
 * Upscale 2× using the local lightweight Swin2SR ONNX model (Apache-2.0) via
 * onnxruntime-web. The image is tiled into 64×64 patches with 8 px overlap and
 * blended; tile count is bounded and output respects global pixel limits.
 */
export async function upscaleNeural2x(
  input: RasterImage,
  options: AiModelOptions = {},
): Promise<NeuralUpscaleResult> {
  validateRaster(input);
  if (options.signal?.aborted) throw new Error("Cancelled");
  const outWidth = input.width * 2;
  const outHeight = input.height * 2;
  if (
    outWidth > MAX_DIMENSION ||
    outHeight > MAX_DIMENSION ||
    outWidth * outHeight > MAX_PIXELS
  ) {
    throw new Error(
      `Neural 2× upscaling would produce ${outWidth}×${outHeight} px, exceeding the 12,000 px / 16 megapixel limit. Use the classical scaler for larger outputs.`,
    );
  }
  const tileSize = 64;
  const overlap = 8;
  const step = tileSize - overlap;
  const positions = (length: number) => {
    if (length <= tileSize) return [0];
    const out: number[] = [];
    for (let value = 0; value < length - tileSize; value += step)
      out.push(value);
    out.push(length - tileSize);
    return [...new Set(out)];
  };
  const xs = positions(input.width);
  const ys = positions(input.height);
  const tiles = xs.length * ys.length;
  const maxTiles = 100;
  if (tiles > maxTiles)
    throw new Error(
      `Neural 2× upscaling needs ${tiles} tiles (limit ${maxTiles}) for a ${input.width}×${input.height} image. Use the classical Lanczos scaler for larger images.`,
    );
  const session = await loadSession("swin2sr", options);
  const ort = await loadOrt();
  const outPlane = outWidth * outHeight;
  const accumR = new Float32Array(outPlane);
  const accumG = new Float32Array(outPlane);
  const accumB = new Float32Array(outPlane);
  const weights = new Float32Array(outPlane);
  const tileInputSize = tileSize * tileSize;
  const inputValues = new Float32Array(3 * tileInputSize);
  let completedTiles = 0;
  for (const tileY of ys) {
    for (const tileX of xs) {
      if (options.signal?.aborted) throw new Error("Cancelled");
      for (let y = 0; y < tileSize; y++) {
        const sy = Math.min(input.height - 1, tileY + y);
        for (let x = 0; x < tileSize; x++) {
          const sx = Math.min(input.width - 1, tileX + x);
          const src = (sy * input.width + sx) * 4;
          const dst = y * tileSize + x;
          inputValues[dst] = input.data[src]! / 255;
          inputValues[tileInputSize + dst] = input.data[src + 1]! / 255;
          inputValues[2 * tileInputSize + dst] = input.data[src + 2]! / 255;
        }
      }
      let outputs: Record<
        string,
        { data: ArrayLike<number>; dims: readonly number[] }
      >;
      try {
        outputs = (await session.run({
          [session.inputNames[0]!]: new ort.Tensor("float32", inputValues, [
            1,
            3,
            tileSize,
            tileSize,
          ]),
        })) as unknown as Record<
          string,
          { data: ArrayLike<number>; dims: readonly number[] }
        >;
      } catch (error) {
        throw new Error(
          `Swin2SR upscaling failed: ${error instanceof Error ? error.message : "inference error"}`,
        );
      }
      const output = outputs[session.outputNames[0]!];
      const outTileW = 128;
      const outTileH = 128;
      if (!output || output.data.length < 3 * outTileW * outTileH)
        throw new Error("Swin2SR model returned unexpected output.");
      const data = output.data;
      const outPlaneTile = outTileW * outTileH;
      const validW = Math.min(outTileW, outWidth - tileX * 2);
      const validH = Math.min(outTileH, outHeight - tileY * 2);
      for (let y = 0; y < validH; y++) {
        const dy = tileY * 2 + y;
        for (let x = 0; x < validW; x++) {
          const dx = tileX * 2 + x;
          const dst = dy * outWidth + dx;
          const src = y * outTileW + x;
          accumR[dst]! += Math.max(0, Math.min(1, data[src]!)) * 255;
          accumG[dst]! +=
            Math.max(0, Math.min(1, data[outPlaneTile + src]!)) * 255;
          accumB[dst]! +=
            Math.max(0, Math.min(1, data[2 * outPlaneTile + src]!)) * 255;
          weights[dst] = (weights[dst] ?? 0) + 1;
        }
      }
      completedTiles++;
      options.progress?.(0.3 + (completedTiles / tiles) * 0.65);
    }
  }
  if (options.signal?.aborted) throw new Error("Cancelled");
  let hasTransparency = false;
  for (let i = 3; i < input.data.length; i += 4)
    if (input.data[i]! < 255) {
      hasTransparency = true;
      break;
    }
  let alphaData: Uint8ClampedArray | null = null;
  if (hasTransparency) {
    const alphaRaster = new Uint8ClampedArray(input.width * input.height * 4);
    for (let i = 0; i < input.width * input.height; i++) {
      const value = input.data[i * 4 + 3]!;
      alphaRaster[i * 4] = value;
      alphaRaster[i * 4 + 1] = value;
      alphaRaster[i * 4 + 2] = value;
      alphaRaster[i * 4 + 3] = 255;
    }
    alphaData = resizeHighQuality(
      { width: input.width, height: input.height, data: alphaRaster },
      { width: outWidth, height: outHeight },
    ).data;
  }
  const data = new Uint8ClampedArray(outWidth * outHeight * 4);
  for (let i = 0; i < outPlane; i++) {
    const count = weights[i] || 1;
    data[i * 4] = Math.round(accumR[i]! / count);
    data[i * 4 + 1] = Math.round(accumG[i]! / count);
    data[i * 4 + 2] = Math.round(accumB[i]! / count);
    data[i * 4 + 3] = alphaData ? alphaData[i * 4]! : 255;
  }
  options.progress?.(1);
  return {
    image: { width: outWidth, height: outHeight, data },
    method: "neural-swin2sr",
    model: "Swin2SR lightweight x2 (swin2sr_lightweight_x2.onnx, Apache-2.0)",
    tiles,
    warnings: [
      "Upscaled locally with the lightweight Swin2SR 2× neural model in overlapping 64×64 tiles. It can sharpen texture but does not know true hidden detail; review faces and text, and avoid using it as forensic evidence.",
    ],
  };
}
