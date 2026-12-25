import {
  MAX_DIMENSION,
  MAX_PIXELS,
  clampByte,
  computeTargetSize,
  validateRaster,
  type RasterImage,
  type ResizeFit,
} from "./core.ts";

export type ColorTuple = [number, number, number];

export type ImageAdjustments = {
  /** -100 to 100 (additive exposure-like brightness). */
  brightness?: number;
  /** -100 to 100. */
  contrast?: number;
  /** -100 to 100. */
  saturation?: number;
  /** Exposure compensation in stops (-3 to 3). */
  exposure?: number;
  /** -100 (cool) to 100 (warm). */
  temperature?: number;
  /** -100 (green) to 100 (magenta). */
  tint?: number;
  /** 0 to 100 grayscale blend. */
  grayscale?: number;
  /** 0 to 100 sepia blend. */
  sepia?: number;
  invert?: boolean;
  /** Skip alpha channel when true (default keeps alpha unchanged). */
  preserveAlpha?: boolean;
};

/** Apply brightness, contrast, exposure, temperature, saturation and color styles in one pass. */
export function adjustImage(
  image: RasterImage,
  adjustments: ImageAdjustments,
): RasterImage {
  validateRaster(image);
  const brightness = Math.max(-100, Math.min(100, adjustments.brightness ?? 0));
  const contrast = Math.max(-100, Math.min(100, adjustments.contrast ?? 0));
  const saturation = Math.max(-100, Math.min(100, adjustments.saturation ?? 0));
  const exposure = Math.max(-3, Math.min(3, adjustments.exposure ?? 0));
  const temperature = Math.max(
    -100,
    Math.min(100, adjustments.temperature ?? 0),
  );
  const tint = Math.max(-100, Math.min(100, adjustments.tint ?? 0));
  const grayscale =
    Math.max(0, Math.min(100, adjustments.grayscale ?? 0)) / 100;
  const sepia = Math.max(0, Math.min(100, adjustments.sepia ?? 0)) / 100;
  const invert = Boolean(adjustments.invert);
  const alphaWeight = clarityMaybe(adjustments.preserveAlpha);
  const brightnessFactor = 1 + brightness / 100 + exposure * 0.35;
  const exposureFactor = Math.pow(2, exposure);
  const contrastFactor =
    contrast >= 0 ? 1 + (contrast / 100) * 1.5 : 1 + contrast / 100;
  const saturationFactor = 1 + saturation / 100;
  const temperatureR = (temperature / 100) * 34;
  const temperatureB = -(temperature / 100) * 34;
  const tintG = -(tint / 100) * 22;
  const tintRB = (tint / 100) * 10;

  if (
    !brightness &&
    !contrast &&
    !saturation &&
    !exposure &&
    !temperature &&
    !tint &&
    !grayscale &&
    !sepia &&
    !invert
  )
    return {
      width: image.width,
      height: image.height,
      data: new Uint8ClampedArray(image.data),
    };

  const data = new Uint8ClampedArray(image.data.length);
  for (let i = 0; i < image.data.length; i += 4) {
    let r = image.data[i]!;
    let g = image.data[i + 1]!;
    let b = image.data[i + 2]!;
    if (brightness || exposure) {
      r *= brightnessFactor * exposureFactor;
      g *= brightnessFactor * exposureFactor;
      b *= brightnessFactor * exposureFactor;
    }
    if (contrast) {
      r = (r - 128) * contrastFactor + 128;
      g = (g - 128) * contrastFactor + 128;
      b = (b - 128) * contrastFactor + 128;
    }
    if (temperature || tint) {
      r += temperatureR + tintRB;
      g += tintG;
      b += temperatureB + tintRB;
    }
    if (saturation) {
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = luma + (r - luma) * saturationFactor;
      g = luma + (g - luma) * saturationFactor;
      b = luma + (b - luma) * saturationFactor;
    }
    if (grayscale) {
      const gray = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      r = r + (gray - r) * grayscale;
      g = g + (gray - g) * grayscale;
      b = b + (gray - b) * grayscale;
    }
    if (sepia) {
      const sr = 0.393 * r + 0.769 * g + 0.189 * b;
      const sg = 0.349 * r + 0.686 * g + 0.168 * b;
      const sb = 0.272 * r + 0.534 * g + 0.131 * b;
      r = r + (sr - r) * sepia;
      g = g + (sg - g) * sepia;
      b = b + (sb - b) * sepia;
    }
    if (invert) {
      r = 255 - r;
      g = 255 - g;
      b = 255 - b;
    }
    data[i] = clampByte(r);
    data[i + 1] = clampByte(g);
    data[i + 2] = clampByte(b);
    data[i + 3] = alphaWeight
      ? clampByte(image.data[i + 3]! * alphaWeight)
      : image.data[i + 3]!;
  }
  return { width: image.width, height: image.height, data };
}

