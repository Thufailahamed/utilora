import {
  MAX_RENDER_DIMENSION,
  MAX_RENDER_PIXELS,
  PdfEngineError,
  assertPageCount,
  loadPdfDocument,
  toUint8Array,
  validatePdfBytes,
} from "./core.ts";
import { parsePageRange } from "./pages.ts";

type PdfJsModule = typeof import("pdfjs-dist/legacy/build/pdf.mjs");
type PdfJsDocument = Awaited<ReturnType<PdfJsModule["getDocument"]>["promise"]>;
type PdfJsPage = Awaited<ReturnType<PdfJsDocument["getPage"]>>;

let pdfjsPromise: Promise<PdfJsModule> | null = null;

export async function loadPdfJs(): Promise<PdfJsModule> {
  if (!pdfjsPromise) {
    pdfjsPromise = (async () => {
      const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
      if (typeof window !== "undefined") {
        try {
          pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
        } catch {
          // Worker configuration is best-effort; PDF.js can fall back to a fake worker.
        }
      }
      return pdfjs;
    })();
  }
  return pdfjsPromise;
}

function isBrowserCanvasEnvironment() {
  return (
    typeof window !== "undefined" &&
    typeof document !== "undefined" &&
    typeof document.createElement === "function"
  );
}

export type RenderEnvironment = "auto" | "browser" | "node";

type NodeCanvasModule = {
  createCanvas: (
    width: number,
    height: number,
  ) => {
    width: number;
    height: number;
    getContext: (type: "2d") => CanvasRenderingContext2D;
    toBuffer: (mime: string, quality?: number) => Uint8Array;
  };
};

async function loadNodeCanvas(): Promise<NodeCanvasModule> {
  try {
    // Resolved only in Node/CLI; kept non-literal so server bundlers (OpenNext)
    // do not try to bundle the native canvas module into Workers.
    const moduleName = String.fromCharCode(
      64,
      110,
      97,
      112,
      105,
      45,
      114,
      115,
      47,
      99,
      97,
      110,
      118,
      97,
      115,
    );
    const mod = (await import(/* webpackIgnore: true */ moduleName)) as
      NodeCanvasModule | { default: NodeCanvasModule };
    const resolved =
      "createCanvas" in mod
        ? mod
        : (mod as { default: NodeCanvasModule }).default;
    if (typeof resolved?.createCanvas !== "function")
      throw new Error("Canvas module is unavailable.");
    return resolved;
  } catch {
    throw new PdfEngineError(
      "RENDER_UNAVAILABLE",
      "Page rendering is unavailable in this environment. Open the tool in a browser or run it in Node with the canvas dependency installed.",
    );
  }
}

export function canRenderPdf(environment: RenderEnvironment = "auto") {
  if (environment === "browser") return isBrowserCanvasEnvironment();
  if (environment === "node") return !isBrowserCanvasEnvironment();
  return true;
}

type CanvasHandle = {
  width: number;
  height: number;
  context: CanvasRenderingContext2D;
  encode: (
    format: "png" | "jpeg" | "webp",
    quality: number,
  ) => Promise<Uint8Array>;
  rawCanvas: unknown;
};

async function createRenderCanvas(
  width: number,
  height: number,
  environment: RenderEnvironment = "auto",
): Promise<CanvasHandle> {
  const browser = isBrowserCanvasEnvironment();
  if (environment === "node" && browser)
    throw new PdfEngineError(
      "RENDER_UNAVAILABLE",
      "Node rendering was requested in a browser environment.",
    );
  if (browser && environment !== "node") {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d", { alpha: true });
    if (!context)
      throw new PdfEngineError(
        "RENDER_UNAVAILABLE",
        "The browser could not create a 2D canvas context.",
      );
    return {
      width,
      height,
      context: context as unknown as CanvasRenderingContext2D,
      rawCanvas: canvas,
      encode: async (format, quality) => {
        const mime =
          format === "jpeg"
            ? "image/jpeg"
            : format === "webp"
              ? "image/webp"
              : "image/png";
        const blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(
            (value) => resolve(value),
            mime,
            Math.max(0.01, Math.min(1, quality / 100)),
          ),
        );
        if (!blob)
          throw new PdfEngineError(
            "RENDER_FAILED",
            `The browser could not encode a ${format.toUpperCase()} image.`,
          );
        return new Uint8Array(await blob.arrayBuffer());
      },
    };
  }
  const nodeCanvas = await loadNodeCanvas();
  const canvas = nodeCanvas.createCanvas(width, height);
  const context = canvas.getContext("2d");
  return {
    width,
    height,
    context: context as unknown as CanvasRenderingContext2D,
    rawCanvas: canvas,
    encode: async (format, quality) => {
      const mime =
        format === "jpeg"
          ? "image/jpeg"
          : format === "webp"
            ? "image/webp"
            : "image/png";
      const bytes = canvas.toBuffer(
        mime,
        format === "png"
          ? undefined
          : Math.max(1, Math.min(100, Math.round(quality))),
      );
      return bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    },
  };
}

