import { crc32 } from "@utilora/file-core";
import { PdfEngineError, validatePdfBytes } from "./core.ts";
import {
  extractPdfText,
  openPdfWithPdfJs,
  type ExtractTextOptions,
  type PdfTextPage,
} from "./rendering.ts";
import { parsePageRange } from "./pages.ts";

export const OFFICE_TO_PDF_STATUS = {
  available: false,
  reason:
    "High-fidelity Word/Excel/PowerPoint to PDF conversion requires an isolated document conversion service (for example LibreOffice or OnlyOffice running outside ordinary Cloudflare Workers). No such paid/isolated service is configured in this build.",
  requiredInfrastructure: [
    "Isolated conversion service with LibreOffice/OnlyOffice (Cloudflare Container, dedicated Worker container or external service)",
    "Private R2 temporary storage with owner-scoped, expiring uploads and downloads",
    "Explicit user consent before any document is uploaded",
    "Queue/Workflow orchestration for timeouts, cancellation, retries and cleanup",
  ],
} as const;

function requireText(
  result: Awaited<ReturnType<typeof extractPdfText>>,
  tool: string,
) {
  if (result.likelyScanned || result.totalChars === 0)
    throw new PdfEngineError(
      "NO_TEXT_LAYER",
      `This PDF has little or no embedded text, so ${tool} cannot create a meaningful editable document. Run OCR PDF first to add a searchable text layer.`,
    );
}

