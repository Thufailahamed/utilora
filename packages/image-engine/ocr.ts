import { clampByte, rotateImage, type RasterImage } from "./core.ts";
import { grayscaleImage } from "./filters.ts";
import { decodeRaster, encodeRaster } from "./runtime.ts";

/**
 * Installed and tested OCR models. Only languages whose tessdata_fast model
 * is present under apps/web/public/ocr and covered by tests are exposed.
 */
export const IMAGE_OCR_LANGUAGES = [
  {
    code: "eng",
    name: "English",
    nativeName: "English",
    installed: true,
    tested: true,
    modelFile: "eng.traineddata.gz",
  },
  {
    code: "spa",
    name: "Spanish",
    nativeName: "Español",
    installed: true,
    tested: true,
    modelFile: "spa.traineddata.gz",
  },
  {
    code: "fra",
    name: "French",
    nativeName: "Français",
    installed: true,
    tested: true,
    modelFile: "fra.traineddata.gz",
  },
  {
    code: "deu",
    name: "German",
    nativeName: "Deutsch",
    installed: true,
    tested: true,
    modelFile: "deu.traineddata.gz",
  },
  {
    code: "ita",
    name: "Italian",
    nativeName: "Italiano",
    installed: true,
    tested: true,
    modelFile: "ita.traineddata.gz",
  },
  {
    code: "por",
    name: "Portuguese",
    nativeName: "Português",
    installed: true,
    tested: true,
    modelFile: "por.traineddata.gz",
  },
  {
    code: "rus",
    name: "Russian",
    nativeName: "Русский",
    installed: true,
    tested: true,
    modelFile: "rus.traineddata.gz",
  },
  {
    code: "ara",
    name: "Arabic",
    nativeName: "العربية",
    installed: true,
    tested: true,
    modelFile: "ara.traineddata.gz",
  },
  {
    code: "hin",
    name: "Hindi",
    nativeName: "हिन्दी",
    installed: true,
    tested: true,
    modelFile: "hin.traineddata.gz",
  },
  {
    code: "chi_sim",
    name: "Chinese (Simplified)",
    nativeName: "简体中文",
    installed: true,
    tested: true,
    modelFile: "chi_sim.traineddata.gz",
  },
  {
    code: "jpn",
    name: "Japanese",
    nativeName: "日本語",
    installed: true,
    tested: true,
    modelFile: "jpn.traineddata.gz",
  },
  {
    code: "kor",
    name: "Korean",
    nativeName: "한국어",
    installed: true,
    tested: true,
    modelFile: "kor.traineddata.gz",
  },
] as const;

export const IMAGE_OCR_OSD_MODEL = "osd";

export type ImageOcrLanguage = (typeof IMAGE_OCR_LANGUAGES)[number]["code"];

export type ImageOcrOptions = {
  language?: ImageOcrLanguage;
  preprocess?: "none" | "grayscale" | "high-contrast";
  /** Run orientation/script detection and rotate detected orientation upright. */
  detectOrientation?: boolean;
  signal?: AbortSignal;
  progress?: (value: number) => void;
  /** Override asset base (useful for tests). */
  assetBase?: string;
  /** Test hook to inject a custom recognizer. */
  recognize?: (pngBytes: Uint8Array) => Promise<{
    text: string;
    confidence: number;
    tsv?: string;
  }>;
};

export type ImageOcrOsdResult = {
  requested: boolean;
  available: boolean;
  orientationDegrees: number | null;
  rotatedDegrees: number;
  script: string | null;
  scriptConfidence: number | null;
  orientationConfidence: number | null;
  note: string;
};

export type ImageOcrResult = {
  text: string;
  language: ImageOcrLanguage;
  languageName: string;
  confidence: number;
  wordCount: number;
  lineCount: number;
  preprocess: string;
  osd: ImageOcrOsdResult;
  warnings: string[];
};

type OcrWorker = {
  recognize: (
    image: Uint8Array,
    opts?: Record<string, unknown>,
    output?: Record<string, boolean>,
  ) => Promise<{
    data: {
      text?: string;
      tsv?: string;
      confidence?: number;
    };
  }>;
  detect: (image: Uint8Array) => Promise<{
    data: {
      orientation_degrees?: number | null;
      orientation_confidence?: number | null;
      script?: string | null;
      script_confidence?: number | null;
    };
  }>;
  terminate: () => Promise<unknown>;
};

function defaultAssetBase() {
  if (typeof window !== "undefined" && typeof location !== "undefined")
    return `${location.origin}/ocr`;
  const env = (
    globalThis as unknown as {
      process?: { env?: Record<string, string | undefined> };
    }
  ).process?.env;
  return env?.UTILORA_OCR_ASSETS?.replace(/\/$/, "") || "apps/web/public/ocr";
}

