import { clampByte, validateRaster, type RasterImage } from "./core.ts";
import {
  blurImage,
  createCanvasRaster,
  compositeRaster,
  resizeHighQuality,
} from "./filters.ts";

export type PaletteColor = {
  hex: string;
  rgb: [number, number, number];
  hsl: [number, number, number];
  percentage: number;
  pixels: number;
};

export function rgbToHsl(
  r: number,
  g: number,
  b: number,
): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  let h = 0;
  let s = 0;
  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case rn:
        h = (gn - bn) / d + (gn < bn ? 6 : 0);
        break;
      case gn:
        h = (bn - rn) / d + 2;
        break;
      default:
        h = (rn - gn) / d + 4;
    }
    h *= 60;
  }
  return [Math.round(h), Math.round(s * 100), Math.round(l * 100)];
}

export function rgbToHex(r: number, g: number, b: number) {
  return `#${[r, g, b]
    .map((channel) => clampByte(channel).toString(16).padStart(2, "0"))
    .join("")}`;
}

function colorDistanceSquared(
  r1: number,
  g1: number,
  b1: number,
  r2: number,
  g2: number,
  b2: number,
) {
  const dr = r1 - r2;
  const dg = g1 - g2;
  const db = b1 - b2;
  // Weighted perceptual-ish distance.
  return 2 * dr * dr + 4 * dg * dg + 3 * db * db;
}

/**
 * Deterministic dominant-color extraction. Samples the image, builds a 5-bit
 * histogram and runs weighted k-means in RGB space. Transparent pixels are
 * excluded by default.
 */
export function extractPalette(
  image: RasterImage,
  options: {
    count?: number;
    ignoreTransparent?: boolean;
    alphaThreshold?: number;
  } = {},
): PaletteColor[] {
  validateRaster(image);
  const targetCount = Math.max(1, Math.min(16, Math.round(options.count ?? 6)));
  const alphaThreshold = options.alphaThreshold ?? 16;
  const { width, height, data } = image;
  const totalPixels = width * height;
  const sampleStride = Math.max(1, Math.floor(totalPixels / 80_000));
  type Bucket = { r: number; g: number; b: number; count: number };
  const buckets = new Map<number, Bucket>();
  let sampledOpaque = 0;
  for (let pixel = 0; pixel < totalPixels; pixel += sampleStride) {
    const i = pixel * 4;
    if (options.ignoreTransparent !== false && data[i + 3]! < alphaThreshold)
      continue;
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    const key = ((r >> 3) << 10) | ((g >> 3) << 5) | (b >> 3);
    const existing = buckets.get(key);
    if (existing) {
      existing.r += r;
      existing.g += g;
      existing.b += b;
      existing.count++;
    } else {
      buckets.set(key, { r, g, b, count: 1 });
    }
    sampledOpaque++;
  }
  if (!sampledOpaque || buckets.size === 0) return [];
  const points = [...buckets.values()].map((bucket) => ({
    r: bucket.r / bucket.count,
    g: bucket.g / bucket.count,
    b: bucket.b / bucket.count,
    weight: bucket.count,
  }));
  // Initialize centers with deterministic furthest-point selection from the
  // most frequent bucket.
  points.sort((a, b) => b.weight - a.weight);
  const centers: { r: number; g: number; b: number }[] = [
    { r: points[0]!.r, g: points[0]!.g, b: points[0]!.b },
  ];
  const k = Math.min(targetCount, points.length);
  while (centers.length < k) {
    let best = points[0]!;
    let bestScore = -1;
    for (const point of points) {
      let minDistance = Infinity;
      for (const center of centers) {
        const distance = colorDistanceSquared(
          point.r,
          point.g,
          point.b,
          center.r,
          center.g,
          center.b,
        );
        if (distance < minDistance) minDistance = distance;
      }
      const score = minDistance * Math.sqrt(point.weight);
      if (score > bestScore) {
        bestScore = score;
        best = point;
      }
    }
    centers.push({ r: best.r, g: best.g, b: best.b });
  }
  let assignment = new Int32Array(points.length);
  for (let iteration = 0; iteration < 12; iteration++) {
    assignment = new Int32Array(points.length);
    const sums = centers.map(() => ({ r: 0, g: 0, b: 0, weight: 0 }));
    let changed = false;
    for (let p = 0; p < points.length; p++) {
      const point = points[p]!;
      let bestIndex = 0;
      let bestDistance = Infinity;
      for (let c = 0; c < centers.length; c++) {
        const center = centers[c]!;
        const distance = colorDistanceSquared(
          point.r,
          point.g,
          point.b,
          center.r,
          center.g,
          center.b,
        );
        if (distance < bestDistance) {
          bestDistance = distance;
          bestIndex = c;
        }
      }
      if (assignment[p] !== bestIndex) changed = true;
      assignment[p] = bestIndex;
      const sum = sums[bestIndex]!;
      sum.r += point.r * point.weight;
      sum.g += point.g * point.weight;
      sum.b += point.b * point.weight;
      sum.weight += point.weight;
    }
    for (let c = 0; c < centers.length; c++) {
      const sum = sums[c]!;
      if (sum.weight > 0)
        centers[c] = {
          r: sum.r / sum.weight,
          g: sum.g / sum.weight,
          b: sum.b / sum.weight,
        };
    }
    if (!changed && iteration > 1) break;
  }
  const weights: number[] = centers.map(() => 0);
  for (let p = 0; p < points.length; p++) {
    const cluster = assignment[p]!;
    weights[cluster] = (weights[cluster] ?? 0) + points[p]!.weight;
  }
  const colors = centers
    .map((center, index) => {
      const r = Math.round(center.r);
      const g = Math.round(center.g);
      const b = Math.round(center.b);
      return {
        hex: rgbToHex(r, g, b),
        rgb: [r, g, b] as [number, number, number],
        hsl: rgbToHsl(r, g, b),
        percentage: (weights[index]! / sampledOpaque) * 100,
        pixels: weights[index]!,
      };
    })
    .filter((color) => color.percentage > 0.05)
    .sort((a, b) => b.percentage - a.percentage);
  return colors.slice(0, targetCount);
}

