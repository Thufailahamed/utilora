import { describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import {
  applyPagePlan,
  addAnnotations,
  addHeaderFooter,
  addPageNumbers,
  addWatermark,
  comparePdfs,
  compressPdf,
  compressPdfToTargetSize,
  createPdf,
  cropPdfPages,
  deletePdfPages,
  duplicatePdfPages,
  editPdf,
  editPdfMetadata,
  extractPdfImages,
  extractPdfPages,
  extractPdfText,
  fillPdfForm,
  flattenPdf,
  htmlToPdf,
  imagesToPdf,
  inspectPdf,
  inspectPdfDocument,
  inspectPdfForm,
  insertPdfPages,
  mergePdfs,
  ocrPdf,
  parsePageRange,
  pdfToExcel,
  pdfToPowerPoint,
  pdfToWord,
  protectPdf,
  redactPdf,
  renderPdfPages,
  repairPdf,
  resizePdfPages,
  reversePdfPages,
  rotatePdfPages,
  signPdf,
  splitPdf,
  textToPdf,
  unlockPdf,
  validatePdfBytes,
} from "../packages/pdf-engine/index.ts";
import {
  decodePng,
  encodeImage,
  encodePng,
  inspectImage,
  type RasterImage,
} from "../packages/image-engine/index.ts";
import { inspectZip } from "../packages/archive-engine/index.ts";
import {
  PDFDocument,
  StandardFonts,
  rgb,
} from "../packages/pdf-engine/node_modules/@cantoo/pdf-lib/dist/pdf-lib.esm.js";

const POPPLER = [
  "/opt/homebrew/bin/pdfinfo",
  "/opt/homebrew/bin/pdftotext",
  "/opt/homebrew/bin/pdftoppm",
].every((path) => existsSync(path));

function textPdf(
  lines: string[],
  options: { pages?: number; metadata?: boolean } = {},
) {
  const pages = Array.from({ length: options.pages ?? 1 }, (_, index) => ({
    width: 300,
    height: 400,
    text: `${lines[index % lines.length] ?? lines[0] ?? "Page"} ${index + 1}`,
    fontSize: 14,
  }));
  return createPdf(pages, {
    ...(options.metadata
      ? { title: "Sample title", author: "Sample author" }
      : {}),
  });
}

function solidRaster(width: number, height: number, seed = 1): RasterImage {
  const data = new Uint8ClampedArray(width * height * 4);
  let state = seed * 9301 + 49297;
  for (let i = 0; i < width * height; i++) {
    state = (state * 9301 + 49297) % 233280;
    data[i * 4] = (state / 233280) * 255;
    data[i * 4 + 1] = (i * 7 + seed * 31) % 255;
    data[i * 4 + 2] = (i * 13 + seed * 17) % 255;
    data[i * 4 + 3] = 255;
  }
  return { width, height, data };
}

describe("Phase 3 PDF engine — page operations", () => {
  it("validates PDFs and preserves legacy behaviour", async () => {
    const pdf = (await textPdf(["Hello world"], { pages: 3 })).bytes;
    expect(validatePdfBytes(pdf).length).toBeGreaterThan(500);
    const info = await inspectPdf(pdf);
    expect(info.pageCount).toBe(3);
    expect(info.encrypted).toBe(false);
    expect(parsePageRange("1,2-last", 3)).toEqual([1, 2, 3]);
    expect(() =>
      validatePdfBytes(new TextEncoder().encode("not a pdf")),
    ).toThrow();
    const encryptedMarker = new TextEncoder().encode(
      "%PDF-1.4\n1 0 obj\n<< >>\nendobj\n/Encrypt\n%%EOF\n",
    );
    expect(() => validatePdfBytes(encryptedMarker)).toThrow(/password/i);
  });

  it("splits, merges, inserts, duplicates, reverses, rotates, crops and resizes pages", async () => {
    const a = (
      await textPdf(["Alpha", "Bravo", "Charlie", "Delta"], { pages: 4 })
    ).bytes;
    const b = (await textPdf(["Extra one", "Extra two"], { pages: 2 })).bytes;

    const merged = await mergePdfs([a, b]);
    expect(merged.pageCount).toBe(6);
    const planned = await mergePdfs([a, b], {
      plan: [
        { source: 1, page: 2 },
        { source: 0, page: 1, rotation: 90 },
        { source: 1, page: 1 },
      ],
    });
    expect(planned.pageCount).toBe(3);
    expect(planned.bytes.length).toBeGreaterThan(400);
    const planRotated = await inspectPdf(planned.bytes);
    expect(planRotated.pages[1]!.rotation).toBe(90);

    const splitRanges = await splitPdf(a, {
      mode: "ranges",
      ranges: "1-2;3-4",
    });
    expect(splitRanges.files.map((file) => file.pages)).toEqual([
      [1, 2],
      [3, 4],
    ]);
    expect(splitRanges.uncoveredPages).toEqual([]);
    const overlapping = await splitPdf(a, {
      mode: "ranges",
      ranges: "1-3;2-4",
    });
    expect(overlapping.files.map((file) => file.pages)).toEqual([
      [1, 2, 3],
      [2, 3, 4],
    ]);
    const individual = await splitPdf(a, {
      mode: "individual",
      filenamePattern: "page-{pages}",
    });
    expect(individual.files).toHaveLength(4);
    expect(individual.files[0]!.name).toBe("page-1.pdf");
    const fixed = await splitPdf(a, { mode: "fixed", interval: 3 });
    expect(fixed.files.map((file) => file.pages)).toEqual([[1, 2, 3], [4]]);
    const oddEven = await splitPdf(a, { mode: "odd-even" });
    expect(oddEven.files.map((file) => file.pages)).toEqual([
      [1, 3],
      [2, 4],
    ]);
    const selectedSplit = await splitPdf(a, {
      mode: "selected",
      selectedPages: "2,4",
    });
    expect(selectedSplit.files.map((file) => file.pages)).toEqual([
      [2, 4],
      [1, 3],
    ]);
    await expect(
      splitPdf(a, { mode: "ranges", ranges: "1-9" }),
    ).rejects.toThrow();

    const extracted = await extractPdfPages(a, "2-3");
    expect(extracted.pageCount).toBe(2);
    const deleted = await deletePdfPages(a, "1,3");
    expect(deleted.pageCount).toBe(2);
    await expect(deletePdfPages(a, "all")).rejects.toThrow();
    const reversed = await reversePdfPages(a);
    expect(reversed.pageCount).toBe(4);
    const duplicated = await duplicatePdfPages(a, "2", {
      copies: 2,
      placement: "after",
    });
    expect(duplicated.pageCount).toBe(6);
    expect(duplicated.pages).toEqual([1, 2, 2, 2, 3, 4]);
    const duplicatedEnd = await duplicatePdfPages(a, "1,4", {
      placement: "end",
    });
    expect(duplicatedEnd.pages).toEqual([1, 2, 3, 4, 1, 4]);

    const rotated = await rotatePdfPages(a, { pages: "1,3", degrees: 180 });
    expect(rotated.pageCount).toBe(4);
    const rotatedAgain = await rotatePdfPages(rotated.bytes, {
      pages: "1",
      degrees: 90,
    });
    const rotatedInfo = await inspectPdf(rotatedAgain.bytes);
    expect(rotatedInfo.pages[0]!.rotation).toBe(270);

    const inserted = await insertPdfPages(a, {
      insert: b,
      pages: "1-2",
      afterPage: 2,
    });
    expect(inserted.pageCount).toBe(6);
    expect(inserted.insertedPages).toBe(2);
    const blank = await insertPdfPages(a, { blankPages: 1, afterPage: 0 });
    expect(blank.pageCount).toBe(5);
    const insertedWithPlan = await insertPdfPages(a, {
      insert: b,
      pages: "1",
      afterPage: 1,
      basePlan: [{ page: 4, rotation: 90 }, { page: 1 }],
    });
    expect(insertedWithPlan.pageCount).toBe(3);

    const organized = await applyPagePlan(
      [a, b],
      [
        { source: 1, page: 1, rotation: 180 },
        { source: 0, page: 4 },
        { source: 0, page: 4 },
      ],
    );
    expect(organized.pageCount).toBe(3);
    expect((await inspectPdf(organized.bytes)).pages[0]!.rotation).toBe(180);

    const cropped = await cropPdfPages(a, {
      pages: "1-2",
      margins: { left: 20, right: 20, top: 30, bottom: 10 },
    });
    expect(cropped.cropBoxes[0]).toMatchObject({
      page: 1,
      x: 20,
      y: 10,
      width: 260,
      height: 360,
    });
    await expect(
      cropPdfPages(a, { pages: "1", margins: { left: 200, right: 200 } }),
    ).rejects.toThrow();

    const resizedScale = await resizePdfPages(a, {
      pages: "all",
      size: "a4",
      orientation: "landscape",
      mode: "scale",
      margins: 20,
    });
    const resizedInfo = await inspectPdf(resizedScale.bytes);
    expect(resizedInfo.pages[0]!.width).toBeCloseTo(841.89, 1);
    expect(resizedInfo.pages[0]!.height).toBeCloseTo(595.28, 1);
    const resizedBoundaries = await resizePdfPages(a, {
      pages: "1",
      size: "letter",
      mode: "boundaries",
    });
    const boundariesInfo = await inspectPdf(resizedBoundaries.bytes);
    expect(boundariesInfo.pages[0]).toMatchObject({ width: 612, height: 792 });
    expect(boundariesInfo.pages[1]).toMatchObject({ width: 300, height: 400 });
    const resizedAuto = await resizePdfPages(a, {
      pages: "all",
      size: "letter",
      orientation: "auto",
    });
    expect((await inspectPdf(resizedAuto.bytes)).pageCount).toBe(4);
    await expect(
      resizePdfPages(a, { size: "custom", width: 10, height: 10 }),
    ).rejects.toThrow();
  });
});

describe("Phase 3 PDF engine — creation, images and conversion", () => {
  it("creates text PDFs, sanitized HTML PDFs and rejects unsafe HTML", async () => {
    const textResult = await textToPdf({
      text: "Utilora PDF Phase 3\n\nSecond paragraph with a long line that should wrap across the page when it exceeds the available content width by a comfortable margin, testing automatic wrapping.",
      fontSize: 13,
      alignment: "center",
      size: "a5",
      title: "Text doc",
    });
    expect(textResult.pageCount).toBeGreaterThanOrEqual(1);
    const extracted = await extractPdfText(textResult.bytes, {
      separator: "none",
    });
    expect(extracted.text).toContain("Utilora PDF Phase 3");
    expect(extracted.text.replace(/\s+/g, " ")).toContain("automatic wrapping");

    const html = await htmlToPdf({
      html: `<html><head><style>body{color:red}</style><script>alert('xss')</script></head><body>
        <h1>Report title</h1><p>Hello <strong>bold</strong> and <em>italic</em> text.</p>
        <ul><li>First item</li><li>Second item</li></ul>
        <table><tr><th>Name</th><th>Score</th></tr><tr><td>Ada</td><td>36</td></tr></table>
        <pre>preformatted line</pre></body></html>`,
      title: "HTML report",
    });
    expect(html.pageCount).toBeGreaterThanOrEqual(1);
    expect(html.removedDangerousBlocks).toBeGreaterThanOrEqual(2);
    const text = await extractPdfText(html.bytes);
    expect(text.text).toContain("Report title");
    expect(text.text).toContain("Hello bold and italic text.");
    expect(text.text).not.toContain("alert");
    expect(text.text).not.toContain("color:red");
    expect(text.warnings.length).toBeLessThanOrEqual(2);
    await expect(htmlToPdf({ html: "   " })).rejects.toThrow();
  });

  it("converts mixed images (PNG, JPEG, SVG, TIFF) to PDF and sandboxes SVG", async () => {
    const png = encodePng(solidRaster(64, 48, 2));
    const jpeg = await encodeImage(solidRaster(80, 50, 3), {
      format: "jpeg",
      quality: 80,
      environment: "node",
    });
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="60" viewBox="0 0 120 60"><rect width="120" height="60" fill="#d3fa72"/><text x="10" y="35" font-size="16">SVG</text></svg>`;
    // Build a single-page TIFF using UTIF's encoder via dynamic import of the installed module.
    const utif =
      await import("../packages/pdf-engine/node_modules/utif/UTIF.js");
    const UTIF = (utif as { default?: typeof utif }).default ?? utif;
    const rgba = new Uint8Array(32 * 24 * 4);
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = 30;
      rgba[i + 1] = 120;
      rgba[i + 2] = 220;
      rgba[i + 3] = 255;
    }
    const tiffBuffer = UTIF.encodeImage(rgba, 32, 24);
    const tiff = new Uint8Array(tiffBuffer);
    const result = await imagesToPdf(
      [
        { name: "photo.png", bytes: png },
        { name: "photo.jpg", bytes: jpeg },
        { name: "vector.svg", bytes: new TextEncoder().encode(svg) },
        { name: "scan.tiff", bytes: tiff },
      ],
      {
        pageSize: "a4",
        orientation: "portrait",
        fit: "contain",
        margin: 20,
        imagesPerPage: 1,
      },
    );
    expect(result.imageCount).toBe(4);
    expect(result.pageCount).toBe(4);
    const info = await inspectPdf(result.bytes);
    expect(info.pageCount).toBe(4);
    expect(info.pages[0]).toMatchObject({ width: 595.28, height: 841.89 });

    const grid = await imagesToPdf(
      [
        { name: "a.png", bytes: png },
        { name: "b.png", bytes: encodePng(solidRaster(40, 40, 5)) },
      ],
      { imagesPerPage: 2, orientation: "portrait" },
    );
    expect(grid.pageCount).toBe(1);

    await expect(
      imagesToPdf([
        {
          name: "evil.svg",
          bytes: new TextEncoder().encode(
            `<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script><rect width="10" height="10"/></svg>`,
          ),
        },
      ]),
    ).rejects.toThrow(/SVG/i);
    await expect(
      imagesToPdf([
        {
          name: "external.svg",
          bytes: new TextEncoder().encode(
            `<svg xmlns="http://www.w3.org/2000/svg"><image href="https://example.com/x.png"/></svg>`,
          ),
        },
      ]),
    ).rejects.toThrow(/SVG/i);
    await expect(
      imagesToPdf([{ name: "bad.bin", bytes: new Uint8Array([1, 2, 3, 4]) }]),
    ).rejects.toThrow();
  });

  it("extracts positioned text, renders pages to images and extracts embedded images", async () => {
    const source = (
      await textPdf(["Hello text layer", "Second page content"], {
        pages: 2,
        metadata: true,
      })
    ).bytes;
    const extracted = await extractPdfText(source, {
      pages: "1",
      separator: "markers",
    });
    expect(extracted.text).toContain("Hello text layer");
    expect(extracted.totalChars).toBeGreaterThan(5);
    expect(extracted.likelyScanned).toBe(false);
    const all = await extractPdfText(source, { separator: "form-feed" });
    expect(all.pages).toHaveLength(2);

    const pngs = await renderPdfPages(source, {
      pages: "1",
      format: "png",
      dpi: 96,
    });
    expect(pngs.pages).toHaveLength(1);
    const info = inspectImage(pngs.pages[0]!.bytes);
    expect(info.width).toBe(400);
    expect(info.height).toBe(534);
    const jpgs = await renderPdfPages(source, {
      pages: "1-2",
      format: "jpeg",
      dpi: 72,
      quality: 70,
    });
    expect(jpgs.pages).toHaveLength(2);
    expect(jpgs.pages[0]!.format).toBe("jpeg");
    const webps = await renderPdfPages(source, {
      pages: "1",
      format: "webp",
      dpi: 72,
    });
    expect(webps.pages[0]!.bytes.length).toBeGreaterThan(50);
    await expect(
      renderPdfPages(source, { pages: "1", dpi: 900 }),
    ).rejects.toThrow();

    // PDF with two embedded raster images.
    const imgA = await encodeImage(solidRaster(120, 90, 7), {
      format: "jpeg",
      quality: 85,
      environment: "node",
    });
    const imgB = encodePng(solidRaster(60, 40, 9));
    const doc = await PDFDocument.create();
    const embA = await doc.embedJpg(imgA);
    const embB = await doc.embedPng(imgB);
    const page = doc.addPage([320, 240]);
    page.drawImage(embA, { x: 10, y: 10, width: 120, height: 90 });
    page.drawImage(embB, { x: 160, y: 10, width: 60, height: 40 });
    const withImages = await doc.save();
    const images = await extractPdfImages(withImages, { format: "png" });
    expect(images.images.length).toBe(2);
    expect(images.images[0]!.width).toBe(120);
    const jpgImages = await extractPdfImages(withImages, {
      format: "jpeg",
      quality: 70,
      minWidth: 100,
    });
    expect(jpgImages.images).toHaveLength(1);
  });

  it("reconstructs editable Word, Excel and PowerPoint documents", async () => {
    const source = (
      await textPdf(["Quarterly report heading", "Revenue 1200 3400 5600"], {
        pages: 2,
      })
    ).bytes;
    const word = await pdfToWord(source);
    expect(word.paragraphCount).toBeGreaterThan(0);
    expect(word.wordCount).toBeGreaterThan(5);
    expect(
      inspectZip(word.bytes).entries.some(
        (entry) => entry.name === "word/document.xml",
      ),
    ).toBe(true);
    const excel = await pdfToExcel(source);
    expect(excel.sheetCount).toBe(2);
    expect(
      inspectZip(excel.bytes).entries.some(
        (entry) => entry.name === "xl/workbook.xml",
      ),
    ).toBe(true);
    const slides = await pdfToPowerPoint(source);
    expect(slides.slideCount).toBe(2);
    expect(slides.textBoxCount).toBeGreaterThan(0);
    expect(
      inspectZip(slides.bytes).entries.some(
        (entry) => entry.name === "ppt/presentation.xml",
      ),
    ).toBe(true);

    const blank = (
      await imagesToPdf([
        { name: "blank.png", bytes: encodePng(solidRaster(40, 40, 1)) },
      ])
    ).bytes;
    await expect(pdfToWord(blank)).rejects.toThrow(/OCR/i);
    await expect(pdfToExcel(blank)).rejects.toThrow(/OCR/i);
  });
});

describe("Phase 3 PDF engine — overlays, editing, forms, signatures", () => {
  it("adds page numbers, watermarks and headers/footers with previews", async () => {
    const source = (await textPdf(["Body text"], { pages: 3, metadata: true }))
      .bytes;
    const numbered = await addPageNumbers(source, {
      pages: "1-3",
      start: 1,
      format: "page-x-of-y",
      position: "bottom-center",
      prefix: "Utilora ",
    });
    expect(numbered.totalNumbered).toBe(3);
    const numberedText = await extractPdfText(numbered.bytes, {
      separator: "none",
    });
    expect(numberedText.text).toContain("Page 1 of 3");
    expect(numberedText.text).toContain("Utilora Page 3 of 3");

    const watermarked = await addWatermark(source, {
      watermarkType: "text",
      text: "CONFIDENTIAL",
      opacity: 0.2,
      rotation: 45,
      position: "tile",
      pages: "1-2",
    });
    expect(watermarked.watermarkedPages).toEqual([1, 2]);
    expect(
      (await extractPdfText(watermarked.bytes, { separator: "none" })).text,
    ).toContain("CONFIDENTIAL");
    const background = await addWatermark(source, {
      watermarkType: "text",
      text: "DRAFT",
      placement: "background",
      position: "center",
    });
    const backgroundText = await extractPdfText(background.bytes, {
      separator: "none",
    });
    expect(backgroundText.text).toContain("DRAFT");
    expect(backgroundText.text).toContain("Body text");

    const imageWatermark = await addWatermark(source, {
      watermarkType: "image",
      imageDataUrl: `data:image/png;base64,${Buffer.from(encodePng(solidRaster(20, 10, 4))).toString("base64")}`,
      opacity: 0.4,
      scale: 0.25,
    });
    expect(imageWatermark.bytes.length).toBeGreaterThan(500);

    const headerFooter = await addHeaderFooter(source, {
      headerLeft: "Utilora",
      headerRight: "{title}",
      footerCenter: "Page {page} of {pages} — {date}",
      line: true,
    });
    const hfText = await extractPdfText(headerFooter.bytes, {
      separator: "none",
    });
    expect(hfText.text).toContain("Utilora");
    expect(hfText.text).toContain("Sample title");
    expect(hfText.text).toContain("Page 2 of 3");
    await expect(addHeaderFooter(source, {})).rejects.toThrow();
  });

  it("applies editor elements, annotations and metadata edits", async () => {
    const source = (await textPdf(["Original text"], { pages: 2 })).bytes;
    const edited = await editPdf(source, [
      {
        type: "text",
        page: 1,
        x: 0.1,
        y: 0.1,
        width: 0.6,
        height: 0.1,
        text: "Added overlay heading",
        fontSize: 16,
        color: "#1d4ed8",
      },
      {
        type: "rectangle",
        page: 1,
        x: 0.1,
        y: 0.3,
        width: 0.3,
        height: 0.1,
        color: "#dc2626",
        fill: "#fecaca",
        strokeWidth: 2,
      },
      {
        type: "line",
        page: 1,
        x: 0.1,
        y: 0.5,
        width: 0.4,
        height: 0.05,
        color: "#111827",
      },
      {
        type: "freehand",
        page: 1,
        x: 0.1,
        y: 0.6,
        width: 0.3,
        height: 0.1,
        color: "#059669",
        points: [
          [0.1, 0.6],
          [0.2, 0.65],
          [0.3, 0.6],
        ],
      },
      {
        type: "image",
        page: 2,
        x: 0.1,
        y: 0.1,
        width: 0.3,
        height: 0.2,
        dataUrl: `data:image/png;base64,${Buffer.from(encodePng(solidRaster(24, 16, 5))).toString("base64")}`,
      },
    ]);
    expect(edited.elementCount).toBe(5);
    const editedText = await extractPdfText(edited.bytes, {
      separator: "none",
    });
    expect(editedText.text).toContain("Added overlay heading");
    expect(editedText.text).toContain("Original text");

    // Annotations as standard objects then flattened.
    const annotSources = (await textPdf(["Annotated body text"], { pages: 1 }))
      .bytes;
    const annotated = await addAnnotations(
      annotSources,
      [
        {
          type: "highlight",
          page: 1,
          x: 0.05,
          y: 0.05,
          width: 0.5,
          height: 0.08,
          color: "#facc15",
          text: "Important",
        },
        {
          type: "underline",
          page: 1,
          x: 0.05,
          y: 0.2,
          width: 0.5,
          height: 0.05,
        },
        {
          type: "strikeout",
          page: 1,
          x: 0.05,
          y: 0.3,
          width: 0.4,
          height: 0.05,
        },
        { type: "rectangle", page: 1, x: 0.1, y: 0.4, width: 0.3, height: 0.1 },
        { type: "circle", page: 1, x: 0.1, y: 0.55, width: 0.2, height: 0.1 },
        { type: "line", page: 1, x: 0.1, y: 0.7, width: 0.3, height: 0.05 },
        {
          type: "freehand",
          page: 1,
          x: 0.1,
          y: 0.8,
          width: 0.3,
          height: 0.1,
          points: [
            [0.1, 0.8],
            [0.25, 0.85],
            [0.4, 0.8],
          ],
        },
        {
          type: "note",
          page: 1,
          x: 0.75,
          y: 0.1,
          width: 0.08,
          height: 0.06,
          text: "Review this",
        },
        {
          type: "textbox",
          page: 1,
          x: 0.55,
          y: 0.5,
          width: 0.35,
          height: 0.15,
          text: "Flattened text comment",
          fontSize: 11,
        },
      ],
      { mode: "objects" },
    );
    expect(annotated.createdObjects).toBe(8);
    const annotInfo = await inspectPdfDocument(annotated.bytes);
    expect(annotInfo.annotationCount).toBeGreaterThanOrEqual(8);
    expect(annotInfo.annotationTypes.Highlight).toBe(1);
    expect(annotInfo.annotationTypes.Text).toBe(1);
    expect(
      (
        await extractPdfText(annotated.bytes, { separator: "none" })
      ).text.replace(/\s+/g, " "),
    ).toContain("Flattened text comment");

    const flattenedAnnots = await flattenPdf(annotated.bytes, {
      forms: false,
      annotations: true,
    });
    expect(flattenedAnnots.flattenedAnnotations).toBeGreaterThanOrEqual(7);
    expect(flattenedAnnots.skippedAnnotations).toBe(1);
    expect(flattenedAnnots.warnings.join(" ")).toMatch(/appearance stream/i);
    const postFlatten = await inspectPdfDocument(flattenedAnnots.bytes);
    expect(postFlatten.annotationCount).toBeLessThanOrEqual(1);

    // Flatten-only annotation mode.
    const flat = await addAnnotations(
      source,
      [
        {
          type: "highlight",
          page: 1,
          x: 0.1,
          y: 0.1,
          width: 0.4,
          height: 0.08,
        },
        {
          type: "textbox",
          page: 1,
          x: 0.2,
          y: 0.3,
          width: 0.5,
          height: 0.1,
          text: "Visible note text",
        },
      ],
      { mode: "flatten" },
    );
    expect(flat.flattened).toBe(2);
    expect((await inspectPdfDocument(flat.bytes)).annotationCount).toBe(0);
    expect(
      (await extractPdfText(flat.bytes, { separator: "none" })).text,
    ).toContain("Visible note text");

    const metadataEdit = await editPdfMetadata(source, {
      title: "Updated title",
      author: "Utilora",
      subject: "Testing metadata",
      keywords: "pdf, utilora, test",
      creator: "Phase 3",
    });
    const metaInfo = await inspectPdfDocument(metadataEdit.bytes);
    expect(metaInfo.title).toBe("Updated title");
    expect(metaInfo.author).toBe("Utilora");
    expect(metaInfo.keywords).toEqual(["pdf", "utilora", "test"]);
    const cleared = await editPdfMetadata(metadataEdit.bytes, {
      removeAll: true,
    });
    const clearedInfo = await inspectPdfDocument(cleared.bytes);
    expect(clearedInfo.title).toBe("");
    expect(clearedInfo.author).toBe("");
    await expect(
      editPdfMetadata(source, { creationDate: "not-a-date" }),
    ).rejects.toThrow();
  });

  it("inspects, fills and flattens AcroForm fields including required validation", async () => {
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const page = doc.addPage([400, 500]);
    page.drawText("Application form", { x: 30, y: 460, font, size: 16 });
    const form = doc.getForm();
    const nameField = form.createTextField("applicant.name");
    nameField.setMaxLength(40);
    nameField.addToPage(page, { x: 30, y: 400, width: 240, height: 24 });
    nameField.enableRequired();
    const emailField = form.createTextField("applicant.email");
    emailField.addToPage(page, { x: 30, y: 350, width: 240, height: 24 });
    const agree = form.createCheckBox("applicant.agree");
    agree.addToPage(page, { x: 30, y: 300, width: 16, height: 16 });
    const plan = form.createDropdown("applicant.plan");
    plan.addOptions(["Free", "Pro"]);
    plan.addToPage(page, { x: 30, y: 250, width: 120, height: 22 });
    const color = form.createRadioGroup("applicant.color");
    color.addOptionToPage("Blue", page, {
      x: 30,
      y: 200,
      width: 16,
      height: 16,
    });
    color.addOptionToPage("Green", page, {
      x: 100,
      y: 200,
      width: 16,
      height: 16,
    });
    const formBytes = await doc.save({ useObjectStreams: false });

    const inspection = await inspectPdfForm(formBytes);
    expect(inspection.hasForm).toBe(true);
    expect(inspection.isXfa).toBe(false);
    expect(inspection.fields.map((field) => field.type)).toEqual([
      "text",
      "text",
      "checkbox",
      "dropdown",
      "radio",
    ]);
    expect(inspection.fields[0]).toMatchObject({
      name: "applicant.name",
      required: true,
      maxLength: 40,
    });

    await expect(
      fillPdfForm(formBytes, { "applicant.agree": true }, {}),
    ).rejects.toThrow(/required/i);
    await expect(
      fillPdfForm(formBytes, {
        "applicant.name": "Ada Lovelace",
        "applicant.agree": true,
        "applicant.plan": "Enterprise",
      }),
    ).rejects.toThrow(/not an available dropdown option/i);
    const filled = await fillPdfForm(formBytes, {
      "applicant.name": "Ada Lovelace",
      "applicant.email": "ada@example.com",
      "applicant.agree": true,
      "applicant.plan": "Pro",
      "applicant.color": "Green",
    });
    expect(filled.filledFields).toHaveLength(5);
    const filledInspection = await inspectPdfForm(filled.bytes);
    expect(
      filledInspection.fields.find((field) => field.name === "applicant.name")
        ?.value,
    ).toBe("Ada Lovelace");
    expect(
      filledInspection.fields.find((field) => field.name === "applicant.agree")
        ?.value,
    ).toBe(true);
    expect(
      filledInspection.fields.find((field) => field.name === "applicant.color")
        ?.value,
    ).toBe("Green");

    const flattened = await fillPdfForm(
      formBytes,
      {
        "applicant.name": "Grace Hopper",
        "applicant.agree": true,
        "applicant.plan": "Free",
      },
      { flatten: true },
    );
    expect(flattened.flattened).toBe(true);
    expect((await inspectPdfForm(flattened.bytes)).hasForm).toBe(false);
    expect(
      (await extractPdfText(flattened.bytes, { separator: "none" })).text,
    ).toContain("Grace Hopper");
  });

  it("adds visual electronic signatures without claiming cryptography", async () => {
    const doc = await PDFDocument.create();
    const page = doc.addPage([400, 500]);
    page.drawText("Agreement text", {
      x: 30,
      y: 450,
      font: await doc.embedFont(StandardFonts.Helvetica),
      size: 14,
    });
    const signatureField = doc.getForm().createTextField("sig.placeholder");
    signatureField.addToPage(page, { x: 200, y: 60, width: 150, height: 40 });
    const source = await doc.save({ useObjectStreams: false });

    const signed = await signPdf(source, [
      {
        page: 1,
        x: 0.1,
        y: 0.8,
        width: 0.35,
        height: 0.08,
        kind: "text",
        text: "Ada Lovelace",
        includeDate: true,
        dateText: "2026-12-21",
      },
      {
        page: 1,
        x: 0.55,
        y: 0.1,
        width: 0.3,
        height: 0.1,
        kind: "image",
        imageDataUrl: `data:image/png;base64,${Buffer.from(encodePng(solidRaster(60, 24, 11))).toString("base64")}`,
      },
    ]);
    expect(signed.cryptographic).toBe(false);
    expect(signed.signatureCount).toBe(2);
    expect(signed.warnings.join(" ")).toMatch(
      /not a certificate-based cryptographic digital signature/i,
    );
    const text = await extractPdfText(signed.bytes, { separator: "none" });
    expect(text.text).toContain("Ada Lovelace");
    expect(text.text).toContain("2026-12-21");
    await expect(signPdf(source, [])).rejects.toThrow();
  });
});

describe("Phase 3 PDF engine — security, optimization and inspection", () => {
  it("protects with AES and unlocks only with the authorized password", async () => {
    const source = (await textPdf(["Confidential content"], { pages: 1 }))
      .bytes;
    await expect(protectPdf(source, {})).rejects.toThrow(/password/i);
    const protectedPdf = await protectPdf(source, {
      userPassword: "user-secret",
      ownerPassword: "owner-secret",
      algorithm: "AES-256",
      printing: "lowResolution",
      copying: false,
      modifying: false,
    });
    expect(protectedPdf.algorithm).toBe("AES-256");
    expect(protectedPdf.hasUserPassword).toBe(true);
    expect(protectedPdf.resultSize).toBeGreaterThan(source.length - 100);
    expect(() => validatePdfBytes(protectedPdf.bytes)).toThrow(/password/i);
    const encryptedInfo = await inspectPdfDocument(protectedPdf.bytes);
    expect(encryptedInfo.encrypted).toBe(true);
    // Cannot inspect metadata without password.
    expect(encryptedInfo.title).toBeNull();

    await expect(
      unlockPdf(protectedPdf.bytes, { password: "" }),
    ).rejects.toThrow(/password/i);
    await expect(
      unlockPdf(protectedPdf.bytes, { password: "wrong-password" }),
    ).rejects.toThrow();
    const unlocked = await unlockPdf(protectedPdf.bytes, {
      password: "user-secret",
    });
    expect(unlocked.wasProtected).toBe(true);
    expect(() => validatePdfBytes(unlocked.bytes)).not.toThrow();
    expect(
      (await extractPdfText(unlocked.bytes, { separator: "none" })).text,
    ).toContain("Confidential content");

    const aes128 = await protectPdf(source, {
      userPassword: "pw",
      ownerPassword: "",
      algorithm: "AES-128",
    });
    expect(aes128.algorithm).toBe("AES-128");
    await expect(
      protectPdf(source, { userPassword: "same", ownerPassword: "same" }),
    ).rejects.toThrow();

    if (POPPLER) {
      const path =
        "/private/var/folders/w0/dpn97bs93sg2h0dlntmc64l00000gn/T/opencode/phase3-encrypted.pdf";
      await import("node:fs/promises").then(({ writeFile }) =>
        writeFile(path, protectedPdf.bytes),
      );
      const info = execFileSync(
        "/opt/homebrew/bin/pdfinfo",
        ["-upw", "user-secret", path],
        { encoding: "utf8" },
      );
      expect(info).toContain("Encrypted:       yes");
      expect(info).toMatch(/Pages:\s+1/);
      expect(() =>
        execFileSync("/opt/homebrew/bin/pdfinfo", ["-upw", "wrong", path], {
          encoding: "utf8",
          stdio: "pipe",
        }),
      ).toThrow();
    }
  });

  it(
    "compresses image-heavy PDFs genuinely and handles target-size compression bounds",
    { timeout: 30_000 },
    async () => {
      const doc = await PDFDocument.create();
      const bigJpeg = await encodeImage(solidRaster(640, 480, 21), {
        format: "jpeg",
        quality: 100,
        environment: "node",
      });
      const img = await doc.embedJpg(bigJpeg);
      const page = doc.addPage([595, 842]);
      page.drawImage(img, { x: 20, y: 200, width: 555, height: 416 });
      doc.setTitle("Image heavy");
      const imageHeavy = await doc.save();
      const compressed = await compressPdf(imageHeavy, { preset: "balanced" });
      expect(compressed.imagesOptimized).toBeGreaterThanOrEqual(1);
      expect(compressed.resultSize).toBeLessThan(imageHeavy.length);
      expect(compressed.reduction).toBeGreaterThan(0.05);
      expect(compressed.keptOriginal).toBe(false);
      expect((await inspectPdf(compressed.bytes)).pageCount).toBe(1);
      if (POPPLER) {
        const textAfter = await extractPdfText(compressed.bytes, {
          separator: "none",
        });
        expect(textAfter.pageCount).toBe(1);
      }

      const textOnly = (
        await textPdf(["Small text PDF with no images"], { pages: 1 })
      ).bytes;
      const noGain = await compressPdf(textOnly, { preset: "high" });
      expect(noGain.keptOriginal).toBe(true);
      expect(noGain.bytes).toEqual(textOnly);
      expect(noGain.warnings.length).toBeGreaterThan(0);

      const heavyDoc = await PDFDocument.create();
      for (let index = 0; index < 2; index++) {
        const jpg = await encodeImage(solidRaster(700, 500, 30 + index), {
          format: "jpeg",
          quality: 100,
          environment: "node",
        });
        const embedded = await heavyDoc.embedJpg(jpg);
        const p = heavyDoc.addPage([595, 842]);
        p.drawImage(embedded, { x: 0, y: 100, width: 595, height: 600 });
      }
      const heavy = await heavyDoc.save();
      const halfTarget = Math.round(heavy.length * 0.45);
      const target = await compressPdfToTargetSize(heavy, {
        targetBytes: halfTarget,
        allowRasterize: true,
      });
      expect(target.attempts.length).toBeLessThanOrEqual(10);
      expect(target.targetMet).toBe(true);
      expect(target.resultSize).toBeLessThanOrEqual(halfTarget);
      expect((await inspectPdf(target.bytes)).pageCount).toBe(2);
      const impossible = await compressPdfToTargetSize(heavy, {
        targetBytes: 12_000,
        allowRasterize: true,
      });
      expect(impossible.attempts.length).toBeLessThanOrEqual(10);
      expect(impossible.resultSize).toBeGreaterThanOrEqual(10_000);
      expect(typeof impossible.targetMet).toBe("boolean");
      const alreadySmall = await compressPdfToTargetSize(textOnly, {
        targetBytes: textOnly.length + 10_000,
      });
      expect(alreadySmall.targetMet).toBe(true);
      expect(alreadySmall.attempts).toHaveLength(0);
    },
    30_000,
  );

  it("redacts permanently through clean raster reconstruction and strips hidden content", async () => {
    const source = (
      await textPdf(["SECRET-CODE-9988", "Public line that remains visible"], {
        pages: 1,
        metadata: true,
      })
    ).bytes;
    // Locate the first line visually: the created page places text at the top.
    const redacted = await redactPdf(
      source,
      [{ page: 1, x: 0, y: 0.0, width: 1, height: 0.16 }],
      { dpi: 120, format: "png" },
    );
    expect(redacted.rasterized).toBe(true);
    expect(redacted.textLayerPreserved).toBe(false);
    expect(redacted.regionCount).toBe(1);
    const outputText = await extractPdfText(redacted.bytes, {
      separator: "none",
    });
    expect(outputText.text).toBe("");
    expect(outputText.likelyScanned).toBe(true);
    // Raw bytes now contain only the image stream, not the original text.
    const rawLatin = Buffer.from(redacted.bytes).toString("latin1");
    expect(rawLatin).not.toContain("SECRET-CODE-9988");
    expect(rawLatin).not.toContain("Public line");
    const info = await inspectPdfDocument(redacted.bytes);
    expect(info.title).toBeNull();
    expect(info.annotationCount).toBe(0);
    expect(info.hasForms).toBe(false);
    expect(info.attachments).toHaveLength(0);
    // The redaction region is black in the rendered result.
    const rendered = await renderPdfPages(redacted.bytes, {
      pages: "1",
      format: "png",
      dpi: 72,
    });
    const raster = decodePng(rendered.pages[0]!.bytes);
    const sampleX = Math.floor(raster.width * 0.5);
    const sampleY = Math.floor(raster.height * 0.07);
    const offset = (sampleY * raster.width + sampleX) * 4;
    expect(raster.data[offset]).toBeLessThan(10);
    expect(raster.data[offset + 1]).toBeLessThan(10);
    expect(raster.data[offset + 2]).toBeLessThan(10);
    await expect(redactPdf(source, [])).rejects.toThrow();
    await expect(
      redactPdf(source, [{ page: 1, x: 0.9, y: 0.9, width: 0.5, height: 0.5 }]),
    ).rejects.toThrow();
  });

  it("repairs truncated and broken-xref PDFs and rejects unrecoverable files", async () => {
    const source = (
      await textPdf(["Repairable content", "Page two"], { pages: 2 })
    ).bytes;
    const truncated = source.slice(0, source.length - 25);
    const repairedTruncated = await repairPdf(truncated);
    expect(repairedTruncated.recovered).toBe(true);
    expect(repairedTruncated.pageCount).toBe(2);
    expect(
      (await extractPdfText(repairedTruncated.bytes, { separator: "none" }))
        .text,
    ).toContain("Repairable content");

    const badXrefText = Buffer.from(source)
      .toString("latin1")
      .replace(/startxref\s+\d+/, "startxref\n999999");
    const badXref = await repairPdf(new TextEncoder().encode(badXrefText));
    expect(badXref.recovered).toBe(true);
    expect(badXref.pageCount).toBe(2);

    const withJunk = new Uint8Array(source.length + 8);
    withJunk.set(new TextEncoder().encode("JUNK123\n"));
    withJunk.set(source, 8);
    const repairedJunk = await repairPdf(withJunk);
    expect(repairedJunk.repairs.join(" ")).toMatch(/leading data/i);

    await expect(
      repairPdf(new TextEncoder().encode("not a pdf at all")),
    ).rejects.toThrow(/repair|header/i);
  });

  it("inspects metadata, fonts, annotations, forms, attachments, signatures and encryption status", async () => {
    const source = (
      await textPdf(["Inspected document body"], { pages: 2, metadata: true })
    ).bytes;
    const annotated = await addAnnotations(source, [
      { type: "highlight", page: 1, x: 0.1, y: 0.1, width: 0.4, height: 0.06 },
      {
        type: "note",
        page: 2,
        x: 0.8,
        y: 0.1,
        width: 0.05,
        height: 0.04,
        text: "A note",
      },
    ]);
    const info = await inspectPdfDocument(annotated.bytes, {
      filename: "sample.pdf",
    });
    expect(info.filename).toBe("sample.pdf");
    expect(info.pageCount).toBe(2);
    expect(info.version).toBe("1.7");
    expect(info.pages[0]).toMatchObject({
      width: 300,
      height: 400,
      orientation: "portrait",
    });
    expect(info.title).toBe("Sample title");
    expect(info.encrypted).toBe(false);
    expect(info.annotationCount).toBeGreaterThanOrEqual(2);
    expect(info.annotationTypes.Highlight).toBe(1);
    expect(info.annotationTypes.Text).toBe(1);
    expect(
      info.embeddedFonts.some((font) => font.name.includes("Helvetica")),
    ).toBe(true);
    expect(info.distinctPageSizes).toEqual(["300 × 400 pt"]);

    const withAttachment = await PDFDocument.load(annotated.bytes);
    await withAttachment.attach(
      new TextEncoder().encode("attachment content"),
      "notes.txt",
      {
        mimeType: "text/plain",
        description: "Test attachment",
      },
    );
    const attachedBytes = await withAttachment.save();
    const attachedInfo = await inspectPdfDocument(attachedBytes);
    expect(attachedInfo.attachments[0]).toMatchObject({
      name: "notes.txt",
      mimeType: "text/plain",
    });
    expect(attachedInfo.hasJavaScript).toBe(false);
  });

  it("compares PDFs by metadata, text and visual pages and reports changes", async () => {
    const a = (
      await textPdf(["Original line one", "Shared second page"], {
        pages: 2,
        metadata: true,
      })
    ).bytes;
    const bDoc = await PDFDocument.create();
    const font = await bDoc.embedFont(StandardFonts.Helvetica);
    const pageOne = bDoc.addPage([300, 400]);
    pageOne.drawText("CHANGED line one", {
      x: 48,
      y: 336,
      size: 14,
      font,
      color: rgb(0.1, 0.1, 0.1),
    });
    const pageTwo = bDoc.addPage([300, 400]);
    pageTwo.drawText("Shared second page 2", {
      x: 48,
      y: 336,
      size: 14,
      font,
      color: rgb(0.1, 0.1, 0.1),
    });
    const pageThree = bDoc.addPage([300, 400]);
    pageThree.drawText("Only in document B", {
      x: 48,
      y: 336,
      size: 14,
      font,
      color: rgb(0.1, 0.1, 0.1),
    });
    bDoc.setTitle("Different title");
    const b = await bDoc.save();

    const diff = await comparePdfs(a, b, { dpi: 60 });
    expect(diff.pageCountA).toBe(2);
    expect(diff.pageCountB).toBe(3);
    expect(diff.metadataChanged).toContain("pageCount");
    expect(diff.metadataChanged).toContain("title");
    expect(diff.changedPages).toContain(1);
    expect(diff.addedPages).toEqual([3]);
    expect(diff.removedPages).toEqual([]);
    expect(diff.pages[0]!.textEqual).toBe(false);
    expect(diff.pages[0]!.visualDifference).toBeGreaterThan(0);
    expect(diff.diffImages.length).toBeGreaterThanOrEqual(1);
    expect(diff.reportText).toContain("Utilora PDF comparison report");
    expect(diff.identicalVisual).toBe(false);

    const same = await comparePdfs(a, a, { dpi: 60 });
    expect(same.changedPages).toEqual([]);
    expect(same.identicalText).toBe(true);
    expect(same.identicalVisual).toBe(true);
    expect(same.diffImages).toHaveLength(0);
  });

  it("runs English OCR and creates a searchable PDF with an invisible text layer", async () => {
    // Render a PNG with clearly legible text.
    const width = 600;
    const height = 200;
    // Fill white background and draw black text using Node Canvas.
    const canvasModule =
      await import("../packages/pdf-engine/node_modules/@napi-rs/canvas/index.js");
    const canvas = canvasModule.createCanvas(width, height);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);
    ctx.fillStyle = "#000000";
    ctx.font = "bold 56px sans-serif";
    ctx.fillText("HELLO OCR WORLD", 30, 120);
    const png = new Uint8Array(canvas.toBuffer("image/png"));
    const scanPdf = await imagesToPdf([{ name: "scan.png", bytes: png }], {
      pageSize: "custom",
      width: 600,
      height: 200,
      margin: 0,
      fit: "stretch",
    });
    expect((await extractPdfText(scanPdf.bytes)).likelyScanned).toBe(true);
    const langPath = join(process.cwd(), "apps/web/public/ocr");
    const result = await ocrPdf(scanPdf.bytes, {
      language: "eng",
      output: "searchable-pdf",
      dpi: 200,
      preprocess: "grayscale",
      assets: {
        langPath,
        cachePath:
          "/private/var/folders/w0/dpn97bs93sg2h0dlntmc64l00000gn/T/opencode/ocr-cache",
      },
    });
    expect(result.searchable).toBe(true);
    expect(result.text.toUpperCase()).toContain("HELLO");
    expect(result.text.toUpperCase()).toContain("OCR");
    expect(result.pdfBytes).toBeTruthy();
    expect(result.averageConfidence).toBeGreaterThan(30);
    const searchableText = await extractPdfText(result.pdfBytes!, {
      separator: "none",
    });
    expect(searchableText.text.toUpperCase()).toContain("HELLO");
    expect(searchableText.text.toUpperCase()).toContain("WORLD");
    await expect(
      ocrPdf(scanPdf.bytes, { language: "xyz" as never }),
    ).rejects.toThrow(/language/i);
  }, 60_000);
});
