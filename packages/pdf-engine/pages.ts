import {
  MAX_PAGES,
  PdfEngineError,
  assertPageCount,
  copyMetadata,
  loadPdfDocument,
  loadPdfLib,
  normalizeRotation,
  serializePdf,
  toUint8Array,
  type PdfDocumentType,
  type PDFPage,
} from "./core.ts";
import { invertMatrix, pdfRect, visualFrame, withMatrix } from "./visual.ts";

export type PdfPageInfo = {
  page: number;
  width: number;
  height: number;
  rotation: number;
};

export type PdfOperationResult = {
  bytes: Uint8Array;
  pageCount: number;
  originalSize: number;
  resultSize: number;
  pages: number[];
};

export type PdfSource = {
  name?: string;
  bytes: Uint8Array | ArrayLike<number>;
};

export type PagePlanItem = {
  /** 0-based index into the supplied source documents. Defaults to 0. */
  source?: number;
  /** 1-based page number in that source document. */
  page: number;
  /** Additional clockwise rotation in degrees (multiple of 90). */
  rotation?: number;
};

/** Parse "1,3-5,last" page specifications into unique 1-based page numbers. */
export function parsePageRange(spec: string, pageCount: number): number[] {
  return parsePageList(spec, pageCount, { allowDuplicates: false, sort: true });
}

export function parsePageList(
  spec: string,
  pageCount: number,
  options: { allowDuplicates?: boolean; sort?: boolean } = {},
): number[] {
  if (!Number.isInteger(pageCount) || pageCount < 1)
    throw new PdfEngineError("INVALID_PAGE_RANGE", "Document has no pages.");
  const raw = spec.trim().toLowerCase();
  if (!raw)
    throw new PdfEngineError(
      "INVALID_PAGE_RANGE",
      "Enter page numbers, for example 1,3-5.",
    );
  if (raw === "all")
    return Array.from({ length: pageCount }, (_, index) => index + 1);
  const pages: number[] = [];
  const seen = new Set<number>();
  for (const part of raw.split(",")) {
    const token = part.trim();
    if (!token) continue;
    const range = /^(\d+|last)(?:\s*-\s*(\d+|last))?$/.exec(token);
    if (!range)
      throw new PdfEngineError(
        "INVALID_PAGE_RANGE",
        `“${token}” is not a valid page or range.`,
      );
    const parse = (value: string) =>
      value === "last" ? pageCount : Number(value);
    const start = parse(range[1]!);
    const end = range[2] ? parse(range[2]) : start;
    if (
      !Number.isInteger(start) ||
      !Number.isInteger(end) ||
      start < 1 ||
      end < 1 ||
      start > pageCount ||
      end > pageCount
    )
      throw new PdfEngineError(
        "INVALID_PAGE_RANGE",
        `Page numbers must be between 1 and ${pageCount}.`,
      );
    if (start > end)
      throw new PdfEngineError(
        "INVALID_PAGE_RANGE",
        "Range start must not exceed range end.",
      );
    for (let page = start; page <= end; page++) {
      if (!options.allowDuplicates && seen.has(page)) continue;
      pages.push(page);
      seen.add(page);
      if (pages.length > MAX_PAGES * 2)
        throw new PdfEngineError(
          "INVALID_PAGE_RANGE",
          "Too many pages selected.",
        );
    }
  }
  if (!pages.length)
    throw new PdfEngineError("INVALID_PAGE_RANGE", "No pages selected.");
  return options.sort ? [...new Set(pages)].sort((a, b) => a - b) : pages;
}

/** Parse groups separated by ";" or newlines, e.g. "1-3; 4-6; 7". */
export function parsePageGroups(spec: string, pageCount: number): number[][] {
  const raw = spec.trim();
  if (!raw)
    throw new PdfEngineError(
      "INVALID_PAGE_RANGE",
      "Enter page groups, for example 1-3;4-6.",
    );
  const groups = raw
    .split(/[;\n]+/)
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => parsePageList(part, pageCount, { sort: true }));
  if (!groups.length)
    throw new PdfEngineError("INVALID_PAGE_RANGE", "No page groups provided.");
  const total = groups.reduce((sum, group) => sum + group.length, 0);
  if (total > MAX_PAGES * 2)
    throw new PdfEngineError("INVALID_PAGE_RANGE", "Too many pages selected.");
  return groups;
}

async function saveOutput(doc: PdfDocumentType) {
  return serializePdf(doc, { useObjectStreams: true });
}