export function paletteToCss(colors: PaletteColor[]) {
  return `:root {\n${colors
    .map((color, index) => `  --palette-${index + 1}: ${color.hex};`)
    .join("\n")}\n}`;
}

/* Image comparison */

export type ImageComparisonResult = {
  widthA: number;
  heightA: number;
  widthB: number;
  heightB: number;
  dimensionsMatch: boolean;
  comparedPixels: number;
  changedPixels: number;
  unchangedPixels: number;
  changedPercent: number;
  meanAbsoluteError: number;
  similarityPercent: number;
  exactPixelMatch: boolean;
  maxChannelDifference: number;
  diffImage: RasterImage | null;
};

/**
 * Pixel-level comparison. "Exact pixel match" means every RGBA value is equal;
 * "similarity" is derived from mean absolute channel difference and is not a
 * semantic equivalence measure.
 */
export function compareImages(
  a: RasterImage,
  b: RasterImage,
  options: { threshold?: number; generateDiff?: boolean } = {},
): ImageComparisonResult {
  validateRaster(a);
  validateRaster(b);
  const threshold = Math.max(0, Math.min(255, options.threshold ?? 16));
  const overlapWidth = Math.min(a.width, b.width);
  const overlapHeight = Math.min(a.height, b.height);
  const dimensionsMatch = a.width === b.width && a.height === b.height;
  const width = Math.max(a.width, b.width);
  const height = Math.max(a.height, b.height);
  const comparedPixels = overlapWidth * overlapHeight;
  let changedPixels = 0;
  let absoluteErrorSum = 0;
  let maxChannelDifference = 0;
  const diff = options.generateDiff
    ? createCanvasRaster(width, height, [18, 18, 18, 255])
    : null;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const inA = x < a.width && y < a.height;
      const inB = x < b.width && y < b.height;
      const ia = inA ? (y * a.width + x) * 4 : -1;
      const ib = inB ? (y * b.width + x) * 4 : -1;
      let pixelMax = !inA || !inB ? 255 : 0;
      if (inA && inB && ia >= 0 && ib >= 0) {
        pixelMax = 0;
        let channelSum = 0;
        for (let c = 0; c < 4; c++) {
          const delta = Math.abs(a.data[ia + c]! - b.data[ib + c]!);
          channelSum += delta;
          if (delta > pixelMax) pixelMax = delta;
        }
        absoluteErrorSum += channelSum / 4;
        if (pixelMax > maxChannelDifference) maxChannelDifference = pixelMax;
        if (pixelMax > threshold) changedPixels++;
      } else if (!inA || !inB) {
        if (pixelMax > threshold) changedPixels++;
        absoluteErrorSum += 255;
        if (diff) {
          const di = (y * width + x) * 4;
          diff.data[di] = 255;
          diff.data[di + 1] = 40;
          diff.data[di + 2] = 120;
        }
      }
      if (diff && inA && inB && ia >= 0 && ib >= 0) {
        const di = (y * width + x) * 4;
        if (pixelMax > threshold) {
          const intensity = Math.min(1, pixelMax / 255);
          diff.data[di] = clampByte(255 * Math.min(1, 0.35 + intensity));
          diff.data[di + 1] = clampByte(255 * Math.max(0, intensity - 0.35));
          diff.data[di + 2] = clampByte(60 + 80 * (1 - intensity));
        } else {
          // Dim grayscale base for unchanged pixels.
          const avg = (a.data[ia]! + a.data[ia + 1]! + a.data[ia + 2]!) / 3;
          const dim = clampByte(avg * 0.35);
          diff.data[di] = dim;
          diff.data[di + 1] = dim;
          diff.data[di + 2] = dim;
        }
        diff.data[di + 3] = 255;
      }
    }
  }
  const totalPixels = width * height;
  const mae = totalPixels ? absoluteErrorSum / totalPixels : 0;
  const exactPixelMatch =
    dimensionsMatch && maxChannelDifference === 0 && changedPixels === 0;
  return {
    widthA: a.width,
    heightA: a.height,
    widthB: b.width,
    heightB: b.height,
    dimensionsMatch,
    comparedPixels,
    changedPixels,
    unchangedPixels: totalPixels - changedPixels,
    changedPercent: totalPixels
      ? Math.round((changedPixels / totalPixels) * 10000) / 100
      : 0,
    meanAbsoluteError: Math.round(mae * 100) / 100,
    similarityPercent: Math.round(Math.max(0, 1 - mae / 255) * 10000) / 100,
    exactPixelMatch,
    maxChannelDifference,
    diffImage: diff,
  };
}