export async function pdfToWord(
  input: Uint8Array | ArrayLike<number>,
  options: ExtractTextOptions & { title?: string } = {},
) {
  const inputBytes = validatePdfBytes(input);
  const result = await extractPdfText(inputBytes, {
    ...options,
    separator: "none",
    maxPages: options.maxPages ?? 150,
    normalizeWhitespace: false,
  });
  requireText(result, "PDF to Word");
  const docx = await import("docx");
  const { Document, Packer, Paragraph, TextRun, HeadingLevel, PageBreak } =
    docx;
  const allSizes = result.pages
    .flatMap((page) => page.lines.map((line) => line.fontSize))
    .filter((size) => size > 0)
    .sort((a, b) => a - b);
  const medianSize = allSizes[Math.floor(allSizes.length / 2)] ?? 11;
  const children: InstanceType<typeof Paragraph>[] = [];
  let paragraphCount = 0;
  let wordCount = 0;
  const pageBreakBetween = options.pages ? false : true;
  for (const [pageIndex, page] of result.pages.entries()) {
    type ParagraphDraft = {
      text: string;
      fontSize: number;
      heading?: 1 | 2 | 3;
      bullet?: boolean;
    };
    const drafts: ParagraphDraft[] = [];
    let previousLine: PdfTextPage["lines"][number] | null = null;
    for (const line of page.lines) {
      wordCount += line.text.split(/\s+/).filter(Boolean).length;
      const ratio = line.fontSize / medianSize;
      const bulletMatch = /^(?:[-•*]|\u2022)\s+(.*)$/.exec(line.text);
      const heading: ParagraphDraft["heading"] =
        !bulletMatch && line.text.length <= 140 && ratio >= 1.75
          ? 1
          : !bulletMatch && line.text.length <= 140 && ratio >= 1.45
            ? 2
            : !bulletMatch && line.text.length <= 140 && ratio >= 1.25
              ? 3
              : undefined;
      const previous = drafts[drafts.length - 1];
      const verticalGap = previousLine ? previousLine.y - line.y : Infinity;
      const sameParagraph =
        previous &&
        !heading &&
        !bulletMatch &&
        !previous.heading &&
        !previous.bullet &&
        previousLine &&
        Math.abs(previous.fontSize - line.fontSize) <=
          Math.max(1, previous.fontSize * 0.15) &&
        verticalGap <= Math.max(previousLine.fontSize, line.fontSize) * 1.55;
      if (sameParagraph && previous) {
        previous.text += `${/\-$/.test(previous.text) ? "" : " "}${line.text}`;
      } else {
        drafts.push({
          text: bulletMatch ? bulletMatch[1]! : line.text,
          fontSize: line.fontSize,
          heading,
          bullet: Boolean(bulletMatch),
        });
      }
      previousLine = line;
    }
    for (const draft of drafts) {
      paragraphCount++;
      if (draft.heading) {
        children.push(
          new Paragraph({
            heading:
              draft.heading === 1
                ? HeadingLevel.HEADING_1
                : draft.heading === 2
                  ? HeadingLevel.HEADING_2
                  : HeadingLevel.HEADING_3,
            children: [
              new TextRun({
                text: draft.text,
                bold: true,
                size: Math.min(
                  96,
                  Math.max(24, Math.round(draft.fontSize * 2)),
                ),
              }),
            ],
          }),
        );
      } else {
        children.push(
          new Paragraph({
            ...(draft.bullet ? { bullet: { level: 0 } } : {}),
            spacing: { after: 100, line: 276 },
            children: [
              new TextRun({
                text: draft.text,
                size: Math.min(
                  48,
                  Math.max(16, Math.round(Math.min(draft.fontSize, 18) * 2)),
                ),
              }),
            ],
          }),
        );
      }
    }
    if (pageIndex < result.pages.length - 1 && pageBreakBetween)
      children.push(new Paragraph({ children: [new PageBreak()] }));
  }
  if (!children.length) children.push(new Paragraph({ text: "" }));
  const document = new Document({
    ...(options.title ? { title: options.title } : {}),
    creator: "Utilora PDF Engine",
    description: "Editable text reconstruction from a PDF",
    sections: [{ children }],
  });
  const blob = await Packer.toBlob(document);
  const outBytes = new Uint8Array(await blob.arrayBuffer());
  options.progress?.(1);
  return {
    bytes: outBytes,
    pageCount: result.pageCount,
    extractedPages: result.extractedPages,
    paragraphCount,
    wordCount,
    warnings: [
      "Text and basic heading/bullet structure are reconstructed into editable Word paragraphs. Complex multi-column layouts, tables, images, exact fonts, headers/footers and styling are not preserved.",
      "This is an editable reconstruction, not a pixel-perfect PDF-to-Word facsimile and not an image-only document.",
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* PDF → Excel (table reconstruction from text positions)                     */
/* -------------------------------------------------------------------------- */

type TableItem = {
  x: number;
  y: number;
  width: number;
  text: string;
  fontSize: number;
};

async function extractPageTableItems(
  bytes: Uint8Array,
  pagesSpec: string,
): Promise<
  {
    page: number;
    width: number;
    height: number;
    items: TableItem[];
    rows: string[][];
  }[]
> {
  const { pdf, destroy } = await openPdfWithPdfJs(bytes, { validate: false });
  try {
    const pageCount = pdf.numPages;
    const selected = parsePageRange(pagesSpec, pageCount);
    const pages: {
      page: number;
      width: number;
      height: number;
      items: TableItem[];
      rows: string[][];
    }[] = [];
    for (const pageNumber of selected) {
      const page = await pdf.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items: TableItem[] = [];
      for (const raw of content.items) {
        if (!raw || typeof raw !== "object" || !("str" in raw)) continue;
        const item = raw as {
          str: string;
          transform: number[];
          width: number;
          height: number;
        };
        const text = item.str.replace(/\s+/g, " ").trim();
        if (!text) continue;
        const fontSize =
          Number(item.height) ||
          Math.hypot(item.transform[2] ?? 0, item.transform[3] ?? 0) ||
          10;
        items.push({
          x: Number(item.transform[4] ?? 0),
          y: Number(item.transform[5] ?? 0),
          width: Number(item.width) || 0,
          text,
          fontSize,
        });
      }
      // Group items into visual rows by y coordinate.
      items.sort((a, b) => b.y - a.y || a.x - b.x);
      const rowGroups: { y: number; fontSize: number; items: TableItem[] }[] =
        [];
      for (const item of items) {
        const last = rowGroups[rowGroups.length - 1];
        const tolerance = Math.max(
          2.5,
          Math.min(item.fontSize, last?.fontSize ?? item.fontSize) * 0.55,
        );
        if (last && Math.abs(last.y - item.y) <= tolerance) {
          last.items.push(item);
          last.fontSize = Math.max(last.fontSize, item.fontSize);
        } else {
          rowGroups.push({ y: item.y, fontSize: item.fontSize, items: [item] });
        }
      }
      // Determine column x-clusters across the page.
      const xPositions = items.map((item) => item.x).sort((a, b) => a - b);
      const clusters: number[] = [];
      const clusterTolerance = 14;
      for (const x of xPositions) {
        const last = clusters[clusters.length - 1];
        if (last === undefined || x - last > clusterTolerance) clusters.push(x);
      }
      const columns = clusters.slice(0, 40);
      const rows: string[][] = [];
      for (const group of rowGroups) {
        const sorted = [...group.items].sort((a, b) => a.x - b.x);
        if (columns.length <= 1 || sorted.length === 1) {
          // Prose line: keep as a single cell (or split wide gaps into cells).
          if (sorted.length === 1) {
            rows.push([sorted[0]!.text]);
            continue;
          }
        }
        const cells: string[] = Array.from(
          { length: Math.max(1, columns.length) },
          () => "",
        );
        for (const item of sorted) {
          let nearest = 0;
          let bestDistance = Infinity;
          for (let i = 0; i < columns.length; i++) {
            const distance = Math.abs(columns[i]! - item.x);
            if (distance < bestDistance) {
              bestDistance = distance;
              nearest = i;
            }
          }
          cells[nearest] = cells[nearest]
            ? `${cells[nearest]} ${item.text}`
            : item.text;
        }
        // Trim trailing empty cells.
        while (cells.length > 1 && cells[cells.length - 1] === "") cells.pop();
        rows.push(cells);
      }
      pages.push({
        page: pageNumber,
        width: viewport.width,
        height: viewport.height,
        items,
        rows,
      });
      page.cleanup();
    }
    return pages;
  } finally {
    await destroy();
  }
}

function officeXmlEscape(value: string) {
  return (
    value
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&apos;")
      // XML 1.0 forbids most control characters even when escaped.
      .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
  );
}

function columnLetters(index: number) {
  let value = index + 1;
  let result = "";
  while (value > 0) {
    const remainder = (value - 1) % 26;
    result = String.fromCharCode(65 + remainder) + result;
    value = Math.floor((value - 1) / 26);
  }
  return result;
}

function xlsxSheetXml(rows: (string | number)[][]) {
  const rowXml = rows
    .map((row, rowIndex) => {
      const cells = row
        .map((cell, columnIndex) => {
          const ref = `${columnLetters(columnIndex)}${rowIndex + 1}`;
          if (typeof cell === "number" && Number.isFinite(cell)) {
            return `<c r="${ref}"><v>${cell}</v></c>`;
          }
          const text = cell === undefined || cell === null ? "" : String(cell);
          if (!text) return "";
          return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${officeXmlEscape(text)}</t></is></c>`;
        })
        .join("");
      return cells ? `<row r="${rowIndex + 1}">${cells}</row>` : "";
    })
    .join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>${rowXml}</sheetData></worksheet>`;
}

function safeSheetName(name: string, used: Set<string>) {
  const base =
    name
      .replace(/[\\/*?:[\]]/g, " ")
      .trim()
      .slice(0, 31) || "Sheet";
  let candidate = base;
  let counter = 2;
  while (used.has(candidate.toLowerCase())) {
    const suffix = ` (${counter})`;
    candidate = `${base.slice(0, 31 - suffix.length)}${suffix}`;
    counter += 1;
  }
  used.add(candidate.toLowerCase());
  return candidate;
}

/** Minimal stored-ZIP writer for OOXML packages (no external dependency). */
function storedZip(files: { name: string; bytes: Uint8Array }[]) {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const nameBytes = encoder.encode(file.name);
    const checksum = crc32(file.bytes) >>> 0;
    const size = file.bytes.length;
    const local = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(local.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true);
    lv.setUint16(8, 0, true);
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0x0021, true);
    lv.setUint32(14, checksum, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    local.set(nameBytes, 30);
    localParts.push(local, file.bytes);

    const central = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(central.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0x0021, true);
    cv.setUint32(16, checksum, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    central.set(nameBytes, 46);
    centralParts.push(central);
    offset += local.length + size;
  }
  const centralSize = centralParts.reduce((sum, part) => sum + part.length, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);
  const total = offset + centralSize + eocd.length;
  const out = new Uint8Array(total);
  let cursor = 0;
  for (const part of [...localParts, ...centralParts, eocd]) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out;
}

function xlsxWorkbook(sheets: { name: string; rows: (string | number)[][] }[]) {
  const encoder = new TextEncoder();
  const xml = (value: string) => encoder.encode(value);
  const sheetOverrides = sheets
    .map(
      (_, index) =>
        `<Override PartName="/xl/worksheets/sheet${index + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`,
    )
    .join("");
  const sheetEntries = sheets
    .map(
      (sheet, index) =>
        `<sheet name="${officeXmlEscape(sheet.name)}" sheetId="${index + 1}" r:id="rId${index + 1}"/>`,
    )
    .join("");
  const sheetRels = sheets
    .map(
      (_, index) =>
        `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${index + 1}.xml"/>`,
    )
    .join("");
  const files: { name: string; bytes: Uint8Array }[] = [
    {
      name: "[Content_Types].xml",
      bytes: xml(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${sheetOverrides}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>`,
      ),
    },
    {
      name: "_rels/.rels",
      bytes: xml(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
      ),
    },
    {
      name: "xl/workbook.xml",
      bytes: xml(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>${sheetEntries}</sheets></workbook>`,
      ),
    },
    {
      name: "xl/_rels/workbook.xml.rels",
      bytes: xml(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheetRels}<Relationship Id="rId${sheets.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`,
      ),
    },
    {
      name: "xl/styles.xml",
      bytes: xml(
        `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="1"><font><sz val="11"/><name val="Calibri"/></font></fonts><fills count="1"><fill><patternFill patternType="none"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/></cellXfs></styleSheet>`,
      ),
    },
    ...sheets.map((sheet, index) => ({
      name: `xl/worksheets/sheet${index + 1}.xml`,
      bytes: xml(xlsxSheetXml(sheet.rows)),
    })),
  ];
  return storedZip(files);
}

export async function pdfToExcel(
  input: Uint8Array | ArrayLike<number>,
  options: {
    pages?: string;
    layout?: "per-page" | "single-sheet";
    maxPages?: number;
    progress?: (value: number) => void;
  } = {},
) {
  const bytes = validatePdfBytes(input);
  const pages = await extractPageTableItems(bytes, options.pages ?? "all");
  if (pages.length > (options.maxPages ?? 100))
    throw new PdfEngineError(
      "PDF_TOO_MANY_PAGES",
      `PDF to Excel supports up to ${options.maxPages ?? 100} selected pages per run.`,
    );
  const totalItems = pages.reduce((sum, page) => sum + page.items.length, 0);
  if (totalItems === 0)
    throw new PdfEngineError(
      "NO_TEXT_LAYER",
      "No embedded text was found. This PDF is probably scanned; run OCR PDF first, then convert the searchable PDF to Excel.",
    );
  const rowsTotal = pages.reduce((sum, page) => sum + page.rows.length, 0);
  if (rowsTotal > 20_000)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "The PDF contains more than 20,000 text rows. Select fewer pages.",
    );
  const layout = options.layout ?? "per-page";
  const sheets: { name: string; rows: (string | number)[][] }[] = [];
  const usedNames = new Set<string>();
  let maxColumns = 1;
  if (layout === "single-sheet") {
    const allRows: (string | number)[][] = [];
    for (const page of pages) {
      allRows.push([`Page ${page.page}`]);
      for (const row of page.rows) {
        maxColumns = Math.max(maxColumns, row.length);
        allRows.push(row as (string | number)[]);
      }
      allRows.push([]);
    }
    sheets.push({
      name: safeSheetName("Extracted data", usedNames),
      rows: allRows,
    });
  } else {
    for (const page of pages) {
      for (const row of page.rows)
        maxColumns = Math.max(maxColumns, row.length);
      sheets.push({
        name: safeSheetName(`Page ${page.page}`, usedNames),
        rows: page.rows as (string | number)[][],
      });
    }
  }
  const outBytes = xlsxWorkbook(sheets);
  const workbookSheetCount = sheets.length;
  options.progress?.(1);
  return {
    bytes: outBytes,
    pageCount: pages.length,
    sheetCount: workbookSheetCount,
    rowCount: rowsTotal,
    columnCount: Math.min(maxColumns, 40),
    warnings: [
      "Cells are reconstructed from text positions using row and column clustering. Merged cells, colours, formulas, charts and exact print layout are not preserved.",
      "Review extracted tables before relying on them; scanned PDFs must be OCR-processed first.",
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* PDF → PowerPoint                                                            */
/* -------------------------------------------------------------------------- */

export async function pdfToPowerPoint(
  input: Uint8Array | ArrayLike<number>,
  options: ExtractTextOptions & { title?: string } = {},
) {
  const bytes = validatePdfBytes(input);
  const result = await extractPdfText(bytes, {
    ...options,
    separator: "none",
    maxPages: options.maxPages ?? 100,
    normalizeWhitespace: false,
  });
  requireText(result, "PDF to PowerPoint");
  const mod = await import("pptxgenjs");
  const PptxGenJS = (mod.default ?? mod) as unknown as new () => {
    layout: string;
    title: string;
    author: string;
    subject: string;
    addSlide: () => {
      background: { color: string };
      addText: (text: string, options: Record<string, unknown>) => void;
    };
    write: (options: {
      outputType: string;
    }) => Promise<ArrayBuffer | Uint8Array | Blob>;
  };
  const deck = new PptxGenJS();
  deck.layout = "LAYOUT_16x9";
  if (options.title) deck.title = options.title.slice(0, 200);
  deck.author = "Utilora PDF Engine";
  deck.subject = "Editable text reconstruction from a PDF";
  const slideWidthIn = 13.333;
  const slideHeightIn = 7.5;
  const marginIn = 0.35;
  const usableW = slideWidthIn - marginIn * 2;
  const usableH = slideHeightIn - marginIn * 2;
  let textBoxCount = 0;
  for (const page of result.pages) {
    const slide = deck.addSlide();
    slide.background = { color: "FFFFFF" };
    const scaleX = usableW / Math.max(1, page.width);
    const scaleY = usableH / Math.max(1, page.height);
    for (const line of page.lines) {
      const x = marginIn + Math.max(0, line.x) * scaleX;
      const topFromTop = page.height - line.y - line.fontSize * 0.95;
      const y = marginIn + Math.max(0, topFromTop) * scaleY;
      const width = Math.max(
        0.8,
        Math.min(
          usableW - (x - marginIn),
          (line.width + line.fontSize * 2) * scaleX,
        ),
      );
      const height = Math.max(0.22, line.fontSize * 1.5 * scaleY);
      const fontSize = Math.max(
        7,
        Math.min(60, Math.round(line.fontSize * scaleY * 72 * 10) / 10),
      );
      slide.addText(line.text, {
        x,
        y: Math.min(y, slideHeightIn - height - marginIn / 2),
        w: Math.min(width, usableW),
        h: height,
        fontSize,
        fontFace: "Arial",
        color: "111827",
        margin: 0,
        breakLine: false,
        valign: "top",
        fit: "shrink",
      });
      textBoxCount++;
    }
    if (!page.lines.length)
      slide.addText(`Page ${page.page}`, {
        x: marginIn,
        y: marginIn,
        w: usableW,
        h: 0.4,
        fontSize: 12,
        color: "6B7280",
        fontFace: "Arial",
      });
  }
  const written = await deck.write({ outputType: "arraybuffer" });
  let outBytes: Uint8Array;
  if (written instanceof Uint8Array) outBytes = written;
  else if (typeof Blob !== "undefined" && written instanceof Blob)
    outBytes = new Uint8Array(await written.arrayBuffer());
  else outBytes = new Uint8Array(written as ArrayBuffer);
  options.progress?.(1);
  return {
    bytes: outBytes,
    pageCount: result.pageCount,
    slideCount: result.pages.length,
    textBoxCount,
    warnings: [
      "Each PDF page becomes one 16:9 slide with editable text boxes positioned from the PDF text layout. Images, charts, drawings and exact fonts/layout are not reproduced.",
      "Scanned PDFs need OCR PDF first to create a searchable source.",
    ],
  };
}
