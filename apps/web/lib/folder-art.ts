"use client";

import {
  folderFile,
  FOLDERS,
  type FolderIcon,
} from "@utilora/tool-registry/folders";
import { canvasBlob, saveFile } from "@/lib/gradient-browser";

export { saveFile };
export const FORMATS = ["icns", "ico", "png"] as const;
export type Format = (typeof FORMATS)[number];
export type EmblemStyle = "pressed" | "white" | "ink";
export type Recipe = {
  hue: number;
  emblem: CanvasImageSource | null;
  style: EmblemStyle;
  /** Share of the icon width. */
  scale: number;
};
export const PLAIN: Recipe = {
  hue: 0,
  emblem: null,
  style: "pressed",
  scale: 0.24,
};

const FULL = 1024;
/** Centre of the front panel in every render. */
const FRONT = { x: 0.5, y: 0.6 };

function surface(size: number) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  return canvas;
}

export async function loadImage(src: string) {
  const image = new Image();
  image.src = src;
  await image.decode();
  return image;
}

/** Luminance-preserving hue rotation. Canvas filters are missing in Safari. */
function rotateHue(context: CanvasRenderingContext2D, degrees: number) {
  const image = context.getImageData(0, 0, FULL, FULL);
  const { data } = image;
  const c = Math.cos((degrees * Math.PI) / 180);
  const s = Math.sin((degrees * Math.PI) / 180);
  const m = [
    0.213 + c * 0.787 - s * 0.213,
    0.715 - c * 0.715 - s * 0.715,
    0.072 - c * 0.072 + s * 0.928,
    0.213 - c * 0.213 + s * 0.143,
    0.715 + c * 0.285 + s * 0.14,
    0.072 - c * 0.072 - s * 0.283,
    0.213 - c * 0.213 - s * 0.787,
    0.715 - c * 0.715 + s * 0.715,
    0.072 + c * 0.928 + s * 0.072,
  ] as const;
  for (let i = 0; i < data.length; i += 4) {
    if (!data[i + 3]) continue;
    const r = data[i]!;
    const g = data[i + 1]!;
    const b = data[i + 2]!;
    data[i] = r * m[0] + g * m[1] + b * m[2];
    data[i + 1] = r * m[3] + g * m[4] + b * m[5];
    data[i + 2] = r * m[6] + g * m[7] + b * m[8];
  }
  context.putImageData(image, 0, 0);
}

/** The emblem's shape in one flat colour, fitted into a square. */
function tinted(emblem: CanvasImageSource, size: number, color: string) {
  const canvas = surface(size);
  const context = canvas.getContext("2d")!;
  const { width, height } = emblem as { width: number; height: number };
  const fit = size / Math.max(width, height);
  context.drawImage(
    emblem,
    (size - width * fit) / 2,
    (size - height * fit) / 2,
    width * fit,
    height * fit,
  );
  context.globalCompositeOperation = "source-in";
  context.fillStyle = color;
  context.fillRect(0, 0, size, size);
  return canvas;
}

export function compose(base: CanvasImageSource, recipe: Recipe) {
  const canvas = surface(FULL);
  const context = canvas.getContext("2d", { willReadFrequently: true })!;
  context.drawImage(base, 0, 0, FULL, FULL);
  if (recipe.hue) rotateHue(context, recipe.hue);
  if (recipe.emblem) {
    const size = Math.round(FULL * recipe.scale);
    const x = FULL * FRONT.x - size / 2;
    const y = FULL * FRONT.y - size / 2;
    const stamp = (color: string, dy: number, alpha: number) => {
      context.globalAlpha = alpha;
      context.drawImage(tinted(recipe.emblem!, size, color), x, y + dy);
      context.globalAlpha = 1;
    };
    if (recipe.style === "pressed") {
      // Darken the shape, shade its upper edge, light the lip below it.
      const shape = tinted(recipe.emblem, size, "#000000");
      const rim = (color: string, dy: number) => {
        const edge = tinted(recipe.emblem!, size, color);
        const cut = edge.getContext("2d")!;
        cut.globalCompositeOperation = "destination-out";
        cut.drawImage(shape, 0, dy);
        return edge;
      };
      context.globalAlpha = 0.3;
      context.drawImage(shape, x, y);
      context.globalAlpha = 0.35;
      context.drawImage(rim("#000000", 6), x, y);
      context.globalAlpha = 0.55;
      context.drawImage(rim("#ffffff", -4), x, y + 4);
      context.globalAlpha = 1;
    } else {
      stamp("#000000", 5, 0.22);
      stamp(recipe.style === "white" ? "#ffffff" : "#191918", 0, 1);
    }
  }
  return canvas;
}

