// eslint-disable-next-line @typescript-eslint/triple-slash-reference
/// <reference path="./utif.d.ts" />
import { detectFileFormat, toUint8Array } from "@utilora/file-core";
import { PdfEngineError, loadPdfLib, serializePdf } from "./core.ts";
import { PAGE_SIZE_PRESETS } from "./pages.ts";
import { parseHexColor, winAnsiSafe } from "./utils.ts";

export type ImageSource = {
  name?: string;
  bytes: Uint8Array | ArrayLike<number>;
};

export type ImagesToPdfOptions = {
  pageSize?: keyof typeof PAGE_SIZE_PRESETS | "custom";
  width?: number;
  height?: number;
  orientation?: "portrait" | "landscape" | "auto";
  margin?: number;
  fit?: "contain" | "cover" | "stretch";
  align?:
    | "center"
    | "top-left"
    | "top"
    | "top-right"
    | "left"
    | "right"
    | "bottom-left"
    | "bottom"
    | "bottom-right";
  quality?: number;
  background?: string;
  imagesPerPage?: 1 | 2 | 4;
  title?: string;
  author?: string;
  progress?: (value: number) => void;
  signal?: AbortSignal;
};

type DecodedImage =
  | {
      kind: "embedded";
      format: "png" | "jpeg";
      bytes: Uint8Array;
      width: number;
      height: number;
      sourceName: string;
    }
  | {
      kind: "svg";
      svg: string;
      width: number;
      height: number;
      sourceName: string;
    };

const SVG_MAX_BYTES = 2 * 1024 * 1024;