function highContrast(image: RasterImage): RasterImage {
  const gray = grayscaleImage(image);
  const data = new Uint8ClampedArray(gray.data);
  for (let i = 0; i < data.length; i += 4) {
    const stretched = clampByte((data[i]! - 128) * 1.9 + 128);
    const value = stretched < 150 ? 0 : 255;
    data[i] = value;
    data[i + 1] = value;
    data[i + 2] = value;
    data[i + 3] = 255;
  }
  return { width: gray.width, height: gray.height, data };
}

function countWordsFromTsv(tsv: string) {
  let words = 0;
  const lines = new Set<string>();
  for (const line of tsv.split(/\r?\n/)) {
    const fields = line.split("\t");
    if (fields.length < 12 || Number(fields[0]) !== 5) continue;
    const text = fields.slice(11).join("\t").trim();
    if (!text) continue;
    words++;
    lines.add(`${fields[2]}-${fields[3]}-${fields[4]}`);
  }
  return { words, lines: lines.size };
}

function baseWorkerOptions(
  assetBase: string,
  legacy: boolean,
  logger: (status: string, progress: number) => void,
) {
  const browser = typeof window !== "undefined";
  const options: Record<string, unknown> = {
    langPath: assetBase,
    logger: (message: { status?: string; progress?: number }) => {
      if (typeof message.progress !== "number") return;
      logger(message.status ?? "", message.progress);
    },
  };
  if (browser) {
    options.workerPath = `${origin}/ocr/worker.min.js`;
    options.corePath = legacy
      ? `${origin}/ocr/tesseract-core-simd.wasm.js`
      : `${origin}/ocr/tesseract-core-simd-lstm.wasm.js`;
    options.workerBlobURL = false;
  } else {
    const tmp = (
      (
        globalThis as unknown as {
          process?: { env?: Record<string, string | undefined> };
        }
      ).process?.env?.TMPDIR || "/tmp"
    ).replace(/\/$/, "");
    options.cachePath = `${tmp}/utilora-ocr-cache`;
  }
  if (legacy) {
    options.legacyCore = true;
    options.legacyLang = true;
  }
  return options;
}

export function getImageOcrLanguage(code: string) {
  return IMAGE_OCR_LANGUAGES.find((item) => item.code === code) ?? null;
}

export function imageOcrLanguageLabel(
  language: ImageOcrLanguage,
  withCode = true,
) {
  const model = getImageOcrLanguage(language);
  if (!model) return language;
  const label =
    model.nativeName && model.nativeName !== model.name
      ? `${model.name} (${model.nativeName})`
      : model.name;
  return withCode ? `${label} · ${model.code}` : label;
}

function emptyOsd(requested: boolean, note: string): ImageOcrOsdResult {
  return {
    requested,
    available: false,
    orientationDegrees: null,
    rotatedDegrees: 0,
    script: null,
    scriptConfidence: null,
    orientationConfidence: null,
    note,
  };
}

/**
 * Extract text from a raster image locally using Tesseract.js WASM. Installed
 * and tested models are listed in IMAGE_OCR_LANGUAGES; OSD uses the local
 * `osd` model and legacy core to detect orientation before recognition.
 * Model, core and worker assets load lazily from same-origin `/ocr` assets in
 * the browser; images are never uploaded.
 */
