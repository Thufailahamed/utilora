import { detectFileFormat } from "@utilora/file-core";
import {
  PdfEngineError,
  loadPdfDocument,
  loadPdfLib,
  metadataString,
  serializePdf,
  type PdfDocumentType,
  type PDFFont,
  type PDFPage,
} from "./core.ts";
import type { PDFImage } from "@cantoo/pdf-lib";
import {
  drawOnVisiblePage,
  drawStroke,
  drawTextBlock,
  pdfRect,
  rotateAround,
  transformPoint,
  visualBox,
  visualFrame,
  visualPoint,
  withMatrix,
  type Matrix,
  type VisualFrame,
} from "./visual.ts";
import { fontKeyFor, type FontOption } from "./creation.ts";
import { decodeBase64, parseHexColor, winAnsiSafe, clamp } from "./utils.ts";

/* -------------------------------------------------------------------------- */
/* Metadata                                                                    */
/* -------------------------------------------------------------------------- */

export type MetadataFields = {
  title?: string;
  author?: string;
  subject?: string;
  keywords?: string;
  creator?: string;
  producer?: string;
  creationDate?: string;
  modificationDate?: string;
};

export async function editPdfMetadata(
  input: Uint8Array | ArrayLike<number>,
  fields: MetadataFields & { removeAll?: boolean },
) {
  const bytes = input instanceof Uint8Array ? input : Uint8Array.from(input);
  const doc = await loadPdfDocument(bytes);
  const { PDFString } = await loadPdfLib();
  const applied: string[] = [];
  const clean = (value: string | undefined, label: string) => {
    if (value === undefined) return undefined;
    if (typeof value !== "string")
      throw new PdfEngineError("INVALID_INPUT", `${label} must be text.`);
    if (value.length > 2000)
      throw new PdfEngineError("INVALID_INPUT", `${label} is too long.`);
    return value
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
      .trim();
  };
  if (fields.removeAll) {
    doc.setTitle("");
    doc.setAuthor("");
    doc.setSubject("");
    doc.setKeywords([]);
    doc.setCreator("");
    doc.setProducer("Utilora PDF Engine");
    applied.push("all metadata fields cleared");
  } else {
    const title = clean(fields.title, "Title");
    if (title !== undefined) {
      doc.setTitle(title);
      applied.push("title");
    }
    const author = clean(fields.author, "Author");
    if (author !== undefined) {
      doc.setAuthor(author);
      applied.push("author");
    }
    const subject = clean(fields.subject, "Subject");
    if (subject !== undefined) {
      doc.setSubject(subject);
      applied.push("subject");
    }
    const keywords = clean(fields.keywords, "Keywords");
    if (keywords !== undefined) {
      doc.setKeywords(
        keywords
          .split(/[,;\n]+/)
          .map((item) => item.trim())
          .filter(Boolean),
      );
      applied.push("keywords");
    }
    const creator = clean(fields.creator, "Creator");
    if (creator !== undefined) {
      doc.setCreator(creator);
      applied.push("creator");
    }
    const producer = clean(fields.producer, "Producer");
    if (producer !== undefined) {
      doc.setProducer(producer);
      applied.push("producer");
    }
    const parseDate = (value: string | undefined, label: string) => {
      const raw = clean(value, label);
      if (raw === undefined) return undefined;
      if (!raw) return null;
      const date = new Date(raw);
      if (Number.isNaN(date.getTime()))
        throw new PdfEngineError(
          "INVALID_INPUT",
          `${label} must be a valid date.`,
        );
      return date;
    };
    const creation = parseDate(fields.creationDate, "Creation date");
    if (creation !== undefined) {
      if (creation) doc.setCreationDate(creation);
      else
        (
          doc as unknown as { setCreationDate: (d: Date) => void }
        ).setCreationDate(new Date(0));
      applied.push("creationDate");
    }
    const modification = parseDate(
      fields.modificationDate,
      "Modification date",
    );
    if (modification !== undefined) {
      if (modification) doc.setModificationDate(modification);
      else doc.setModificationDate(new Date(0));
      applied.push("modificationDate");
    }
  }
  void PDFString;
  const result = await serializePdf(doc);
  return {
    bytes: result,
    appliedFields: applied,
    originalSize: bytes.length,
    resultSize: result.length,
    warning:
      "Metadata editing updates the PDF Info dictionary. XMP metadata streams, embedded attachments and document content are not sanitized by this tool.",
  };
}

/* -------------------------------------------------------------------------- */
/* Editor overlays                                                             */
/* -------------------------------------------------------------------------- */

export type EditorElement = {
  type: "text" | "image" | "rectangle" | "ellipse" | "line" | "freehand";
  page: number;
  /** Normalized visual coordinates (0..1), top-left origin. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** Clockwise visual rotation in degrees. */
  rotation?: number;
  opacity?: number;
  color?: string;
  fill?: string;
  strokeWidth?: number;
  text?: string;
  fontSize?: number;
  font?: FontOption;
  dataUrl?: string;
  /** Normalized page points for freehand drawings (top-left origin). */
  points?: [number, number][];
};

async function decodeOverlayImage(
  dataUrl: string,
): Promise<{ bytes: Uint8Array; kind: "png" | "jpeg" }> {
  let bytes = decodeBase64(dataUrl);
  if (bytes.length > 6_000_000)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Overlay image is too large (max 6 MB).",
    );
  let format = detectFileFormat({ bytes }).format;
  if (format !== "png" && format !== "jpeg") {
    try {
      const imageEngine = await import("@utilora/image-engine");
      const converted = await imageEngine.convertImage(bytes, {
        to: "png",
        environment: typeof window !== "undefined" ? "browser" : "node",
      });
      bytes = converted.bytes;
      format = "png";
    } catch {
      throw new PdfEngineError(
        "INVALID_IMAGE",
        "Embedded images must be PNG or JPEG.",
      );
    }
  }
  return { bytes, kind: format === "jpeg" ? "jpeg" : "png" };
}

