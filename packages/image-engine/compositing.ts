import {
  MAX_DIMENSION,
  MAX_PIXELS,
  clampByte,
  type RasterImage,
} from "./core.ts";
import {
  anchorOffset,
  resizeHighQuality,
  type AnchorPosition,
  type BoxArea,
} from "./filters.ts";
import {
  createDrawCanvas,
  rasterToDrawCanvas,
  type DrawCanvas,
} from "./runtime.ts";
import type { PassportPreset } from "./presets.ts";

export type ResolvedColor = [number, number, number, number];

export function parseColor(value: string, opacity = 1): ResolvedColor {
  const hex = value.trim().replace(/^#/, "");
  let r = 0;
  let g = 0;
  let b = 0;
  if (/^[0-9a-f]{3}$/i.test(hex)) {
    r = parseInt(hex[0]! + hex[0]!, 16);
    g = parseInt(hex[1]! + hex[1]!, 16);
    b = parseInt(hex[2]! + hex[2]!, 16);
  } else if (/^[0-9a-f]{6}$/i.test(hex)) {
    r = parseInt(hex.slice(0, 2), 16);
    g = parseInt(hex.slice(2, 4), 16);
    b = parseInt(hex.slice(4, 6), 16);
  } else if (/^[0-9a-f]{8}$/i.test(hex)) {
    r = parseInt(hex.slice(0, 2), 16);
    g = parseInt(hex.slice(2, 4), 16);
    b = parseInt(hex.slice(4, 6), 16);
    opacity *= parseInt(hex.slice(6, 8), 16) / 255;
  } else if (/^rgba?\(/i.test(value)) {
    const parts = value
      .replace(/^rgba?\(|\)$/gi, "")
      .split(",")
      .map((part) => Number(part.trim()));
    if (parts.length >= 3 && parts.slice(0, 3).every(Number.isFinite)) {
      r = clampByte(parts[0]!);
      g = clampByte(parts[1]!);
      b = clampByte(parts[2]!);
      if (parts.length >= 4 && Number.isFinite(parts[3])) opacity *= parts[3]!;
    } else return [0, 0, 0, clampByte(opacity * 255)];
  } else {
    return [0, 0, 0, clampByte(opacity * 255)];
  }
  return [r, g, b, clampByte(opacity * 255)];
}

function rgba(color: ResolvedColor, alpha = 1) {
  return `rgba(${color[0]}, ${color[1]}, ${color[2]}, ${(color[3] / 255) * alpha})`;
}

async function surfaceToRaster(surface: DrawCanvas): Promise<RasterImage> {
  const data = surface.context.getImageData(
    0,
    0,
    surface.width,
    surface.height,
  );
  return {
    width: surface.width,
    height: surface.height,
    data: new Uint8ClampedArray(data.data),
  };
}

function roundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
) {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + width - r, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + r);
  ctx.lineTo(x + width, y + height - r);
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height);
  ctx.lineTo(x + r, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - r);
  ctx.lineTo(x, y + r);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.closePath();
}

type Fit = "cover" | "contain" | "stretch";

function drawRasterIntoRect(
  ctx: CanvasRenderingContext2D,
  source: DrawCanvas,
  box: BoxArea,
  options: {
    fit?: Fit;
    radius?: number;
    opacity?: number;
    rotation?: number;
    align?: "center" | "top" | "bottom" | "left" | "right";
  } = {},
) {
  const fit = options.fit ?? "cover";
  const radius = Math.max(0, options.radius ?? 0);
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, options.opacity ?? 1));
  roundedRectPath(ctx, box.x, box.y, box.width, box.height, radius);
  ctx.clip();
  const rotation = ((options.rotation ?? 0) * Math.PI) / 180;
  if (rotation) {
    ctx.translate(box.x + box.width / 2, box.y + box.height / 2);
    ctx.rotate(rotation);
    ctx.translate(-(box.x + box.width / 2), -(box.y + box.height / 2));
  }
  if (fit === "stretch") {
    ctx.drawImage(
      source.raw as CanvasImageSource,
      box.x,
      box.y,
      box.width,
      box.height,
    );
  } else {
    const scale =
      fit === "cover"
        ? Math.max(box.width / source.width, box.height / source.height)
        : Math.min(box.width / source.width, box.height / source.height);
    const drawW = source.width * scale;
    const drawH = source.height * scale;
    let dx = box.x + (box.width - drawW) / 2;
    let dy = box.y + (box.height - drawH) / 2;
    if (options.align === "top") dy = box.y;
    else if (options.align === "bottom") dy = box.y + box.height - drawH;
    else if (options.align === "left") dx = box.x;
    else if (options.align === "right") dx = box.x + box.width - drawW;
    ctx.drawImage(source.raw as CanvasImageSource, dx, dy, drawW, drawH);
  }
  ctx.restore();
}