export async function ocrImage(
  bytes: Uint8Array,
  options: ImageOcrOptions = {},
): Promise<ImageOcrResult> {
  const language = options.language ?? "eng";
  const model = IMAGE_OCR_LANGUAGES.find((item) => item.code === language);
  if (!model || !model.installed || !model.tested)
    throw new Error(
      `OCR language “${language}” is not installed and tested. Available: ${IMAGE_OCR_LANGUAGES.map((item) => item.code).join(", ")}.`,
    );
  const preprocess = options.preprocess ?? "grayscale";
  const detectOrientation = options.detectOrientation ?? true;
  const warnings: string[] = [
    "OCR accuracy depends on image resolution, contrast, rotation and font. Review extracted text before relying on it.",
  ];
  options.progress?.(0.05);
  const raster = await decodeRaster(bytes, {
    signal: options.signal,
    progress: (value) => options.progress?.(0.05 + value * 0.15),
  });
  let prepared =
    preprocess === "high-contrast"
      ? highContrast(raster)
      : preprocess === "grayscale"
        ? grayscaleImage(raster)
        : raster;
  let pngBytes = await encodeRaster(prepared, { format: "png" });
  options.progress?.(0.22);
  if (options.signal?.aborted) throw new Error("Cancelled");

  if (options.recognize) {
    const result = await options.recognize(pngBytes);
    const derived = result.tsv
      ? countWordsFromTsv(result.tsv)
      : {
          words: result.text.split(/\s+/).filter(Boolean).length,
          lines: result.text.split(/\r?\n/).filter((line) => line.trim())
            .length,
        };
    options.progress?.(1);
    return {
      text: result.text.trim(),
      language,
      languageName: imageOcrLanguageLabel(language),
      confidence: Math.round(result.confidence * 10) / 10,
      wordCount: derived.words,
      lineCount: derived.lines,
      preprocess,
      osd: emptyOsd(
        detectOrientation,
        "OSD was skipped because a custom recognizer was supplied.",
      ),
      warnings,
    };
  }

  const tesseract = await import("tesseract.js");
  const createWorker = tesseract.createWorker as unknown as (
    langs: string,
    oem: number,
    opts: Record<string, unknown>,
  ) => Promise<OcrWorker>;
  const assetBase = options.assetBase ?? defaultAssetBase();

  let osd: ImageOcrOsdResult = emptyOsd(
    detectOrientation,
    "Orientation and script detection was not requested.",
  );
  if (detectOrientation) {
    let worker: OcrWorker | null = null;
    try {
      options.progress?.(0.25);
      worker = await createWorker(
        IMAGE_OCR_OSD_MODEL,
        1,
        baseWorkerOptions(assetBase, true, (status, progress) => {
          if (status === "recognizing text")
            options.progress?.(0.25 + progress * 0.08);
        }),
      );
      if (options.signal?.aborted) throw new Error("Cancelled");
      const detected = await worker.detect(pngBytes);
      const data = detected.data ?? {};
      const orientation =
        typeof data.orientation_degrees === "number" &&
        [0, 90, 180, 270].includes(data.orientation_degrees)
          ? data.orientation_degrees
          : null;
      const scriptConfidence =
        typeof data.script_confidence === "number"
          ? Math.round(data.script_confidence * 10) / 10
          : null;
      const orientationConfidence =
        typeof data.orientation_confidence === "number"
          ? Math.round(data.orientation_confidence * 10) / 10
          : null;
      if (orientation === null) {
        osd = {
          requested: true,
          available: true,
          orientationDegrees: null,
          rotatedDegrees: 0,
          script: typeof data.script === "string" ? data.script : null,
          scriptConfidence,
          orientationConfidence,
          note: "OSD ran but could not determine a reliable page orientation; OCR ran on the original orientation.",
        };
        warnings.push(
          "Orientation detection could not determine page orientation; OCR ran on the original orientation.",
        );
      } else {
        let rotatedDegrees = 0;
        if (orientation !== 0) {
          prepared = rotateImage(prepared, orientation);
          pngBytes = await encodeRaster(prepared, { format: "png" });
          rotatedDegrees = orientation;
          warnings.push(
            `Image was rotated ${orientation}° clockwise based on OSD before OCR.`,
          );
        }
        osd = {
          requested: true,
          available: true,
          orientationDegrees: orientation,
          rotatedDegrees,
          script: typeof data.script === "string" ? data.script : null,
          scriptConfidence,
          orientationConfidence,
          note:
            rotatedDegrees > 0
              ? `Rotated ${rotatedDegrees}° clockwise based on OSD before recognition.`
              : "OSD detected upright orientation.",
        };
      }
    } catch (error) {
      if (options.signal?.aborted) throw new Error("Cancelled");
      const detail =
        error instanceof Error && error.message
          ? error.message.slice(0, 160)
          : "unknown error";
      osd = emptyOsd(
        true,
        `OSD was unavailable (${detail}); OCR ran on the original orientation.`,
      );
      warnings.push(
        "Orientation and script detection (OSD) was unavailable; OCR ran on the original orientation.",
      );
    } finally {
      if (worker) await worker.terminate().catch(() => undefined);
    }
  }

  if (options.signal?.aborted) throw new Error("Cancelled");
  options.progress?.(0.34);
  let worker: OcrWorker | null = null;
  try {
    worker = await createWorker(
      language,
      1,
      baseWorkerOptions(assetBase, false, (status, progress) => {
        if (status === "recognizing text")
          options.progress?.(0.34 + progress * 0.64);
      }),
    );
    if (options.signal?.aborted) throw new Error("Cancelled");
    const response = await worker.recognize(
      pngBytes,
      {},
      { text: true, tsv: true, blocks: false },
    );
    const text = (response.data.text ?? "").trim();
    const tsv = response.data.tsv ?? "";
    const confidence = Number(response.data.confidence ?? 0);
    const derived = tsv
      ? countWordsFromTsv(tsv)
      : {
          words: text.split(/\s+/).filter(Boolean).length,
          lines: text.split(/\r?\n/).filter((line) => line.trim()).length,
        };
    options.progress?.(1);
    if (!text) warnings.push("No readable text was detected in this image.");
    return {
      text,
      language,
      languageName: imageOcrLanguageLabel(language),
      confidence: Math.round(confidence * 10) / 10,
      wordCount: derived.words,
      lineCount: derived.lines,
      preprocess,
      osd,
      warnings,
    };
  } finally {
    if (worker) await worker.terminate().catch(() => undefined);
  }
}
