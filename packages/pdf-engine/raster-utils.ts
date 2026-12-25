import { PdfEngineError, loadPdfLib, serializePdf } from "./core.ts";

export type RasterPageInput = {
  widthPt: number;
  heightPt: number;
  bytes: Uint8Array;
  format: "jpeg" | "png";
};

/** Build a clean, flattened PDF from raster page images. */
export async function buildPdfFromRasterPages(
  pages: RasterPageInput[],
  options: { title?: string; stripMetadata?: boolean } = {},
): Promise<Uint8Array> {
  if (!pages.length)
    throw new PdfEngineError("INVALID_INPUT", "No pages to build.");
  const { PDFDocument } = await loadPdfLib();
  const doc = await PDFDocument.create();
  if (options.title && !options.stripMetadata)
    doc.setTitle(options.title.slice(0, 200));
  doc.setCreator("Utilora PDF Engine");
  doc.setProducer("Utilora PDF Engine");
  for (const page of pages) {
    if (
      !(page.widthPt > 0 && page.heightPt > 0) ||
      page.widthPt > 14400 ||
      page.heightPt > 14400
    )
      throw new PdfEngineError(
        "INVALID_PAGE_RANGE",
        "Page dimensions are out of range.",
      );
    const embedded =
      page.format === "jpeg"
        ? await doc.embedJpg(page.bytes)
        : await doc.embedPng(page.bytes);
    const pdfPage = doc.addPage([page.widthPt, page.heightPt]);
    pdfPage.drawImage(embedded, {
      x: 0,
      y: 0,
      width: page.widthPt,
      height: page.heightPt,
    });
  }
  return serializePdf(doc);
}