/* Background removal (classical color/flood segmentation, not ML) */

function median(values: number[]) {
  if (!values.length) return 255;
  values.sort((a, b) => a - b);
  return values[Math.floor(values.length / 2)]!;
}

/** Estimate the background color from the image border pixels. */
export function estimateBackgroundColor(
  image: RasterImage,
): [number, number, number] {
  validateRaster(image);
  const rValues: number[] = [];
  const gValues: number[] = [];
  const bValues: number[] = [];
  const stepX = Math.max(1, Math.floor(image.width / 64));
  const stepY = Math.max(1, Math.floor(image.height / 64));
  const add = (x: number, y: number) => {
    const i = (y * image.width + x) * 4;
    if (image.data[i + 3]! < 64) return;
    rValues.push(image.data[i]!);
    gValues.push(image.data[i + 1]!);
    bValues.push(image.data[i + 2]!);
  };
  for (let x = 0; x < image.width; x += stepX) {
    add(x, 0);
    add(x, image.height - 1);
  }
  for (let y = 0; y < image.height; y += stepY) {
    add(0, y);
    add(image.width - 1, y);
  }
  if (!rValues.length) return [255, 255, 255];
  return [median(rValues), median(gValues), median(bValues)];
}

export type BackgroundRemovalOptions = {
  /** 0-255 color tolerance. Higher removes more shades. */
  tolerance?: number;
  /** Edge feathering radius in pixels (0-8). */
  feather?: number;
  /** Explicit background color; otherwise estimated from borders. */
  backgroundColor?: [number, number, number];
  /** Restrict removal to border-connected pixels (default true). */
  edgeConnected?: boolean;
};

export type BackgroundRemovalResult = {
  image: RasterImage;
  mask: RasterImage;
  backgroundColor: [number, number, number];
  removedPixels: number;
  totalPixels: number;
};

/**
 * Classical background removal for solid/simple backgrounds. It flood-fills
 * border-connected pixels within the color tolerance of the estimated
 * background and feathers the alpha edge. It is not an ML subject
 * segmentation model and does not understand complex scenes.
 */