export async function openPdfWithPdfJs(
  input: Uint8Array | ArrayLike<number>,
  options: { validate?: boolean; verbosity?: number } = {},
): Promise<{
  pdf: PdfJsDocument;
  pdfjs: PdfJsModule;
  destroy: () => Promise<void>;
}> {
  const bytes =
    options.validate === false ? toUint8Array(input) : validatePdfBytes(input);
  const pdfjs = await loadPdfJs();
  const browser = typeof window !== "undefined";
  const loadingTask = pdfjs.getDocument({
    data: bytes.slice(),
    verbosity: options.verbosity ?? 0,
    disableFontFace: !browser,
    useSystemFonts: !browser,
    ...(browser
      ? {
          cMapUrl: "/pdfjs/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/pdfjs/standard_fonts/",
        }
      : {}),
  });
  try {
    const pdf = await loadingTask.promise;
    const destroy = async () => {
      try {
        pdf.cleanup();
      } catch {
        // ignore cleanup failures
      }
      await loadingTask.destroy().catch(() => undefined);
    };
    return { pdf, pdfjs, destroy };
  } catch (error) {
    const name =
      error && typeof error === "object" && "name" in error
        ? String((error as { name?: unknown }).name ?? "")
        : "";
    if (name === "PasswordException")
      throw new PdfEngineError(
        "PASSWORD_PROTECTED",
        "This PDF is password-protected or encrypted and cannot be rendered without the authorized password.",
      );
    throw new PdfEngineError(
      "INVALID_PDF",
      "The PDF could not be read for rendering or text extraction.",
    );
  }
}

export type PdfTextLine = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
};

export type PdfTextPage = {
  page: number;
  width: number;
  height: number;
  text: string;
  lines: PdfTextLine[];
  itemCount: number;
};

type PositionedItem = {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
  fontSize: number;
};

async function extractPageLayout(page: PdfJsPage): Promise<{
  width: number;
  height: number;
  lines: PdfTextLine[];
  itemCount: number;
}> {
  const viewport = page.getViewport({ scale: 1 });
  const content = await page.getTextContent();
  const items: PositionedItem[] = [];
  for (const raw of content.items) {
    if (!raw || typeof raw !== "object" || !("str" in raw)) continue;
    const item = raw as {
      str: string;
      transform: number[];
      width: number;
      height: number;
      hasEOL?: boolean;
    };
    if (!item.str || !item.str.trim()) continue;
    const transform = Array.isArray(item.transform)
      ? item.transform
      : [1, 0, 0, 1, 0, 0];
    const fontSize =
      Number(item.height) > 0
        ? Number(item.height)
        : Math.hypot(transform[2] ?? 0, transform[3] ?? 0) || 10;
    items.push({
      str: item.str.replace(/\s+/g, (match) =>
        match.includes("\n") ? " " : match,
      ),
      x: Number(transform[4] ?? 0),
      y: Number(transform[5] ?? 0),
      width: Math.max(0, Number(item.width) || 0),
      height: fontSize,
      fontSize,
    });
  }
  if (!items.length)
    return {
      width: viewport.width,
      height: viewport.height,
      lines: [],
      itemCount: 0,
    };
  items.sort((a, b) => b.y - a.y || a.x - b.x);
  type LineGroup = {
    y: number;
    fontSize: number;
    items: PositionedItem[];
  };
  const groups: LineGroup[] = [];
  for (const item of items) {
    const last = groups[groups.length - 1];
    const tolerance = Math.max(
      2,
      Math.min(item.fontSize, last?.fontSize ?? item.fontSize) * 0.5,
    );
    if (last && Math.abs(last.y - item.y) <= tolerance) {
      last.items.push(item);
      last.y = (last.y * (last.items.length - 1) + item.y) / last.items.length;
      last.fontSize = Math.max(last.fontSize, item.fontSize);
    } else {
      groups.push({ y: item.y, fontSize: item.fontSize, items: [item] });
    }
  }
  const lines: PdfTextLine[] = [];
  for (const group of groups) {
    group.items.sort((a, b) => a.x - b.x);
    let text = "";
    let previous: PositionedItem | null = null;
    let minX = Infinity;
    let maxX = -Infinity;
    let maxFont = group.fontSize;
    for (const item of group.items) {
      if (previous) {
        const gap = item.x - (previous.x + previous.width);
        const threshold = Math.max(
          1.2,
          Math.min(item.fontSize, previous.fontSize) * 0.16,
        );
        const endsSpace = /\s$/.test(text);
        const startsSpace = /^\s/.test(item.str);
        if (gap > threshold && !endsSpace && !startsSpace) text += " ";
      }
      text += item.str;
      minX = Math.min(minX, item.x);
      maxX = Math.max(maxX, item.x + item.width);
      maxFont = Math.max(maxFont, item.fontSize);
      previous = item;
    }
    const cleaned = text.replace(/\s+/g, " ").trim();
    if (!cleaned) continue;
    lines.push({
      text: cleaned,
      x: minX === Infinity ? 0 : minX,
      y: group.y,
      width: maxX > minX ? maxX - minX : 0,
      height: maxFont,
      fontSize: maxFont,
    });
  }
  return {
    width: viewport.width,
    height: viewport.height,
    lines,
    itemCount: items.length,
  };
}

