/**
 * Text comparison and similarity.
 *
 * Diffs use a bounded longest-common-subsequence table; similarity metrics are
 * lexical (character or token based), not semantic. A similarity score does
 * not prove plagiarism or AI authorship.
 */
import { assertTextSize } from "./analysis.ts";
import {
  normalizeLineEndings,
  segmentGraphemes,
  segmentWords,
} from "./unicode.ts";

export type DiffPart = {
  kind: "equal" | "added" | "removed";
  text: string;
};

export type DiffMode = "lines" | "words" | "characters";

export type DiffOptions = {
  mode?: DiffMode;
  ignoreCase?: boolean;
  ignoreWhitespace?: boolean;
  maxCells?: number;
};

type Token = { value: string; key: string };

function tokensFor(text: string, mode: DiffMode): Token[] {
  const values =
    mode === "lines"
      ? normalizeLineEndings(text, "lf").split(/(?<=\n)/u)
      : mode === "words"
        ? (text.match(/\s+|\S+/gu) ?? [])
        : segmentGraphemes(text);
  return values.map((value) => ({ value, key: value }));
}

function normalizeToken(token: Token, options: DiffOptions): Token {
  let key = token.key;
  if (options.ignoreWhitespace) key = key.replace(/\s+/gu, "");
  if (options.ignoreCase) key = key.toLocaleLowerCase();
  return { value: token.value, key };
}

/** Merge adjacent parts of the same kind. */
function push(parts: DiffPart[], kind: DiffPart["kind"], text: string) {
  if (!text) return;
  const last = parts[parts.length - 1];
  if (last && last.kind === kind) last.text += text;
  else parts.push({ kind, text });
}

export function diffText(
  before: string,
  after: string,
  options: DiffOptions = {},
): { parts: DiffPart[]; identical: boolean; added: number; removed: number } {
  assertTextSize(before);
  assertTextSize(after);
  const { mode = "lines", maxCells = 4_000_000 } = options;
  const a = tokensFor(before, mode).map((token) =>
    normalizeToken(token, options),
  );
  const b = tokensFor(after, mode).map((token) =>
    normalizeToken(token, options),
  );
  // Trim common prefix and suffix for speed and better output.
  let start = 0;
  while (
    start < a.length &&
    start < b.length &&
    a[start]?.key === b[start]?.key
  )
    start += 1;
  let endA = a.length;
  let endB = b.length;
  while (
    endA > start &&
    endB > start &&
    a[endA - 1]?.key === b[endB - 1]?.key
  ) {
    endA -= 1;
    endB -= 1;
  }
  const midA = a.slice(start, endA);
  const midB = b.slice(start, endB);
  const rows = midA.length + 1;
  const cols = midB.length + 1;
  if (rows * cols > maxCells)
    throw new Error(
      `These texts are too large for a ${mode}-level diff (${rows}×${cols} cells). Use a coarser mode.`,
    );
  const table = new Uint32Array(rows * cols);
  for (let i = midA.length - 1; i >= 0; i -= 1) {
    for (let j = midB.length - 1; j >= 0; j -= 1) {
      table[i * cols + j] =
        midA[i]?.key === midB[j]?.key
          ? (table[(i + 1) * cols + j + 1] ?? 0) + 1
          : Math.max(
              table[(i + 1) * cols + j] ?? 0,
              table[i * cols + j + 1] ?? 0,
            );
    }
  }
  const parts: DiffPart[] = [];
  for (let index = 0; index < start; index += 1)
    push(parts, "equal", a[index]?.value ?? "");
  let i = 0;
  let j = 0;
  while (i < midA.length && j < midB.length) {
    if (midA[i]?.key === midB[j]?.key) {
      push(parts, "equal", midA[i]?.value ?? "");
      i += 1;
      j += 1;
    } else if (
      (table[(i + 1) * cols + j] ?? 0) >= (table[i * cols + j + 1] ?? 0)
    ) {
      push(parts, "removed", midA[i]?.value ?? "");
      i += 1;
    } else {
      push(parts, "added", midB[j]?.value ?? "");
      j += 1;
    }
  }
  while (i < midA.length) {
    push(parts, "removed", midA[i]?.value ?? "");
    i += 1;
  }
  while (j < midB.length) {
    push(parts, "added", midB[j]?.value ?? "");
    j += 1;
  }
  for (let index = endA; index < a.length; index += 1)
    push(parts, "equal", a[index]?.value ?? "");
  const added = parts.filter((part) => part.kind === "added").length;
  const removed = parts.filter((part) => part.kind === "removed").length;
  return {
    parts,
    identical: added === 0 && removed === 0,
    added,
    removed,
  };
}

