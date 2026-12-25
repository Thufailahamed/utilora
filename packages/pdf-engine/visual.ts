import {
  PdfEngineError,
  loadPdfLib,
  normalizeRotation,
  type PDFFont,
  type PDFPage,
} from "./core.ts";
import { winAnsiSafe } from "./utils.ts";

type PdfLib = Awaited<ReturnType<typeof loadPdfLib>>;
export type Matrix = [number, number, number, number, number, number];
export type Point = { x: number; y: number };

/**
 * The page exactly as a reader shows it: cropped to the visible box and turned
 * by the page's /Rotate value. Points in this space use a bottom-left origin.
 */
export type VisualFrame = {
  width: number;
  height: number;
  rotation: number;
  /** Maps visual points (bottom-left origin) into PDF user space. */
  matrix: Matrix;
  box: { x: number; y: number; width: number; height: number };
};

/** The CropBox clipped to the MediaBox, which is what PDF readers display. */
export function visibleBox(page: PDFPage) {
  const media = page.getMediaBox();
  const crop = page.getCropBox();
  const x = Math.max(media.x, crop.x);
  const y = Math.max(media.y, crop.y);
  const right = Math.min(media.x + media.width, crop.x + crop.width);
  const top = Math.min(media.y + media.height, crop.y + crop.height);
  if (right - x < 1 || top - y < 1) return media;
  return { x, y, width: right - x, height: top - y };
}

export function visualFrame(page: PDFPage): VisualFrame {
  const box = visibleBox(page);
  const rotation = normalizeRotation(page.getRotation().angle);
  const { x, y, width: w, height: h } = box;
  if (rotation === 90)
    return {
      width: h,
      height: w,
      rotation,
      box,
      matrix: [0, 1, -1, 0, x + w, y],
    };
  if (rotation === 180)
    return {
      width: w,
      height: h,
      rotation,
      box,
      matrix: [-1, 0, 0, -1, x + w, y + h],
    };
  if (rotation === 270)
    return {
      width: h,
      height: w,
      rotation,
      box,
      matrix: [0, -1, 1, 0, x, y + h],
    };
  return { width: w, height: h, rotation: 0, box, matrix: [1, 0, 0, 1, x, y] };
}

export function transformPoint(matrix: Matrix, point: Point): Point {
  const [a, b, c, d, e, f] = matrix;
  return { x: a * point.x + c * point.y + e, y: b * point.x + d * point.y + f };
}

export function invertMatrix([a, b, c, d, e, f]: Matrix): Matrix {
  const det = a * d - b * c || 1;
  return [
    d / det,
    -b / det,
    -c / det,
    a / det,
    (c * f - d * e) / det,
    (b * e - a * f) / det,
  ];
}

/** Run drawing calls inside an extra coordinate transform. */
export function withMatrix(
  page: PDFPage,
  lib: PdfLib,
  matrix: Matrix,
  draw: () => void,
) {
  page.pushOperators(
    lib.pushGraphicsState(),
    lib.concatTransformationMatrix(...matrix),
  );
  draw();
  page.pushOperators(lib.popGraphicsState());
}

/** Draw in visual space so rotated and cropped pages need no special cases. */
export function drawOnVisiblePage(
  page: PDFPage,
  lib: PdfLib,
  draw: (frame: VisualFrame) => void,
) {
  const frame = visualFrame(page);
  withMatrix(page, lib, frame.matrix, () => draw(frame));
}