function clarityMaybe(value: boolean | undefined): number {
  return value ? 1 : 0;
}

export function grayscaleImage(image: RasterImage, amount = 1): RasterImage {
  return adjustImage(image, {
    grayscale: Math.max(0, Math.min(1, amount)) * 100,
  });
}

export function sepiaImage(image: RasterImage, amount = 1): RasterImage {
  return adjustImage(image, { sepia: Math.max(0, Math.min(1, amount)) * 100 });
}

export function invertImage(image: RasterImage): RasterImage {
  return adjustImage(image, { invert: true });
}

/* Convolution helpers (premultiplied alpha for blur to avoid dark halos) */

function boxBlurPass(
  input: Float32Array,
  width: number,
  height: number,
  radius: number,
  horizontal: boolean,
): Float32Array {
  const output = new Float32Array(input.length);
  const window = radius * 2 + 1;
  const lines = horizontal ? height : width;
  const length = horizontal ? width : height;
  const channels = 4;
  for (let line = 0; line < lines; line++) {
    const base = horizontal ? line * width * 4 : line * 4;
    const step = horizontal ? 4 : width * 4;
    for (let c = 0; c < channels; c++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const idx = Math.max(0, Math.min(length - 1, k));
        sum += input[base + idx * step + c]!;
      }
      for (let pos = 0; pos < length; pos++) {
        output[base + pos * step + c] = sum / window;
        const removeIdx = Math.max(0, Math.min(length - 1, pos - radius));
        const addIdx = Math.max(0, Math.min(length - 1, pos + radius + 1));
        sum +=
          input[base + addIdx * step + c]! -
          input[base + removeIdx * step + c]!;
      }
    }
  }
  return output;
}

function gaussianApproxBlur(
  image: RasterImage,
  radius: number,
  passes = 3,
): Float32Array<ArrayBufferLike> {
  const { width, height } = image;
  const premultiplied = new Float32Array(width * height * 4);
  for (let i = 0; i < image.data.length; i += 4) {
    const alpha = image.data[i + 3]! / 255;
    premultiplied[i] = image.data[i]! * alpha;
    premultiplied[i + 1] = image.data[i + 1]! * alpha;
    premultiplied[i + 2] = image.data[i + 2]! * alpha;
    premultiplied[i + 3] = image.data[i + 3]!;
  }
  let buffer: Float32Array<ArrayBufferLike> = premultiplied;
  for (let p = 0; p < passes; p++) {
    buffer = boxBlurPass(buffer, width, height, radius, true);
    buffer = boxBlurPass(buffer, width, height, radius, false);
  }
  return buffer;
}

/** Gaussian-like blur via three box-blur passes. */
export function blurImage(image: RasterImage, radius: number): RasterImage {
  validateRaster(image);
  const r = Math.max(0, Math.min(80, Math.round(radius)));
  if (r === 0)
    return {
      width: image.width,
      height: image.height,
      data: new Uint8ClampedArray(image.data),
    };
  const blurred = gaussianApproxBlur(image, r);
  const data = new Uint8ClampedArray(image.data.length);
  for (let i = 0; i < data.length; i += 4) {
    const alpha = blurred[i + 3]!;
    if (alpha <= 0.5) {
      data[i] = 0;
      data[i + 1] = 0;
      data[i + 2] = 0;
      data[i + 3] = 0;
      continue;
    }
    const factor = 255 / alpha;
    data[i] = clampByte(blurred[i]! * factor);
    data[i + 1] = clampByte(blurred[i + 1]! * factor);
    data[i + 2] = clampByte(blurred[i + 2]! * factor);
    data[i + 3] = clampByte(alpha);
  }
  return { width: image.width, height: image.height, data };
}

/** Unsharp mask sharpening with configurable amount (0-300) and radius. */
export function sharpenImage(
  image: RasterImage,
  amount = 100,
  radius = 1,
): RasterImage {
  validateRaster(image);
  const strength = Math.max(0, Math.min(300, amount)) / 100;
  if (strength === 0)
    return {
      width: image.width,
      height: image.height,
      data: new Uint8ClampedArray(image.data),
    };
  const r = Math.max(1, Math.min(8, Math.round(radius)));
  const blurred = gaussianApproxBlur(image, r, 2);
  const data = new Uint8ClampedArray(image.data.length);
  for (let i = 0; i < image.data.length; i += 4) {
    const alpha = image.data[i + 3]!;
    data[i + 3] = alpha;
    if (alpha === 0) continue;
    const blurredAlpha = blurred[i + 3]!;
    // Un-premultiply the blurred pixel for edge-safe sharpening.
    const scale = blurredAlpha > 0.5 ? 255 / blurredAlpha : 0;
    for (let c = 0; c < 3; c++) {
      const original = image.data[i + c]!;
      const blurredChannel = blurred[i + c]! * scale;
      data[i + c] = clampByte(
        original + (original - blurredChannel) * strength,
      );
    }
  }
  return { width: image.width, height: image.height, data };
}