export function parseEditorElements(
  input: string | EditorElement[] | undefined,
  pageCount: number,
): EditorElement[] {
  if (!input) return [];
  let value: unknown = input;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return [];
    try {
      value = JSON.parse(trimmed);
    } catch {
      throw new PdfEngineError(
        "INVALID_INPUT",
        "Editor elements are not valid JSON. Reload the editor and try again.",
      );
    }
  }
  if (!Array.isArray(value))
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Editor elements must be a list.",
    );
  if (value.length > 200)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "A PDF edit supports up to 200 overlay elements.",
    );
  return value.map((raw, index) => {
    if (!raw || typeof raw !== "object")
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Element ${index + 1} is invalid.`,
      );
    const item = raw as Record<string, unknown>;
    const type = String(item.type ?? "");
    if (
      !["text", "image", "rectangle", "ellipse", "line", "freehand"].includes(
        type,
      )
    )
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Element ${index + 1} has an unsupported type.`,
      );
    const page = Number(item.page);
    if (!Number.isInteger(page) || page < 1 || page > pageCount)
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Element ${index + 1} targets an invalid page.`,
      );
    const x = Number(item.x ?? 0);
    const y = Number(item.y ?? 0);
    const width = Number(item.width ?? 0.2);
    const height = Number(item.height ?? 0.06);
    if (
      ![x, y, width, height].every(Number.isFinite) ||
      width <= 0 ||
      height <= 0 ||
      x < -0.05 ||
      y < -0.05 ||
      x + width > 1.05 ||
      y + height > 1.05
    )
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Element ${index + 1} is outside the page.`,
      );
    const rotation = Number(item.rotation ?? 0);
    if (!Number.isFinite(rotation) || Math.abs(rotation) > 360)
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Element ${index + 1} has an invalid rotation.`,
      );
    const opacity = clamp(Number(item.opacity ?? 1), 0.01, 1);
    const strokeWidth = clamp(Number(item.strokeWidth ?? 2), 0.25, 50);
    const fontSize = clamp(Number(item.fontSize ?? 16), 4, 300);
    return {
      type: type as EditorElement["type"],
      page,
      x: clamp(x, 0, 1),
      y: clamp(y, 0, 1),
      width: Math.min(width, 1),
      height: Math.min(height, 1),
      rotation,
      opacity,
      color: typeof item.color === "string" ? item.color : "#111827",
      fill: typeof item.fill === "string" ? item.fill : undefined,
      strokeWidth,
      text:
        typeof item.text === "string" ? item.text.slice(0, 5000) : undefined,
      fontSize,
      font: (typeof item.font === "string"
        ? item.font
        : "helvetica") as FontOption,
      dataUrl: typeof item.dataUrl === "string" ? item.dataUrl : undefined,
      points: Array.isArray(item.points)
        ? (item.points as unknown[])
            .filter(
              (point): point is [number, number] =>
                Array.isArray(point) &&
                point.length === 2 &&
                Number.isFinite(Number(point[0])) &&
                Number.isFinite(Number(point[1])),
            )
            .slice(0, 400)
            .map(([px, py]) => [
              clamp(Number(px), 0, 1),
              clamp(Number(py), 0, 1),
            ])
        : undefined,
    };
  });
}

/** Apply text, image, shape, line and freehand overlay elements to PDF pages. */
export async function editPdf(
  input: Uint8Array | ArrayLike<number>,
  elementsInput: string | EditorElement[],
  options: { progress?: (value: number) => void } = {},
) {
  const bytes = input instanceof Uint8Array ? input : Uint8Array.from(input);
  const doc = await loadPdfDocument(bytes);
  const pageCount = doc.getPageCount();
  const elements = parseEditorElements(elementsInput, pageCount);
  if (!elements.length)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Add at least one text, image, shape or drawing element before exporting.",
    );
  const lib = await loadPdfLib();
  const { rgb, StandardFonts } = lib;
  const pages = doc.getPages();
  const fontCache = new Map<string, PDFFont>();
  const imageCache = new Map<string, PDFImage>();
  const pagesEdited = new Set<number>();
  for (const [index, element] of elements.entries()) {
    const page = pages[element.page - 1]!;
    const color = parseHexColor(element.color ?? "#111827");
    const stroke = rgb(color.r, color.g, color.b);
    const strokeWidth = element.strokeWidth ?? 2;
    const opacity = element.opacity ?? 1;
    // Fonts and images load before drawing because drawing is synchronous.
    let font: PDFFont | undefined;
    let image: PDFImage | undefined;
    if (element.type === "text") {
      if (!element.text?.trim())
        throw new PdfEngineError(
          "INVALID_INPUT",
          "A text element has no text.",
        );
      const key = fontKeyFor(element.font ?? "helvetica");
      font = fontCache.get(key) ?? (await doc.embedFont(StandardFonts[key]));
      fontCache.set(key, font);
    }
    if (element.type === "image") {
      if (!element.dataUrl)
        throw new PdfEngineError(
          "INVALID_INPUT",
          "An image element has no image data.",
        );
      image =
        imageCache.get(element.dataUrl) ??
        (await embedOverlayImage(doc, element.dataUrl));
      imageCache.set(element.dataUrl, image);
    }
    if (element.type === "freehand" && (element.points?.length ?? 0) < 2)
      throw new PdfEngineError(
        "INVALID_INPUT",
        "A drawing needs at least two points.",
      );
    drawOnVisiblePage(page, lib, (frame) => {
      const box = visualBox(frame, element);
      const center = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
      const draw = () => {
        if (element.type === "text") {
          drawTextBlock(page, element.text!, {
            left: box.x,
            top: box.top,
            size: element.fontSize ?? 16,
            font: font!,
            color: stroke,
            opacity,
          });
        } else if (element.type === "image") {
          page.drawImage(image!, {
            ...containImage(image!, box),
            opacity,
          });
        } else if (element.type === "rectangle" || element.type === "ellipse") {
          const fill = element.fill ? parseHexColor(element.fill) : undefined;
          const style = {
            ...(fill
              ? { color: rgb(fill.r, fill.g, fill.b), opacity }
              : undefined),
            borderColor: stroke,
            borderWidth: strokeWidth,
            borderOpacity: opacity,
          };
          if (element.type === "rectangle")
            page.drawRectangle({
              x: box.x,
              y: box.y,
              width: box.width,
              height: box.height,
              ...style,
            });
          else
            page.drawEllipse({
              x: center.x,
              y: center.y,
              xScale: box.width / 2,
              yScale: box.height / 2,
              ...style,
            });
        } else {
          drawStroke(page, lib, strokePoints(frame, element), {
            width: strokeWidth,
            color,
            opacity,
          });
        }
      };
      if (element.rotation)
        withMatrix(page, lib, rotateAround(center, element.rotation), draw);
      else draw();
    });
    pagesEdited.add(element.page);
    options.progress?.((index + 1) / elements.length);
  }
  const result = await serializePdf(doc);
  return {
    bytes: result,
    pageCount,
    elementCount: elements.length,
    pagesEdited: [...pagesEdited].sort((a, b) => a - b),
    originalSize: bytes.length,
    resultSize: result.length,
    warning:
      "Edits add new visual content on top of existing pages. Existing embedded text is not edited or reflowed.",
  };
}

async function embedOverlayImage(doc: PdfDocumentType, dataUrl: string) {
  const decoded = await decodeOverlayImage(dataUrl);
  return decoded.kind === "png"
    ? doc.embedPng(decoded.bytes)
    : doc.embedJpg(decoded.bytes);
}

/** Fit an image inside a box, centred, without changing its proportions. */
function containImage(
  image: PDFImage,
  box: { x: number; y: number; width: number; height: number },
) {
  const scale = Math.min(box.width / image.width, box.height / image.height);
  const width = image.width * scale;
  const height = image.height * scale;
  return {
    x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) / 2,
    width,
    height,
  };
}

/**
 * Points of a line or drawing in visual space. Lines without explicit points
 * run from the top-left to the bottom-right corner of their box.
 */
function strokePoints(
  frame: VisualFrame,
  item: {
    type: string;
    x: number;
    y: number;
    width: number;
    height: number;
    points?: [number, number][];
  },
) {
  const points =
    (item.points?.length ?? 0) >= 2
      ? item.type === "line"
        ? [item.points![0]!, item.points!.at(-1)!]
        : item.points!
      : ([
          [item.x, item.y],
          [item.x + item.width, item.y + item.height],
        ] as [number, number][]);
  return points.map((point) => visualPoint(frame, point));
}

/* -------------------------------------------------------------------------- */
/* Annotations                                                                 */
/* -------------------------------------------------------------------------- */

export type PdfAnnotation = {
  type:
    | "highlight"
    | "underline"
    | "strikeout"
    | "rectangle"
    | "circle"
    | "line"
    | "freehand"
    | "note"
    | "textbox";
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  color?: string;
  opacity?: number;
  strokeWidth?: number;
  text?: string;
  fontSize?: number;
  author?: string;
  points?: [number, number][];
};

export function parseAnnotations(
  input: string | PdfAnnotation[] | undefined,
  pageCount: number,
): PdfAnnotation[] {
  if (!input) return [];
  let value: unknown = input;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return [];
    try {
      value = JSON.parse(trimmed);
    } catch {
      throw new PdfEngineError(
        "INVALID_INPUT",
        "Annotations are not valid JSON.",
      );
    }
  }
  if (!Array.isArray(value))
    throw new PdfEngineError("INVALID_INPUT", "Annotations must be a list.");
  if (value.length > 150)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "A PDF supports up to 150 annotations per run.",
    );
  const allowed = new Set([
    "highlight",
    "underline",
    "strikeout",
    "rectangle",
    "circle",
    "line",
    "freehand",
    "note",
    "textbox",
  ]);
  return value.map((raw, index) => {
    if (!raw || typeof raw !== "object")
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Annotation ${index + 1} is invalid.`,
      );
    const item = raw as Record<string, unknown>;
    const type = String(item.type ?? "");
    if (!allowed.has(type))
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Annotation ${index + 1} has an unsupported type.`,
      );
    const page = Number(item.page);
    if (!Number.isInteger(page) || page < 1 || page > pageCount)
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Annotation ${index + 1} targets an invalid page.`,
      );
    const x = Number(item.x ?? 0);
    const y = Number(item.y ?? 0);
    const width = Number(item.width ?? 0.2);
    const height = Number(item.height ?? 0.05);
    if (
      ![x, y, width, height].every(Number.isFinite) ||
      width <= 0 ||
      height <= 0 ||
      x < 0 ||
      y < 0 ||
      x + width > 1 ||
      y + height > 1
    )
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Annotation ${index + 1} is outside the page.`,
      );
    return {
      type: type as PdfAnnotation["type"],
      page,
      x,
      y,
      width,
      height,
      color: typeof item.color === "string" ? item.color : undefined,
      opacity: clamp(Number(item.opacity ?? 0.95), 0.05, 1),
      strokeWidth: clamp(Number(item.strokeWidth ?? 2), 0.5, 30),
      text:
        typeof item.text === "string" ? item.text.slice(0, 2000) : undefined,
      fontSize: clamp(Number(item.fontSize ?? 12), 6, 72),
      author:
        typeof item.author === "string" ? item.author.slice(0, 100) : "Utilora",
      points: Array.isArray(item.points)
        ? (item.points as unknown[])
            .filter(
              (point): point is [number, number] =>
                Array.isArray(point) &&
                point.length === 2 &&
                Number.isFinite(Number(point[0])) &&
                Number.isFinite(Number(point[1])),
            )
            .slice(0, 400)
            .map(([px, py]) => [
              clamp(Number(px), 0, 1),
              clamp(Number(py), 0, 1),
            ])
        : undefined,
    };
  });
}

function defaultAnnotationColor(type: PdfAnnotation["type"]) {
  if (type === "highlight") return "#facc15";
  if (type === "underline") return "#2563eb";
  if (type === "strikeout") return "#dc2626";
  if (type === "note" || type === "textbox") return "#fde68a";
  return "#dc2626";
}

const NOTE_TEXT = { r: 0.1, g: 0.1, b: 0.1 };
const HIGHLIGHT_ALPHA = 0.45;

/** Circle outline as PDF path operators inside a w × h box. */
function ellipsePath(w: number, h: number, inset: number) {
  const k = 0.5522847498;
  const cx = w / 2;
  const cy = h / 2;
  const rx = Math.max(0.5, cx - inset);
  const ry = Math.max(0.5, cy - inset);
  const n = (value: number) => value.toFixed(3);
  return [
    `${n(cx)} ${n(cy - ry)} m`,
    `${n(cx + k * rx)} ${n(cy - ry)} ${n(cx + rx)} ${n(cy - k * ry)} ${n(cx + rx)} ${n(cy)} c`,
    `${n(cx + rx)} ${n(cy + k * ry)} ${n(cx + k * rx)} ${n(cy + ry)} ${n(cx)} ${n(cy + ry)} c`,
    `${n(cx - k * rx)} ${n(cy + ry)} ${n(cx - rx)} ${n(cy + k * ry)} ${n(cx - rx)} ${n(cy)} c`,
    `${n(cx - rx)} ${n(cy - k * ry)} ${n(cx - k * rx)} ${n(cy - ry)} ${n(cx)} ${n(cy - ry)} c`,
  ].join(" ");
}

function drawVisualAnnotation(
  page: PDFPage,
  lib: Awaited<ReturnType<typeof loadPdfLib>>,
  annotation: PdfAnnotation,
  font: PDFFont,
) {
  const { rgb } = lib;
  const color = parseHexColor(
    annotation.color ?? defaultAnnotationColor(annotation.type),
  );
  const paint = rgb(color.r, color.g, color.b);
  const opacity = annotation.opacity ?? 0.95;
  const strokeWidth = annotation.strokeWidth ?? 2;
  let clipped = false;
  drawOnVisiblePage(page, lib, (frame) => {
    const box = visualBox(frame, annotation);
    const area = {
      x: box.x,
      y: box.y,
      width: box.width,
      height: box.height,
    };
    if (annotation.type === "highlight") {
      page.drawRectangle({
        ...area,
        color: paint,
        opacity: clamp(opacity * HIGHLIGHT_ALPHA, 0.05, 0.7),
        blendMode: lib.BlendMode.Multiply,
      });
    } else if (
      annotation.type === "underline" ||
      annotation.type === "strikeout"
    ) {
      const y =
        annotation.type === "underline"
          ? box.y + strokeWidth / 2
          : box.y + box.height / 2;
      page.drawLine({
        start: { x: box.x, y },
        end: { x: box.x + box.width, y },
        thickness: strokeWidth,
        color: paint,
        opacity,
      });
    } else if (annotation.type === "rectangle") {
      page.drawRectangle({
        ...area,
        borderColor: paint,
        borderWidth: strokeWidth,
        borderOpacity: opacity,
      });
    } else if (annotation.type === "circle") {
      page.drawEllipse({
        x: box.x + box.width / 2,
        y: box.y + box.height / 2,
        xScale: box.width / 2,
        yScale: box.height / 2,
        borderColor: paint,
        borderWidth: strokeWidth,
        borderOpacity: opacity,
      });
    } else if (annotation.type === "line" || annotation.type === "freehand") {
      if (
        annotation.type === "freehand" &&
        (annotation.points?.length ?? 0) < 2
      )
        return;
      drawStroke(page, lib, strokePoints(frame, annotation), {
        width: strokeWidth,
        color,
        opacity,
      });
    } else {
      page.drawRectangle({
        ...area,
        color: paint,
        opacity,
        borderColor: rgb(color.r * 0.6, color.g * 0.6, color.b * 0.6),
        borderWidth: 0.7,
        borderOpacity: opacity,
      });
      const text = annotation.text?.trim();
      if (text) {
        const pad = 4;
        clipped = drawTextBlock(page, text, {
          left: box.x + pad,
          top: box.top - pad,
          size: annotation.fontSize ?? 12,
          font,
          color: rgb(NOTE_TEXT.r, NOTE_TEXT.g, NOTE_TEXT.b),
          maxWidth: Math.max(4, box.width - pad * 2),
          maxHeight: box.height - pad,
        }).clipped;
      }
    }
  });
  return { clipped };
}

export async function addAnnotations(
  input: Uint8Array | ArrayLike<number>,
  annotationsInput: string | PdfAnnotation[],
  options: {
    mode?: "objects" | "flatten";
    progress?: (value: number) => void;
  } = {},
) {
  const bytes = input instanceof Uint8Array ? input : Uint8Array.from(input);
  const mode = options.mode ?? "objects";
  const doc = await loadPdfDocument(bytes);
  const pageCount = doc.getPageCount();
  const annotations = parseAnnotations(annotationsInput, pageCount);
  if (!annotations.length)
    throw new PdfEngineError("INVALID_INPUT", "Add at least one annotation.");
  const lib = await loadPdfLib();
  const { StandardFonts, PDFHexString } = lib;
  const pages = doc.getPages();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  let createdObjects = 0;
  let flattened = 0;
  const warnings: string[] = [];
  for (const [index, annotation] of annotations.entries()) {
    const page = pages[annotation.page - 1]!;
    options.progress?.((index + 1) / annotations.length);
    if (mode === "flatten" || annotation.type === "textbox") {
      const { clipped } = drawVisualAnnotation(page, lib, annotation, font);
      flattened++;
      if (clipped)
        warnings.push(
          "Some note text did not fit its box and was cut off. Make the box larger or the text smaller.",
        );
      if (mode === "objects")
        warnings.push(
          "Text box annotations are flattened into page content so they render consistently in every PDF reader.",
        );
      continue;
    }
    const frame = visualFrame(page);
    const color = parseHexColor(
      annotation.color ?? defaultAnnotationColor(annotation.type),
    );
    const alpha = clamp(annotation.opacity ?? 0.95, 0.05, 1);
    const strokeWidth = annotation.strokeWidth ?? 2;
    let box = visualBox(frame, annotation);
    const common = {
      Type: "Annot",
      C: [color.r, color.g, color.b],
      T: PDFHexString.fromText(annotation.author ?? "Utilora"),
      F: 4,
      P: page.ref,
    };
    if (annotation.type === "note") {
      page.node.addAnnot(
        doc.context.register(
          doc.context.obj({
            ...common,
            Subtype: "Text",
            Name: "Comment",
            Rect: pdfRect(frame, box),
            Contents: PDFHexString.fromText(annotation.text ?? "Note"),
            CA: alpha,
          }),
        ),
      );
      createdObjects++;
      continue;
    }
    const strokes =
      annotation.type === "line" || annotation.type === "freehand";
    if (
      annotation.type === "freehand" &&
      (annotation.points?.length ?? 0) < 2
    ) {
      warnings.push(
        "Skipped a freehand annotation with fewer than two points.",
      );
      continue;
    }
    const path = strokes ? strokePoints(frame, annotation) : [];
    if (strokes) {
      // Leave room for the stroke so thick or straight lines are not clipped.
      const pad = strokeWidth / 2 + 1;
      const xs = path.map((point) => point.x);
      const ys = path.map((point) => point.y);
      const x = Math.min(...xs) - pad;
      const y = Math.min(...ys) - pad;
      const width = Math.max(...xs) + pad - x;
      const height = Math.max(...ys) + pad - y;
      box = { x, y, width, height, top: y + height };
    }
    const w = Math.max(1, box.width);
    const h = Math.max(1, box.height);
    const n = (value: number) => value.toFixed(2);
    const rgbValues = [color.r, color.g, color.b]
      .map((value) => value.toFixed(4))
      .join(" ");
    const pen = `/GS gs ${rgbValues} RG ${n(strokeWidth)} w`;
    const rect = pdfRect(frame, box);
    const corner = (x: number, y: number) => {
      const point = transformPoint(frame.matrix, { x, y });
      return [point.x, point.y];
    };
    const quad = [
      ...corner(box.x, box.top),
      ...corner(box.x + w, box.top),
      ...corner(box.x, box.y),
      ...corner(box.x + w, box.y),
    ];
    let subtype = "Square";
    let content = "";
    let state: Record<string, unknown> = { ca: alpha, CA: alpha };
    let extra: Record<string, unknown> = { BS: { W: strokeWidth } };
    if (annotation.type === "highlight") {
      subtype = "Highlight";
      const fill = clamp(alpha * HIGHLIGHT_ALPHA, 0.05, 0.7);
      state = { ca: fill, CA: fill, BM: "Multiply" };
      content = `/GS gs ${rgbValues} rg 0 0 ${n(w)} ${n(h)} re f`;
      extra = { QuadPoints: quad };
    } else if (
      annotation.type === "underline" ||
      annotation.type === "strikeout"
    ) {
      subtype = annotation.type === "underline" ? "Underline" : "StrikeOut";
      const y = annotation.type === "underline" ? strokeWidth / 2 : h / 2;
      content = `${pen} 0 ${n(y)} m ${n(w)} ${n(y)} l S`;
      extra = { QuadPoints: quad };
    } else if (annotation.type === "rectangle") {
      const inset = strokeWidth / 2;
      content = `${pen} ${n(inset)} ${n(inset)} ${n(Math.max(1, w - strokeWidth))} ${n(Math.max(1, h - strokeWidth))} re S`;
    } else if (annotation.type === "circle") {
      subtype = "Circle";
      content = `${pen} ${ellipsePath(w, h, strokeWidth / 2)} S`;
    } else {
      subtype = annotation.type === "line" ? "Line" : "Ink";
      content = `${pen} 1 J 1 j ${path
        .map(
          (point, at) =>
            `${n(point.x - box.x)} ${n(point.y - box.y)} ${at ? "l" : "m"}`,
        )
        .join(" ")} S`;
      const flat = path.flatMap((point) => corner(point.x, point.y));
      extra =
        subtype === "Line"
          ? { ...extra, L: flat, LE: ["None", "None"] }
          : { ...extra, InkList: [flat] };
    }
    const [a, b, c, d] = frame.matrix;
    const appearance = doc.context.register(
      doc.context.flateStream(`q ${content} Q`, {
        Type: "XObject",
        Subtype: "Form",
        FormType: 1,
        BBox: [0, 0, w, h],
        // Turns the appearance with the page so it reads upright.
        Matrix: [a, b, c, d, 0, 0],
        Group: { S: "Transparency" },
        Resources: { ExtGState: { GS: { Type: "ExtGState", ...state } } },
      } as never),
    );
    page.node.addAnnot(
      doc.context.register(
        doc.context.obj({
          ...common,
          Subtype: subtype,
          Rect: rect,
          CA: alpha,
          Contents: PDFHexString.fromText(annotation.text ?? ""),
          AP: { N: appearance },
          ...extra,
        } as never),
      ),
    );
    createdObjects++;
  }
  const result = await serializePdf(doc);
  return {
    bytes: result,
    pageCount,
    mode,
    annotationCount: annotations.length,
    createdObjects,
    flattened,
    warnings: [...new Set(warnings)].slice(0, 5),
    originalSize: bytes.length,
    resultSize: result.length,
  };
}

/* -------------------------------------------------------------------------- */
/* Signatures (visual electronic signatures only)                              */
/* -------------------------------------------------------------------------- */

export type SignaturePlacement = {
  page: number;
  x: number;
  y: number;
  width: number;
  height: number;
  kind: "text" | "image";
  text?: string;
  imageDataUrl?: string;
  font?: FontOption;
  includeDate?: boolean;
  dateText?: string;
  label?: string;
  /** Ink colour for typed signatures. */
  color?: string;
};

export function parseSignaturePlacements(
  input: string | SignaturePlacement[] | undefined,
  pageCount: number,
): SignaturePlacement[] {
  if (!input) return [];
  let value: unknown = input;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return [];
    try {
      value = JSON.parse(trimmed);
    } catch {
      throw new PdfEngineError(
        "INVALID_INPUT",
        "Signature placement is not valid JSON.",
      );
    }
  }
  if (!Array.isArray(value))
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Signature placement must be a list.",
    );
  if (value.length > 30)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "A PDF supports up to 30 signature placements.",
    );
  return value.map((raw, index) => {
    if (!raw || typeof raw !== "object")
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Signature ${index + 1} is invalid.`,
      );
    const item = raw as Record<string, unknown>;
    const kind = item.kind === "image" ? "image" : "text";
    const page = Number(item.page);
    if (!Number.isInteger(page) || page < 1 || page > pageCount)
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Signature ${index + 1} targets an invalid page.`,
      );
    const x = Number(item.x ?? 0.6);
    const y = Number(item.y ?? 0.8);
    const width = Number(item.width ?? 0.28);
    const height = Number(item.height ?? 0.08);
    if (
      ![x, y, width, height].every(Number.isFinite) ||
      x < 0 ||
      y < 0 ||
      width <= 0 ||
      height <= 0 ||
      x + width > 1 ||
      y + height > 1
    )
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Signature ${index + 1} is outside the page.`,
      );
    if (kind === "text" && !String(item.text ?? "").trim())
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Signature ${index + 1} needs signature text.`,
      );
    if (kind === "image" && typeof item.imageDataUrl !== "string")
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Signature ${index + 1} needs a signature image.`,
      );
    return {
      page,
      x,
      y,
      width,
      height,
      kind,
      text: typeof item.text === "string" ? item.text.slice(0, 200) : undefined,
      imageDataUrl:
        typeof item.imageDataUrl === "string" ? item.imageDataUrl : undefined,
      font: (typeof item.font === "string"
        ? item.font
        : "times-italic") as FontOption,
      includeDate: Boolean(item.includeDate),
      dateText:
        typeof item.dateText === "string"
          ? item.dateText.slice(0, 80)
          : undefined,
      label:
        typeof item.label === "string" ? item.label.slice(0, 120) : undefined,
      color:
        typeof item.color === "string" ? item.color.slice(0, 20) : undefined,
    };
  });
}

