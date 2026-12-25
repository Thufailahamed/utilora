import {
  PdfEngineError,
  loadPdfLib,
  serializePdf,
  type PdfDocumentType,
  type PDFFont,
} from "./core.ts";
import { PAGE_SIZE_PRESETS } from "./pages.ts";
import { parseHexColor, winAnsiSafe } from "./utils.ts";

export const FONT_OPTIONS = [
  "helvetica",
  "helvetica-bold",
  "helvetica-italic",
  "times",
  "times-bold",
  "times-italic",
  "courier",
  "courier-bold",
] as const;
export type FontOption = (typeof FONT_OPTIONS)[number];
export type PageSizeOption = keyof typeof PAGE_SIZE_PRESETS | "custom";

type StandardFontKey =
  | "Helvetica"
  | "HelveticaBold"
  | "HelveticaOblique"
  | "HelveticaBoldOblique"
  | "TimesRoman"
  | "TimesRomanBold"
  | "TimesRomanItalic"
  | "TimesRomanBoldItalic"
  | "Courier"
  | "CourierBold"
  | "CourierOblique";

async function createFontBook(doc: PdfDocumentType) {
  const { StandardFonts } = await loadPdfLib();
  const fonts = new Map<StandardFontKey, PDFFont>();
  async function get(key: StandardFontKey): Promise<PDFFont> {
    let font = fonts.get(key);
    if (!font) {
      font = await doc.embedFont(StandardFonts[key]);
      fonts.set(key, font);
    }
    return font;
  }
  return { get };
}

export function fontKeyFor(
  family: FontOption,
  options: { bold?: boolean; italic?: boolean } = {},
): StandardFontKey {
  const bold = options.bold ?? family.endsWith("-bold");
  const italic = options.italic ?? family.endsWith("-italic");
  if (family.startsWith("times")) {
    if (bold && italic) return "TimesRomanBoldItalic";
    if (bold) return "TimesRomanBold";
    if (italic) return "TimesRomanItalic";
    return "TimesRoman";
  }
  if (family.startsWith("courier")) {
    if (bold && italic) return "CourierBold";
    if (bold) return "CourierBold";
    if (italic) return "CourierOblique";
    return "Courier";
  }
  if (bold && italic) return "HelveticaBoldOblique";
  if (bold) return "HelveticaBold";
  if (italic) return "HelveticaOblique";
  return "Helvetica";
}

export type ResolvedPageSize = {
  width: number;
  height: number;
};

export function resolvePageSize(options: {
  size?: PageSizeOption;
  width?: number;
  height?: number;
  orientation?: "portrait" | "landscape";
}): ResolvedPageSize {
  const preset =
    options.size && options.size !== "custom"
      ? PAGE_SIZE_PRESETS[options.size]
      : undefined;
  let width = preset?.width ?? Number(options.width);
  let height = preset?.height ?? Number(options.height);
  if (!(width > 0 && height > 0) || width > 14400 || height > 14400)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Choose a standard page size or valid custom dimensions.",
    );
  if (options.orientation === "landscape" && width < height)
    [width, height] = [height, width];
  if ((options.orientation ?? "portrait") === "portrait" && width > height)
    [width, height] = [height, width];
  return { width, height };
}

function splitLongWord(
  word: string,
  font: PDFFont,
  size: number,
  maxWidth: number,
) {
  const parts: string[] = [];
  let current = "";
  for (const char of Array.from(word)) {
    const next = current + char;
    if (current && font.widthOfTextAtSize(winAnsiSafe(next), size) > maxWidth) {
      parts.push(current);
      current = char;
    } else {
      current = next;
    }
  }
  if (current) parts.push(current);
  return parts.length ? parts : [word];
}