/** Levenshtein distance over grapheme clusters, bounded by maxCells. */
export function levenshteinDistance(
  a: string,
  b: string,
  options: { maxCells?: number } = {},
): number | null {
  const left = segmentGraphemes(a);
  const right = segmentGraphemes(b);
  if (left.length * right.length > (options.maxCells ?? 4_000_000)) return null;
  if (left.length === 0) return right.length;
  if (right.length === 0) return left.length;
  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  for (let i = 1; i <= left.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      current[j] = Math.min(
        (previous[j] ?? 0) + 1,
        (current[j - 1] ?? 0) + 1,
        (previous[j - 1] ?? 0) + cost,
      );
    }
    previous = current;
  }
  return previous[right.length] ?? 0;
}

export function jaccardSimilarity(
  a: Iterable<string>,
  b: Iterable<string>,
): number {
  const left = new Set(a);
  const right = new Set(b);
  if (left.size === 0 && right.size === 0) return 1;
  let intersection = 0;
  for (const value of left) if (right.has(value)) intersection += 1;
  const union = left.size + right.size - intersection;
  return union === 0 ? 1 : intersection / union;
}

export function tokenOverlap(a: Iterable<string>, b: Iterable<string>): number {
  const left = new Set(a);
  const right = new Set(b);
  if (left.size + right.size === 0) return 1;
  let intersection = 0;
  for (const value of left) if (right.has(value)) intersection += 1;
  return (2 * intersection) / (left.size + right.size);
}

function frequencies(tokens: string[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const token of tokens) map.set(token, (map.get(token) ?? 0) + 1);
  return map;
}

export function cosineSimilarity(a: string[], b: string[]): number {
  const left = frequencies(a);
  const right = frequencies(b);
  let dot = 0;
  let normLeft = 0;
  let normRight = 0;
  for (const [token, count] of left) {
    normLeft += count * count;
    dot += count * (right.get(token) ?? 0);
  }
  for (const count of right.values()) normRight += count * count;
  if (normLeft === 0 || normRight === 0) return 0;
  const value = dot / (Math.sqrt(normLeft) * Math.sqrt(normRight));
  // Floating point can produce 1.0000000000000002 for identical vectors.
  return Math.min(1, Math.max(0, value));
}

export type SimilarityReport = {
  levenshteinDistance: number | null;
  levenshteinSimilarity: number | null;
  jaccard: number;
  tokenOverlap: number;
  cosine: number;
  wordsA: number;
  wordsB: number;
  sharedWords: number;
  identical: boolean;
  note: string;
};

export function compareSimilarity(
  a: string,
  b: string,
  options: { ignoreCase?: boolean; maxCells?: number } = {},
): SimilarityReport {
  assertTextSize(a);
  assertTextSize(b);
  const { ignoreCase = true, maxCells } = options;
  const prep = (text: string) => {
    const words = segmentWords(text);
    return ignoreCase ? words.map((word) => word.toLocaleLowerCase()) : words;
  };
  const wordsA = prep(a);
  const wordsB = prep(b);
  const setA = new Set(wordsA);
  const setB = new Set(wordsB);
  let shared = 0;
  for (const word of setA) if (setB.has(word)) shared += 1;
  const distance = levenshteinDistance(
    ignoreCase ? a.toLocaleLowerCase() : a,
    ignoreCase ? b.toLocaleLowerCase() : b,
    { maxCells },
  );
  const longest = Math.max(
    segmentGraphemes(a).length,
    segmentGraphemes(b).length,
  );
  return {
    levenshteinDistance: distance,
    levenshteinSimilarity:
      distance === null ? null : longest === 0 ? 1 : 1 - distance / longest,
    jaccard: jaccardSimilarity(setA, setB),
    tokenOverlap: tokenOverlap(setA, setB),
    cosine: cosineSimilarity(wordsA, wordsB),
    wordsA: wordsA.length,
    wordsB: wordsB.length,
    sharedWords: shared,
    identical: a === b,
    note: "Lexical similarity only; it does not detect plagiarism, authorship or AI-generated content.",
  };
}

/** Exportable plain-text comparison report. */
export function diffReport(
  before: string,
  after: string,
  options: DiffOptions = {},
): string {
  const result = diffText(before, after, options);
  const lines = [
    `Text comparison (${options.mode ?? "lines"})`,
    `Identical: ${result.identical ? "yes" : "no"}`,
    "",
  ];
  for (const part of result.parts) {
    const prefix =
      part.kind === "added" ? "+ " : part.kind === "removed" ? "- " : "  ";
    for (const line of part.text.split("\n")) lines.push(prefix + line);
  }
  return lines.join("\n");
}
