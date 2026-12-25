/**
 * Text manipulation: literal find/replace, line ordering, numbering,
 * prefix/suffix, repetition, splitting and joining.
 */
import { escapeRegExp } from "./regex.ts";
import { seededRandom } from "./random.ts";
import {
  normalizeLineEndings,
  reverseGraphemes,
  segmentGraphemes,
  segmentSentences,
  segmentWords,
} from "./unicode.ts";

export type FindReplaceOptions = {
  caseSensitive?: boolean;
  wholeWord?: boolean;
  limit?: number;
};

export function findReplace(
  text: string,
  find: string,
  replace: string,
  options: FindReplaceOptions = {},
): { result: string; replacements: number } {
  if (!find) return { result: text, replacements: 0 };
  const { caseSensitive = true, wholeWord = false, limit = 0 } = options;
  if (caseSensitive && !wholeWord) {
    const parts = text.split(find);
    const replacements = parts.length - 1;
    if (limit > 0 && replacements > limit) {
      // Replace only the first `limit` occurrences.
      let output = "";
      let cursor = 0;
      for (let index = 0; index < limit; index += 1) {
        const at = text.indexOf(find, cursor);
        output += text.slice(cursor, at) + replace;
        cursor = at + find.length;
      }
      return { result: output + text.slice(cursor), replacements: limit };
    }
    return { result: parts.join(replace), replacements };
  }
  const flags = caseSensitive ? "gu" : "giu";
  const body = escapeRegExp(find);
  const pattern = wholeWord
    ? `(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`
    : body;
  const regex = new RegExp(pattern, flags);
  let replacements = 0;
  const result = text.replace(regex, (...args) => {
    if (limit > 0 && replacements >= limit) return args[0] as string;
    replacements += 1;
    return replace;
  });
  return { result, replacements };
}

export type SortLinesOptions = {
  order?: "asc" | "desc";
  mode?: "alphabetical" | "numeric" | "natural" | "length";
  caseSensitive?: boolean;
  locale?: string;
  emptyLines?: "keep" | "remove" | "end";
};

export function sortLines(
  text: string,
  options: SortLinesOptions = {},
): string {
  const {
    order = "asc",
    mode = "alphabetical",
    caseSensitive = true,
    locale,
    emptyLines = "keep",
  } = options;
  let lines = normalizeLineEndings(text, "lf").split("\n");
  if (emptyLines === "remove") lines = lines.filter((line) => line.length > 0);
  const key = (line: string) =>
    caseSensitive ? line : line.toLocaleLowerCase();
  const firstNumber = (line: string) => {
    const match = line.match(/[+-]?\d+(?:[.,]\d+)?/);
    return match ? Number(match[0].replace(",", ".")) : Number.NaN;
  };
  const collator = new Intl.Collator(locale, {
    numeric: mode === "natural",
    sensitivity: caseSensitive ? "variant" : "base",
  });
  let comparator: (a: string, b: string) => number;
  if (mode === "numeric") {
    comparator = (a, b) => {
      const na = firstNumber(a);
      const nb = firstNumber(b);
      if (Number.isNaN(na) && Number.isNaN(nb)) return collator.compare(a, b);
      if (Number.isNaN(na)) return 1;
      if (Number.isNaN(nb)) return -1;
      return na - nb;
    };
  } else if (mode === "length") {
    comparator = (a, b) =>
      segmentGraphemes(a).length - segmentGraphemes(b).length ||
      collator.compare(a, b);
  } else if (mode === "natural") {
    comparator = (a, b) => collator.compare(a, b);
  } else {
    comparator = (a, b) => collator.compare(key(a), key(b));
  }
  lines.sort(comparator);
  if (order === "desc") lines.reverse();
  if (emptyLines === "end") {
    const empty = lines.filter((line) => line.length === 0);
    lines = lines.filter((line) => line.length > 0).concat(empty);
  }
  return lines.join("\n");
}

export function shuffleLines(
  text: string,
  options: { seed?: number } = {},
): string {
  const lines = normalizeLineEndings(text, "lf").split("\n");
  const random =
    options.seed === undefined ? Math.random : seededRandom(options.seed);
  for (let index = lines.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(random() * (index + 1));
    [lines[index], lines[swap]] = [
      lines[swap] as string,
      lines[index] as string,
    ];
  }
  return lines.join("\n");
}

