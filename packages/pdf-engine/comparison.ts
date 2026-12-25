import { PdfEngineError, loadPdfDocument, normalizeRotation } from "./core.ts";
import { extractPdfText, renderPdfPages } from "./rendering.ts";
import { clamp } from "./utils.ts";

export type CompareFieldChange = {
  field: string;
  a: string | null;
  b: string | null;
  changed: boolean;
};

export type ComparePage = {
  page: number;
  inA: boolean;
  inB: boolean;
  textEqual: boolean | null;
  visualDifference: number | null;
  addedLines: string[];
  removedLines: string[];
  widthA: number | null;
  heightA: number | null;
  widthB: number | null;
  heightB: number | null;
  dimensionsDiffer: boolean;
};

export type CompareDiffImage = {
  page: number;
  bytes: Uint8Array;
  width: number;
  height: number;
  diffPixels: number;
  totalPixels: number;
  differencePercent: number;
};

export type CompareOptions = {
  compareText?: boolean;
  compareVisual?: boolean;
  dpi?: number;
  /** Pixel-channel threshold (0-255) above which a pixel counts as changed. */
  threshold?: number;
  maxPages?: number;
  progress?: (value: number) => void;
  signal?: AbortSignal;
};

function lineDiff(
  aText: string,
  bText: string,
): { added: string[]; removed: string[] } {
  const a = aText ? aText.split(/\r?\n/) : [];
  const b = bText ? bText.split(/\r?\n/) : [];
  if (a.join("\n") === b.join("\n")) return { added: [], removed: [] };
  let start = 0;
  while (start < a.length && start < b.length && a[start] === b[start]) start++;
  let endA = a.length - 1;
  let endB = b.length - 1;
  while (endA >= start && endB >= start && a[endA] === b[endB]) {
    endA--;
    endB--;
  }
  const midA = a.slice(start, endA + 1);
  const midB = b.slice(start, endB + 1);
  if (!midA.length) return { added: midB, removed: [] };
  if (!midB.length) return { added: [], removed: midA };
  if (midA.length * midB.length > 250_000) {
    const setA = new Set(midA);
    const setB = new Set(midB);
    return {
      added: midB.filter((line) => !setA.has(line)),
      removed: midA.filter((line) => !setB.has(line)),
    };
  }
  const n = midA.length;
  const m = midB.length;
  const dp: Uint16Array[] = Array.from(
    { length: n + 1 },
    () => new Uint16Array(m + 1),
  );
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      dp[i]![j] =
        midA[i] === midB[j]
          ? dp[i + 1]![j + 1]! + 1
          : Math.max(dp[i + 1]![j]!, dp[i]![j + 1]!);
    }
  }
  const added: string[] = [];
  const removed: string[] = [];
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (midA[i] === midB[j]) {
      i++;
      j++;
    } else if (dp[i + 1]![j]! >= dp[i]![j + 1]!) {
      removed.push(midA[i]!);
      i++;
    } else {
      added.push(midB[j]!);
      j++;
    }
  }
  while (i < n) removed.push(midA[i++]!);
  while (j < m) added.push(midB[j++]!);
  return { added, removed };
}

function metadataFields(doc: Awaited<ReturnType<typeof loadPdfDocument>>) {
  const safe = (getter: () => string | undefined) => {
    try {
      return getter() ?? null;
    } catch {
      return null;
    }
  };
  return {
    title: safe(() => doc.getTitle()),
    author: safe(() => doc.getAuthor()),
    subject: safe(() => doc.getSubject()),
    keywords: safe(() => doc.getKeywords()),
    creator: safe(() => doc.getCreator()),
    producer: safe(() => doc.getProducer()),
    creationDate: safe(() => doc.getCreationDate()?.toISOString()),
    modificationDate: safe(() => doc.getModificationDate()?.toISOString()),
  };
}