async function copyPlanToDocument(
  sources: { doc: PdfDocumentType; bytes: Uint8Array }[],
  plan: PagePlanItem[],
): Promise<{ bytes: Uint8Array; pageCount: number }> {
  if (!plan.length)
    throw new PdfEngineError(
      "INVALID_ORDER",
      "The output must contain at least one page.",
    );
  if (plan.length > MAX_PAGES)
    throw new PdfEngineError(
      "INVALID_ORDER",
      `The output cannot exceed ${MAX_PAGES} pages.`,
    );
  const { PDFDocument, degrees } = await loadPdfLib();
  const output = await PDFDocument.create();
  copyMetadata(sources[0]!.doc, output);
  for (const item of plan) {
    const sourceIndex = item.source ?? 0;
    const source = sources[sourceIndex];
    if (!source)
      throw new PdfEngineError(
        "INVALID_ORDER",
        `Page plan references missing source document ${sourceIndex + 1}.`,
      );
    const sourcePageCount = source.doc.getPageCount();
    if (
      !Number.isInteger(item.page) ||
      item.page < 1 ||
      item.page > sourcePageCount
    )
      throw new PdfEngineError(
        "INVALID_PAGE_RANGE",
        `Page ${item.page} is outside document ${sourceIndex + 1} (1-${sourcePageCount}).`,
      );
    const rotation = item.rotation ?? 0;
    if (!Number.isFinite(rotation) || rotation % 90 !== 0)
      throw new PdfEngineError(
        "INVALID_ROTATION",
        "Rotation adjustments must be multiples of 90 degrees.",
      );
    const [copied] = await output.copyPages(source.doc, [item.page - 1]);
    if (!copied)
      throw new PdfEngineError(
        "INVALID_PAGE_RANGE",
        `Page ${item.page} could not be copied.`,
      );
    const delta = normalizeRotation(rotation);
    if (delta !== 0) {
      const current = normalizeRotation(copied.getRotation().angle ?? 0);
      copied.setRotation(degrees(normalizeRotation(current + delta)));
    }
    output.addPage(copied);
  }
  const bytes = await saveOutput(output);
  return { bytes, pageCount: output.getPageCount() };
}

export function parsePagePlan(
  input: string | PagePlanItem[] | undefined,
  sourceCount: number,
): PagePlanItem[] | null {
  if (input === undefined || input === null) return null;
  let value: unknown = input;
  if (typeof input === "string") {
    const trimmed = input.trim();
    if (!trimmed) return null;
    try {
      value = JSON.parse(trimmed);
    } catch {
      throw new PdfEngineError(
        "INVALID_ORDER",
        "Page plan is not valid JSON. Remove the custom page plan or reload the organizer.",
      );
    }
  }
  if (!Array.isArray(value))
    throw new PdfEngineError(
      "INVALID_ORDER",
      "Page plan must be a list of pages.",
    );
  if (value.length === 0)
    throw new PdfEngineError(
      "INVALID_ORDER",
      "The page plan is empty. Add at least one page.",
    );
  if (value.length > MAX_PAGES)
    throw new PdfEngineError(
      "INVALID_ORDER",
      `The page plan cannot contain more than ${MAX_PAGES} pages.`,
    );
  return value.map((item, index) => {
    if (!item || typeof item !== "object")
      throw new PdfEngineError(
        "INVALID_ORDER",
        `Page plan item ${index + 1} is invalid.`,
      );
    const record = item as Record<string, unknown>;
    const source = record.source === undefined ? 0 : Number(record.source);
    const page = Number(record.page);
    const rotation =
      record.rotation === undefined ? 0 : Number(record.rotation);
    if (!Number.isInteger(source) || source < 0 || source >= sourceCount)
      throw new PdfEngineError(
        "INVALID_ORDER",
        `Page plan item ${index + 1} references an unknown source document.`,
      );
    if (!Number.isInteger(page) || page < 1)
      throw new PdfEngineError(
        "INVALID_ORDER",
        `Page plan item ${index + 1} has an invalid page number.`,
      );
    if (!Number.isFinite(rotation) || rotation % 90 !== 0)
      throw new PdfEngineError(
        "INVALID_ROTATION",
        `Page plan item ${index + 1} has an invalid rotation.`,
      );
    return { source, page, rotation };
  });
}

/** Apply an ordered page plan across one or more source PDFs. */
export async function applyPagePlan(
  inputs: (Uint8Array | ArrayLike<number>)[],
  planInput: string | PagePlanItem[],
  options: { progress?: (value: number) => void } = {},
): Promise<PdfOperationResult> {
  if (!inputs.length)
    throw new PdfEngineError("INVALID_INPUT", "Add at least one PDF.");
  if (inputs.length > 30)
    throw new PdfEngineError("INVALID_INPUT", "Too many PDF documents.");
  const sources = [];
  let originalSize = 0;
  for (const input of inputs) {
    const bytes = toUint8Array(input);
    const doc = await loadPdfDocument(bytes);
    assertPageCount(doc.getPageCount());
    originalSize += bytes.length;
    sources.push({ doc, bytes });
  }
  const plan = parsePagePlan(planInput, sources.length);
  if (!plan)
    throw new PdfEngineError("INVALID_ORDER", "A page plan is required.");
  options.progress?.(0.1);
  const result = await copyPlanToDocument(sources, plan);
  options.progress?.(1);
  return {
    bytes: result.bytes,
    pageCount: result.pageCount,
    originalSize,
    resultSize: result.bytes.length,
    pages: plan.map((item, index) => item.page ?? index + 1),
  };
}