function wrapPlainText(
  text: string,
  font: PDFFont,
  fontSize: number,
  maxWidth: number,
): string[] {
  const lines: string[] = [];
  const paragraphs = text.replace(/\r\n?/g, "\n").split("\n");
  for (const paragraph of paragraphs) {
    if (!paragraph.trim()) {
      lines.push("");
      continue;
    }
    const words = paragraph.split(/\s+/).filter(Boolean);
    let current = "";
    for (const word of words) {
      const safeWord = winAnsiSafe(word);
      const candidate = current ? `${current} ${safeWord}` : safeWord;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
        continue;
      }
      if (current) {
        lines.push(current);
        current = "";
      }
      if (font.widthOfTextAtSize(safeWord, fontSize) <= maxWidth) {
        current = safeWord;
      } else {
        const parts = splitLongWord(safeWord, font, fontSize, maxWidth);
        for (let index = 0; index < parts.length - 1; index++)
          lines.push(parts[index]!);
        current = parts[parts.length - 1] ?? "";
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

export type TextToPdfOptions = {
  text: string;
  font?: FontOption;
  fontSize?: number;
  color?: string;
  size?: PageSizeOption;
  width?: number;
  height?: number;
  orientation?: "portrait" | "landscape";
  margins?: number;
  lineSpacing?: number;
  alignment?: "left" | "center" | "right";
  title?: string;
  author?: string;
  progress?: (value: number) => void;
};

export type TextToPdfResult = {
  bytes: Uint8Array;
  pageCount: number;
  lineCount: number;
  size: number;
};

/** Create a PDF from plain text with wrapping, alignment and automatic pagination. */
export async function textToPdf(
  options: TextToPdfOptions,
): Promise<TextToPdfResult> {
  const raw = String(options.text ?? "");
  if (!raw.trim())
    throw new PdfEngineError("INVALID_INPUT", "Enter some text to convert.");
  if (raw.length > 250_000)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Text is limited to 250,000 characters per PDF.",
    );
  const fontSize = Number(options.fontSize ?? 12);
  if (!Number.isFinite(fontSize) || fontSize < 6 || fontSize > 96)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Font size must be between 6 and 96.",
    );
  const margins = Number(options.margins ?? 54);
  if (!Number.isFinite(margins) || margins < 0 || margins > 200)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Margins must be between 0 and 200 points.",
    );
  const lineSpacing = Number(options.lineSpacing ?? 1.45);
  if (!Number.isFinite(lineSpacing) || lineSpacing < 1 || lineSpacing > 3)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Line spacing must be between 1 and 3.",
    );
  const { width, height } = resolvePageSize({
    size: options.size ?? "a4",
    width: options.width,
    height: options.height,
    orientation: options.orientation ?? "portrait",
  });
  const contentWidth = width - margins * 2;
  const contentHeight = height - margins * 2;
  if (contentWidth < 40 || contentHeight < 40)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Margins leave too little room for text.",
    );
  const color = parseHexColor(options.color ?? "#111111");
  const { PDFDocument, rgb } = await loadPdfLib();
  const doc = await PDFDocument.create();
  if (options.title) doc.setTitle(options.title.slice(0, 200));
  if (options.author) doc.setAuthor(options.author.slice(0, 200));
  doc.setCreator("Utilora PDF Engine");
  doc.setProducer("Utilora PDF Engine");
  const font = await (
    await createFontBook(doc)
  ).get(fontKeyFor(options.font ?? "helvetica"));
  const lines = wrapPlainText(raw, font, fontSize, contentWidth);
  options.progress?.(0.1);
  const lineHeight = fontSize * lineSpacing;
  const linesPerPage = Math.max(1, Math.floor(contentHeight / lineHeight));
  let page = doc.addPage([width, height]);
  let y = height - margins - fontSize;
  let usedLines = 0;
  let pageIndex = 0;
  const alignment = options.alignment ?? "left";
  for (const line of lines) {
    if (usedLines >= linesPerPage) {
      page = doc.addPage([width, height]);
      y = height - margins - fontSize;
      usedLines = 0;
      pageIndex++;
      if (doc.getPageCount() > 500)
        throw new PdfEngineError(
          "PDF_TOO_MANY_PAGES",
          "The text would create more than 500 pages. Reduce the font size or split the text.",
        );
    }
    if (line) {
      const textWidth = font.widthOfTextAtSize(line, fontSize);
      const x =
        alignment === "center"
          ? margins + Math.max(0, (contentWidth - textWidth) / 2)
          : alignment === "right"
            ? margins + Math.max(0, contentWidth - textWidth)
            : margins;
      page.drawText(line, {
        x,
        y,
        size: fontSize,
        font,
        color: rgb(color.r, color.g, color.b),
      });
    }
    y -= lineHeight;
    usedLines++;
  }
  options.progress?.(0.9);
  const bytes = await serializePdf(doc);
  options.progress?.(1);
  return {
    bytes,
    pageCount: pageIndex + 1,
    lineCount: lines.length,
    size: bytes.length,
  };
}

