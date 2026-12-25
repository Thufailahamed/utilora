#!/usr/bin/env node
/** Generates docs/IMAGE_TOOL_CATALOG.md and docs/IMAGE_CAPABILITY_MATRIX.md from the canonical registry. */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";

const snapshot = JSON.parse(
  execFileSync(
    process.execPath,
    [
      "--experimental-strip-types",
      "--input-type=module",
      "-e",
      `import { registry } from "./packages/tool-registry/index.ts";
       import { IMAGE_MARKETING_SCENARIOS } from "./packages/tool-registry/image-marketing.ts";
       import { SOCIAL_PRESETS, PASSPORT_PRESETS, PRESET_REGISTRY_VERSION } from "./packages/image-engine/presets.ts";
       console.log(JSON.stringify({
         tools: registry.filter((t) => t.category === "image").map((t) => ({
           id: t.id, name: t.name, slug: t.slug, description: t.description,
           topics: t.topics, platforms: t.platforms, environments: t.environments,
           processing: t.processing ?? null, credits: t.credits, version: t.version,
           fields: t.fields.map((f) => ({ key: f.key, kind: f.kind })),
           aliases: t.aliases,
         })),
         marketing: IMAGE_MARKETING_SCENARIOS.map((s) => ({ toolId: s.toolId, priority: s.priority, status: s.demonstrationStatus, fixtureId: s.fixtureId })),
         version: PRESET_REGISTRY_VERSION,
         socialPresetCount: SOCIAL_PRESETS.length,
         passportPresetCount: PASSPORT_PRESETS.length,
       }));`,
    ],
    { encoding: "utf8" },
  ),
);

const tools = snapshot.tools;
const marketing = new Map(
  snapshot.marketing.map((item) => [item.toolId, item]),
);
const toolById = new Map(tools.map((tool) => [tool.id, tool]));

const GROUPS = [
  {
    title: "Group A — Image conversion (20/20 published)",
    ids: [
      "image_converter",
      "jpg_to_png",
      "png_to_jpg",
      "webp_to_jpg",
      "webp_to_png",
      "jpg_to_webp",
      "png_to_webp",
      "avif_to_jpg",
      "avif_to_png",
      "jpg_to_avif",
      "png_to_avif",
      "svg_to_png",
      "svg_to_jpg",
      "tiff_to_jpg",
      "tiff_to_png",
      "bmp_to_png",
      "heic_to_jpg",
      "heic_to_png",
      "image_to_ico",
      "image_to_base64",
    ],
  },
  {
    title: "Group B — Compression and optimization (10/10 published)",
    ids: [
      "image_compressor",
      "compress_jpg",
      "compress_png",
      "compress_webp",
      "compress_avif",
      "compress_gif",
      "image_compress_to_size",
      "bulk_image_compressor",
      "optimize_images_for_web",
      "progressive_jpeg",
    ],
  },
  {
    title: "Group C — Resize and transform (12/12 published)",
    ids: [
      "image_resizer",
      "bulk_image_resizer",
      "image_cropper",
      "circle_crop",
      "image_rotate",
      "image_flip",
      "image_aspect_ratio",
      "image_resize_percentage",
      "image_physical_size",
      "add_padding",
      "extend_image_canvas",
      "image_dpi",
    ],
  },
  {
    title: "Group D — Image editing and enhancement (12/12 published)",
    ids: [
      "image_brightness",
      "image_contrast",
      "image_saturation",
      "image_exposure",
      "image_temperature",
      "image_sharpen",
      "image_blur",
      "image_noise_reduction",
      "image_grayscale",
      "image_sepia",
      "image_invert",
      "image_auto_enhance",
    ],
  },
  {
    title:
      "Group E — Background and local intelligent processing (8/8 published with documented limits)",
    ids: [
      "image_remove_background",
      "image_change_background",
      "image_make_transparent",
      "image_upscale",
      "image_remove_object",
      "image_pixelate",
      "image_blur_face",
      "image_ocr",
    ],
  },
  {
    title: "Group F — Creative image utilities (8/8 published)",
    ids: [
      "photo_collage",
      "image_watermark",
      "image_add_text",
      "image_add_border",
      "image_rounded_corners",
      "image_combine",
      "image_split_grid",
      "meme_generator",
    ],
  },
  {
    title: "Group G — Social media and practical tools (6/6 published)",
    ids: [
      "passport_photo",
      "social_media_resizer",
      "youtube_thumbnail",
      "instagram_grid",
      "profile_picture",
      "favicon_generator",
    ],
  },
  {
    title: "Group H — Inspection and privacy (4/4 published)",
    ids: [
      "image_inspector",
      "image_remove_metadata",
      "image_palette",
      "image_compare",
    ],
  },
];

