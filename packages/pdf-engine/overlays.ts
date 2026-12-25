import { detectFileFormat } from "@utilora/file-core";
import {
  PdfEngineError,
  loadPdfDocument,
  loadPdfLib,
  serializePdf,
  type PDFFont,
  type PdfDocumentType,
  type PDFPage,
} from "./core.ts";
import { parsePageRange } from "./pages.ts";
import { drawOnVisiblePage } from "./visual.ts";
import { fontKeyFor, type FontOption } from "./creation.ts";
import { decodeBase64, parseHexColor, winAnsiSafe, clamp } from "./utils.ts";

export const OVERLAY_POSITIONS = [
  "top-left",
  "top-center",
  "top-right",
  "middle-left",
  "center",
  "middle-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
] as const;
export type OverlayPosition = (typeof OVERLAY_POSITIONS)[number] | "tile";

type FontCache = Map<string, PDFFont>;

async function getStandardFont(
  doc: PdfDocumentType,
  cache: FontCache,
  family: FontOption,
) {
  const { StandardFonts } = await loadPdfLib();
  const key = fontKeyFor(family);
  let font = cache.get(key);
  if (!font) {
    font = await doc.embedFont(StandardFonts[key]);
    cache.set(key, font);
  }
  return font;
}

function alignedOrigin(
  position: Exclude<OverlayPosition, "tile">,
  pageWidth: number,
  pageHeight: number,
  contentWidth: number,
  contentHeight: number,
  margin: number,
): { x: number; y: number } {
  const centerX = (pageWidth - contentWidth) / 2;
  const centerY = (pageHeight - contentHeight) / 2;
  let x = centerX;
  let y = centerY;
  if (position.endsWith("left")) x = margin;
  if (position.endsWith("right")) x = pageWidth - margin - contentWidth;
  if (position.startsWith("top")) y = pageHeight - margin - contentHeight;
  if (position.startsWith("bottom")) y = margin;
  return { x, y };
}

function drawRotatedText(
  page: PDFPage,
  text: string,
  options: {
    cx: number;
    cy: number;
    font: PDFFont;
    fontSize: number;
    color: { r: number; g: number; b: number };
    opacity?: number;
    rotation?: number;
    rgb: (
      r: number,
      g: number,
      b: number,
      a?: number,
    ) => ReturnType<typeof import("@cantoo/pdf-lib").rgb>;
    degrees: (
      value: number,
    ) => ReturnType<typeof import("@cantoo/pdf-lib").degrees>;
  },
) {
  const safe = winAnsiSafe(text);
  const width = options.font.widthOfTextAtSize(safe, options.fontSize);
  const rotation = options.rotation ?? 0;
  const rad = (rotation * Math.PI) / 180;
  // Rotate around the visual center of the text block.
  const baselineYOffset = options.fontSize * 0.34;
  const dx = -width / 2;
  const dy = -options.fontSize / 2 + baselineYOffset;
  const rotatedDx = dx * Math.cos(rad) - dy * Math.sin(rad);
  const rotatedDy = dx * Math.sin(rad) + dy * Math.cos(rad);
  page.drawText(safe, {
    x: options.cx + rotatedDx,
    y: options.cy + rotatedDy,
    size: options.fontSize,
    font: options.font,
    color: options.rgb(options.color.r, options.color.g, options.color.b),
    opacity: options.opacity,
    rotate: options.degrees(rotation),
  });
  return width;
}

async function decodeWatermarkImage(
  data: string,
): Promise<{ bytes: Uint8Array; kind: "png" | "jpeg" }> {
  let bytes = decodeBase64(data);
  if (bytes.length > 4_000_000)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Watermark image must be under 4 MB.",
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
        "Watermark image must be PNG or JPEG.",
      );
    }
  }
  const kind = (format === "jpeg" ? "jpeg" : "png") as "png" | "jpeg";
  return { bytes, kind };
}

export type PageNumbersOptions = {
  pages?: string;
  start?: number;
  format?: "number" | "number-of-total" | "page-x-of-y" | "roman" | "alpha";
  prefix?: string;
  suffix?: string;
  position?: Exclude<OverlayPosition, "tile">;
  font?: FontOption;
  fontSize?: number;
  color?: string;
  margin?: number;
  opacity?: number;
  progress?: (value: number) => void;
};