/** Matrix that turns drawing clockwise around a point in visual space. */
export function rotateAround(point: Point, clockwise: number): Matrix {
  const rad = (-clockwise * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  return [
    cos,
    sin,
    -sin,
    cos,
    point.x - cos * point.x + sin * point.y,
    point.y - sin * point.x - cos * point.y,
  ];
}

export const TEXT_LINE_HEIGHT = 1.25;

/** Split text into printable lines, wrapping words when a width is given. */
export function layoutLines(
  text: string,
  font: PDFFont,
  size: number,
  maxWidth?: number,
) {
  const lines: string[] = [];
  for (const raw of text.split(/\r\n|\r|\n/)) {
    const line = winAnsiSafe(raw);
    if (!maxWidth || font.widthOfTextAtSize(line, size) <= maxWidth) {
      lines.push(line);
      continue;
    }
    let current = "";
    for (const word of line.split(" ")) {
      const next = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(next, size) <= maxWidth) {
        current = next;
        continue;
      }
      if (current) lines.push(current);
      current = "";
      for (const char of word) {
        if (
          current &&
          font.widthOfTextAtSize(current + char, size) > maxWidth
        ) {
          lines.push(current);
          current = "";
        }
        current += char;
      }
    }
    lines.push(current);
  }
  return lines;
}

/** Draw lines from a top-left corner given in visual (bottom-left) space. */
export function drawTextBlock(
  page: PDFPage,
  text: string,
  options: {
    left: number;
    top: number;
    size: number;
    font: PDFFont;
    color: ReturnType<PdfLib["rgb"]>;
    opacity?: number;
    maxWidth?: number;
    maxHeight?: number;
  },
) {
  const { size } = options;
  const lineHeight = size * TEXT_LINE_HEIGHT;
  let lines = layoutLines(text, options.font, size, options.maxWidth);
  let clipped = false;
  if (options.maxHeight !== undefined) {
    const fit = Math.max(1, Math.floor((options.maxHeight + 0.5) / lineHeight));
    clipped = lines.length > fit;
    lines = lines.slice(0, fit);
  }
  lines.forEach((line, index) => {
    if (!line.trim()) return;
    page.drawText(line, {
      x: options.left,
      // Matches how browsers centre a line box, so previews line up.
      y: options.top - lineHeight * index - size * 0.97,
      size,
      font: options.font,
      color: options.color,
      opacity: options.opacity,
    });
  });
  return { clipped, lineCount: lines.length };
}

/** Convert a normalized top-left box into visual space. */
export function visualBox(
  frame: VisualFrame,
  box: { x: number; y: number; width: number; height: number },
) {
  const width = box.width * frame.width;
  const height = box.height * frame.height;
  const x = box.x * frame.width;
  const y = frame.height - box.y * frame.height - height;
  return { x, y, width, height, top: y + height };
}

export function visualPoint(
  frame: VisualFrame,
  [x, y]: [number, number],
): Point {
  return { x: x * frame.width, y: frame.height - y * frame.height };
}

/** PDF rectangle [left, bottom, right, top] covering a visual box. */
export function pdfRect(
  frame: VisualFrame,
  box: { x: number; y: number; width: number; height: number },
): [number, number, number, number] {
  const a = transformPoint(frame.matrix, box);
  const b = transformPoint(frame.matrix, {
    x: box.x + box.width,
    y: box.y + box.height,
  });
  return [
    Math.min(a.x, b.x),
    Math.min(a.y, b.y),
    Math.max(a.x, b.x),
    Math.max(a.y, b.y),
  ];
}

/** Draw one smooth stroke through points with round joins and caps. */
export function drawStroke(
  page: PDFPage,
  lib: PdfLib,
  points: Point[],
  options: {
    width: number;
    color: { r: number; g: number; b: number };
    opacity: number;
  },
) {
  if (points.length < 2)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "A drawn line needs at least two points.",
    );
  // SVG paths use a top-left origin, so flip the vertical axis.
  const path = points
    .map(
      (point, index) =>
        `${index ? "L" : "M"}${point.x.toFixed(2)} ${(-point.y).toFixed(2)}`,
    )
    .join(" ");
  page.pushOperators(
    lib.pushGraphicsState(),
    lib.setLineCap(lib.LineCapStyle.Round),
    lib.setLineJoin(lib.LineJoinStyle.Round),
  );
  page.drawSvgPath(path, {
    x: 0,
    y: 0,
    borderColor: lib.rgb(options.color.r, options.color.g, options.color.b),
    borderWidth: options.width,
    borderOpacity: options.opacity,
    borderLineCap: lib.LineCapStyle.Round,
  });
  page.pushOperators(lib.popGraphicsState());
}
