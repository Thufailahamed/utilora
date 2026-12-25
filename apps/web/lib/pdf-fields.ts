import { PDF_FONTS } from "./pdf-type";

/** How each PDF tool shows its document and arranges its options. */
export type Values = Record<string, unknown>;

export type Option = [value: string, label: string, note?: string];

export type Control =
  | { type: "segments" | "cards" | "select"; options: Option[] }
  | { type: "switch" | "color" | "password" | "date" | "image" | "pages" }
  | {
      type: "range" | "number";
      min: number;
      max: number;
      step?: number;
      unit?: string;
      /** Stored value × scale = shown value, for example 0.2 shown as 20%. */
      scale?: number;
    }
  | { type: "text"; placeholder?: string; rows?: number; max?: number }
  | { type: "position"; grid: string[]; tile?: string };

export type FieldSpec = {
  key: string;
  label: string;
  hint?: string;
  control: Control;
  show?: (values: Values) => boolean;
};

export type FieldGroup = {
  title?: string;
  /** Folded away until opened. */
  more?: boolean;
  fields: FieldSpec[];
};

export type CanvasKind =
  | "arrange"
  | "turn"
  | "pick"
  | "split"
  | "insert"
  | "reverse"
  | "view"
  | "markup"
  | "live"
  | "images"
  | "write"
  | "form"
  | "compare";

export type PdfToolSpec = {
  canvas: CanvasKind;
  /** One line telling what to do on the canvas. */
  tip: string;
  /** Starting values. Nothing here belongs to one particular document. */
  start: Values;
  groups: FieldGroup[];
};

/* ---------- Shared fields ---------- */
const is =
  (key: string, ...wanted: string[]) =>
  (values: Values) =>
    wanted.includes(String(values[key]));

const pages: FieldSpec = {
  key: "pages",
  label: "Pages",
  hint: "Click pages, or type them: 1-3, 5, last",
  control: { type: "pages" },
};

const yes = (key: string, label: string, hint?: string): FieldSpec => ({
  key,
  label,
  hint,
  control: { type: "switch" },
});

const font: FieldSpec = {
  key: "font",
  label: "Font",
  control: {
    type: "select",
    options: Object.entries(PDF_FONTS).map(([id, item]) => [id, item.label]),
  },
};

const color: FieldSpec = {
  key: "color",
  label: "Colour",
  control: { type: "color" },
};

const points = (
  key: string,
  label: string,
  min: number,
  max: number,
): FieldSpec => ({
  key,
  label,
  control: { type: "number", min, max, unit: "pt" },
});

const SIZES: Option[] = [
  ["a4", "A4"],
  ["letter", "US Letter"],
  ["legal", "US Legal"],
  ["a3", "A3"],
  ["a5", "A5"],
  ["a6", "A6"],
  ["tabloid", "Tabloid"],
  ["custom", "Custom size"],
];

const paper = (key: string): FieldSpec[] => [
  {
    key,
    label: "Paper",
    control: { type: "select", options: SIZES },
  },
  { ...points("width", "Width", 37, 14400), show: is(key, "custom") },
  { ...points("height", "Height", 37, 14400), show: is(key, "custom") },
];

const orientation = (auto: boolean): FieldSpec => ({
  key: "orientation",
  label: "Orientation",
  control: {
    type: "segments",
    options: [
      ...(auto ? ([["auto", "Auto"]] as Option[]) : []),
      ["portrait", "Portrait"],
      ["landscape", "Landscape"],
    ],
  },
});

const NINE = [
  "top-left",
  "top-center",
  "top-right",
  "middle-left",
  "center",
  "middle-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
];

const documentTitle: FieldSpec = {
  key: "title",
  label: "Document title",
  hint: "Shown by PDF readers. Optional.",
  control: { type: "text", max: 200 },
};

