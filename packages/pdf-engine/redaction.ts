import { PdfEngineError, loadPdfDocument } from "./core.ts";
import { renderPdfPages } from "./rendering.ts";
import {
  buildPdfFromRasterPages,
  type RasterPageInput,
} from "./raster-utils.ts";
import { clamp } from "./utils.ts";

export type RedactionRegion = {
  page: number;
  /** Normalized visual coordinates (0..1), top-left origin. */
  x: number;
  y: number;
  width: number;
  height: number;
};

export function parseRedactionRegions(
  input: string | RedactionRegion[] | undefined,
  pageCount: number,
): RedactionRegion[] {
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
        "Redaction regions are not valid JSON.",
      );
    }
  }
  if (!Array.isArray(value))
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Redaction regions must be a list.",
    );
  if (value.length > 100)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "A redaction run supports up to 100 regions.",
    );
  return value.map((raw, index) => {
    if (!raw || typeof raw !== "object")
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Redaction region ${index + 1} is invalid.`,
      );
    const item = raw as Record<string, unknown>;
    const page = Number(item.page);
    const x = Number(item.x);
    const y = Number(item.y);
    const width = Number(item.width);
    const height = Number(item.height);
    if (!Number.isInteger(page) || page < 1 || page > pageCount)
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Redaction region ${index + 1} targets an invalid page.`,
      );
    if (
      ![x, y, width, height].every(Number.isFinite) ||
      width <= 0 ||
      height <= 0 ||
      x < 0 ||
      y < 0 ||
      x + width > 1.0001 ||
      y + height > 1.0001
    )
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Redaction region ${index + 1} is outside the page.`,
      );
    return {
      page,
      x: clamp(x, 0, 1),
      y: clamp(y, 0, 1),
      width: Math.min(width, 1 - x),
      height: Math.min(height, 1 - y),
    };
  });
}

export type RedactOptions = {
  dpi?: number;
  format?: "png" | "jpeg";
  quality?: number;
  progress?: (value: number) => void;
  signal?: AbortSignal;
};

/**
 * Permanently remove content in selected regions by rasterizing every page with
 * the regions painted black and rebuilding a clean PDF without text, metadata,
 * annotations, forms, attachments or hidden layers.
 */
export async function redactPdf(
  input: Uint8Array | ArrayLike<number>,
  regionsInput: string | RedactionRegion[],
  options: RedactOptions = {},
) {
  const original = input instanceof Uint8Array ? input : Uint8Array.from(input);
  const doc = await loadPdfDocument(original);
  const pageCount = doc.getPageCount();
  const regions = parseRedactionRegions(regionsInput, pageCount);
  if (!regions.length)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Draw at least one redaction region before redacting.",
    );
  const dpi = clamp(Number(options.dpi ?? 150), 96, 300);
  const format = options.format === "jpeg" ? "jpeg" : "png";
  const quality = clamp(Number(options.quality ?? 85), 40, 100);
  const byPage = new Map<number, RedactionRegion[]>();
  for (const region of regions) {
    const list = byPage.get(region.page) ?? [];
    list.push(region);
    byPage.set(region.page, list);
  }
  const rendered = await renderPdfPages(original, {
    pages: "all",
    format,
    dpi,
    quality,
    background: "#ffffff",
    progress: (value) => options.progress?.(value * 0.85),
    signal: options.signal,
    onCanvas: ({ context, page, width, height }) => {
      const list = byPage.get(page);
      if (!list) return;
      context.save();
      context.fillStyle = "#000000";
      for (const region of list) {
        const x = Math.floor(region.x * width);
        const y = Math.floor(region.y * height);
        const w = Math.ceil(region.width * width);
        const h = Math.ceil(region.height * height);
        // Slightly expand to cover anti-aliased edge pixels.
        const pad = 1;
        context.fillRect(
          Math.max(0, x - pad),
          Math.max(0, y - pad),
          Math.min(width - x + pad, w + pad * 2),
          Math.min(height - y + pad, h + pad * 2),
        );
      }
      context.restore();
    },
  });
  const rasterPages: RasterPageInput[] = rendered.pages.map((page) => ({
    widthPt: Math.round((page.width / (dpi / 72)) * 100) / 100,
    heightPt: Math.round((page.height / (dpi / 72)) * 100) / 100,
    bytes: page.bytes,
    format: page.format === "png" ? "png" : "jpeg",
  }));
  const bytes = await buildPdfFromRasterPages(rasterPages, {
    stripMetadata: true,
  });
  options.progress?.(1);
  return {
    bytes,
    pageCount: rendered.pageCount,
    redactedPages: [...byPage.keys()].sort((a, b) => a - b),
    regionCount: regions.length,
    rasterized: true,
    textLayerPreserved: false,
    originalSize: original.length,
    resultSize: bytes.length,
    warnings: [
      "Secure reconstruction: every page was re-rendered at " +
        dpi +
        " DPI with the selected regions painted black, then a new PDF was written with no text layer, metadata, annotations, forms, attachments, scripts or hidden layers from the original.",
      "Because the output is image-only, text is no longer searchable or selectable. Keep the original file only if you are authorized to retain the unredacted content.",
    ],
  };
}