function normalizeLineWhitespace(text: string) {
  return text
    .replace(/\r/g, "")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trimEnd())
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export function formatExtractedPages(
  pages: Pick<PdfTextPage, "page" | "text">[],
  separator: "markers" | "form-feed" | "blank" | "none" = "markers",
) {
  return pages
    .map((page) => {
      const text = page.text;
      if (separator === "none") return text;
      if (separator === "form-feed") return `${text}\f`;
      if (separator === "blank") return `${text}\n\n`;
      return `--- Page ${page.page} ---\n${text}`;
    })
    .map((part, index, array) =>
      separator === "markers"
        ? index === array.length - 1
          ? part
          : `${part}\n\n`
        : part,
    )
    .join("")
    .trim();
}

export type ExtractTextOptions = {
  pages?: string;
  password?: string;
  normalizeWhitespace?: boolean;
  separator?: "markers" | "form-feed" | "blank" | "none";
  maxPages?: number;
  progress?: (value: number) => void;
  signal?: AbortSignal;
};

export type ExtractTextResult = {
  pageCount: number;
  extractedPages: number[];
  pages: PdfTextPage[];
  text: string;
  totalChars: number;
  likelyScanned: boolean;
  warnings: string[];
};

/** Extract positioned text lines and plain text using PDF.js. */
export async function extractPdfText(
  input: Uint8Array | ArrayLike<number>,
  options: ExtractTextOptions = {},
): Promise<ExtractTextResult> {
  const bytes = validatePdfBytes(input);
  const { pdf, destroy } = await openPdfWithPdfJs(bytes, { validate: false });
  try {
    const pageCount = pdf.numPages;
    assertPageCount(pageCount);
    if (options.maxPages && pageCount > options.maxPages)
      throw new PdfEngineError(
        "PDF_TOO_MANY_PAGES",
        `This tool supports up to ${options.maxPages} pages.`,
      );
    const selected = parsePageRange(options.pages ?? "all", pageCount);
    const pages: PdfTextPage[] = [];
    let totalChars = 0;
    for (const [index, pageNumber] of selected.entries()) {
      if (options.signal?.aborted)
        throw new PdfEngineError("CANCELLED", "Text extraction was cancelled.");
      const page = await pdf.getPage(pageNumber);
      const layout = await extractPageLayout(page);
      let text = layout.lines.map((line) => line.text).join("\n");
      if (options.normalizeWhitespace !== false)
        text = normalizeLineWhitespace(text);
      totalChars += text.replace(/\s/g, "").length;
      pages.push({
        page: pageNumber,
        width: layout.width,
        height: layout.height,
        text,
        lines: layout.lines,
        itemCount: layout.itemCount,
      });
      options.progress?.((index + 1) / selected.length);
      page.cleanup();
    }
    const warnings: string[] = [];
    const likelyScanned = totalChars < Math.max(1, selected.length * 5);
    if (likelyScanned)
      warnings.push(
        "Little or no embedded text was found. This PDF is probably a scanned image; run OCR PDF to create a searchable text layer.",
      );
    if (/[\uFFFD]/.test(pages.map((page) => page.text).join("\n")))
      warnings.push(
        "Some text could not be decoded cleanly (replacement characters were produced).",
      );
    const text = formatExtractedPages(pages, options.separator ?? "markers");
    return {
      pageCount,
      extractedPages: selected,
      pages,
      text,
      totalChars,
      likelyScanned,
      warnings,
    };
  } finally {
    await destroy();
  }
}

