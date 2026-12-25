// Repeatable Node-side PDF engine benchmarks. Run:
//   node --experimental-strip-types scripts/pdf-benchmarks.ts
// Results are written to docs/benchmarks/pdf-benchmarks.json with the actual
// environment and deterministic generated inputs. No fabricated values.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import os from "node:os";
import { performance } from "node:perf_hooks";
import {
  comparePdfs,
  compressPdf,
  compressPdfToTargetSize,
  createPdf,
  extractPdfPages,
  extractPdfText,
  imagesToPdf,
  inspectPdfDocument,
  mergePdfs,
  ocrPdf,
  protectPdf,
  redactPdf,
  renderPdfPages,
  repairPdf,
  rotatePdfPages,
  splitPdf,
  unlockPdf,
  applyPagePlan,
} from "../packages/pdf-engine/index.ts";
import {
  encodeImage,
  encodePng,
  type RasterImage,
} from "../packages/image-engine/index.ts";

const repeats = Number(process.env.PDF_BENCHMARK_REPEATS ?? 3);

type Measurement = {
  name: string;
  category: string;
  inputDescription: string;
  resultDescription: string;
  iterations: number;
  medianMs: number;
  minMs: number;
  maxMs: number;
  meanMs: number;
};

async function measure(
  name: string,
  category: string,
  inputDescription: string,
  fn: () => Promise<string> | string,
): Promise<Measurement> {
  const samples: number[] = [];
  let resultDescription = "";
  resultDescription = await fn();
  for (let i = 0; i < repeats; i++) {
    const start = performance.now();
    resultDescription = await fn();
    samples.push(performance.now() - start);
  }
  const sorted = [...samples].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)]!;
  const round = (value: number) => Math.round(value * 100) / 100;
  return {
    name,
    category,
    inputDescription,
    resultDescription,
    iterations: repeats,
    medianMs: round(median),
    minMs: round(sorted[0]!),
    maxMs: round(sorted[sorted.length - 1]!),
    meanMs: round(
      samples.reduce((sum, value) => sum + value, 0) / samples.length,
    ),
  };
}

function raster(width: number, height: number, seed: number): RasterImage {
  const data = new Uint8ClampedArray(width * height * 4);
  let state = seed * 7919 + 104729;
  for (let i = 0; i < width * height; i++) {
    state = (state * 9301 + 49297) % 233280;
    data[i * 4] = (state / 233280) * 255;
    data[i * 4 + 1] = (i * 7 + seed * 31) % 255;
    data[i * 4 + 2] = (i * 13 + seed * 17) % 255;
    data[i * 4 + 3] = 255;
  }
  return { width, height, data };
}

function textPdf(pageCount: number) {
  return createPdf(
    Array.from({ length: pageCount }, (_, index) => ({
      width: index % 2 === 0 ? 595 : 842,
      height: index % 2 === 0 ? 842 : 595,
      text: `Benchmark page ${index + 1}. Utilora PDF engine measures realistic page operations on mixed orientations.`,
      fontSize: 12,
    })),
    { title: "PDF benchmark document" },
  );
}

const one = await textPdf(1);
const ten = await textPdf(10);
const fifty = await textPdf(50);
const hundred = await textPdf(100);
const pngs = Array.from({ length: 10 }, (_, index) => ({
  name: `image-${index + 1}.png`,
  bytes: encodePng(raster(64, 64, index + 1)),
}));

const imageHeavyPdf = await (async () => {
  const files = [];
  for (let index = 0; index < 2; index++) {
    const jpeg = await encodeImage(raster(640, 480, 30 + index), {
      format: "jpeg",
      quality: 100,
      environment: "node",
    });
    files.push({ name: `scan-${index + 1}.jpg`, bytes: jpeg });
  }
  const result = await imagesToPdf(files, {
    pageSize: "a4",
    orientation: "auto",
    quality: 100,
    imagesPerPage: 1,
  });
  return { bytes: result.bytes, size: result.bytes.length };
})();