export function removeBackground(
  image: RasterImage,
  options: BackgroundRemovalOptions = {},
): BackgroundRemovalResult {
  validateRaster(image);
  const tolerance = Math.max(1, Math.min(180, options.tolerance ?? 36));
  const feather = Math.max(0, Math.min(12, Math.round(options.feather ?? 2)));
  const backgroundColor =
    options.backgroundColor ?? estimateBackgroundColor(image);
  const { width, height, data } = image;
  const totalPixels = width * height;
  const distance = new Float32Array(totalPixels);
  let backgroundCount = 0;
  for (let pixel = 0; pixel < totalPixels; pixel++) {
    const i = pixel * 4;
    const alpha = data[i + 3]!;
    if (alpha === 0) {
      distance[pixel] = 0;
      backgroundCount++;
      continue;
    }
    const d = colorDistanceSquared(
      data[i]!,
      data[i + 1]!,
      data[i + 2]!,
      backgroundColor[0],
      backgroundColor[1],
      backgroundColor[2],
    );
    const normalized = Math.sqrt(d / 9);
    distance[pixel] = normalized;
  }
  const mask = new Uint8ClampedArray(totalPixels); // 1 = foreground
  if (options.edgeConnected === false) {
    for (let pixel = 0; pixel < totalPixels; pixel++) {
      const i = pixel * 4;
      if (data[i + 3]! === 0) continue;
      if (distance[pixel]! > tolerance) mask[pixel] = 1;
    }
  } else {
    const visited = new Uint8Array(totalPixels);
    const queue = new Int32Array(totalPixels);
    let head = 0;
    let tail = 0;
    const consider = (pixel: number) => {
      if (visited[pixel]) return;
      const i = pixel * 4;
      if (data[i + 3]! === 0 || distance[pixel]! <= tolerance) {
        visited[pixel] = 1;
        queue[tail++] = pixel;
      }
    };
    for (let x = 0; x < width; x++) {
      consider(x);
      consider((height - 1) * width + x);
    }
    for (let y = 0; y < height; y++) {
      consider(y * width);
      consider(y * width + width - 1);
    }
    while (head < tail) {
      const pixel = queue[head++]!;
      const x = pixel % width;
      const y = Math.floor(pixel / width);
      if (x > 0) consider(pixel - 1);
      if (x < width - 1) consider(pixel + 1);
      if (y > 0) consider(pixel - width);
      if (y < height - 1) consider(pixel + width);
    }
    for (let pixel = 0; pixel < totalPixels; pixel++) {
      if (visited[pixel]) continue;
      const i = pixel * 4;
      if (data[i + 3]! > 0) mask[pixel] = 1;
    }
  }
  // Build soft mask and feather it with a blur.
  let soft = new Float32Array(totalPixels);
  for (let pixel = 0; pixel < totalPixels; pixel++) soft[pixel] = mask[pixel]!;
  if (feather > 0) {
    const maskRaster: RasterImage = {
      width,
      height,
      data: new Uint8ClampedArray(totalPixels * 4),
    };
    for (let pixel = 0; pixel < totalPixels; pixel++) {
      const value = mask[pixel] ? 255 : 0;
      const i = pixel * 4;
      maskRaster.data[i] = value;
      maskRaster.data[i + 1] = value;
      maskRaster.data[i + 2] = value;
      maskRaster.data[i + 3] = 255;
    }
    const blurred = blurImage(maskRaster, feather);
    soft = new Float32Array(totalPixels);
    for (let pixel = 0; pixel < totalPixels; pixel++)
      soft[pixel] = blurred.data[pixel * 4]! / 255;
  }
  const outputData = new Uint8ClampedArray(data);
  const maskData = new Uint8ClampedArray(totalPixels * 4);
  for (let pixel = 0; pixel < totalPixels; pixel++) {
    const i = pixel * 4;
    const alpha = data[i + 3]! / 255;
    let foreground = soft[pixel]!;
    if (options.edgeConnected !== false && !mask[pixel]) {
      // Keep slight edge feathering only near the foreground; fully
      // background-classified pixels stay transparent.
      foreground = Math.min(foreground, 0.35);
    }
    const newAlpha = clampByte(alpha * foreground * 255);
    outputData[i + 3] = newAlpha;
    if (newAlpha === 0) {
      // Zero out transparent RGB to avoid halo artifacts.
      outputData[i] = 0;
      outputData[i + 1] = 0;
      outputData[i + 2] = 0;
    }
    maskData[i] = 0;
    maskData[i + 1] = 0;
    maskData[i + 2] = 0;
    maskData[i + 3] = 255 - newAlpha;
    if (newAlpha < 128) backgroundCount++;
  }
  return {
    image: { width, height, data: outputData },
    mask: { width, height, data: maskData },
    backgroundColor,
    removedPixels: backgroundCount,
    totalPixels,
  };
}