export type RenderFormat = "png" | "jpeg" | "webp";

export type RenderPagesOptions = {
  pages?: string;
  format?: RenderFormat;
  dpi?: number;
  /** Alternative to dpi: scale factor relative to 72 dpi. */
  scale?: number;
  quality?: number;
  /** CSS color used to fill behind the page. Defaults to transparent for PNG/WebP and white for JPEG. */
  background?: string;
  environment?: RenderEnvironment;
  progress?: (value: number) => void;
  signal?: AbortSignal;
  maxPages?: number;
  /** Optional mutation hook invoked after rendering and before encoding (used by redaction). */
  onCanvas?: (info: {
    context: CanvasRenderingContext2D;
    page: number;
    width: number;
    height: number;
  }) => void | Promise<void>;
};

export type RenderedPage = {
  page: number;
  width: number;
  height: number;
  dpi: number;
  scale: number;
  bytes: Uint8Array;
  format: RenderFormat;
};

/** Render selected PDF pages to raster images using PDF.js + Canvas. */
export async function renderPdfPages(
  input: Uint8Array | ArrayLike<number>,
  options: RenderPagesOptions = {},
): Promise<{
  pageCount: number;
  pages: RenderedPage[];
  format: RenderFormat;
  dpi: number;
}> {
  const bytes = validatePdfBytes(input);
  const format = options.format ?? "png";
  const dpi = options.dpi ?? Math.round((options.scale ?? 1) * 72);
  if (!Number.isFinite(dpi) || dpi < 36 || dpi > 600)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Resolution must be between 36 and 600 DPI.",
    );
  const quality = Math.max(1, Math.min(100, Number(options.quality ?? 85)));
  const scale = dpi / 72;
  const { pdf, destroy } = await openPdfWithPdfJs(bytes, { validate: false });
  try {
    const pageCount = pdf.numPages;
    assertPageCount(pageCount);
    if (options.maxPages && pageCount > options.maxPages)
      throw new PdfEngineError(
        "PDF_TOO_MANY_PAGES",
        `Rendering supports up to ${options.maxPages} pages per run.`,
      );
    const selected = parsePageRange(options.pages ?? "all", pageCount);
    const pages: RenderedPage[] = [];
    let totalPixels = 0;
    const background =
      options.background ?? (format === "jpeg" ? "#ffffff" : undefined);
    for (const [index, pageNumber] of selected.entries()) {
      if (options.signal?.aborted)
        throw new PdfEngineError("CANCELLED", "Rendering was cancelled.");
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale });
      const width = Math.max(1, Math.ceil(viewport.width));
      const height = Math.max(1, Math.ceil(viewport.height));
      if (
        width > MAX_RENDER_DIMENSION ||
        height > MAX_RENDER_DIMENSION ||
        width * height > MAX_RENDER_PIXELS
      ) {
        page.cleanup();
        throw new PdfEngineError(
          "RENDER_TOO_LARGE",
          `Page ${pageNumber} at ${dpi} DPI would be ${width}×${height} pixels, which exceeds the safe rendering limit. Lower the DPI or render fewer pages.`,
        );
      }
      totalPixels += width * height;
      if (totalPixels > MAX_RENDER_PIXELS * 12) {
        page.cleanup();
        throw new PdfEngineError(
          "RENDER_TOO_LARGE",
          "The selected pages at this resolution would use too much memory in one run. Split the page selection or lower the DPI.",
        );
      }
      const canvas = await createRenderCanvas(
        width,
        height,
        options.environment,
      );
      if (background) {
        canvas.context.save();
        canvas.context.fillStyle = background;
        canvas.context.fillRect(0, 0, width, height);
        canvas.context.restore();
      }
      const renderTask = page.render({
        canvasContext: canvas.context,
        viewport,
        canvas: canvas.rawCanvas,
        ...(background ? { background } : {}),
      } as Parameters<typeof page.render>[0]);
      await renderTask.promise;
      if (options.onCanvas)
        await options.onCanvas({
          context: canvas.context,
          page: pageNumber,
          width,
          height,
        });
      const rendered = await canvas.encode(format, quality);
      pages.push({
        page: pageNumber,
        width,
        height,
        dpi,
        scale,
        bytes: rendered,
        format,
      });
      page.cleanup();
      options.progress?.((index + 1) / selected.length);
    }
    return { pageCount, pages, format, dpi };
  } finally {
    await destroy();
  }
}