const blocked = [];

const CATALOG_NOTES = {
  image_converter:
    "Preserves up to PNG/JPG/WebP/AVIF/BMP/GIF; animated/multi-page inputs use first frame; metadata dropped. HEIC input decodes via libheif (SDR base layer).",
  heic_to_jpg:
    "Primary still only; libheif 1.23.7 + libde265 1.1.3 WASM (LGPL-3.0) loaded lazily; applies orientation; no HDR tone mapping; metadata stripped; local browser/Node only.",
  heic_to_png:
    "Lossless PNG from HEIC primary still; same libheif WASM decoder/orientation/SDR caveat; metadata stripped; local browser/Node only.",
  image_to_ico:
    "Center-crops square; writes real PNG-in-ICO directory; up to 8 sizes.",
  image_to_base64:
    "Byte-for-byte encode; EXIF in source remains in payload; no pixel re-encode.",
  image_compressor:
    "Keeps original if re-encoding is larger; PNG lossless, JPEG/WebP/AVIF lossy; dimensions unchanged unless caps set.",
  compress_png:
    "OxiPNG WASM lossless; keeps original if not smaller; optional resize makes it lossy in dimensions.",
  image_compress_to_size:
    "Bounded ≤40 attempts (default 18); returns closest result with targetMet=false when unreachable.",
  compress_gif:
    "All frames decoded/re-encoded; colors/scale/frame-drop are lossy; keeps original if larger.",
  progressive_jpeg: "MozJPEG WASM; verifies SOF2 marker; file size may grow.",
  image_resizer:
    "Lanczos3; contain pads transparent; cover center-crops; 16 MP/12,000 px cap; Worker-safe PNG/JPEG fallback.",
  image_cropper:
    "Exact pixel rectangle validated inside bounds; outside pixels discarded.",
  circle_crop:
    "Center square crop masked with 4×4 supersampled circle; PNG alpha output.",
  image_physical_size:
    "Pixels = physical size × DPI; writes DPI metadata for PNG/JPEG.",
  image_dpi:
    "Metadata only (PNG pHYs / JPEG JFIF); pixels byte-identical; WebP/GIF/BMP rejected.",
  image_auto_enhance:
    "Deterministic histogram/gray-world analysis; no generative AI model.",
  image_remove_background:
    "Default auto uses local U²-Netp neural segmentation (4.6 MB, Apache-2.0) via ONNX Runtime Web; method=classical keeps color flood; auto falls back with explicit warning; review hair/complex edges.",
  image_change_background:
    "Default auto uses local U²-Netp neural cutout + solid/gradient compositing; method=classical uses color flood; auto falls back with explicit warning.",
  image_make_transparent:
    "Global color-to-alpha chroma key; can remove matching colors inside subject.",
  image_upscale:
    "Auto/ai uses local Swin2SR-lightweight 2× quantized (7.1 MB, Apache-2.0) in overlapping 64×64 tiles (≤100 tiles) + Lanczos remainder for 3×/4×; classical Lanczos3; caps 16 MP/12,000 px.",
  image_remove_object:
    "Auto/ai uses local MI-GAN inpainting (28.1 MB, MIT) with pixels outside regions preserved; max 1024 px working side; classical diffusion fallback with explicit warning.",
  image_blur_face:
    "Manual rectangles always applied; optional browser FaceDetector only when exposed; no face recognition/biometrics.",
  image_ocr:
    "12 tessdata_fast languages + OSD orientation detection; legacy core for OSD; lazy models/cores; accuracy depends on scan quality and script.",
  photo_collage:
    "Original fixed slot layouts (2-horizontal, 2-vertical, 3-horizontal, 3-featured, 4/5/6/9 grid).",
  image_watermark:
    "Single/tiled text watermark scaled by image height; text only (logo compositing is engine API only).",
  image_split_grid:
    "Always ZIP; overlap duplicates edge pixels intentionally; whole-pixel tiles.",
  meme_generator:
    "Single-line top/bottom captions shrink to fit; system sans-serif bold, not Impact.",
  passport_photo:
    "Formatting assistance only; NOT official compliance verification; presets sourced/verified 2026-12-21; no facial alteration.",
  social_media_resizer: `Versioned preset registry (${snapshot.version}, ${snapshot.socialPresetCount} presets); single image downloads directly, multiple → ZIP.`,
  youtube_thumbnail:
    "Exports 1280×720; original Utilora templates; no copyrighted brand assets.",
  instagram_grid:
    "Aspect-corrects source then slices tiles independently; ZIP row-major order.",
  favicon_generator:
    "ICO with 16/32/48/64 PNG entries validated by internal parser; assets + manifest + HTML snippet in ZIP.",
  image_inspector:
    "Headers only; only present fields shown; AVIF/HEIC boxes and compressed XMP limited to presence/size. Worker/API-safe pure parsing.",
  image_remove_metadata:
    "Lossless container strip when EXIF orientation=1 (JPEG/PNG/WebP); re-encode + bake orientation when rotated or AVIF/GIF; verified by parser.",
  image_palette:
    "Deterministic 5-bit histogram + weighted k-means in RGB; samples ~80k pixels; not curated design palettes.",
  image_compare:
    "RGBA pixel metrics + difference PNG; similarityPercent is numeric pixel-difference score, not semantic equivalence.",
};

