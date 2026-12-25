/**
 * Node benchmark for @utilora/image-engine Phase 4.
 * Run: node --experimental-strip-types scripts/image-benchmarks.ts
 * Results are real timings from this machine, not fabricated targets.
 */
import { performance } from "node:perf_hooks";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import * as E from "../packages/image-engine/index.ts";
import {
  exampleExifJpegBytes,
  exampleGifBytes,
  exampleHeicBytes,
  exampleOcrPngBytes,
} from "../packages/tool-registry/fixtures.ts";

type Row = {
  workload: string;
  detail: string;
  ms: number;
};

const rows: Row[] = [];

async function measure(
  workload: string,
  detail: string,
  fn: () => Promise<unknown> | unknown,
) {
  const start = performance.now();
  await fn();
  const ms = Math.round((performance.now() - start) * 100) / 100;
  rows.push({ workload, detail, ms });
}

function makeRaster(width: number, height: number) {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      const gradient = Math.round((x / width) * 180 + (y / height) * 60);
      const pattern = (x * 13 + y * 7) % 31;
      data[i] = Math.min(255, gradient + pattern);
      data[i + 1] = Math.min(255, 255 - gradient * 0.5 + pattern);
      data[i + 2] = Math.min(255, 80 + ((x ^ y) % 150));
      data[i + 3] = 255;
    }
  }
  return { width, height, data };
}

const heightBefore = process.memoryUsage().heapUsed;
const rng = (() => {
  let state = 987654321;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0xffffffff;
  };
})();

const photo = makeRaster(1024, 768);
const noisy = {
  width: 800,
  height: 600,
  data: (() => {
    const data = new Uint8ClampedArray(800 * 600 * 4);
    for (let i = 0; i < data.length; i += 4) {
      data[i] = Math.round(rng() * 255);
      data[i + 1] = Math.round(rng() * 255);
      data[i + 2] = Math.round(rng() * 255);
      data[i + 3] = 255;
    }
    return data;
  })(),
};

let png = new Uint8Array();
let jpeg = new Uint8Array();
let webp = new Uint8Array();