async function loadSources(inputs: (Uint8Array | ArrayLike<number>)[]) {
  const sources = [];
  let originalSize = 0;
  for (const input of inputs) {
    const bytes = toUint8Array(input);
    const doc = await loadPdfDocument(bytes);
    assertPageCount(doc.getPageCount());
    originalSize += bytes.length;
    sources.push({ doc, bytes });
  }
  return { sources, originalSize };
}

/** Extract selected pages into a new PDF document. */
export async function extractPdfPages(
  input: Uint8Array | ArrayLike<number>,
  pagesSpec: string,
  options: { progress?: (value: number) => void } = {},
): Promise<PdfOperationResult> {
  const bytes = toUint8Array(input);
  const source = await loadPdfDocument(bytes);
  const pageCount = source.getPageCount();
  assertPageCount(pageCount);
  const selected = parsePageRange(pagesSpec, pageCount);
  options.progress?.(0.1);
  const result = await copyPlanToDocument(
    [{ doc: source, bytes }],
    selected.map((page) => ({ source: 0, page })),
  );
  options.progress?.(1);
  return {
    bytes: result.bytes,
    pageCount: result.pageCount,
    originalSize: bytes.length,
    resultSize: result.bytes.length,
    pages: selected,
  };
}

/** Rotate selected pages clockwise by a multiple of 90 degrees. */
export async function rotatePdfPages(
  input: Uint8Array | ArrayLike<number>,
  options: {
    pages: string;
    degrees: number;
    progress?: (value: number) => void;
  },
): Promise<PdfOperationResult & { degrees: number }> {
  const bytes = toUint8Array(input);
  if (!Number.isFinite(options.degrees) || options.degrees % 90 !== 0)
    throw new PdfEngineError(
      "INVALID_ROTATION",
      "Rotation must be a multiple of 90 degrees.",
    );
  const normalizedDegrees = normalizeRotation(options.degrees);
  if (normalizedDegrees === 0)
    throw new PdfEngineError(
      "INVALID_ROTATION",
      "Choose 90, 180 or 270 degrees.",
    );
  const doc = await loadPdfDocument(bytes);
  assertPageCount(doc.getPageCount());
  const { degrees } = await loadPdfLib();
  const selected = parsePageRange(options.pages, doc.getPageCount());
  const docPages = doc.getPages();
  for (const [index, pageNumber] of selected.entries()) {
    const page = docPages[pageNumber - 1]!;
    const current = normalizeRotation(page.getRotation().angle);
    page.setRotation(degrees(normalizeRotation(current + normalizedDegrees)));
    options.progress?.((index + 1) / selected.length);
  }
  const result = await saveOutput(doc);
  return {
    bytes: result,
    pageCount: doc.getPageCount(),
    originalSize: bytes.length,
    resultSize: result.length,
    pages: selected,
    degrees: normalizedDegrees as 90 | 180 | 270,
  };
}

/** Reorder every page of a PDF using a 1-based permutation. */
export async function reorderPdfPages(
  input: Uint8Array | ArrayLike<number>,
  order: number[],
): Promise<PdfOperationResult> {
  const bytes = toUint8Array(input);
  const source = await loadPdfDocument(bytes);
  const pageCount = source.getPageCount();
  assertPageCount(pageCount);
  if (order.length !== pageCount)
    throw new PdfEngineError(
      "INVALID_ORDER",
      "Order must list every page exactly once.",
    );
  const seen = new Set<number>();
  for (const pageNumber of order) {
    if (
      !Number.isInteger(pageNumber) ||
      pageNumber < 1 ||
      pageNumber > pageCount ||
      seen.has(pageNumber)
    )
      throw new PdfEngineError(
        "INVALID_ORDER",
        "Order must list every page exactly once.",
      );
    seen.add(pageNumber);
  }
  const result = await copyPlanToDocument(
    [{ doc: source, bytes }],
    order.map((page) => ({ source: 0, page })),
  );
  return {
    bytes: result.bytes,
    pageCount: result.pageCount,
    originalSize: bytes.length,
    resultSize: result.bytes.length,
    pages: order,
  };
}

