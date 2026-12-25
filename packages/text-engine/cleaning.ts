/**
 * Text cleaning and normalization.
 *
 * Every function is pure and operates on the string as given: no hidden
 * trimming or reordering unless the option is explicit. Normalization forms
 * are kept distinct (NFC vs NFD vs NFKC vs NFKD) because compatibility
 * normalization can change meaning.
 */
import { normalizeLineEndings, segmentGraphemes } from "./unicode.ts";

export type UnicodeForm = "NFC" | "NFD" | "NFKC" | "NFKD";

export type NormalizeResult = {
  result: string;
  form: UnicodeForm;
  changed: boolean;
  warning?: string;
};

export function normalizeUnicode(
  text: string,
  form: UnicodeForm = "NFC",
): NormalizeResult {
  const result = text.normalize(form);
  return {
    result,
    form,
    changed: result !== text,
    warning:
      form === "NFKC" || form === "NFKD"
        ? "Compatibility normalization can change meaning (for example ligatures, superscripts and full-width characters)."
        : undefined,
  };
}

export type WhitespaceOptions = {
  preserveParagraphs?: boolean;
  preserveTabs?: boolean;
  trim?: boolean;
};

export function collapseWhitespace(
  text: string,
  options: WhitespaceOptions = {},
): string {
  const {
    preserveParagraphs = false,
    preserveTabs = false,
    trim = false,
  } = options;
  const normalized = normalizeLineEndings(text, "lf");
  let output = normalized;
  if (!preserveTabs) output = output.replace(/\t+/g, " ");
  if (preserveParagraphs) {
    output = output
      .split(/\n{2,}/u)
      .map((paragraph) =>
        paragraph.replace(/[^\S\n]+/gu, " ").replace(/ *\n */gu, "\n"),
      )
      .join("\n\n");
  } else {
    output = output.replace(/[^\S\n]+/gu, " ").replace(/ *\n */gu, "\n");
  }
  return trim ? output.trim() : output;
}

export function removeAllWhitespace(text: string): string {
  return text.replace(/\s/gu, "");
}

export function removeEmptyLines(
  text: string,
  options: { trim?: boolean } = {},
): string {
  const lines = normalizeLineEndings(text, "lf").split("\n");
  return lines
    .filter((line) => (options.trim ? line.trim() : line).length > 0)
    .join("\n");
}

export type DedupeOptions = {
  caseSensitive?: boolean;
  trim?: boolean;
  keep?: "first" | "last";
  preserveEmptyLines?: boolean;
};

export function dedupeLines(text: string, options: DedupeOptions = {}): string {
  const {
    caseSensitive = true,
    trim = false,
    keep = "first",
    preserveEmptyLines = true,
  } = options;
  const lines = normalizeLineEndings(text, "lf").split("\n");
  const keyOf = (line: string) => {
    const value = trim ? line.trim() : line;
    return caseSensitive ? value : value.toLocaleLowerCase();
  };
  if (keep === "last") {
    const seen = new Set<string>();
    const kept: string[] = [];
    for (let index = lines.length - 1; index >= 0; index -= 1) {
      const line = lines[index] as string;
      const key = keyOf(line);
      if (key.length === 0) {
        if (preserveEmptyLines) kept.push(line);
        continue;
      }
      if (seen.has(key)) continue;
      seen.add(key);
      kept.push(line);
    }
    return kept.reverse().join("\n");
  }
  const seen = new Set<string>();
  const kept: string[] = [];
  for (const line of lines) {
    const key = keyOf(line);
    if (key.length === 0) {
      if (preserveEmptyLines) kept.push(line);
      continue;
    }
    if (seen.has(key)) continue;
    seen.add(key);
    kept.push(line);
  }
  return kept.join("\n");
}

export function removeLineBreaks(
  text: string,
  options: { replacement?: string } = {},
): string {
  return normalizeLineEndings(text, "lf").replace(
    /\n+/g,
    options.replacement ?? " ",
  );
}

const BLOCK_TAGS = new Set([
  "address",
  "article",
  "aside",
  "blockquote",
  "div",
  "dl",
  "fieldset",
  "figcaption",
  "figure",
  "footer",
  "form",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "header",
  "hr",
  "li",
  "main",
  "nav",
  "ol",
  "p",
  "pre",
  "section",
  "table",
  "tr",
  "ul",
]);

const DROPPED_TAGS = [
  "script",
  "style",
  "noscript",
  "template",
  "iframe",
  "object",
  "embed",
  "svg",
  "math",
];

export type StripHtmlOptions = {
  decodeEntities?: boolean;
  blockTagsToNewlines?: boolean;
};

const NAMED_ENTITIES: Record<string, string> = {
  amp: "&",
  lt: "<",
  gt: ">",
  quot: '"',
  apos: "'",
  nbsp: "\u00a0",
  ndash: "–",
  mdash: "—",
  hellip: "…",
  copy: "©",
  reg: "®",
  trade: "™",
  laquo: "«",
  raquo: "»",
};

