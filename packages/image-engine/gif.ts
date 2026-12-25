// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./shims.d.ts" />
import { clampByte, validateRaster, type RasterImage } from "./core.ts";

export type GifFrame = {
  image: RasterImage;
  /** Frame delay in milliseconds. */
  delayMs: number;
  disposalType: number;
};

type GifuctFrame = {
  pixels: Uint8Array | number[];
  patch: Uint8ClampedArray;
  dims: { top: number; left: number; width: number; height: number };
  delay: number;
  disposalType: number;
};

type GifuctModule = {
  parseGIF: (buffer: ArrayBuffer) => unknown;
  decompressFrames: (gif: unknown, buildPatch: boolean) => GifuctFrame[];
};

type GifencPalette = number[][];

type GifencModule = {
  GIFEncoder: (options?: { auto?: boolean; initialCapacity?: number }) => {
    writeFrame: (
      index: Uint8Array,
      width: number,
      height: number,
      options: Record<string, unknown>,
    ) => void;
    finish: () => void;
    bytes: () => Uint8Array;
  };
  quantize: (
    rgba: Uint8Array | Uint8ClampedArray,
    maxColors: number,
    options?: Record<string, unknown>,
  ) => GifencPalette;
  applyPalette: (
    rgba: Uint8Array | Uint8ClampedArray,
    palette: GifencPalette,
    format?: string,
  ) => Uint8Array;
};

function unwrapModule<T>(
  module: unknown,
  test: (candidate: Record<string, unknown>) => boolean,
): T | null {
  const seen = new Set<unknown>();
  let queue: unknown[] = [module];
  for (let depth = 0; depth < 5 && queue.length; depth++) {
    const next: unknown[] = [];
    for (const candidate of queue) {
      if (!candidate || seen.has(candidate)) continue;
      seen.add(candidate);
      if (typeof candidate !== "object" && typeof candidate !== "function")
        continue;
      const record = candidate as Record<string, unknown>;
      if (test(record)) return candidate as T;
      for (const key of ["default", "module.exports"]) {
        if (key in record) next.push(record[key]);
      }
    }
    queue = next;
  }
  return null;
}

async function loadGifuct(): Promise<GifuctModule> {
  const module: unknown = await import("gifuct-js");
  const resolved = unwrapModule<GifuctModule>(
    module,
    (candidate) =>
      typeof candidate.parseGIF === "function" &&
      typeof candidate.decompressFrames === "function",
  );
  if (!resolved) throw new Error("GIF decoder is unavailable.");
  return resolved;
}

async function loadGifenc(): Promise<GifencModule> {
  const module: unknown = await import("gifenc");
  const resolved = unwrapModule<GifencModule>(
    module,
    (candidate) =>
      typeof candidate.GIFEncoder === "function" &&
      typeof candidate.quantize === "function" &&
      typeof candidate.applyPalette === "function",
  );
  if (!resolved) throw new Error("GIF encoder is unavailable.");
  return resolved;
}

/**
 * Decode every frame of an animated GIF with correct logical screen and
 * disposal compositing. Pure JavaScript (gifuct-js, MIT) so it works in
 * browsers, Node and Workers without Canvas.
 */