export type TextLayerSpec = {
  text: string;
  /** Horizontal anchor as % of canvas width (0-100). */
  xPercent?: number;
  /** Vertical anchor as % of canvas height (0-100). */
  yPercent?: number;
  /** Font size as % of canvas height. */
  fontSizePercent?: number;
  fontFamily?: "sans-serif" | "serif" | "monospace";
  fontWeight?: "normal" | "bold" | "600" | "700" | "800" | "900";
  fontStyle?: "normal" | "italic";
  color?: string;
  opacity?: number;
  align?: "left" | "center" | "right";
  baseline?: "top" | "middle" | "bottom";
  rotation?: number;
  maxWidthPercent?: number;
  lineHeight?: number;
  letterSpacing?: number;
  uppercase?: boolean;
  strokeColor?: string;
  strokeWidth?: number;
  shadow?: boolean;
  backgroundColor?: string;
  /** Padding as % of canvas height for background boxes. */
  paddingPercent?: number;
  radiusPercent?: number;
  /** If true, shrink font to keep single line within maxWidthPercent. */
  fitSingleLine?: boolean;
};

type ResolvedTextLayer = {
  text: string;
  x: number;
  y: number;
  fontSize: number;
  fontFamily: string;
  fontWeight: string;
  fontStyle: string;
  color: ResolvedColor;
  opacity: number;
  align: "left" | "center" | "right";
  baseline: "top" | "middle" | "bottom";
  rotation: number;
  maxWidth: number;
  lineHeight: number;
  letterSpacing: number;
  uppercase: boolean;
  strokeColor: ResolvedColor | null;
  strokeWidth: number;
  shadow: boolean;
  backgroundColor: ResolvedColor | null;
  padding: number;
  radius: number;
  fitSingleLine: boolean;
};

function resolveTextLayer(
  spec: TextLayerSpec,
  width: number,
  height: number,
): ResolvedTextLayer {
  const fontSize = Math.max(4, (spec.fontSizePercent ?? 8) * 0.01 * height);
  const text = (spec.uppercase ? spec.text.toUpperCase() : spec.text).trim();
  const align = spec.align ?? "center";
  const x = ((spec.xPercent ?? 50) / 100) * width;
  const y = ((spec.yPercent ?? 50) / 100) * height;
  const maxWidth = ((spec.maxWidthPercent ?? 90) / 100) * width;
  return {
    text,
    x,
    y,
    fontSize,
    fontFamily: spec.fontFamily ?? "sans-serif",
    fontWeight: spec.fontWeight ?? "bold",
    fontStyle: spec.fontStyle ?? "normal",
    color: parseColor(spec.color ?? "#ffffff", spec.opacity ?? 1),
    opacity: spec.opacity ?? 1,
    align,
    baseline: spec.baseline ?? "middle",
    rotation: spec.rotation ?? 0,
    maxWidth: Math.max(8, maxWidth),
    lineHeight: spec.lineHeight ?? 1.15,
    letterSpacing: spec.letterSpacing ?? 0,
    uppercase: Boolean(spec.uppercase),
    strokeColor: spec.strokeColor ? parseColor(spec.strokeColor) : null,
    strokeWidth: Math.max(0, spec.strokeWidth ?? 0),
    shadow: spec.shadow ?? false,
    backgroundColor: spec.backgroundColor
      ? parseColor(spec.backgroundColor)
      : null,
    padding: ((spec.paddingPercent ?? 1.6) / 100) * height,
    radius: ((spec.radiusPercent ?? 1.2) / 100) * height,
    fitSingleLine: Boolean(spec.fitSingleLine),
  };
}

function fontString(layer: ResolvedTextLayer, size: number) {
  return `${layer.fontStyle} ${layer.fontWeight} ${size}px ${layer.fontFamily}`;
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const output: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    if (!paragraph.trim()) {
      output.push("");
      continue;
    }
    const words = paragraph.split(/\s+/);
    let current = "";
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (!current || ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        output.push(current);
        current = word;
      }
    }
    if (current) output.push(current);
  }
  return output.length ? output : [""];
}