/** Edge-preserving median noise reduction (3x3 or 5x5, blended by strength). */
export function reduceNoiseImage(
  image: RasterImage,
  strength = 50,
  signal?: AbortSignal,
): RasterImage {
  validateRaster(image);
  const blend = Math.max(0, Math.min(100, strength)) / 100;
  if (blend === 0)
    return {
      width: image.width,
      height: image.height,
      data: new Uint8ClampedArray(image.data),
    };
  const size = image.width * image.height > 4_000_000 ? 1 : blend > 0.6 ? 2 : 1;
  const { width, height, data: source } = image;
  const data = new Uint8ClampedArray(source.length);
  const windowValues: number[] = [];
  for (let y = 0; y < height; y++) {
    if (signal?.aborted) throw new Error("Cancelled");
    for (let x = 0; x < width; x++) {
      const out = (y * width + x) * 4;
      data[out + 3] = source[out + 3]!;
      if (source[out + 3] === 0) continue;
      for (let c = 0; c < 3; c++) {
        windowValues.length = 0;
        for (let dy = -size; dy <= size; dy++) {
          const yy = Math.max(0, Math.min(height - 1, y + dy));
          for (let dx = -size; dx <= size; dx++) {
            const xx = Math.max(0, Math.min(width - 1, x + dx));
            windowValues.push(source[(yy * width + xx) * 4 + c]!);
          }
        }
        windowValues.sort((a, b) => a - b);
        const median = windowValues[windowValues.length >> 1]!;
        data[out + c] = clampByte(
          source[out + c]! + (median - source[out + c]!) * blend,
        );
      }
    }
  }
  return { width, height, data };
}

export type AutoEnhanceOptions = {
  /** 0-100 strength. */
  strength?: number;
};

/** Real histogram-based auto enhancement: level stretch, gray-world balance and vibrance. */
export function autoEnhanceImage(
  image: RasterImage,
  options: AutoEnhanceOptions = {},
): RasterImage & {
  analysis: {
    low: number;
    high: number;
    average: [number, number, number];
    strength: number;
  };
} {
  validateRaster(image);
  const strength = Math.max(0, Math.min(100, options.strength ?? 65)) / 100;
  const { width, height, data } = image;
  const hist = [
    new Uint32Array(256),
    new Uint32Array(256),
    new Uint32Array(256),
  ];
  const sum = [0, 0, 0];
  let count = 0;
  const step = Math.max(1, Math.floor((width * height) / 200_000));
  for (let pixel = 0; pixel < width * height; pixel += step) {
    const i = pixel * 4;
    if (data[i + 3]! < 16) continue;
    for (let c = 0; c < 3; c++) {
      const value = data[i + c]!;
      hist[c]![value]!++;
      sum[c]! += value;
    }
    count++;
  }
  if (!count)
    return {
      width,
      height,
      data: new Uint8ClampedArray(data),
      analysis: { low: 0, high: 255, average: [0, 0, 0], strength },
    };
  const average: [number, number, number] = [
    sum[0]! / count,
    sum[1]! / count,
    sum[2]! / count,
  ];
  // Shared luminance percentiles for a natural contrast stretch.
  const combined = new Uint32Array(256);
  for (let v = 0; v < 256; v++) {
    combined[v] = hist[0]![v]! + hist[1]![v]! + hist[2]![v]!;
  }
  const total = count * 3;
  const lowTarget = total * 0.005;
  const highTarget = total * 0.995;
  let cumulative = 0;
  let low = 0;
  for (let v = 0; v < 256; v++) {
    cumulative += combined[v]!;
    if (cumulative >= lowTarget) {
      low = v;
      break;
    }
  }
  cumulative = 0;
  let high = 255;
  for (let v = 0; v < 256; v++) {
    cumulative += combined[v]!;
    if (cumulative >= highTarget) {
      high = v;
      break;
    }
  }
  if (high - low < 8) {
    low = 0;
    high = 255;
  }
  const gray = (average[0] + average[1] + average[2]) / 3 || 1;
  const gains = [
    1 + (gray / Math.max(1, average[0]) - 1) * 0.35 * strength,
    1 + (gray / Math.max(1, average[1]) - 1) * 0.35 * strength,
    1 + (gray / Math.max(1, average[2]) - 1) * 0.35 * strength,
  ];
  const out = new Uint8ClampedArray(data.length);
  const range = Math.max(1, high - low);
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3]!;
    out[i + 3] = alpha;
    if (alpha === 0) continue;
    let r = ((data[i]! - low) / range) * 255;
    let g = ((data[i + 1]! - low) / range) * 255;
    let b = ((data[i + 2]! - low) / range) * 255;
    r *= 1 + (gains[0]! - 1) * strength;
    g *= 1 + (gains[1]! - 1) * strength;
    b *= 1 + (gains[2]! - 1) * strength;
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const vibrance = 1 + 0.1 * strength;
    r = luma + (r - luma) * vibrance;
    g = luma + (g - luma) * vibrance;
    b = luma + (b - luma) * vibrance;
    out[i] = clampByte(data[i]! + (r - data[i]!) * strength);
    out[i + 1] = clampByte(data[i + 1]! + (g - data[i + 1]!) * strength);
    out[i + 2] = clampByte(data[i + 2]! + (b - data[i + 2]!) * strength);
  }
  return {
    width,
    height,
    data: out,
    analysis: { low, high, average, strength },
  };
}

