"use client";

import { cssSvg, type Gradient } from "@utilora/tool-registry/gradients";
import { readJSON, writeJSON, readSettings } from "@/lib/local-store";

let loading: Promise<Gradient[]> | undefined;
export function loadGradients() {
  loading ??= fetch("/gradients/index.json")
    .then((r) => {
      if (!r.ok) throw Error("Gradient index unavailable");
      return r.json() as Promise<Gradient[]>;
    })
    .catch((error) => {
      loading = undefined;
      throw error;
    });
  return loading;
}

export const svgUrl = (g: Gradient, width: number, height: number) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cssSvg(g.css!, width, height))}`;

/** Studio designs are drawn at the exact size, not enlarged from a file. */
async function drawStudio(id: string, width: number, height: number) {
  const { studioDesign, studioRenderer } =
    await import("@utilora/tool-registry/gradients/studio");
  const design = studioDesign(id);
  const source = document.createElement("canvas");
  source.width = width;
  source.height = height;
  const renderer = design && studioRenderer(source);
  if (!renderer) return null;
  try {
    const gl = source.getContext("webgl")!;
    // The GPU may silently allocate less than was asked for.
    if (gl.drawingBufferWidth < width || gl.drawingBufferHeight < height)
      return null;
    renderer.draw(design, 0);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    canvas.getContext("2d")!.drawImage(source, 0, 0);
    return canvas;
  } finally {
    renderer.dispose();
  }
}

/** Draw the original definition or file to a canvas. Raster art is cover-cropped. */
export async function drawGradient(
  g: Gradient,
  width: number,
  height: number,
): Promise<HTMLCanvasElement> {
  if (g.source === "utilora") {
    const drawn = await drawStudio(g.id, width, height);
    if (drawn) return drawn;
  }
  const image = new Image();
  // Imported originals come from a CDN that allows reading.
  if (g.file) image.crossOrigin = "anonymous";
  image.src = g.file ? g.file.path : svgUrl(g, width, height);
  await image.decode();
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d")!;
  const scale = Math.max(width / image.width, height / image.height);
  context.drawImage(
    image,
    (width - image.width * scale) / 2,
    (height - image.height * scale) / 2,
    image.width * scale,
    image.height * scale,
  );
  return canvas;
}

export async function canvasBlob(canvas: HTMLCanvasElement, type: string) {
  return new Promise<Blob>((resolve, reject) => {
    try {
      canvas.toBlob(
        (blob) => (blob ? resolve(blob) : reject(Error("Export failed"))),
        type,
        0.92,
      );
    } catch (error) {
      reject(error);
    }
  });
}

export function saveFile(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export type ListName = "favorites" | "recent" | "collection" | "used";
export function readList(name: ListName): string[] {
  const value = readJSON<unknown>(`gradient-${name}`, []);
  return Array.isArray(value)
    ? value.filter((v): v is string => typeof v === "string")
    : [];
}
export function writeList(name: ListName, ids: string[]) {
  return writeJSON(`gradient-${name}`, ids.slice(0, 500));
}
export function toggleList(name: ListName, id: string) {
  const list = readList(name);
  const next = list.includes(id) ? list.filter((x) => x !== id) : [id, ...list];
  writeList(name, next);
  return next;
}
export function remember(id: string) {
  if (readSettings().saveRecentTools)
    writeList(
      "recent",
      [id, ...readList("recent").filter((x) => x !== id)].slice(0, 40),
    );
}
/** Local download tally; drives "Most used here", never a global ranking. */
export function countUse(id: string) {
  writeList("used", [id, ...readList("used")].slice(0, 300));
}
