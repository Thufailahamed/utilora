import {
  MAX_PAGES,
  PdfEngineError,
  containsEncryptionMarker,
  loadPdfDocument,
  loadPdfLib,
  metadataString,
  normalizeRotation,
  pdfHeaderVersion,
  validatePdfBytes,
  toUint8Array,
  type PdfDocumentType,
} from "./core.ts";
import { inspectPdfForm } from "./editing.ts";

export type LegacyPdfPageInfo = {
  page: number;
  width: number;
  height: number;
  rotation: number;
};

export type PdfInspection = {
  pageCount: number;
  title: string | null;
  author: string | null;
  subject: string | null;
  keywords: string[] | null;
  creator: string | null;
  producer: string | null;
  creationDate: string | null;
  modificationDate: string | null;
  pages: LegacyPdfPageInfo[];
  size: number;
  encrypted: false;
};

/** Phase 2-compatible inspector (rejects encrypted PDFs). */
export async function inspectPdf(
  input: Uint8Array | ArrayLike<number>,
  options: { progress?: (value: number) => void } = {},
): Promise<PdfInspection> {
  const bytes = toUint8Array(input);
  const doc = await loadPdfDocument(bytes);
  const pages = doc.getPages();
  if (pages.length > MAX_PAGES)
    throw new PdfEngineError(
      "PDF_TOO_MANY_PAGES",
      "PDF has more pages than this engine supports.",
    );
  const info: LegacyPdfPageInfo[] = [];
  for (const [index, page] of pages.entries()) {
    const size = page.getSize();
    const rotation = page.getRotation().angle;
    info.push({
      page: index + 1,
      width: Math.round(size.width * 100) / 100,
      height: Math.round(size.height * 100) / 100,
      rotation: normalizeRotation(rotation),
    });
    if (
      options.progress &&
      (index % Math.max(1, Math.floor(pages.length / 20)) === 0 ||
        index === pages.length - 1)
    )
      options.progress((index + 1) / pages.length);
  }
  const keywordsText = metadataString(doc, () => doc.getKeywords());
  return {
    pageCount: pages.length,
    title: metadataString(doc, () => doc.getTitle()),
    author: metadataString(doc, () => doc.getAuthor()),
    subject: metadataString(doc, () => doc.getSubject()),
    keywords: keywordsText
      ? keywordsText
          .split(/[,;]\s*|\s+/)
          .map((item) => item.trim())
          .filter(Boolean)
      : null,
    creator: metadataString(doc, () => doc.getCreator()),
    producer: metadataString(doc, () => doc.getProducer()),
    creationDate: metadataString(doc, () =>
      doc.getCreationDate()?.toISOString(),
    ),
    modificationDate: metadataString(doc, () =>
      doc.getModificationDate()?.toISOString(),
    ),
    pages: info,
    size: bytes.length,
    encrypted: false,
  };
}

export type PdfInspectedPage = {
  page: number;
  width: number;
  height: number;
  rotation: number;
  orientation: "portrait" | "landscape" | "square";
};

export type PdfDocumentInfo = {
  filename: string | null;
  size: number;
  version: string | null;
  pageCount: number;
  pages: PdfInspectedPage[];
  distinctPageSizes: string[];
  title: string | null;
  author: string | null;
  subject: string | null;
  keywords: string[] | null;
  creator: string | null;
  producer: string | null;
  creationDate: string | null;
  modificationDate: string | null;
  encrypted: boolean;
  hasForms: boolean;
  formFieldCount: number;
  isXfa: boolean;
  annotationCount: number;
  annotationTypes: Record<string, number>;
  embeddedFonts: { name: string; embedded: boolean }[];
  embeddedImages: {
    name: string;
    width: number | null;
    height: number | null;
  }[];
  signatureFieldCount: number;
  attachments: { name: string; size: number; mimeType: string | null }[];
  hasJavaScript: boolean;
  warnings: string[];
};

