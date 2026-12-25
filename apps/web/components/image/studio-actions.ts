/** Edits the studio on /image runs in place. Each one is a published registry
    tool; the values below are only its starting settings. */

export type Control =
  | {
      kind: "range";
      key: string;
      label: string;
      min: number;
      max: number;
      step?: number;
      unit?: string;
      value: number;
    }
  | {
      kind: "choice";
      key: string;
      label: string;
      options: [value: string | number, label: string][];
      value: string | number;
    }
  | { kind: "color"; key: string; label: string; value: string };

export type Params = Record<string, string | number>;

export type StudioAction = {
  id: string;
  label: string;
  hint: string;
  verb: string;
  /** Added to the original file name when the result is downloaded. */
  suffix: string;
  controls: (image: { width: number; height: number }) => Control[];
  /** Settings that are sent along but not shown. */
  fixed?: Params;
  /** CSS stand-in shown while a slider moves, before the real run. */
  preview?: (params: Params) => string;
  /** Input formats, when the tool does not take every image. */
  formats?: string[];
};

const none = () => [];
const strength =
  (key: string, label: string, value: number) => (): Control[] => [
    { kind: "range", key, label, min: 0, max: 100, unit: "%", value },
  ];
const signed = (key: string, label: string, value: number) => (): Control[] => [
  { kind: "range", key, label, min: -100, max: 100, value },
];
const at = (params: Params, key: string) => Number(params[key]);