async function pngAt(source: HTMLCanvasElement, size: number) {
  let current = source;
  // Halving steps keep small sizes crisp.
  while (current.width / 2 >= size) {
    const next = surface(current.width / 2);
    const context = next.getContext("2d")!;
    context.imageSmoothingQuality = "high";
    context.drawImage(current, 0, 0, next.width, next.width);
    current = next;
  }
  if (current.width !== size) {
    const next = surface(size);
    const context = next.getContext("2d")!;
    context.imageSmoothingQuality = "high";
    context.drawImage(current, 0, 0, size, size);
    current = next;
  }
  const blob = await canvasBlob(current, "image/png");
  return { size, bytes: new Uint8Array(await blob.arrayBuffer()) };
}

const SIZES = {
  icns: [16, 32, 64, 128, 256, 512, 1024],
  ico: [16, 24, 32, 48, 64, 128, 256],
};
const TYPES = { icns: "image/icns", ico: "image/x-icon", png: "image/png" };

export async function encode(
  canvas: HTMLCanvasElement,
  format: Format,
  size = FULL,
): Promise<Blob> {
  if (format === "png")
    return new Blob([(await pngAt(canvas, size)).bytes], { type: TYPES.png });
  const { encodeIcns, encodeIco } =
    await import("@utilora/file-core/icon-containers");
  const images = [];
  for (const each of SIZES[format]) images.push(await pngAt(canvas, each));
  const bytes = format === "icns" ? encodeIcns(images) : encodeIco(images);
  return new Blob([bytes], { type: TYPES[format] });
}

export async function downloadFolder(folder: FolderIcon, format: Format) {
  const base = await loadImage(folderFile(folder.id));
  saveFile(
    await encode(compose(base, PLAIN), format),
    `${folder.id}.${format}`,
  );
}

/** Zips the chosen folders in one format, one icon at a time to bound memory. */
export async function downloadPack(
  ids: string[],
  format: Format,
  onProgress: (done: number) => void,
) {
  const { createZip } = await import("@utilora/archive-engine");
  const files: { name: string; bytes: Uint8Array }[] = [];
  for (const id of ids) {
    if (!FOLDERS.some((folder) => folder.id === id)) continue;
    const base = await loadImage(folderFile(id));
    const blob = await encode(compose(base, PLAIN), format);
    files.push({
      name: `${id}.${format}`,
      bytes: new Uint8Array(await blob.arrayBuffer()),
    });
    onProgress(files.length);
  }
  const { bytes } = createZip(files, {
    level: 0,
    maxTotalBytes: 400 * 1024 * 1024,
  });
  saveFile(
    new Blob([new Uint8Array(bytes)], { type: "application/zip" }),
    `zappykit-folders-${format}.zip`,
  );
}

/** Up to three characters, or one emoji, as an emblem. */
export function textEmblem(text: string) {
  const canvas = surface(512);
  const context = canvas.getContext("2d")!;
  context.textAlign = "center";
  context.textBaseline = "alphabetic";
  let px = 420;
  const font = () =>
    `700 ${px}px ${getComputedStyle(document.body).fontFamily}`;
  context.font = font();
  px = Math.min(px, (px * 480) / context.measureText(text).width);
  context.font = font();
  const box = context.measureText(text);
  context.fillText(
    text,
    256,
    256 + (box.actualBoundingBoxAscent - box.actualBoundingBoxDescent) / 2,
  );
  return canvas;
}

/** Turns an icon already on the page into an image. */
export function svgEmblem(svg: SVGSVGElement) {
  const copy = svg.cloneNode(true) as SVGSVGElement;
  copy.setAttribute("width", "512");
  copy.setAttribute("height", "512");
  copy.setAttribute("stroke", "#000");
  copy.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  return loadImage(
    `data:image/svg+xml;charset=utf-8,${encodeURIComponent(copy.outerHTML)}`,
  );
}