export type ExtractedImage = {
  page: number;
  index: number;
  name: string;
  width: number;
  height: number;
  format: "png" | "jpeg";
  bytes: Uint8Array;
  occurrences: number;
};

type PdfJsImageObject = {
  width?: number;
  height?: number;
  kind?: number;
  data?: Uint8Array | Uint8ClampedArray;
  /** Browsers decode photos straight to a bitmap instead of raw pixels. */
  bitmap?: CanvasImageSource;
};

function imageObjectToRgba(image: PdfJsImageObject) {
  const width = Number(image.width);
  const height = Number(image.height);
  const data = image.data;
  if (image.bitmap && typeof OffscreenCanvas !== "undefined") {
    if (width * height > 16_000_000 || width > 12_000 || height > 12_000)
      return null;
    const context = new OffscreenCanvas(width, height).getContext("2d");
    if (!context) return null;
    context.drawImage(image.bitmap, 0, 0, width, height);
    return {
      width,
      height,
      data: context.getImageData(0, 0, width, height).data,
    };
  }
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1 ||
    !data
  )
    return null;
  if (width * height > 16_000_000 || width > 12_000 || height > 12_000)
    return null;
  const rgba = new Uint8ClampedArray(width * height * 4);
  if (image.kind === 3 && data.length >= width * height * 4) {
    rgba.set(data.subarray(0, width * height * 4));
    // PDF.js may keep RGB only with alpha stored separately; if every alpha is
    // zero while RGB has content, treat as opaque.
    let hasAlpha = false;
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] !== 0) {
        hasAlpha = true;
        break;
      }
    }
    if (!hasAlpha) {
      for (let i = 3; i < rgba.length; i += 4) rgba[i] = 255;
    }
    return { width, height, data: rgba };
  }
  if (image.kind === 2 && data.length >= width * height * 3) {
    for (let i = 0, j = 0; i < width * height; i++, j += 3) {
      rgba[i * 4] = data[j]!;
      rgba[i * 4 + 1] = data[j + 1]!;
      rgba[i * 4 + 2] = data[j + 2]!;
      rgba[i * 4 + 3] = 255;
    }
    return { width, height, data: rgba };
  }
  if (image.kind === 1) {
    const rowBytes = Math.ceil(width / 8);
    if (data.length < rowBytes * height) return null;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const bit = (data[y * rowBytes + (x >> 3)]! >> (7 - (x & 7))) & 1;
        // PDF.js 1bpp image data: 1 = white? ImageMask handling differs. Use
        // conventional grayscale decoding (0 black, 1 white) then let alpha=1.
        const value = bit ? 255 : 0;
        const offset = (y * width + x) * 4;
        rgba[offset] = value;
        rgba[offset + 1] = value;
        rgba[offset + 2] = value;
        rgba[offset + 3] = 255;
      }
    }
    return { width, height, data: rgba };
  }
  return null;
}

function resolvePdfJsObject(
  page: PdfJsPage,
  key: string,
  timeoutMs = 4000,
): Promise<PdfJsImageObject | null> {
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: PdfJsImageObject | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      resolve(value);
    };
    const timer = setTimeout(() => finish(null), timeoutMs);
    try {
      // PDF.js synchronously invokes the callback when the object is cached.
      // Images shared by several pages live in the document-wide store.
      const maybe = (
        (key.startsWith("g_") ? page.commonObjs : page.objs) as unknown as {
          get: (
            name: string,
            callback?: (value: PdfJsImageObject) => void,
          ) => PdfJsImageObject | undefined;
        }
      ).get(key, (value) => finish(value ?? null));
      if (maybe && ("data" in maybe || "bitmap" in maybe)) finish(maybe);
    } catch {
      finish(null);
    }
  });
}

export type ExtractImagesOptions = {
  pages?: string;
  minWidth?: number;
  minHeight?: number;
  format?: "png" | "jpeg";
  quality?: number;
  maxImages?: number;
  progress?: (value: number) => void;
  signal?: AbortSignal;
};

