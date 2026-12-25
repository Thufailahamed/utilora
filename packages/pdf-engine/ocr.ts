import {
  PdfEngineError,
  loadPdfLib,
  serializePdf,
  validatePdfBytes,
} from "./core.ts";
import { renderPdfPages } from "./rendering.ts";
import { parsePageRange } from "./pages.ts";
import { clamp, winAnsiSafe } from "./utils.ts";

export const OCR_LANGUAGES = [
  {
    code: "eng",
    name: "English",
    installed: true,
    tested: true,
    modelFile: "eng.traineddata.gz",
  },
] as const;

export type OcrLanguage = (typeof OCR_LANGUAGES)[number]["code"];

export type OcrAssets = {
  langPath: string;
  workerPath?: string;
  corePath?: string;
  cachePath?: string;
  workerBlobURL?: boolean;
};

export type OcrOptions = {
  pages?: string;
  language?: OcrLanguage;
  output?: "searchable-pdf" | "text";
  dpi?: number;
  preprocess?: "none" | "grayscale" | "high-contrast";
  assets?: OcrAssets;
  progress?: (value: number) => void;
  signal?: AbortSignal;
  /** Test hook: inject a custom recognizer. */
  recognizeImage?: (
    pngBytes: Uint8Array,
    page: number,
  ) => Promise<{ text: string; tsv: string; confidence: number }>;
};

export type OcrPageResult = {
  page: number;
  text: string;
  confidence: number;
  wordCount: number;
};