/** Make pixels near a chosen color transparent across the whole image (chroma-key style). */
export function makeColorTransparent(
  image: RasterImage,
  options: {
    color?: [number, number, number];
    tolerance?: number;
    softness?: number;
  } = {},
): {
  image: RasterImage;
  color: [number, number, number];
  removedPixels: number;
} {
  validateRaster(image);
  const color = options.color ?? estimateBackgroundColor(image);
  const tolerance = Math.max(0, Math.min(255, options.tolerance ?? 32));
  const softness = Math.max(1, Math.min(128, options.softness ?? 24));
  const { width, height, data } = image;
  const output = new Uint8ClampedArray(data);
  let removedPixels = 0;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3]! / 255;
    if (alpha === 0) continue;
    const distance =
      Math.sqrt(
        colorDistanceSquared(
          data[i]!,
          data[i + 1]!,
          data[i + 2]!,
          color[0],
          color[1],
          color[2],
        ),
      ) / 3;
    if (distance <= tolerance + softness) {
      const factor =
        distance <= tolerance
          ? 1
          : Math.max(0, Math.min(1, 1 - (distance - tolerance) / softness));
      output[i + 3] = clampByte(data[i + 3]! * (1 - factor));
      if (factor >= 0.99) {
        output[i] = 0;
        output[i + 1] = 0;
        output[i + 2] = 0;
      }
      if (factor > 0) removedPixels++;
    }
  }
  return {
    image: { width, height, data: output },
    color,
    removedPixels,
  };
}

export type BackgroundFill =
  | { type: "color"; color: [number, number, number, number] }
  | {
      type: "gradient";
      color1: [number, number, number, number];
      color2: [number, number, number, number];
      direction?: "vertical" | "horizontal" | "diagonal";
    };

function renderBackgroundFill(
  width: number,
  height: number,
  fill: BackgroundFill,
) {
  if (fill.type === "color")
    return createCanvasRaster(width, height, fill.color);
  const base = createCanvasRaster(width, height, fill.color1);
  const direction = fill.direction ?? "vertical";
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t =
        direction === "horizontal"
          ? width <= 1
            ? 0
            : x / (width - 1)
          : direction === "diagonal"
            ? (x / Math.max(1, width - 1) + y / Math.max(1, height - 1)) / 2
            : height <= 1
              ? 0
              : y / (height - 1);
      const i = (y * width + x) * 4;
      for (let c = 0; c < 4; c++) {
        base.data[i + c] = clampByte(
          fill.color1[c]! + (fill.color2[c]! - fill.color1[c]!) * t,
        );
      }
    }
  }
  return base;
}

/** Composite a transparent foreground over a new color/gradient/image background. */
export function replaceBackground(
  foreground: RasterImage,
  fill:
    | BackgroundFill
    | {
        type: "image";
        image: RasterImage;
        fit?: "cover" | "contain" | "stretch";
      },
  options: { width?: number; height?: number } = {},
): RasterImage {
  validateRaster(foreground);
  const width = options.width ?? foreground.width;
  const height = options.height ?? foreground.height;
  let background: RasterImage;
  if (fill.type === "image") {
    const fit = fill.fit ?? "cover";
    const resized = resizeHighQuality(fill.image, { width, height, fit });
    background = createCanvasRaster(width, height, [0, 0, 0, 0]);
    const offsetX = Math.floor((width - resized.width) / 2);
    const offsetY = Math.floor((height - resized.height) / 2);
    // resizeHighQuality returns exact target size for cover/stretch; for
    // contain it pads inside a target-size raster.
    background =
      resized.width === width && resized.height === height
        ? resized
        : compositeRaster(background, resized, offsetX, offsetY);
  } else {
    background = renderBackgroundFill(width, height, fill);
  }
  const fg =
    foreground.width === width && foreground.height === height
      ? foreground
      : resizeHighQuality(foreground, { width, height, fit: "contain" });
  return compositeRaster(background, fg, 0, 0);
}