export async function decodeGifFrames(
  input: Uint8Array,
  options: { maxFrames?: number; maxPixels?: number } = {},
): Promise<{ width: number; height: number; frames: GifFrame[] }> {
  const bytes = input instanceof Uint8Array ? input : Uint8Array.from(input);
  const maxFrames = Math.max(1, Math.min(300, options.maxFrames ?? 120));
  const maxPixels = options.maxPixels ?? 16_000_000;
  const gifuct = await loadGifuct();
  const arrayBuffer = bytes.buffer.slice(
    bytes.byteOffset,
    bytes.byteOffset + bytes.byteLength,
  ) as ArrayBuffer;
  const gif = gifuct.parseGIF(arrayBuffer);
  const rawFrames = gifuct.decompressFrames(gif, true);
  if (!rawFrames.length) throw new Error("GIF contains no image frames.");
  const logical = gif as {
    lsd?: { width?: number; height?: number };
  };
  let width = Number(logical.lsd?.width ?? 0);
  let height = Number(logical.lsd?.height ?? 0);
  if (!width || !height) {
    for (const frame of rawFrames) {
      width = Math.max(width, frame.dims.left + frame.dims.width);
      height = Math.max(height, frame.dims.top + frame.dims.height);
    }
  }
  if (!width || !height) throw new Error("GIF dimensions could not be read.");
  if (width * height > maxPixels)
    throw new Error("GIF exceeds the supported pixel limit.");
  const canvas = new Uint8ClampedArray(width * height * 4);
  const frames: GifFrame[] = [];
  for (const [index, frame] of rawFrames.entries()) {
    if (index >= maxFrames)
      throw new Error(
        `This GIF has more than ${maxFrames} frames. Raise the frame limit or choose a shorter animation.`,
      );
    const previous =
      frame.disposalType === 3 ? new Uint8ClampedArray(canvas) : null;
    const { left, top, width: frameWidth, height: frameHeight } = frame.dims;
    if (frame.patch.length < frameWidth * frameHeight * 4)
      throw new Error("GIF frame data is incomplete.");
    for (let y = 0; y < frameHeight; y++) {
      const ty = top + y;
      if (ty < 0 || ty >= height) continue;
      for (let x = 0; x < frameWidth; x++) {
        const tx = left + x;
        if (tx < 0 || tx >= width) continue;
        const src = (y * frameWidth + x) * 4;
        const alpha = frame.patch[src + 3]!;
        if (alpha === 0) continue;
        const dst = (ty * width + tx) * 4;
        canvas[dst] = frame.patch[src]!;
        canvas[dst + 1] = frame.patch[src + 1]!;
        canvas[dst + 2] = frame.patch[src + 2]!;
        canvas[dst + 3] = alpha;
      }
    }
    frames.push({
      image: { width, height, data: new Uint8ClampedArray(canvas) },
      delayMs: Math.max(20, frame.delay || 100),
      disposalType: frame.disposalType ?? 0,
    });
    if (frame.disposalType === 2) {
      for (let y = top; y < top + frameHeight; y++) {
        if (y < 0 || y >= height) continue;
        for (let x = left; x < left + frameWidth; x++) {
          if (x < 0 || x >= width) continue;
          const dst = (y * width + x) * 4;
          canvas[dst] = 0;
          canvas[dst + 1] = 0;
          canvas[dst + 2] = 0;
          canvas[dst + 3] = 0;
        }
      }
    } else if (frame.disposalType === 3 && previous) {
      canvas.set(previous);
    }
  }
  return { width, height, frames };
}

type EncodeGifOptions = {
  width?: number;
  height?: number;
  /** Frame delay in milliseconds for every frame. */
  delayMs?: number;
  /** Number of palette colors (2-256). */
  colors?: number;
  /** Loop forever (default true). */
  loop?: boolean;
  /** Detect unchanged frames and only store changed regions. */
  optimize?: boolean;
};

function hasTransparency(image: RasterImage) {
  for (let i = 3; i < image.data.length; i += 4)
    if (image.data[i]! < 250) return true;
  return false;
}

function quantizeFrame(
  gifenc: GifencModule,
  image: RasterImage,
  colors: number,
) {
  const alpha = hasTransparency(image);
  const maxColors = Math.max(2, Math.min(256, Math.round(colors)));
  const format = alpha ? "rgba4444" : "rgb565";
  const quantizeOptions = alpha
    ? { format, oneBitAlpha: true, clearAlpha: true, clearAlphaThreshold: 0 }
    : { format };
  let palette = gifenc.quantize(
    image.data as unknown as Uint8Array,
    maxColors,
    quantizeOptions,
  );
  let transparentIndex = -1;
  if (alpha) {
    transparentIndex = palette.findIndex((entry) => (entry[3] ?? 255) <= 127);
    if (transparentIndex < 0) {
      palette = [...palette.slice(0, maxColors - 1), [0, 0, 0, 0]];
      transparentIndex = palette.length - 1;
    }
  }
  const index = gifenc.applyPalette(
    image.data as unknown as Uint8Array,
    palette,
    format,
  );
  return { palette, index, alpha, transparentIndex };
}

/** Encode a single still image as GIF with a real quantized palette. */
export async function encodeGifSingleFrame(
  image: RasterImage,
  options: { colors?: number; environment?: unknown } = {},
): Promise<Uint8Array> {
  validateRaster(image);
  const gifenc = await loadGifenc();
  const encoded = quantizeFrame(gifenc, image, options.colors ?? 256);
  const gif = gifenc.GIFEncoder();
  gif.writeFrame(encoded.index, image.width, image.height, {
    palette: encoded.palette,
    transparent: encoded.alpha,
    transparentIndex: Math.max(0, encoded.transparentIndex),
    delay: 0,
  });
  gif.finish();
  return gif.bytes();
}