/* ---------- Groups several tools share ---------- */
const imageGroups: FieldGroup[] = [
  { title: "Page", fields: [...paper("pageSize"), orientation(true)] },
  {
    title: "Image on the page",
    fields: [
      {
        key: "fit",
        label: "Fit",
        control: {
          type: "segments",
          options: [
            ["contain", "Whole"],
            ["cover", "Fill"],
            ["stretch", "Stretch"],
          ],
        },
      },
      {
        key: "margin",
        label: "Margin",
        control: { type: "range", min: 0, max: 144, unit: "pt" },
      },
      {
        key: "imagesPerPage",
        label: "Images per page",
        control: {
          type: "segments",
          options: [
            ["1", "1"],
            ["2", "2"],
            ["4", "4"],
          ],
        },
      },
      {
        key: "align",
        label: "Align",
        control: {
          type: "position",
          grid: [
            "top-left",
            "top",
            "top-right",
            "left",
            "center",
            "right",
            "bottom-left",
            "bottom",
            "bottom-right",
          ],
        },
        show: is("fit", "contain", "cover"),
      },
    ],
  },
  {
    title: "Quality and name",
    more: true,
    fields: [
      {
        key: "quality",
        label: "Image quality",
        hint: "Used when an image must be re-encoded.",
        control: { type: "range", min: 10, max: 100, unit: "%" },
      },
      { key: "background", label: "Paper colour", control: { type: "color" } },
      {
        key: "outputName",
        label: "File name",
        control: { type: "text", placeholder: "images.pdf", max: 100 },
      },
    ],
  },
];

const imageStart: Values = {
  pageSize: "a4",
  width: 595,
  height: 842,
  orientation: "auto",
  margin: 24,
  fit: "contain",
  align: "center",
  quality: 85,
  background: "#ffffff",
  imagesPerPage: 1,
};

const imagesTool: PdfToolSpec = {
  canvas: "images",
  tip: "This is how the pages will look.",
  start: imageStart,
  groups: imageGroups,
};

const dpi = (min: number, max: number, hint: string): FieldSpec => ({
  key: "dpi",
  label: "Resolution",
  hint,
  control: { type: "range", min, max, step: 1, unit: "DPI" },
});

const toImage = (quality: boolean): PdfToolSpec => ({
  canvas: "pick",
  tip: "Click the pages you want as images.",
  start: { pages: "all", dpi: 150, quality: 85, background: "#ffffff" },
  groups: [
    {
      fields: [
        pages,
        dpi(36, 400, "150 suits screens. 300 suits print and makes big files."),
        ...(quality
          ? [
              {
                key: "quality",
                label: "Quality",
                control: { type: "range", min: 10, max: 100, unit: "%" },
              } satisfies FieldSpec,
            ]
          : []),
        {
          key: "background",
          label: "Paper colour",
          control: { type: "color" },
        },
      ],
    },
  ],
});