export function countSignatureFields(doc: PdfDocumentType): number {
  try {
    const form = doc.getForm();
    if (typeof form.getSignatureFields === "function")
      return form.getSignatureFields().length;
  } catch {
    // No AcroForm or signature support available.
  }
  return 0;
}

/** Add visual electronic signatures. These are not cryptographic digital signatures. */
export async function signPdf(
  input: Uint8Array | ArrayLike<number>,
  placementsInput: string | SignaturePlacement[],
  options: { progress?: (value: number) => void } = {},
) {
  const bytes = input instanceof Uint8Array ? input : Uint8Array.from(input);
  const doc = await loadPdfDocument(bytes);
  const pageCount = doc.getPageCount();
  const placements = parseSignaturePlacements(placementsInput, pageCount);
  if (!placements.length)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Place at least one signature before applying it.",
    );
  const existingSignatures = countSignatureFields(doc);
  const lib = await loadPdfLib();
  const { rgb, StandardFonts } = lib;
  const pages = doc.getPages();
  const fontCache = new Map<string, PDFFont>();
  const getFont = async (family: FontOption) => {
    const key = fontKeyFor(family);
    let font = fontCache.get(key);
    if (!font) {
      font = await doc.embedFont(StandardFonts[key]);
      fontCache.set(key, font);
    }
    return font;
  };
  const muted = rgb(0.3, 0.34, 0.42);
  for (const [index, placement] of placements.entries()) {
    const page = pages[placement.page - 1]!;
    const image =
      placement.kind === "image"
        ? await embedOverlayImage(doc, placement.imageDataUrl!)
        : undefined;
    const font = await getFont(placement.font ?? "times-italic");
    const smallFont = await getFont("helvetica");
    const ink = parseHexColor(placement.color ?? "#141f38");
    const label = placement.label?.trim();
    const dateLine = placement.includeDate
      ? (placement.dateText ?? new Date().toISOString().slice(0, 10))
      : "";
    drawOnVisiblePage(page, lib, (frame) => {
      const box = visualBox(frame, placement);
      // Label on top, date below, and the signature fills what is left.
      const small = clamp(box.height * 0.16, 5, 11);
      const above = label ? small * 1.3 : 0;
      const below = dateLine ? small * 1.3 : 0;
      const area = {
        x: box.x,
        y: box.y + below,
        width: box.width,
        height: Math.max(4, box.height - above - below),
      };
      const drawSmall = (value: string, y: number) =>
        page.drawText(winAnsiSafe(value), {
          x: box.x,
          y,
          size: small,
          font: smallFont,
          color: muted,
        });
      if (label) drawSmall(label, box.top - small);
      if (dateLine) drawSmall(dateLine, box.y + small * 0.22);
      if (image) {
        page.drawImage(image, containImage(image, area));
        return;
      }
      const text = winAnsiSafe(placement.text ?? "");
      const widthAtOne = Math.max(0.1, font.widthOfTextAtSize(text, 1));
      const size = Math.max(
        4,
        Math.min(area.height * 0.8, area.width / widthAtOne),
      );
      page.drawText(text, {
        x: area.x + (area.width - widthAtOne * size) / 2,
        y: area.y + area.height / 2 - size * 0.27,
        size,
        font,
        color: rgb(ink.r, ink.g, ink.b),
      });
    });
    options.progress?.((index + 1) / placements.length);
  }
  const result = await serializePdf(doc);
  const warnings = [
    "Visual electronic signature only: this is not a certificate-based cryptographic digital signature and does not guarantee legal validity in every jurisdiction.",
  ];
  if (existingSignatures > 0)
    warnings.push(
      `This PDF contains ${existingSignatures} existing signature field(s). Adding visual content may invalidate existing cryptographic signatures.`,
    );
  return {
    bytes: result,
    pageCount,
    signatureCount: placements.length,
    existingSignatureFields: existingSignatures,
    cryptographic: false,
    warnings,
    originalSize: bytes.length,
    resultSize: result.length,
  };
}