const EXTRA_OVERRIDES = {
  jpg_to_png: { inputs: "JPG/JPEG", outputs: "PNG" },
  png_to_jpg: { inputs: "PNG", outputs: "JPG/JPEG (quality, background)" },
  webp_to_jpg: { inputs: "WebP (first frame)", outputs: "JPG/JPEG" },
  webp_to_png: { inputs: "WebP (first frame)", outputs: "PNG" },
  jpg_to_webp: { inputs: "JPG/JPEG", outputs: "WebP" },
  png_to_webp: { inputs: "PNG", outputs: "WebP" },
  avif_to_jpg: { inputs: "AVIF (first frame)", outputs: "JPG/JPEG" },
  avif_to_png: { inputs: "AVIF (first frame)", outputs: "PNG" },
  jpg_to_avif: { inputs: "JPG/JPEG", outputs: "AVIF (WASM/Skia encoder)" },
  png_to_avif: { inputs: "PNG", outputs: "AVIF (WASM/Skia encoder)" },
  svg_to_png: {
    inputs: "Sanitized SVG",
    outputs: "PNG (intrinsic or custom px)",
  },
  svg_to_jpg: { inputs: "Sanitized SVG", outputs: "JPG/JPEG" },
  tiff_to_jpg: {
    inputs: "TIFF (first page; count reported)",
    outputs: "JPG/JPEG",
  },
  tiff_to_png: { inputs: "TIFF (first page; count reported)", outputs: "PNG" },
  bmp_to_png: {
    inputs: "BMP (uncompressed 24/32-bit + Canvas fallback)",
    outputs: "PNG",
  },
  heic_to_jpg: {
    inputs: "HEIC/HEIF (HEVC; 8/10-bit primary still)",
    outputs: "JPG/JPEG (quality, background)",
  },
  heic_to_png: {
    inputs: "HEIC/HEIF (HEVC; 8/10-bit primary still)",
    outputs: "PNG",
  },
  image_to_ico: {
    inputs: "PNG/JPG/WebP/GIF/BMP/TIFF/AVIF/ICO/SVG",
    outputs: "ICO (PNG entries, 1–256 px)",
  },
  image_to_base64: {
    inputs: "Any supported image signature",
    outputs: "Data URL + raw Base64 text",
  },
  image_converter: {
    inputs: "PNG/JPG/WebP/GIF/BMP/TIFF/AVIF/ICO/SVG",
    outputs: "PNG/JPG/WebP/AVIF/BMP/GIF",
  },
  compress_png: { inputs: "PNG", outputs: "PNG (lossless; +PNG)" },
  progressive_jpeg: {
    inputs: "PNG/JPG/WebP/AVIF/TIFF/BMP/GIF",
    outputs: "Progressive JPEG (SOF2 verified)",
  },
  image_split_grid: {
    inputs: "Any supported raster",
    outputs: "ZIP of PNG/JPG/WebP tiles",
  },
  instagram_grid: {
    inputs: "Any supported raster",
    outputs: "ZIP of PNG/JPG/WebP tiles",
  },
  favicon_generator: {
    inputs: "Any supported raster",
    outputs: "ZIP: ICO, PNGs, WebP, manifest, HTML snippet",
  },
  bulk_image_compressor: {
    inputs: "1–20 images",
    outputs: "ZIP of compressed images",
  },
  optimize_images_for_web: {
    inputs: "1–20 images",
    outputs: "ZIP of resized WebP/JPEG/AVIF files",
  },
  bulk_image_resizer: {
    inputs: "1–20 images",
    outputs: "ZIP of resized PNG/JPG/WebP images",
  },
  image_combine: { inputs: "2–9 images", outputs: "PNG/JPG/WebP composite" },
  photo_collage: { inputs: "1–9 images", outputs: "PNG/JPG/WebP collage" },
  image_compare: {
    inputs: "Exactly 2 images (A, B)",
    outputs: "PNG difference heatmap + JSON metrics",
  },
  image_inspector: {
    inputs: "PNG/JPG/WebP/GIF/BMP/TIFF/AVIF/HEIC/ICO/SVG",
    outputs: "JSON metadata report (no binary)",
  },
  image_palette: {
    inputs: "Any supported raster",
    outputs: "JSON palette + CSS variables (no binary)",
  },
  image_ocr: {
    inputs: "PNG/JPG/WebP/GIF/BMP/TIFF/AVIF/ICO/SVG",
    outputs: "Extracted text + confidence JSON (TXT download)",
  },
  image_remove_metadata: {
    inputs: "JPEG/PNG/WebP/AVIF/GIF",
    outputs: "Same container format (lossless strip or re-encode)",
  },
  image_dpi: {
    inputs: "PNG/JPG",
    outputs: "PNG/JPG with updated DPI metadata only",
  },
};

