import { FILE_POLICIES, type FileValidationPolicy } from "@utilora/file-core";
import type { ProcessingHints } from "@utilora/tool-registry";

const zipOnly: FileValidationPolicy = {
  ...FILE_POLICIES.archive!,
  id: "zip",
  label: "ZIP archive",
  allowedFormats: ["zip"],
};

const textEncodingPolicy: FileValidationPolicy = {
  ...FILE_POLICIES.text!,
  id: "text-encoding",
  label: "Text file",
};

const pdfDisplayPolicy: FileValidationPolicy = {
  ...FILE_POLICIES.pdf!,
  maxBytes: 16 * 1024 * 1024,
};

// Repair and unlock must accept damaged or encrypted PDFs that the strict
// structure check would reject before the engine can inspect them.
const pdfLoosePolicy: FileValidationPolicy = {
  ...FILE_POLICIES.pdf!,
  id: "pdf-loose",
  label: "PDF document",
  maxBytes: 16 * 1024 * 1024,
  checks: {},
};

const imageDisplayPolicy: FileValidationPolicy = {
  ...FILE_POLICIES.image!,
  allowedFormats: [
    "png",
    "jpeg",
    "webp",
    "gif",
    "bmp",
    "tiff",
    "avif",
    "heic",
    "svg",
    "ico",
  ],
  allowedCategories: ["image", "text"],
  maxBytes: 16 * 1024 * 1024,
  checks: { svgSafety: true },
};

const IMAGE_MULTI_FILE_LIMITS: Record<string, number> = {
  bulk_image_compressor: 20,
  optimize_images_for_web: 20,
  bulk_image_resizer: 20,
  social_media_resizer: 20,
  photo_collage: 9,
  image_combine: 9,
  image_compare: 2,
};

function imageOnlyPolicy(
  id: string,
  label: string,
  formats: string[],
  maxFiles = 1,
): FileValidationPolicy {
  return {
    id,
    label,
    allowedFormats: formats,
    allowedCategories: ["image"],
    maxBytes: 16 * 1024 * 1024,
    maxFiles,
    rejectMismatch: true,
    checks: {},
  };
}

const PDF_IMAGE_POLICIES: Record<string, FileValidationPolicy> = {
  pdf_jpg_to_pdf: imageOnlyPolicy("pdf-jpeg", "JPG image", ["jpeg"]),
  pdf_png_to_pdf: imageOnlyPolicy("pdf-png", "PNG image", ["png"]),
  pdf_webp_to_pdf: imageOnlyPolicy("pdf-webp", "WebP image", ["webp"]),
  pdf_tiff_to_pdf: imageOnlyPolicy("pdf-tiff", "TIFF image", ["tiff"]),
  pdf_svg_to_pdf: imageOnlyPolicy("pdf-svg", "SVG image", ["svg"]),
  pdf_images_to_pdf: imageOnlyPolicy(
    "pdf-images",
    "Images",
    ["png", "jpeg", "webp", "tiff", "svg", "gif", "bmp"],
    100,
  ),
};

export function getToolFilePolicy(toolId: string): FileValidationPolicy {
  if (PDF_IMAGE_POLICIES[toolId]) return PDF_IMAGE_POLICIES[toolId]!;
  if (toolId === "pdf_repair" || toolId === "pdf_unlock") return pdfLoosePolicy;
  if (toolId === "pdf_compare") return { ...pdfDisplayPolicy, maxFiles: 2 };
  if (toolId === "pdf_merge") return { ...pdfDisplayPolicy, maxFiles: 30 };
  if (toolId === "pdf_insert_pages")
    return { ...pdfDisplayPolicy, maxFiles: 2 };
  if (toolId.startsWith("pdf_")) return pdfDisplayPolicy;
  if (
    toolId.startsWith("image_") ||
    IMAGE_MULTI_FILE_LIMITS[toolId] ||
    [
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
      "compress_jpg",
      "compress_png",
      "compress_webp",
      "compress_avif",
      "compress_gif",
      "progressive_jpeg",
      "bulk_image_compressor",
      "optimize_images_for_web",
      "bulk_image_resizer",
      "circle_crop",
      "image_rotate",
      "image_flip",
      "image_aspect_ratio",
      "image_resize_percentage",
      "image_physical_size",
      "add_padding",
      "extend_image_canvas",
      "image_dpi",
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
      "image_remove_background",
      "image_change_background",
      "image_make_transparent",
      "image_upscale",
      "image_remove_object",
      "image_pixelate",
      "image_blur_face",
      "image_ocr",
      "photo_collage",
      "image_watermark",
      "image_add_text",
      "image_add_border",
      "image_rounded_corners",
      "image_combine",
      "image_split_grid",
      "meme_generator",
      "passport_photo",
      "social_media_resizer",
      "youtube_thumbnail",
      "instagram_grid",
      "profile_picture",
      "favicon_generator",
      "image_compare",
    ].includes(toolId)
  )
    return {
      ...imageDisplayPolicy,
      maxFiles: IMAGE_MULTI_FILE_LIMITS[toolId] ?? 1,
    };
  if (toolId === "archive_zip_creator")
    return { ...FILE_POLICIES.any!, maxBytes: 16 * 1024 * 1024, maxFiles: 20 };
  if (toolId === "archive_zip_inspector") return zipOnly;
  if (toolId === "media_metadata_inspector") return FILE_POLICIES.media!;
  if (toolId === "text_encoding_converter") return textEncodingPolicy;
  if (toolId === "sha256_checksum" || toolId === "image_inspector")
    return { ...FILE_POLICIES.any!, maxBytes: 1_000_000 };
  return FILE_POLICIES.any!;
}

export function acceptForPolicy(policy: FileValidationPolicy) {
  const formats = policy.allowedFormats;
  if (!formats?.length) return undefined;
  return formats
    .map((format) => {
      if (format === "jpeg") return ".jpg,.jpeg";
      if (format === "gzip") return ".gz";
      return `.${format}`;
    })
    .join(",");
}

export function maxFileBytesForTool(
  toolId: string,
  processing?: ProcessingHints,
) {
  return processing?.maxFileBytes ?? getToolFilePolicy(toolId).maxBytes;
}

export function filePolicyForProcessing(
  processing?: ProcessingHints,
): string | undefined {
  if (!processing?.engine) return undefined;
  return processing.engine;
}