/* -------------------------------------------------------------------------- */
/* Forms                                                                       */
/* -------------------------------------------------------------------------- */

export type PdfFormFieldInfo = {
  name: string;
  type:
    | "text"
    | "checkbox"
    | "radio"
    | "dropdown"
    | "optionList"
    | "button"
    | "signature";
  value: string | boolean | string[] | null;
  required: boolean;
  readOnly: boolean;
  options?: string[];
  maxLength?: number;
};

export async function inspectPdfForm(
  input: Uint8Array | ArrayLike<number>,
): Promise<{
  hasForm: boolean;
  isXfa: boolean;
  fields: PdfFormFieldInfo[];
  signatureFields: number;
  warnings: string[];
}> {
  const bytes = input instanceof Uint8Array ? input : Uint8Array.from(input);
  const doc = await loadPdfDocument(bytes);
  const { PDFName } = await loadPdfLib();
  const acroForm = doc.catalog.lookup(PDFName.of("AcroForm"));
  if (!acroForm) {
    return {
      hasForm: false,
      isXfa: false,
      fields: [],
      signatureFields: 0,
      warnings: ["This PDF does not contain an interactive AcroForm."],
    };
  }
  const isXfa = (() => {
    try {
      const dict = acroForm as unknown as { lookup: (key: unknown) => unknown };
      return Boolean(dict.lookup(PDFName.of("XFA")));
    } catch {
      return false;
    }
  })();
  if (isXfa) {
    return {
      hasForm: true,
      isXfa: true,
      fields: [],
      signatureFields: 0,
      warnings: [
        "This is a dynamic XFA form. XFA forms are not supported; flatten it in a trusted PDF application or request a static AcroForm version.",
      ],
    };
  }
  const lib = await loadPdfLib();
  const form = doc.getForm();
  const fields: PdfFormFieldInfo[] = [];
  let signatureFields = 0;
  try {
    signatureFields = form.getSignatureFields().length;
  } catch {
    signatureFields = 0;
  }
  for (const field of form.getFields()) {
    const name = field.getName();
    const required = (() => {
      try {
        return field.isRequired();
      } catch {
        return false;
      }
    })();
    const readOnly = (() => {
      try {
        return field.isReadOnly();
      } catch {
        return false;
      }
    })();
    if (field instanceof lib.PDFTextField) {
      fields.push({
        name,
        type: "text",
        value: field.getText() ?? "",
        required,
        readOnly,
        maxLength: (() => {
          try {
            return field.getMaxLength() ?? undefined;
          } catch {
            return undefined;
          }
        })(),
      });
    } else if (field instanceof lib.PDFCheckBox) {
      fields.push({
        name,
        type: "checkbox",
        value: field.isChecked(),
        required,
        readOnly,
      });
    } else if (field instanceof lib.PDFRadioGroup) {
      fields.push({
        name,
        type: "radio",
        value: field.getSelected() ?? "",
        required,
        readOnly,
        options: field.getOptions(),
      });
    } else if (field instanceof lib.PDFDropdown) {
      fields.push({
        name,
        type: "dropdown",
        value: field.getSelected(),
        required,
        readOnly,
        options: field.getOptions(),
      });
    } else if (field instanceof lib.PDFOptionList) {
      fields.push({
        name,
        type: "optionList",
        value: field.getSelected(),
        required,
        readOnly,
        options: field.getOptions(),
      });
    } else if (field instanceof lib.PDFButton) {
      fields.push({ name, type: "button", value: null, required, readOnly });
    }
  }
  if (fields.length === 0 && signatureFields === 0) {
    return {
      hasForm: false,
      isXfa: false,
      fields: [],
      signatureFields: 0,
      warnings: ["This PDF no longer contains fillable AcroForm fields."],
    };
  }
  const warnings: string[] = [];
  if (fields.some((field) => field.type === "button"))
    warnings.push(
      "Push buttons are reported for information only and cannot be filled.",
    );
  if (signatureFields > 0)
    warnings.push(
      `${signatureFields} signature field(s) detected. Fill PDF Forms does not create cryptographic signatures.`,
    );
  return { hasForm: true, isXfa: false, fields, signatureFields, warnings };
}