/** Delete selected pages, keeping at least one page. */
export async function deletePdfPages(
  input: Uint8Array | ArrayLike<number>,
  pagesSpec: string,
  options: { progress?: (value: number) => void } = {},
): Promise<PdfOperationResult> {
  const bytes = toUint8Array(input);
  const source = await loadPdfDocument(bytes);
  const pageCount = source.getPageCount();
  assertPageCount(pageCount);
  const remove = new Set(parsePageRange(pagesSpec, pageCount));
  if (remove.size >= pageCount)
    throw new PdfEngineError(
      "INVALID_PAGE_RANGE",
      "A PDF must keep at least one page.",
    );
  const keep = Array.from(
    { length: pageCount },
    (_, index) => index + 1,
  ).filter((page) => !remove.has(page));
  options.progress?.(0.1);
  const result = await copyPlanToDocument(
    [{ doc: source, bytes }],
    keep.map((page) => ({ source: 0, page })),
  );
  options.progress?.(1);
  return {
    bytes: result.bytes,
    pageCount: result.pageCount,
    originalSize: bytes.length,
    resultSize: result.bytes.length,
    pages: keep,
  };
}

/** Reverse the page order of a PDF. */
export async function reversePdfPages(
  input: Uint8Array | ArrayLike<number>,
): Promise<PdfOperationResult> {
  const bytes = toUint8Array(input);
  const source = await loadPdfDocument(bytes);
  const pageCount = source.getPageCount();
  assertPageCount(pageCount);
  const order = Array.from(
    { length: pageCount },
    (_, index) => pageCount - index,
  );
  const result = await copyPlanToDocument(
    [{ doc: source, bytes }],
    order.map((page) => ({ source: 0, page })),
  );
  return {
    bytes: result.bytes,
    pageCount: result.pageCount,
    originalSize: bytes.length,
    resultSize: result.bytes.length,
    pages: order,
  };
}

/** Duplicate selected pages immediately after each original page. */
export async function duplicatePdfPages(
  input: Uint8Array | ArrayLike<number>,
  pagesSpec: string,
  options: {
    copies?: number;
    placement?: "after" | "end";
    progress?: (value: number) => void;
  } = {},
): Promise<PdfOperationResult & { duplicated: number[] }> {
  const bytes = toUint8Array(input);
  const source = await loadPdfDocument(bytes);
  const pageCount = source.getPageCount();
  assertPageCount(pageCount);
  const copies = options.copies ?? 1;
  if (!Number.isInteger(copies) || copies < 1 || copies > 5)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Copies per selected page must be between 1 and 5.",
    );
  const selected = parsePageRange(pagesSpec, pageCount);
  const extra = selected.length * copies;
  if (pageCount + extra > MAX_PAGES)
    throw new PdfEngineError(
      "INVALID_ORDER",
      `Duplicating these pages would exceed the ${MAX_PAGES}-page limit.`,
    );
  const selectedSet = new Set(selected);
  const plan: PagePlanItem[] = [];
  if (options.placement === "end") {
    for (let page = 1; page <= pageCount; page++)
      plan.push({ source: 0, page });
    for (let copy = 0; copy < copies; copy++)
      for (const page of selected) plan.push({ source: 0, page });
  } else {
    for (let page = 1; page <= pageCount; page++) {
      plan.push({ source: 0, page });
      if (selectedSet.has(page))
        for (let copy = 0; copy < copies; copy++)
          plan.push({ source: 0, page });
    }
  }
  options.progress?.(0.1);
  const result = await copyPlanToDocument([{ doc: source, bytes }], plan);
  options.progress?.(1);
  return {
    bytes: result.bytes,
    pageCount: result.pageCount,
    originalSize: bytes.length,
    resultSize: result.bytes.length,
    pages: plan.map((item) => item.page),
    duplicated: selected,
  };
}

export type InsertPagesOptions = {
  /** Pages from the inserted PDF; defaults to all. */
  pages?: string;
  /** Insert after this 1-based page of the base document. 0 inserts at the start. */
  afterPage?: number;
  /** Add blank page(s) instead of / in addition to an inserted PDF. */
  blankPages?: number;
  /** Page size for inserted blank pages. Defaults to the base page at afterPage. */
  blankSize?: { width: number; height: number };
  /** Optional page plan for the base document (reorder/rotate/delete base pages first). */
  basePlan?: string | PagePlanItem[];
};

