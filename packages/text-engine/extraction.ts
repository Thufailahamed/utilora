/**
 * Text extraction helpers.
 *
 * Extraction finds candidates; it does not verify that an email address
 * exists, that a URL resolves or that a phone number is active. No network
 * request is ever made here.
 */
import { assertTextSize } from "./analysis.ts";
import { segmentWords } from "./unicode.ts";

export type ExtractOptions = {
  unique?: boolean;
  sort?: "none" | "asc" | "desc";
  limit?: number;
  caseSensitive?: boolean;
};

export type ExtractResult = {
  matches: string[];
  count: number;
  uniqueCount: number;
};

function finalize(
  values: string[],
  options: ExtractOptions = {},
): ExtractResult {
  const {
    unique = true,
    sort = "none",
    limit = 1000,
    caseSensitive = true,
  } = options;
  let matches = values;
  if (unique) {
    const seen = new Set<string>();
    matches = matches.filter((value) => {
      const key = caseSensitive ? value : value.toLocaleLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }
  if (sort !== "none")
    matches = [...matches].sort((a, b) => a.localeCompare(b));
  if (sort === "desc") matches.reverse();
  const capped = matches.slice(0, Math.min(limit, 5000));
  return {
    matches: capped,
    count: values.length,
    uniqueCount: capped.length,
  };
}

const EMAIL = /[\p{L}\p{N}._%+-]+@[\p{L}\p{N}.-]+\.[\p{L}]{2,}/gu;

export function extractEmails(
  text: string,
  options?: ExtractOptions,
): ExtractResult {
  assertTextSize(text);
  const values = [...text.matchAll(EMAIL)]
    .map((match) => match[0].replace(/[.-]+$/u, ""))
    .filter((value) => !value.startsWith(".") && !value.includes(".."));
  return finalize(values, options);
}

const URL_PATTERN = /\b(?:https?:\/\/|www\.)[^\s<>"'`\]]+/giu;

export function extractUrls(
  text: string,
  options?: ExtractOptions,
): ExtractResult {
  assertTextSize(text);
  const values = [...text.matchAll(URL_PATTERN)].map((match) =>
    match[0].replace(/[.,;:!?)\]}>'"]+$/u, ""),
  );
  return finalize(values, options);
}

const PHONE = /(?<![\d+])(?:\+?\d[\d\s().\u2013-]{5,}\d)(?!\d)/gu;

export function extractPhoneNumbers(
  text: string,
  options?: ExtractOptions,
): ExtractResult {
  assertTextSize(text);
  const values = [...text.matchAll(PHONE)]
    .map((match) => match[0].trim())
    .filter((value) => {
      const digits = value.replace(/\D/gu, "");
      return digits.length >= 7 && digits.length <= 15;
    });
  return finalize(values, options);
}

export function extractNumbers(
  text: string,
  options?: ExtractOptions & { decimals?: boolean },
): ExtractResult {
  assertTextSize(text);
  const pattern =
    options?.decimals === false ? /[-+]?\d+/g : /[-+]?\d+(?:\.\d+)?/g;
  const values = [...text.matchAll(pattern)].map((match) => match[0]);
  return finalize(values, options);
}

const HASHTAG = /(?<![\p{L}\p{N}_#])#[\p{L}\p{N}_]{1,100}/gu;

export function extractHashtags(
  text: string,
  options?: ExtractOptions,
): ExtractResult {
  assertTextSize(text);
  const values = [...text.matchAll(HASHTAG)].map((match) => match[0]);
  return finalize(values, options);
}

const MENTION = /(?<![\p{L}\p{N}_.@])@[\p{L}\p{N}_]{1,100}/gu;

export function extractMentions(
  text: string,
  options?: ExtractOptions,
): ExtractResult {
  assertTextSize(text);
  const values = [...text.matchAll(MENTION)].map((match) => match[0]);
  return finalize(values, options);
}

export type BetweenOptions = {
  start: string;
  end: string;
  includeDelimiters?: boolean;
  multiline?: boolean;
  limit?: number;
  unique?: boolean;
};

export function extractBetweenDelimiters(
  text: string,
  options: BetweenOptions,
): ExtractResult {
  assertTextSize(text);
  const {
    start,
    end,
    includeDelimiters = false,
    multiline = true,
    limit = 1000,
    unique = false,
  } = options;
  if (!start || !end) return { matches: [], count: 0, uniqueCount: 0 };
  const source = multiline ? text : text.replace(/\r?\n/gu, " ");
  const values: string[] = [];
  let cursor = 0;
  while (values.length < Math.min(limit, 5000)) {
    const from = source.indexOf(start, cursor);
    if (from === -1) break;
    const valueStart = from + start.length;
    const to = source.indexOf(end, valueStart);
    if (to === -1) break;
    values.push(
      includeDelimiters
        ? source.slice(from, to + end.length)
        : source.slice(valueStart, to),
    );
    cursor = to + end.length;
  }
  return finalize(values, { unique, limit });
}

export function extractUniqueWords(
  text: string,
  options: {
    caseSensitive?: boolean;
    minLength?: number;
    limit?: number;
    locale?: string;
  } = {},
): ExtractResult {
  assertTextSize(text);
  const {
    caseSensitive = false,
    minLength = 1,
    limit = 1000,
    locale,
  } = options;
  const seen = new Set<string>();
  const values: string[] = [];
  for (const word of segmentWords(text, locale)) {
    if (word.length < minLength) continue;
    const key = caseSensitive ? word : word.toLocaleLowerCase(locale);
    if (seen.has(key)) continue;
    seen.add(key);
    values.push(word);
    if (values.length >= Math.min(limit, 5000)) break;
  }
  return { matches: values, count: values.length, uniqueCount: values.length };
}

export type ExtractKind =
  | "emails"
  | "urls"
  | "phones"
  | "numbers"
  | "hashtags"
  | "mentions"
  | "unique-words";

export function extractByKind(
  text: string,
  kind: ExtractKind,
  options?: ExtractOptions,
): ExtractResult {
  switch (kind) {
    case "emails":
      return extractEmails(text, options);
    case "urls":
      return extractUrls(text, options);
    case "phones":
      return extractPhoneNumbers(text, options);
    case "numbers":
      return extractNumbers(text, options);
    case "hashtags":
      return extractHashtags(text, options);
    case "mentions":
      return extractMentions(text, options);
    case "unique-words":
      return extractUniqueWords(text, options);
    default:
      return { matches: [], count: 0, uniqueCount: 0 };
  }
}