export type FormValues = Record<string, string | boolean | string[] | number>;

export async function fillPdfForm(
  input: Uint8Array | ArrayLike<number>,
  valuesInput: string | FormValues | undefined,
  options: { flatten?: boolean; progress?: (value: number) => void } = {},
) {
  const bytes = input instanceof Uint8Array ? input : Uint8Array.from(input);
  let values: FormValues = {};
  if (typeof valuesInput === "string") {
    const trimmed = valuesInput.trim();
    if (trimmed) {
      try {
        const parsed = JSON.parse(trimmed);
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
          throw new Error("not an object");
        values = parsed as FormValues;
      } catch {
        throw new PdfEngineError(
          "INVALID_INPUT",
          "Form values must be a JSON object mapping field names to values.",
        );
      }
    }
  } else if (valuesInput) {
    values = valuesInput;
  }
  const doc = await loadPdfDocument(bytes);
  const lib = await loadPdfLib();
  const { PDFName } = lib;
  const acroForm = doc.catalog.lookup(PDFName.of("AcroForm"));
  if (!acroForm)
    throw new PdfEngineError(
      "NO_FORM",
      "This PDF does not contain fillable AcroForm fields.",
    );
  const inspection = await inspectPdfForm(bytes);
  if (inspection.isXfa)
    throw new PdfEngineError(
      "UNSUPPORTED_XFA",
      "Dynamic XFA forms are not supported. Flatten the form in a trusted PDF application first.",
    );
  const form = doc.getForm();
  const fields = form.getFields();
  const byName = new Map(fields.map((field) => [field.getName(), field]));
  const filled: string[] = [];
  const errors: string[] = [];
  const warnings: string[] = [];
  for (const [name, rawValue] of Object.entries(values)) {
    const field = byName.get(name);
    if (!field) {
      warnings.push(`Unknown form field “${name}” was ignored.`);
      continue;
    }
    try {
      if (field instanceof lib.PDFTextField) {
        const text =
          rawValue === null || rawValue === undefined ? "" : String(rawValue);
        field.setText(text);
        filled.push(name);
      } else if (field instanceof lib.PDFCheckBox) {
        const checked =
          typeof rawValue === "boolean"
            ? rawValue
            : ["true", "1", "yes", "on", "checked"].includes(
                String(rawValue).toLowerCase(),
              );
        if (checked) field.check();
        else field.uncheck();
        filled.push(name);
      } else if (field instanceof lib.PDFRadioGroup) {
        const option = String(rawValue ?? "");
        if (!option) field.clear();
        else {
          if (!field.getOptions().includes(option))
            throw new Error(
              `“${option}” is not an option for this radio group.`,
            );
          field.select(option);
        }
        filled.push(name);
      } else if (field instanceof lib.PDFDropdown) {
        const option = Array.isArray(rawValue)
          ? String(rawValue[0] ?? "")
          : String(rawValue ?? "");
        if (!option) field.clear();
        else {
          if (!field.getOptions().includes(option))
            throw new Error(`“${option}” is not an available dropdown option.`);
          field.select(option);
        }
        filled.push(name);
      } else if (field instanceof lib.PDFOptionList) {
        const list = Array.isArray(rawValue)
          ? rawValue.map(String)
          : rawValue
            ? [String(rawValue)]
            : [];
        if (!list.length) field.clear();
        else {
          const options = field.getOptions();
          const invalid = list.find((item) => !options.includes(item));
          if (invalid)
            throw new Error(`“${invalid}” is not an available option.`);
          field.select(list);
        }
        filled.push(name);
      } else if (field instanceof lib.PDFButton) {
        warnings.push(`Button field “${name}” cannot be filled.`);
      }
    } catch (error) {
      errors.push(
        `${name}: ${error instanceof Error ? error.message : "could not be filled"}`,
      );
    }
  }
  if (errors.length)
    throw new PdfEngineError(
      "INVALID_FORM_VALUE",
      `Some form values are invalid — ${errors.slice(0, 4).join("; ")}`,
    );
  // Required-field validation (fields still empty after applying supplied values).
  const missingRequired: string[] = [];
  for (const info of inspection.fields) {
    if (!info.required || info.readOnly || info.type === "button") continue;
    const field = byName.get(info.name);
    if (!field) continue;
    if (field instanceof lib.PDFTextField && !(field.getText() ?? "").trim())
      missingRequired.push(info.name);
    if (field instanceof lib.PDFCheckBox && !field.isChecked())
      missingRequired.push(info.name);
    if (field instanceof lib.PDFRadioGroup && !field.getSelected())
      missingRequired.push(info.name);
    if (field instanceof lib.PDFDropdown && field.getSelected().length === 0)
      missingRequired.push(info.name);
    if (field instanceof lib.PDFOptionList && field.getSelected().length === 0)
      missingRequired.push(info.name);
  }
  if (missingRequired.length)
    throw new PdfEngineError(
      "REQUIRED_FIELD",
      `Complete required form field(s): ${missingRequired.slice(0, 6).join(", ")}.`,
    );
  const flatten = Boolean(options.flatten);
  if (flatten) {
    try {
      form.flatten();
    } catch (error) {
      throw new PdfEngineError(
        "FLATTEN_FAILED",
        `The form values were applied but the form could not be flattened: ${error instanceof Error ? error.message : "unsupported field"}. Save without flattening instead.`,
      );
    }
  }
  const result = await serializePdf(doc);
  options.progress?.(1);
  return {
    bytes: result,
    pageCount: doc.getPageCount(),
    fieldCount: inspection.fields.length,
    filledFields: filled,
    flattened: flatten,
    warnings: warnings.slice(0, 8),
    originalSize: bytes.length,
    resultSize: result.length,
  };
}

