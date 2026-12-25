import { PdfEngineError } from "./core.ts";
import type { PdfPageInfo } from "./pages.ts";

export {
  PDF_ENGINE_VERSION,
  MAX_PDF_BYTES,
  MAX_PAGES,
  PdfEngineError,
  loadPdfLib,
  loadPdfDocument,
  validatePdfBytes,
  serializePdf,
  containsEncryptionMarker,
  pdfHeaderVersion,
  normalizeRotation,
} from "./core.ts";

export {
  parsePageRange,
  parsePageList,
  parsePageGroups,
  parsePagePlan,
  applyPagePlan,
  extractPdfPages,
  rotatePdfPages,
  reorderPdfPages,
  deletePdfPages,
  reversePdfPages,
  duplicatePdfPages,
  insertPdfPages,
  splitPdf,
  planSplitGroups,
  splitFilename,
  mergePdfs,
  cropPdfPages,
  resizePdfPages,
  PAGE_SIZE_PRESETS,
  pagesToPlan,
} from "./pages.ts";
export type {
  PdfPageInfo,
  PdfOperationResult,
  PagePlanItem,
  PdfSource,
  SplitMode,
  SplitOptions,
  CropOptions,
  ResizeOptions,
  InsertPagesOptions,
} from "./pages.ts";

export {
  loadPdfJs,
  openPdfWithPdfJs,
  extractPdfText,
  renderPdfPages,
  extractPdfImages,
  formatExtractedPages,
  canRenderPdf,
} from "./rendering.ts";
export type {
  ExtractTextOptions,
  ExtractTextResult,
  PdfTextPage,
  PdfTextLine,
  RenderFormat,
  RenderPagesOptions,
  RenderedPage,
  ExtractedImage,
  ExtractImagesOptions,
} from "./rendering.ts";

export {
  textToPdf,
  htmlToPdf,
  createPdf,
  FONT_OPTIONS,
  resolvePageSize,
} from "./creation.ts";
export type {
  TextToPdfOptions,
  TextToPdfResult,
  HtmlToPdfOptions,
  HtmlToPdfResult,
  FontOption,
  PageSizeOption,
} from "./creation.ts";

export {
  imagesToPdf,
  sanitizeSvgForPdf,
  parseSvgDimensions,
} from "./images-to-pdf.ts";
export type { ImagesToPdfOptions, ImageSource } from "./images-to-pdf.ts";

export {
  addPageNumbers,
  addWatermark,
  addHeaderFooter,
  formatPageNumber,
  OVERLAY_POSITIONS,
} from "./overlays.ts";
export type {
  PageNumbersOptions,
  WatermarkOptions,
  HeaderFooterOptions,
  OverlayPosition,
} from "./overlays.ts";

export {
  editPdfMetadata,
  editPdf,
  addAnnotations,
  signPdf,
  inspectPdfForm,
  fillPdfForm,
  flattenPdf,
  parseEditorElements,
  parseAnnotations,
  parseSignaturePlacements,
  countSignatureFields,
} from "./editing.ts";
export type {
  MetadataFields,
  EditorElement,
  PdfAnnotation,
  SignaturePlacement,
  PdfFormFieldInfo,
  FormValues,
} from "./editing.ts";

export { protectPdf, unlockPdf } from "./encryption.ts";
export type { ProtectOptions } from "./encryption.ts";

export { compressPdf, compressPdfToTargetSize } from "./compression.ts";
export type {
  CompressOptions,
  CompressionResult,
  CompressionPreset,
  CompressToTargetOptions,
  TargetSizeAttempt,
} from "./compression.ts";

export { redactPdf, parseRedactionRegions } from "./redaction.ts";
export type { RedactionRegion, RedactOptions } from "./redaction.ts";

export { ocrPdf, OCR_LANGUAGES, parseTesseractTsv } from "./ocr.ts";
export type {
  OcrOptions,
  OcrPageResult,
  OcrAssets,
  OcrLanguage,
} from "./ocr.ts";

export {
  pdfToWord,
  pdfToExcel,
  pdfToPowerPoint,
  OFFICE_TO_PDF_STATUS,
} from "./office.ts";

export {
  inspectPdf,
  inspectPdfDocument,
  formatPageDimensions,
} from "./inspection.ts";
export type {
  PdfInspection,
  LegacyPdfPageInfo,
  PdfInspectedPage,
  PdfDocumentInfo,
} from "./inspection.ts";

export { repairPdf } from "./repair.ts";

export { comparePdfs } from "./comparison.ts";
export type {
  CompareOptions,
  ComparePage,
  CompareFieldChange,
  CompareDiffImage,
} from "./comparison.ts";