await measure("PNG encode", "1024×768 gradient photo", async () => {
  png = await E.encodeRaster(photo, { format: "png" });
});
await measure("PNG decode", `${png.length} bytes`, async () => {
  await E.decodeRaster(png);
});
await measure("JPEG encode", "1024×768 q85", async () => {
  jpeg = await E.encodeRaster(photo, { format: "jpeg", quality: 85 });
});
await measure("JPEG decode", `${jpeg.length} bytes`, async () => {
  await E.decodeRaster(jpeg);
});
await measure("WebP encode", "1024×768 q82", async () => {
  webp = await E.encodeRaster(photo, { format: "webp", quality: 82 });
});
await measure("WebP decode", `${webp.length} bytes`, async () => {
  await E.decodeRaster(webp);
});
await measure("Resize Lanczos3", "1024×768 → 512×384", async () => {
  E.resizeHighQuality(photo, { width: 512, height: 384, lobes: 3 });
});
await measure("Crop", "800×600 from 1024×768", async () => {
  E.cropBox(photo, { x: 100, y: 80, width: 800, height: 600 });
});
await measure(
  "Color adjustments",
  "brightness + contrast + saturation 1024×768",
  async () => {
    E.adjustImage(photo, { brightness: 15, contrast: 20, saturation: 15 });
  },
);
await measure("Blur", "1024×768 radius 4", async () => {
  E.blurImage(photo, 4);
});
await measure("Sharpen", "1024×768 amount 120 radius 1", async () => {
  E.sharpenImage(photo, 120, 1);
});
await measure("Palette extraction", "1024×768, 8 colors", async () => {
  E.extractPalette(photo, { count: 8 });
});
await measure(
  "Image comparison",
  "800×600 identical pair + diff image",
  async () => {
    E.compareImages(noisy, noisy, { threshold: 16, generateDiff: true });
  },
);
const noisyJpeg = await E.encodeRaster(noisy, { format: "jpeg", quality: 92 });
let lastTarget: {
  targetMet: boolean;
  attemptsUsed: number;
  resultSize: number;
  targetBytes: number;
} | null = null;
await measure(
  "Target-size compression",
  "800×600 noise JPEG → 50% of original (max 18 attempts)",
  async () => {
    const result = await E.compressToTargetSize(noisyJpeg, {
      targetBytes: Math.round(noisyJpeg.length * 0.5),
      minQuality: 15,
      allowResize: true,
      maxIterations: 18,
    });
    lastTarget = {
      targetMet: result.targetMet,
      attemptsUsed: result.attemptsUsed,
      resultSize: result.resultSize,
      targetBytes: result.targetBytes,
    };
  },
);
await measure(
  "Progressive JPEG encode",
  "256×256 q80 via MozJPEG WASM",
  async () => {
    const small = E.resizeHighQuality(photo, { width: 256, height: 256 });
    await E.encodeRaster(small, {
      format: "jpeg",
      quality: 80,
      progressive: true,
    });
  },
);
await measure("AVIF encode", "256×256 q55 via Skia", async () => {
  const small = E.resizeHighQuality(photo, { width: 256, height: 256 });
  await E.encodeRaster(small, { format: "avif", quality: 55 });
});
await measure(
  "Animated GIF compress",
  "fixture 2 frames → 8×8, 16 colors",
  async () => {
    await E.compressGif(
      Uint8Array.from(exampleGifBytes),
      { colors: 16, scale: 0.5, dropEvery: 1 },
      (image, width, height) => E.resizeHighQuality(image, { width, height }),
    );
  },
);
await measure("Metadata read", "EXIF+GPS JPEG fixture (1165 B)", async () => {
  E.readImageMetadata(Uint8Array.from(exampleExifJpegBytes));
});
await measure("Metadata strip (lossless)", "EXIF JPEG fixture", async () => {
  await E.removeImageMetadata(Uint8Array.from(exampleExifJpegBytes));
});
await measure("OCR", "520×160 fixture, eng, grayscale", async () => {
  await E.ocrImage(Uint8Array.from(exampleOcrPngBytes), {
    preprocess: "grayscale",
  });
});
await measure(
  "OCR + OSD orientation detection",
  "520×160 fixture, eng, OSD legacy core",
  async () => {
    await E.ocrImage(Uint8Array.from(exampleOcrPngBytes), {
      preprocess: "grayscale",
      detectOrientation: true,
    });
  },
);
await measure(
  "HEIC decode (libheif WASM)",
  "64×48 8-bit example.heic",
  async () => {
    await E.decodeHeic(Uint8Array.from(exampleHeicBytes));
  },
);
const neuralInput = makeRaster(256, 256);
await measure(
  "Neural background removal (U²-Netp)",
  "256×256 synthetic raster, ORT WASM session load included",
  async () => {
    await E.removeBackgroundNeural(neuralInput);
  },
);
await measure(
  "Neural inpainting (MI-GAN)",
  "128×128 synthetic raster, one 32×32 region",
  async () => {
    await E.inpaintRegionsNeural({ ...makeRaster(128, 128) }, [
      { x: 48, y: 48, width: 32, height: 32 },
    ]);
  },
);
await measure(
  "Neural 2× super-resolution (Swin2SR)",
  "64×64 synthetic raster → 128×128",
  async () => {
    await E.upscaleNeural2x(makeRaster(64, 64));
  },
);
const heightAfter = process.memoryUsage().heapUsed;
const output = {
  measuredAt: new Date().toISOString(),
  runtime: process.version,
  platform: process.platform,
  arch: process.arch,
  note: "Single-run local timings (no warm-up) on this machine; values vary with system load and are not SLA targets.",
  heapUsedDeltaMB:
    Math.round(((heightAfter - heightBefore) / (1024 * 1024)) * 100) / 100,
  rows,
  targetSize: lastTarget,
  sizes: {
    pngBytes: png.length,
    jpegBytes: jpeg.length,
    webpBytes: webp.length,
    noisyJpegBytes: noisyJpeg.length,
  },
};
mkdirSync(resolve("docs/benchmarks"), { recursive: true });
writeFileSync(
  resolve("docs/benchmarks/image-benchmarks.json"),
  `${JSON.stringify(output, null, 2)}\n`,
);

console.log("| Workload | Detail | Time (ms) |");
console.log("| --- | --- | ---: |");
for (const row of rows)
  console.log(`| ${row.workload} | ${row.detail} | ${row.ms.toFixed(2)} |`);
console.log(
  JSON.stringify(
    {
      runtime: process.version,
      platform: process.platform,
      arch: process.arch,
      heapUsedDeltaMB:
        Math.round(((heightAfter - heightBefore) / (1024 * 1024)) * 100) / 100,
      targetSize: lastTarget,
      sizes: {
        pngBytes: png.length,
        jpegBytes: jpeg.length,
        webpBytes: webp.length,
        noisyJpegBytes: noisyJpeg.length,
      },
    },
    null,
    2,
  ),
);