/** Mosaic/pixelation with block averaging. */
export function pixelateImage(
  image: RasterImage,
  blockSize: number,
  regions?: { x: number; y: number; width: number; height: number }[],
): RasterImage {
  validateRaster(image);
  const block = Math.max(2, Math.min(256, Math.round(blockSize)));
  const { width, height, data } = image;
  const out = new Uint8ClampedArray(data);
  const areas = regions?.length ? regions : [{ x: 0, y: 0, width, height }];
  for (const area of areas) {
    const left = Math.max(0, Math.floor(area.x));
    const top = Math.max(0, Math.floor(area.y));
    const right = Math.min(width, Math.ceil(area.x + area.width));
    const bottom = Math.min(height, Math.ceil(area.y + area.height));
    for (let by = top; by < bottom; by += block) {
      for (let bx = left; bx < right; bx += block) {
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        let pixels = 0;
        const maxY = Math.min(bottom, by + block);
        const maxX = Math.min(right, bx + block);
        for (let y = by; y < maxY; y++) {
          for (let x = bx; x < maxX; x++) {
            const i = (y * width + x) * 4;
            const alpha = data[i + 3]! / 255;
            r += data[i]! * alpha;
            g += data[i + 1]! * alpha;
            b += data[i + 2]! * alpha;
            a += data[i + 3]!;
            pixels++;
          }
        }
        if (!pixels) continue;
        const alphaSum = a / 255;
        const avgR = alphaSum > 0 ? r / alphaSum : 0;
        const avgG = alphaSum > 0 ? g / alphaSum : 0;
        const avgB = alphaSum > 0 ? b / alphaSum : 0;
        const avgA = a / pixels;
        for (let y = by; y < maxY; y++) {
          for (let x = bx; x < maxX; x++) {
            const i = (y * width + x) * 4;
            out[i] = clampByte(avgR);
            out[i + 1] = clampByte(avgG);
            out[i + 2] = clampByte(avgB);
            out[i + 3] = clampByte(avgA);
          }
        }
      }
    }
  }
  return { width, height, data: out };
}

/** Blur only the specified regions (privacy regions). */
export function blurRegions(
  image: RasterImage,
  regions: { x: number; y: number; width: number; height: number }[],
  radius: number,
): RasterImage {
  validateRaster(image);
  const out = new Uint8ClampedArray(image.data);
  for (const region of regions) {
    const x = Math.max(0, Math.floor(region.x));
    const y = Math.max(0, Math.floor(region.y));
    const w = Math.min(image.width - x, Math.ceil(region.width));
    const h = Math.min(image.height - y, Math.ceil(region.height));
    if (w < 1 || h < 1) continue;
    const cropData = new Uint8ClampedArray(w * h * 4);
    for (let row = 0; row < h; row++) {
      const src = ((y + row) * image.width + x) * 4;
      cropData.set(image.data.subarray(src, src + w * 4), row * w * 4);
    }
    const blurred = blurImage({ width: w, height: h, data: cropData }, radius);
    for (let row = 0; row < h; row++) {
      const dst = ((y + row) * image.width + x) * 4;
      out.set(blurred.data.subarray(row * w * 4, (row + 1) * w * 4), dst);
    }
  }
  return { width: image.width, height: image.height, data: out };
}

/* High-quality separable Lanczos resampling */

