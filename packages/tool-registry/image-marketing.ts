import { getTool } from "./index.ts";
import { IMAGE_TOOL_IDS } from "./image-tools/index.ts";

/**
 * Content metadata for the "One Tool a Day" series and future Utilora
 * Content Studio. Every scenario uses a deterministic generated fixture — never
 * a private user upload. Screenshots are recorded separately by Playwright so
 * no fabricated before/after assets are stored here.
 */
export type ImageDemoScenario = {
  toolId: string;
  canonicalUrl: string;
  tutorialTitle: string;
  contentCategory: string;
  shortDescription: string;
  problem: string;
  useCase: string;
  fixtureId: string;
  settings: Record<string, unknown>;
  expectedResult: string;
  beforeAfterPreview: boolean;
  visualPreview: "image-workspace" | "report" | "palette" | "compare";
  demonstrationStatus:
    "ready-for-automated-recording" | "automated-test-covered";
  recordingHint: string;
  priority: number;
};

export const IMAGE_CONTENT_SERIES = {
  name: "One Tool a Day",
  status: "prepared-not-published",
  note: "Content metadata and deterministic fixtures are ready for automated recording. No social posts are scheduled or published by this repository.",
} as const;

export const IMAGE_DEMO_FIXTURES = [
  {
    id: "example-png",
    file: "example.png",
    origin:
      "Generated 2×2 PNG fixture in packages/tool-registry/fixtures.ts (engine-created, no private data).",
  },
  {
    id: "example-jpeg",
    file: "example.jpg",
    origin: "Generated 2×2 JPEG fixture in packages/tool-registry/fixtures.ts.",
  },
  {
    id: "example-exif-jpeg",
    file: "camera-sample.jpg",
    origin:
      "Generated JPEG with synthetic EXIF camera fields and GPS 51.5,-0.125 for metadata demos.",
  },
  {
    id: "example-webp",
    file: "example.webp",
    origin: "Generated 4×4 WebP fixture.",
  },
  {
    id: "example-avif",
    file: "example.avif",
    origin: "Generated 2×2 AVIF fixture encoded by the image engine.",
  },
  {
    id: "example-gif",
    file: "animated.gif",
    origin: "Generated 16×16 two-frame animated GIF fixture.",
  },
  {
    id: "example-tiff",
    file: "example.tiff",
    origin: "Generated 4×4 TIFF fixture.",
  },
  {
    id: "example-svg",
    file: "badge.svg",
    origin: "Original sanitized 64×64 Utilora badge SVG fixture.",
  },
  {
    id: "example-bmp",
    file: "example.bmp",
    origin: "Generated 2×2 BMP fixture.",
  },
  {
    id: "example-heic",
    file: "example.heic",
    origin:
      "Generated synthetic 64×48 8-bit HEIC test fixture sourced from the MIT-licensed Heic.NET corpus.",
  },
  {
    id: "example-ocr-png",
    file: "ocr-sample.png",
    origin:
      "Generated 520×160 PNG containing the text “UTILORA OCR 2026” rendered locally.",
  },
] as const;

const groupDefinitions: {
  ids: string[];
  category: string;
  fixtureId?: string;
  preview?: ImageDemoScenario["visualPreview"];
}[] = [
  {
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
    category: "Convert Images",
    preview: "image-workspace",
  },
  {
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
    category: "Compress Images",
    preview: "image-workspace",
  },
  {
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
    category: "Resize and Crop",
    preview: "image-workspace",
  },
  {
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
    category: "Edit and Enhance",
    preview: "image-workspace",
  },
  {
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
    category: "Background and Local Intelligent Tools",
    preview: "image-workspace",
  },
  {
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
    category: "Creative Tools",
    preview: "image-workspace",
  },
  {
    ids: [
      "passport_photo",
      "social_media_resizer",
      "youtube_thumbnail",
      "instagram_grid",
      "profile_picture",
      "favicon_generator",
    ],
    category: "Social Media and Practical Tools",
    preview: "image-workspace",
  },
  {
    ids: [
      "image_inspector",
      "image_remove_metadata",
      "image_palette",
      "image_compare",
    ],
    category: "Image Inspection and Privacy",
    preview: "image-workspace",
  },
];

const TOOL_OVERRIDES: Partial<
  Record<
    string,
    { fixtureId: string; preview: ImageDemoScenario["visualPreview"] }
  >