function romanNumeral(value: number) {
  if (!Number.isInteger(value) || value < 1 || value > 3999)
    return String(value);
  const table: [number, string][] = [
    [1000, "M"],
    [900, "CM"],
    [500, "D"],
    [400, "CD"],
    [100, "C"],
    [90, "XC"],
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let n = value;
  let result = "";
  for (const [amount, numeral] of table) {
    while (n >= amount) {
      result += numeral;
      n -= amount;
    }
  }
  return result;
}

function alphaNumeral(value: number) {
  if (!Number.isInteger(value) || value < 1) return String(value);
  let n = value;
  let result = "";
  while (n > 0) {
    n--;
    result = String.fromCharCode(97 + (n % 26)) + result;
    n = Math.floor(n / 26);
  }
  return result;
}

export function formatPageNumber(
  index: number,
  total: number,
  start: number,
  format: NonNullable<PageNumbersOptions["format"]>,
  prefix = "",
  suffix = "",
) {
  const value = start + index;
  let label: string;
  if (format === "number-of-total") label = `${value} of ${total}`;
  else if (format === "page-x-of-y") label = `Page ${value} of ${total}`;
  else if (format === "roman") label = romanNumeral(value);
  else if (format === "alpha") label = alphaNumeral(value);
  else label = String(value);
  return `${prefix}${label}${suffix}`;
}

/** Add page numbers to selected pages. */
export async function addPageNumbers(
  input: Uint8Array | ArrayLike<number>,
  options: PageNumbersOptions = {},
) {
  const bytes = validateInput(input);
  const doc = await loadPdfDocument(bytes);
  const pageCount = doc.getPageCount();
  const selected = parsePageRange(options.pages ?? "all", pageCount);
  const start = Number(options.start ?? 1);
  if (!Number.isInteger(start) || start < -99999 || start > 999999)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Starting number must be an integer.",
    );
  const fontSize = Number(options.fontSize ?? 11);
  if (!Number.isFinite(fontSize) || fontSize < 5 || fontSize > 72)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Font size must be between 5 and 72.",
    );
  const margin = Number(options.margin ?? 28);
  if (!Number.isFinite(margin) || margin < 4 || margin > 200)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Margin must be between 4 and 200 points.",
    );
  const prefix = String(options.prefix ?? "").slice(0, 60);
  const suffix = String(options.suffix ?? "").slice(0, 60);
  const color = parseHexColor(options.color ?? "#374151");
  const opacity = clamp(Number(options.opacity ?? 1), 0.05, 1);
  const lib = await loadPdfLib();
  const { rgb } = lib;
  const cache: FontCache = new Map();
  const font = await getStandardFont(doc, cache, options.font ?? "helvetica");
  const pages = doc.getPages();
  const selectedSet = new Map(selected.map((page, index) => [page, index]));
  for (const [index, pageNumber] of selected.entries()) {
    const page = pages[pageNumber - 1]!;
    const label = formatPageNumber(
      selectedSet.get(pageNumber) ?? index,
      selected.length,
      start,
      options.format ?? "number",
      prefix,
      suffix,
    );
    const safe = winAnsiSafe(label);
    const textWidth = font.widthOfTextAtSize(safe, fontSize);
    drawOnVisiblePage(page, lib, ({ width, height }) => {
      const origin = alignedOrigin(
        options.position ?? "bottom-center",
        width,
        height,
        textWidth,
        fontSize,
        margin,
      );
      page.drawText(safe, {
        x: origin.x,
        y: origin.y + fontSize * 0.2,
        size: fontSize,
        font,
        color: rgb(color.r, color.g, color.b),
        opacity,
      });
    });
    options.progress?.((index + 1) / selected.length);
  }
  const result = await serializePdf(doc);
  return {
    bytes: result,
    pageCount,
    numberedPages: selected,
    startNumber: start,
    totalNumbered: selected.length,
    originalSize: bytes.length,
    resultSize: result.length,
  };
}