function pageGeometry(doc: Awaited<ReturnType<typeof loadPdfDocument>>) {
  return doc.getPages().map((page) => {
    const size = page.getSize();
    return {
      width: Math.round(size.width * 100) / 100,
      height: Math.round(size.height * 100) / 100,
      rotation: normalizeRotation(page.getRotation().angle),
    };
  });
}

/** Compare two PDF documents by metadata, text layout and optional low-resolution visual pages. */
export async function comparePdfs(
  aInput: Uint8Array | ArrayLike<number>,
  bInput: Uint8Array | ArrayLike<number>,
  options: CompareOptions = {},
) {
  const aBytes =
    aInput instanceof Uint8Array ? aInput : Uint8Array.from(aInput);
  const bBytes =
    bInput instanceof Uint8Array ? bInput : Uint8Array.from(bInput);
  const docA = await loadPdfDocument(aBytes);
  const docB = await loadPdfDocument(bBytes);
  const maxPages = options.maxPages ?? 100;
  if (docA.getPageCount() > maxPages || docB.getPageCount() > maxPages)
    throw new PdfEngineError(
      "PDF_TOO_MANY_PAGES",
      `Comparison supports up to ${maxPages} pages per document.`,
    );
  const compareText = options.compareText !== false;
  const compareVisual = options.compareVisual !== false;
  const dpi = clamp(Number(options.dpi ?? 72), 48, 150);
  const threshold = clamp(Number(options.threshold ?? 24), 4, 255);
  const progress = options.progress;
  const fieldsA = metadataFields(docA);
  const fieldsB = metadataFields(docB);
  const metadata: CompareFieldChange[] = (
    Object.keys(fieldsA) as (keyof typeof fieldsA)[]
  ).map((field) => ({
    field,
    a: fieldsA[field],
    b: fieldsB[field],
    changed: (fieldsA[field] ?? "") !== (fieldsB[field] ?? ""),
  }));
  const geoA = pageGeometry(docA);
  const geoB = pageGeometry(docB);
  metadata.push({
    field: "pageCount",
    a: String(geoA.length),
    b: String(geoB.length),
    changed: geoA.length !== geoB.length,
  });
  progress?.(0.1);
  const textA = compareText
    ? await extractPdfText(aBytes, {
        separator: "none",
        normalizeWhitespace: true,
        signal: options.signal,
      })
    : null;
  progress?.(0.25);
  const textB = compareText
    ? await extractPdfText(bBytes, {
        separator: "none",
        normalizeWhitespace: true,
        signal: options.signal,
      })
    : null;
  progress?.(0.4);
  const pages: ComparePage[] = [];
  const maxPageCount = Math.max(geoA.length, geoB.length);
  for (let index = 0; index < maxPageCount; index++) {
    const pageNumber = index + 1;
    const ga = geoA[index];
    const gb = geoB[index];
    const textPageA = textA?.pages.find((page) => page.page === pageNumber);
    const textPageB = textB?.pages.find((page) => page.page === pageNumber);
    const diff =
      textPageA && textPageB
        ? lineDiff(textPageA.text, textPageB.text)
        : textPageA || textPageB
          ? {
              added: textPageB
                ? textPageB.text.split("\n").filter(Boolean)
                : [],
              removed: textPageA
                ? textPageA.text.split("\n").filter(Boolean)
                : [],
            }
          : { added: [], removed: [] };
    const dimensionsDiffer = Boolean(
      ga &&
      gb &&
      (Math.abs(ga.width - gb.width) > 0.5 ||
        Math.abs(ga.height - gb.height) > 0.5 ||
        ga.rotation !== gb.rotation),
    );
    pages.push({
      page: pageNumber,
      inA: Boolean(ga),
      inB: Boolean(gb),
      textEqual:
        compareText && ga && gb
          ? (textPageA?.text ?? "") === (textPageB?.text ?? "")
          : null,
      visualDifference: null,
      addedLines: diff.added.slice(0, 200),
      removedLines: diff.removed.slice(0, 200),
      widthA: ga?.width ?? null,
      heightA: ga?.height ?? null,
      widthB: gb?.width ?? null,
      heightB: gb?.height ?? null,
      dimensionsDiffer,
    });
  }
  const diffImages: CompareDiffImage[] = [];
  const warnings: string[] = [];
  let visualUnavailable = false;
  if (compareVisual) {
    try {
      const [renderedA, renderedB] = await Promise.all([
        renderPdfPages(aBytes, {
          pages: "all",
          format: "png",
          dpi,
          signal: options.signal,
          progress: (value) => progress?.(0.4 + value * 0.2),
        }),
        renderPdfPages(bBytes, {
          pages: "all",
          format: "png",
          dpi,
          signal: options.signal,
          progress: (value) => progress?.(0.6 + value * 0.2),
        }),
      ]);
      const imageEngine = await import("@utilora/image-engine");
      const mapA = new Map(renderedA.pages.map((page) => [page.page, page]));
      const mapB = new Map(renderedB.pages.map((page) => [page.page, page]));
      const diffLimit = 12;
      for (const entry of pages) {
        progress?.(0.8 + (0.15 * entry.page) / Math.max(1, maxPageCount));
        const pageA = mapA.get(entry.page);
        const pageB = mapB.get(entry.page);
        if (!pageA || !pageB) {
          entry.visualDifference = null;
          continue;
        }
        const rasterA = imageEngine.decodePng(pageA.bytes);
        const rasterB = imageEngine.decodePng(pageB.bytes);
        if (
          rasterA.width !== rasterB.width ||
          rasterA.height !== rasterB.height
        ) {
          entry.visualDifference = 1;
          if (diffImages.length < diffLimit) {
            const data = new Uint8ClampedArray(rasterA.data);
            for (let i = 0; i < data.length; i += 4) {
              const gray =
                0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!;
              data[i] = Math.min(255, gray + 120);
              data[i + 1] = Math.min(255, gray + 120);
              data[i + 2] = Math.min(255, gray + 120);
              data[i + 3] = 255;
            }
            diffImages.push({
              page: entry.page,
              bytes: imageEngine.encodePng({
                width: rasterA.width,
                height: rasterA.height,
                data,
              }),
              width: rasterA.width,
              height: rasterA.height,
              diffPixels: rasterA.width * rasterA.height,
              totalPixels: rasterA.width * rasterA.height,
              differencePercent: 100,
            });
          }
          continue;
        }
        const totalPixels = rasterA.width * rasterA.height;
        let diffPixels = 0;
        const diffData = new Uint8ClampedArray(totalPixels * 4);
        for (let i = 0; i < totalPixels * 4; i += 4) {
          const dr = Math.abs(rasterA.data[i]! - rasterB.data[i]!);
          const dg = Math.abs(rasterA.data[i + 1]! - rasterB.data[i + 1]!);
          const db = Math.abs(rasterA.data[i + 2]! - rasterB.data[i + 2]!);
          const da = Math.abs(rasterA.data[i + 3]! - rasterB.data[i + 3]!);
          const changed = dr + dg + db + da > threshold * 3;
          if (changed) {
            diffPixels++;
            diffData[i] = 239;
            diffData[i + 1] = 68;
            diffData[i + 2] = 68;
            diffData[i + 3] = 255;
          } else {
            const gray = Math.round(
              (0.299 * rasterA.data[i]! +
                0.587 * rasterA.data[i + 1]! +
                0.114 * rasterA.data[i + 2]!) *
                0.25 +
                190,
            );
            diffData[i] = gray;
            diffData[i + 1] = gray;
            diffData[i + 2] = gray;
            diffData[i + 3] = 255;
          }
        }
        const difference = diffPixels / Math.max(1, totalPixels);
        entry.visualDifference = difference;
        if (diffPixels > 0 && diffImages.length < diffLimit) {
          diffImages.push({
            page: entry.page,
            bytes: imageEngine.encodePng({
              width: rasterA.width,
              height: rasterA.height,
              data: diffData,
            }),
            width: rasterA.width,
            height: rasterA.height,
            diffPixels,
            totalPixels,
            differencePercent: Math.round(difference * 10000) / 100,
          });
        }
      }
      progress?.(0.97);
    } catch (error) {
      visualUnavailable = true;
      warnings.push(
        `Visual comparison was skipped because pages could not be rendered in this environment (${error instanceof Error ? error.message : "renderer unavailable"}). Text and metadata comparison results are still reported.`,
      );
    }
  }
  const changedPages = pages
    .filter(
      (page) =>
        (page.inA &&
          page.inB &&
          (page.textEqual === false ||
            (page.visualDifference ?? 0) > 0.0005)) ||
        !page.inA ||
        !page.inB ||
        page.dimensionsDiffer,
    )
    .map((page) => page.page);
  const addedPages = pages
    .filter((page) => !page.inA && page.inB)
    .map((page) => page.page);
  const removedPages = pages
    .filter((page) => page.inA && !page.inB)
    .map((page) => page.page);
  const metadataChanged = metadata
    .filter((item) => item.changed)
    .map((item) => item.field);
  const textDifferentPages = pages
    .filter((page) => page.textEqual === false)
    .map((page) => page.page);
  const visuallyDifferentPages = pages
    .filter(
      (page) =>
        page.visualDifference !== null && page.visualDifference > 0.0005,
    )
    .map((page) => page.page);
  const identicalText =
    compareText &&
    textA &&
    textB &&
    textA.text === textB.text &&
    geoA.length === geoB.length;
  const identicalVisual =
    compareVisual &&
    !visualUnavailable &&
    visuallyDifferentPages.length === 0 &&
    geoA.length === geoB.length;
  warnings.push(
    "A visual match or text match does not prove semantic or legal equivalence. Always review changed pages and the exported diff report.",
  );
  if (textA?.likelyScanned || textB?.likelyScanned)
    warnings.push(
      "One or both PDFs have little or no embedded text (likely scanned). Text comparison may report no text differences; visual comparison still applies.",
    );
  const reportLines = [
    "Utilora PDF comparison report",
    `Generated: ${new Date().toISOString()}`,
    `Document A: ${geoA.length} page(s), ${aBytes.length} bytes`,
    `Document B: ${geoB.length} page(s), ${bBytes.length} bytes`,
    `Changed pages: ${changedPages.join(", ") || "none"}`,
    `Added pages (only in B): ${addedPages.join(", ") || "none"}`,
    `Removed pages (only in A): ${removedPages.join(", ") || "none"}`,
    `Text differences on pages: ${textDifferentPages.join(", ") || "none"}`,
    `Visual differences on pages: ${visuallyDifferentPages.join(", ") || "none"}`,
    "",
    "Metadata:",
    ...metadata.map(
      (item) =>
        `- ${item.field}: ${item.changed ? "changed" : "same"} | A=${item.a ?? "—"} | B=${item.b ?? "—"}`,
    ),
    "",
    "Page details:",
    ...pages.flatMap((page) => [
      `Page ${page.page}: inA=${page.inA} inB=${page.inB} textEqual=${page.textEqual ?? "n/a"} visualDifference=${page.visualDifference === null ? "n/a" : `${(page.visualDifference * 100).toFixed(3)}%`}`,
      ...page.removedLines.slice(0, 20).map((line) => `  - ${line}`),
      ...page.addedLines.slice(0, 20).map((line) => `  + ${line}`),
    ]),
    "",
    ...warnings,
  ];
  progress?.(1);
  return {
    pageCountA: geoA.length,
    pageCountB: geoB.length,
    pageCountEqual: geoA.length === geoB.length,
    metadata,
    metadataChanged,
    pages,
    changedPages,
    addedPages,
    removedPages,
    textDifferentPages,
    visuallyDifferentPages,
    identicalText: Boolean(identicalText),
    identicalVisual: Boolean(identicalVisual),
    visualUnavailable,
    diffImages,
    reportText: reportLines.join("\n"),
    warnings,
  };
}