function defaultOcrAssets(): OcrAssets {
  if (typeof window !== "undefined" && typeof location !== "undefined") {
    const origin = location.origin;
    return {
      langPath: `${origin}/ocr`,
      workerPath: `${origin}/ocr/worker.min.js`,
      corePath: `${origin}/ocr/tesseract-core-simd-lstm.wasm.js`,
      workerBlobURL: false,
    };
  }
  const env = (
    globalThis as unknown as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process?.env;
  const base =
    env?.UTILORA_OCR_ASSETS?.replace(/\/$/, "") || "apps/web/public/ocr";
  const tmp = (env?.TMPDIR || "/tmp").replace(/\/$/, "");
  return {
    langPath: base,
    cachePath: `${tmp}/utilora-ocr-cache`,
  };
}

type WordBox = {
  text: string;
  left: number;
  top: number;
  width: number;
  height: number;
  conf: number;
  lineKey: string;
};

export function parseTesseractTsv(tsv: string): WordBox[] {
  const words: WordBox[] = [];
  for (const line of tsv.split(/\r?\n/)) {
    if (!line.trim()) continue;
    const fields = line.split("\t");
    if (fields.length < 12) continue;
    const level = Number(fields[0]);
    if (level !== 5) continue;
    const conf = Number(fields[10]);
    const text = fields.slice(11).join("\t").trim();
    if (!text || !Number.isFinite(conf)) continue;
    const left = Number(fields[6]);
    const top = Number(fields[7]);
    const width = Number(fields[8]);
    const height = Number(fields[9]);
    if (
      ![left, top, width, height].every(Number.isFinite) ||
      width <= 0 ||
      height <= 0
    )
      continue;
    words.push({
      text,
      left,
      top,
      width,
      height,
      conf,
      lineKey: `${fields[2]}-${fields[3]}-${fields[4]}`,
    });
  }
  return words;
}

function wordsToText(words: WordBox[], fallbackText: string) {
  if (!words.length) return fallbackText.trim();
  const lines = new Map<string, WordBox[]>();
  for (const word of words) {
    const list = lines.get(word.lineKey) ?? [];
    list.push(word);
    lines.set(word.lineKey, list);
  }
  return [...lines.values()]
    .map((list) =>
      [...list]
        .sort((a, b) => a.left - b.left)
        .map((word) => word.text)
        .join(" "),
    )
    .join("\n")
    .trim();
}

async function preprocessForOcr(
  pngBytes: Uint8Array,
  mode: "none" | "grayscale" | "high-contrast",
): Promise<Uint8Array> {
  if (mode === "none") return pngBytes;
  const imageEngine = await import("@utilora/image-engine");
  const raster = imageEngine.decodePng(pngBytes);
  const data = raster.data;
  for (let i = 0; i < data.length; i += 4) {
    const gray = Math.round(
      0.299 * data[i]! + 0.587 * data[i + 1]! + 0.114 * data[i + 2]!,
    );
    let value = gray;
    if (mode === "high-contrast") {
      // Contrast stretch around mid-grey, then a soft threshold.
      const stretched = clamp((gray - 128) * 1.9 + 128, 0, 255);
      value = stretched < 150 ? 0 : 255;
    }
    data[i] = value;
    data[i + 1] = value;
    data[i + 2] = value;
    data[i + 3] = 255;
  }
  return imageEngine.encodePng(raster);
}

async function renderPageImage(
  pdfDoc: Awaited<
    ReturnType<Awaited<ReturnType<typeof loadPdfLib>>["PDFDocument"]["create"]>
  >,
  pageBytes: Uint8Array,
  pageWidthPt: number,
  pageHeightPt: number,
  words: WordBox[],
  dpi: number,
  font: unknown,
  rgb: (
    r: number,
    g: number,
    b: number,
  ) => ReturnType<typeof import("@cantoo/pdf-lib").rgb>,
) {
  const image = await pdfDoc.embedPng(pageBytes);
  const pdfPage = pdfDoc.addPage([pageWidthPt, pageHeightPt]);
  pdfPage.drawImage(image, {
    x: 0,
    y: 0,
    width: pageWidthPt,
    height: pageHeightPt,
  });
  const scale = 72 / dpi;
  const textFont = font as import("@cantoo/pdf-lib").PDFFont;
  for (const word of words) {
    const safe = winAnsiSafe(word.text).trim();
    if (!safe || !/[A-Za-z0-9]/.test(safe)) continue;
    const wordWidthPt = word.width * scale;
    const wordHeightPt = word.height * scale;
    let fontSize = Math.max(4, wordHeightPt * 0.86);
    const measured = textFont.widthOfTextAtSize(safe, fontSize);
    if (measured > wordWidthPt * 1.15 && wordWidthPt > 1)
      fontSize = Math.max(3.5, fontSize * ((wordWidthPt * 1.15) / measured));
    const x = word.left * scale;
    const topPt = word.top * scale;
    const y = pageHeightPt - topPt - wordHeightPt * 0.82 + fontSize * 0.12;
    pdfPage.drawText(safe, {
      x,
      y: Math.max(0, y),
      size: fontSize,
      font: textFont,
      color: rgb(0, 0, 0),
      opacity: 0,
    });
  }
  return pdfPage;
}

/** Run OCR on rendered PDF pages and optionally build a searchable PDF with an invisible text layer. */
export async function ocrPdf(
  input: Uint8Array | ArrayLike<number>,
  options: OcrOptions = {},
) {
  const bytes = validatePdfBytes(input);
  const language = options.language ?? "eng";
  const languageInfo = OCR_LANGUAGES.find((item) => item.code === language);
  if (!languageInfo || !languageInfo.installed || !languageInfo.tested)
    throw new PdfEngineError(
      "UNSUPPORTED_LANGUAGE",
      `OCR language “${language}” is not installed and tested in this build. Installed languages: ${OCR_LANGUAGES.filter(
        (item) => item.installed && item.tested,
      )
        .map((item) => item.code)
        .join(", ")}.`,
    );
  const output = options.output ?? "searchable-pdf";
  const dpi = clamp(Number(options.dpi ?? 200), 120, 300);
  const preprocess = options.preprocess ?? "grayscale";
  // Validate page range count up-front via a cheap render of selected pages only.
  const rendered = await renderPdfPages(bytes, {
    pages: options.pages ?? "all",
    format: "png",
    dpi,
    signal: options.signal,
    progress: (value) => options.progress?.(value * 0.25),
  });
  const selected = parsePageRange(options.pages ?? "all", rendered.pageCount);
  if (selected.length > 50)
    throw new PdfEngineError(
      "PDF_TOO_MANY_PAGES",
      "OCR supports up to 50 pages per run. Select a smaller page range.",
    );
  const assets = options.assets ?? defaultOcrAssets();
  let worker: {
    recognize: (
      image: Uint8Array,
      opts?: Record<string, unknown>,
      output?: Record<string, boolean>,
    ) => Promise<{
      data: { text?: string; tsv?: string; confidence?: number };
    }>;
    terminate: () => Promise<unknown>;
  } | null = null;
  const pageResults: OcrPageResult[] = [];
  const pageWords: WordBox[][] = [];
  try {
    if (!options.recognizeImage) {
      const tesseract = await import("tesseract.js");
      const createWorker = tesseract.createWorker as unknown as (
        langs: string,
        oem: number,
        opts: Record<string, unknown>,
      ) => Promise<typeof worker>;
      const lastProgress = 0;
      const logger = (message: { status?: string; progress?: number }) => {
        if (
          message.status === "recognizing text" &&
          typeof message.progress === "number"
        ) {
          const overall =
            (lastProgress + message.progress) /
            Math.max(1, rendered.pages.length);
          options.progress?.(0.25 + overall * 0.65);
        }
      };
      const workerOptions: Record<string, unknown> = {
        langPath: assets.langPath,
        logger,
      };
      if (typeof window !== "undefined") {
        if (assets.workerPath) workerOptions.workerPath = assets.workerPath;
        if (assets.corePath) workerOptions.corePath = assets.corePath;
        workerOptions.workerBlobURL = assets.workerBlobURL ?? false;
      } else if (assets.cachePath) {
        workerOptions.cachePath = assets.cachePath;
      }
      worker = await createWorker(language, 1, workerOptions);
    }
    for (const [index, page] of rendered.pages.entries()) {
      if (options.signal?.aborted)
        throw new PdfEngineError("CANCELLED", "OCR was cancelled.");
      const recognitionBytes = await preprocessForOcr(page.bytes, preprocess);
      let recognized: { text: string; tsv: string; confidence: number };
      if (options.recognizeImage) {
        recognized = await options.recognizeImage(recognitionBytes, page.page);
      } else {
        const response = await worker!.recognize(
          recognitionBytes,
          {},
          { text: true, tsv: true, blocks: false },
        );
        recognized = {
          text: response.data.text ?? "",
          tsv: response.data.tsv ?? "",
          confidence: Number(response.data.confidence ?? 0),
        };
      }
      const words = parseTesseractTsv(recognized.tsv);
      const text = wordsToText(words, recognized.text);
      pageWords.push(words);
      pageResults.push({
        page: page.page,
        text,
        confidence: Math.round(recognized.confidence * 10) / 10,
        wordCount: words.length,
      });
      options.progress?.(0.25 + (0.65 * (index + 1)) / rendered.pages.length);
    }
  } finally {
    if (worker) await worker.terminate().catch(() => undefined);
  }
  const text = pageResults
    .map((page) => `--- Page ${page.page} ---\n${page.text}`)
    .join("\n\n")
    .trim();
  const averageConfidence =
    pageResults.length > 0
      ? Math.round(
          (pageResults.reduce((sum, page) => sum + page.confidence, 0) /
            pageResults.length) *
            10,
        ) / 10
      : 0;
  const totalWords = pageResults.reduce((sum, page) => sum + page.wordCount, 0);
  let pdfBytes: Uint8Array | undefined;
  if (output === "searchable-pdf") {
    const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
    const pdfDoc = await PDFDocument.create();
    pdfDoc.setTitle("OCR searchable document");
    pdfDoc.setCreator("Utilora PDF Engine");
    pdfDoc.setProducer("Utilora PDF Engine (Tesseract.js + PDF.js)");
    const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
    for (const [index, page] of rendered.pages.entries()) {
      if (options.signal?.aborted)
        throw new PdfEngineError("CANCELLED", "OCR was cancelled.");
      const scale = 72 / dpi;
      const widthPt = Math.round(page.width * scale * 100) / 100;
      const heightPt = Math.round(page.height * scale * 100) / 100;
      await renderPageImage(
        pdfDoc,
        page.bytes,
        widthPt,
        heightPt,
        pageWords[index] ?? [],
        dpi,
        font,
        rgb,
      );
      options.progress?.(0.9 + (0.08 * (index + 1)) / rendered.pages.length);
    }
    pdfBytes = await serializePdf(pdfDoc);
  }
  options.progress?.(1);
  const warnings = [
    "OCR accuracy depends on scan quality, resolution and layout. Review extracted text before relying on it; complex tables, handwriting and unusual fonts are not reliably recognized.",
    ...(output === "searchable-pdf"
      ? [
          "The searchable PDF keeps the original page images and adds an invisible searchable text layer using a standard Latin font; non-Latin scripts are preserved in the extracted text but may not be fully searchable in the PDF text layer.",
        ]
      : []),
  ];
  return {
    pageCount: rendered.pageCount,
    processedPages: selected,
    pages: pageResults,
    text,
    language,
    averageConfidence,
    wordCount: totalWords,
    searchable: output === "searchable-pdf",
    pdfBytes,
    warnings,
  };
}