/** Comprehensive, honest PDF inspection (reports encryption instead of rejecting it). */
export async function inspectPdfDocument(
  input: Uint8Array | ArrayLike<number>,
  options: { filename?: string; progress?: (value: number) => void } = {},
): Promise<PdfDocumentInfo> {
  const bytes = toUint8Array(input);
  if (bytes.length > 16 * 1024 * 1024)
    throw new PdfEngineError(
      "PDF_TOO_LARGE",
      "PDF exceeds the 16 MB inspection limit.",
    );
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 8));
  if (!head.startsWith("%PDF-"))
    throw new PdfEngineError("INVALID_PDF", "File is not a PDF document.");
  const encrypted = containsEncryptionMarker(bytes);
  const version = pdfHeaderVersion(bytes);
  let doc: PdfDocumentType;
  try {
    doc = encrypted
      ? await loadPdfDocument(bytes, { allowEncrypted: true, lenient: true })
      : await loadPdfDocument(bytes);
  } catch (error) {
    if (
      error instanceof PdfEngineError &&
      error.code === "PASSWORD_PROTECTED"
    ) {
      return emptyEncryptedInfo(bytes, version, options.filename);
    }
    throw error;
  }
  const warnings: string[] = [];
  if (encrypted)
    warnings.push(
      "This PDF is encrypted. Page geometry may be readable, but metadata and content require the authorized password (Unlock PDF) or a trusted PDF reader.",
    );
  const pages = doc.getPages();
  if (pages.length > MAX_PAGES)
    throw new PdfEngineError(
      "PDF_TOO_MANY_PAGES",
      "PDF has more pages than the inspector supports.",
    );
  const pageInfo: PdfInspectedPage[] = [];
  const sizeSet = new Set<string>();
  for (const [index, page] of pages.entries()) {
    const size = page.getSize();
    const rotation = normalizeRotation(page.getRotation().angle);
    const width = Math.round(size.width * 100) / 100;
    const height = Math.round(size.height * 100) / 100;
    const displayPortrait =
      rotation % 180 === 0 ? width <= height : height <= width;
    const orientation: PdfInspectedPage["orientation"] =
      width === height ? "square" : displayPortrait ? "portrait" : "landscape";
    pageInfo.push({
      page: index + 1,
      width,
      height,
      rotation,
      orientation,
    });
    sizeSet.add(`${width} × ${height} pt`);
    options.progress?.(0.1 + (0.5 * (index + 1)) / pages.length);
  }
  const keywordsText = metadataString(doc, () => doc.getKeywords());
  const info: PdfDocumentInfo = {
    filename: options.filename ?? null,
    size: bytes.length,
    version,
    pageCount: pages.length,
    pages: pageInfo,
    distinctPageSizes: [...sizeSet],
    title: metadataString(doc, () => doc.getTitle()),
    author: metadataString(doc, () => doc.getAuthor()),
    subject: metadataString(doc, () => doc.getSubject()),
    keywords: keywordsText
      ? keywordsText
          .split(/[,;]\s*|\s+/)
          .map((item) => item.trim())
          .filter(Boolean)
      : null,
    creator: metadataString(doc, () => doc.getCreator()),
    producer: metadataString(doc, () => doc.getProducer()),
    creationDate: metadataString(doc, () =>
      doc.getCreationDate()?.toISOString(),
    ),
    modificationDate: metadataString(doc, () =>
      doc.getModificationDate()?.toISOString(),
    ),
    encrypted,
    hasForms: false,
    formFieldCount: 0,
    isXfa: false,
    annotationCount: 0,
    annotationTypes: {},
    embeddedFonts: [],
    embeddedImages: [],
    signatureFieldCount: 0,
    attachments: [],
    hasJavaScript: /\/JavaScript\b|\/JS\b/.test(
      new TextDecoder("latin1").decode(
        bytes.subarray(0, Math.min(bytes.length, 4 * 1024 * 1024)),
      ),
    ),
    warnings,
  };
  if (encrypted) {
    options.progress?.(1);
    return info;
  }
  const lib = await loadPdfLib();
  const { PDFName, PDFDict, PDFArray, PDFStream } = lib;
  // Forms
  try {
    const formInfo = await inspectPdfForm(bytes);
    info.hasForms = formInfo.hasForm;
    info.formFieldCount = formInfo.fields.length;
    info.isXfa = formInfo.isXfa;
    info.signatureFieldCount = formInfo.signatureFields;
    for (const warning of formInfo.warnings) {
      if (warning.includes("XFA")) warnings.push(warning);
    }
  } catch {
    warnings.push("Form fields could not be inspected.");
  }
  // Annotations, fonts, images
  const annotationTypes: Record<string, number> = {};
  const fontMap = new Map<string, { name: string; embedded: boolean }>();
  const imageMap = new Map<
    string,
    { name: string; width: number | null; height: number | null }
  >();
  const seenFontKeys = new Set<string>();
  const seenImageKeys = new Set<string>();
  for (const [pageIndex, page] of pages.entries()) {
    try {
      const annots = page.node.lookupMaybe(PDFName.of("Annots"), PDFArray);
      if (annots) {
        for (let i = 0; i < annots.size(); i++) {
          const annot = doc.context.lookup(annots.get(i));
          if (!(annot instanceof PDFDict)) continue;
          const subtype =
            annot.get(PDFName.of("Subtype"))?.toString().replace(/^\//, "") ??
            "Unknown";
          annotationTypes[subtype] = (annotationTypes[subtype] ?? 0) + 1;
          info.annotationCount++;
        }
      }
    } catch {
      // ignore malformed annotations
    }
    try {
      const resources = page.node.Resources();
      if (!resources) continue;
      const fonts = resources.lookup(PDFName.of("Font"), PDFDict);
      if (fonts instanceof PDFDict) {
        for (const [key, value] of fonts.entries()) {
          const fontDict = doc.context.lookup(value);
          if (!(fontDict instanceof PDFDict)) continue;
          const dictKey =
            typeof (value as { toString?: () => string }).toString ===
            "function"
              ? (value as { toString: () => string }).toString()
              : key.toString();
          if (seenFontKeys.has(dictKey)) continue;
          seenFontKeys.add(dictKey);
          let baseFont =
            fontDict
              .get(PDFName.of("BaseFont"))
              ?.toString()
              .replace(/^\//, "") ?? "Unknown font";
          let embedded = false;
          const checkDescriptor = (descriptorOwner: unknown) => {
            const descriptor = (
              descriptorOwner as { lookup: (key: unknown) => unknown }
            ).lookup(PDFName.of("FontDescriptor"));
            if (descriptor instanceof PDFDict) {
              if (
                descriptor.get(PDFName.of("FontFile")) ||
                descriptor.get(PDFName.of("FontFile2")) ||
                descriptor.get(PDFName.of("FontFile3"))
              )
                embedded = true;
            }
          };
          checkDescriptor(fontDict);
          if (baseFont === "Unknown font") {
            const descendants = fontDict.lookup(PDFName.of("DescendantFonts"));
            if (descendants instanceof PDFArray && descendants.size() > 0) {
              const first = doc.context.lookup(descendants.get(0));
              if (first instanceof PDFDict) {
                baseFont =
                  first
                    .get(PDFName.of("BaseFont"))
                    ?.toString()
                    .replace(/^\//, "") ?? baseFont;
                checkDescriptor(first);
              }
            }
          }
          // Standard Type1 fonts without FontDescriptor are not embedded.
          if (
            [
              "Helvetica",
              "Times-Roman",
              "Courier",
              "Symbol",
              "ZapfDingbats",
            ].includes(baseFont)
          )
            embedded = false;
          fontMap.set(baseFont, { name: baseFont, embedded });
        }
      }
      const xObjects = resources.lookup(PDFName.of("XObject"), PDFDict);
      if (xObjects instanceof PDFDict) {
        for (const [key, value] of xObjects.entries()) {
          const stream = doc.context.lookup(value);
          if (!(stream instanceof PDFStream) && !(stream instanceof PDFDict))
            continue;
          const dict = stream instanceof PDFStream ? stream.dict : stream;
          if (dict.get(PDFName.of("Subtype"))?.toString() !== "/Image")
            continue;
          const dictKey =
            typeof (value as { toString?: () => string }).toString ===
            "function"
              ? (value as { toString: () => string }).toString()
              : key.toString();
          if (seenImageKeys.has(dictKey)) continue;
          seenImageKeys.add(dictKey);
          const width = Number(
            (
              dict.get(PDFName.of("Width")) as unknown as {
                asNumber?: () => number;
              }
            )?.asNumber?.() ?? 0,
          );
          const height = Number(
            (
              dict.get(PDFName.of("Height")) as unknown as {
                asNumber?: () => number;
              }
            )?.asNumber?.() ?? 0,
          );
          imageMap.set(`${pageIndex}-${dictKey}`, {
            name: key.toString().replace(/^\//, ""),
            width: width || null,
            height: height || null,
          });
        }
      }
    } catch {
      // ignore malformed resource dictionaries
    }
    options.progress?.(0.6 + (0.3 * (pageIndex + 1)) / pages.length);
  }
  info.annotationTypes = annotationTypes;
  info.embeddedFonts = [...fontMap.values()].slice(0, 100);
  info.embeddedImages = [...imageMap.values()].slice(0, 100);
  try {
    const attachments = doc.getAttachments();
    info.attachments = attachments.slice(0, 100).map((attachment) => ({
      name: attachment.name,
      size: attachment.data.length,
      mimeType: attachment.mimeType ?? null,
    }));
  } catch {
    // ignore malformed attachment trees
  }
  if (info.hasJavaScript)
    warnings.push(
      "JavaScript markers were detected in the file. Utilora never executes PDF scripts.",
    );
  if (info.isXfa)
    warnings.push(
      "This PDF contains a dynamic XFA form. XFA form filling is not supported.",
    );
  if (info.embeddedFonts.some((font) => !font.embedded))
    warnings.push(
      "One or more fonts are not embedded; rendering may vary across devices and PDF readers.",
    );
  options.progress?.(1);
  return info;
}

function emptyEncryptedInfo(
  bytes: Uint8Array,
  version: string | null,
  filename?: string,
): PdfDocumentInfo {
  return {
    filename: filename ?? null,
    size: bytes.length,
    version,
    pageCount: 0,
    pages: [],
    distinctPageSizes: [],
    title: null,
    author: null,
    subject: null,
    keywords: null,
    creator: null,
    producer: null,
    creationDate: null,
    modificationDate: null,
    encrypted: true,
    hasForms: false,
    formFieldCount: 0,
    isXfa: false,
    annotationCount: 0,
    annotationTypes: {},
    embeddedFonts: [],
    embeddedImages: [],
    signatureFieldCount: 0,
    attachments: [],
    hasJavaScript: false,
    warnings: [
      "This PDF is encrypted. Its contents cannot be inspected without the authorized password; use Unlock PDF with the known password first.",
    ],
  };
}

export function formatPageDimensions(width: number, height: number) {
  return `${Math.round(width * 100) / 100} × ${Math.round(height * 100) / 100} pt`;
}

export { validatePdfBytes };