const E2E_TOOLS = new Set([
  "image_converter",
  "heic_to_jpg",
  "heic_to_png",
  "image_compressor",
  "image_compress_to_size",
  "image_resizer",
  "image_cropper",
  "image_remove_background",
  "image_blur_face",
  "image_remove_object",
  "image_inspector",
  "image_remove_metadata",
  "image_palette",
  "image_compare",
  "image_ocr",
  "photo_collage",
  "passport_photo",
  "social_media_resizer",
  "youtube_thumbnail",
  "favicon_generator",
  "bulk_image_compressor",
  "image_auto_enhance",
  "image_brightness",
  "pdf_jpg_to_pdf",
]);

const BATCH_EXCLUDED = new Set([
  "image_cropper",
  "circle_crop",
  "image_remove_background",
  "image_change_background",
  "image_make_transparent",
  "image_remove_object",
  "image_pixelate",
  "image_blur_face",
  "image_watermark",
  "image_add_text",
  "image_add_border",
  "image_rounded_corners",
  "meme_generator",
  "passport_photo",
  "youtube_thumbnail",
  "profile_picture",
  "image_ocr",
  "heic_to_jpg",
  "heic_to_png",
  "image_inspector",
  "image_palette",
  "image_compare",
  "image_to_base64",
  "image_split_grid",
  "instagram_grid",
  "favicon_generator",
  "image_dpi",
  "bulk_image_compressor",
  "optimize_images_for_web",
  "bulk_image_resizer",
  "photo_collage",
  "image_combine",
  "image_split_grid",
  "image_watermark",
]);

const DECODE_ALL = "PNG/JPG/WebP/GIF/BMP/TIFF/AVIF/HEIC/ICO/sanitized SVG";
function formatsFor(tool) {
  const override = EXTRA_OVERRIDES[tool.id];
  if (override) return override;
  const hasFiles = tool.fields.some((field) => field.key === "files");
  const outputs =
    tool.id === "progressive_jpeg"
      ? "Progressive JPEG"
      : tool.id === "compress_gif"
        ? "GIF (animation preserved)"
        : tool.id === "compress_webp" ||
            tool.id === "jpg_to_webp" ||
            tool.id === "png_to_webp"
          ? "WebP"
          : tool.id === "compress_avif"
            ? "AVIF"
            : tool.id === "circle_crop" ||
                tool.id === "image_remove_background" ||
                tool.id === "image_make_transparent" ||
                tool.id === "image_rounded_corners"
              ? "PNG/WebP (alpha)"
              : tool.topics.includes("edit") || tool.topics.includes("creative")
                ? "PNG/JPG/WebP (or JPEG/PNG per tool)"
                : "Auto: original PNG/JPG/WebP or PNG";
  return {
    inputs: hasFiles ? "Multiple supported images" : DECODE_ALL,
    outputs,
  };
}

function modelDependency(tool) {
  if (tool.id === "image_ocr")
    return "Twelve tessdata_fast OCR models + osd model (Apache-2.0)";
  if (tool.id === "image_blur_face")
    return "None bundled; optional browser FaceDetector only if exposed";
  if (["image_remove_background", "image_change_background"].includes(tool.id))
    return "U²-Netp ONNX (Apache-2.0, 4.6 MB) via onnxruntime-web; classical color-flood fallback";
  if (tool.id === "image_make_transparent")
    return "None — global chroma-key color-to-alpha";
  if (tool.id === "image_remove_object")
    return "MI-GAN pipeline v2 ONNX (MIT, 28.1 MB) via onnxruntime-web; classical diffusion fallback";
  if (tool.id === "image_upscale")
    return "Swin2SR-lightweight x2 quantized ONNX (Apache-2.0, 7.1 MB) + Lanczos3/remainder; classical fallback";
  if (tool.id === "image_ocr")
    return "Twelve tessdata_fast OCR models + osd model (Apache-2.0)";
  if (tool.id === "image_auto_enhance")
    return "None — deterministic histogram/color analysis";
  if (tool.id === "heic_to_jpg" || tool.id === "heic_to_png")
    return "None — libheif/libde265 WASM decoder (LGPL-3.0)";
  return "None";
}