> = {
  jpg_to_png: { fixtureId: "example-jpeg", preview: "image-workspace" },
  jpg_to_webp: { fixtureId: "example-jpeg", preview: "image-workspace" },
  jpg_to_avif: { fixtureId: "example-jpeg", preview: "image-workspace" },
  svg_to_png: { fixtureId: "example-svg", preview: "image-workspace" },
  svg_to_jpg: { fixtureId: "example-svg", preview: "image-workspace" },
  tiff_to_jpg: { fixtureId: "example-tiff", preview: "image-workspace" },
  tiff_to_png: { fixtureId: "example-tiff", preview: "image-workspace" },
  webp_to_jpg: { fixtureId: "example-webp", preview: "image-workspace" },
  webp_to_png: { fixtureId: "example-webp", preview: "image-workspace" },
  avif_to_jpg: { fixtureId: "example-avif", preview: "image-workspace" },
  avif_to_png: { fixtureId: "example-avif", preview: "image-workspace" },
  bmp_to_png: { fixtureId: "example-bmp", preview: "image-workspace" },
  heic_to_jpg: { fixtureId: "example-heic", preview: "image-workspace" },
  heic_to_png: { fixtureId: "example-heic", preview: "image-workspace" },
  compress_jpg: { fixtureId: "example-exif-jpeg", preview: "image-workspace" },
  compress_webp: { fixtureId: "example-webp", preview: "image-workspace" },
  compress_avif: { fixtureId: "example-avif", preview: "image-workspace" },
  compress_gif: { fixtureId: "example-gif", preview: "image-workspace" },
  image_compress_to_size: {
    fixtureId: "example-exif-jpeg",
    preview: "image-workspace",
  },
  progressive_jpeg: { fixtureId: "example-jpeg", preview: "image-workspace" },
  image_ocr: { fixtureId: "example-ocr-png", preview: "report" },
  image_inspector: { fixtureId: "example-exif-jpeg", preview: "report" },
  image_remove_metadata: {
    fixtureId: "example-exif-jpeg",
    preview: "image-workspace",
  },
  image_palette: { fixtureId: "example-png", preview: "palette" },
  image_compare: { fixtureId: "example-png", preview: "compare" },
};

const PRIORITY: Record<string, number> = {
  image_remove_background: 5,
  image_compressor: 5,
  image_compress_to_size: 5,
  image_resizer: 5,
  image_converter: 5,
  image_auto_enhance: 4,
  image_palette: 4,
  passport_photo: 4,
  photo_collage: 4,
  image_remove_metadata: 4,
  youtube_thumbnail: 4,
  image_upscale: 3,
  image_cropper: 3,
  image_ocr: 3,
  image_compare: 3,
  favicon_generator: 2,
  social_media_resizer: 2,
  image_blur_face: 3,
  image_watermark: 2,
};

const PRIORITY_DETAILS: Record<
  string,
  {
    tutorialTitle: string;
    problem: string;
    useCase: string;
    expectedResult: string;
  }