function drawTextLayer(
  ctx: CanvasRenderingContext2D,
  layer: ResolvedTextLayer,
  canvasWidth: number,
  canvasHeight: number,
) {
  if (!layer.text) return;
  ctx.save();
  ctx.font = fontString(layer, layer.fontSize);
  ctx.textAlign = layer.align;
  ctx.textBaseline = "top";
  // Canvas letterSpacing is supported in modern browsers/Skia but not typed
  // consistently; apply if available.
  if (layer.letterSpacing) {
    try {
      (ctx as unknown as { letterSpacing: string }).letterSpacing =
        `${layer.letterSpacing}px`;
    } catch {
      // Ignore when unsupported.
    }
  }
  let lines: string[];
  let size = layer.fontSize;
  if (layer.fitSingleLine) {
    const single = layer.text.replace(/\s+/g, " ");
    let fontSize = layer.fontSize;
    for (let attempt = 0; attempt < 30; attempt++) {
      ctx.font = fontString(layer, fontSize);
      if (ctx.measureText(single).width <= layer.maxWidth || fontSize <= 8)
        break;
      fontSize *= 0.92;
    }
    size = fontSize;
    lines = [single];
  } else {
    lines = wrapLines(ctx, layer.text, layer.maxWidth);
  }
  ctx.font = fontString(layer, size);
  const lineHeightPx = size * layer.lineHeight;
  const textWidth = Math.max(
    ...lines.map((line) => ctx.measureText(line).width),
    1,
  );
  const textHeight = lineHeightPx * lines.length;
  ctx.translate(layer.x, layer.y);
  if (layer.rotation) ctx.rotate((layer.rotation * Math.PI) / 180);
  const blockLeft =
    layer.align === "center"
      ? -textWidth / 2
      : layer.align === "right"
        ? -textWidth
        : 0;
  const blockTop =
    layer.baseline === "middle"
      ? -textHeight / 2
      : layer.baseline === "bottom"
        ? -textHeight
        : 0;
  ctx.globalAlpha = Math.max(0, Math.min(1, layer.opacity));
  if (layer.backgroundColor) {
    const padX = layer.padding * 1.4;
    const padY = layer.padding * 0.7;
    roundedRectPath(
      ctx,
      blockLeft - padX,
      blockTop - padY,
      textWidth + padX * 2,
      textHeight + padY * 2,
      layer.radius + layer.padding * 0.4,
    );
    ctx.fillStyle = rgba(layer.backgroundColor);
    ctx.fill();
  }
  ctx.lineJoin = "round";
  ctx.miterLimit = 2;
  lines.forEach((line, index) => {
    const y = blockTop + index * lineHeightPx;
    const drawX = 0;
    if (layer.shadow) {
      ctx.save();
      ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
      ctx.shadowBlur = size * 0.18;
      ctx.shadowOffsetY = size * 0.08;
      ctx.fillStyle = rgba(layer.color);
      ctx.fillText(line, drawX, y);
      ctx.restore();
    }
    if (layer.strokeColor && layer.strokeWidth > 0) {
      ctx.strokeStyle = rgba(layer.strokeColor);
      ctx.lineWidth = layer.strokeWidth;
      ctx.strokeText(line, drawX, y);
    }
    ctx.fillStyle = rgba(layer.color);
    ctx.fillText(line, drawX, y);
  });
  ctx.restore();
  void canvasWidth;
  void canvasHeight;
}

/** Composite text layers onto a raster image using Canvas 2D. */
export async function drawTextOnImage(
  image: RasterImage,
  layers: TextLayerSpec[],
  options: { backgroundColor?: string } = {},
): Promise<RasterImage> {
  const surface = await rasterToDrawCanvas(image);
  if (options.backgroundColor) {
    surface.context.globalCompositeOperation = "destination-over";
    surface.context.fillStyle = rgba(parseColor(options.backgroundColor), 1);
    surface.context.fillRect(0, 0, image.width, image.height);
    surface.context.globalCompositeOperation = "source-over";
  }
  for (const spec of layers) {
    if (!spec.text.trim()) continue;
    drawTextLayer(
      surface.context,
      resolveTextLayer(spec, image.width, image.height),
      image.width,
      image.height,
    );
  }
  return surfaceToRaster(surface);
}

export type WatermarkTextOptions = {
  text: string;
  position?: AnchorPosition;
  opacity?: number;
  fontSizePercent?: number;
  color?: string;
  rotation?: number;
  tile?: boolean;
  marginPercent?: number;
  fontFamily?: "sans-serif" | "serif" | "monospace";
  strokeColor?: string;
  strokeWidth?: number;
  shadow?: boolean;
  backgroundColor?: string;
};