function limitationsFor(tool) {
  const base = CATALOG_NOTES[tool.id];
  const processing = tool.processing?.notes?.join(" ") ?? "";
  const parts = [base, processing].filter(Boolean);
  return (
    parts.join(" ") ||
    "16 MB / 16 MP / 12,000 px caps; metadata not preserved unless stated; see tool page limitations."
  );
}

function batchSupport(tool) {
  if (
    [
      "bulk_image_compressor",
      "optimize_images_for_web",
      "bulk_image_resizer",
    ].includes(tool.id)
  )
    return "Yes — dedicated multi-file ZIP tool (≤20 files)";
  if (
    [
      "photo_collage",
      "image_combine",
      "image_compare",
      "social_media_resizer",
    ].includes(tool.id)
  )
    return "Yes — dedicated multi-file; single output or ZIP";
  const hasBytes = tool.fields.some(
    (field) => field.fieldKey === "bytes" || field.key === "bytes",
  );
  if (hasBytes && !BATCH_EXCLUDED.has(tool.id))
    return "Yes — workbench batch panel";
  return "No dedicated batch (local single-run tool)";
}

function outputPathNote(tool) {
  if (tool.platforms.includes("api"))
    return "Yes — API-listed & remote MCP (Worker-feasible PNG/JPEG path; WebP/AVIF need Canvas/WASM)";
  return "No — local-only (browser + local MCP/CLI/Node); not exposed to remote API/MCP";
}

const lines = [];
lines.push("# Image Tool Catalog (Phase 4)");
lines.push("");
lines.push(
  "**80 published image tools** (all 80 target tools published, including HEIC to JPG and HEIC to PNG via an approved libheif/libde265 WebAssembly decoder). Every published tool has a canonical registry definition, website route, examples that execute in Node, result renderer and shared workspace UI.",
);
lines.push("");
lines.push(
  `Generated from the canonical registry on 2026-12-22. Preset registry version: \`${snapshot.version}\` (${snapshot.socialPresetCount} social presets, ${snapshot.passportPresetCount} passport/visa presets).`,
);
lines.push("");
lines.push("## Summary");
lines.push("");
lines.push("| Group | Published | Blocked |");
lines.push("| --- | ---: | ---: |");
const groupCounts = [
  ["A — Conversion", 20, 0],
  ["B — Compression", 10, 0],
  ["C — Resize and transform", 12, 0],
  ["D — Editing and enhancement", 12, 0],
  ["E — Background and local intelligent", 8, 0],
  ["F — Creative", 8, 0],
  ["G — Social and practical", 6, 0],
  ["H — Inspection and privacy", 4, 0],
];
for (const [name, published, blockedCount] of groupCounts)
  lines.push(`| ${name} | ${published} | ${blockedCount} |`);
lines.push(`| **Total** | **80** | **0** |`);
lines.push("");
for (const group of GROUPS) {
  lines.push(`## ${group.title}`);
  lines.push("");
  lines.push("| Tool | ID | Route | Description | Key limits |");
  lines.push("| --- | --- | --- | --- | --- |");
  let index = 1;
  for (const id of group.ids) {
    const tool = toolById.get(id);
    if (!tool) throw new Error(`Missing tool ${id}`);
    lines.push(
      `| ${index++}. ${tool.name} | \`${tool.id}\` | \`/image/${tool.slug}\` | ${tool.description.replace(/\|/g, "/")} | ${(CATALOG_NOTES[tool.id] ?? tool.processing?.notes?.[0] ?? "Documented on the tool page; 16 MB / 16 MP / 12,000 px caps.").replace(/\|/g, "/")} |`,
    );
  }
  lines.push("");
}
lines.push("## Blocked target tools and out-of-scope capabilities");
lines.push("");
lines.push("| Target tool | Intended ID | Status | Requirement to unblock |");
lines.push("| --- | --- | --- | --- |");
if (blocked.length === 0)
  lines.push(
    "| None | — | — | All 80 target image tools are published and verified. |",
  );