function sinc(x: number) {
  if (x === 0) return 1;
  const px = Math.PI * x;
  return Math.sin(px) / px;
}

function lanczos(x: number, a = 3) {
  const ax = Math.abs(x);
  if (ax >= a) return 0;
  return sinc(x) * sinc(x / a);
}

function resampleHorizontal(
  src: Float32Array,
  srcW: number,
  srcH: number,
  dstW: number,
  a: number,
): Float32Array {
  const dst = new Float32Array(dstW * srcH * 4);
  const scale = srcW / dstW;
  const support = scale > 1 ? a * scale : a;
  const filterScale = scale > 1 ? 1 / scale : 1;
  for (let x = 0; x < dstW; x++) {
    const center = (x + 0.5) * scale - 0.5;
    const left = Math.max(0, Math.floor(center - support));
    const right = Math.min(srcW - 1, Math.ceil(center + support));
    const weights: number[] = [];
    let weightSum = 0;
    for (let sx = left; sx <= right; sx++) {
      const w = lanczos((sx - center) * filterScale, a);
      weights.push(w);
      weightSum += w;
    }
    if (!weightSum) {
      weights.fill(1);
      weightSum = weights.length;
    }
    for (let y = 0; y < srcH; y++) {
      const out = (y * dstW + x) * 4;
      let r = 0;
      let g = 0;
      let b = 0;
      let alpha = 0;
      for (let sx = left; sx <= right; sx++) {
        const weight = weights[sx - left]! / weightSum;
        const i = (y * srcW + sx) * 4;
        r += src[i]! * weight;
        g += src[i + 1]! * weight;
        b += src[i + 2]! * weight;
        alpha += src[i + 3]! * weight;
      }
      dst[out] = r;
      dst[out + 1] = g;
      dst[out + 2] = b;
      dst[out + 3] = alpha;
    }
  }
  return dst;
}

function resampleVertical(
  src: Float32Array,
  srcW: number,
  srcH: number,
  dstH: number,
  a: number,
): Float32Array {
  const dst = new Float32Array(srcW * dstH * 4);
  const scale = srcH / dstH;
  const support = scale > 1 ? a * scale : a;
  const filterScale = scale > 1 ? 1 / scale : 1;
  for (let y = 0; y < dstH; y++) {
    const center = (y + 0.5) * scale - 0.5;
    const top = Math.max(0, Math.floor(center - support));
    const bottom = Math.min(srcH - 1, Math.ceil(center + support));
    const weights: number[] = [];
    let weightSum = 0;
    for (let sy = top; sy <= bottom; sy++) {
      const w = lanczos((sy - center) * filterScale, a);
      weights.push(w);
      weightSum += w;
    }
    if (!weightSum) {
      weights.fill(1);
      weightSum = weights.length;
    }
    for (let x = 0; x < srcW; x++) {
      const out = (y * srcW + x) * 4;
      let r = 0;
      let g = 0;
      let b = 0;
      let alpha = 0;
      for (let sy = top; sy <= bottom; sy++) {
        const weight = weights[sy - top]! / weightSum;
        const i = (sy * srcW + x) * 4;
        r += src[i]! * weight;
        g += src[i + 1]! * weight;
        b += src[i + 2]! * weight;
        alpha += src[i + 3]! * weight;
      }
      dst[out] = r;
      dst[out + 1] = g;
      dst[out + 2] = b;
      dst[out + 3] = alpha;
    }
  }
  return dst;
}

function resampleRaster(
  image: RasterImage,
  dstW: number,
  dstH: number,
  a = 2,
): RasterImage {
  // Premultiply alpha so transparent edges do not bleed color.
  const { width, height, data } = image;
  const premul = new Float32Array(width * height * 4);
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3]! / 255;
    premul[i] = data[i]! * alpha;
    premul[i + 1] = data[i + 1]! * alpha;
    premul[i + 2] = data[i + 2]! * alpha;
    premul[i + 3] = data[i + 3]!;
  }
  const horizontal = resampleHorizontal(premul, width, height, dstW, a);
  const vertical = resampleVertical(horizontal, dstW, height, dstH, a);
  const output = new Uint8ClampedArray(dstW * dstH * 4);
  for (let i = 0; i < output.length; i += 4) {
    const alpha = Math.max(0, Math.min(255, vertical[i + 3]!));
    output[i + 3] = clampByte(alpha);
    if (alpha > 0.5) {
      const factor = 255 / alpha;
      output[i] = clampByte(vertical[i]! * factor);
      output[i + 1] = clampByte(vertical[i + 1]! * factor);
      output[i + 2] = clampByte(vertical[i + 2]! * factor);
    }
  }
  return { width: dstW, height: dstH, data: output };
}