/** Encode multiple RGBA frames as an animated GIF (or a single-frame GIF). */
export async function encodeGifAnimation(
  frames: { image: RasterImage; delayMs?: number }[],
  options: EncodeGifOptions = {},
): Promise<Uint8Array> {
  if (!frames.length) throw new Error("At least one frame is required.");
  const first = frames[0]!.image;
  validateRaster(first);
  const width = options.width ?? first.width;
  const height = options.height ?? first.height;
  if (width < 1 || height < 1 || width > 12_000 || height > 12_000)
    throw new Error("GIF dimensions are out of range.");
  if (width * height > 16_000_000)
    throw new Error("GIF exceeds the supported pixel limit.");
  const gifenc = await loadGifenc();
  const gif = gifenc.GIFEncoder();
  const colors = options.colors ?? 256;
  const delay = options.delayMs ?? frames[0]!.delayMs ?? 100;
  for (const [index, frame] of frames.entries()) {
    if (
      frame.image.width !== width ||
      frame.image.height !== height ||
      frame.image.data.length !== width * height * 4
    )
      throw new Error("Every GIF frame must share the output dimensions.");
    validateRaster(frame.image);
    const encoded = quantizeFrame(gifenc, frame.image, colors);
    gif.writeFrame(encoded.index, width, height, {
      palette: index === 0 ? encoded.palette : undefined,
      transparent: encoded.alpha,
      transparentIndex: Math.max(0, encoded.transparentIndex),
      delay: Math.max(20, frame.delayMs ?? delay),
      repeat: options.loop === false ? -1 : 0,
      dispose: 2,
    });
  }
  gif.finish();
  return gif.bytes();
}

export type GifCompressOptions = {
  colors?: number;
  scale?: number;
  width?: number;
  height?: number;
  dropEvery?: number;
  delayMs?: number;
};

/** Re-encode an animated GIF with optional scaling, palette reduction and frame dropping. */
export async function compressGif(
  input: Uint8Array,
  options: GifCompressOptions = {},
  resize?: (image: RasterImage, width: number, height: number) => RasterImage,
): Promise<{
  bytes: Uint8Array;
  width: number;
  height: number;
  frameCount: number;
  originalFrameCount: number;
  delayMs: number;
}> {
  const decoded = await decodeGifFrames(input);
  const scale = Math.max(0.05, Math.min(4, options.scale ?? 1));
  const width = Math.max(
    1,
    Math.min(4096, Math.round(options.width ?? decoded.width * scale)),
  );
  const height = Math.max(
    1,
    Math.min(4096, Math.round(options.height ?? decoded.height * scale)),
  );
  if (width * height > 16_000_000)
    throw new Error("GIF output exceeds the pixel limit.");
  const dropEvery = Math.max(
    1,
    Math.min(10, Math.round(options.dropEvery ?? 1)),
  );
  const selected = decoded.frames.filter((_, index) => index % dropEvery === 0);
  const frames = selected.map((frame) => {
    const baseDelay = options.delayMs ?? frame.delayMs * dropEvery;
    const image =
      width === frame.image.width && height === frame.image.height
        ? frame.image
        : resize
          ? resize(frame.image, width, height)
          : resizedNearest(frame.image, width, height);
    return { image, delayMs: Math.max(20, Math.round(baseDelay)) };
  });
  const bytes = await encodeGifAnimation(frames, {
    width,
    height,
    colors: options.colors ?? 128,
    delayMs: options.delayMs,
  });
  return {
    bytes,
    width,
    height,
    frameCount: frames.length,
    originalFrameCount: decoded.frames.length,
    delayMs: frames[0]?.delayMs ?? options.delayMs ?? 100,
  };
}

function resizedNearest(
  image: RasterImage,
  width: number,
  height: number,
): RasterImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    const sy = Math.min(
      image.height - 1,
      Math.floor((y * image.height) / height),
    );
    for (let x = 0; x < width; x++) {
      const sx = Math.min(
        image.width - 1,
        Math.floor((x * image.width) / width),
      );
      const source = (sy * image.width + sx) * 4;
      const target = (y * width + x) * 4;
      data[target] = clampByte(image.data[source]!);
      data[target + 1] = clampByte(image.data[source + 1]!);
      data[target + 2] = clampByte(image.data[source + 2]!);
      data[target + 3] = clampByte(image.data[source + 3]!);
    }
  }
  return { width, height, data };
}