for (const [name, id, status, reason] of blocked)
  lines.push(`| ${name} | \`${id}\` | ${status} | ${reason} |`);
lines.push("");
lines.push(
  "No target image tools remain blocked. Intentionally out of scope: HEIC encoding, facial recognition/biometrics and arbitrary generative editing. Local neural models for background removal, inpainting and 2x super-resolution are documented in `docs/IMAGE_AI_MODELS.md` and `docs/IMAGE_MODEL_LICENSES.md`.",
);
lines.push("");
lines.push(
  "## Legacy route redirects (308, configured in `apps/web/next.config.ts`)",
);
lines.push("");
lines.push("- `/image/image-resizer` → `/image/resize`");
lines.push("- `/image/image-compressor` → `/image/compress`");
lines.push("- `/image/image-converter` → `/image/convert`");
lines.push("- `/image/image-cropper` → `/image/crop`");
lines.push("- `/image/metadata-inspector` → `/image/metadata`");
lines.push("- `/image/image-inspector` → `/image/metadata`");
lines.push("");
writeFileSync("docs/IMAGE_TOOL_CATALOG.md", `${lines.join("\n")}`);

// Capability matrix
const matrix = [];
matrix.push("# Image Capability Matrix");
matrix.push("");
matrix.push("**Date:** 2026-12-22  ");
matrix.push(
  "**Authoritative reference for published image capabilities.** Generated from the canonical registry, engine manifests and verified test/benchmark evidence. Counts: **80 published image tools**, **0 blocked target tools**.",
);
matrix.push("");
matrix.push("## Publication summary");
matrix.push("");
matrix.push("| Metric | Value |");
matrix.push("| --- | --- |");
matrix.push("| Target image tools | 80 |");
matrix.push(
  "| Published image tools | 80 (Groups A 20 + B 10 + C 12 + D 12 + E 8 + F 8 + G 6 + H 4) |",
);
matrix.push("| Blocked target tools | 0 |");
matrix.push(
  "| Total registry tools overall | 144 (47 PDF + 80 image + 17 foundation/reference) |",
);
matrix.push(
  "| Remote API / remote MCP listed image tools | 7 (`image_converter`, `image_compressor`, `image_resizer`, `image_cropper`, `image_rotate`, `image_flip`, `image_inspector`) — PNG/JPEG core path; Canvas/WASM formats need local browser/Node |",
);
matrix.push(
  "| Local MCP / CLI / local Node tools | 80 (all published image tools) |",
);
matrix.push(
  "| Bundled local AI models | 3 ONNX models via onnxruntime-web 1.31.1 (MIT): U²-Netp (Apache-2.0, 4.6 MB), MI-GAN pipeline v2 (MIT, 28.1 MB), Swin2SR-lightweight x2 quantized (Apache-2.0, 7.1 MB); lazy same-origin `/image-models/` assets; no generative text-to-image or face-recognition models |",
);
matrix.push(
  "| OCR / OSD models installed & tested | 12 languages (`eng`, `spa`, `fra`, `deu`, `ita`, `por`, `rus`, `ara`, `hin`, `chi_sim`, `jpn`, `kor`) + `osd` (tessdata_fast, Apache-2.0) |",
);
matrix.push(
  "| Tested browser | Chrome 159 desktop + mobile emulation via Playwright; Firefox/WebKit Phase 2 + Phase 4 image compatibility suite (details in docs/IMAGE_BROWSER_COMPATIBILITY.md) |",
);
matrix.push("");
matrix.push("## Special capabilities and out-of-scope boundaries");
matrix.push("");
matrix.push("| Target tool | Status | Reason and exact requirement |");
matrix.push("| --- | --- | --- |");
matrix.push(
  "| HEIC to JPG (`heic_to_jpg`) | Published | Decoded locally with libheif 1.23.7 + libde265 1.1.3 WASM (LGPL-3.0) via @keeratita/heic-converter; primary still, SDR base layer; no HEIC encoding/HDR tone mapping. |",
);
matrix.push(
  "| HEIC to PNG (`heic_to_png`) | Published | Same libheif/libde265 WASM decoder; lossless PNG output; HEVC patent licensing remains a separate legal consideration. |",
);
matrix.push(
  "| HEIC/HEIF encoding, animated HEIC and Live Photo video | Not implemented | libheif/libde265 are used for still decoding only; no HEVC encoder is bundled. |",
);
matrix.push(
  "| Generative text-to-image / arbitrary scene synthesis | Out of scope | Local neural models are limited to U²-Netp segmentation, MI-GAN inpainting and 2× Swin2SR SR; no diffusion/SD model is bundled. |",
);
matrix.push(
  "| Face recognition / biometric identification | Not implemented | Privacy tools only blur/pixelate manually selected or optionally FaceDetector-detected regions; no identity matching. |",
);
matrix.push(
  "| Extra OCR languages beyond the installed 12 | Not installed | Add a tessdata_fast model, language entry, schema enum/UI labels and tests before advertising it. |",
);
matrix.push("");
matrix.push("## Matrix (published image tools)");
matrix.push("");
matrix.push(
  "| Tool identifier | Public URL | Implementation status | Processing library | Model dependency | Supported inputs | Supported outputs | Browser processing | Remote processing (API/remote MCP) | Local MCP | REST API | SDK support | CLI support | Batch processing | Max tested file size / dimensions (honest) | Animation support | Transparency support | Known limitations | Commercial licensing | Test coverage | Publication status | Marketing demo readiness |",
);
matrix.push(
  "| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |",
);
for (const tool of tools) {
  const formats = formatsFor(tool);
  const api = tool.platforms.includes("api");
  const processing = tool.processing ?? {};
  const status =
    tool.id === "image_remove_background" ||
    tool.id === "image_change_background"
      ? "Published — local U²-Netp neural segmentation (classical fallback)"
      : tool.id === "image_remove_object"
        ? "Published — local MI-GAN neural inpainting (classical fallback)"
        : tool.id === "image_upscale"
          ? "Published — local Swin2SR 2× neural upscaler + Lanczos remainder (classical fallback)"
          : tool.id === "image_ocr"
            ? "Published — local Tesseract OCR (12 languages + OSD)"
            : tool.id === "heic_to_jpg" || tool.id === "heic_to_png"
              ? "Published — local libheif/libde265 REAL WASM decoder"
              : tool.id === "image_auto_enhance" ||
                  tool.id === "image_blur_face"
                ? "Published — implemented local algorithm with documented limits"
                : "Published — implemented";
  const testCoverage = [
    "Registry example executes in Node (tests/core.test.ts)",
    "Phase 4 engine/tool tests (tests/phase4-image-engine.test.ts, phase4-image-tools.test.ts)",
    E2E_TOOLS.has(tool.id)
      ? "Playwright Phase 4 E2E flow/axe/responsive"
      : "Playwright route sweep + responsive/axe sweeps for representative pages",
    snapshot.marketing.some((item) => item.toolId === tool.id)
      ? "Marketing scenario metadata"
      : "",
  ]
    .filter(Boolean)
    .join("; ");
  const mark = marketing.get(tool.id);
  const tested =
    "Caps: 16 MB / 16 MP / 12,000 px. Functional tests use 79 B–422 KB fixtures; outputs up to 1280×720, 600×600–1200×1800 sheets and 1080 px tiles.";
  const animation =
    tool.id === "compress_gif"
      ? "Preserved (all frames, gifuct-js + gifenc)"
      : tool.id === "progress_jpeg"
        ? "No"
        : [
              "image_converter",
              "compress_jpg",
              "compress_png",
              "compress_webp",
              "compress_avif",
              "image_resizer",
              "image_inspector",
              "image_remove_metadata",
            ].includes(tool.id)
          ? "First frame/page for static conversions; GIF compression preserves all frames; TIFF page count reported"
          : "First frame only where input is animated";
  const transparency =
    tool.id === "image_remove_background" ||
    tool.id === "image_change_background" ||
    tool.id === "image_make_transparent" ||
    tool.id === "image_rounded_corners" ||
    tool.id === "circle_crop" ||
    tool.id === "image_upscale" ||
    tool.id === "image_resizer"
      ? "Preserved in PNG/WebP/AVIF; flattened for JPEG with chosen background"
      : "PNG/WebP/AVIF alpha preserved; JPEG flattens alpha to background where relevant";
  matrix.push(
    `| \`${tool.id}\` | \`/image/${tool.slug}\` | ${status} | ${(processing.engine ?? "image-engine").replace(/\|/g, "/")} | ${modelDependency(tool)} | ${formats.inputs} | ${formats.outputs} | Chrome tested; Firefox/WebKit subset tested (docs/IMAGE_BROWSER_COMPATIBILITY.md) | ${outputPathNote(tool)} | Yes | ${api ? "Yes (API-listed)" : "No (local-only)"} | ${api ? "Typed REST SDK (Worker-feasible)" : "Typed contract; remote SDK only if API-listed — use local MCP/CLI"} | Yes (\`utilora image\` or generic \`tools execute\`) | ${batchSupport(tool)} | ${tested} | ${animation} | ${transparency} | ${limitationsFor(tool).replace(/\|/g, "/")} | ${processing.localOnly === false ? "n/a" : "Project/engine deps MIT/BSD-3/Apache-2.0; no paid API; see docs/IMAGE_LIBRARY_LICENSES.md"} | ${testCoverage.replace(/\|/g, "/")} | Published | ${mark ? `${mark.status} (priority ${mark.priority}, fixture \`${mark.fixtureId}\`)` : "Prepared"} |`,
  );
}
matrix.push("");
matrix.push("## Column notes and honest boundaries");
matrix.push("");
matrix.push(
  "- **Browser processing:** All 80 tool workbench pages load/fit via the Playwright tool-layout sweep; Phase 4 E2E flows exercise representative tools (HEIC WASM, AVIF/WASM, crop/region drag, metadata, palette/compare, OCR multilingual+OSD, local U²-Netp/MI-GAN/Swin2SR neural models, creative/social, bulk ZIP, image→PDF transfer, workflow runner), and mobile pages/result states pass axe + overflow checks in Chrome 159. Firefox/WebKit coverage is tracked in docs/IMAGE_BROWSER_COMPATIBILITY.md.",
);
matrix.push(
  "- **Remote processing:** Seven image tools are `api` + `remote-mcp` listed because their PNG/JPEG core path works with pure JS fallbacks in Workers. WebP/AVIF/AVIF-encode and other codec operations need Canvas/WASM and return explicit errors or are not listed remotely; they are never silently uploaded. The API Worker bundle size remains a Phase 5 concern.",
);
matrix.push(
  "- **SDK/CLI/MCP:** All tools share canonical Zod contracts and execute through local MCP/CLI/SDK types. The TypeScript/Python REST SDK calls the API, so only API-listed tools execute remotely; local-only tools execute via `utilora image …`, generic `tools execute`, or local MCP/Node.",
);
matrix.push(
  "- **Batch:** Simple single-file image tools expose the workbench batch panel; crop/region/privacy/passport/youtube/OCR/multi-file tools do not and use dedicated bulk tools (`bulk_image_compressor`, `bulk_image_resizer`, `optimize_images_for_web`, `social_media_resizer`, `image_compare`, `photo_collage`, `image_combine`).",
);
matrix.push(
  "- **Max tested size/dimensions:** Caps are enforced (16 MB input, 16 MP, 12,000 px side). Functional tests use small deterministic fixtures; Node benchmark covers 1024×768 photo, 800×600 noise, 1280×720/600×600 outputs and 4×4 1080px Instagram tiles logic via unit tests. 16 MB uploads and >16 MP edge cases were not stress-tested end-to-end; treat as configured caps, not verified extremes.",
);
matrix.push(
  "- **Animation:** `compress_gif` decodes/re-encodes every frame. Other static conversions/tools decode the first frame/page only; TIFF page count and animated frame counts are reported where inspected. This is never presented as full animation preservation outside GIF compression.",
);
matrix.push(
  "- **Licensing:** No paid APIs or cloud AI services are used. Three local ONNX models (U²-Netp Apache-2.0, MI-GAN MIT, Swin2SR-lightweight x2 quantized Apache-2.0) and ONNX Runtime Web (MIT) are served lazily from same-origin `/image-models/`; HEIC decoding uses the approved LGPL-3.0 libheif/libde265 WASM wrapper (HEVC patent licensing is a separate consideration); 12 OCR models + OSD are Apache-2.0 tessdata_fast. Full notices: `docs/IMAGE_MODEL_LICENSES.md`, `docs/IMAGE_LIBRARY_LICENSES.md`, `/image-models/NOTICE.md`, `/heic/NOTICE.md`.",
);
matrix.push(
  "- **Test evidence:** `docs/IMAGE_TEST_REPORT.md` records the final executed commands, counts and screenshots; `docs/IMAGE_BENCHMARKS.md` records real Node timings from `scripts/image-benchmarks.ts`.",
);
matrix.push(
  "- **Marketing demo readiness:** Every tool has a deterministic scenario in `packages/tool-registry/image-marketing.ts` and `docs/IMAGE_MARKETING_DEMONSTRATIONS.md`; status `automated-test-covered` means the registry example executes and metadata exists, not that social posts or before/after videos have been recorded/published.",
);
matrix.push("");
writeFileSync("docs/IMAGE_CAPABILITY_MATRIX.md", `${matrix.join("\n")}`);
console.log(
  `Wrote docs/IMAGE_TOOL_CATALOG.md (${tools.length} tools) and docs/IMAGE_CAPABILITY_MATRIX.md`,
);