/**
 * Diffusion-based local inpainting for removing small objects or blemishes.
 * Masked pixels are first seeded from their boundary, then relaxed with
 * Laplace smoothing. It is a classical content-aware fill (not generative AI)
 * and works best on smooth or small regions.
 */
export function inpaintRegions(
  image: RasterImage,
  regions: {
    x: number;
    y: number;
    width: number;
    height: number;
    shape?: "rect" | "ellipse";
  }[],
  options: { iterations?: number } = {},
): RasterImage {
  validateRaster(image);
  if (!regions.length)
    return {
      width: image.width,
      height: image.height,
      data: new Uint8ClampedArray(image.data),
    };
  const { width, height } = image;
  const mask = new Uint8Array(width * height);
  for (const region of regions) {
    const x0 = Math.max(0, Math.floor(region.x));
    const y0 = Math.max(0, Math.floor(region.y));
    const x1 = Math.min(width, Math.ceil(region.x + region.width));
    const y1 = Math.min(height, Math.ceil(region.y + region.height));
    const cx = (x0 + x1) / 2;
    const cy = (y0 + y1) / 2;
    const rx = Math.max(1, (x1 - x0) / 2);
    const ry = Math.max(1, (y1 - y0) / 2);
    for (let y = y0; y < y1; y++) {
      for (let x = x0; x < x1; x++) {
        if (region.shape === "ellipse") {
          const nx = (x + 0.5 - cx) / rx;
          const ny = (y + 0.5 - cy) / ry;
          if (nx * nx + ny * ny > 1) continue;
        }
        mask[y * width + x] = 1;
      }
    }
  }
  const data = new Uint8ClampedArray(image.data);
  const masked = new Uint8Array(width * height); // 0 unknown, 1 known
  for (let pixel = 0; pixel < width * height; pixel++)
    masked[pixel] = mask[pixel] ? 0 : 1;
  // Onion-peel: fill masked pixels from known neighbors.
  let remaining = 0;
  for (let i = 0; i < mask.length; i++) if (mask[i]) remaining++;
  let guard = 0;
  while (remaining > 0 && guard++ < width + height + 4) {
    const updates: { pixel: number; rgba: [number, number, number, number] }[] =
      [];
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const pixel = y * width + x;
        if (masked[pixel]) continue;
        let r = 0;
        let g = 0;
        let b = 0;
        let a = 0;
        let count = 0;
        for (const [dx, dy] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ] as const) {
          const nx = x + dx;
          const ny = y + dy;
          if (nx < 0 || ny < 0 || nx >= width || ny >= height) continue;
          const np = ny * width + nx;
          if (!masked[np]) continue;
          const ni = np * 4;
          r += data[ni]!;
          g += data[ni + 1]!;
          b += data[ni + 2]!;
          a += data[ni + 3]!;
          count++;
        }
        if (count > 0)
          updates.push({
            pixel,
            rgba: [
              Math.round(r / count),
              Math.round(g / count),
              Math.round(b / count),
              Math.round(a / count),
            ],
          });
      }
    }
    if (!updates.length) break;
    for (const update of updates) {
      const i = update.pixel * 4;
      data[i] = update.rgba[0];
      data[i + 1] = update.rgba[1];
      data[i + 2] = update.rgba[2];
      data[i + 3] = update.rgba[3];
      masked[update.pixel] = 1;
      remaining--;
    }
  }
  // Laplace relaxation.
  const iterations = Math.max(0, Math.min(120, options.iterations ?? 60));
  const temp = new Uint8ClampedArray(data);
  for (let iter = 0; iter < iterations; iter++) {
    for (let y = 1; y < height - 1; y++) {
      for (let x = 1; x < width - 1; x++) {
        const pixel = y * width + x;
        if (!mask[pixel]) continue;
        const i = pixel * 4;
        for (let c = 0; c < 4; c++) {
          temp[i + c] = Math.round(
            (data[(pixel - 1) * 4 + c]! +
              data[(pixel + 1) * 4 + c]! +
              data[(pixel - width) * 4 + c]! +
              data[(pixel + width) * 4 + c]!) /
              4,
          );
        }
      }
    }
    data.set(temp);
  }
  return { width, height, data };
}