/** Add a single or tiled text watermark. Sizes scale with image dimensions. */
export async function watermarkImage(
  image: RasterImage,
  options: WatermarkTextOptions,
): Promise<RasterImage> {
  const text = options.text.trim();
  if (!text) throw new Error("Watermark text is required.");
  const surface = await rasterToDrawCanvas(image);
  const ctx = surface.context;
  const opacity = Math.max(0.02, Math.min(1, options.opacity ?? 0.35));
  const fontSizePercent = Math.max(
    1,
    Math.min(50, options.fontSizePercent ?? 7),
  );
  const margin =
    ((options.marginPercent ?? 4) / 100) * Math.min(image.width, image.height);
  const color = options.color ?? "#ffffff";
  if (options.tile) {
    const fontSize = (fontSizePercent / 100) * image.height;
    ctx.save();
    ctx.font = `bold ${fontSize}px ${options.fontFamily ?? "sans-serif"}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.globalAlpha = opacity;
    ctx.fillStyle = color;
    const metrics = ctx.measureText(text);
    const tileWidth = Math.max(metrics.width + fontSize * 2, fontSize * 6);
    const tileHeight = fontSize * 3;
    const rotation = ((options.rotation ?? -28) * Math.PI) / 180;
    ctx.translate(image.width / 2, image.height / 2);
    ctx.rotate(rotation);
    ctx.translate(-image.width / 2, -image.height / 2);
    for (let y = -image.height; y < image.height * 2; y += tileHeight) {
      for (let x = -image.width; x < image.width * 2; x += tileWidth) {
        if (options.strokeColor && (options.strokeWidth ?? 0) > 0) {
          ctx.strokeStyle = options.strokeColor;
          ctx.lineWidth = options.strokeWidth ?? 1;
          ctx.strokeText(text, x, y);
        }
        ctx.fillText(text, x, y);
      }
    }
    ctx.restore();
    return surfaceToRaster(surface);
  }
  const anchor = options.position ?? "bottom-right";
  const align = anchor.includes("left")
    ? "left"
    : anchor.includes("right")
      ? "right"
      : "center";
  const baseline = anchor.includes("top")
    ? "top"
    : anchor.includes("bottom")
      ? "bottom"
      : "middle";
  const xPercent = anchor.includes("left")
    ? 0
    : anchor.includes("right")
      ? 100
      : 50;
  const yPercent = anchor.includes("top")
    ? 0
    : anchor.includes("bottom")
      ? 100
      : 50;
  const fontSize = (fontSizePercent / 100) * image.height;
  const layer = resolveTextLayer(
    {
      text,
      xPercent,
      yPercent,
      fontSizePercent,
      color,
      opacity,
      rotation: options.rotation ?? 0,
      align,
      baseline,
      shadow: options.shadow,
      strokeColor: options.strokeColor,
      strokeWidth: options.strokeWidth,
      maxWidthPercent: 92,
    },
    image.width,
    image.height,
  );
  // Convert anchor + margin into absolute x/y.
  const padding = margin;
  let x = (xPercent / 100) * image.width;
  let y = (yPercent / 100) * image.height;
  if (align === "left") x = padding;
  else if (align === "right") x = image.width - padding;
  if (baseline === "top") y = padding;
  else if (baseline === "bottom") y = image.height - padding;
  drawTextLayer(ctx, { ...layer, x, y, fontSize }, image.width, image.height);
  return surfaceToRaster(surface);
}

/** Apply an image/logo watermark with percent scaling. */
export async function watermarkImageWithLogo(
  image: RasterImage,
  logo: RasterImage,
  options: {
    position?: AnchorPosition;
    opacity?: number;
    scalePercent?: number;
    marginPercent?: number;
  } = {},
): Promise<RasterImage> {
  const surface = await rasterToDrawCanvas(image);
  const logoSurface = await rasterToDrawCanvas(logo);
  const scale = Math.max(0.02, Math.min(1, (options.scalePercent ?? 18) / 100));
  const targetW = Math.max(8, Math.round(image.width * scale));
  const targetH = Math.max(1, Math.round((targetW * logo.height) / logo.width));
  const margin =
    ((options.marginPercent ?? 4) / 100) * Math.min(image.width, image.height);
  const [baseX, baseY] = anchorOffset(
    image.width - margin * 2,
    image.height - margin * 2,
    targetW,
    targetH,
    options.position ?? "bottom-right",
  );
  drawRasterIntoRect(
    surface.context,
    logoSurface,
    { x: baseX + margin, y: baseY + margin, width: targetW, height: targetH },
    { fit: "stretch", opacity: options.opacity ?? 0.6 },
  );
  return surfaceToRaster(surface);
}

/* Meme generator */

export type MemeOptions = {
  topText?: string;
  bottomText?: string;
  fontSizePercent?: number;
  textColor?: string;
  strokeColor?: string;
  strokeWidthPercent?: number;
  uppercase?: boolean;
  fontFamily?: "sans-serif" | "serif" | "monospace";
  paddingPercent?: number;
};

export async function makeMeme(
  image: RasterImage,
  options: MemeOptions,
): Promise<RasterImage> {
  const layers: TextLayerSpec[] = [];
  const uppercase = options.uppercase ?? true;
  const fontSize = options.fontSizePercent ?? 10;
  const strokeWidth =
    ((options.strokeWidthPercent ?? 0.8) / 100) * image.height;
  const padding = options.paddingPercent ?? 4;
  if (options.topText?.trim()) {
    layers.push({
      text: options.topText,
      xPercent: 50,
      yPercent: padding,
      fontSizePercent: fontSize,
      color: options.textColor ?? "#ffffff",
      strokeColor: options.strokeColor ?? "#000000",
      strokeWidth,
      align: "center",
      baseline: "top",
      uppercase,
      fontFamily: options.fontFamily ?? "sans-serif",
      fontWeight: "900",
      maxWidthPercent: 92,
      fitSingleLine: true,
    });
  }
  if (options.bottomText?.trim()) {
    layers.push({
      text: options.bottomText,
      xPercent: 50,
      yPercent: 100 - padding,
      fontSizePercent: fontSize,
      color: options.textColor ?? "#ffffff",
      strokeColor: options.strokeColor ?? "#000000",
      strokeWidth,
      align: "center",
      baseline: "bottom",
      uppercase,
      fontFamily: options.fontFamily ?? "sans-serif",
      fontWeight: "900",
      maxWidthPercent: 92,
      fitSingleLine: true,
    });
  }
  return drawTextOnImage(image, layers);
}

/* Collage and combination */

export type CollageLayout =
  | "auto"
  | "2-horizontal"
  | "2-vertical"
  | "3-horizontal"
  | "3-featured"
  | "4-grid"
  | "5-grid"
  | "6-grid"
  | "9-grid";

function collageSlots(layout: CollageLayout, count: number): BoxArea[] {
  // Normalized 0-1 slots.
  let resolved = layout;
  if (resolved === "auto") {
    if (count <= 2) resolved = "2-horizontal";
    else if (count === 3) resolved = "3-horizontal";
    else if (count === 4) resolved = "4-grid";
    else if (count === 5) resolved = "5-grid";
    else if (count === 6) resolved = "6-grid";
    else resolved = "9-grid";
  }
  const gap = 0.006;
  const cells: [number, number, number, number][] = [];
  const grid = (columns: number, rows: number) => {
    const cellW = (1 - gap * (columns - 1)) / columns;
    const cellH = (1 - gap * (rows - 1)) / rows;
    for (let row = 0; row < rows; row++)
      for (let col = 0; col < columns; col++)
        cells.push([col * (cellW + gap), row * (cellH + gap), cellW, cellH]);
  };
  switch (resolved) {
    case "2-horizontal":
      grid(2, 1);
      break;
    case "2-vertical":
      grid(1, 2);
      break;
    case "3-horizontal":
      grid(3, 1);
      break;
    case "3-featured":
      cells.push([0, 0, 0.62 - gap / 2, 1]);
      cells.push([0.62 + gap / 2, 0, 0.38 - gap / 2, 0.5 - gap / 2]);
      cells.push([
        0.62 + gap / 2,
        0.5 + gap / 2,
        0.38 - gap / 2,
        0.5 - gap / 2,
      ]);
      break;
    case "4-grid":
      grid(2, 2);
      break;
    case "5-grid":
      // First two on top row, three on bottom row.
      cells.push(
        [0, 0, 0.5 - gap / 2, 0.5 - gap / 2],
        [0.5 + gap / 2, 0, 0.5 - gap / 2, 0.5 - gap / 2],
      );
      for (let i = 0; i < 3; i++) {
        const w = (1 - gap * 2) / 3;
        cells.push([i * (w + gap), 0.5 + gap / 2, w, 0.5 - gap / 2]);
      }
      break;
    case "6-grid":
      grid(3, 2);
      break;
    case "9-grid":
    default:
      grid(3, 3);
      break;
  }
  return cells
    .map(([x, y, w, h]) => ({
      x: x + gap / 2,
      y: y + gap / 2,
      width: w - gap,
      height: h - gap,
    }))
    .slice(0, Math.max(1, cells.length));
}

export type CollageOptions = {
  layout?: CollageLayout;
  width: number;
  height: number;
  spacingPx?: number;
  outerMarginPx?: number;
  backgroundColor?: string;
  cornerRadiusPx?: number;
  fit?: Fit;
  /** Optional cell images count override (for 5-grid etc). */
};

export async function makeCollage(
  images: RasterImage[],
  options: CollageOptions,
): Promise<RasterImage> {
  if (!images.length) throw new Error("Add at least one image for a collage.");
  const width = Math.max(
    16,
    Math.min(MAX_DIMENSION, Math.round(options.width)),
  );
  const height = Math.max(
    16,
    Math.min(MAX_DIMENSION, Math.round(options.height)),
  );
  if (width * height > MAX_PIXELS)
    throw new Error("Collage dimensions exceed the pixel limit.");
  const surface = await createDrawCanvas(width, height);
  const ctx = surface.context;
  ctx.fillStyle = rgba(parseColor(options.backgroundColor ?? "#ffffff"));
  ctx.fillRect(0, 0, width, height);
  const margin = Math.max(0, options.outerMarginPx ?? 0);
  const spacing = Math.max(0, options.spacingPx ?? 0);
  const slots = collageSlots(options.layout ?? "auto", images.length);
  const usableW = width - margin * 2;
  const usableH = height - margin * 2;
  for (const [index, slot] of slots.entries()) {
    const image = images[index];
    if (!image) break;
    const x = margin + slot.x * usableW;
    const y = margin + slot.y * usableH;
    const slotW = slot.width * usableW;
    const slotH = slot.height * usableH;
    const insetX = slotW > spacing ? spacing / 2 : 0;
    const insetY = slotH > spacing ? spacing / 2 : 0;
    const box = {
      x: x + insetX,
      y: y + insetY,
      width: Math.max(1, slotW - spacing),
      height: Math.max(1, slotH - spacing),
    };
    const imageSurface = await rasterToDrawCanvas(image);
    drawRasterIntoRect(ctx, imageSurface, box, {
      fit: options.fit ?? "cover",
      radius: options.cornerRadiusPx ?? 0,
    });
  }
  return surfaceToRaster(surface);
}

export type CombineOptions = {
  direction?: "horizontal" | "vertical" | "grid";
  columns?: number;
  gapPx?: number;
  backgroundColor?: string;
  /** Match every image to the same cross-axis size (default true). */
  matchSize?: boolean;
  /** Target cross-axis size in px for matchSize (default: largest image). */
  thicknessPx?: number;
  align?: "center" | "start" | "end";
};

export async function combineImages(
  images: RasterImage[],
  options: CombineOptions = {},
): Promise<RasterImage> {
  if (!images.length) throw new Error("Add at least two images to combine.");
  const direction = options.direction ?? "horizontal";
  const gap = Math.max(0, options.gapPx ?? 0);
  if (direction === "grid") {
    const columns = Math.max(1, Math.min(8, Math.round(options.columns ?? 2)));
    const rows = Math.ceil(images.length / columns);
    const cellW = Math.max(...images.map((image) => image.width));
    const cellH = Math.max(...images.map((image) => image.height));
    const canvasW = columns * cellW + gap * (columns - 1);
    const canvasH = rows * cellH + gap * (rows - 1);
    const surface = await createDrawCanvas(canvasW, canvasH);
    surface.context.fillStyle = rgba(
      parseColor(options.backgroundColor ?? "#ffffff"),
    );
    surface.context.fillRect(0, 0, canvasW, canvasH);
    for (const [index, image] of images.entries()) {
      const col = index % columns;
      const row = Math.floor(index / columns);
      const imageSurface = await rasterToDrawCanvas(image);
      drawRasterIntoRect(
        surface.context,
        imageSurface,
        {
          x: col * (cellW + gap),
          y: row * (cellH + gap),
          width: cellW,
          height: cellH,
        },
        { fit: "contain" },
      );
    }
    return surfaceToRaster(surface);
  }
  const match = options.matchSize ?? true;
  const horizontal = direction === "horizontal";
  const thickness = match
    ? Math.max(
        1,
        Math.min(
          4096,
          options.thicknessPx ??
            (horizontal
              ? Math.max(...images.map((image) => image.height))
              : Math.max(...images.map((image) => image.width))),
        ),
      )
    : 0;
  const dimensions = images.map((image) => {
    if (!match) return { width: image.width, height: image.height };
    if (horizontal) {
      const scale = Math.min(1, thickness / image.height);
      return {
        width: Math.max(1, Math.round(image.width * scale)),
        height: Math.round(image.height * scale),
      };
    }
    const scale = Math.min(1, thickness / image.width);
    return {
      width: Math.round(image.width * scale),
      height: Math.max(1, Math.round(image.height * scale)),
    };
  });
  const mainSize = horizontal
    ? dimensions.reduce((sum, item) => sum + item.width, 0) +
      gap * (images.length - 1)
    : dimensions.reduce((sum, item) => sum + item.height, 0) +
      gap * (images.length - 1);
  const crossSize = match
    ? thickness
    : Math.max(
        ...dimensions.map((item) => (horizontal ? item.height : item.width)),
      );
  const width = horizontal ? mainSize : crossSize;
  const height = horizontal ? crossSize : mainSize;
  if (
    width > MAX_DIMENSION ||
    height > MAX_DIMENSION ||
    width * height > MAX_PIXELS
  )
    throw new Error("Combined image exceeds the supported size limits.");
  const surface = await createDrawCanvas(width, height);
  const ctx = surface.context;
  ctx.fillStyle = rgba(parseColor(options.backgroundColor ?? "#ffffff"));
  ctx.fillRect(0, 0, width, height);
  let cursor = 0;
  for (const [index, image] of images.entries()) {
    const size = dimensions[index]!;
    const imageSurface = await rasterToDrawCanvas(image);
    const alignFactor =
      options.align === "start" ? 0 : options.align === "end" ? 1 : 0.5;
    const box: BoxArea = horizontal
      ? {
          x: cursor,
          y: (crossSize - size.height) * alignFactor,
          width: size.width,
          height: size.height,
        }
      : {
          x: (crossSize - size.width) * alignFactor,
          y: cursor,
          width: size.width,
          height: size.height,
        };
    drawRasterIntoRect(ctx, imageSurface, box, { fit: "cover" });
    cursor += (horizontal ? size.width : size.height) + gap;
  }
  return surfaceToRaster(surface);
}

/** Split an image into N×M tiles and return each tile plus metadata. */
export async function splitImageGrid(
  image: RasterImage,
  options: {
    columns: number;
    rows: number;
    /** Add an inner overlap for seamless carousel tiles (px). */
    overlapPx?: number;
    /** Optional outer border trim before splitting. */
    trimPx?: number;
  },
): Promise<{
  width: number;
  height: number;
  columns: number;
  rows: number;
  tiles: {
    row: number;
    column: number;
    x: number;
    y: number;
    image: RasterImage;
  }[];
}> {
  const columns = Math.max(1, Math.min(12, Math.round(options.columns)));
  const rows = Math.max(1, Math.min(12, Math.round(options.rows)));
  const overlap = Math.max(0, Math.min(64, Math.round(options.overlapPx ?? 0)));
  const trim = Math.max(0, Math.round(options.trimPx ?? 0));
  const innerW = image.width - trim * 2;
  const innerH = image.height - trim * 2;
  if (innerW < columns || innerH < rows)
    throw new Error("Grid is larger than the image dimensions.");
  const tileW = Math.floor(innerW / columns);
  const tileH = Math.floor(innerH / rows);
  if (tileW * tileH * 4 > MAX_PIXELS * 4)
    throw new Error("Tile dimensions are too large.");
  const tiles: {
    row: number;
    column: number;
    x: number;
    y: number;
    image: RasterImage;
  }[] = [];
  for (let row = 0; row < rows; row++) {
    for (let column = 0; column < columns; column++) {
      const x0 = Math.max(
        trim,
        trim + column * tileW - (column > 0 ? overlap : 0),
      );
      const y0 = Math.max(trim, trim + row * tileH - (row > 0 ? overlap : 0));
      const x1 = Math.min(
        image.width - trim,
        trim + (column + 1) * tileW + (column < columns - 1 ? overlap : 0),
      );
      const y1 = Math.min(
        image.height - trim,
        trim + (row + 1) * tileH + (row < rows - 1 ? overlap : 0),
      );
      const w = x1 - x0;
      const h = y1 - y0;
      const data = new Uint8ClampedArray(w * h * 4);
      for (let y = 0; y < h; y++) {
        const src = ((y0 + y) * image.width + x0) * 4;
        data.set(image.data.subarray(src, src + w * 4), y * w * 4);
      }
      tiles.push({
        row: row + 1,
        column: column + 1,
        x: x0,
        y: y0,
        image: { width: w, height: h, data },
      });
    }
  }
  return {
    width: image.width,
    height: image.height,
    columns,
    rows,
    tiles,
  };
}

/* YouTube thumbnail */

export type ThumbnailOptions = {
  title: string;
  subtitle?: string;
  badgeText?: string;
  layout?: "left" | "center" | "banner";
  accent?: "lime" | "yellow" | "red" | "blue" | "white";
  overlayOpacity?: number;
  titleSizePercent?: number;
  textColor?: string;
  darken?: boolean;
};

const ACCENTS: Record<string, string> = {
  lime: "#d3fa72",
  yellow: "#ffd43b",
  red: "#ff4d4f",
  blue: "#4dabf7",
  white: "#ffffff",
};

export async function createYoutubeThumbnail(
  background: RasterImage,
  options: ThumbnailOptions,
): Promise<RasterImage> {
  const width = 1280;
  const height = 720;
  const surface = await createDrawCanvas(width, height);
  const ctx = surface.context;
  const bgSurface = await rasterToDrawCanvas(background);
  drawRasterIntoRect(
    ctx,
    bgSurface,
    { x: 0, y: 0, width, height },
    { fit: "cover" },
  );
  const accent = ACCENTS[options.accent ?? "lime"] ?? ACCENTS.lime!;
  const layout = options.layout ?? "left";
  const overlay = Math.max(0, Math.min(0.9, options.overlayOpacity ?? 0.45));
  const darken = options.darken ?? true;
  if (layout === "banner") {
    ctx.fillStyle = `rgba(0, 0, 0, ${overlay * 0.7})`;
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = accent;
    ctx.fillRect(0, height - 240, width, 240);
  } else if (darken) {
    const gradient = ctx.createLinearGradient(
      layout === "center" ? width / 2 : 0,
      0,
      layout === "center" ? width / 2 : width * 0.85,
      0,
    );
    gradient.addColorStop(0, `rgba(10, 10, 10, ${overlay + 0.2})`);
    gradient.addColorStop(0.6, `rgba(10, 10, 10, ${overlay})`);
    gradient.addColorStop(
      1,
      `rgba(10, 10, 10, ${Math.max(0, overlay - 0.25)})`,
    );
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);
  }
  // Accent bar.
  if (layout === "left") {
    ctx.fillStyle = accent;
    ctx.fillRect(64, 96, 12, 280);
  } else if (layout === "center") {
    ctx.fillStyle = accent;
    ctx.fillRect(width / 2 - 70, 86, 140, 10);
  }
  const textColor =
    options.textColor ?? (layout === "banner" ? "#181818" : "#ffffff");
  const titleSize = options.titleSizePercent ?? 11.5;
  const titleY = layout === "banner" ? 78 : layout === "center" ? 62 : 56;
  const titleX = layout === "left" ? 104 : 50;
  const align = layout === "left" ? "left" : "center";
  const titleLayers: TextLayerSpec[] = [];
  if (options.badgeText?.trim()) {
    const badgeSize = 3.2;
    const badgeX = layout === "left" ? 14 : 50;
    titleLayers.push({
      text: options.badgeText.trim().toUpperCase(),
      xPercent: badgeX,
      yPercent: layout === "left" ? 15 : 14,
      fontSizePercent: badgeSize,
      color: "#181818",
      backgroundColor: accent,
      paddingPercent: 1.1,
      radiusPercent: 2,
      align: layout === "left" ? "left" : "center",
      baseline: "middle",
      fontFamily: "sans-serif",
      fontWeight: "800",
      maxWidthPercent: 70,
      fitSingleLine: true,
    });
  }
  titleLayers.push({
    text: options.title,
    xPercent: titleX,
    yPercent: titleY,
    fontSizePercent: titleSize,
    color: textColor,
    align,
    baseline: "top",
    fontFamily: "sans-serif",
    fontWeight: "900",
    maxWidthPercent: layout === "left" ? 82 : 88,
    lineHeight: 1.05,
    shadow: layout !== "banner",
    strokeColor: layout === "banner" ? undefined : "rgba(0, 0, 0, 0.75)",
    strokeWidth: 5,
  });
  if (options.subtitle?.trim()) {
    titleLayers.push({
      text: options.subtitle,
      xPercent: layout === "center" ? 50 : titleX,
      yPercent: layout === "left" ? 86 : 87,
      fontSizePercent: 3.6,
      color: layout === "banner" ? "#2a2a2a" : "#ffffff",
      align,
      baseline: "bottom",
      fontFamily: "sans-serif",
      fontWeight: "600",
      maxWidthPercent: 82,
      backgroundColor: layout === "banner" ? undefined : "rgba(0, 0, 0, 0.55)",
      paddingPercent: 0.8,
      radiusPercent: 1.4,
    });
  }
  for (const layer of titleLayers)
    drawTextLayer(ctx, resolveTextLayer(layer, width, height), width, height);
  return surfaceToRaster(surface);
}

/* Passport photo sheet */

export async function createPassportSheet(
  photo: RasterImage,
  preset: PassportPreset,
  options: {
    copies?: number;
    sheetWidthMm?: number;
    sheetHeightMm?: number;
    dpi?: number;
    gapMm?: number;
    cutLines?: boolean;
    background?: string;
  } = {},
): Promise<{
  sheet: RasterImage;
  columns: number;
  rows: number;
  placed: number;
  dpi: number;
  sheetWidthMm: number;
  sheetHeightMm: number;
}> {
  const dpi = Math.max(150, Math.min(600, Math.round(options.dpi ?? 300)));
  const sheetWidthMm = options.sheetWidthMm ?? 101.6;
  const sheetHeightMm = options.sheetHeightMm ?? 152.4;
  const pxPerMm = dpi / 25.4;
  const width = Math.min(MAX_DIMENSION, Math.round(sheetWidthMm * pxPerMm));
  const height = Math.min(MAX_DIMENSION, Math.round(sheetHeightMm * pxPerMm));
  if (width * height > MAX_PIXELS)
    throw new Error("Passport sheet dimensions exceed the pixel limit.");
  const photoWidth = Math.round((preset.widthMm / 25.4) * dpi);
  const photoHeight = Math.round((preset.heightMm / 25.4) * dpi);
  const gap = Math.round((options.gapMm ?? 2) * pxPerMm);
  const margin = Math.round(2 * pxPerMm);
  const scaledPhoto =
    photo.width === photoWidth && photo.height === photoHeight
      ? photo
      : resizeHighQuality(photo, {
          width: photoWidth,
          height: photoHeight,
          fit: "stretch",
        });
  const columns = Math.max(
    1,
    Math.floor((width - margin * 2 + gap) / (photoWidth + gap)),
  );
  const rows = Math.max(
    1,
    Math.floor((height - margin * 2 + gap) / (photoHeight + gap)),
  );
  const capacity = columns * rows;
  const copies = Math.max(
    1,
    Math.min(capacity, Math.round(options.copies ?? capacity)),
  );
  const surface = await createDrawCanvas(width, height);
  const ctx = surface.context;
  ctx.fillStyle = rgba(parseColor(options.background ?? "#ffffff"));
  ctx.fillRect(0, 0, width, height);
  const photoSurface = await rasterToDrawCanvas(scaledPhoto);
  let placed = 0;
  const gridWidth = columns * photoWidth + (columns - 1) * gap;
  const gridHeight = rows * photoHeight + (rows - 1) * gap;
  const originX = Math.round((width - gridWidth) / 2);
  const originY = Math.round((height - gridHeight) / 2);
  for (let row = 0; row < rows && placed < copies; row++) {
    for (let col = 0; col < columns && placed < copies; col++) {
      const x = originX + col * (photoWidth + gap);
      const y = originY + row * (photoHeight + gap);
      ctx.drawImage(
        photoSurface.raw as CanvasImageSource,
        x,
        y,
        photoWidth,
        photoHeight,
      );
      if (options.cutLines !== false) {
        ctx.strokeStyle = "rgba(160, 160, 160, 0.55)";
        ctx.lineWidth = Math.max(1, Math.round(dpi / 300));
        ctx.setLineDash([Math.round(dpi / 30), Math.round(dpi / 40)]);
        ctx.strokeRect(x, y, photoWidth, photoHeight);
        ctx.setLineDash([]);
      }
      placed++;
    }
  }
  return {
    sheet: await surfaceToRaster(surface),
    columns,
    rows,
    placed,
    dpi,
    sheetWidthMm,
    sheetHeightMm,
  };
}

/** Add a soft radial/linear gradient background to a transparent product cutout. */
export function createGradientBackground(
  width: number,
  height: number,
  color1: string,
  color2: string,
  angle: "vertical" | "horizontal" | "diagonal" = "vertical",
): RasterImage {
  const c1 = parseColor(color1);
  const c2 = parseColor(color2);
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const t =
        angle === "horizontal"
          ? width <= 1
            ? 0
            : x / (width - 1)
          : angle === "diagonal"
            ? (x / Math.max(1, width - 1) + y / Math.max(1, height - 1)) / 2
            : height <= 1
              ? 0
              : y / (height - 1);
      const i = (y * width + x) * 4;
      for (let c = 0; c < 4; c++)
        data[i + c] = clampByte(c1[c]! + (c2[c]! - c1[c]!) * t);
    }
  }
  return { width, height, data };
}