/** Insert pages from a second PDF and/or blank pages into a base PDF. */
export async function insertPdfPages(
  base: Uint8Array | ArrayLike<number>,
  options: InsertPagesOptions & {
    insert?: Uint8Array | ArrayLike<number>;
    progress?: (value: number) => void;
  } = {},
): Promise<PdfOperationResult & { insertedPages: number }> {
  const baseBytes = toUint8Array(base);
  const baseDoc = await loadPdfDocument(baseBytes);
  const baseCount = baseDoc.getPageCount();
  assertPageCount(baseCount);
  const blankPages = options.blankPages ?? 0;
  if (!Number.isInteger(blankPages) || blankPages < 0 || blankPages > 100)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Blank page count must be between 0 and 100.",
    );
  const hasInsert = Boolean(options.insert);
  if (!hasInsert && blankPages === 0)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Add a second PDF to insert or choose at least one blank page.",
    );
  const afterPage = options.afterPage ?? baseCount;
  if (!Number.isInteger(afterPage) || afterPage < 0 || afterPage > baseCount)
    throw new PdfEngineError(
      "INVALID_PAGE_RANGE",
      `Insert position must be between 0 (start) and ${baseCount} (end).`,
    );
  const sources = [{ doc: baseDoc, bytes: baseBytes }];
  let insertPages: number[] = [];
  if (options.insert) {
    const insertBytes = toUint8Array(options.insert);
    const insertDoc = await loadPdfDocument(insertBytes);
    assertPageCount(insertDoc.getPageCount());
    insertPages = parsePageRange(
      options.pages ?? "all",
      insertDoc.getPageCount(),
    );
    sources.push({ doc: insertDoc, bytes: insertBytes });
  }
  const totalAfter = baseCount + insertPages.length + blankPages - 0;
  if (totalAfter > MAX_PAGES)
    throw new PdfEngineError(
      "INVALID_ORDER",
      `Inserting these pages would exceed the ${MAX_PAGES}-page limit.`,
    );
  const basePlan =
    parsePagePlan(options.basePlan, 1) ??
    Array.from({ length: baseCount }, (_, index) => ({
      source: 0,
      page: index + 1,
    }));
  // Insert position refers to the planned base sequence length when basePlan
  // is supplied; otherwise it matches original page positions.
  const plannedBaseCount = basePlan.length;
  const insertAt = Math.min(afterPage, plannedBaseCount);
  const blankSize =
    options.blankSize ??
    (() => {
      const pages = baseDoc.getPages();
      const reference =
        pages[Math.min(Math.max(afterPage - 1, 0), baseCount - 1)]!;
      const size = reference.getSize();
      return { width: size.width, height: size.height };
    })();
  if (
    !(blankSize.width > 0 && blankSize.height > 0) ||
    blankSize.width > 14400 ||
    blankSize.height > 14400
  )
    throw new PdfEngineError("INVALID_INPUT", "Invalid blank page dimensions.");

  const { PDFDocument, degrees } = await loadPdfLib();
  const output = await PDFDocument.create();
  copyMetadata(baseDoc, output);
  const originalSize =
    baseBytes.length + (hasInsert ? sources[1]!.bytes.length : 0);
  const addBaseItem = async (item: PagePlanItem) => {
    const [copied] = await output.copyPages(sources[0]!.doc, [item.page - 1]);
    if (!copied)
      throw new PdfEngineError("INVALID_PAGE_RANGE", "Invalid base page.");
    if (item.rotation) {
      const current = normalizeRotation(copied.getRotation().angle ?? 0);
      copied.setRotation(
        degrees(normalizeRotation(current + normalizeRotation(item.rotation))),
      );
    }
    output.addPage(copied);
  };
  const addInsertItems = async () => {
    for (const pageNumber of insertPages) {
      const [copied] = await output.copyPages(sources[1]!.doc, [
        pageNumber - 1,
      ]);
      output.addPage(copied!);
    }
    for (let index = 0; index < blankPages; index++) {
      output.addPage([blankSize.width, blankSize.height]);
    }
  };
  for (let index = 0; index < basePlan.length; index++) {
    if (index === insertAt && (insertPages.length > 0 || blankPages > 0))
      await addInsertItems();
    await addBaseItem(basePlan[index]!);
    options.progress?.((index + 1) / Math.max(1, basePlan.length));
  }
  if (insertAt >= basePlan.length) await addInsertItems();
  const bytes = await saveOutput(output);
  options.progress?.(1);
  const insertedCount = insertPages.length + blankPages;
  return {
    bytes,
    pageCount: output.getPageCount(),
    originalSize,
    resultSize: bytes.length,
    pages: Array.from(
      { length: output.getPageCount() },
      (_, index) => index + 1,
    ),
    insertedPages: insertedCount,
  };
}

export type SplitMode =
  "ranges" | "individual" | "fixed" | "odd-even" | "selected";

export type SplitOptions = {
  mode: SplitMode;
  ranges?: string;
  interval?: number;
  selectedPages?: string;
  filenamePattern?: string;
  baseName?: string;
  progress?: (value: number) => void;
};

export type SplitGroup = { index: number; pages: number[]; filename: string };

