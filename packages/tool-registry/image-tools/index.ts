import type { ToolDefinition } from "../index.ts";
import {
  exampleAvifBytes,
  exampleBmpBytes,
  exampleExifJpegBytes,
  exampleGifBytes,
  exampleHeic10BitBytes,
  exampleHeicBytes,
  exampleJpegBytes,
  exampleOcrPngBytes,
  examplePngAltBytes,
  examplePngBytes,
  exampleProgressiveJpegBytes,
  exampleSvgBytes,
  exampleTiffBytes,
  exampleWebpBytes,
} from "../fixtures.ts";
import type { ImageToolKit } from "./helpers.ts";
import { createHelpers } from "./helpers.ts";
import { createConvertTools } from "./convert.ts";
import { createCompressTools } from "./compress.ts";
import { createTransformTools } from "./transform.ts";
import { createEditTools } from "./edit.ts";
import { createIntelligenceTools } from "./intelligence.ts";
import { createCreativeTools } from "./creative.ts";
import { createSocialTools } from "./social.ts";
import { createInspectTools } from "./inspect.ts";

export const IMAGE_TOOL_IDS = [
  // Group A — Conversion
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
  // Group B — Compression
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
  // Group C — Resize and transform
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
  // Group D — Editing and enhancement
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
  // Group E — Background and intelligent processing
  "image_remove_background",
  "image_change_background",
  "image_make_transparent",
  "image_upscale",
  "image_remove_object",
  "image_pixelate",
  "image_blur_face",
  "image_ocr",
  // Group F — Creative image utilities
  "photo_collage",
  "image_watermark",
  "image_add_text",
  "image_add_border",
  "image_rounded_corners",
  "image_combine",
  "image_split_grid",
  "meme_generator",
  // Group G — Social media and practical tools
  "passport_photo",
  "social_media_resizer",
  "youtube_thumbnail",
  "instagram_grid",
  "profile_picture",
  "favicon_generator",
  // Group H — Inspection and privacy
  "image_inspector",
  "image_remove_metadata",
  "image_palette",
  "image_compare",
] as const;

export const BLOCKED_IMAGE_TOOLS = [] as const;

export function createImageTools(kit: {
  define: ImageToolKit["define"];
  maxLocalFileBytes: number;
}): ToolDefinition[] {
  const imageKit: ImageToolKit = {
    define: kit.define,
    maxLocalFileBytes: kit.maxLocalFileBytes,
    fixtures: {
      examplePngBytes,
      exampleJpegBytes,
      exampleWebpBytes,
      exampleTiffBytes,
      exampleSvgBytes,
      exampleGifBytes,
      exampleAvifBytes,
      exampleProgressiveJpegBytes,
      exampleExifJpegBytes,
      exampleBmpBytes,
      exampleHeicBytes,
      exampleHeic10BitBytes,
      exampleOcrPngBytes,
      examplePngAltBytes,
    },
  };
  const h = createHelpers(imageKit);
  const tools: ToolDefinition[] = [
    ...createConvertTools(h),
    ...createCompressTools(h),
    ...createTransformTools(h),
    ...createEditTools(h),
    ...createIntelligenceTools(h),
    ...createCreativeTools(h),
    ...createSocialTools(h),
    ...createInspectTools(h),
  ];
  const ids = tools.map((tool) => tool.id);
  if (ids.length !== IMAGE_TOOL_IDS.length)
    throw new Error(
      `Image tool count mismatch: created ${ids.length}, expected ${IMAGE_TOOL_IDS.length}.`,
    );
  for (const id of IMAGE_TOOL_IDS)
    if (!ids.includes(id)) throw new Error(`Missing image tool ${id}.`);
  return tools;
}

export type ImageToolId = (typeof IMAGE_TOOL_IDS)[number];