export function decodeHtmlEntities(text: string): string {
  return text.replace(
    /&(#x[0-9a-fA-F]{1,6}|#\d{1,7}|[a-zA-Z][a-zA-Z0-9]{1,31});/g,
    (match, body: string) => {
      if (body.startsWith("#x") || body.startsWith("#X")) {
        const value = Number.parseInt(body.slice(2), 16);
        return safeCodePoint(value, match);
      }
      if (body.startsWith("#")) {
        const value = Number.parseInt(body.slice(1), 10);
        return safeCodePoint(value, match);
      }
      return NAMED_ENTITIES[body] ?? match;
    },
  );
}

function safeCodePoint(value: number, fallback: string): string {
  if (!Number.isFinite(value) || value <= 0 || value > 0x10ffff)
    return fallback;
  if (value >= 0xd800 && value <= 0xdfff) return fallback;
  return String.fromCodePoint(value);
}

export function stripHtmlTags(
  text: string,
  options: StripHtmlOptions = {},
): string {
  const { decodeEntities = true, blockTagsToNewlines = true } = options;
  let output = text;
  for (const tag of DROPPED_TAGS) {
    const paired = new RegExp(
      `<${tag}\\b[^>]*>[\\s\\S]*?<\\/${tag}\\s*>`,
      "gi",
    );
    const selfClosing = new RegExp(`<${tag}\\b[^>]*\\/?>`, "gi");
    output = output.replace(paired, " ").replace(selfClosing, " ");
  }
  output = output.replace(/<!--[\s\S]*?-->/g, " ");
  output = output.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1");
  output = output.replace(/<[^>]*>/g, (tag) => {
    if (!blockTagsToNewlines) return "";
    const name = tag.match(/^<\/?\s*([a-zA-Z0-9-]+)/)?.[1]?.toLowerCase();
    if (!name) return "";
    if (name === "br" || BLOCK_TAGS.has(name)) return "\n";
    return "";
  });
  if (decodeEntities) output = decodeHtmlEntities(output);
  return output
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type PunctuationOptions = {
  /** Extra characters to keep, e.g. "-'." */
  keep?: string;
};

export function removePunctuation(
  text: string,
  options: PunctuationOptions = {},
): string {
  const keep = new Set([...(options.keep ?? "")]);
  return [...text]
    .filter((char) => !/\p{P}/u.test(char) || keep.has(char))
    .join("");
}

export function removeNumbers(text: string): string {
  return text.replace(/\p{N}/gu, "");
}

export type SpecialCharacterOptions = {
  /** Extra characters to keep besides letters, numbers and whitespace. */
  keep?: string;
  /** Keep whitespace (default true). */
  keepWhitespace?: boolean;
};

export function removeSpecialCharacters(
  text: string,
  options: SpecialCharacterOptions = {},
): string {
  const { keep = "", keepWhitespace = true } = options;
  const allowed = new Set([...keep]);
  return [...text]
    .filter(
      (char) =>
        /\p{L}|\p{N}/u.test(char) ||
        (keepWhitespace && /\s/u.test(char)) ||
        allowed.has(char),
    )
    .join("");
}

function isEmojiGrapheme(grapheme: string): boolean {
  if (/\p{Extended_Pictographic}/u.test(grapheme)) return true;
  if (/\p{Regional_Indicator}/u.test(grapheme)) return true;
  if (/[\u{1F3FB}-\u{1F3FF}\u{FE0F}\u{20E3}]/u.test(grapheme)) return true;
  if (grapheme.length > 1 && grapheme.includes("\u200d")) return true;
  if (/^[0-9#*]\uFE0F?\u20E3$/u.test(grapheme)) return true;
  return false;
}

export function removeEmojis(
  text: string,
  options: { replacement?: string } = {},
): string {
  const replacement = options.replacement ?? "";
  return segmentGraphemes(text)
    .map((grapheme) => (isEmojiGrapheme(grapheme) ? replacement : grapheme))
    .join("");
}

const TRANSLITERATION: Record<string, string> = {
  ß: "ss",
  æ: "ae",
  Æ: "AE",
  œ: "oe",
  Œ: "OE",
  ø: "o",
  Ø: "O",
  ł: "l",
  Ł: "L",
  đ: "d",
  Đ: "D",
  ð: "d",
  Ð: "D",
  þ: "th",
  Þ: "Th",
  ħ: "h",
  Ħ: "H",
  ŧ: "t",
  Ŧ: "T",
  ı: "i",
};

export type AccentOptions = {
  /** Also map common letters that do not decompose (ß→ss, ø→o, …). */
  transliterate?: boolean;
};

export function removeAccents(
  text: string,
  options: AccentOptions = {},
): string {
  let output = text.normalize("NFD").replace(/\p{M}/gu, "");
  if (options.transliterate) {
    output = [...output].map((char) => TRANSLITERATION[char] ?? char).join("");
  }
  return output.normalize("NFC");
}

/** Normalize line endings and trim trailing whitespace on each line. */
export function tidyLines(text: string): string {
  return normalizeLineEndings(text, "lf")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/u, ""))
    .join("\n");
}