/** Split a PDF into page groups. Overlapping ranges are preserved explicitly. */
export function planSplitGroups(
  pageCount: number,
  options: SplitOptions,
): { groups: number[][]; uncoveredPages: number[] } {
  if (!Number.isInteger(pageCount) || pageCount < 1)
    throw new PdfEngineError("INVALID_PDF", "Document has no pages.");
  if (pageCount > MAX_PAGES)
    throw new PdfEngineError(
      "PDF_TOO_MANY_PAGES",
      `PDF has more than ${MAX_PAGES} pages.`,
    );
  let groups: number[][] = [];
  if (options.mode === "ranges") {
    groups = parsePageGroups(options.ranges ?? "", pageCount);
  } else if (options.mode === "individual") {
    groups = Array.from({ length: pageCount }, (_, index) => [index + 1]);
  } else if (options.mode === "fixed") {
    const interval = options.interval ?? 0;
    if (!Number.isInteger(interval) || interval < 1 || interval > pageCount)
      throw new PdfEngineError(
        "INVALID_INPUT",
        `Pages per file must be between 1 and ${pageCount}.`,
      );
    for (let start = 1; start <= pageCount; start += interval)
      groups.push(
        Array.from(
          { length: Math.min(interval, pageCount - start + 1) },
          (_, offset) => start + offset,
        ),
      );
  } else if (options.mode === "odd-even") {
    const odd = Array.from({ length: pageCount }, (_, i) => i + 1).filter(
      (page) => page % 2 === 1,
    );
    const even = Array.from({ length: pageCount }, (_, i) => i + 1).filter(
      (page) => page % 2 === 0,
    );
    if (odd.length) groups.push(odd);
    if (even.length) groups.push(even);
  } else if (options.mode === "selected") {
    const selected = parsePageRange(options.selectedPages ?? "", pageCount);
    const selectedSet = new Set(selected);
    const remaining = Array.from(
      { length: pageCount },
      (_, index) => index + 1,
    ).filter((page) => !selectedSet.has(page));
    groups.push(selected);
    if (remaining.length) groups.push(remaining);
  } else {
    throw new PdfEngineError("INVALID_INPUT", "Unknown split mode.");
  }
  if (!groups.length)
    throw new PdfEngineError("INVALID_PAGE_RANGE", "No output groups created.");
  const covered = new Set(groups.flat());
  const uncoveredPages = Array.from(
    { length: pageCount },
    (_, index) => index + 1,
  ).filter((page) => !covered.has(page));
  return { groups, uncoveredPages };
}

export function splitFilename(
  pattern: string | undefined,
  index: number,
  pages: number[],
  baseName = "document",
): string {
  const pagesText = pages.length
    ? pages.length === 1
      ? String(pages[0])
      : `${pages[0]}-${pages[pages.length - 1]}`
    : "empty";
  const raw = (pattern?.trim() || "part-{index}").slice(0, 120);
  const name = raw
    .replaceAll("{index}", String(index))
    .replaceAll("{pages}", pagesText)
    .replaceAll("{name}", baseName || "document")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .replace(/^\.+/, "")
    .trim();
  const safe = name || `part-${index}`;
  return safe.toLowerCase().endsWith(".pdf") ? safe : `${safe}.pdf`;
}

/** Split a PDF into one PDF per output group. */
export async function splitPdf(
  input: Uint8Array | ArrayLike<number>,
  options: SplitOptions,
): Promise<{
  files: { name: string; bytes: Uint8Array; pages: number[] }[];
  pageCount: number;
  uncoveredPages: number[];
  originalSize: number;
}> {
  const bytes = toUint8Array(input);
  const doc = await loadPdfDocument(bytes);
  const pageCount = doc.getPageCount();
  const { groups, uncoveredPages } = planSplitGroups(pageCount, options);
  const baseName = options.baseName?.replace(/\.pdf$/i, "") || "document";
  const files: { name: string; bytes: Uint8Array; pages: number[] }[] = [];
  for (const [groupIndex, pages] of groups.entries()) {
    const result = await copyPlanToDocument(
      [{ doc, bytes }],
      pages.map((page) => ({ source: 0, page })),
    );
    files.push({
      name: splitFilename(
        options.filenamePattern,
        groupIndex + 1,
        pages,
        baseName,
      ),
      bytes: result.bytes,
      pages,
    });
    options.progress?.((groupIndex + 1) / groups.length);
  }
  return {
    files,
    pageCount,
    uncoveredPages,
    originalSize: bytes.length,
  };
}

/** Merge multiple PDFs in order. */
export async function mergePdfs(
  inputs: Uint8Array[],
  options: {
    progress?: (value: number) => void;
    plan?: string | PagePlanItem[];
  } = {},
): Promise<PdfOperationResult> {
  if (inputs.length < 2)
    throw new PdfEngineError(
      "INVALID_MERGE",
      "Choose at least two PDFs to merge.",
    );
  if (inputs.length > 30)
    throw new PdfEngineError(
      "INVALID_MERGE",
      "Merge supports up to 30 PDF documents at a time.",
    );
  const { sources, originalSize } = await loadSources(inputs);
  if (
    sources.reduce((sum, source) => sum + source.doc.getPageCount(), 0) >
    MAX_PAGES
  )
    throw new PdfEngineError(
      "PDF_TOO_MANY_PAGES",
      `The merged document cannot exceed ${MAX_PAGES} pages.`,
    );
  let plan = parsePagePlan(options.plan, sources.length);
  if (!plan) {
    plan = sources.flatMap((source, sourceIndex) =>
      source.doc.getPageIndices().map((index) => ({
        source: sourceIndex,
        page: index + 1,
      })),
    );
  }
  options.progress?.(0.1);
  const result = await copyPlanToDocument(sources, plan);
  options.progress?.(1);
  return {
    bytes: result.bytes,
    pageCount: result.pageCount,
    originalSize,
    resultSize: result.bytes.length,
    pages: Array.from({ length: result.pageCount }, (_, index) => index + 1),
  };
}