/** Simulated circular/rounded avatar crop with solid background. */
export function makeAvatar(
  image: RasterImage,
  options: {
    size?: number;
    shape?: "circle" | "rounded" | "square";
    zoom?: number;
    offsetX?: number;
    offsetY?: number;
    background?: [number, number, number, number];
    cornerRadiusPercent?: number;
    borderColor?: [number, number, number, number] | null;
    borderWidth?: number;
  } = {},
): RasterImage {
  validateRaster(image);
  const size = Math.max(32, Math.min(2048, Math.round(options.size ?? 512)));
  const zoom = Math.max(1, Math.min(4, options.zoom ?? 1));
  const offsetX = Math.max(-0.5, Math.min(0.5, options.offsetX ?? 0));
  const offsetY = Math.max(-0.5, Math.min(0.5, options.offsetY ?? 0));
  const cropSide = Math.min(image.width, image.height) / zoom;
  const cx = image.width / 2 + offsetX * image.width;
  const cy = image.height / 2 + offsetY * image.height;
  const sx = Math.max(0, Math.min(image.width - cropSide, cx - cropSide / 2));
  const sy = Math.max(0, Math.min(image.height - cropSide, cy - cropSide / 2));
  const cropW = Math.max(1, Math.round(cropSide));
  const cropH = cropW;
  const cropped = createCanvasRaster(cropW, cropH);
  // integer crop via cropBox-like loop
  const x0 = Math.min(image.width - 1, Math.max(0, Math.floor(sx)));
  const y0 = Math.min(image.height - 1, Math.max(0, Math.floor(sy)));
  const w = Math.min(image.width - x0, cropW);
  const h = Math.min(image.height - y0, cropH);
  for (let y = 0; y < h; y++) {
    const src = ((y0 + y) * image.width + x0) * 4;
    cropped.data.set(image.data.subarray(src, src + w * 4), y * cropW * 4);
  }
  const resized = resizeHighQuality(cropped, { width: size, height: size });
  const background = options.background ?? [0, 0, 0, 0];
  const base = createCanvasRaster(size, size, background);
  const out = compositeRaster(base, resized, 0, 0);
  const shape = options.shape ?? "circle";
  const radius =
    shape === "circle"
      ? size / 2
      : shape === "rounded"
        ? (size * (options.cornerRadiusPercent ?? 22)) / 100
        : 0;
  let result = out;
  if (radius > 0) {
    const { applyRoundedCorners } = { applyRoundedCorners: null };
    void applyRoundedCorners;
    // Use supersampled rounded/circular mask directly.
    const samples = 4;
    const data = new Uint8ClampedArray(out.data);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        let covered = 0;
        for (let sy2 = 0; sy2 < samples; sy2++) {
          for (let sx2 = 0; sx2 < samples; sx2++) {
            const px = x + (sx2 + 0.5) / samples;
            const py = y + (sy2 + 0.5) / samples;
            let inside: boolean;
            if (shape === "circle") {
              inside =
                (px - size / 2) ** 2 + (py - size / 2) ** 2 <= radius * radius;
            } else {
              let cx2 = px;
              let cy2 = py;
              if (px < radius) cx2 = radius;
              else if (px > size - radius) cx2 = size - radius;
              if (py < radius) cy2 = radius;
              else if (py > size - radius) cy2 = size - radius;
              inside = (px - cx2) ** 2 + (py - cy2) ** 2 <= radius * radius;
            }
            if (inside) covered++;
          }
        }
        const i = (y * size + x) * 4;
        data[i + 3] = clampByte(
          (out.data[i + 3]! * covered) / (samples * samples),
        );
        if (data[i + 3] === 0) {
          data[i] = 0;
          data[i + 1] = 0;
          data[i + 2] = 0;
        }
      }
    }
    result = { width: size, height: size, data };
  }
  // Optional inner border ring.
  const borderWidth = Math.max(
    0,
    Math.min(64, Math.round(options.borderWidth ?? 0)),
  );
  if (borderWidth > 0 && options.borderColor) {
    const border = options.borderColor;
    const data = new Uint8ClampedArray(result.data);
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const dist = Math.hypot(x + 0.5 - size / 2, y + 0.5 - size / 2);
        if (dist <= size / 2 && dist >= size / 2 - borderWidth) {
          const i = (y * size + x) * 4;
          const alpha = border[3] / 255;
          for (let c = 0; c < 3; c++)
            data[i + c] = clampByte(
              border[c]! * alpha + data[i + c]! * (1 - alpha),
            );
          data[i + 3] = 255;
        }
      }
    }
    result = { width: size, height: size, data };
  }
  return result;
}