/* -------------------------------------------------------------------------- */
/* Compatible createPdf helper (retained from Phase 2)                        */
/* -------------------------------------------------------------------------- */

export type PdfTextPage = {
  width?: number;
  height?: number;
  text?: string;
  fontSize?: number;
  image?: { bytes: Uint8Array; type: "png" | "jpg" };
};

/** Create a new PDF from text and/or PNG/JPEG image pages. */
export async function createPdf(
  pages: PdfTextPage[],
  options: {
    title?: string;
    author?: string;
    progress?: (value: number) => void;
  } = {},
) {
  if (!pages.length)
    throw new PdfEngineError("INVALID_INPUT", "Add at least one page.");
  if (pages.length > 500)
    throw new PdfEngineError("INVALID_INPUT", "Too many pages.");
  const { PDFDocument, StandardFonts, rgb } = await loadPdfLib();
  const doc = await PDFDocument.create();
  if (options.title) doc.setTitle(options.title);
  if (options.author) doc.setAuthor(options.author);
  doc.setProducer("Utilora PDF Engine");
  let font: PDFFont | undefined;
  for (const [index, spec] of pages.entries()) {
    const width = spec.width ?? 595.28;
    const height = spec.height ?? 841.89;
    if (!(width > 0 && height > 0 && width <= 14400 && height <= 14400))
      throw new PdfEngineError("INVALID_INPUT", "Page dimensions are invalid.");
    const page = doc.addPage([width, height]);
    if (spec.image) {
      const image =
        spec.image.type === "png"
          ? await doc.embedPng(spec.image.bytes)
          : await doc.embedJpg(spec.image.bytes);
      const scale = Math.min(width / image.width, height / image.height);
      page.drawImage(image, {
        x: (width - image.width * scale) / 2,
        y: (height - image.height * scale) / 2,
        width: image.width * scale,
        height: image.height * scale,
      });
    }
    if (spec.text) {
      font ??= await doc.embedFont(StandardFonts.Helvetica);
      page.drawText(winAnsiSafe(spec.text), {
        x: 48,
        y: height - 64,
        size: spec.fontSize ?? 14,
        lineHeight: (spec.fontSize ?? 14) * 1.4,
        font,
        color: rgb(0.1, 0.1, 0.1),
        maxWidth: width - 96,
      });
    }
    options.progress?.((index + 1) / pages.length);
  }
  const bytes = await serializePdf(doc);
  return { bytes, pageCount: pages.length, size: bytes.length };
}

/* -------------------------------------------------------------------------- */
/* Safe HTML → PDF (structured subset, no CSS/JS/network)                     */
/* -------------------------------------------------------------------------- */

const DANGEROUS_HTML_BLOCKS = [
  "script",
  "style",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
  "template",
  "head",
  "noscript",
  "frameset",
  "frame",
];

function decodeHtmlEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi,
    (match, entity: string) => {
      const lower = entity.toLowerCase();
      if (lower === "amp") return "&";
      if (lower === "lt") return "<";
      if (lower === "gt") return ">";
      if (lower === "quot") return '"';
      if (lower === "apos") return "'";
      if (lower === "nbsp") return " ";
      if (lower.startsWith("#x"))
        return String.fromCodePoint(parseInt(lower.slice(2), 16) || 32);
      if (lower.startsWith("#"))
        return String.fromCodePoint(parseInt(lower.slice(1), 10) || 32);
      return match;
    },
  );
}

function stripDangerousHtml(html: string) {
  let cleaned = html;
  let removedBlocks = 0;
  for (const tag of DANGEROUS_HTML_BLOCKS) {
    const paired = new RegExp(
      `<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`,
      "gi",
    );
    cleaned = cleaned.replace(paired, () => {
      removedBlocks++;
      return " ";
    });
    const selfClosing = new RegExp(`<${tag}\\b[^>]*\\/?>`, "gi");
    cleaned = cleaned.replace(selfClosing, () => {
      removedBlocks++;
      return " ";
    });
  }
  cleaned = cleaned.replace(/<!--[\s\S]*?-->/g, " ");
  cleaned = cleaned.replace(/<\?[\s\S]*?\?>/g, " ");
  return { cleaned, removedBlocks };
}

type InlineRun = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  code?: boolean;
};

type HtmlBlock = {
  kind: "paragraph" | "heading" | "listItem" | "pre" | "hr" | "tableRow";
  level?: number;
  ordered?: boolean;
  indent?: number;
  inlines: InlineRun[];
};

const ALLOWED_HTML_TAGS = new Set([
  "p",
  "div",
  "section",
  "article",
  "header",
  "footer",
  "main",
  "aside",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "ul",
  "ol",
  "li",
  "pre",
  "code",
  "blockquote",
  "table",
  "thead",
  "tbody",
  "tfoot",
  "tr",
  "td",
  "th",
  "caption",
  "strong",
  "b",
  "em",
  "i",
  "u",
  "s",
  "del",
  "ins",
  "mark",
  "small",
  "big",
  "sub",
  "sup",
  "span",
  "a",
  "br",
  "hr",
  "dl",
  "dt",
  "dd",
  "figure",
  "figcaption",
]);

