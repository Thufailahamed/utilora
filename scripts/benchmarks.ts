// Repeatable Node-side processing benchmarks. Run:
//   node --experimental-strip-types scripts/benchmarks.ts
// Results are written to docs/benchmarks/processing-benchmarks.json with the
// actual environment and deterministic generated inputs. No fabricated values.
import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import os from "node:os";
import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import {
  inspectImage,
  encodePng,
  decodePng,
  resizeImage,
  encodeImage,
  type RasterImage,
} from "../packages/image-engine/index.ts";
import {
  createPdf,
  inspectPdf,
  extractPdfPages,
  rotatePdfPages,
} from "../packages/pdf-engine/index.ts";
import {
  createZip,
  inspectZip,
  gzipBytes,
  gunzipBytes,
  extractZip,
} from "../packages/archive-engine/index.ts";
import {
  csvToJson,
  jsonToCsv,
  summarizeRows,
  sortRows,
} from "../packages/data-engine/index.ts";
import {
  convertTextEncoding,
  countText,
  encodeText,
} from "../packages/text-engine/index.ts";
import {
  calculateStatistics,
  evaluateExpression,
} from "../packages/calculator-engine/index.ts";
import {
  createTestWav,
  inspectMedia,
  trimWav,
} from "../packages/media-engine/index.ts";
import { execute } from "../packages/tool-runtime/index.ts";
import { createRuntime } from "../packages/tool-runtime/index.ts";

const repeats = Number(process.env.BENCHMARK_REPEATS ?? 5);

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
  // Warm up lazy dynamic imports once without recording timing.
  resultDescription = await fn();
  for (let i = 0; i < repeats; i++) {
    const start = performance.now();
    resultDescription = await fn();
    samples.push(performance.now() - start);
  }
  samples.sort((a, b) => a - b);
  const sum = samples.reduce((total, value) => total + value, 0);
  return {
    name,
    category,
    inputDescription,
    resultDescription,
    iterations: repeats,
    medianMs: Number(samples[Math.floor(samples.length / 2)]!.toFixed(2)),
    minMs: Number(samples[0]!.toFixed(2)),
    maxMs: Number(samples[samples.length - 1]!.toFixed(2)),
    meanMs: Number((sum / samples.length).toFixed(2)),
  };
}

function seededBytes(length: number, seed = 42) {
  let state = seed >>> 0;
  const bytes = new Uint8Array(length);
  for (let i = 0; i < length; i++) {
    state = (state * 1664525 + 1013904223) >>> 0;
    bytes[i] = state >>> 24;
  }
  return bytes;
}

function gradientImage(width: number, height: number): RasterImage {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const offset = (y * width + x) * 4;
      data[offset] = (x * 255) / width;
      data[offset + 1] = (y * 255) / height;
      data[offset + 2] = (x + y) % 256;
      data[offset + 3] = 255;
    }
  }
  return { width, height, data };
}

const measurements: Measurement[] = [];

// Runtime
const runtime = createRuntime({ maxHistory: 1000 });
measurements.push(
  await measure(
    "Runtime: word counter 200 KB text",
    "execution-runtime",
    "200,000-character repeated UTF-8 text",
    async () => {
      const result = await runtime.execute(
        "word_counter",
        {
          text: "Utilora processing benchmark ".repeat(7000).slice(0, 200_000),
        },
        { environment: "node", randomUUID },
      );
      return `state=${result.state}, duration=${result.durationMs}ms`;
    },
  ),
);
measurements.push(
  await measure(
    "Runtime: batch format JSON (10 items)",
    "execution-runtime",
    "10 JSON documents formatted via execute()",
    async () => {
      for (let i = 0; i < 10; i++) {
        await execute(
          "json_formatter",
          {
            text: JSON.stringify({ index: i, values: [1, 2, 3], ok: true }),
            mode: "format",
          },
          { environment: "node", randomUUID },
        );
      }
      return "10 executions completed";
    },
  ),
);

// PDF
const benchmarkPdf = await createPdf(
  Array.from({ length: 10 }, (_, index) => ({
    text: `Benchmark page ${index + 1}`,
    width: 595,
    height: 842,
  })),
  { title: "Benchmark PDF" },
);
measurements.push(
  await measure(
    "PDF: inspect 10-page document",
    "pdf-engine",
    "10-page generated PDF, 595×842 pt",
    async () => {
      const info = await inspectPdf(benchmarkPdf.bytes);
      return `${info.pageCount} pages, ${benchmarkPdf.bytes.length} bytes`;
    },
  ),
);
measurements.push(
  await measure(
    "PDF: extract pages 1-5",
    "pdf-engine",
    "10-page generated PDF",
    async () => {
      const result = await extractPdfPages(benchmarkPdf.bytes, "1-5");
      return `${result.pageCount} pages, ${result.resultSize} bytes`;
    },
  ),
);
measurements.push(
  await measure(
    "PDF: rotate all pages 90°",
    "pdf-engine",
    "10-page generated PDF",
    async () => {
      const result = await rotatePdfPages(benchmarkPdf.bytes, {
        pages: "all",
        degrees: 90,
      });
      return `${result.pageCount} pages rotated, ${result.resultSize} bytes`;
    },
  ),
);