export type CropMargins = {
  top?: number;
  right?: number;
  bottom?: number;
  left?: number;
};

export type CropOptions = {
  pages?: string;
  margins?: CropMargins;
  box?: { x: number; y: number; width: number; height: number };
  progress?: (value: number) => void;
};

/** Set the CropBox for selected pages. Hidden content outside the box remains in the file. */
export async function cropPdfPages(
  input: Uint8Array | ArrayLike<number>,
  options: CropOptions,
): Promise<
  PdfOperationResult & {
    cropBoxes: {
      page: number;
      x: number;
      y: number;
      width: number;
      height: number;
    }[];
  }
> {
  const bytes = toUint8Array(input);
  const doc = await loadPdfDocument(bytes);
  const pageCount = doc.getPageCount();
  assertPageCount(pageCount);
  const selected = parsePageRange(options.pages ?? "all", pageCount);
  const docPages = doc.getPages();
  const cropBoxes: {
    page: number;
    x: number;
    y: number;
    width: number;
    height: number;
  }[] = [];
  for (const [index, pageNumber] of selected.entries()) {
    const page = docPages[pageNumber - 1]!;
    const media = page.getMediaBox();
    const frame = visualFrame(page);
    let x: number, y: number, width: number, height: number;
    if (options.box) {
      ({ x, y, width, height } = options.box);
    } else {
      const margins = options.margins ?? {};
      const left = Number(margins.left ?? 0);
      const right = Number(margins.right ?? 0);
      const top = Number(margins.top ?? 0);
      const bottom = Number(margins.bottom ?? 0);
      if (
        ![left, right, top, bottom].every(
          (value) => Number.isFinite(value) && value >= 0,
        )
      )
        throw new PdfEngineError(
          "INVALID_INPUT",
          "Crop margins must be zero or positive numbers.",
        );
      // Margins follow the page as shown, including rotation and old crops.
      const rect = pdfRect(frame, {
        x: left,
        y: bottom,
        width: frame.width - left - right,
        height: frame.height - top - bottom,
      });
      x = rect[0];
      y = rect[1];
      width = left + right < frame.width ? rect[2] - rect[0] : 0;
      height = top + bottom < frame.height ? rect[3] - rect[1] : 0;
    }
    if (
      ![x, y, width, height].every(Number.isFinite) ||
      width <= 0 ||
      height <= 0
    )
      throw new PdfEngineError(
        "INVALID_INPUT",
        "Crop dimensions must be positive and inside the page.",
      );
    const epsilon = 0.01;
    if (
      x < media.x - epsilon ||
      y < media.y - epsilon ||
      x + width > media.x + media.width + epsilon ||
      y + height > media.y + media.height + epsilon
    )
      throw new PdfEngineError(
        "INVALID_INPUT",
        "Crop area must stay inside the page boundaries.",
      );
    page.setCropBox(x, y, width, height);
    cropBoxes.push({ page: pageNumber, x, y, width, height });
    options.progress?.((index + 1) / selected.length);
  }
  const result = await saveOutput(doc);
  return {
    bytes: result,
    pageCount,
    originalSize: bytes.length,
    resultSize: result.length,
    pages: selected,
    cropBoxes,
  };
}

export const PAGE_SIZE_PRESETS: Record<
  string,
  { width: number; height: number; label: string }
> = {
  a3: { width: 841.89, height: 1190.55, label: "A3" },
  a4: { width: 595.28, height: 841.89, label: "A4" },
  a5: { width: 419.53, height: 595.28, label: "A5" },
  a6: { width: 297.64, height: 419.53, label: "A6" },
  letter: { width: 612, height: 792, label: "US Letter" },
  legal: { width: 612, height: 1008, label: "US Legal" },
  tabloid: { width: 792, height: 1224, label: "Tabloid" },
};

export type ResizeMode = "scale" | "stretch" | "boundaries";

export type ResizeOptions = {
  pages?: string;
  size: keyof typeof PAGE_SIZE_PRESETS | "custom";
  width?: number;
  height?: number;
  orientation?: "portrait" | "landscape" | "auto";
  mode?: ResizeMode;
  margins?: number;
  progress?: (value: number) => void;
};