function parseSafeHtmlBlocks(html: string): HtmlBlock[] {
  const { cleaned } = stripDangerousHtml(html);
  const blocks: HtmlBlock[] = [];
  const listStack: { ordered: boolean; counter: number }[] = [];
  let currentInlines: InlineRun[] = [];
  let currentKind: HtmlBlock["kind"] = "paragraph";
  let currentLevel: number | undefined;
  let currentOrdered = false;
  let currentIndent = 0;
  let preDepth = 0;
  let preText = "";
  let bold = 0;
  let italic = 0;
  let underline = 0;
  let code = 0;
  let blockquote = 0;
  let inTableRow = false;
  let tableCells: string[] = [];
  let currentCell = "";

  const flush = () => {
    const inlines = currentInlines;
    currentInlines = [];
    const hasText = inlines.some((run) => run.text.trim().length > 0);
    if (hasText) {
      blocks.push({
        kind: currentKind,
        level: currentLevel,
        ordered: currentOrdered,
        indent: currentIndent + blockquote * 18,
        inlines,
      });
    }
    currentKind = "paragraph";
    currentLevel = undefined;
    currentOrdered = false;
  };

  const appendText = (raw: string) => {
    const text = decodeHtmlEntities(raw);
    if (inTableRow) {
      currentCell += text.replace(/\s+/g, " ");
      return;
    }
    if (preDepth > 0) {
      preText += text;
      return;
    }
    if (!text) return;
    const last = currentInlines[currentInlines.length - 1];
    const style = {
      bold: bold > 0,
      italic: italic > 0,
      underline: underline > 0,
      code: code > 0,
    };
    if (
      last &&
      Boolean(last.bold) === style.bold &&
      Boolean(last.italic) === style.italic &&
      Boolean(last.underline) === style.underline &&
      Boolean(last.code) === style.code
    )
      last.text += text;
    else currentInlines.push({ text, ...style });
  };

  const tokenPattern = /<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>|([^<]+)/g;
  let match: RegExpExecArray | null;
  while ((match = tokenPattern.exec(cleaned))) {
    const rawTag = match[0];
    const tagName = match[1]?.toLowerCase();
    if (!tagName) {
      if (match[2] !== undefined) appendText(match[2]);
      continue;
    }
    if (!ALLOWED_HTML_TAGS.has(tagName)) continue;
    const closing = rawTag.startsWith("</");
    const selfClosing =
      /\/>\s*$/.test(rawTag) || tagName === "br" || tagName === "hr";
    if (tagName === "br") {
      if (preDepth > 0) preText += "\n";
      else appendText("\n");
      continue;
    }
    if (tagName === "hr") {
      flush();
      blocks.push({ kind: "hr", inlines: [] });
      continue;
    }
    if (preDepth > 0 && tagName === "pre") {
      if (closing) {
        preDepth = Math.max(0, preDepth - 1);
        if (preDepth === 0) {
          const text = decodeHtmlEntities(preText).replace(/\r\n?/g, "\n");
          preText = "";
          if (text.trim())
            blocks.push({
              kind: "pre",
              indent: currentIndent + blockquote * 18,
              inlines: [{ text, code: true }],
            });
        }
      } else if (!selfClosing) preDepth++;
      continue;
    }
    if (preDepth > 0) {
      // Ignore markup nested inside <pre>; text is captured by the text token.
      continue;
    }
    if (tagName === "strong" || tagName === "b") {
      bold = closing ? Math.max(0, bold - 1) : bold + 1;
      continue;
    }
    if (tagName === "em" || tagName === "i") {
      italic = closing ? Math.max(0, italic - 1) : italic + 1;
      continue;
    }
    if (tagName === "u" || tagName === "ins") {
      underline = closing ? Math.max(0, underline - 1) : underline + 1;
      continue;
    }
    if (tagName === "code") {
      code = closing ? Math.max(0, code - 1) : code + 1;
      continue;
    }
    if (tagName === "blockquote") {
      if (!closing) flush();
      blockquote = closing ? Math.max(0, blockquote - 1) : blockquote + 1;
      if (closing) flush();
      continue;
    }
    if (tagName === "ul" || tagName === "ol") {
      flush();
      if (closing) listStack.pop();
      else listStack.push({ ordered: tagName === "ol", counter: 0 });
      currentIndent = listStack.length > 0 ? (listStack.length - 1) * 16 : 0;
      continue;
    }
    if (tagName === "li") {
      flush();
      if (closing) {
        currentIndent = listStack.length > 1 ? (listStack.length - 1) * 16 : 0;
        continue;
      }
      const list = listStack[listStack.length - 1] ?? {
        ordered: false,
        counter: 0,
      };
      list.counter++;
      currentKind = "listItem";
      currentOrdered = list.ordered;
      currentIndent = (listStack.length - 1) * 16;
      appendText(list.ordered ? `${list.counter}. ` : "- ");
      continue;
    }
    if (tagName === "table") {
      flush();
      continue;
    }
    if (tagName === "tr") {
      flush();
      if (closing) {
        inTableRow = false;
        const cells = tableCells.filter((cell) => cell.trim().length > 0);
        tableCells = [];
        if (cells.length)
          blocks.push({
            kind: "tableRow",
            inlines: [{ text: cells.join("  |  ") }],
          });
      } else {
        inTableRow = true;
        tableCells = [];
        currentCell = "";
      }
      continue;
    }
    if (tagName === "td" || tagName === "th") {
      if (closing) {
        tableCells.push(currentCell.trim());
        currentCell = "";
      }
      continue;
    }
    if (tagName === "pre") {
      flush();
      if (!selfClosing) {
        preDepth = 1;
        preText = "";
      }
      continue;
    }
    if (/^h[1-6]$/.test(tagName)) {
      if (closing) {
        flush();
      } else {
        flush();
        currentKind = "heading";
        currentLevel = Number(tagName.slice(1));
      }
      continue;
    }
    if (
      [
        "p",
        "div",
        "section",
        "article",
        "header",
        "footer",
        "main",
        "aside",
        "dd",
        "dt",
        "figure",
        "figcaption",
        "caption",
      ].includes(tagName)
    ) {
      if (closing) flush();
      else if (
        [
          "p",
          "div",
          "section",
          "article",
          "header",
          "footer",
          "main",
          "aside",
          "figure",
          "figcaption",
        ].includes(tagName)
      )
        flush();
      continue;
    }
    // Remaining inline formatting tags (span, a, small, sub, sup, mark, s…)
    // contribute text without applying unsupported styling.
  }
  if (preDepth > 0 && preText.trim()) {
    blocks.push({
      kind: "pre",
      indent: blockquote * 18,
      inlines: [{ text: decodeHtmlEntities(preText), code: true }],
    });
  }
  if (inTableRow && (currentCell || tableCells.length)) {
    tableCells.push(currentCell.trim());
    const cells = tableCells.filter((cell) => cell.trim().length > 0);
    if (cells.length)
      blocks.push({
        kind: "tableRow",
        inlines: [{ text: cells.join("  |  ") }],
      });
  }
  flush();
  return blocks;
}