/* ---------- Tools ---------- */
export const PDF_TOOLS: Record<string, PdfToolSpec> = {
  pdf_page_previewer: {
    canvas: "pick",
    tip: "Click the pages you want to read.",
    start: { pages: "all" },
    groups: [{ fields: [pages] }],
  },
  pdf_inspector: {
    canvas: "view",
    tip: "The report covers every page.",
    start: {},
    groups: [],
  },
  pdf_page_extractor: {
    canvas: "pick",
    tip: "Click the pages to keep.",
    start: { pages: "" },
    groups: [{ fields: [{ ...pages, label: "Pages to keep" }] }],
  },
  pdf_page_rotator: {
    canvas: "turn",
    tip: "Click a page to turn it. Click again to keep turning.",
    start: { pages: "all", degrees: "90" },
    groups: [],
  },
  pdf_merge: {
    canvas: "arrange",
    tip: "Drag pages into the order you want.",
    start: { outputName: "" },
    groups: [
      {
        fields: [
          {
            key: "outputName",
            label: "File name",
            control: { type: "text", placeholder: "merged.pdf", max: 100 },
          },
        ],
      },
    ],
  },
  pdf_split: {
    canvas: "split",
    tip: "Each colour becomes its own file.",
    start: {
      mode: "ranges",
      ranges: "",
      interval: 2,
      selectedPages: "",
      filenamePattern: "part-{index}",
    },
    groups: [
      {
        title: "How to split",
        fields: [
          {
            key: "mode",
            label: "How to split",
            control: {
              type: "cards",
              options: [
                ["ranges", "Where I cut", "Click between pages to cut"],
                [
                  "selected",
                  "Pick pages",
                  "Your pages in one file, the rest in another",
                ],
                [
                  "fixed",
                  "Every few pages",
                  "Same number of pages in each file",
                ],
                ["individual", "Every page", "One file per page"],
                ["odd-even", "Odd and even", "Two files"],
              ],
            },
          },
          {
            key: "ranges",
            label: "Files",
            hint: "A semicolon starts a new file: 1-3; 4-6",
            control: { type: "text", max: 2000 },
            show: is("mode", "ranges"),
          },
          {
            ...pages,
            key: "selectedPages",
            show: is("mode", "selected"),
          },
          {
            key: "interval",
            label: "Pages per file",
            control: { type: "number", min: 1, max: 500 },
            show: is("mode", "fixed"),
          },
          {
            key: "filenamePattern",
            label: "File names",
            hint: "{index} becomes 1, 2, 3",
            control: { type: "text", max: 120 },
          },
        ],
      },
    ],
  },
  pdf_delete_pages: {
    canvas: "pick",
    tip: "Click the pages to remove.",
    start: { pages: "" },
    groups: [{ fields: [{ ...pages, label: "Pages to remove" }] }],
  },
  pdf_reorder_pages: {
    canvas: "arrange",
    tip: "Drag pages into the order you want.",
    start: {},
    groups: [],
  },
  pdf_reverse_pages: {
    canvas: "reverse",
    tip: "The last page comes first.",
    start: {},
    groups: [],
  },
  pdf_duplicate_pages: {
    canvas: "pick",
    tip: "Click the pages to copy.",
    start: { pages: "", copies: 1, placement: "after" },
    groups: [
      {
        fields: [
          { ...pages, label: "Pages to copy" },
          {
            key: "copies",
            label: "Copies of each",
            control: { type: "range", min: 1, max: 5 },
          },
          {
            key: "placement",
            label: "Put the copies",
            control: {
              type: "segments",
              options: [
                ["after", "After each page"],
                ["end", "At the end"],
              ],
            },
          },
        ],
      },
    ],
  },
  pdf_insert_pages: {
    canvas: "insert",
    tip: "Click between two pages to choose the spot.",
    start: { pages: "all", afterPage: 1, blankPages: 0 },
    groups: [
      {
        fields: [
          {
            key: "afterPage",
            label: "Insert after page",
            hint: "0 puts them at the start.",
            control: { type: "number", min: 0, max: 500 },
          },
          {
            ...pages,
            label: "Pages from the second PDF",
            hint: "For example 1-3, 5, last",
          },
          {
            key: "blankPages",
            label: "Blank pages to add",
            control: { type: "number", min: 0, max: 100 },
          },
        ],
      },
    ],
  },
  pdf_crop: {
    canvas: "live",
    tip: "Drag an edge or a corner. Cropped parts are hidden, not deleted.",
    start: { pages: "all", top: 0, right: 0, bottom: 0, left: 0 },
    groups: [
      {
        title: "Cut off",
        fields: [
          points("top", "Top", 0, 2000),
          points("right", "Right", 0, 2000),
          points("bottom", "Bottom", 0, 2000),
          points("left", "Left", 0, 2000),
        ],
      },
      { fields: [{ ...pages, hint: "For example 1-3, 5, last" }] },
    ],
  },
  pdf_resize: {
    canvas: "pick",
    tip: "Click the pages to resize.",
    start: {
      pages: "all",
      size: "a4",
      width: 595,
      height: 842,
      orientation: "auto",
      mode: "scale",
      margins: 0,
    },
    groups: [
      { title: "New size", fields: [...paper("size"), orientation(true)] },
      {
        title: "Content",
        fields: [
          {
            key: "mode",
            label: "Content",
            control: {
              type: "cards",
              options: [
                ["scale", "Scale to fit", "Keeps its proportions"],
                ["stretch", "Stretch", "Fills the page, may distort"],
                ["boundaries", "Leave as is", "Only the paper changes"],
              ],
            },
          },
          {
            key: "margins",
            label: "Margin",
            control: { type: "range", min: 0, max: 144, unit: "pt" },
            show: is("mode", "scale", "stretch"),
          },
          pages,
        ],
      },
    ],
  },
  pdf_organize: {
    canvas: "arrange",
    tip: "Drag to move. Select pages to turn, copy or remove them.",
    start: {},
    groups: [],
  },
  pdf_jpg_to_pdf: imagesTool,
  pdf_png_to_pdf: imagesTool,
  pdf_webp_to_pdf: imagesTool,
  pdf_tiff_to_pdf: imagesTool,
  pdf_svg_to_pdf: imagesTool,
  pdf_images_to_pdf: imagesTool,
  pdf_text_to_pdf: {
    canvas: "write",
    tip: "",
    start: {
      text: "",
      font: "helvetica",
      fontSize: 12,
      color: "#111111",
      size: "a4",
      width: 595,
      height: 842,
      orientation: "portrait",
      margins: 54,
      lineSpacing: 1.45,
      alignment: "left",
      title: "",
    },
    groups: [
      {
        title: "Text",
        fields: [
          font,
          {
            key: "fontSize",
            label: "Size",
            control: { type: "range", min: 6, max: 48, unit: "pt" },
          },
          {
            key: "lineSpacing",
            label: "Line spacing",
            control: { type: "range", min: 1, max: 3, step: 0.05 },
          },
          {
            key: "alignment",
            label: "Align",
            control: {
              type: "segments",
              options: [
                ["left", "Left"],
                ["center", "Centre"],
                ["right", "Right"],
              ],
            },
          },
          color,
        ],
      },
      {
        title: "Page",
        fields: [
          ...paper("size"),
          orientation(false),
          {
            key: "margins",
            label: "Margin",
            control: { type: "range", min: 0, max: 144, unit: "pt" },
          },
          documentTitle,
        ],
      },
    ],
  },
  pdf_html_to_pdf: {
    canvas: "write",
    tip: "",
    start: {
      html: "",
      fontSize: 12,
      size: "a4",
      width: 595,
      height: 842,
      orientation: "portrait",
      margins: 54,
      title: "",
    },
    groups: [
      {
        fields: [
          {
            key: "fontSize",
            label: "Base text size",
            control: { type: "range", min: 6, max: 32, unit: "pt" },
          },
          ...paper("size"),
          orientation(false),
          {
            key: "margins",
            label: "Margin",
            control: { type: "range", min: 0, max: 144, unit: "pt" },
          },
          documentTitle,
        ],
      },
    ],
  },
  pdf_to_jpg: toImage(true),
  pdf_to_png: toImage(false),
  pdf_to_webp: toImage(true),
  pdf_to_text: {
    canvas: "pick",
    tip: "Click the pages to read text from.",
    start: { pages: "all", separator: "markers" },
    groups: [
      {
        fields: [
          pages,
          {
            key: "separator",
            label: "Between pages",
            control: {
              type: "select",
              options: [
                ["markers", "Page headings"],
                ["blank", "An empty line"],
                ["form-feed", "Form feed character"],
                ["none", "Nothing"],
              ],
            },
          },
        ],
      },
    ],
  },
  pdf_to_word: {
    canvas: "pick",
    tip: "Click the pages to convert.",
    start: { pages: "all", title: "" },
    groups: [{ fields: [pages, documentTitle] }],
  },
  pdf_to_excel: {
    canvas: "pick",
    tip: "Click the pages to convert.",
    start: { pages: "all", layout: "per-page" },
    groups: [
      {
        fields: [
          pages,
          {
            key: "layout",
            label: "Sheets",
            control: {
              type: "segments",
              options: [
                ["per-page", "One per page"],
                ["single-sheet", "All in one"],
              ],
            },
          },
        ],
      },
    ],
  },
  pdf_to_powerpoint: {
    canvas: "pick",
    tip: "Each page becomes a slide.",
    start: { pages: "all", title: "" },
    groups: [{ fields: [pages, documentTitle] }],
  },
  pdf_extract_images: {
    canvas: "pick",
    tip: "Click the pages to take images from.",
    start: {
      pages: "all",
      format: "png",
      quality: 85,
      minWidth: 0,
      minHeight: 0,
    },
    groups: [
      {
        fields: [
          pages,
          {
            key: "format",
            label: "Save as",
            control: {
              type: "segments",
              options: [
                ["png", "PNG"],
                ["jpeg", "JPG"],
              ],
            },
          },
          {
            key: "quality",
            label: "Quality",
            control: { type: "range", min: 10, max: 100, unit: "%" },
            show: is("format", "jpeg"),
          },
        ],
      },
      {
        title: "Skip small images",
        more: true,
        fields: [
          {
            key: "minWidth",
            label: "Narrower than",
            control: { type: "number", min: 0, max: 10000, unit: "px" },
          },
          {
            key: "minHeight",
            label: "Shorter than",
            control: { type: "number", min: 0, max: 10000, unit: "px" },
          },
        ],
      },
    ],
  },
  pdf_edit: { canvas: "markup", tip: "", start: {}, groups: [] },
  pdf_annotate: {
    canvas: "markup",
    tip: "",
    start: { renderMode: "objects" },
    groups: [
      {
        title: "Save as",
        fields: [
          {
            key: "renderMode",
            label: "Save marks as",
            control: {
              type: "cards",
              options: [
                [
                  "objects",
                  "Comments",
                  "Other PDF readers can still edit them",
                ],
                ["flatten", "Part of the page", "Fixed in place for everyone"],
              ],
            },
          },
        ],
      },
    ],
  },
  pdf_sign: { canvas: "markup", tip: "", start: {}, groups: [] },
  pdf_redact: {
    canvas: "markup",
    tip: "",
    start: { dpi: 150, format: "png" },
    groups: [
      {
        title: "Output",
        more: true,
        fields: [
          dpi(96, 300, "Pages become images. Higher is sharper and larger."),
          {
            key: "format",
            label: "Page images",
            control: {
              type: "segments",
              options: [
                ["png", "Sharp"],
                ["jpeg", "Small"],
              ],
            },
          },
        ],
      },
    ],
  },
  pdf_add_page_numbers: {
    canvas: "live",
    tip: "This is where the numbers go.",
    start: {
      pages: "all",
      start: 1,
      format: "number",
      position: "bottom-center",
      prefix: "",
      suffix: "",
      font: "helvetica",
      fontSize: 11,
      color: "#374151",
      margin: 28,
    },
    groups: [
      {
        fields: [
          {
            key: "position",
            label: "Position",
            control: { type: "position", grid: NINE },
          },
          {
            key: "format",
            label: "Style",
            control: {
              type: "select",
              options: [
                ["number", "1, 2, 3"],
                ["number-of-total", "1 of 9"],
                ["page-x-of-y", "Page 1 of 9"],
                ["roman", "I, II, III"],
                ["alpha", "a, b, c"],
              ],
            },
          },
          {
            key: "start",
            label: "Start at",
            control: { type: "number", min: -99999, max: 999999 },
          },
          { ...pages, hint: "Skip a cover with 2-last" },
        ],
      },
      {
        title: "Look",
        fields: [
          font,
          {
            key: "fontSize",
            label: "Size",
            control: { type: "range", min: 5, max: 48, unit: "pt" },
          },
          color,
          {
            key: "margin",
            label: "Distance from edge",
            control: { type: "range", min: 4, max: 144, unit: "pt" },
          },
        ],
      },
      {
        title: "Text around the number",
        more: true,
        fields: [
          {
            key: "prefix",
            label: "Before",
            control: { type: "text", max: 60 },
          },
          { key: "suffix", label: "After", control: { type: "text", max: 60 } },
        ],
      },
    ],
  },
  pdf_add_watermark: {
    canvas: "live",
    tip: "This is how the pages will look.",
    start: {
      watermarkType: "text",
      text: "CONFIDENTIAL",
      imageDataUrl: "",
      position: "center",
      placement: "foreground",
      opacity: 0.18,
      rotation: 45,
      fontSize: 52,
      font: "helvetica-bold",
      color: "#6b7280",
      scale: 0.35,
      pages: "all",
      margin: 36,
    },
    groups: [
      {
        fields: [
          {
            key: "watermarkType",
            label: "Watermark",
            control: {
              type: "segments",
              options: [
                ["text", "Text"],
                ["image", "Image"],
              ],
            },
          },
          {
            key: "text",
            label: "Text",
            control: { type: "text", max: 200 },
            show: is("watermarkType", "text"),
          },
          {
            key: "imageDataUrl",
            label: "Image",
            control: { type: "image" },
            show: is("watermarkType", "image"),
          },
          {
            ...font,
            show: is("watermarkType", "text"),
          },
          {
            key: "fontSize",
            label: "Size",
            hint: "Long text shrinks to fit the page.",
            control: { type: "range", min: 6, max: 200, unit: "pt" },
            show: is("watermarkType", "text"),
          },
          {
            key: "scale",
            label: "Size",
            control: {
              type: "range",
              min: 0.05,
              max: 1,
              step: 0.01,
              scale: 100,
              unit: "%",
            },
            show: is("watermarkType", "image"),
          },
          { ...color, show: is("watermarkType", "text") },
          {
            key: "opacity",
            label: "Strength",
            control: {
              type: "range",
              min: 0.02,
              max: 1,
              step: 0.01,
              scale: 100,
              unit: "%",
            },
          },
          {
            key: "rotation",
            label: "Angle",
            control: { type: "range", min: -180, max: 180, unit: "°" },
          },
        ],
      },
      {
        title: "Place",
        fields: [
          {
            key: "position",
            label: "Position",
            control: { type: "position", grid: NINE, tile: "tile" },
          },
          {
            key: "placement",
            label: "Layer",
            hint: "Behind only shows where the page has no solid background.",
            control: {
              type: "segments",
              options: [
                ["foreground", "In front"],
                ["background", "Behind"],
              ],
            },
          },
          {
            key: "margin",
            label: "Distance from edge",
            control: { type: "range", min: 0, max: 144, unit: "pt" },
          },
          { ...pages, hint: "For example 1-3, 5, last" },
        ],
      },
    ],
  },
  pdf_add_header_footer: {
    canvas: "live",
    tip: "This is how the pages will look.",
    start: {
      pages: "all",
      headerLeft: "",
      headerCenter: "",
      headerRight: "",
      footerLeft: "",
      footerCenter: "Page {page} of {pages}",
      footerRight: "",
      fontSize: 10,
      font: "helvetica",
      color: "#4b5563",
      margin: 28,
      line: "no",
    },
    groups: [
      {
        title: "Header",
        fields: [
          {
            key: "headerLeft",
            label: "Left",
            control: { type: "text", max: 300 },
          },
          {
            key: "headerCenter",
            label: "Centre",
            control: { type: "text", max: 300 },
          },
          {
            key: "headerRight",
            label: "Right",
            control: { type: "text", max: 300 },
          },
        ],
      },
      {
        title: "Footer",
        fields: [
          {
            key: "footerLeft",
            label: "Left",
            control: { type: "text", max: 300 },
          },
          {
            key: "footerCenter",
            label: "Centre",
            control: { type: "text", max: 300 },
          },
          {
            key: "footerRight",
            label: "Right",
            hint: "{page} {pages} {date} {title} fill themselves in.",
            control: { type: "text", max: 300 },
          },
        ],
      },
      {
        title: "Look",
        fields: [
          font,
          {
            key: "fontSize",
            label: "Size",
            control: { type: "range", min: 5, max: 36, unit: "pt" },
          },
          color,
          {
            key: "margin",
            label: "Distance from edge",
            control: { type: "range", min: 8, max: 144, unit: "pt" },
          },
          yes("line", "Thin line"),
          { ...pages, hint: "For example 2-last" },
        ],
      },
    ],
  },
  pdf_fill_forms: {
    canvas: "form",
    tip: "Type straight into the page.",
    start: { values: "{}", flatten: "no" },
    groups: [
      {
        fields: [
          yes(
            "flatten",
            "Lock the answers",
            "Turns fields into plain text nobody can edit.",
          ),
        ],
      },
    ],
  },
  pdf_flatten: {
    canvas: "view",
    tip: "Fields and comments become part of the page.",
    start: { forms: "yes", annotations: "yes" },
    groups: [
      {
        fields: [
          yes("forms", "Form fields", "Keeps the answers, removes the boxes."),
          yes("annotations", "Comments and marks"),
        ],
      },
    ],
  },
  pdf_edit_metadata: {
    canvas: "view",
    tip: "The pages themselves do not change.",
    start: { removeAll: "no" },
    groups: [
      {
        fields: [
          yes("removeAll", "Clear everything", "Removes all document details."),
        ],
      },
      {
        title: "Details",
        fields: (
          [
            ["title", "Title"],
            ["author", "Author"],
            ["subject", "Subject"],
            ["keywords", "Keywords"],
          ] as const
        ).map(([key, label]) => ({
          key,
          label,
          hint: key === "keywords" ? "Separate them with commas." : undefined,
          control: { type: "text", max: 2000 },
          show: is("removeAll", "no"),
        })),
      },
      {
        title: "Technical details",
        more: true,
        fields: [
          {
            key: "creator",
            label: "Made with",
            control: { type: "text", max: 2000 },
            show: is("removeAll", "no"),
          },
          {
            key: "producer",
            label: "PDF software",
            control: { type: "text", max: 2000 },
            show: is("removeAll", "no"),
          },
          {
            key: "creationDate",
            label: "Created",
            control: { type: "date" },
            show: is("removeAll", "no"),
          },
          {
            key: "modificationDate",
            label: "Changed",
            control: { type: "date" },
            show: is("removeAll", "no"),
          },
        ],
      },
    ],
  },
  pdf_compress: {
    canvas: "view",
    tip: "Text stays sharp. Pictures do the shrinking.",
    start: {
      preset: "balanced",
      quality: 75,
      maxDimension: 2000,
      stripMetadata: "no",
      rasterize: "no",
      dpi: 120,
    },
    groups: [
      {
        title: "How much",
        fields: [
          {
            key: "preset",
            label: "How much",
            control: {
              type: "cards",
              options: [
                ["low", "Light", "Best looking pictures"],
                ["balanced", "Balanced", "Good for most files"],
                ["high", "Strong", "Smallest, softer pictures"],
                ["custom", "Custom", "Set the limits yourself"],
              ],
            },
          },
          {
            key: "quality",
            label: "Picture quality",
            control: { type: "range", min: 10, max: 100, unit: "%" },
            show: is("preset", "custom"),
          },
          {
            key: "maxDimension",
            label: "Longest picture side",
            control: {
              type: "range",
              min: 200,
              max: 6000,
              step: 100,
              unit: "px",
            },
            show: is("preset", "custom"),
          },
        ],
      },
      {
        title: "More ways to save",
        fields: [
          yes("stripMetadata", "Remove document details"),
          yes(
            "rasterize",
            "Turn pages into images",
            "Can shrink a lot. Text can no longer be selected.",
          ),
          {
            ...dpi(48, 300, "Lower is smaller."),
            show: is("rasterize", "yes"),
          },
        ],
      },
    ],
  },
  pdf_compress_to_size: {
    canvas: "view",
    tip: "Up to 10 attempts, stopping at the first that fits.",
    start: { targetSize: 500, allowRasterize: "yes", stripMetadata: "yes" },
    groups: [
      {
        fields: [
          {
            key: "targetSize",
            label: "Largest size",
            hint: "1024 KB is 1 MB.",
            control: { type: "number", min: 10, max: 102400, unit: "KB" },
          },
          yes(
            "allowRasterize",
            "Turn pages into images if needed",
            "Last resort. Text can then no longer be selected.",
          ),
          yes("stripMetadata", "Remove document details"),
        ],
      },
    ],
  },
  pdf_protect: {
    canvas: "view",
    tip: "Keep the password somewhere safe. It cannot be recovered.",
    start: {
      algorithm: "AES-256",
      userPassword: "",
      ownerPassword: "",
      printing: "highResolution",
      allowCopying: "yes",
      allowModifying: "no",
      allowAnnotating: "yes",
      allowFillingForms: "yes",
      allowAccessibility: "yes",
      allowAssembly: "no",
    },
    groups: [
      {
        title: "Passwords",
        fields: [
          {
            key: "userPassword",
            label: "Password to open",
            control: { type: "password" },
          },
          {
            key: "ownerPassword",
            label: "Password to change permissions",
            hint: "Optional. Must differ from the first.",
            control: { type: "password" },
          },
          {
            key: "algorithm",
            label: "Encryption",
            control: {
              type: "segments",
              options: [
                ["AES-256", "AES-256"],
                ["AES-128", "AES-128"],
              ],
            },
          },
        ],
      },
      {
        title: "What readers may do",
        more: true,
        fields: [
          {
            key: "printing",
            label: "Printing",
            control: {
              type: "select",
              options: [
                ["highResolution", "Full quality"],
                ["lowResolution", "Low quality"],
                ["none", "Not allowed"],
              ],
            },
          },
          yes("allowCopying", "Copy text and images"),
          yes("allowAnnotating", "Add comments"),
          yes("allowFillingForms", "Fill in forms"),
          yes("allowModifying", "Change the content"),
          yes("allowAssembly", "Move or remove pages"),
          yes("allowAccessibility", "Use a screen reader"),
        ],
      },
    ],
  },
  pdf_unlock: {
    canvas: "view",
    tip: "",
    start: { password: "" },
    groups: [
      {
        fields: [
          {
            key: "password",
            label: "Password",
            hint: "You need the right password. This tool does not guess it.",
            control: { type: "password" },
          },
        ],
      },
    ],
  },
  pdf_ocr: {
    canvas: "pick",
    tip: "Click the pages to read.",
    start: {
      pages: "all",
      language: "eng",
      output: "searchable-pdf",
      dpi: 200,
      preprocess: "grayscale",
    },
    groups: [
      {
        fields: [
          pages,
          {
            key: "output",
            label: "Result",
            control: {
              type: "segments",
              options: [
                ["searchable-pdf", "Searchable PDF"],
                ["text", "Text file"],
              ],
            },
          },
          {
            key: "language",
            label: "Language",
            hint: "English is the only language installed for PDFs.",
            control: { type: "select", options: [["eng", "English"]] },
          },
        ],
      },
      {
        title: "For difficult scans",
        more: true,
        fields: [
          dpi(120, 300, "Higher reads small print better and takes longer."),
          {
            key: "preprocess",
            label: "Clean up first",
            control: {
              type: "select",
              options: [
                ["grayscale", "Grayscale"],
                ["high-contrast", "High contrast"],
                ["none", "Leave as is"],
              ],
            },
          },
        ],
      },
    ],
  },
  pdf_repair: {
    canvas: "view",
    tip: "Rebuilds the file structure. Lost content stays lost.",
    start: {},
    groups: [],
  },
  pdf_compare: {
    canvas: "compare",
    tip: "The first PDF is the original.",
    start: {
      compareText: "yes",
      compareVisual: "yes",
      dpi: 72,
      threshold: 24,
    },
    groups: [
      {
        title: "Look for",
        fields: [
          yes("compareText", "Changed words"),
          yes("compareVisual", "Changed appearance"),
        ],
      },
      {
        title: "Sensitivity",
        more: true,
        fields: [
          {
            ...dpi(48, 150, "Higher finds smaller changes and takes longer."),
            show: is("compareVisual", "yes"),
          },
          {
            key: "threshold",
            label: "Ignore differences below",
            control: { type: "range", min: 4, max: 120 },
            show: is("compareVisual", "yes"),
          },
        ],
      },
    ],
  },
};

export const FILE_LIMITS: Record<string, { min: number; max: number }> = {
  pdf_merge: { min: 2, max: 30 },
  pdf_insert_pages: { min: 1, max: 2 },
  pdf_compare: { min: 2, max: 2 },
  pdf_images_to_pdf: { min: 1, max: 100 },
};
