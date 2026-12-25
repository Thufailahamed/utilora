import type { Layer, Project, Sheet } from "@utilora/text-engine/templates";
import { fonts as TEXT_ENGINE_FONTS } from "@utilora/text-engine/templates";
import type { TemplateCategory, TemplateSubcategory } from "./types.ts";

export const ALLOWED_FONTS = TEXT_ENGINE_FONTS;
export type AllowedFont = (typeof ALLOWED_FONTS)[number];

export function round(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function mapFont(
  raw: string | undefined | null,
  fallback: AllowedFont = "Arial",
): AllowedFont {
  const s = (raw ?? "").toLowerCase().replace(/['"]/g, "");
  if (!s) return fallback;
  if (
    /georgia|times|serif|garamond|book antiqua|cambria|palatino|minion|liberation serif|dejavu serif|new computer modern|linux libertine|charter|baskerville|didot|playfair|lora|merriweather|crimson|source serif|noto serif|bitter|slab/.test(
      s,
    ) &&
    !/sans/.test(s)
  )
    return "Georgia";
  if (
    /courier|mono|consolas|menlo|typewriter|inconsolata|fira code|roboto mono|source code|ubuntu mono|dejavu sans mono|liberation mono|andale/.test(
      s,
    )
  )
    return "Courier New";
  return "Arial";
}

const NAMED_COLORS: Record<string, string> = {
  black: "#000000",
  white: "#ffffff",
  red: "#ff0000",
  green: "#008000",
  blue: "#0000ff",
  yellow: "#ffff00",
  cyan: "#00ffff",
  aqua: "#00ffff",
  magenta: "#ff00ff",
  fuchsia: "#ff00ff",
  gray: "#808080",
  grey: "#808080",
  silver: "#c0c0c0",
  maroon: "#800000",
  olive: "#808000",
  lime: "#00ff00",
  teal: "#008080",
  navy: "#000080",
  purple: "#800080",
  orange: "#ffa500",
  pink: "#ffc0cb",
  brown: "#a52a2a",
  gold: "#ffd700",
  beige: "#f5f5dc",
  ivory: "#fffff0",
  lavender: "#e6e6fa",
  coral: "#ff7f50",
  turquoise: "#40e0d0",
  crimson: "#dc143c",
  indigo: "#4b0082",
  violet: "#ee82ee",
  wheat: "#f5deb3",
  tan: "#d2b48c",
  salmon: "#fa8072",
  khaki: "#f0e68c",
  plum: "#dda0dd",
  orchid: "#da70d6",
  skyblue: "#87ceeb",
  steelblue: "#4682b4",
  slategray: "#708090",
  lightgray: "#d3d3d3",
  lightgrey: "#d3d3d3",
  darkgray: "#a9a9a9",
  darkgrey: "#a9a9a9",
  darkblue: "#00008b",
  darkgreen: "#006400",
  darkred: "#8b0000",
  midnightblue: "#191970",
  whitesmoke: "#f5f5f5",
  snow: "#fffafa",
  linen: "#faf0e6",
  oldlace: "#fdf5e6",
  mintcream: "#f5fffa",
  honeydew: "#f0fff0",
  aliceblue: "#f0f8ff",
  ghostwhite: "#f8f8ff",
  seashell: "#fff5ee",
  floralwhite: "#fffaf0",
  azure: "#f0ffff",
  lightyellow: "#ffffe0",
  lightblue: "#add8e6",
  lightgreen: "#90ee90",
  lightpink: "#ffb6c1",
  lightcyan: "#e0ffff",
  thistle: "#d8bfd8",
  peru: "#cd853f",
  sienna: "#a0522d",
  chocolate: "#d2691e",
  firebrick: "#b22222",
  forestgreen: "#228b22",
  seagreen: "#2e8b57",
  darkorange: "#ff8c00",
  deeppink: "#ff1493",
  hotpink: "#ff69b4",
  royalblue: "#4169e1",
  dodgerblue: "#1e90ff",
  deepskyblue: "#00bfff",
  cadetblue: "#5f9ea0",
  mediumseagreen: "#3cb371",
  goldenrod: "#daa520",
  darkgoldenrod: "#b8860b",
  darkolivegreen: "#556b2f",
  darkslategray: "#2f4f4f",
  darkslategrey: "#2f4f4f",
};

function toHex(value: number, max = 255): string {
  return Math.round(clamp(value, 0, max))
    .toString(16)
    .padStart(2, "0");
}

export function parseColor(
  raw: string | undefined | null,
  fallback: string | null = "#181818",
): string | null {
  if (!raw) return fallback;
  const text = raw.trim().toLowerCase();
  if (!text || text === "none" || text === "transparent") return null;
  if (text === "currentcolor" || text === "inherit") return fallback;
  if (text.startsWith("url(")) return fallback;
  if (/^#[0-9a-f]{3}$/.test(text))
    return (
      "#" +
      text
        .slice(1)
        .split("")
        .map((c) => c + c)
        .join("")
    );
  if (/^#[0-9a-f]{6}$/.test(text)) return text;
  if (/^#[0-9a-f]{8}$/.test(text)) return text.slice(0, 7);
  const rgb = text.match(
    /^rgba?\(\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)\s*[, ]\s*([\d.]+%?)(?:\s*[,/]\s*[\d.]+%?)?\s*\)$/,
  );
  if (rgb) {
    const chan = (v: string) =>
      v.endsWith("%") ? (Number(v.slice(0, -1)) / 100) * 255 : Number(v);
    return (
      "#" + toHex(chan(rgb[1]!)) + toHex(chan(rgb[2]!)) + toHex(chan(rgb[3]!))
    );
  }
  if (NAMED_COLORS[text]) return NAMED_COLORS[text]!;
  if (text.startsWith("#") && /^#[0-9a-f]{6}/.test(text))
    return text.slice(0, 7);
  return fallback;
}

/** ODF/OOXML length to Utilora point-like units (1 unit = 1 PDF point). */
export function lengthToPt(
  raw: string | undefined | null,
  fallback = 0,
): number {
  if (!raw) return fallback;
  const match = raw
    .trim()
    .toLowerCase()
    .match(/^(-?[\d.]+)\s*(pt|px|in|cm|mm|pc|emu|twip)?$/);
  if (!match) return fallback;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return fallback;
  switch (match[2]) {
    case "in":
      return value * 72;
    case "cm":
      return (value * 72) / 2.54;
    case "mm":
      return (value * 72) / 25.4;
    case "pc":
      return value * 12;
    case "px":
      return value * 0.75;
    case "emu":
      return value / 12700;
    case "twip":
      return value / 20;
    case "pt":
    default:
      return value;
  }
}

export function fontSizeToPt(
  raw: string | undefined | null,
  fallback = 11,
): number {
  if (!raw) return fallback;
  const match = raw
    .trim()
    .toLowerCase()
    .match(/^(-?[\d.]+)\s*(pt|px|em|rem|%)?$/);
  if (!match) return fallback;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return fallback;
  switch (match[2]) {
    case "px":
      return value * 0.75;
    case "em":
    case "rem":
      return value * 12;
    case "%":
      return (value / 100) * 12;
    default:
      return value;
  }
}

export function sanitizeText(raw: unknown, maxLength = 1500): string {
  let text = typeof raw === "string" ? raw : String(raw ?? "");
  text = text
    .replace(/\r\n?/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "");
  const lines = text
    .split("\n")
    .slice(0, 40)
    .map((line) => line.replace(/[ \t]+$/g, ""))
    .join("\n")
    .replace(/\n{4,}/g, "\n\n\n")
    .trim();
  return lines.length > maxLength ? lines.slice(0, maxLength) : lines;
}

export function cleanLabel(raw: string, fallback = "Text"): string {
  const s = raw
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return (s || fallback).slice(0, 80);
}

export function charWidthFactor(font: AllowedFont): number {
  if (font === "Courier New") return 0.6;
  if (font === "Georgia") return 0.52;
  return 0.53;
}

export function estimateTextWidth(
  text: string,
  size: number,
  font: AllowedFont = "Arial",
  bold = false,
): number {
  return text.length * size * charWidthFactor(font) * (bold ? 1.04 : 1);
}

export function wrapText(
  raw: string,
  width: number,
  size: number,
  font: AllowedFont = "Arial",
  bold = false,
  maxLines = 40,
): string[] {
  const text = sanitizeText(raw, 6000);
  if (!text) return [];
  const maxWidth = Math.max(size * 2, width);
  const result: string[] = [];
  for (const paragraph of text.split("\n")) {
    if (!paragraph.trim()) {
      result.push("");
      continue;
    }
    const words = paragraph.split(/\s+/);
    let line = "";
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (estimateTextWidth(candidate, size, font, bold) <= maxWidth) {
        line = candidate;
      } else {
        if (line) result.push(line);
        if (estimateTextWidth(word, size, font, bold) <= maxWidth) {
          line = word;
        } else {
          // Break long unbroken text into chunks that fit.
          let chunk = "";
          for (const char of word) {
            if (
              chunk &&
              estimateTextWidth(chunk + char, size, font, bold) > maxWidth
            ) {
              result.push(chunk);
              chunk = char;
            } else chunk += char;
          }
          line = chunk;
        }
      }
    }
    if (line) result.push(line);
    if (result.length >= maxLines) break;
  }
  if (result.length > maxLines) result.length = maxLines;
  return result;
}

export function layer(
  kind: Layer["kind"],
  label: string,
  value: string,
  x: number,
  y: number,
  w: number,
  h: number,
  options: Partial<
    Pick<Layer, "angle" | "color" | "size" | "font" | "bold">
  > = {},
): Layer {
  return {
    kind,
    label: cleanLabel(label),
    x: round(clamp(x, 0, 4095)),
    y: round(clamp(y, 0, 4095)),
    w: round(clamp(w, 1, 4096)),
    h: round(clamp(h, 1, 4096)),
    angle: round(clamp(options.angle ?? 0, -180, 180), 1),
    color: options.color ?? "#181818",
    size: round(clamp(options.size ?? 14, 6, 500), 1),
    font: options.font ?? "Arial",
    bold: options.bold ?? false,
    value,
  };
}

export function textLayer(
  label: string,
  value: string,
  x: number,
  y: number,
  w: number,
  size: number,
  options: Partial<Pick<Layer, "angle" | "color" | "font" | "bold">> & {
    maxHeight?: number;
    maxLines?: number;
    wrap?: boolean;
  } = {},
): { layer: Layer | null; height: number; lines: string[] } {
  const font = options.font ?? "Arial";
  const safe = sanitizeText(value);
  if (!safe.trim()) return { layer: null, height: 0, lines: [] };
  const maxLines =
    options.maxLines ??
    (options.maxHeight
      ? Math.max(1, Math.floor(options.maxHeight / (size * 1.3)))
      : 40);
  const lines =
    options.wrap === false
      ? safe.split("\n").slice(0, maxLines)
      : wrapText(safe, w, size, font, options.bold, maxLines);
  const text = lines.join("\n");
  const height = Math.max(size * 1.3, lines.length * size * 1.3 + size * 0.2);
  return {
    layer: layer("text", label, text, x, y, Math.max(1, w), height, {
      angle: options.angle,
      color: options.color ?? "#181818",
      size,
      font,
      bold: options.bold ?? false,
    }),
    height,
    lines,
  };
}

export function rectLayer(
  label: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
  angle = 0,
): Layer {
  return layer("rect", label, "", x, y, w, h, { color, angle });
}

export function ellipseLayer(
  label: string,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string,
): Layer {
  return layer("ellipse", label, "", x, y, w, h, { color });
}

export function imageLayer(
  label: string,
  pngDataUrl: string,
  x: number,
  y: number,
  w: number,
  h: number,
): Layer {
  return layer("image", label, pngDataUrl, x, y, w, h, { color: "#ffffff" });
}

export class ProjectBuilder {
  width: number;
  height: number;
  pages: Sheet[] = [];
  editableFeatures = new Set<string>();
  limitations = new Set<string>();
  warnings = new Set<string>();
  imagePixels = 0;
  embeddedImages = 0;
  omittedImages = 0;
  private page: Sheet | null = null;
  private maxPages: number;

  constructor(
    width: number,
    height: number,
    options: { maxPages?: number } = {},
  ) {
    this.width = round(clamp(width, 100, 4096));
    this.height = round(clamp(height, 100, 4096));
    this.maxPages = options.maxPages ?? 20;
  }

  startPage(background = "#ffffff"): Sheet | null {
    if (this.pages.length >= this.maxPages) {
      this.limitations.add(
        `Only the first ${this.maxPages} pages were converted (template engine limit).`,
      );
      return null;
    }
    const sheet: Sheet = {
      background: parseColor(background) ?? "#ffffff",
      layers: [],
    };
    this.pages.push(sheet);
    this.page = sheet;
    return sheet;
  }

  current(): Sheet | null {
    return this.page;
  }

  addLayer(l: Layer | null): Layer | null {
    if (!l || !this.page) return null;
    if (this.page.layers.length >= 80) {
      this.limitations.add(
        "Layers beyond the 80-layer editor limit on a page were omitted.",
      );
      return null;
    }
    // Clamp geometry to page bounds so the converted project does not clip.
    const x = clamp(l.x, 0, Math.max(0, this.width - 1));
    const y = clamp(l.y, 0, Math.max(0, this.height - 1));
    const w = clamp(l.w, 1, Math.max(1, this.width - x));
    const h = clamp(l.h, 1, Math.max(1, this.height - y));
    const normalized: Layer = {
      ...l,
      label: cleanLabel(l.label),
      value:
        l.kind === "image"
          ? l.value
          : l.kind === "bill"
            ? sanitizeText(l.value)
            : sanitizeText(l.value),
      x: round(x),
      y: round(y),
      w: round(w),
      h: round(h),
      size: round(clamp(l.size, 6, 500), 1),
      angle: round(clamp(l.angle, -180, 180), 1),
    };
    if (normalized.kind === "text" && normalized.value.trim()) {
      this.editableFeatures.add("text");
    }
    if (normalized.kind === "rect" || normalized.kind === "ellipse") {
      this.editableFeatures.add("shapes");
    }
    if (normalized.kind === "image") {
      const dims = pngDimensions(normalized.value);
      this.imagePixels += (dims?.width ?? 1) * (dims?.height ?? 1);
      if (dims && (dims.width > 1600 || dims.height > 1600)) {
        this.limitations.add(
          "An embedded image exceeds the 1600 px editor limit and was omitted.",
        );
        this.omittedImages += 1;
        return null;
      }
      if (this.imagePixels > 16_000_000) {
        this.limitations.add(
          "Embedded images exceeded the 16 megapixel project limit and were omitted.",
        );
        this.omittedImages += 1;
        return null;
      }
      this.editableFeatures.add("images");
      this.embeddedImages += 1;
    }
    this.page.layers.push(normalized);
    return normalized;
  }

  addText(
    label: string,
    value: string,
    x: number,
    y: number,
    w: number,
    size: number,
    options: Parameters<typeof textLayer>[6] = {},
  ): { layer: Layer | null; height: number } {
    const result = textLayer(label, value, x, y, w, size, options);
    if (!result.layer) return { layer: null, height: 0 };
    if (result.lines.some((line) => line !== sanitizeText(value) && false))
      return result;
    const added = this.addLayer(result.layer);
    return { layer: added, height: added ? result.height : 0 };
  }

  addRect(
    label: string,
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
    angle = 0,
  ): Layer | null {
    return this.addLayer(rectLayer(label, x, y, w, h, color, angle));
  }

  addEllipse(
    label: string,
    x: number,
    y: number,
    w: number,
    h: number,
    color: string,
  ): Layer | null {
    return this.addLayer(ellipseLayer(label, x, y, w, h, color));
  }

  addImage(
    label: string,
    asset: { pngDataUrl: string; width: number; height: number } | undefined,
    x: number,
    y: number,
    w: number,
    h: number,
  ): Layer | null {
    if (!asset) {
      this.omittedImages += 1;
      this.limitations.add(
        "An embedded image could not be converted to PNG and was omitted.",
      );
      return null;
    }
    const fitted = fitWithin(w, h, asset.width, asset.height);
    return this.addLayer(
      imageLayer(label, asset.pngDataUrl, x, y, fitted.width, fitted.height),
    );
  }

  finish(id: string): Project {
    if (!this.pages.length) this.startPage("#ffffff");
    while (
      this.pages.length > 1 &&
      this.pages[this.pages.length - 1]!.layers.length === 0
    ) {
      this.pages.pop();
      this.limitations.add("Empty trailing page(s) were omitted.");
    }
    return {
      version: 1,
      id,
      width: this.width,
      height: this.height,
      pages: this.pages,
    };
  }
}

export function fitWithin(
  maxW: number,
  maxH: number,
  naturalW: number,
  naturalH: number,
): { width: number; height: number; dx: number; dy: number } {
  const w = Math.max(1, naturalW || maxW);
  const h = Math.max(1, naturalH || maxH);
  const k = Math.min(maxW / w, maxH / h);
  const width = round(Math.max(1, w * k));
  const height = round(Math.max(1, h * k));
  return {
    width,
    height,
    dx: round((maxW - width) / 2),
    dy: round((maxH - height) / 2),
  };
}

export function pngDimensions(
  dataUrl: string,
): { width: number; height: number } | null {
  const match = dataUrl.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
  if (!match) return null;
  try {
    const head = atob(match[1]!.slice(0, 44));
    const dim = (offset: number) =>
      ((head.charCodeAt(offset) << 24) |
        (head.charCodeAt(offset + 1) << 16) |
        (head.charCodeAt(offset + 2) << 8) |
        head.charCodeAt(offset + 3)) >>>
      0;
    const width = dim(16);
    const height = dim(20);
    if (!width || !height || width > 100000 || height > 100000) return null;
    return { width, height };
  } catch {
    return null;
  }
}

export function maybeCategory(text: string): {
  category: TemplateCategory;
  subcategory: TemplateSubcategory;
  style: string;
} {
  const t = text.toLowerCase();
  const pick = (
    category: TemplateCategory,
    subcategory: TemplateSubcategory,
    pattern: RegExp,
  ): { category: TemplateCategory; subcategory: TemplateSubcategory } | null =>
    pattern.test(t) ? { category, subcategory } : null;
  const found =
    pick(
      "Career",
      "Resume",
      /\bresume\b|\bcv\b|curriculum vitae|lebenslauf|履歴書/,
    ) ??
    pick(
      "Career",
      "Cover letter",
      /cover letter|anschreiben|lettre de motivation|application letter/,
    ) ??
    pick("Career", "Portfolio", /portfolio/) ??
    pick(
      "Finance",
      "Invoice",
      /invoice|rechnung|facture|nota fiscal|justinvoice/,
    ) ??
    pick("Finance", "Quotation", /quotation|quote|estimate|devis/) ??
    pick("Finance", "Receipt", /receipt|quittung|reçu/) ??
    pick(
      "Finance",
      "Expense tracker",
      /expense|spesen|note de frais|self[- ]employed|income.*expense|expenses/,
    ) ??
    pick(
      "Finance",
      "Budget planner",
      /budget|haushaltsbuch|orcamento|orçamento/,
    ) ??
    pick(
      "Finance",
      "Financial spreadsheet",
      /finance|financial|checkbook|accounting|loan|savings|paiement|remboursement|depotverwaltung|aktien/,
    ) ??
    pick("Presentations", "Pitch deck", /pitch|startup|seed|investor/) ??
    pick(
      "Presentations",
      "Research presentation",
      /research|lecture|academic|thesis|defense|astronom/,
    ) ??
    pick(
      "Presentations",
      "Presentation",
      /presentation|presentation|presentation|presentation|impress|template business|slides|slide|powerpoint|keynote|deck|portfolio presentation/,
    ) ??
    pick("Social", "YouTube thumbnail", /youtube|thumbnail/) ??
    pick(
      "Social",
      "Marketing banner",
      /banner|marketing|promotion|social media/,
    ) ??
    pick(
      "Social",
      "Social media graphic",
      /instagram|facebook|twitter|pinterest|social/,
    ) ??
    pick("Planners", "Habit tracker", /habit|tracker|streak|reading tracker/) ??
    pick("Planners", "Weekly planner", /weekly planner|week plan/) ??
    pick(
      "Planners",
      "Daily planner",
      /daily|to do list|todo|agenda|daily card|visual daily/,
    ) ??
    pick(
      "Planners",
      "Study planner",
      /study planner|school planner|revision/,
    ) ??
    pick("Planners", "Travel planner", /travel|trip|itinerary|rail/) ??
    pick(
      "Planners",
      "Calendar",
      /calendar|kalender|calendario|calendrier|jahreskalender/,
    ) ??
    pick(
      "Planners",
      "Project management",
      /gantt|project planning|project management|work plan|shift planner|time planner|scheduler|shift schedule|timesheet|stundennachweis|hours/,
    ) ??
    pick(
      "Education",
      "Worksheet",
      /worksheet|maths|multiplication|tablas de multiplicar|handwriting|manuscript|graph paper|squared paper|grid/,
    ) ??
    pick("Education", "Flashcard", /flashcard|flash card|index card|cards/) ??
    pick(
      "Education",
      "Lesson plan",
      /lesson|education|school work|school report|teaching/,
    ) ??
    pick("Education", "Infographic", /infographic|diagram/) ??
    pick(
      "Certificates",
      "Certificate",
      /certificate|award|certificat|urkunde|diploma/,
    ) ??
    pick(
      "Certificates",
      "Invitation",
      /invitation|greeting card|christmas card|birthday/,
    ) ??
    pick("Certificates", "Wedding planner", /wedding|vows/) ??
    pick("Posters", "Menu", /menu|bill of fare|speisekarte/) ??
    pick(
      "Posters",
      "Brochure",
      /brochure|brochure|dépliant|depliant|leaflet|pamphlet/,
    ) ??
    pick("Posters", "Flyer", /flyer|flyer/) ??
    pick("Posters", "Poster", /poster|plakat/) ??
    pick(
      "Posters",
      "Product catalog",
      /catalog|catalogue|price list|product/,
    ) ??
    pick("Lifestyle", "Recipe card", /recipe|rezept|recette|cookbook/) ??
    pick(
      "Branding",
      "Business card",
      /business card|visiting card|card template|business-card/,
    ) ??
    pick(
      "Branding",
      "Letterhead",
      /letterhead|briefvorlage|letter with header|letter/,
    ) ??
    pick("Business", "Proposal", /proposal|freelancer|client/) ??
    pick("Business", "Company profile", /company profile|company/) ??
    pick(
      "Business",
      "Business plan",
      /business plan|strategy|operating plan/,
    ) ??
    pick("Business", "Meeting agenda", /meeting|agenda|compte-rendu/) ??
    pick(
      "Business",
      "HR document",
      /interview|scorecard|recruitment|employee|attendance|hr\b/,
    ) ??
    pick(
      "Business",
      "Org chart",
      /organi[sz]ational chart|org chart|orgchart/,
    ) ??
    pick(
      "Business",
      "Project management",
      /project documentation|project report|report/,
    ) ??
    pick(
      "Business",
      "Report",
      /report|rapport|bericht|paper|white paper|dissertation|thesis|book/,
    ) ??
    null;
  const style = /minimal|simple|monochrome|plain|clean|ats/.test(t)
    ? "Minimalist"
    : /elegant|luxury|vintage|royal|gold|wedding|invitation|ornate/.test(t)
      ? "Elegant"
      : /corporate|business|professional|consulting|strategy/.test(t)
        ? "Corporate"
        : /creative|art|colorful|vibrant|playful|comic|fun|retro|geometric/.test(
              t,
            )
          ? "Creative"
          : /academic|university|research|thesis|dissertation|school|education/.test(
                t,
              )
            ? "Academic"
            : /editorial|magazine|press|newspaper|news/.test(t)
              ? "Editorial"
              : /modern|gradient|future|tech/.test(t)
                ? "Modern"
                : "Professional";
  return {
    category: found?.category ?? "Business",
    subcategory: found?.subcategory ?? "Report",
    style,
  };
}

export const TEMPLATE_COLLECTIONS: Record<string, TemplateSubcategory[]> = {
  "Career essentials": ["Resume", "Cover letter", "Portfolio"],
  "Finance and budgets": [
    "Invoice",
    "Quotation",
    "Receipt",
    "Budget planner",
    "Expense tracker",
    "Financial spreadsheet",
  ],
  "Presentations and decks": [
    "Presentation",
    "Pitch deck",
    "Research presentation",
  ],
  "Planners and trackers": [
    "Daily planner",
    "Weekly planner",
    "Calendar",
    "Habit tracker",
    "Study planner",
    "Travel planner",
    "Project management",
  ],
  "Teaching and study": [
    "Worksheet",
    "Flashcard",
    "Lesson plan",
    "Infographic",
  ],
  "Print and celebrate": [
    "Certificate",
    "Invitation",
    "Wedding planner",
    "Recipe card",
    "Printable",
  ],
  "Brand and marketing": [
    "Business card",
    "Letterhead",
    "Poster",
    "Flyer",
    "Brochure",
    "Menu",
    "Product catalog",
    "Social media graphic",
    "YouTube thumbnail",
    "Marketing banner",
  ],
  "Business documents": [
    "Proposal",
    "Business plan",
    "Company profile",
    "Report",
    "Meeting agenda",
    "HR document",
    "Org chart",
  ],
};

export function collectionsForSubcategory(
  subcategory: TemplateSubcategory,
): string[] {
  return Object.entries(TEMPLATE_COLLECTIONS)
    .filter(([, list]) => list.includes(subcategory))
    .map(([name]) => name);
}