> = {
  image_remove_background: {
    tutorialTitle:
      "Remove an image background locally with the U²-Netp neural model (or classical fallback)",
    problem:
      "Product and profile photos need transparent backgrounds without uploading to an external AI service.",
    useCase:
      "Keep Auto mode to run the local U²-Netp salient-object segmentation model (~4.6 MB, Apache-2.0); switch to Classical for solid-color studio backgrounds and review edges.",
    expectedResult:
      "A transparent PNG with the model's neural alpha matte (method neural-u2netp, AI used) or an explicitly labelled classical color-flood result with fallback warning when the neural model is unavailable.",
  },
  image_upscale: {
    tutorialTitle:
      "Upscale 2× with a local Swin2SR neural model (or classical Lanczos3)",
    problem:
      "Small images need 2×–4× enlargement without relying on a cloud super-resolution API.",
    useCase:
      "Keep Auto/AI mode for the local tiled Swin2SR 2× model (≤100 tiles), choose Classical for Lanczos3, and review the image-specific warnings for 3×/4× two-stage upscaling.",
    expectedResult:
      "Output at the exact 2×/3×/4× dimensions with method/model/aiUsed reported; neural runs on overlapping 64×64 tiles and falls back with an explicit warning in Auto mode if assets cannot load.",
  },
  image_remove_object: {
    tutorialTitle:
      "Remove selected objects locally with MI-GAN neural inpainting or classical diffusion",
    problem:
      "Small unwanted objects or blemishes need local removal without sending photos to a generative service.",
    useCase:
      "Draw rectangles over the object, keep Auto to run the local MI-GAN model (28 MB, MIT), or choose Classical for TypeScript diffusion/Laplace inpainting.",
    expectedResult:
      "A real PNG/JPG/WebP output with pixels outside the regions unchanged; method/model/fallback and limitations are reported explicitly.",
  },
  image_ocr: {
    tutorialTitle:
      "Extract text in 12 languages locally with Tesseract OCR and OSD",
    problem:
      "Screenshots, scans and photos need editable text without uploading them to an OCR API.",
    useCase:
      "Pick one of 12 installed tessdata_fast languages, optionally keep OSD enabled to rotate sideways images upright, preprocess for scans and download TXT.",
    expectedResult:
      "Editable text with confidence, actual language name and OSD orientation/script notes; sparse images continue with a warning if OSD cannot determine orientation.",
  },
  heic_to_jpg: {
    tutorialTitle: "Convert iPhone HEIC photos to JPG locally with libheif",
    problem:
      "HEIC photos from iPhones often fail to open in upload forms and older apps.",
    useCase:
      "Load a real HEIC file and convert it to JPG locally with adjustable quality/background using the lazy libheif WASM decoder (8/10-bit stills).",
    expectedResult:
      "A real JPEG with visible pixels, dimensions, decoder/method info and SDR gain-map caveats; no upload occurs.",
  },
  heic_to_png: {
    tutorialTitle: "Convert HEIC photos to lossless PNG locally",
    problem:
      "HEIC images need a lossless, broadly compatible format without cloud conversion.",
    useCase:
      "Load a HEIC file and export PNG locally through the approved libheif/libde265 WASM decoder; primary still is decoded and oriented.",
    expectedResult:
      "A real lossless PNG with dimensions, decoder/method info and honest HDR/primary-image caveats.",
  },
  image_compressor: {
    tutorialTitle:
      "Compress JPEG, PNG, WebP and AVIF images locally with an honest size report",
    problem: "Oversized photos slow down websites and hit upload limits.",
    useCase:
      "Lower quality or cap dimensions, then compare the measured original vs result size; keep the original automatically if re-encoding is larger.",
    expectedResult:
      "A smaller encoded image (or the original with keptOriginal=true) with actual bytes, dimensions and reduction shown.",
  },
  image_compress_to_size: {
    tutorialTitle:
      "Compress an image toward 50 KB / 100 KB with a bounded target-size search",
    problem:
      "Forms and portals impose exact maximum file sizes such as 50 KB or 100 KB.",
    useCase:
      "Enter a target and minimum quality; allow dimension reduction if needed. Review every attempt and whether targetMet is true.",
    expectedResult:
      "Output at or below the target when achievable, otherwise the closest result with targetMet=false and an explanation.",
  },
  image_resizer: {
    tutorialTitle:
      "Resize images with Lanczos3, contain padding and cover cropping",
    problem:
      "Images need exact pixel sizes for pages, thumbnails and print layouts without accidental distortion.",
    useCase:
      "Enter width/height or scale and choose stretch, contain or cover; use the workspace to compare before and after.",
    expectedResult:
      "Resized image at the requested dimensions with aspect ratio preserved or padded/cropped as selected.",
  },
  image_converter: {
    tutorialTitle:
      "Convert PNG, JPG, WebP, AVIF, SVG, TIFF and BMP with real encoders",
    problem:
      "Not every site or app accepts modern formats like WebP/AVIF or legacy inputs like BMP/TIFF.",
    useCase:
      "Pick an input and output format; choose a background color when flattening transparency into JPG. AVIF/MozJPEG WASM loads only when needed.",
    expectedResult:
      "A genuinely re-encoded file in the chosen format, not a renamed extension, with before/after preview.",
  },
  image_auto_enhance: {
    tutorialTitle:
      "Auto enhance photos with histogram analysis — no generative AI",
    problem: "Flat, low-contrast photos need a quick tonal and color reset.",
    useCase:
      "Use the strength slider with live preview; inspect the analysis readout of luminance percentiles and average RGB.",
    expectedResult:
      "A brighter, more balanced photo with visible analysis values; documented as deterministic histogram/color math, not AI.",
  },
  image_palette: {
    tutorialTitle:
      "Extract a color palette and copy CSS variables from any image",
    problem:
      "Designers and developers need matching colors from a screenshot, logo or photo.",
    useCase:
      "Choose 2–12 colors, ignore transparency, then copy individual HEX values or the whole CSS variables block.",
    expectedResult:
      "Dominant color clusters with HEX/RGB/HSL, coverage percentages, CSS variables and JSON export.",
  },
  passport_photo: {
    tutorialTitle:
      "Make a 2×2 in US or 35×45 mm passport photo with a printable sheet",
    problem:
      "Passport and visa photos require exact print sizes, pixel dimensions and DPI metadata.",
    useCase:
      "Pick a verified country preset (US, UK, Canada, Australia, India, Sri Lanka, UAE, Schengen), crop with zoom/offset and optionally print a 4×6 sheet.",
    expectedResult:
      "A 600×600 (US @300 DPI) or 413×531 (35×45 mm) photo with DPI metadata, source/verified dates and a printable sheet when selected — formatting assistance, not an acceptance guarantee.",
  },
  photo_collage: {
    tutorialTitle: "Build a multi-photo collage with original grid layouts",
    problem:
      "Combining several photos into one shareable image usually needs a heavy design tool.",
    useCase:
      "Add up to 9 photos, reorder, pick 2-horizontal, 3-featured, 4-grid, 6-grid or 9-grid, set gap/margins/radius and export.",
    expectedResult:
      "A composed collage matching the preview with original Utilora layouts and export-resolution rendering.",
  },
  image_remove_metadata: {
    tutorialTitle:
      "Remove EXIF, GPS and camera metadata from photos before sharing",
    problem:
      "Phone photos often reveal GPS coordinates, device model and timestamps.",
    useCase:
      "Open a camera JPEG, remove metadata; if orientation is rotated the pixels are baked upright before the tag is removed. Verify the remaining-metadata badges.",
    expectedResult:
      "A metadata-free image verified by the engine's parser; lossless container strip when orientation is 1, pixel-identical output.",
  },
  youtube_thumbnail: {
    tutorialTitle:
      "Create a 1280×720 YouTube thumbnail with readable headline text",
    problem:
      "Video creators need a consistent, high-contrast thumbnail without opening a design suite.",
    useCase:
      "Pick a background, enter a short headline, subtitle and badge; choose left, center or banner layout with a lime/yellow/red/blue/white accent.",
    expectedResult:
      "A 1280×720 JPEG/PNG thumbnail with auto-wrapped text and original Utilora layout composition.",
  },
};