export type HighQualityResizeOptions = {
  width?: number;
  height?: number;
  scale?: number;
  fit?: ResizeFit;
  /** Lanczos lobes (2 or 3). */
  lobes?: number;
  signal?: AbortSignal;
  progress?: (value: number) => void;
};

/**
 * High-quality Lanczos resampling with stretch/contain/cover fit. Used for
 * upscaling and quality-sensitive resizing; results are deterministic across
 * browser, Node and Workers.
 */
export function resizeHighQuality(
  image: RasterImage,
  target: HighQualityResizeOptions,
): RasterImage {
  validateRaster(image);
  const fit = target.fit ?? "stretch";
  const size = computeTargetSize(image.width, image.height, target);
  if (size.width > MAX_DIMENSION || size.height > MAX_DIMENSION)
    throw new Error("Target dimensions exceed the supported maximum.");
  if (size.width * size.height > MAX_PIXELS)
    throw new Error("Target image exceeds the pixel limit.");
  if (size.width === image.width && size.height === image.height)
    return {
      width: image.width,
      height: image.height,
      data: new Uint8ClampedArray(image.data),
    };
  const a = target.lobes === 3 ? 3 : 2;
  if (fit === "stretch") {
    const result = resampleRaster(image, size.width, size.height, a);
    target.progress?.(1);
    return result;
  }
  const sourceRatio = image.width / image.height;
  const targetRatio = size.width / size.height;
  if (fit === "cover") {
    const cropW =
      sourceRatio > targetRatio
        ? Math.max(1, Math.round(image.height * targetRatio))
        : image.width;
    const cropH =
      sourceRatio > targetRatio
        ? image.height
        : Math.max(1, Math.round(image.width / targetRatio));
    const cropX = Math.floor((image.width - cropW) / 2);
    const cropY = Math.floor((image.height - cropH) / 2);
    const cropped = {
      width: cropW,
      height: cropH,
      data: new Uint8ClampedArray(cropW * cropH * 4),
    };
    for (let y = 0; y < cropH; y++) {
      const src = ((cropY + y) * image.width + cropX) * 4;
      cropped.data.set(
        image.data.subarray(src, src + cropW * 4),
        y * cropW * 4,
      );
    }
    const result = resampleRaster(cropped, size.width, size.height, a);
    target.progress?.(1);
    return result;
  }
  // contain: resize within target, transparent padding
  const scale = Math.min(size.width / image.width, size.height / image.height);
  const innerW = Math.max(1, Math.round(image.width * scale));
  const innerH = Math.max(1, Math.round(image.height * scale));
  const inner =
    innerW === image.width && innerH === image.height
      ? image
      : resampleRaster(image, innerW, innerH, a);
  const output = new Uint8ClampedArray(size.width * size.height * 4);
  const offsetX = Math.floor((size.width - innerW) / 2);
  const offsetY = Math.floor((size.height - innerH) / 2);
  for (let y = 0; y < innerH; y++) {
    output.set(
      inner.data.subarray(y * innerW * 4, (y + 1) * innerW * 4),
      ((y + offsetY) * size.width + offsetX) * 4,
    );
  }
  target.progress?.(1);
  return { width: size.width, height: size.height, data: output };
}

/* Canvas/layout helpers implemented with pure pixel loops */

export type BoxArea = { x: number; y: number; width: number; height: number };

export function cropBox(image: RasterImage, box: BoxArea): RasterImage {
  const x = Math.max(0, Math.floor(box.x));
  const y = Math.max(0, Math.floor(box.y));
  const width = Math.min(image.width - x, Math.max(1, Math.round(box.width)));
  const height = Math.min(
    image.height - y,
    Math.max(1, Math.round(box.height)),
  );
  if (width < 1 || height < 1) throw new Error("Crop area is empty.");
  const data = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row++) {
    const source = ((y + row) * image.width + x) * 4;
    data.set(image.data.subarray(source, source + width * 4), row * width * 4);
  }
  return { width, height, data };
}

export function createCanvasRaster(
  width: number,
  height: number,
  color: [number, number, number, number] = [0, 0, 0, 0],
): RasterImage {
  if (
    width < 1 ||
    height < 1 ||
    width > MAX_DIMENSION ||
    height > MAX_DIMENSION
  )
    throw new Error("Canvas dimensions are out of range.");
  if (width * height > MAX_PIXELS)
    throw new Error("Canvas exceeds the supported pixel limit.");
  const data = new Uint8ClampedArray(width * height * 4);
  if (color[3] > 0) {
    for (let i = 0; i < data.length; i += 4) {
      data[i] = color[0];
      data[i + 1] = color[1];
      data[i + 2] = color[2];
      data[i + 3] = color[3];
    }
  }
  return { width, height, data };
}