export function sanitizeSvgForPdf(input: string): string {
  if (input.length > SVG_MAX_BYTES)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "SVG input is limited to 2 MB for safe conversion.",
    );
  const svg = input.trim();
  if (!/<svg[\s>]/i.test(svg))
    throw new PdfEngineError("INVALID_INPUT", "File is not an SVG document.");
  const lower = svg.toLowerCase();
  const forbidden: [RegExp, string][] = [
    [/<\s*script\b/i, "script elements"],
    [/<\s*foreignobject\b/i, "foreignObject elements"],
    [/<\s*(iframe|object|embed|audio|video)\b/i, "embedded active content"],
    [/<\s*!doctype|<\s*!entity/i, "DOCTYPE or ENTITY declarations"],
    [/\son[a-z]+\s*=/i, "inline event handlers"],
    [/javascript\s*:/i, "javascript URLs"],
    [/@import|url\s*\(/i, "CSS @import or url() references"],
    [/expression\s*\(|behavior\s*:/i, "active CSS expressions"],
  ];
  for (const [pattern, label] of forbidden) {
    if (pattern.test(svg))
      throw new PdfEngineError(
        "UNSAFE_SVG",
        `This SVG contains ${label} and was blocked for safety. Remove active content and try again.`,
      );
  }
  // Reject external resource references while allowing internal fragment ids and
  // embedded raster data URLs (sanitized further by the SVG renderer).
  const hrefPattern = /\b(?:xlink:)?href\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  let match: RegExpExecArray | null;
  while ((match = hrefPattern.exec(svg))) {
    const target = (match[1] ?? match[2] ?? "").trim();
    if (!target || target.startsWith("#")) continue;
    if (
      /^data:image\/(png|jpeg|jpg|webp|gif);base64,[a-z0-9+/=\s]+$/i.test(
        target,
      )
    )
      continue;
    throw new PdfEngineError(
      "UNSAFE_SVG",
      "External or unsupported SVG resource references are blocked. Embed images as data:image URLs or remove the reference.",
    );
  }
  void lower;
  return svg;
}

export function parseSvgDimensions(svg: string): {
  width: number;
  height: number;
} {
  const root = /<svg\b[^>]*>/i.exec(svg)?.[0] ?? "";
  const widthAttr = /\bwidth\s*=\s*["']\s*([\d.]+)/i.exec(root);
  const heightAttr = /\bheight\s*=\s*["']\s*([\d.]+)/i.exec(root);
  const viewBox =
    /\bviewBox\s*=\s*["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)/i.exec(
      root,
    );
  let width = widthAttr ? Number(widthAttr[1]) : 0;
  let height = heightAttr ? Number(heightAttr[1]) : 0;
  if ((!width || !height) && viewBox) {
    width = width || Number(viewBox[1]);
    height = height || Number(viewBox[2]);
  }
  if (!width || !height) {
    width = 300;
    height = 150;
  }
  const max = 14400;
  if (width > max || height > max)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "SVG dimensions are too large to place on a PDF page.",
    );
  return { width, height };
}

type TiffModule = {
  decode: (buffer: ArrayBuffer) => Record<string, unknown>[];
  decodeImage: (
    buffer: ArrayBuffer,
    ifd: Record<string, unknown>,
    ifds: Record<string, unknown>[],
  ) => void;
  toRGBA8: (ifd: Record<string, unknown>) => Uint8Array;
};

async function loadUtif(): Promise<TiffModule> {
  const mod = (await import("utif")) as unknown as
    TiffModule | { default: TiffModule };
  const resolved =
    "decode" in mod ? mod : (mod as { default: TiffModule }).default;
  if (!resolved || typeof resolved.decode !== "function")
    throw new PdfEngineError(
      "DECODER_UNAVAILABLE",
      "The TIFF decoder could not be loaded.",
    );
  return resolved;
}

async function rgbBackground(
  value: string | undefined,
): Promise<[number, number, number]> {
  const parsed = parseHexColor(
    value && value !== "transparent" ? value : "#ffffff",
    {
      r: 1,
      g: 1,
      b: 1,
    },
  );
  return [parsed.r * 255, parsed.g * 255, parsed.b * 255];
}

async function decodeSingleImage(
  bytes: Uint8Array,
  name: string,
  options: { quality: number; background: string | undefined },
): Promise<DecodedImage[]> {
  const detected = detectFileFormat({ bytes, name });
  const imageEngine = await import("@utilora/image-engine");
  const format = detected.format;
  if (format === "svg") {
    const svg = sanitizeSvgForPdf(new TextDecoder("utf-8").decode(bytes));
    const size = parseSvgDimensions(svg);
    return [
      {
        kind: "svg",
        svg,
        width: size.width,
        height: size.height,
        sourceName: name,
      },
    ];
  }
  if (format === "heic" || format === "heif") {
    throw new PdfEngineError(
      "UNSUPPORTED_FORMAT",
      "HEIC/HEIF decoding is not enabled in this build. Convert the image to JPG, PNG or WebP first (see docs/PDF_CONVERSION.md).",
    );
  }
  if (format === "tiff") {
    const utif = await loadUtif();
    const buffer = bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.byteLength,
    ) as ArrayBuffer;
    const ifds = utif.decode(buffer);
    if (!ifds.length)
      throw new PdfEngineError("INVALID_IMAGE", "TIFF contains no pages.");
    if (ifds.length > 50)
      throw new PdfEngineError(
        "INVALID_IMAGE",
        "TIFF files are limited to 50 pages.",
      );
    const background = await rgbBackground(options.background);
    const results: DecodedImage[] = [];
    for (const ifd of ifds) {
      utif.decodeImage(buffer, ifd, ifds);
      const rgba = utif.toRGBA8(ifd);
      const width = Number(ifd.width ?? 0);
      const height = Number(ifd.height ?? 0);
      // UTIF stores dimensions in width/height after decodeImage in most builds.
      const resolvedWidth = width || Math.round(Math.sqrt(rgba.length / 4));
      const resolvedHeight =
        height || Math.round(rgba.length / 4 / resolvedWidth);
      if (
        !(resolvedWidth > 0 && resolvedHeight > 0) ||
        rgba.length < resolvedWidth * resolvedHeight * 4
      )
        throw new PdfEngineError(
          "INVALID_IMAGE",
          "A TIFF page could not be decoded.",
        );
      if (resolvedWidth * resolvedHeight > 16_000_000)
        throw new PdfEngineError(
          "INVALID_IMAGE",
          "A TIFF page exceeds the 16 megapixel processing limit.",
        );
      const raster = {
        width: resolvedWidth,
        height: resolvedHeight,
        data: new Uint8ClampedArray(
          rgba.buffer,
          rgba.byteOffset,
          resolvedWidth * resolvedHeight * 4,
        ),
      };
      const hasAlpha = (() => {
        for (let i = 3; i < raster.data.length; i += 4)
          if (raster.data[i] !== 255) return true;
        return false;
      })();
      const targetFormat =
        hasAlpha && options.background === "transparent" ? "png" : "jpeg";
      const prepared =
        targetFormat === "jpeg"
          ? imageEngine.flattenAlpha(
              raster,
              background[0],
              background[1],
              background[2],
            )
          : raster;
      const encoded = await imageEngine.encodeImage(prepared, {
        format: targetFormat,
        quality: options.quality,
      });
      results.push({
        kind: "embedded",
        format: targetFormat,
        bytes: encoded,
        width: resolvedWidth,
        height: resolvedHeight,
        sourceName: name,
      });
    }
    return results;
  }
  if (format === "png") {
    const info = imageEngine.inspectImage(bytes);
    return [
      {
        kind: "embedded",
        format: "png",
        bytes,
        width: info.width,
        height: info.height,
        sourceName: name,
      },
    ];
  }
  if (format === "jpeg") {
    const raster = await imageEngine.decodeImage(bytes);
    const background = await rgbBackground(options.background);
    const flattened = imageEngine.flattenAlpha(
      raster,
      background[0],
      background[1],
      background[2],
    );
    const encoded = await imageEngine.encodeImage(flattened, {
      format: "jpeg",
      quality: options.quality,
    });
    return [
      {
        kind: "embedded",
        format: "jpeg",
        bytes: encoded,
        width: raster.width,
        height: raster.height,
        sourceName: name,
      },
    ];
  }
  if (
    format === "webp" ||
    format === "gif" ||
    format === "bmp" ||
    format === "avif"
  ) {
    try {
      let raster;
      try {
        raster = await imageEngine.decodeImage(bytes);
      } catch (decodeError) {
        if (typeof window !== "undefined") throw decodeError;
        // Node/CLI fallback: decode via @napi-rs/canvas (Skia) when available.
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
        const mod = (await import(/* webpackIgnore: true */ moduleName)) as {
          createCanvas?: (
            w: number,
            h: number,
          ) => {
            getContext: (type: "2d") => CanvasRenderingContext2D;
          };
          loadImage?: (data: Uint8Array) => Promise<{
            width: number;
            height: number;
          }>;
          default?: {
            createCanvas: (
              w: number,
              h: number,
            ) => {
              getContext: (type: "2d") => CanvasRenderingContext2D;
            };
            loadImage: (
              data: Uint8Array,
            ) => Promise<{ width: number; height: number }>;
          };
        };
        const resolved = mod.createCanvas ? mod : mod.default;
        if (!resolved?.createCanvas || !resolved.loadImage) throw decodeError;
        const image = await resolved.loadImage(bytes);
        if (image.width * image.height > 16_000_000)
          throw new PdfEngineError(
            "INVALID_IMAGE",
            "Image exceeds the 16 megapixel limit.",
          );
        const canvas = resolved.createCanvas(image.width, image.height);
        const context = canvas.getContext("2d");
        context.drawImage(image as unknown as CanvasImageSource, 0, 0);
        const imageData = context.getImageData(0, 0, image.width, image.height);
        raster = {
          width: image.width,
          height: image.height,
          data: new Uint8ClampedArray(imageData.data),
        };
      }
      const background = await rgbBackground(options.background);
      const hasAlpha = (() => {
        for (let i = 3; i < raster.data.length; i += 4)
          if (raster.data[i] !== 255) return true;
        return false;
      })();
      const targetFormat =
        hasAlpha && options.background === "transparent" ? "png" : "jpeg";
      const prepared =
        targetFormat === "jpeg"
          ? imageEngine.flattenAlpha(
              raster,
              background[0],
              background[1],
              background[2],
            )
          : raster;
      const encoded = await imageEngine.encodeImage(prepared, {
        format: targetFormat,
        quality: options.quality,
      });
      return [
        {
          kind: "embedded",
          format: targetFormat,
          bytes: encoded,
          width: raster.width,
          height: raster.height,
          sourceName: name,
        },
      ];
    } catch (error) {
      if (format === "webp" && typeof window === "undefined")
        throw new PdfEngineError(
          "DECODER_UNAVAILABLE",
          "WebP decoding in Node/CLI is not available without a browser canvas. Open this tool in a browser or convert the image to JPG/PNG first.",
        );
      throw new PdfEngineError(
        "INVALID_IMAGE",
        error instanceof Error
          ? `Image could not be decoded: ${error.message}`
          : "Image could not be decoded.",
      );
    }
  }
  throw new PdfEngineError(
    "UNSUPPORTED_FORMAT",
    `Unsupported image format “${detected.format}”. Supported formats: JPEG, PNG, WebP (browser), TIFF and sanitized SVG.`,
  );
}

function alignOffset(
  align: ImagesToPdfOptions["align"],
  freeX: number,
  freeY: number,
): { dx: number; dy: number } {
  let dx = freeX / 2;
  let dy = freeY / 2;
  if (!align || align === "center") return { dx, dy };
  if (align.includes("left")) dx = 0;
  if (align.includes("right")) dx = freeX;
  if (align.startsWith("top")) dy = 0;
  if (align.startsWith("bottom")) dy = freeY;
  return { dx, dy };
}

/** Shared image-to-PDF engine supporting JPEG, PNG, WebP (browser), TIFF and sanitized SVG. */
export async function imagesToPdf(
  images: ImageSource[],
  options: ImagesToPdfOptions = {},
): Promise<{
  bytes: Uint8Array;
  pageCount: number;
  imageCount: number;
  originalSize: number;
  resultSize: number;
  filesProcessed: number;
  warnings: string[];
}> {
  if (!images.length)
    throw new PdfEngineError("INVALID_INPUT", "Add at least one image.");
  if (images.length > 100)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Add at most 100 images per PDF.",
    );
  const quality = Math.max(1, Math.min(100, Number(options.quality ?? 85)));
  const margin = Number(options.margin ?? 24);
  if (!Number.isFinite(margin) || margin < 0 || margin > 300)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Margin must be between 0 and 300 points.",
    );
  const perPage = options.imagesPerPage ?? 1;
  if (![1, 2, 4].includes(perPage))
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Images per page must be 1, 2 or 4.",
    );
  const fit = options.fit ?? "contain";
  const background =
    options.background === "transparent"
      ? undefined
      : (options.background ?? "#ffffff");
  const warnings: string[] = [];
  let originalSize = 0;
  const decoded: DecodedImage[] = [];
  for (const [index, image] of images.entries()) {
    if (options.signal?.aborted)
      throw new PdfEngineError("CANCELLED", "Image import was cancelled.");
    const bytes = toUint8Array(image.bytes);
    originalSize += bytes.length;
    const name = image.name || `image-${index + 1}`;
    try {
      const items = await decodeSingleImage(bytes, name, {
        quality,
        background: options.background,
      });
      decoded.push(...items);
    } catch (error) {
      if (error instanceof PdfEngineError) throw error;
      throw new PdfEngineError(
        "INVALID_IMAGE",
        `“${name}” could not be converted: ${error instanceof Error ? error.message : "unsupported image"}.`,
      );
    }
    options.progress?.(0.05 + (0.35 * (index + 1)) / images.length);
  }
  if (decoded.length > 180)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "The images would create more than 180 content items. Split them into smaller batches.",
    );
  const lib = await loadPdfLib();
  const { PDFDocument, rgb } = lib;
  const doc = await PDFDocument.create();
  if (options.title) doc.setTitle(String(options.title).slice(0, 200));
  if (options.author) doc.setAuthor(String(options.author).slice(0, 200));
  doc.setCreator("Utilora PDF Engine");
  doc.setProducer("Utilora PDF Engine");
  const preset =
    options.pageSize && options.pageSize !== "custom"
      ? PAGE_SIZE_PRESETS[options.pageSize]
      : undefined;
  const customWidth = Number(options.width);
  const customHeight = Number(options.height);
  if (options.pageSize === "custom" && !(customWidth > 36 && customHeight > 36))
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Enter custom page dimensions greater than 36 points.",
    );
  const baseWidth =
    preset?.width ??
    (options.pageSize === "custom" ? customWidth : PAGE_SIZE_PRESETS.a4!.width);
  const baseHeight =
    preset?.height ??
    (options.pageSize === "custom"
      ? customHeight
      : PAGE_SIZE_PRESETS.a4!.height);
  if (
    !(baseWidth > 0 && baseHeight > 0) ||
    baseWidth > 14400 ||
    baseHeight > 14400
  )
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Page dimensions are out of range.",
    );
  const bgColor = background
    ? parseHexColor(background, { r: 1, g: 1, b: 1 })
    : null;
  const pageCount = Math.ceil(decoded.length / perPage);
  for (let pageIndex = 0; pageIndex < pageCount; pageIndex++) {
    if (options.signal?.aborted)
      throw new PdfEngineError("CANCELLED", "Image import was cancelled.");
    const batch = decoded.slice(pageIndex * perPage, (pageIndex + 1) * perPage);
    let pageWidth = baseWidth;
    let pageHeight = baseHeight;
    const orientation = options.orientation ?? "auto";
    if (orientation === "landscape" && pageWidth < pageHeight)
      [pageWidth, pageHeight] = [pageHeight, pageWidth];
    if (orientation === "portrait" && pageWidth > pageHeight)
      [pageWidth, pageHeight] = [pageHeight, pageWidth];
    if (orientation === "auto" && batch[0]) {
      const landscape = batch[0].width > batch[0].height;
      const short = Math.min(baseWidth, baseHeight);
      const long = Math.max(baseWidth, baseHeight);
      [pageWidth, pageHeight] = landscape ? [long, short] : [short, long];
    }
    if (margin * 2 >= Math.min(pageWidth, pageHeight))
      throw new PdfEngineError(
        "INVALID_INPUT",
        "Margin is too large for the selected page size.",
      );
    const page = doc.addPage([pageWidth, pageHeight]);
    if (bgColor)
      page.drawRectangle({
        x: 0,
        y: 0,
        width: pageWidth,
        height: pageHeight,
        color: rgb(bgColor.r, bgColor.g, bgColor.b),
      });
    const landscapePage = pageWidth > pageHeight;
    const rows = perPage === 1 ? 1 : perPage === 4 ? 2 : landscapePage ? 1 : 2;
    const cols = perPage === 1 ? 1 : perPage === 4 ? 2 : landscapePage ? 2 : 1;
    const gap = perPage === 1 ? 0 : 10;
    const cellWidth = (pageWidth - margin * 2 - gap * (cols - 1)) / cols;
    const cellHeight = (pageHeight - margin * 2 - gap * (rows - 1)) / rows;
    for (const [itemIndex, item] of batch.entries()) {
      const row = Math.floor(itemIndex / cols);
      const col = itemIndex % cols;
      const cellX = margin + col * (cellWidth + gap);
      // Grid rows are laid out top-to-bottom.
      const cellTop = pageHeight - margin - row * (cellHeight + gap);
      const cellY = cellTop - cellHeight;
      if (fit === "stretch") {
        const scaleX = cellWidth / item.width;
        const scaleY = cellHeight / item.height;
        const drawWidth = cellWidth;
        const drawHeight = cellHeight;
        void scaleX;
        void scaleY;
        const x = cellX;
        const y = cellY;
        if (item.kind === "svg") {
          const embedded = await doc.embedSvg(item.svg);
          page.drawSvg(embedded, {
            x,
            y,
            width: drawWidth,
            height: drawHeight,
          });
        } else {
          const image =
            item.format === "png"
              ? await doc.embedPng(item.bytes)
              : await doc.embedJpg(item.bytes);
          page.drawImage(image, { x, y, width: drawWidth, height: drawHeight });
        }
        continue;
      }
      const scale = Math.min(cellWidth / item.width, cellHeight / item.height);
      const drawWidth =
        fit === "cover"
          ? Math.max(cellWidth, item.width * (cellHeight / item.height))
          : item.width * scale;
      const drawHeight =
        fit === "cover"
          ? Math.max(cellHeight, item.height * (cellWidth / item.width))
          : item.height * scale;
      const freeX = cellWidth - drawWidth;
      const freeY = cellHeight - drawHeight;
      const { dx, dy } = alignOffset(options.align, freeX, freeY);
      const x = cellX + dx;
      const y = cellY + dy;
      // "Cover" fills the cell, so anything past its edge is cut off.
      if (fit === "cover")
        page.pushOperators(
          lib.pushGraphicsState(),
          lib.rectangle(cellX, cellY, cellWidth, cellHeight),
          lib.clip(),
          lib.endPath(),
        );
      if (item.kind === "svg") {
        const embedded = await doc.embedSvg(item.svg);
        page.drawSvg(embedded, { x, y, width: drawWidth, height: drawHeight });
      } else {
        const image =
          item.format === "png"
            ? await doc.embedPng(item.bytes)
            : await doc.embedJpg(item.bytes);
        page.drawImage(image, { x, y, width: drawWidth, height: drawHeight });
      }
      if (fit === "cover") page.pushOperators(lib.popGraphicsState());
    }
    options.progress?.(0.4 + (0.5 * (pageIndex + 1)) / pageCount);
  }
  if (decoded.some((item) => item.kind === "svg"))
    warnings.push(
      "SVG pages are embedded as vector graphics after removing active content and external references.",
    );
  const bytes = await serializePdf(doc);
  options.progress?.(1);
  return {
    bytes,
    pageCount,
    imageCount: decoded.length,
    originalSize,
    resultSize: bytes.length,
    filesProcessed: images.length,
    warnings: warnings.slice(0, 5),
  };
}

export function formatLabelForImage(bytes: Uint8Array, name?: string) {
  return detectFileFormat({ bytes: toUint8Array(bytes), name }).format;
}

export { winAnsiSafe };