export const STUDIO_ACTIONS: StudioAction[] = [
  {
    id: "image_compressor",
    label: "Compress",
    hint: "Smaller file, same picture",
    verb: "Compress",
    suffix: "small",
    controls: () => [
      {
        kind: "choice",
        key: "format",
        label: "Save as",
        options: [
          ["auto", "Same type"],
          ["jpeg", "JPG"],
          ["webp", "WebP"],
          ["avif", "AVIF"],
        ],
        value: "auto",
      },
      {
        kind: "range",
        key: "quality",
        label: "Quality",
        min: 10,
        max: 100,
        value: 75,
      },
    ],
  },
  {
    id: "image_compress_to_size",
    label: "Compress to a size",
    hint: "Aim for 50 KB, 100 KB, 1 MB",
    verb: "Compress",
    suffix: "small",
    controls: () => [
      {
        kind: "choice",
        key: "targetSize",
        label: "Target",
        options: [
          [20, "20 KB"],
          [50, "50 KB"],
          [100, "100 KB"],
          [200, "200 KB"],
          [500, "500 KB"],
          [1024, "1 MB"],
        ],
        value: 100,
      },
    ],
  },
  {
    id: "image_converter",
    label: "Convert",
    hint: "JPG, PNG, WebP, AVIF, GIF, BMP",
    verb: "Convert",
    suffix: "converted",
    controls: () => [
      {
        kind: "choice",
        key: "format",
        label: "Convert to",
        options: [
          ["jpeg", "JPG"],
          ["png", "PNG"],
          ["webp", "WebP"],
          ["avif", "AVIF"],
          ["gif", "GIF"],
          ["bmp", "BMP"],
        ],
        value: "jpeg",
      },
      {
        kind: "range",
        key: "quality",
        label: "Quality",
        min: 10,
        max: 100,
        value: 88,
      },
    ],
  },
  {
    id: "image_resizer",
    label: "Resize",
    hint: "Set a new width",
    verb: "Resize",
    suffix: "resized",
    fixed: { height: 0 },
    controls: ({ width }) => [
      {
        kind: "range",
        key: "width",
        label: "Width",
        min: Math.min(16, width),
        max: width,
        unit: " px",
        value: Math.max(1, Math.round(width / 2)),
      },
    ],
  },
  {
    id: "image_aspect_ratio",
    label: "Crop to a shape",
    hint: "Square, 4:5, 16:9, 9:16",
    verb: "Crop",
    suffix: "cropped",
    controls: () => [
      {
        kind: "choice",
        key: "ratio",
        label: "Shape",
        options: ["1:1", "4:5", "3:2", "4:3", "16:9", "9:16"].map(
          (ratio): [string, string] => [ratio, ratio],
        ),
        value: "16:9",
      },
      {
        kind: "choice",
        key: "mode",
        label: "Fit",
        options: [
          ["crop", "Trim the edges"],
          ["pad", "Add margins"],
        ],
        value: "crop",
      },
    ],
  },
  {
    id: "image_remove_background",
    label: "Remove background",
    hint: "Keep the subject, drop the rest",
    verb: "Remove background",
    suffix: "cutout",
    controls: none,
  },
  {
    id: "image_change_background",
    label: "Change background",
    hint: "Put the subject on a color",
    verb: "Change background",
    suffix: "background",
    controls: () => [
      {
        kind: "color",
        key: "backgroundColor",
        label: "Background",
        value: "#d3fa72",
      },
    ],
  },
  {
    id: "image_upscale",
    label: "Upscale",
    hint: "2, 3 or 4 times larger",
    verb: "Upscale",
    suffix: "large",
    controls: () => [
      {
        kind: "choice",
        key: "scale",
        label: "Size",
        options: [
          ["2", "2×"],
          ["3", "3×"],
          ["4", "4×"],
        ],
        value: "2",
      },
    ],
  },
  {
    id: "image_auto_enhance",
    label: "Auto enhance",
    hint: "Balance light and color",
    verb: "Enhance",
    suffix: "enhanced",
    controls: strength("strength", "Strength", 65),
    preview: (p) =>
      `contrast(${1 + at(p, "strength") * 0.0016}) saturate(${1 + at(p, "strength") * 0.0022})`,
  },
  {
    id: "image_brightness",
    label: "Brightness",
    hint: "Lighter or darker",
    verb: "Apply brightness",
    suffix: "bright",
    controls: signed("brightness", "Brightness", 25),
    preview: (p) => `brightness(${1 + at(p, "brightness") / 100})`,
  },
  {
    id: "image_contrast",
    label: "Contrast",
    hint: "Punchier or flatter",
    verb: "Apply contrast",
    suffix: "contrast",
    controls: signed("contrast", "Contrast", 20),
    preview: (p) => `contrast(${1 + at(p, "contrast") / 100})`,
  },
  {
    id: "image_saturation",
    label: "Saturation",
    hint: "Quiet or vivid color",
    verb: "Apply saturation",
    suffix: "color",
    controls: signed("saturation", "Saturation", 30),
    preview: (p) => `saturate(${1 + at(p, "saturation") / 100})`,
  },
  {
    id: "image_temperature",
    label: "Temperature",
    hint: "Cooler or warmer",
    verb: "Apply temperature",
    suffix: "toned",
    controls: signed("temperature", "Temperature", 25),
  },
  {
    id: "image_sharpen",
    label: "Sharpen",
    hint: "Crisper edges",
    verb: "Sharpen",
    suffix: "sharp",
    controls: () => [
      {
        kind: "range",
        key: "amount",
        label: "Amount",
        min: 0,
        max: 300,
        value: 120,
      },
    ],
  },
  {
    id: "image_blur",
    label: "Blur",
    hint: "Soften the whole picture",
    verb: "Blur",
    suffix: "blurred",
    controls: () => [
      {
        kind: "range",
        key: "radius",
        label: "Radius",
        min: 1,
        max: 80,
        unit: " px",
        value: 8,
      },
    ],
  },
  {
    id: "image_grayscale",
    label: "Black and white",
    hint: "Take the color out",
    verb: "Make black and white",
    suffix: "bw",
    controls: strength("intensity", "Intensity", 100),
    preview: (p) => `grayscale(${at(p, "intensity")}%)`,
  },
  {
    id: "image_sepia",
    label: "Sepia",
    hint: "A warm, faded tone",
    verb: "Apply sepia",
    suffix: "sepia",
    controls: strength("intensity", "Intensity", 100),
    preview: (p) => `sepia(${at(p, "intensity")}%)`,
  },
  {
    id: "image_invert",
    label: "Invert",
    hint: "Photo negative",
    verb: "Invert",
    suffix: "inverted",
    controls: none,
  },
  {
    id: "image_rotate",
    label: "Rotate",
    hint: "Quarter and half turns",
    verb: "Rotate",
    suffix: "rotated",
    controls: () => [
      {
        kind: "choice",
        key: "degrees",
        label: "Turn",
        options: [
          ["90", "90° right"],
          ["180", "180°"],
          ["270", "90° left"],
        ],
        value: "90",
      },
    ],
  },
  {
    id: "image_flip",
    label: "Flip",
    hint: "Mirror it",
    verb: "Flip",
    suffix: "flipped",
    controls: () => [
      {
        kind: "choice",
        key: "direction",
        label: "Direction",
        options: [
          ["horizontal", "Left to right"],
          ["vertical", "Top to bottom"],
        ],
        value: "horizontal",
      },
    ],
  },
  {
    id: "circle_crop",
    label: "Circle crop",
    hint: "Round, with clear corners",
    verb: "Crop to a circle",
    suffix: "circle",
    controls: none,
  },
  {
    id: "image_rounded_corners",
    label: "Round corners",
    hint: "Soft, transparent corners",
    verb: "Round corners",
    suffix: "rounded",
    controls: ({ width, height }) => {
      const max = Math.min(2000, Math.ceil(Math.min(width, height) / 2));
      return [
        {
          kind: "range",
          key: "radiusPx",
          label: "Radius",
          min: 0,
          max,
          unit: " px",
          value: Math.round(max / 5),
        },
      ];
    },
  },
  {
    id: "image_add_border",
    label: "Border",
    hint: "Frame it in a color",
    verb: "Add border",
    suffix: "border",
    fixed: { style: "outside" },
    controls: ({ width, height }) => {
      const max = Math.min(
        500,
        Math.max(2, Math.round(Math.min(width, height) / 5)),
      );
      return [
        {
          kind: "range",
          key: "borderWidth",
          label: "Thickness",
          min: 1,
          max,
          unit: " px",
          value: Math.max(1, Math.round(max / 4)),
        },
        { kind: "color", key: "color", label: "Color", value: "#ffffff" },
      ];
    },
  },
  {
    id: "image_remove_metadata",
    label: "Remove metadata",
    hint: "Strip location and camera data",
    verb: "Remove metadata",
    suffix: "clean",
    controls: none,
    formats: ["jpeg", "png", "webp", "avif", "gif"],
  },
];