/** Resize selected pages to standard or custom dimensions. */
export async function resizePdfPages(
  input: Uint8Array | ArrayLike<number>,
  options: ResizeOptions,
): Promise<PdfOperationResult & { width: number; height: number }> {
  const bytes = toUint8Array(input);
  const source = await loadPdfDocument(bytes);
  const pageCount = source.getPageCount();
  assertPageCount(pageCount);
  const selected = new Set(parsePageRange(options.pages ?? "all", pageCount));
  const preset = PAGE_SIZE_PRESETS[options.size];
  let baseWidth = preset?.width ?? Number(options.width);
  let baseHeight = preset?.height ?? Number(options.height);
  if (
    !(baseWidth > 0 && baseHeight > 0) ||
    baseWidth > 14400 ||
    baseHeight > 14400 ||
    baseWidth < 36 ||
    baseHeight < 36
  )
    throw new PdfEngineError(
      "INVALID_INPUT",
      options.size === "custom"
        ? "Enter a custom page width and height between 36 and 14400 points."
        : "Choose a standard page size or custom dimensions.",
    );
  const orientation = options.orientation ?? "portrait";
  if (orientation === "landscape" && baseWidth < baseHeight)
    [baseWidth, baseHeight] = [baseHeight, baseWidth];
  if (orientation === "portrait" && baseWidth > baseHeight)
    [baseWidth, baseHeight] = [baseHeight, baseWidth];
  const mode = options.mode ?? "scale";
  const margins = Math.max(0, Number(options.margins ?? 0));
  if (
    !Number.isFinite(margins) ||
    margins * 2 >= Math.min(baseWidth, baseHeight)
  )
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Margins are too large for the target page.",
    );
  const lib = await loadPdfLib();
  const { PDFDocument } = lib;
  const sourcePages = source.getPages();

  if (mode === "boundaries") {
    for (const [index, pageNumber] of [...selected]
      .sort((a, b) => a - b)
      .entries()) {
      const page = sourcePages[pageNumber - 1]!;
      const frame = visualFrame(page);
      let width = baseWidth;
      let height = baseHeight;
      if (orientation === "auto" && frame.width > frame.height)
        [width, height] = [baseHeight, baseWidth];
      // The new size describes the page as shown, so swap for turned pages.
      if (frame.rotation % 180 !== 0) [width, height] = [height, width];
      // Keep the content centred instead of pinning it to one corner.
      const { box } = frame;
      const x = box.x + (box.width - width) / 2;
      const y = box.y + (box.height - height) / 2;
      page.setMediaBox(x, y, width, height);
      page.setCropBox(x, y, width, height);
      options.progress?.((index + 1) / selected.size);
    }
    const result = await saveOutput(source);
    return {
      bytes: result,
      pageCount,
      originalSize: bytes.length,
      resultSize: result.length,
      pages: [...selected].sort((a, b) => a - b),
      width: baseWidth,
      height: baseHeight,
    };
  }

  const output = await PDFDocument.create();
  copyMetadata(source, output);
  const resultPages: number[] = [];
  for (let index = 0; index < pageCount; index++) {
    const pageNumber = index + 1;
    const sourcePage = sourcePages[index]!;
    if (!selected.has(pageNumber)) {
      const [copied] = await output.copyPages(source, [index]);
      output.addPage(copied!);
      continue;
    }
    const frame = visualFrame(sourcePage);
    let width = baseWidth;
    let height = baseHeight;
    if (orientation === "auto" && frame.width > frame.height)
      [width, height] = [baseHeight, baseWidth];
    const targetPage = output.addPage([width, height]);
    const { box } = frame;
    const availableWidth = width - margins * 2;
    const availableHeight = height - margins * 2;
    let scaleX = availableWidth / frame.width;
    let scaleY = availableHeight / frame.height;
    if (mode !== "stretch") scaleX = scaleY = Math.min(scaleX, scaleY);
    const x = (width - frame.width * scaleX) / 2;
    const y = (height - frame.height * scaleY) / 2;
    const embedded = await output.embedPage(sourcePage, {
      left: box.x,
      bottom: box.y,
      right: box.x + box.width,
      top: box.y + box.height,
    });
    // Bake the page rotation in so the new page is upright at the chosen size.
    const [a, b, c, d, e, f] = invertMatrix(frame.matrix);
    const originX = a * box.x + c * box.y + e;
    const originY = b * box.x + d * box.y + f;
    withMatrix(targetPage, lib, [scaleX, 0, 0, scaleY, x, y], () =>
      withMatrix(targetPage, lib, [a, b, c, d, originX, originY], () =>
        targetPage.drawPage(embedded, { x: 0, y: 0 }),
      ),
    );
    resultPages.push(pageNumber);
    options.progress?.((index + 1) / pageCount);
  }
  const result = await saveOutput(output);
  return {
    bytes: result,
    pageCount: output.getPageCount(),
    originalSize: bytes.length,
    resultSize: result.length,
    pages: resultPages,
    width: baseWidth,
    height: baseHeight,
  };
}

export function pagesToPlan(
  pageCount: number,
  pages: number[],
  rotation = 0,
): PagePlanItem[] {
  return pages.map((page) => ({ source: 0, page, rotation }));
}

export type { PDFPage };
