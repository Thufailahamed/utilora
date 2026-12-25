export type ImageWorkflowField = {
  key: string;
  label: string;
  kind: "number" | "select" | "text" | "textarea";
  options?: { value: string; label: string }[];
  min?: number;
  max?: number;
  step?: number;
  hint?: string;
};

export type ImageWorkflowUi = {
  title: string;
  description: string;
  fileMode: "single" | "multi";
  fileLabel: string;
  fileHint: string;
  outputHint: string;
  autoFill?: "dimensions-crop" | "center-region";
  fields: ImageWorkflowField[];
};

export const IMAGE_WORKFLOW_UI: Record<string, ImageWorkflowUi> = {
  "image-website-optimization": {
    title: "Website image optimization",
    description:
      "Resize your image to web dimensions, convert it to WebP/AVIF/JPEG, compress it and strip metadata — all locally in this browser.",
    fileMode: "single",
    fileLabel: "Website image",
    fileHint:
      "PNG, JPEG, WebP, GIF, BMP, TIFF, AVIF, ICO or sanitized SVG up to 16 MB.",
    outputHint:
      "Optimized web-ready image (metadata stripped) with a download link.",
    fields: [
      {
        key: "maxWidth",
        label: "Maximum width (px)",
        kind: "number",
        min: 16,
        max: 12000,
        step: 1,
        hint: "Images narrower than this stay at their current size; larger images are resized proportionally.",
      },
      {
        key: "format",
        label: "Output format",
        kind: "select",
        options: [
          { value: "webp", label: "WebP (recommended)" },
          { value: "avif", label: "AVIF" },
          { value: "jpeg", label: "JPEG" },
        ],
        hint: "WebP and AVIF are encoded locally (AVIF lazily loads its WASM encoder).",
      },
      {
        key: "quality",
        label: "Quality (1–100)",
        kind: "number",
        min: 1,
        max: 100,
        step: 1,
        hint: "Balance visual quality and file size; 70–85 works well for most photos.",
      },
    ],
  },
  "image-ecommerce-product": {
    title: "E-commerce product images",
    description:
      "Remove the background, replace it with a clean solid color, resize to a catalog dimension and compress the product image locally.",
    fileMode: "single",
    fileLabel: "Product photo",
    fileHint:
      "A product image up to 16 MB. Neural background removal works best on clearly separated products.",
    outputHint:
      "Catalog-ready compressed product image on your chosen background.",
    fields: [
      {
        key: "backgroundColor",
        label: "New background color",
        kind: "text",
        hint: "Hex color such as #ffffff.",
      },
      {
        key: "width",
        label: "Target width (px)",
        kind: "number",
        min: 16,
        max: 12000,
        step: 1,
        hint: "Height scales proportionally.",
      },
      {
        key: "tolerance",
        label: "Classical background tolerance (1–180)",
        kind: "number",
        min: 1,
        max: 180,
        step: 1,
        hint: "Only used by the classical color-flood fallback; the local neural model is attempted first.",
      },
    ],
  },
  "image-social-preparation": {
    title: "Social media image preparation",
    description:
      "Fit an image to a post aspect ratio, resize to the target width, add a headline and compress it for upload — locally.",
    fileMode: "single",
    fileLabel: "Source image",
    fileHint: "PNG, JPEG, WebP or another supported image up to 16 MB.",
    outputHint: "Social-ready JPEG with headline overlay.",
    fields: [
      {
        key: "ratio",
        label: "Aspect ratio",
        kind: "select",
        options: [
          { value: "1:1", label: "1:1 — square post" },
          { value: "4:5", label: "4:5 — portrait post" },
          { value: "16:9", label: "16:9 — landscape post" },
          { value: "9:16", label: "9:16 — story / reel" },
        ],
        hint: "The source is padded to the ratio using your background color (no content is cropped).",
      },
      {
        key: "background",
        label: "Padding background",
        kind: "text",
        hint: "Hex color such as #ffffff.",
      },
      {
        key: "width",
        label: "Target width (px)",
        kind: "number",
        min: 16,
        max: 12000,
        step: 1,
        hint: "Common preset widths are 1080 (post/story) or 1200–1920.",
      },
      {
        key: "headline",
        label: "Headline text",
        kind: "text",
        hint: "Rendered near the bottom with automatic contrast shadow.",
      },
      {
        key: "quality",
        label: "Final JPEG quality (1–100)",
        kind: "number",
        min: 1,
        max: 100,
        step: 1,
      },
    ],
  },
  "image-document-preparation": {
    title: "Scanned document image preparation",
    description:
      "Crop a scanned image, enhance contrast, remove metadata and convert it to an A4 PDF — locally.",
    fileMode: "single",
    fileLabel: "Scanned document image",
    fileHint:
      "PNG, JPEG, WebP or another supported image up to 16 MB. Crop width/height are prefilled from the image dimensions.",
    outputHint: "A4 PDF containing the cleaned, metadata-stripped scan.",
    autoFill: "dimensions-crop",
    fields: [
      {
        key: "x",
        label: "Crop left offset (px)",
        kind: "number",
        min: 0,
        max: 12000,
        step: 1,
      },
      {
        key: "y",
        label: "Crop top offset (px)",
        kind: "number",
        min: 0,
        max: 12000,
        step: 1,
      },
      {
        key: "width",
        label: "Crop width (px)",
        kind: "number",
        min: 1,
        max: 12000,
        step: 1,
        hint: "Automatically set to the uploaded image width; adjust to trim margins.",
      },
      {
        key: "height",
        label: "Crop height (px)",
        kind: "number",
        min: 1,
        max: 12000,
        step: 1,
        hint: "Automatically set to the uploaded image height; adjust to trim margins.",
      },
      {
        key: "contrast",
        label: "Contrast adjustment (-100 to 100)",
        kind: "number",
        min: -100,
        max: 100,
        step: 1,
        hint: "Positive values make dark text stand out from the paper background.",
      },
    ],
  },
  "image-privacy-protection": {
    title: "Privacy protection",
    description:
      "Pixelate or blur selected private regions, then strip all metadata and export a safer image for sharing — locally.",
    fileMode: "single",
    fileLabel: "Image with private regions",
    fileHint:
      "PNG, JPEG, WebP or another supported image up to 16 MB. A center region is prefilled; edit the coordinates or draw regions in the standalone tool for precise control.",
    outputHint:
      "Protected PNG with redacted regions and verified metadata removal.",
    autoFill: "center-region",
    fields: [
      {
        key: "regions",
        label: "Private regions JSON",
        kind: "textarea",
        hint: 'Array of {"x","y","width","height"} rectangles in natural pixels. A center region covering 50% of the image is filled when you choose a file; adjust or paste your own.',
      },
      {
        key: "radius",
        label: "Pixel block size / blur radius (2–60)",
        kind: "number",
        min: 2,
        max: 60,
        step: 1,
      },
      {
        key: "mode",
        label: "Redaction mode",
        kind: "select",
        options: [
          { value: "pixelate", label: "Pixelate (recommended)" },
          { value: "blur", label: "Blur" },
        ],
      },
    ],
  },
  "image-bulk-web-conversion": {
    title: "Bulk image conversion for the web",
    description:
      "Resize, convert to WebP/JPEG/AVIF, compress and strip metadata from up to 20 images, then download one ZIP archive — locally.",
    fileMode: "multi",
    fileLabel: "Images to optimize",
    fileHint:
      "Add 1–20 images (PNG, JPEG, WebP, GIF, BMP, TIFF, AVIF, ICO or sanitized SVG), up to 16 MB each.",
    outputHint: "ZIP archive containing web-optimized images and a report.",
    fields: [
      {
        key: "maxWidth",
        label: "Maximum width (px)",
        kind: "number",
        min: 16,
        max: 12000,
        step: 1,
      },
      {
        key: "maxHeight",
        label: "Maximum height (px)",
        kind: "number",
        min: 16,
        max: 12000,
        step: 1,
      },
      {
        key: "quality",
        label: "Quality (1–100)",
        kind: "number",
        min: 1,
        max: 100,
        step: 1,
      },
      {
        key: "format",
        label: "Output format",
        kind: "select",
        options: [
          { value: "webp", label: "WebP (recommended)" },
          { value: "jpeg", label: "JPEG" },
          { value: "avif", label: "AVIF" },
        ],
      },
    ],
  },
};