/* -------------------------------------------------------------------------- */
/* Flatten                                                                     */
/* -------------------------------------------------------------------------- */

export async function flattenPdf(
  input: Uint8Array | ArrayLike<number>,
  options: {
    forms?: boolean;
    annotations?: boolean;
    progress?: (value: number) => void;
  } = {},
) {
  const bytes = input instanceof Uint8Array ? input : Uint8Array.from(input);
  const doc = await loadPdfDocument(bytes);
  const lib = await loadPdfLib();
  const { PDFName, PDFArray } = lib;
  const flattenForms = options.forms !== false;
  const flattenAnnotations = options.annotations !== false;
  if (!flattenForms && !flattenAnnotations)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Choose forms, annotations or both to flatten.",
    );
  const warnings: string[] = [];
  let flattenedForms = 0;
  let flattenedAnnotations = 0;
  let skippedAnnotations = 0;
  if (flattenForms) {
    const acroForm = doc.catalog.lookup(PDFName.of("AcroForm"));
    if (acroForm) {
      try {
        const form = doc.getForm();
        flattenedForms = form.getFields().length;
        form.flatten();
      } catch (error) {
        warnings.push(
          `Form flattening could not process every field: ${error instanceof Error ? error.message : "unsupported field"}.`,
        );
        try {
          const form = doc.getForm();
          flattenedForms = 0;
          for (const field of form.getFields()) {
            try {
              if (field instanceof lib.PDFButton) continue;
              flattenedForms++;
            } catch {
              // ignore
            }
          }
        } catch {
          // ignore
        }
      }
    }
  }
  const pages = doc.getPages();
  if (flattenAnnotations) {
    for (const [pageIndex, page] of pages.entries()) {
      const annots = page.node.lookupMaybe(PDFName.of("Annots"), PDFArray);
      if (!annots || annots.size() === 0) continue;
      const remaining: unknown[] = [];
      const apDrawOps: string[] = [];
      let apIndex = 0;
      for (let i = 0; i < annots.size(); i++) {
        const ref = annots.get(i);
        const dict = doc.context.lookup(ref);
        if (!(dict instanceof lib.PDFDict)) {
          remaining.push(ref);
          continue;
        }
        const subtype = dict.get(PDFName.of("Subtype"))?.toString() ?? "";
        if (subtype === "/Widget") {
          // Widgets are handled by PDFForm.flatten(); remove any leftover widget
          // only when form flattening was requested.
          if (flattenForms) {
            flattenedAnnotations++;
            continue;
          }
          remaining.push(ref);
          continue;
        }
        if (subtype === "/Popup") {
          continue;
        }
        // Hidden notes stay as they are; flattening must not reveal them.
        const flags = dict.lookup(PDFName.of("F"));
        if (flags instanceof lib.PDFNumber && flags.asNumber() & 0b100010) {
          remaining.push(ref);
          continue;
        }
        const ap = dict.lookup(PDFName.of("AP"));
        const normal =
          ap instanceof lib.PDFDict ? ap.lookup(PDFName.of("N")) : undefined;
        const rect = dict.lookup(PDFName.of("Rect"));
        if (
          !(normal instanceof lib.PDFStream) ||
          !(rect instanceof PDFArray) ||
          rect.size() < 4
        ) {
          skippedAnnotations++;
          remaining.push(ref);
          continue;
        }
        const rx = Number(
          (rect.get(0) as { asNumber?: () => number })?.asNumber?.() ?? 0,
        );
        const ry = Number(
          (rect.get(1) as { asNumber?: () => number })?.asNumber?.() ?? 0,
        );
        const rx2 = Number(
          (rect.get(2) as { asNumber?: () => number })?.asNumber?.() ?? 0,
        );
        const ry2 = Number(
          (rect.get(3) as { asNumber?: () => number })?.asNumber?.() ?? 0,
        );
        const targetW = Math.abs(rx2 - rx);
        const targetH = Math.abs(ry2 - ry);
        const left = Math.min(rx, rx2);
        const bottom = Math.min(ry, ry2);
        let bbox = [0, 0, targetW || 1, targetH || 1];
        try {
          const bboxObj = normal.dict.lookup(PDFName.of("BBox"));
          if (bboxObj instanceof PDFArray && bboxObj.size() >= 4) {
            bbox = [0, 1, 2, 3].map((idx) =>
              Number(
                (
                  bboxObj.get(idx) as { asNumber?: () => number }
                )?.asNumber?.() ?? 0,
              ),
            );
          }
        } catch {
          // use rect fallback
        }
        // The appearance Matrix turns the box before it is fitted to Rect.
        let formMatrix: Matrix = [1, 0, 0, 1, 0, 0];
        const matrixObj = normal.dict.lookup(PDFName.of("Matrix"));
        if (matrixObj instanceof PDFArray && matrixObj.size() >= 6)
          formMatrix = [0, 1, 2, 3, 4, 5].map((at) =>
            Number(
              (
                matrixObj.lookup(at) as { asNumber?: () => number }
              )?.asNumber?.() ?? 0,
            ),
          ) as Matrix;
        const corners = [
          [bbox[0]!, bbox[1]!],
          [bbox[2]!, bbox[1]!],
          [bbox[0]!, bbox[3]!],
          [bbox[2]!, bbox[3]!],
        ].map(([x, y]) => transformPoint(formMatrix, { x: x!, y: y! }));
        const minX = Math.min(...corners.map((point) => point.x));
        const minY = Math.min(...corners.map((point) => point.y));
        const bw = Math.max(
          0.01,
          Math.max(...corners.map((point) => point.x)) - minX,
        );
        const bh = Math.max(
          0.01,
          Math.max(...corners.map((point) => point.y)) - minY,
        );
        const sx = Math.max(0.01, targetW || bw) / bw;
        const sy = Math.max(0.01, targetH || bh) / bh;
        const tx = left - minX * sx;
        const ty = bottom - minY * sy;
        const apRef = doc.context.register(normal);
        const xObjectName = page.node.newXObject(
          `FlattenAP${pageIndex}_${apIndex}`,
          apRef,
        );
        apDrawOps.push(
          `q ${sx.toFixed(5)} 0 0 ${sy.toFixed(5)} ${tx.toFixed(3)} ${ty.toFixed(3)} cm ${xObjectName.toString()} Do Q`,
        );
        apIndex++;
        flattenedAnnotations++;
      }
      if (apDrawOps.length > 0) {
        const content = doc.context.flateStream(apDrawOps.join("\n"), {});
        const contentRef = doc.context.register(content);
        page.node.addContentStream(contentRef);
      }
      const nextAnnots = doc.context.obj([]) as unknown as {
        push: (value: unknown) => void;
      };
      for (const item of remaining) {
        nextAnnots.push(item);
      }
      page.node.set(PDFName.of("Annots"), nextAnnots as never);
      options.progress?.((pageIndex + 1) / pages.length);
    }
    if (skippedAnnotations > 0)
      warnings.push(
        `${skippedAnnotations} annotation(s) without a standard appearance stream could not be flattened and were left interactive.`,
      );
  }
  const result = await serializePdf(doc);
  return {
    bytes: result,
    pageCount: doc.getPageCount(),
    flattenedForms,
    flattenedAnnotations,
    skippedAnnotations,
    warnings: warnings.slice(0, 6),
    originalSize: bytes.length,
    resultSize: result.length,
  };
}

export { metadataString };
