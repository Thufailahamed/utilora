import {
  PdfEngineError,
  containsEncryptionMarker,
  copyMetadata,
  loadPdfDocument,
  loadPdfLib,
  serializePdf,
  toUint8Array,
} from "./core.ts";

function findHeaderOffset(bytes: Uint8Array) {
  const limit = Math.min(bytes.length, 64 * 1024);
  const decoder = new TextDecoder("latin1");
  for (let offset = 0; offset <= limit - 5; offset++) {
    if (
      bytes[offset] === 0x25 &&
      bytes[offset + 1] === 0x50 &&
      bytes[offset + 2] === 0x44 &&
      bytes[offset + 3] === 0x46 &&
      bytes[offset + 4] === 0x2d
    )
      return offset;
  }
  void decoder;
  return -1;
}

/** Recover supported damaged PDFs (broken xref/trailer, leading junk, truncation). */
export async function repairPdf(
  input: Uint8Array | ArrayLike<number>,
  options: { progress?: (value: number) => void } = {},
) {
  const raw = toUint8Array(input);
  if (raw.length === 0)
    throw new PdfEngineError("INVALID_PDF", "The file is empty.");
  if (containsEncryptionMarker(raw))
    throw new PdfEngineError(
      "PASSWORD_PROTECTED",
      "Encrypted PDFs cannot be repaired here. Unlock the PDF with its authorized password first.",
    );
  const repairs: string[] = [];
  let bytes = raw;
  const headerOffset = findHeaderOffset(bytes);
  if (headerOffset < 0)
    throw new PdfEngineError(
      "REPAIR_FAILED",
      "No %PDF header was found. This file cannot be recognized as a PDF.",
    );
  if (headerOffset > 0) {
    bytes = bytes.subarray(headerOffset);
    repairs.push(
      `Removed ${headerOffset} byte(s) of leading data before the PDF header.`,
    );
  }
  const tailText = new TextDecoder("latin1").decode(
    bytes.subarray(Math.max(0, bytes.length - 8192)),
  );
  if (!tailText.includes("%%EOF")) {
    const trimmed = bytes.slice();
    const withEof = new Uint8Array(trimmed.length + 6);
    withEof.set(trimmed);
    withEof.set(new TextEncoder().encode("\n%%EOF"), trimmed.length);
    bytes = withEof;
    repairs.push("Added a missing end-of-file marker for recovery.");
  }
  const attempts: {
    label: string;
    run: () => Promise<Awaited<ReturnType<typeof loadPdfDocument>>>;
  }[] = [
    {
      label: "strict",
      run: () =>
        loadPdfDocument(bytes, {
          lenient: true,
          repairMode: true,
          allowEncrypted: false,
        }),
    },
    {
      label: "trailer-trim",
      run: () => {
        const text = new TextDecoder("latin1").decode(bytes);
        const lastEof = text.lastIndexOf("%%EOF");
        const trimmed = bytes.subarray(0, lastEof + 5);
        repairs.push(
          "Trimmed trailing data after the last end-of-file marker.",
        );
        return loadPdfDocument(trimmed, {
          lenient: true,
          repairMode: true,
        });
      },
    },
  ];
  let doc: Awaited<ReturnType<typeof loadPdfDocument>> | null = null;
  let lastError: unknown = null;
  for (const [index, attempt] of attempts.entries()) {
    options.progress?.(0.1 + index * 0.2);
    try {
      doc = await attempt.run();
      if (doc.getPageCount() > 0) {
        if (index > 0)
          repairs.push(`Recovered using the ${attempt.label} parser.`);
        break;
      }
      doc = null;
    } catch (error) {
      lastError = error;
      doc = null;
    }
  }
  if (!doc) {
    const reason =
      lastError instanceof Error ? lastError.message : "structural errors";
    throw new PdfEngineError(
      "REPAIR_FAILED",
      `This PDF could not be recovered with the supported repair strategies (${reason}). Try the original file or a backup; severely damaged objects cannot be reconstructed.`,
    );
  }
  const pagesBefore = doc.getPageCount();
  options.progress?.(0.6);
  let result: Uint8Array;
  try {
    // Rebuild into a brand-new document by copying recovered pages. This drops
    // broken cross-reference entries and damaged unused objects instead of
    // re-serializing the damaged object graph directly.
    const { PDFDocument } = await loadPdfLib();
    const rebuilt = await PDFDocument.create();
    const copied = await rebuilt.copyPages(doc, doc.getPageIndices());
    for (const page of copied) rebuilt.addPage(page);
    copyMetadata(doc, rebuilt);
    result = await serializePdf(rebuilt, { useObjectStreams: true });
  } catch {
    throw new PdfEngineError(
      "REPAIR_FAILED",
      "The damaged PDF could not be re-serialized into a clean document.",
    );
  }
  // Verify the recovered output loads with a fresh parser.
  let verified: Awaited<ReturnType<typeof loadPdfDocument>>;
  try {
    verified = await loadPdfDocument(result);
  } catch {
    throw new PdfEngineError(
      "REPAIR_FAILED",
      "The repaired PDF failed validation and was not returned.",
    );
  }
  options.progress?.(1);
  repairs.push("Rebuilt the cross-reference table and wrote a clean document.");
  return {
    bytes: result,
    recovered: true,
    pageCount: verified.getPageCount(),
    recoveredPages: pagesBefore,
    repairs,
    originalSize: raw.length,
    resultSize: result.length,
    warnings: [
      "Repair rewrites a fresh PDF from readable objects. Damaged objects, incremental signatures, unsupported attachments or broken bookmarks may not be recoverable, and existing digital signatures will be invalidated.",
      "The original file is never modified; download the recovered copy separately.",
    ],
  };
}