// Image
const sourceImage = gradientImage(1024, 768);
const pngBytes = encodePng(sourceImage);
measurements.push(
  await measure(
    "Image: decode 1024×768 PNG",
    "image-engine",
    `1024×768 gradient PNG (${pngBytes.length} bytes)`,
    () => {
      const image = decodePng(pngBytes);
      return `${image.width}×${image.height} RGBA decoded`;
    },
  ),
);
measurements.push(
  await measure(
    "Image: resize 1024×768 → 512×384",
    "image-engine",
    "1024×768 RGBA gradient in memory",
    () => {
      const resized = resizeImage(sourceImage, { width: 512, height: 384 });
      return `${resized.width}×${resized.height} RGBA result`;
    },
  ),
);
measurements.push(
  await measure(
    "Image: encode 1024×768 PNG",
    "image-engine",
    "1024×768 RGBA gradient",
    () => {
      const output = encodePng(sourceImage);
      return `${output.length} bytes PNG`;
    },
  ),
);
measurements.push(
  await measure(
    "Image: encode 1024×768 JPEG quality 80",
    "image-engine",
    "1024×768 RGBA gradient",
    async () => {
      const output = await encodeImage(sourceImage, {
        format: "jpeg",
        quality: 80,
        environment: "node",
      });
      return `${output.length} bytes JPEG`;
    },
  ),
);
const resizedImage = await encodeImage(
  resizeImage(sourceImage, { width: 512, height: 384 }),
  { format: "jpeg", quality: 80, environment: "node" },
);
measurements.push(
  await measure(
    "Image: inspect JPEG headers",
    "image-engine",
    `${resizedImage.length}-byte JPEG`,
    () => {
      const info = inspectImage(resizedImage);
      return `${info.format} ${info.width}×${info.height}`;
    },
  ),
);

// Archive
const archiveInputs = Array.from({ length: 20 }, (_, index) => ({
  name: `folder/document-${index + 1}.txt`,
  bytes: new TextEncoder().encode(
    `Document ${index + 1}\n${"Processing archive benchmark line.\n".repeat(200)}`,
  ),
}));
const zipBytes = createZip(archiveInputs).bytes;
measurements.push(
  await measure(
    "Archive: create ZIP with 20 text files",
    "archive-engine",
    "20 files × ~6.5 KB text (~130 KB total)",
    () => {
      const result = createZip(archiveInputs);
      return `${result.entryCount} entries, ${result.size} bytes`;
    },
  ),
);
measurements.push(
  await measure(
    "Archive: inspect ZIP central directory",
    "archive-engine",
    `${zipBytes.length}-byte ZIP with 20 entries`,
    () => {
      const result = inspectZip(zipBytes);
      return `${result.entryCount} entries, valid=${result.valid}`;
    },
  ),
);
measurements.push(
  await measure(
    "Archive: extract ZIP with 20 text files",
    "archive-engine",
    `${zipBytes.length}-byte ZIP with 20 entries`,
    () => {
      const result = extractZip(zipBytes);
      return `${result.files.length} files, ${result.files.reduce((sum, file) => sum + file.size, 0)} bytes`;
    },
  ),
);
const gzipInput = seededBytes(1024 * 1024);
measurements.push(
  await measure(
    "Archive: GZIP compress 1 MB deterministic bytes",
    "archive-engine",
    "1,048,576 random bytes (seeded)",
    () => {
      const result = gzipBytes(gzipInput, 6);
      return `${result.compressedSize} bytes GZIP`;
    },
  ),
);
const gzipBytesResult = gzipBytes(gzipInput, 6).bytes;
measurements.push(
  await measure(
    "Archive: GZIP decompress 1 MB compressed result",
    "archive-engine",
    `${gzipBytesResult.length}-byte GZIP`,
    () => {
      const result = gunzipBytes(gzipBytesResult);
      return `${result.originalSize} bytes restored`;
    },
  ),
);