type StyledToken = {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  code?: boolean;
  newline?: boolean;
};

function tokenizeInlineRuns(inlines: InlineRun[]): StyledToken[] {
  const tokens: StyledToken[] = [];
  for (const run of inlines) {
    const normalized = run.text.replace(/\r\n?/g, "\n");
    for (const part of normalized.split(/(\n)/)) {
      if (part === "\n") {
        tokens.push({ text: "\n", newline: true });
        continue;
      }
      if (!part) continue;
      const pieces = part.match(/\S+\s*|\s+/g) ?? [];
      for (const piece of pieces) {
        tokens.push({
          text: piece,
          bold: run.bold,
          italic: run.italic,
          underline: run.underline,
          code: run.code,
        });
      }
    }
  }
  return tokens;
}

export type HtmlToPdfOptions = {
  html: string;
  fontSize?: number;
  size?: PageSizeOption;
  width?: number;
  height?: number;
  orientation?: "portrait" | "landscape";
  margins?: number;
  title?: string;
};

export type HtmlToPdfResult = {
  bytes: Uint8Array;
  pageCount: number;
  blockCount: number;
  removedDangerousBlocks: number;
  size: number;
  warnings: string[];
};

const HEADING_SCALE: Record<number, number> = {
  1: 2.1,
  2: 1.75,
  3: 1.45,
  4: 1.25,
  5: 1.1,
  6: 1,
};