export type WatermarkOptions = {
  watermarkType?: "text" | "image";
  text?: string;
  font?: FontOption;
  imageDataUrl?: string;
  opacity?: number;
  rotation?: number;
  fontSize?: number;
  color?: string;
  position?: OverlayPosition;
  scale?: number;
  pages?: string;
  placement?: "foreground" | "background";
  margin?: number;
  progress?: (value: number) => void;
};

function moveLastContentStreamToFront(page: PDFPage) {
  try {
    const libName = "pdf-lib";
    void libName;
    const node = page.node as unknown as {
      Contents: () => unknown;
      set: (key: unknown, value: unknown) => void;
    };
    void node;
    // PDFPageLeaf exposes normalizedEntries().Contents as a PDFArray. The
    // overlay drawing appended a new content stream at the end; moving it to
    // the start renders the overlay behind the existing page content.
    const normalized = (
      page.node as unknown as {
        normalizedEntries: () => { Contents?: unknown };
      }
    ).normalizedEntries();
    const contents = normalized.Contents as
      | {
          size: () => number;
          get: (index: number) => unknown;
          remove: (index: number) => void;
          insert: (index: number, value: unknown) => void;
        }
      | undefined;
    if (!contents || typeof contents.size !== "function") return false;
    const size = contents.size();
    if (size < 2) return false;
    const last = contents.get(size - 1);
    contents.remove(size - 1);
    contents.insert(0, last);
    return true;
  } catch {
    return false;
  }
}