// Data
const csvRows = Array.from({ length: 5000 }, (_, index) => ({
  id: index + 1,
  team: `Team ${index % 12}`,
  score: (index * 37) % 1000,
}));
const csvText = jsonToCsv(csvRows).csv;
measurements.push(
  await measure(
    "Data: parse 5,000-row CSV to JSON records",
    "data-engine",
    `${csvText.length}-byte CSV with 3 columns, 5,000 rows`,
    () => {
      const result = csvToJson(csvText);
      return `${result.rowCount} rows, ${result.columns.length} columns`;
    },
  ),
);
measurements.push(
  await measure(
    "Data: sort, summarize 5,000 rows",
    "data-engine",
    "5,000 parsed row objects",
    () => {
      const rows = csvToJson(csvText, { dynamicTyping: true }).records;
      const sorted = sortRows(rows, {
        column: "score",
        numeric: true,
        direction: "desc",
      });
      const summary = summarizeRows(sorted, ["score"]);
      return `${summary.rowCount} rows, max=${summary.numericColumns[0]?.max}`;
    },
  ),
);

// Text
const textBytes = encodeText("Unicode é 世界 🌍 text line\n".repeat(8000));
measurements.push(
  await measure(
    "Text: count 200 KB Unicode text",
    "text-engine",
    `${textBytes.length}-byte UTF-8 text with emoji/CJK`,
    () => {
      const stats = countText(new TextDecoder().decode(textBytes));
      return `${stats.words} words, ${stats.codePoints} code points`;
    },
  ),
);
measurements.push(
  await measure(
    "Text: convert UTF-8 → UTF-16LE",
    "text-engine",
    `${textBytes.length}-byte UTF-8 text`,
    () => {
      const result = convertTextEncoding(textBytes, "utf-16le");
      return `${result.bytes.length} bytes UTF-16LE`;
    },
  ),
);

// Calculator
measurements.push(
  await measure(
    "Calculator: 1,000 restricted expression evaluations",
    "calculator-engine",
    "(sqrt(16) + abs(-3) * 2 - 4 / 2) repeated 1,000 times",
    () => {
      let value = 0;
      for (let i = 0; i < 1000; i++)
        value += evaluateExpression("sqrt(16) + abs(-3) * 2 - 4 / 2").value;
      return `sum=${value}`;
    },
  ),
);
measurements.push(
  await measure(
    "Calculator: statistics over 10,000 values",
    "calculator-engine",
    "10,000 deterministic float values",
    () => {
      const stats = calculateStatistics(
        Array.from({ length: 10_000 }, (_, index) => (index * 17) % 1000),
      );
      return `mean=${stats.mean.toFixed(2)}, median=${stats.median}`;
    },
  ),
);

// Media
const wav = createTestWav(
  Array.from({ length: 80_000 }, (_, index) =>
    Math.round(Math.sin(index / 20) * 12000),
  ),
  8000,
  1,
  16,
);
measurements.push(
  await measure(
    "Media: inspect 10-second 8 kHz WAV",
    "media-engine",
    `${wav.length}-byte PCM WAV (80,000 samples)`,
    () => {
      const info = inspectMedia(wav);
      return `${info.audio?.sampleRate} Hz, ${info.durationSec?.toFixed(2)} s`;
    },
  ),
);
measurements.push(
  await measure(
    "Media: trim WAV to 2 seconds",
    "media-engine",
    `${wav.length}-byte PCM WAV`,
    () => {
      const result = trimWav(wav, { startSec: 2, endSec: 4 });
      return `${result.bytes.length} bytes, ${result.durationSec.toFixed(2)} s`;
    },
  ),
);

// Batch
measurements.push(
  await measure(
    "Batch: 12 image resizes (concurrency 2)",
    "batch-engine",
    "12 × 512×384 gradient images rendered to 256×192",
    async () => {
      const { runBatch } = await import("../packages/batch-engine/index.ts");
      const result = await runBatch({
        items: Array.from({ length: 12 }, (_, index) => index),
        concurrency: 2,
        process: (index) => {
          const image = resizeImage(sourceImage, { width: 512, height: 384 });
          const resized = resizeImage(image, { width: 256, height: 192 });
          return `${resized.width}x${resized.height}-${index}`;
        },
      });
      return `${result.summary.completed} completed in ${result.summary.durationMs} ms`;
    },
  ),
);

const environment = {
  measuredAt: new Date().toISOString(),
  node: process.version,
  platform: `${os.platform()} ${os.release()}`,
  arch: process.arch,
  cpu: os.cpus()[0]?.model ?? "unknown",
  cpuCores: os.cpus().length,
  totalMemoryBytes: os.totalmem(),
  repeats,
  note: "Node.js engine benchmarks exclude browser DOM/Canvas/Web Worker overhead and network transfer.",
};

const output = {
  environment,
  measurements,
};
const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const target = resolve(repoRoot, "docs/benchmarks/processing-benchmarks.json");
await mkdir(dirname(target), { recursive: true });
await writeFile(target, `${JSON.stringify(output, null, 2)}\n`);
console.log(JSON.stringify(output, null, 2));