/** Convert a safe, sanitized HTML subset to PDF without scripts, CSS or network access. */
export async function htmlToPdf(
  options: HtmlToPdfOptions,
): Promise<HtmlToPdfResult> {
  const html = String(options.html ?? "");
  if (!html.trim())
    throw new PdfEngineError("INVALID_INPUT", "Paste some HTML to convert.");
  if (html.length > 200_000)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "HTML input is limited to 200,000 characters.",
    );
  const baseFontSize = Number(options.fontSize ?? 12);
  if (!Number.isFinite(baseFontSize) || baseFontSize < 6 || baseFontSize > 48)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Base font size must be between 6 and 48.",
    );
  const margins = Number(options.margins ?? 54);
  if (!Number.isFinite(margins) || margins < 0 || margins > 200)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "Margins must be between 0 and 200 points.",
    );
  const { width, height } = resolvePageSize({
    size: options.size ?? "a4",
    width: options.width,
    height: options.height,
    orientation: options.orientation ?? "portrait",
  });
  const { cleaned, removedBlocks } = stripDangerousHtml(html);
  if (/<\s*(script|iframe|object|embed)\b/i.test(cleaned))
    throw new PdfEngineError(
      "UNSAFE_HTML",
      "The HTML contains active content that cannot be converted safely.",
    );
  const blocks = parseSafeHtmlBlocks(html);
  if (!blocks.length)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "No readable text was found in the HTML. Paste body text with headings or paragraphs.",
    );
  if (blocks.length > 5000)
    throw new PdfEngineError(
      "INVALID_INPUT",
      "The HTML contains too many blocks for one PDF.",
    );
  const { PDFDocument, rgb, StandardFonts } = await loadPdfLib();
  const doc = await PDFDocument.create();
  if (options.title) doc.setTitle(String(options.title).slice(0, 200));
  doc.setCreator("Utilora PDF Engine");
  doc.setProducer("Utilora PDF Engine");
  const fonts = new Map<string, PDFFont>();
  const getFont = async (key: string) => {
    let font = fonts.get(key);
    if (!font) {
      font = await doc.embedFont(
        StandardFonts[key as keyof typeof StandardFonts],
      );
      fonts.set(key, font);
    }
    return font;
  };
  const textColor = rgb(0.07, 0.09, 0.15);
  const mutedColor = rgb(0.35, 0.38, 0.45);
  const contentWidth = width - margins * 2;
  let page = doc.addPage([width, height]);
  let cursorY = height - margins;
  let blockCount = 0;
  const ensureSpace = (needed: number) => {
    if (cursorY - needed >= margins) return;
    page = doc.addPage([width, height]);
    cursorY = height - margins;
    if (doc.getPageCount() > 500)
      throw new PdfEngineError(
        "PDF_TOO_MANY_PAGES",
        "The HTML would create more than 500 pages. Shorten the content.",
      );
  };
  for (const block of blocks) {
    if (block.kind === "hr") {
      ensureSpace(12);
      cursorY -= 6;
      page.drawLine({
        start: { x: margins, y: cursorY },
        end: { x: width - margins, y: cursorY },
        thickness: 0.8,
        color: rgb(0.8, 0.82, 0.86),
      });
      cursorY -= 10;
      blockCount++;
      continue;
    }
    const indent = block.indent ?? 0;
    const usableWidth = Math.max(60, contentWidth - indent);
    let fontSize = baseFontSize;
    let family: FontOption = "helvetica";
    let boldDefault = false;
    if (block.kind === "heading") {
      fontSize =
        Math.round(
          baseFontSize * (HEADING_SCALE[block.level ?? 2] ?? 1.3) * 10,
        ) / 10;
      boldDefault = true;
      family = "helvetica";
    } else if (block.kind === "pre" || block.kind === "tableRow") {
      fontSize =
        block.kind === "pre"
          ? Math.max(8, baseFontSize - 1.5)
          : Math.max(8, baseFontSize - 1.5);
      family = "courier";
    } else if (block.kind === "listItem") {
      family = "helvetica";
    }
    const lineHeight = fontSize * (block.kind === "pre" ? 1.35 : 1.48);
    const spaceBefore =
      block.kind === "heading"
        ? Math.round(fontSize * 0.65)
        : block.kind === "listItem"
          ? 2
          : block.kind === "pre"
            ? 8
            : 0;
    const spaceAfter =
      block.kind === "heading"
        ? Math.round(fontSize * 0.35)
        : block.kind === "listItem"
          ? 2
          : 9;
    cursorY -= spaceBefore;
    type LineRun = {
      text: string;
      font: PDFFont;
      size: number;
      underline?: boolean;
      width: number;
    };
    const lines: LineRun[][] = [];
    let line: LineRun[] = [];
    let lineWidth = 0;
    const flushLine = () => {
      // Trim trailing whitespace on the line.
      const last = line[line.length - 1];
      if (last && /\s+$/.test(last.text)) {
        const trimmed = last.text.replace(/\s+$/, "");
        if (!trimmed) line.pop();
        else {
          const width = last.font.widthOfTextAtSize(trimmed, last.size);
          line[line.length - 1] = { ...last, text: trimmed, width };
        }
      }
      lines.push(line);
      line = [];
      lineWidth = 0;
    };
    const pushToken = (
      text: string,
      font: PDFFont,
      size: number,
      underline: boolean | undefined,
      style: { bold?: boolean; italic?: boolean; code?: boolean },
      raw = text,
    ) => {
      const safe = winAnsiSafe(text);
      const tokenWidth = font.widthOfTextAtSize(safe, size);
      if (line.length > 0 && lineWidth + tokenWidth > usableWidth) flushLine();
      if (tokenWidth > usableWidth) {
        // Break overly long unbroken text by characters.
        let chunk = "";
        for (const char of Array.from(safe)) {
          if (
            chunk &&
            font.widthOfTextAtSize(chunk + char, size) > usableWidth
          ) {
            line.push({
              text: chunk,
              font,
              size,
              underline,
              width: font.widthOfTextAtSize(chunk, size),
            });
            flushLine();
            chunk = char;
          } else chunk += char;
        }
        if (chunk) {
          const w = font.widthOfTextAtSize(chunk, size);
          line.push({ text: chunk, font, size, underline, width: w });
          lineWidth += w;
        }
        void raw;
        void style;
        return;
      }
      line.push({ text: safe, font, size, underline, width: tokenWidth });
      lineWidth += tokenWidth;
    };
    const tokens = tokenizeInlineRuns(block.inlines);
    for (const token of tokens) {
      if (token.newline) {
        flushLine();
        continue;
      }
      const useCode =
        token.code || block.kind === "pre" || block.kind === "tableRow";
      const familyName: FontOption = useCode ? "courier" : family;
      const fontKey = fontKeyFor(familyName, {
        bold: token.bold || boldDefault,
        italic: token.italic,
      });
      const font = await getFont(fontKey);
      const text = block.kind === "pre" ? token.text : token.text;
      if (block.kind === "pre" && /\n/.test(text)) {
        for (const part of text.split("\n")) {
          pushToken(part, font, fontSize, token.underline, token);
          flushLine();
        }
      } else {
        pushToken(text, font, fontSize, token.underline, token);
      }
    }
    if (line.length > 0) flushLine();
    for (const runs of lines) {
      ensureSpace(lineHeight);
      let x = margins + indent;
      const baseline = cursorY - fontSize;
      for (const run of runs) {
        page.drawText(run.text, {
          x,
          y: baseline,
          size: run.size,
          font: run.font,
          color:
            block.kind === "heading"
              ? rgb(0.05, 0.07, 0.12)
              : block.kind === "pre"
                ? rgb(0.16, 0.2, 0.27)
                : textColor,
        });
        if (run.underline) {
          page.drawLine({
            start: { x, y: baseline - 1.6 },
            end: { x: x + run.width, y: baseline - 1.6 },
            thickness: 0.7,
            color: mutedColor,
          });
        }
        x += run.width;
      }
      cursorY -= lineHeight;
    }
    cursorY -= spaceAfter;
    blockCount++;
  }
  const bytes = await serializePdf(doc);
  return {
    bytes,
    pageCount: doc.getPageCount(),
    blockCount,
    removedDangerousBlocks: removedBlocks,
    size: bytes.length,
    warnings: [
      "HTML conversion renders a safe structured subset (headings, paragraphs, lists, preformatted text, simple tables and inline emphasis). CSS layout, images, links and scripts are intentionally not rendered.",
    ],
  };
}