/** Composite source over destination at integer offset with clipping. */
export function compositeRaster(
  base: RasterImage,
  overlay: RasterImage,
  offsetX: number,
  offsetY: number,
  opacity = 1,
): RasterImage {
  validateRaster(base);
  validateRaster(overlay);
  const out = new Uint8ClampedArray(base.data);
  const alphaMul = Math.max(0, Math.min(1, opacity));
  for (let sy = 0; sy < overlay.height; sy++) {
    const dy = offsetY + sy;
    if (dy < 0 || dy >= base.height) continue;
    for (let sx = 0; sx < overlay.width; sx++) {
      const dx = offsetX + sx;
      if (dx < 0 || dx >= base.width) continue;
      const si = (sy * overlay.width + sx) * 4;
      const sourceAlpha = (overlay.data[si + 3]! / 255) * alphaMul;
      if (sourceAlpha <= 0) continue;
      const di = (dy * base.width + dx) * 4;
      const destAlpha = out[di + 3]! / 255;
      const outAlpha = sourceAlpha + destAlpha * (1 - sourceAlpha);
      if (outAlpha <= 0) continue;
      for (let c = 0; c < 3; c++) {
        out[di + c] = clampByte(
          (overlay.data[si + c]! * sourceAlpha +
            out[di + c]! * destAlpha * (1 - sourceAlpha)) /
            outAlpha,
        );
      }
      out[di + 3] = clampByte(outAlpha * 255);
    }
  }
  return { width: base.width, height: base.height, data: out };
}

/** Rounded corner mask with a 4x4 supersampled analytic coverage. */
export function applyRoundedCorners(
  image: RasterImage,
  radius: number,
): RasterImage {
  validateRaster(image);
  const maxRadius = Math.min(image.width, image.height) / 2;
  const r = Math.max(0, Math.min(maxRadius, radius));
  if (r === 0)
    return {
      width: image.width,
      height: image.height,
      data: new Uint8ClampedArray(image.data),
    };
  const data = new Uint8ClampedArray(image.data);
  const { width, height } = image;
  const samples = 4;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let covered = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const px = x + (sx + 0.5) / samples;
          const py = y + (sy + 0.5) / samples;
          let cx = px;
          let cy = py;
          if (px < r) cx = r;
          else if (px > width - r) cx = width - r;
          if (py < r) cy = r;
          else if (py > height - r) cy = height - r;
          if ((px - cx) ** 2 + (py - cy) ** 2 <= r * r) covered++;
        }
      }
      const i = (y * width + x) * 4;
      data[i + 3] = clampByte(
        (image.data[i + 3]! * covered) / (samples * samples),
      );
    }
  }
  return { width, height, data };
}

/** Center crop to an exact aspect ratio. */
export function cropToAspectRatio(
  image: RasterImage,
  ratioWidth: number,
  ratioHeight: number,
): RasterImage {
  if (!(ratioWidth > 0) || !(ratioHeight > 0))
    throw new Error("Aspect ratio values must be positive.");
  const targetRatio = ratioWidth / ratioHeight;
  const sourceRatio = image.width / image.height;
  if (Math.abs(sourceRatio - targetRatio) < 0.0001) return image;
  let width = image.width;
  let height = image.height;
  if (sourceRatio > targetRatio)
    width = Math.max(1, Math.round(image.height * targetRatio));
  else height = Math.max(1, Math.round(image.width / targetRatio));
  return cropBox(image, {
    x: Math.floor((image.width - width) / 2),
    y: Math.floor((image.height - height) / 2),
    width,
    height,
  });
}

/** Center-circular crop: fills outside the circle with transparency. */
export function circleCropImage(
  image: RasterImage,
  options: {
    diameter?: number;
    backgroundColor?: [number, number, number, number];
  } = {},
): RasterImage {
  const side = Math.min(image.width, image.height);
  const square = cropBox(image, {
    x: Math.floor((image.width - side) / 2),
    y: Math.floor((image.height - side) / 2),
    width: side,
    height: side,
  });
  const diameter = Math.max(
    8,
    Math.min(4096, Math.round(options.diameter ?? side)),
  );
  const resized =
    diameter === side
      ? square
      : resizeHighQuality(square, { width: diameter, height: diameter });
  const data = new Uint8ClampedArray(resized.data);
  const radius = diameter / 2;
  const samples = 4;
  for (let y = 0; y < diameter; y++) {
    for (let x = 0; x < diameter; x++) {
      let covered = 0;
      for (let sy = 0; sy < samples; sy++) {
        for (let sx = 0; sx < samples; sx++) {
          const px = x + (sx + 0.5) / samples - radius;
          const py = y + (sy + 0.5) / samples - radius;
          if (px * px + py * py <= radius * radius) covered++;
        }
      }
      const i = (y * diameter + x) * 4;
      if (covered === 0) {
        data[i] = 0;
        data[i + 1] = 0;
        data[i + 2] = 0;
      }
      data[i + 3] = clampByte(
        (resized.data[i + 3]! * covered) / (samples * samples),
      );
    }
  }
  return { width: diameter, height: diameter, data };
}