export type LineNumberOptions = {
  start?: number;
  separator?: string;
  pad?: boolean;
  onlyNonEmpty?: boolean;
};

export function addLineNumbers(
  text: string,
  options: LineNumberOptions = {},
): string {
  const {
    start = 1,
    separator = ". ",
    pad = false,
    onlyNonEmpty = false,
  } = options;
  const lines = normalizeLineEndings(text, "lf").split("\n");
  const width = String(start + lines.length - 1).length;
  let number = start;
  return lines
    .map((line) => {
      if (onlyNonEmpty && line.trim().length === 0) return line;
      const label = pad ? String(number).padStart(width, "0") : String(number);
      number += 1;
      return `${label}${separator}${line}`;
    })
    .join("\n");
}

export type PrefixSuffixOptions = {
  prefix?: string;
  suffix?: string;
  perLine?: boolean;
  skipEmptyLines?: boolean;
};

export function addPrefixSuffix(
  text: string,
  options: PrefixSuffixOptions = {},
): string {
  const {
    prefix = "",
    suffix = "",
    perLine = false,
    skipEmptyLines = false,
  } = options;
  if (!perLine) return `${prefix}${text}${suffix}`;
  return normalizeLineEndings(text, "lf")
    .split("\n")
    .map((line) => {
      if (skipEmptyLines && line.length === 0) return line;
      return `${prefix}${line}${suffix}`;
    })
    .join("\n");
}

export function repeatText(
  text: string,
  options: { count?: number; separator?: string; maxLength?: number } = {},
): { result: string; truncated: boolean } {
  const count = Math.min(10_000, Math.max(0, Math.trunc(options.count ?? 1)));
  const separator = options.separator ?? "";
  const maxLength = Math.min(2_000_000, options.maxLength ?? 1_000_000);
  if (count === 0) return { result: "", truncated: false };
  const pieces: string[] = [];
  let length = 0;
  for (let index = 0; index < count; index += 1) {
    const piece = index === 0 ? text : separator + text;
    if (length + piece.length > maxLength)
      return { result: pieces.join(""), truncated: true };
    pieces.push(piece);
    length += piece.length;
  }
  return { result: pieces.join(""), truncated: false };
}

export type SplitMode =
  "delimiter" | "lines" | "sentences" | "words" | "chunks";

export function splitText(
  text: string,
  options: {
    mode?: SplitMode;
    delimiter?: string;
    chunkSize?: number;
    limit?: number;
  } = {},
): string[] {
  const {
    mode = "lines",
    delimiter = ",",
    chunkSize = 1000,
    limit = 1000,
  } = options;
  let parts: string[];
  switch (mode) {
    case "delimiter":
      parts = delimiter ? text.split(delimiter) : [text];
      break;
    case "sentences":
      parts = segmentSentences(text);
      break;
    case "words":
      parts = segmentWords(text);
      break;
    case "chunks": {
      const size = Math.min(100_000, Math.max(1, chunkSize));
      parts = [];
      for (let index = 0; index < text.length; index += size)
        parts.push(text.slice(index, index + size));
      break;
    }
    case "lines":
    default:
      parts = normalizeLineEndings(text, "lf").split("\n");
      break;
  }
  return parts.slice(0, Math.min(limit, 1000));
}

export function joinLines(
  text: string,
  options: {
    separator?: string;
    trimLines?: boolean;
    removeEmptyLines?: boolean;
  } = {},
): string {
  const {
    separator = " ",
    trimLines = false,
    removeEmptyLines = false,
  } = options;
  let lines = normalizeLineEndings(text, "lf").split("\n");
  if (trimLines) lines = lines.map((line) => line.trim());
  if (removeEmptyLines) lines = lines.filter((line) => line.length > 0);
  return lines.join(separator);
}

export function reverseText(text: string): string {
  return reverseGraphemes(text);
}

/** Reverse word order while keeping whitespace runs in their original slots. */
export function reverseWords(text: string): string {
  const parts = text.split(/(\s+)/u);
  const words = parts
    .filter((part) => part.length > 0 && !/^\s+$/u.test(part))
    .reverse();
  let index = 0;
  return parts
    .map((part) => {
      if (part.length === 0 || /^\s+$/u.test(part)) return part;
      const word = words[index];
      index += 1;
      return word ?? part;
    })
    .join("");
}

export function reverseLines(text: string): string {
  return normalizeLineEndings(text, "lf").split("\n").reverse().join("\n");
}