/** Add a text or image watermark to selected pages. */
export async function addWatermark(
  input: Uint8Array | ArrayLike<number>,
  options: WatermarkOptions = {},
) {
  const bytes = validateInput(input);
  const watermarkType = options.watermarkType ?? "text";
  const doc = await loadPdfDocument(bytes);
  const pageCount = doc.getPageCount();
  const selected = parsePageRange(options.pages ?? "all", pageCount);
  const opacity = clamp(Number(options.opacity ?? 0.18), 0.02, 1);
  const rotation = clamp(Number(options.rotation ?? 45), -180, 180);
  const margin = Number(options.margin ?? 36);
  const color = parseHexColor(options.color ?? "#6b7280");
  const placement = options.placement ?? "foreground";
  const lib = await loadPdfLib();
  const { rgb, degrees } = lib;
  const pages = doc.getPages();
  const cache: FontCache = new Map();
  let imageEmbedded: Awaited<ReturnType<PdfDocumentType["embedPng"]>> | null =
    null;
  let imageWidth = 0;
  let imageHeight = 0;
  if (watermarkType === "text") {
    const text = winAnsiSafe(String(options.text ?? "").trim());
    if (!text)
      throw new PdfEngineError("INVALID_INPUT", "Enter watermark text.");
    if (text.length > 200)
      throw new PdfEngineError(
        "INVALID_INPUT",
        "Watermark text is limited to 200 characters.",
      );
    const baseFontSize = Number(options.fontSize ?? 52);
    if (
      !Number.isFinite(baseFontSize) ||
      baseFontSize < 6 ||
      baseFontSize > 300
    )
      throw new PdfEngineError(
        "INVALID_INPUT",
        "Watermark font size must be between 6 and 300.",
      );
    const font = await getStandardFont(
      doc,
      cache,
      options.font ?? "helvetica-bold",
    );
    for (const [index, pageNumber] of selected.entries()) {
      const page = pages[pageNumber - 1]!;
      drawOnVisiblePage(page, lib, ({ width, height }) => {
        const textWidthAtBase = Math.max(
          1,
          font.widthOfTextAtSize(text, baseFontSize),
        );
        const fittedFontSize = Math.min(
          baseFontSize,
          (Math.min(width, height) * 0.92) /
            Math.max(0.01, textWidthAtBase / baseFontSize),
          300,
        );
        const position = options.position ?? "center";
        if (position === "tile") {
          const size = Math.max(8, fittedFontSize * 0.42);
          const textWidth = font.widthOfTextAtSize(text, size);
          const stepX = Math.max(textWidth * 1.35, width * 0.34);
          const stepY = Math.max(size * 4.2, height * 0.2);
          const cols = Math.min(8, Math.ceil(width / stepX) + 1);
          const rows = Math.min(12, Math.ceil(height / stepY) + 1);
          for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
              const cx = (col + (row % 2 ? 0.5 : 0)) * stepX + stepX / 2;
              const cy = row * stepY + stepY / 2;
              if (cx > width + stepX || cy > height + stepY) continue;
              drawRotatedText(page, text, {
                cx,
                cy,
                font,
                fontSize: size,
                color,
                opacity,
                rotation,
                rgb,
                degrees,
              });
            }
          }
        } else {
          const textWidth = font.widthOfTextAtSize(text, fittedFontSize);
          const origin = alignedOrigin(
            position,
            width,
            height,
            textWidth,
            fittedFontSize * 1.05,
            margin,
          );
          if (rotation === 0) {
            page.drawText(text, {
              x: origin.x,
              y: origin.y + fittedFontSize * 0.15,
              size: fittedFontSize,
              font,
              color: rgb(color.r, color.g, color.b),
              opacity,
            });
          } else {
            drawRotatedText(page, text, {
              cx: origin.x + textWidth / 2,
              cy: origin.y + fittedFontSize * 0.55,
              font,
              fontSize: fittedFontSize,
              color,
              opacity,
              rotation,
              rgb,
              degrees,
            });
          }
        }
      });
      if (placement === "background") moveLastContentStreamToFront(page);
      options.progress?.((index + 1) / selected.length);
    }
  } else {
    if (!options.imageDataUrl)
      throw new PdfEngineError(
        "INVALID_INPUT",
        "Upload a PNG or JPEG watermark image.",
      );
    const decoded = await decodeWatermarkImage(options.imageDataUrl);
    const scale = clamp(Number(options.scale ?? 0.35), 0.05, 1);
    imageEmbedded =
      decoded.kind === "png"
        ? await doc.embedPng(decoded.bytes)
        : await doc.embedJpg(decoded.bytes);
    imageWidth = imageEmbedded.width;
    imageHeight = imageEmbedded.height;
    for (const [index, pageNumber] of selected.entries()) {
      const page = pages[pageNumber - 1]!;
      drawOnVisiblePage(page, lib, ({ width, height }) => {
        const drawWidth = width * scale;
        const drawHeight = drawWidth * (imageHeight / imageWidth);
        const position =
          options.position === "tile"
            ? "center"
            : (options.position ?? "center");
        const origin = alignedOrigin(
          position,
          width,
          height,
          drawWidth,
          drawHeight,
          margin,
        );
        const cx = origin.x + drawWidth / 2;
        const cy = origin.y + drawHeight / 2;
        const rad = (rotation * Math.PI) / 180;
        const x =
          cx -
          (drawWidth / 2) * Math.cos(rad) +
          (drawHeight / 2) * Math.sin(rad);
        const y =
          cy -
          (drawWidth / 2) * Math.sin(rad) -
          (drawHeight / 2) * Math.cos(rad);
        page.drawImage(imageEmbedded!, {
          x,
          y,
          width: drawWidth,
          height: drawHeight,
          opacity,
          rotate: degrees(rotation),
        });
      });
      if (placement === "background") moveLastContentStreamToFront(page);
      options.progress?.((index + 1) / selected.length);
    }
  }
  const result = await serializePdf(doc);
  return {
    bytes: result,
    pageCount,
    watermarkedPages: selected,
    watermarkType,
    placement,
    originalSize: bytes.length,
    resultSize: result.length,
  };
}

export type HeaderFooterOptions = {
  pages?: string;
  headerLeft?: string;
  headerCenter?: string;
  headerRight?: string;
  footerLeft?: string;
  footerCenter?: string;
  footerRight?: string;
  fontSize?: number;
  font?: FontOption;
  color?: string;
  margin?: number;
  line?: boolean;
  progress?: (value: number) => void;
};

function fillHeaderFooterTokens(
  template: string,
  tokens: {
    page: number;
    pages: number;
    date: string;
    title: string;
    totalSelected: number;
  },
) {
  return template
    .replaceAll("{page}", String(tokens.page))
    .replaceAll("{pages}", String(tokens.pages))
    .replaceAll("{date}", tokens.date)
    .replaceAll("{title}", tokens.title)
    .slice(0, 300);
}

