import {
  collapseWhitespace,
  dedupeLines,
  stripHtmlTags,
} from "@utilora/text-engine";

/** Things /text finds in a pasted text, where they are, and how to fix them. */

export type CheckId = "tags" | "spaces" | "lines" | "gaps" | "hidden" | "twice";
export type Range = [from: number, to: number];

export type Check = {
  id: CheckId;
  one: string;
  many: string;
  /** Left out of “Fix all”, because it may be meant that way. */
  ask?: true;
  find: (text: string) => Range[];
  fix: (text: string) => string;
};

/** More than anybody reads, and few enough to draw. */
const MOST = 1_000;

const matches =
  (pattern: RegExp) =>
  (text: string): Range[] => {
    const found: Range[] = [];
    for (const match of text.matchAll(pattern)) {
      found.push([match.index, match.index + match[0].length]);
      if (found.length === MOST) break;
    }
    return found;
  };

const HIDDEN = /[\u00A0\u00AD\u200B\u2060\uFEFF]/g;
const TWICE = /(?<![\p{L}\p{N}'’-])(\p{L}+)[^\S\n]+\1(?![\p{L}\p{N}'’-])/giu;

export const CHECKS: Check[] = [
  {
    id: "tags",
    one: "HTML tag",
    many: "HTML tags",
    find: matches(/<\/?[a-z][^<>\n]{0,400}>/gi),
    // A lone “<”, as in 3 < 5, is not a tag and stays.
    fix: (text) =>
      stripHtmlTags(text.replace(/<(?![a-z/!])/gi, "\uE000")).replaceAll(
        "\uE000",
        "<",
      ),
  },
  {
    id: "spaces",
    one: "stray space",
    many: "stray spaces",
    find: matches(/[^\S\n]{2,}|[^\S\n]+(?=\n|$)/g),
    fix: (text) => collapseWhitespace(text, { trim: true }),
  },
  {
    id: "lines",
    one: "repeated line",
    many: "repeated lines",
    find(text) {
      const seen = new Set<string>();
      const found: Range[] = [];
      let at = 0;
      for (const line of text.split("\n")) {
        const key = line.trim();
        if (key && seen.has(key)) found.push([at, at + line.length]);
        seen.add(key);
        at += line.length + 1;
        if (found.length === MOST) break;
      }
      return found;
    },
    fix: (text) => dedupeLines(text, { trim: true }),
  },
  {
    id: "gaps",
    one: "big gap",
    many: "big gaps",
    find: matches(/\n[^\S\n]*\n(?:[^\S\n]*\n)+/g),
    fix: (text) => text.replace(/\n[^\S\n]*\n(?:[^\S\n]*\n)+/g, "\n\n"),
  },
  {
    id: "hidden",
    one: "invisible character",
    many: "invisible characters",
    find: matches(HIDDEN),
    fix: (text) =>
      text.replace(HIDDEN, (mark) => (mark === "\u00A0" ? " " : "")),
  },
  {
    id: "twice",
    one: "word typed twice",
    many: "words typed twice",
    ask: true,
    find: matches(TWICE),
    fix: (text) => text.replace(TWICE, "$1"),
  },
];

/** Tags first, since removing them can leave spaces and gaps behind. */
export const fixAll = (text: string) =>
  ["tags", "hidden", "spaces", "lines", "gaps"]
    .reduce(
      (value, id) => CHECKS.find((check) => check.id === id)!.fix(value),
      text,
    )
    .trimEnd();

export type Mark = { from: number; to: number; id: CheckId };

/** One flat, ordered list. Where two checks overlap, the first one wins. */
export function marksOf(found: { id: CheckId; ranges: Range[] }[]): Mark[] {
  const all = found
    .flatMap(({ id, ranges }) => ranges.map(([from, to]) => ({ from, to, id })))
    .sort((a, b) => a.from - b.from || b.to - a.to);
  const flat: Mark[] = [];
  let at = 0;
  for (const mark of all) {
    if (mark.from < at) continue;
    flat.push(mark);
    at = mark.to;
  }
  return flat;
}

export const SAMPLE = `<p>Team   offsite, draft  notes</p>

We leave on Friday at the the main entrance.
Bring your badge and\u200B a warm coat.   
Bring your badge and\u200B a warm coat.



Questions? Write to maya@example.com
or see https://example.com/offsite`;
