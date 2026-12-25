import { detectFileFormat, toUint8Array } from "@utilora/file-core";
import type {
  PDFDocument as PdfDocumentType,
  PDFFont,
  PDFPage,
} from "@cantoo/pdf-lib";

export const PDF_ENGINE_VERSION = "3.0.0";
export const MAX_PDF_BYTES = 16 * 1024 * 1024;
export const MAX_PAGES = 500;
export const MAX_RENDER_PIXELS = 24_000_000;
export const MAX_RENDER_DIMENSION = 10_000;
export const MAX_MULTI_FILES = 30;

export class PdfEngineError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "PdfEngineError";
    this.code = code;
  }
}

export async function loadPdfLib() {
  const lib = await import("@cantoo/pdf-lib");
  if (!lib.PDFDocument)
    throw new PdfEngineError(
      "PDF_LIBRARY_UNAVAILABLE",
      "PDF library could not be loaded.",
    );
  return lib;
}

const encryptionMarker = [0x2f, 0x45, 0x6e, 0x63, 0x72, 0x79, 0x70, 0x74]; // /Encrypt

export function containsEncryptionMarker(bytes: Uint8Array) {
  // Scan the whole file conservatively (streams may contain the bytes, but
  // false positives only cause a safe password-protected rejection).
  const limit = bytes.length;
  for (let i = 0; i <= limit - encryptionMarker.length; i++) {
    let match = true;
    for (let j = 0; j < encryptionMarker.length; j++) {
      if (bytes[i + j] !== encryptionMarker[j]) {
        match = false;
        break;
      }
    }
    if (match) return true;
  }
  return false;
}

export function pdfHeaderVersion(bytes: Uint8Array): string | null {
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 16));
  const match = /^%PDF-(\d\.\d)/.exec(head);
  return match ? match[1]! : null;
}

export function validatePdfBytes(
  input: Uint8Array | ArrayLike<number>,
): Uint8Array {
  const bytes = toUint8Array(input);
  if (bytes.length > MAX_PDF_BYTES)
    throw new PdfEngineError(
      "PDF_TOO_LARGE",
      `PDF exceeds the ${MAX_PDF_BYTES} byte limit.`,
    );
  const detected = detectFileFormat({ bytes });
  if (detected.format !== "pdf")
    throw new PdfEngineError("INVALID_PDF", "File is not a PDF document.");
  const head = new TextDecoder("latin1").decode(bytes.subarray(0, 8));
  if (!head.startsWith("%PDF-"))
    throw new PdfEngineError("INVALID_PDF", "PDF signature is invalid.");
  const tail = new TextDecoder("latin1").decode(
    bytes.subarray(Math.max(0, bytes.length - 4096)),
  );
  if (!tail.includes("%%EOF"))
    throw new PdfEngineError(
      "INVALID_PDF",
      "PDF is truncated or missing an end-of-file marker.",
    );
  if (containsEncryptionMarker(bytes))
    throw new PdfEngineError(
      "PASSWORD_PROTECTED",
      "This PDF is password-protected or encrypted. Remove protection in a trusted PDF application first, or use Unlock PDF with the authorized password.",
    );
  return bytes;
}

export type LoadPdfOptions = {
  /** Authorized password for encrypted PDFs (only unlock/inspect flows pass this). */
  password?: string;
  /** Allow encrypted input without decrypting (inspection only). */
  allowEncrypted?: boolean;
  /** Lenient parsing for repair/compare flows. */
  lenient?: boolean;
  /** Skip size/encryption validation for repair of structurally damaged files. */
  repairMode?: boolean;
};

export async function loadPdfDocument(
  input: Uint8Array | ArrayLike<number>,
  options: LoadPdfOptions = {},
): Promise<PdfDocumentType> {
  const raw = toUint8Array(input);
  if (raw.length > MAX_PDF_BYTES)
    throw new PdfEngineError(
      "PDF_TOO_LARGE",
      `PDF exceeds the ${MAX_PDF_BYTES} byte limit.`,
    );
  let bytes = raw;
  if (!options.repairMode) {
    bytes =
      options.password || options.allowEncrypted ? raw : validatePdfBytes(raw);
  }
  const { PDFDocument } = await loadPdfLib();
  try {
    return await PDFDocument.load(bytes, {
      ignoreEncryption: Boolean(options.allowEncrypted || options.repairMode),
      updateMetadata: false,
      throwOnInvalidObject: !options.lenient && !options.repairMode,
      ...(options.password !== undefined ? { password: options.password } : {}),
    });
  } catch (error) {
    if (error instanceof PdfEngineError) throw error;
    const message =
      error instanceof Error ? error.message : "PDF could not be loaded.";
    if (/password|encrypt/i.test(message)) {
      if (/incorrect|wrong|password/i.test(message) && options.password)
        throw new PdfEngineError(
          "INVALID_PASSWORD",
          "The password did not unlock this PDF. Check the authorized password and try again.",
        );
      if (containsEncryptionMarker(bytes))
        throw new PdfEngineError(
          "PASSWORD_PROTECTED",
          "This PDF is password-protected or encrypted. Enter the authorized password in Unlock PDF or remove protection in a trusted PDF application.",
        );
    }
    throw new PdfEngineError(
      "INVALID_PDF",
      "The PDF structure is invalid or corrupted. Try Repair PDF for supported recovery cases.",
    );
  }
}

export async function serializePdf(
  doc: PdfDocumentType,
  options: { useObjectStreams?: boolean } = {},
) {
  return doc.save({
    useObjectStreams: options.useObjectStreams ?? true,
    addDefaultPage: false,
  });
}

export function pageRotation(page: PDFPage) {
  const angle = page.getRotation().angle;
  return ((Math.round(angle) % 360) + 360) % 360;
}

export function metadataString(
  doc: PdfDocumentType,
  getter: () => string | undefined,
) {
  try {
    return getter() ?? null;
  } catch {
    return null;
  }
}

export function copyMetadata(source: PdfDocumentType, target: PdfDocumentType) {
  try {
    const title = source.getTitle();
    if (title) target.setTitle(title);
    const author = source.getAuthor();
    if (author) target.setAuthor(author);
    const subject = source.getSubject();
    if (subject) target.setSubject(subject);
    const keywords = source.getKeywords();
    if (keywords) target.setKeywords(keywords.split(/[,;]\s*/));
    const creator = source.getCreator();
    if (creator) target.setCreator(creator);
  } catch {
    // Metadata is optional; ignore malformed fields.
  }
  target.setProducer("Utilora PDF Engine");
  target.setModificationDate(new Date());
}

export function assertPageCount(pageCount: number) {
  if (pageCount < 1)
    throw new PdfEngineError("INVALID_PDF", "Document has no pages.");
  if (pageCount > MAX_PAGES)
    throw new PdfEngineError(
      "PDF_TOO_MANY_PAGES",
      `PDF has more than ${MAX_PAGES} pages; split it into smaller documents first.`,
    );
}

export function normalizeRotation(degrees: number) {
  return ((Math.round(degrees) % 360) + 360) % 360;
}

export { toUint8Array };
export type { PdfDocumentType, PDFFont, PDFPage };