/** Pad image with color/transparent pixels. */
export function padImage(
  image: RasterImage,
  padding: {
    top?: number;
    right?: number;
    bottom?: number;
    left?: number;
    color?: [number, number, number, number];
  },
): RasterImage {
  const top = Math.max(0, Math.round(padding.top ?? 0));
  const right = Math.max(0, Math.round(padding.right ?? 0));
  const bottom = Math.max(0, Math.round(padding.bottom ?? 0));
  const left = Math.max(0, Math.round(padding.left ?? 0));
  const width = image.width + left + right;
  const height = image.height + top + bottom;
  const base = createCanvasRaster(width, height, padding.color ?? [0, 0, 0, 0]);
  return compositeRaster(base, image, left, top);
}

export type AnchorPosition =
  | "top-left"
  | "top"
  | "top-right"
  | "left"
  | "center"
  | "right"
  | "bottom-left"
  | "bottom"
  | "bottom-right";

export function anchorOffset(
  containerWidth: number,
  containerHeight: number,
  contentWidth: number,
  contentHeight: number,
  anchor: AnchorPosition,
): [number, number] {
  const horizontal = anchor.includes("left")
    ? 0
    : anchor.includes("right")
      ? containerWidth - contentWidth
      : Math.floor((containerWidth - contentWidth) / 2);
  const vertical = anchor.includes("top")
    ? 0
    : anchor.includes("bottom")
      ? containerHeight - contentHeight
      : Math.floor((containerHeight - contentHeight) / 2);
  return [horizontal, vertical];
}

/** Extend or shrink the canvas without scaling the image, anchored as chosen. */
export function extendCanvas(
  image: RasterImage,
  options: {
    width: number;
    height: number;
    anchor?: AnchorPosition;
    color?: [number, number, number, number];
  },
): RasterImage {
  const width = Math.max(1, Math.min(MAX_DIMENSION, Math.round(options.width)));
  const height = Math.max(
    1,
    Math.min(MAX_DIMENSION, Math.round(options.height)),
  );
  if (width * height > MAX_PIXELS)
    throw new Error("Canvas exceeds the supported pixel limit.");
  const base = createCanvasRaster(width, height, options.color ?? [0, 0, 0, 0]);
  const [x, y] = anchorOffset(
    width,
    height,
    image.width,
    image.height,
    options.anchor ?? "center",
  );
  return compositeRaster(base, image, x, y);
}

/** Draw a border inside (inset) or outside the image. */
export function addBorder(
  image: RasterImage,
  options: {
    width: number;
    color?: [number, number, number, number];
    mode?: "inside" | "outside";
  },
): RasterImage {
  const thickness = Math.max(1, Math.min(500, Math.round(options.width)));
  const color = options.color ?? [0, 0, 0, 255];
  if ((options.mode ?? "inside") === "outside") {
    return padImage(image, {
      top: thickness,
      right: thickness,
      bottom: thickness,
      left: thickness,
      color,
    });
  }
  const output = new Uint8ClampedArray(image.data);
  const { width, height } = image;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (
        x >= thickness &&
        x < width - thickness &&
        y >= thickness &&
        y < height - thickness
      )
        continue;
      const i = (y * width + x) * 4;
      const alpha = color[3] / 255;
      for (let c = 0; c < 3; c++) {
        output[i + c] = clampByte(
          color[c]! * alpha + output[i + c]! * (1 - alpha),
        );
      }
      output[i + 3] = clampByte(Math.max(output[i + 3]!, color[3]));
    }
  }
  return { width, height, data: output };
}

export function pixelsToCm(pixels: number, dpi: number) {
  return (pixels / dpi) * 2.54;
}

export function cmToPixels(cm: number, dpi: number) {
  return Math.max(1, Math.round((cm / 2.54) * dpi));
}

export function mmToPixels(mm: number, dpi: number) {
  return Math.max(1, Math.round((mm / 25.4) * dpi));
}

export function inchesToPixels(inches: number, dpi: number) {
  return Math.max(1, Math.round(inches * dpi));
}