export const PDF_ENGINE_CAPABILITIES = {
  version: "3.0.0",
  libraries: [
    "@cantoo/pdf-lib 2.11.1 (MIT) — structural editing, creation, forms, encryption/decryption, SVG drawing, attachments",
    "pdfjs-dist 6.5.438 (Apache-2.0) — rendering, positioned text extraction, image extraction, page inspection",
    "tesseract.js 7.0.0 + tesseract.js-core (Apache-2.0) — local OCR with installed tessdata_fast language models",
    "utif 3.1.0 (MIT) — TIFF decoding",
    "docx 9.18.0 (MIT), xlsx 0.18.5 (Apache-2.0), pptxgenjs 4.0.1 (MIT) — editable Office reconstruction",
    "@napi-rs/canvas 1.2.1 (MIT) — Node/CLI rendering via PDF.js (dynamically loaded, skipped in browsers/Workers)",
  ],
  supported: [
    "merge",
    "split",
    "extract-pages",
    "delete-pages",
    "reorder-pages",
    "rotate",
    "reverse-pages",
    "duplicate-pages",
    "insert-pages",
    "crop-boundaries",
    "resize-pages",
    "organize-plan",
    "images-to-pdf-jpeg-png-webp-tiff-svg",
    "text-to-pdf",
    "safe-html-to-pdf-subset",
    "pdf-to-images-jpg-png-webp",
    "pdf-to-text",
    "pdf-to-word-editable-text",
    "pdf-to-excel-table-reconstruction",
    "pdf-to-powerpoint-text-boxes",
    "extract-images",
    "edit-overlays",
    "page-numbers",
    "watermarks-text-image",
    "headers-footers",
    "annotations-objects-and-flatten",
    "visual-signatures",
    "acroform-inspection-and-fill",
    "flatten-forms-and-appearance-annotations",
    "secure-rasterized-redaction",
    "metadata-edit",
    "jpeg/flate-image-compression",
    "bounded-target-size-compression",
    "aes-256-aes-128-encryption",
    "authorized-decryption",
    "ocr-english-searchable-pdf",
    "repair-truncated-xref-trailer",
    "inspect-metadata-forms-annots-fonts-images-signatures-attachments",
    "compare-metadata-text-visual",
  ],
  deferred: [
    "heic-to-pdf (HEIC/HEIF decoder not bundled; licensing review pending)",
    "word-to-pdf (requires isolated LibreOffice/OnlyOffice conversion service)",
    "excel-to-pdf (requires isolated LibreOffice/OnlyOffice conversion service)",
    "powerpoint-to-pdf (requires isolated LibreOffice/OnlyOffice conversion service)",
    "complex-script-text-shaping-in-pdf-overlays",
    "certificate-based-digital-signatures",
    "ocr-rotation-correction-osd",
    "ocr-languages-beyond-installed-english-model",
  ],
  notes: [
    "Encrypted PDFs are rejected by content tools unless the authorized password is supplied to Unlock PDF.",
    "Redaction and destructive compression rasterize pages; their trade-offs are reported explicitly.",
    "Node/CLI rendering uses @napi-rs/canvas via a dynamic import that is ignored by browser bundlers.",
    "Cloudflare Workers cannot run Canvas rendering, Office reconstruction or OCR model decoding; those workloads stay local browser/Node unless a dedicated service is configured.",
  ],
} as const;

export type PdfRenderAdapter = {
  renderPage(
    bytes: Uint8Array,
    page: number,
    options: { scale?: number; signal?: AbortSignal },
  ): Promise<{
    width: number;
    height: number;
    data: Uint8Array | Uint8ClampedArray;
  }>;
};

/** Render a page through a custom adapter (kept for Phase 2 compatibility). */
export async function renderPdfPage(
  adapter: PdfRenderAdapter,
  bytes: Uint8Array,
  page: number,
  options: { scale?: number; signal?: AbortSignal } = {},
) {
  const { openPdfWithPdfJs } = await import("./rendering.ts");
  const { validatePdfBytes } = await import("./core.ts");
  const { pdf, destroy } = await openPdfWithPdfJs(validatePdfBytes(bytes), {
    validate: false,
  });
  try {
    const pageCount = pdf.numPages;
    if (!Number.isInteger(page) || page < 1 || page > pageCount)
      throw new PdfEngineError(
        "INVALID_PAGE_RANGE",
        `Page must be between 1 and ${pageCount}.`,
      );
    return adapter.renderPage(bytes, page, options);
  } finally {
    await destroy();
  }
}

export function pdfPageLabel(page: PdfPageInfo) {
  return `Page ${page.page} · ${Math.round(page.width)} × ${Math.round(page.height)} pt${
    page.rotation ? ` · ${page.rotation}°` : ""
  }`;
}
