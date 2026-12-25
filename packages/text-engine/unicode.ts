/**
 * Unicode-aware primitives shared by every text-engine module.
 *
 * Counting conventions used across Utilora:
 * - bytes: UTF-8 bytes produced by TextEncoder
 * - code units: JavaScript string `.length` (UTF-16)
 * - code points: `[...text].length`
 * - graphemes: user-perceived characters via Intl.Segmenter (fallback: code points)
 *
 * Never treat `.length` as a character count for user-facing output.
 */

export function detectLineEndings(text: string): "lf" | "crlf" | "cr" | "none" {
  if (text.includes("\r\n")) return "crlf";
  if (text.includes("\r")) return "cr";
  if (text.includes("\n")) return "lf";
  return "none";
}

export function normalizeLineEndings(
  text: string,
  target: "lf" | "crlf" | "cr" = "lf",
) {
  const sequence = target === "lf" ? "\n" : target === "crlf" ? "\r\n" : "\r";
  return text.replace(/\r\n|\r|\n/g, sequence);
}

type WordSegment = { segment: string; isWordLike?: boolean };
type SegmenterLike = {
  segment(input: string): Iterable<WordSegment>;
};
type SegmenterConstructor = new (
  locale?: string,
  options?: { granularity: string },
) => SegmenterLike;

function segmenterConstructor(): SegmenterConstructor | undefined {
  if (typeof Intl === "undefined") return undefined;
  const candidate = (Intl as unknown as { Segmenter?: SegmenterConstructor })
    .Segmenter;
  return typeof candidate === "function" ? candidate : undefined;
}

export function segmentWords(text: string, locale?: string): string[] {
  const Segmenter = segmenterConstructor();
  if (Segmenter) {
    const segmenter = new Segmenter(locale, { granularity: "word" });
    return [...segmenter.segment(text)]
      .filter((item) => item.isWordLike)
      .map((item) => item.segment);
  }
  return text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu) ?? [];
}

export function segmentGraphemes(text: string): string[] {
  const Segmenter = segmenterConstructor();
  if (Segmenter) {
    return [
      ...new Segmenter(undefined, { granularity: "grapheme" }).segment(text),
    ].map((item) => item.segment);
  }
  return [...text];
}

export function segmentSentences(text: string, locale?: string): string[] {
  const Segmenter = segmenterConstructor();
  if (Segmenter) {
    return [...new Segmenter(locale, { granularity: "sentence" }).segment(text)]
      .map((item) => item.segment.trim())
      .filter(Boolean);
  }
  return text
    .split(/(?<=[.!?。！？])\s+/u)
    .map((item) => item.trim())
    .filter(Boolean);
}

/** Words with their offsets, useful for comparison and extraction UIs. */
export function segmentWordRanges(
  text: string,
  locale?: string,
): { word: string; index: number }[] {
  const Segmenter = segmenterConstructor();
  if (!Segmenter) {
    return [...text.matchAll(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)].map(
      (match) => ({ word: match[0], index: match.index ?? 0 }),
    );
  }
  const segmenter = new Segmenter(locale, { granularity: "word" });
  return [...segmenter.segment(text)]
    .filter((item) => item.isWordLike)
    .map((item) => ({
      word: item.segment,
      index: (item as { index?: number }).index ?? 0,
    }));
}

export function codePoints(text: string): string[] {
  return [...text];
}

export function graphemeCount(text: string): number {
  return segmentGraphemes(text).length;
}

export function codePointCount(text: string): number {
  return codePoints(text).length;
}

export function utf8Bytes(text: string): Uint8Array {
  return new TextEncoder().encode(text);
}

export function utf8ByteLength(text: string): number {
  return utf8Bytes(text).length;
}

/** Reverse by grapheme cluster so emoji and combining marks stay intact. */
export function reverseGraphemes(text: string): string {
  return segmentGraphemes(text).reverse().join("");
}