export const IMAGE_MARKETING_SCENARIOS: ImageDemoScenario[] =
  IMAGE_TOOL_IDS.map((id) => {
    const tool = getTool(id);
    if (!tool)
      throw new Error(`Marketing scenario references missing tool ${id}`);
    const group = groupDefinitions.find((entry) => entry.ids.includes(id));
    if (!group)
      throw new Error(`Tool ${id} is not assigned to a marketing group`);
    const override = TOOL_OVERRIDES[id];
    const detail = PRIORITY_DETAILS[id];
    const fixtureId = override?.fixtureId ?? group.fixtureId ?? "example-png";
    const preview = override?.preview ?? group.preview ?? "image-workspace";
    const exampleSettings = Object.fromEntries(
      Object.entries(tool.example as Record<string, unknown>).filter(
        ([key, value]) =>
          !["bytes", "files"].includes(key) &&
          !(value instanceof Uint8Array) &&
          !(Array.isArray(value) && value.length > 200),
      ),
    );
    return {
      toolId: id,
      canonicalUrl: `/${tool.category}/${tool.slug}`,
      tutorialTitle:
        detail?.tutorialTitle ??
        `${tool.name}: ${tool.description.replace(/\.$/, "")}`,
      contentCategory: group.category,
      shortDescription: tool.description,
      problem:
        detail?.problem ??
        `Users need a fast, private way to ${tool.description
          .charAt(0)
          .toLowerCase()}${tool.description.slice(1).replace(/\.$/, "")}.`,
      useCase:
        detail?.useCase ??
        `Open ${tool.name}, load the deterministic ${fixtureId} fixture, adjust the highlighted settings and export through the shared image workspace.`,
      fixtureId,
      settings: exampleSettings,
      expectedResult:
        detail?.expectedResult ??
        `Tool completes locally and returns a real ${tool.category} file or report; the registry example test verifies execution and output schema.`,
      beforeAfterPreview:
        preview === "image-workspace" || preview === "compare",
      visualPreview: preview,
      demonstrationStatus: "automated-test-covered",
      recordingHint:
        "Use e2e/phase4.spec.ts and load the built-in example image in the tool workbench; screenshots are captured only from generated fixtures.",
      priority: PRIORITY[id] ?? 1,
    };
  });

export function imageMarketingScenario(toolId: string) {
  return IMAGE_MARKETING_SCENARIOS.find(
    (scenario) => scenario.toolId === toolId,
  );
}