export const studioAction = (id: string) =>
  STUDIO_ACTIONS.find((action) => action.id === id);

/** Shorter names, inside the studio, for tools that open on their own page. */
export const OPEN_LABELS: Record<string, string> = {
  image_cropper: "Crop by hand",
  image_ocr: "Read the text",
  image_add_text: "Add text",
  image_watermark: "Watermark",
  image_blur_face: "Blur faces",
  image_pixelate: "Pixelate an area",
  image_remove_object: "Remove an object",
  image_make_transparent: "Make a color transparent",
  image_split_grid: "Split into a grid",
  image_palette: "Get the colors",
  image_inspector: "See the metadata",
  image_exposure: "Exposure",
  image_noise_reduction: "Reduce noise",
  image_dpi: "Change DPI",
  image_physical_size: "Size for print",
  image_resize_percentage: "Resize by percent",
  add_padding: "Add padding",
  extend_image_canvas: "Extend the canvas",
  passport_photo: "Passport photo",
  profile_picture: "Profile picture",
  youtube_thumbnail: "YouTube thumbnail",
  instagram_grid: "Instagram grid",
  favicon_generator: "Favicon set",
  meme_generator: "Meme",
};

/** Tools tied to one input type stay hidden for every other image. */
export const ONLY_FOR: Record<string, string[]> = {
  compress_jpg: ["jpeg"],
  progressive_jpeg: ["jpeg"],
  compress_png: ["png"],
  compress_webp: ["webp"],
  compress_avif: ["avif"],
  compress_gif: ["gif"],
  image_dpi: ["jpeg", "png"],
};

export const POPULAR = [
  "image_compressor",
  "image_converter",
  "image_resizer",
  "image_remove_background",
  "image_aspect_ratio",
  "image_upscale",
  "image_auto_enhance",
  "image_cropper",
  "passport_photo",
  "image_remove_metadata",
];

export type StudioSample = {
  src: string;
  name: string;
  /** Runs straight away with its starting settings. */
  action?: string;
};

export const SAMPLE_EVENT = "utilora:image-sample";

export function openSample(sample: StudioSample) {
  window.dispatchEvent(new CustomEvent(SAMPLE_EVENT, { detail: sample }));
}