const measurements: Measurement[] = [];
measurements.push(
  await measure(
    "PDF inspect (metadata + pages)",
    "pdf",
    "10-page mixed-size text PDF",
    async () => {
      const info = await inspectPdfDocument(ten.bytes);
      return `${info.pageCount} pages, ${info.distinctPageSizes.length} sizes`;
    },
  ),
);
measurements.push(
  await measure(
    "PDF structural inspect (100 pages)",
    "pdf",
    "100-page text PDF",
    async () => {
      const info = await inspectPdfDocument(hundred.bytes);
      return `${info.pageCount} pages, ${info.size} bytes`;
    },
  ),
);
measurements.push(
  await measure("Extract pages", "pdf", "50-page PDF, pages 5-25", async () => {
    const result = await extractPdfPages(fifty.bytes, "5-25");
    return `${result.pageCount} pages, ${result.resultSize} bytes`;
  }),
);
measurements.push(
  await measure(
    "Rotate pages",
    "pdf",
    "50-page PDF, 10 pages by 90°",
    async () => {
      const result = await rotatePdfPages(fifty.bytes, {
        pages: "1-10",
        degrees: 90,
      });
      return `${result.pages.length} pages rotated, ${result.resultSize} bytes`;
    },
  ),
);
measurements.push(
  await measure("Merge PDFs", "pdf", "2 × 50-page PDFs", async () => {
    const result = await mergePdfs([fifty.bytes, fifty.bytes]);
    return `${result.pageCount} pages, ${result.resultSize} bytes`;
  }),
);
measurements.push(
  await measure(
    "Page plan (reverse 50 pages)",
    "pdf",
    "50-page PDF, reversed plan",
    async () => {
      const plan = Array.from({ length: 50 }, (_, index) => ({
        source: 0,
        page: 50 - index,
      }));
      const result = await applyPagePlan([fifty.bytes], plan);
      return `${result.pageCount} pages, ${result.resultSize} bytes`;
    },
  ),
);
measurements.push(
  await measure(
    "Split individual pages",
    "pdf",
    "10-page PDF into 10 outputs",
    async () => {
      const result = await splitPdf(ten.bytes, { mode: "individual" });
      return `${result.files.length} files, ${result.files.reduce((sum, file) => sum + file.bytes.length, 0)} bytes total`;
    },
  ),
);
measurements.push(
  await measure("Extract text", "pdf", "50-page text PDF", async () => {
    const result = await extractPdfText(fifty.bytes);
    return `${result.totalChars} chars across ${result.pages.length} pages`;
  }),
);
measurements.push(
  await measure(
    "Extract text (100 pages)",
    "pdf",
    "100-page text PDF",
    async () => {
      const result = await extractPdfText(hundred.bytes);
      return `${result.totalChars} chars across ${result.pages.length} pages`;
    },
  ),
);
measurements.push(
  await measure(
    "Render PDF to PNG (1 page)",
    "pdf",
    "1-page text PDF at 150 DPI",
    async () => {
      const result = await renderPdfPages(one.bytes, {
        format: "png",
        dpi: 150,
      });
      return `${result.pages[0]!.width}×${result.pages[0]!.height} px, ${result.pages[0]!.bytes.length} bytes`;
    },
  ),
);
measurements.push(
  await measure(
    "Render PDF to JPG (10 pages)",
    "pdf",
    "10-page mixed-orientation PDF at 96 DPI",
    async () => {
      const result = await renderPdfPages(ten.bytes, {
        format: "jpeg",
        dpi: 96,
        quality: 80,
      });
      return `${result.pages.length} pages, ${result.pages.reduce((sum, page) => sum + page.bytes.length, 0)} bytes total`;
    },
  ),
);
measurements.push(
  await measure("Images to PDF", "pdf", "10 PNG images (64×64)", async () => {
    const result = await imagesToPdf(pngs, { pageSize: "a4" });
    return `${result.pageCount} pages, ${result.resultSize} bytes`;
  }),
);
measurements.push(
  await measure(
    "Compress PDF (image recompression)",
    "pdf",
    `2-page image-heavy PDF (${imageHeavyPdf.size} bytes)`,
    async () => {
      const result = await compressPdf(imageHeavyPdf.bytes, {
        preset: "balanced",
      });
      return `${result.originalSize} → ${result.resultSize} bytes (${(result.reduction * 100).toFixed(1)}% saved), ${result.imagesOptimized} images optimized`;
    },
  ),
);
measurements.push(
  await measure(
    "Compress PDF to target size",
    "pdf",
    `Image-heavy PDF, target 45% of original`,
    async () => {
      const result = await compressPdfToTargetSize(imageHeavyPdf.bytes, {
        targetBytes: Math.round(imageHeavyPdf.size * 0.45),
      });
      return `targetMet=${result.targetMet}, ${result.attempts.length} attempts, ${result.resultSize} bytes`;
    },
  ),
);
measurements.push(
  await measure(
    "Redact PDF (secure reconstruction)",
    "pdf",
    "2-page text PDF at 120 DPI",
    async () => {
      const result = await redactPdf(
        (await textPdf(2)).bytes,
        [{ page: 1, x: 0.1, y: 0.1, width: 0.5, height: 0.1 }],
        { dpi: 120 },
      );
      return `${result.pageCount} pages, ${result.resultSize} bytes, rasterized=${result.rasterized}`;
    },
  ),
);
measurements.push(
  await measure(
    "Compare PDFs (text + visual)",
    "pdf",
    "Two identical 10-page PDFs at 72 DPI",
    async () => {
      const changed = await textPdf(10);
      const result = await comparePdfs(ten.bytes, changed.bytes, { dpi: 72 });
      return `${result.pages.length} pages compared, ${result.diffImages.length} diff images`;
    },
  ),
);
measurements.push(
  await measure(
    "Protect + unlock PDF (AES-256)",
    "pdf",
    "10-page PDF",
    async () => {
      const protectedPdf = await protectPdf(ten.bytes, {
        userPassword: "benchmark-user",
        ownerPassword: "benchmark-owner",
      });
      const unlocked = await unlockPdf(protectedPdf.bytes, {
        password: "benchmark-user",
      });
      return `protected ${protectedPdf.resultSize} bytes, unlocked ${unlocked.resultSize} bytes`;
    },
  ),
);
measurements.push(
  await measure(
    "Repair PDF (truncated)",
    "pdf",
    "Truncated 10-page PDF",
    async () => {
      const truncated = ten.bytes.slice(0, ten.bytes.length - 25);
      const result = await repairPdf(truncated);
      return `${result.pageCount} pages recovered, ${result.repairs.length} repair steps`;
    },
  ),
);
measurements.push(
  await measure(
    "OCR (1 page, English)",
    "pdf",
    "1-page generated text PDF at 200 DPI",
    async () => {
      const result = await ocrPdf(one.bytes, {
        pages: "1",
        output: "searchable-pdf",
        dpi: 200,
        preprocess: "grayscale",
      });
      return `${result.wordCount} words, avg confidence ${result.averageConfidence}%, ${result.pdfBytes?.length ?? 0} bytes`;
    },
  ),
);

const output = {
  generatedAt: new Date().toISOString(),
  environment: {
    platform: process.platform,
    arch: process.arch,
    release: os.release(),
    node: process.version,
    cpu: os.cpus()[0]?.model ?? "unknown",
    logicalCores: os.cpus().length,
    totalMemoryGb: Math.round((os.totalmem() / 1024 ** 3) * 10) / 10,
    repeats,
  },
  inputs: {
    onePageTextPdfBytes: one.bytes.length,
    tenPageTextPdfBytes: ten.bytes.length,
    fiftyPageTextPdfBytes: fifty.bytes.length,
    hundredPageTextPdfBytes: hundred.bytes.length,
    imageHeavyPdfBytes: imageHeavyPdf.size,
    pngImageCount: pngs.length,
  },
  measurements,
};

const target = resolve("docs/benchmarks/pdf-benchmarks.json");
await mkdir(dirname(target), { recursive: true });
await writeFile(target, `${JSON.stringify(output, null, 2)}\n`);
console.log(`Wrote ${measurements.length} PDF measurements to ${target}`);
for (const item of measurements)
  console.log(
    `${item.medianMs.toFixed(1)} ms  ${item.name} — ${item.resultDescription}`,
  );
