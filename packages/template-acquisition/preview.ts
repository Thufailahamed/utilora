import { lines as billLines } from "@utilora/text-engine/templates";
import type { Layer, Project, Sheet } from "@utilora/text-engine/templates";

function escapeXml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

export function safeTextLines(layer: Layer): string[] {
  if (layer.kind !== "bill") return layer.value.split("\n");
  try {
    return billLines(layer);
  } catch {
    return ["Check item rows and rates"];
  }
}

/** Render a page using the same primitives and coordinates as components/templates/art.tsx. */
export function renderProjectSvg(
  project: Project,
  pageIndex = 0,
  options: { includeTitle?: boolean; maxSize?: number } = {},
): string {
  const page: Sheet | undefined = project.pages[pageIndex];
  if (!page) throw new Error("Preview page does not exist.");
  const title = options.includeTitle
    ? `<title>${escapeXml(project.id + " page " + (pageIndex + 1))}</title>`
    : "";
  const layers = page.layers
    .map((l) => {
      const transform = `translate(${l.x} ${l.y}) rotate(${l.angle})`;
      if (l.kind === "rect")
        return `<g transform="${transform}" fill="${l.color}"><rect width="${l.w}" height="${l.h}"/></g>`;
      if (l.kind === "ellipse")
        return `<g transform="${transform}" fill="${l.color}"><ellipse cx="${l.w / 2}" cy="${l.h / 2}" rx="${l.w / 2}" ry="${l.h / 2}"/></g>`;
      if (l.kind === "image")
        return `<g transform="${transform}"><image href="${escapeXml(l.value)}" width="${l.w}" height="${l.h}"/></g>`;
      const text = safeTextLines(l)
        .map(
          (line, j) =>
            `<text x="0" y="${l.size * (1 + 1.3 * j)}" font-family="${escapeXml(l.font)}" font-size="${l.size}" font-weight="${l.bold ? 700 : 400}" fill="${l.color}" xml:space="preserve" style="white-space:pre">${escapeXml(line)}</text>`,
        )
        .join("");
      return `<g transform="${transform}">${text}</g>`;
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${project.width}" height="${project.height}" viewBox="0 0 ${project.width} ${project.height}" role="img" aria-label="${escapeXml(project.id + " page " + (pageIndex + 1))}">${title}<rect width="${project.width}" height="${project.height}" fill="${page.background}"/>${layers}</svg>`;
}

function luminance(hex: string): number {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return 1;
  const r = parseInt(hex.slice(1, 3), 16) / 255;
  const g = parseInt(hex.slice(3, 5), 16) / 255;
  const b = parseInt(hex.slice(5, 7), 16) / 255;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

type GrayGrid = { size: number; values: number[] };

/** Rasterize the vector composition into a small grayscale grid for perceptual hashing. */
export function previewGrayGrid(project: Project, pageIndex = 0): GrayGrid {
  const size = 16;
  const page = project.pages[pageIndex];
  const values = new Array<number>(size * size).fill(1);
  if (!page) return { size, values };
  const bg = page.background === "transparent" ? 1 : luminance(page.background);
  values.fill(bg);
  const fillRect = (
    x: number,
    y: number,
    w: number,
    h: number,
    lum: number,
    oval = false,
  ) => {
    const gx0 = Math.max(0, Math.floor((x / project.width) * size));
    const gy0 = Math.max(0, Math.floor((y / project.height) * size));
    const gx1 = Math.min(
      size - 1,
      Math.ceil(((x + w) / project.width) * size) - 1,
    );
    const gy1 = Math.min(
      size - 1,
      Math.ceil(((y + h) / project.height) * size) - 1,
    );
    const cx = (x + w / 2) / project.width;
    const cy = (y + h / 2) / project.height;
    const rx = Math.max(0.0001, w / 2 / project.width);
    const ry = Math.max(0.0001, h / 2 / project.height);
    for (let gy = gy0; gy <= gy1; gy++)
      for (let gx = gx0; gx <= gx1; gx++) {
        const px = (gx + 0.5) / size;
        const py = (gy + 0.5) / size;
        if (oval) {
          const nx = (px - cx) / rx;
          const ny = (py - cy) / ry;
          if (nx * nx + ny * ny > 1) continue;
        }
        values[gy * size + gx] = lum;
      }
  };
  for (const l of page.layers) {
    if (l.kind === "rect" || l.kind === "ellipse")
      fillRect(l.x, l.y, l.w, l.h, luminance(l.color), l.kind === "ellipse");
    else if (l.kind === "image") fillRect(l.x, l.y, l.w, l.h, 0.55);
    else {
      const lineHeight = l.size * 1.3;
      const textLines =
        l.kind === "bill" ? safeTextLines(l) : l.value.split("\n");
      textLines.slice(0, 40).forEach((line, index) => {
        if (!line.trim()) return;
        const width = Math.min(
          l.w || project.width,
          Math.max(l.size * 2, line.length * l.size * 0.48),
        );
        fillRect(
          l.x,
          l.y + l.size * 0.25 + index * lineHeight,
          width,
          l.size * 0.9,
          luminance(l.color),
        );
      });
    }
  }
  return { size, values };
}

/** 64-bit average perceptual hash over the 16x16 preview luminance grid (16 hex chars). */
export function perceptualHashFromProject(
  project: Project,
  pageIndex = 0,
): string {
  const { size, values } = previewGrayGrid(project, pageIndex);
  const cells: number[] = [];
  for (let by = 0; by < 8; by++)
    for (let bx = 0; bx < 8; bx++) {
      let sum = 0;
      for (let y = 0; y < 2; y++)
        for (let x = 0; x < 2; x++)
          sum += values[(by * 2 + y) * size + bx * 2 + x] ?? 1;
      cells.push(sum / 4);
    }
  const average = cells.reduce((a, b) => a + b, 0) / cells.length;
  let hex = "";
  for (let i = 0; i < 64; i += 4) {
    let nibble = 0;
    for (let j = 0; j < 4; j++)
      if ((cells[i + j] ?? 1) >= average) nibble |= 1 << (3 - j);
    hex += nibble.toString(16);
  }
  return hex;
}

export function hammingDistanceHex(a: string, b: string): number {
  if (a.length !== b.length) return Math.max(a.length, b.length) * 4;
  let distance = 0;
  for (let i = 0; i < a.length; i++) {
    let x = parseInt(a[i]!, 16) ^ parseInt(b[i]!, 16);
    if (Number.isNaN(x)) return 64;
    while (x) {
      distance += x & 1;
      x >>= 1;
    }
  }
  return distance;
}