/** Extract embedded raster images from PDF pages using PDF.js object inspection. */
export async function extractPdfImages(
  input: Uint8Array | ArrayLike<number>,
  options: ExtractImagesOptions = {},
): Promise<{
  pageCount: number;
  scannedPages: number[];
  images: ExtractedImage[];
  skipped: number;
  warnings: string[];
}> {
  const bytes = validatePdfBytes(input);
  const format = options.format ?? "png";
  const minWidth = Math.max(1, Math.floor(options.minWidth ?? 1));
  const minHeight = Math.max(1, Math.floor(options.minHeight ?? 1));
  const maxImages = Math.max(1, Math.min(300, options.maxImages ?? 120));
  const quality = Math.max(1, Math.min(100, Number(options.quality ?? 85)));
  const imageEngine = await import("@utilora/image-engine");
  const { pdf, pdfjs, destroy } = await openPdfWithPdfJs(bytes, {
    validate: false,
  });
  const warnings: string[] = [];
  let skipped = 0;
  try {
    const pageCount = pdf.numPages;
    assertPageCount(pageCount);
    const selected = parsePageRange(options.pages ?? "all", pageCount);
    const images: ExtractedImage[] = [];
    for (const [pageIndex, pageNumber] of selected.entries()) {
      if (options.signal?.aborted)
        throw new PdfEngineError(
          "CANCELLED",
          "Image extraction was cancelled.",
        );
      const page = await pdf.getPage(pageNumber);
      const operatorList = await page.getOperatorList();
      const seen = new Set<string>();
      const queue: { key?: string; inline?: PdfJsImageObject }[] = [];
      const paintFns = new Set<number>([
        pdfjs.OPS.paintImageXObject,
        pdfjs.OPS.paintInlineImageXObject,
        pdfjs.OPS.paintImageMaskXObject,
        pdfjs.OPS.paintImageXObjectRepeat,
      ]);
      for (let i = 0; i < operatorList.fnArray.length; i++) {
        const fn = operatorList.fnArray[i]!;
        if (!paintFns.has(fn)) continue;
        const args = operatorList.argsArray[i] as unknown[] | undefined;
        const first = args?.[0];
        if (typeof first === "string") {
          if (seen.has(first)) continue;
          seen.add(first);
          queue.push({ key: first });
        } else if (first && typeof first === "object") {
          queue.push({ inline: first as PdfJsImageObject });
        }
      }
      let pageImageIndex = 0;
      for (const entry of queue) {
        if (options.signal?.aborted)
          throw new PdfEngineError(
            "CANCELLED",
            "Image extraction was cancelled.",
          );
        const obj = entry.key
          ? await resolvePdfJsObject(page, entry.key)
          : (entry.inline ?? null);
        if (!obj) {
          skipped++;
          continue;
        }
        const width = Number(obj.width ?? 0);
        const height = Number(obj.height ?? 0);
        if (width < minWidth || height < minHeight) {
          skipped++;
          continue;
        }
        const raster = imageObjectToRgba(obj);
        if (!raster) {
          skipped++;
          warnings.push(
            `Skipped an unsupported image on page ${pageNumber} (${width}×${height}).`,
          );
          continue;
        }
        if (images.length >= maxImages) {
          warnings.push(
            `Stopped after ${maxImages} images. Extract a narrower page range for more.`,
          );
          break;
        }
        try {
          const encoded = await imageEngine.encodeImage(raster, {
            format,
            quality,
            environment: isBrowserCanvasEnvironment() ? "browser" : "node",
          });
          pageImageIndex++;
          const extension = format === "jpeg" ? "jpg" : "png";
          images.push({
            page: pageNumber,
            index: pageImageIndex,
            name: `page-${pageNumber}-image-${pageImageIndex}.${extension}`,
            width: raster.width,
            height: raster.height,
            format,
            bytes: encoded,
            occurrences: 1,
          });
        } catch {
          skipped++;
          warnings.push(
            `Could not encode an image on page ${pageNumber} (${width}×${height}).`,
          );
        }
      }
      page.cleanup();
      options.progress?.((pageIndex + 1) / selected.length);
    }
    if (!images.length && !warnings.length)
      warnings.push(
        "No extractable raster images were found in the selected pages.",
      );
    return {
      pageCount,
      scannedPages: selected,
      images,
      skipped,
      warnings: warnings.slice(0, 8),
    };
  } finally {
    await destroy();
  }
}

/** Load a PDF document for inspection without rejecting encrypted files. */
export async function getPdfPageCount(
  input: Uint8Array | ArrayLike<number>,
): Promise<number> {
  const doc = await loadPdfDocument(input);
  return doc.getPageCount();
}