/** Add headers and footers with tokens {page}, {pages}, {date} and {title}. */
export async function addHeaderFooter(
  input: Uint8Array | ArrayLike<number>,
  options: HeaderFooterOptions = {},
) {
  const bytes = validateInput(input);
  const doc = await loadPdfDocument(bytes);
  const pageCount = doc.getPageCount();
  const selected = parsePageRange(options.pages ?? "all", pageCount);
  const fontSize = Number(options.fontSize ?? 10);
  if (!Number.isFinite(fontSize) || fontSize < 5 || fontSize > 48)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Font size must be between 5 and 48.",
    );
  const margin = Number(options.margin ?? 28);
  if (!Number.isFinite(margin) || margin < 8 || margin > 200)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Margin must be between 8 and 200 points.",
    );
  const headerTemplates = [
    options.headerLeft ?? "",
    options.headerCenter ?? "",
    options.headerRight ?? "",
  ];
  const footerTemplates = [
    options.footerLeft ?? "",
    options.footerCenter ?? "",
    options.footerRight ?? "",
  ];
  if (![...headerTemplates, ...footerTemplates].some((value) => value.trim()))
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Enter header or footer text for at least one position.",
    );
  const color = parseHexColor(options.color ?? "#4b5563");
  const lib = await loadPdfLib();
  const { rgb } = lib;
  const cache: FontCache = new Map();
  const font = await getStandardFont(doc, cache, options.font ?? "helvetica");
  const title = (() => {
    try {
      return doc.getTitle() ?? "";
    } catch {
      return "";
    }
  })();
  const date = new Date().toISOString().slice(0, 10);
  const pages = doc.getPages();
  const lineColor = rgb(0.78, 0.8, 0.84);
  for (const [index, pageNumber] of selected.entries()) {
    const page = pages[pageNumber - 1]!;
    drawOnVisiblePage(page, lib, ({ width, height }) => {
      const tokens = {
        page: pageNumber,
        pages: pageCount,
        date,
        title,
        totalSelected: selected.length,
      };
      const drawRow = (
        templates: string[],
        baselineY: number,
        isHeader: boolean,
      ) => {
        const values = templates.map((template) =>
          winAnsiSafe(fillHeaderFooterTokens(template, tokens)),
        );
        if (!values.some((value) => value.trim())) return false;
        const [left, center, right] = values as [string, string, string];
        if (left.trim())
          page.drawText(left, {
            x: margin,
            y: baselineY,
            size: fontSize,
            font,
            color: rgb(color.r, color.g, color.b),
          });
        if (center.trim()) {
          const w = font.widthOfTextAtSize(center, fontSize);
          page.drawText(center, {
            x: Math.max(margin, (width - w) / 2),
            y: baselineY,
            size: fontSize,
            font,
            color: rgb(color.r, color.g, color.b),
          });
        }
        if (right.trim()) {
          const w = font.widthOfTextAtSize(right, fontSize);
          page.drawText(right, {
            x: Math.max(margin, width - margin - w),
            y: baselineY,
            size: fontSize,
            font,
            color: rgb(color.r, color.g, color.b),
          });
        }
        if (options.line) {
          const lineY = isHeader
            ? baselineY - fontSize * 0.45
            : baselineY + fontSize * 1.35;
          page.drawLine({
            start: { x: margin, y: lineY },
            end: { x: width - margin, y: lineY },
            thickness: 0.6,
            color: lineColor,
            opacity: 0.8,
          });
        }
        return true;
      };
      drawRow(headerTemplates, height - margin - fontSize, true);
      drawRow(footerTemplates, margin, false);
    });
    options.progress?.((index + 1) / selected.length);
  }
  const result = await serializePdf(doc);
  return {
    bytes: result,
    pageCount,
    updatedPages: selected,
    originalSize: bytes.length,
    resultSize: result.length,
  };
}

function validateInput(input: Uint8Array | ArrayLike<number>) {
  return input instanceof Uint8Array
    ? input
    : Uint8Array.from(input as ArrayLike<number>);
}
