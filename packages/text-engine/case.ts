/**
 * Case conversion for Unicode text and developer identifiers.
 *
 * Locale-sensitive casing uses toLocaleUpperCase/toLocaleLowerCase with an
 * explicit locale (for example "tr" for Turkish dotted/dotless i). Developer
 * cases tokenize on separators, camel boundaries, acronyms and digits.
 */
import { segmentGraphemes } from "./unicode.ts";

export type CaseTarget =
  | "upper"
  | "lower"
  | "title"
  | "sentence"
  | "camel"
  | "pascal"
  | "snake"
  | "kebab"
  | "constant"
  | "dot"
  | "toggle"
  | "capitalize"
  | "alternate";

export function toUpperCase(text: string, locale?: string): string {
  return text.toLocaleUpperCase(locale);
}

export function toLowerCase(text: string, locale?: string): string {
  return text.toLocaleLowerCase(locale);
}

const SMALL_WORDS = new Set([
  "a",
  "an",
  "and",
  "as",
  "at",
  "but",
  "by",
  "en",
  "for",
  "if",
  "in",
  "nor",
  "of",
  "on",
  "or",
  "per",
  "the",
  "to",
  "v",
  "v.",
  "via",
  "vs",
  "vs.",
]);

export type TitleCaseOptions = {
  /** ap: lowercase short prepositions; chicago: similar but keeps "via"; first: only first word. */
  style?: "ap" | "chicago" | "first";
  preserveAcronyms?: boolean;
  locale?: string;
};

function isAcronym(word: string) {
  return (
    word.length > 1 && /\p{L}/u.test(word) && word === word.toLocaleUpperCase()
  );
}

/** Title-case words while preserving surrounding punctuation and spacing. */
export function toTitleCase(
  text: string,
  options: TitleCaseOptions = {},
): string {
  const { style = "ap", preserveAcronyms = true, locale } = options;
  const wordMatches = [...text.matchAll(/[\p{L}\p{N}][\p{L}\p{N}'’.-]*/gu)];
  if (wordMatches.length === 0) return text;
  let result = "";
  let cursor = 0;
  wordMatches.forEach((match, position) => {
    const word = match[0];
    const index = match.index ?? 0;
    result += text.slice(cursor, index);
    cursor = index + word.length;
    const isFirst = position === 0;
    const isLast = position === wordMatches.length - 1;
    if (preserveAcronyms && isAcronym(word)) {
      result += word;
      return;
    }
    const lower = word.toLocaleLowerCase(locale);
    const atSentenceStart =
      isFirst || /[.!?:]\s*$/u.test(text.slice(0, index)) || style === "first";
    if (!isFirst && !isLast && SMALL_WORDS.has(lower) && !atSentenceStart) {
      result += lower;
      return;
    }
    if (lower.includes("-")) {
      result += lower
        .split("-")
        .map((part) =>
          part
            ? part.charAt(0).toLocaleUpperCase(locale) + part.slice(1)
            : part,
        )
        .join("-");
      return;
    }
    result += lower.charAt(0).toLocaleUpperCase(locale) + lower.slice(1);
  });
  return result + text.slice(cursor);
}

export type SentenceCaseOptions = {
  /** lower-rest lowercases the remaining letters; preserve leaves them. */
  mode?: "lower-rest" | "preserve";
  locale?: string;
};

export function toSentenceCase(
  text: string,
  options: SentenceCaseOptions = {},
): string {
  const { mode = "lower-rest", locale } = options;
  let output = mode === "lower-rest" ? text.toLocaleLowerCase(locale) : text;
  output = output.replace(
    /(^|[.!?。！？]\s+|\n\s*)(\p{L})/gu,
    (_match, prefix: string, letter: string) =>
      `${prefix}${letter.toLocaleUpperCase(locale)}`,
  );
  return output;
}

export type TokenizeOptions = {
  splitCase?: boolean;
  splitNumbers?: boolean;
};

/**
 * Split mixed text into identifier tokens:
 * "HTTPServer-error 2" → ["HTTP", "Server", "error", "2"]
 */
export function tokenizeIdentifier(
  text: string,
  options: TokenizeOptions = {},
): string[] {
  const { splitCase = true, splitNumbers = true } = options;
  const normalized = text
    .normalize("NFC")
    .replace(/['’]/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  if (!normalized) return [];
  if (!splitCase && !splitNumbers)
    return normalized.split(/\s+/u).filter(Boolean);
  const tokens: string[] = [];
  for (const chunk of normalized.split(/\s+/u)) {
    let current = "";
    const graphemes = segmentGraphemes(chunk);
    const isUpper = (g: string) => /\p{Lu}/u.test(g);
    const isLower = (g: string) => /\p{Ll}/u.test(g);
    const isDigit = (g: string) => /\p{N}/u.test(g);
    graphemes.forEach((g, index) => {
      const prev = graphemes[index - 1];
      const next = graphemes[index + 1];
      const boundary =
        (current.length > 0 &&
          splitCase &&
          ((isUpper(g) && prev && (isLower(prev) || isDigit(prev))) ||
            (isUpper(g) && prev && isUpper(prev) && next && isLower(next)))) ||
        (current.length > 0 &&
          splitNumbers &&
          ((isDigit(g) && prev && !isDigit(prev)) ||
            (!isDigit(g) && prev && isDigit(prev))));
      if (boundary) {
        tokens.push(current);
        current = "";
      }
      current += g;
    });
    if (current) tokens.push(current);
  }
  return tokens;
}

function joined(
  tokens: string[],
  separator: string,
  transform: (t: string, i: number) => string,
) {
  return tokens.map(transform).join(separator);
}

const lower = (token: string) => token.toLocaleLowerCase();
const upperFirst = (token: string) =>
  token.charAt(0).toLocaleUpperCase() + token.slice(1).toLocaleLowerCase();

export function toCamelCase(text: string, options?: TokenizeOptions): string {
  return joined(tokenizeIdentifier(text, options), "", (token, index) =>
    index === 0 ? lower(token) : upperFirst(token),
  );
}

export function toPascalCase(text: string, options?: TokenizeOptions): string {
  return joined(tokenizeIdentifier(text, options), "", (token) =>
    upperFirst(token),
  );
}

export function toSnakeCase(text: string, options?: TokenizeOptions): string {
  return joined(tokenizeIdentifier(text, options), "_", lower);
}

export function toKebabCase(text: string, options?: TokenizeOptions): string {
  return joined(tokenizeIdentifier(text, options), "-", lower);
}

export function toConstantCase(
  text: string,
  options?: TokenizeOptions,
): string {
  return joined(tokenizeIdentifier(text, options), "_", (token) =>
    token.toLocaleUpperCase(),
  );
}

export function toDotCase(text: string, options?: TokenizeOptions): string {
  return joined(tokenizeIdentifier(text, options), ".", lower);
}

export function toToggleCase(text: string, locale?: string): string {
  return segmentGraphemes(text)
    .map((g) => {
      const upper = g.toLocaleUpperCase(locale);
      const lowerValue = g.toLocaleLowerCase(locale);
      if (upper === lowerValue) return g;
      return g === upper ? lowerValue : upper;
    })
    .join("");
}

export type CapitalizeOptions = {
  /** Lowercase the rest of each word. */
  lowercaseRest?: boolean;
  locale?: string;
};

export function capitalizeWords(
  text: string,
  options: CapitalizeOptions = {},
): string {
  const { lowercaseRest = false, locale } = options;
  return text.replace(/[\p{L}\p{N}][\p{L}\p{N}'’]*/gu, (word) => {
    const rest = lowercaseRest
      ? word.slice(1).toLocaleLowerCase(locale)
      : word.slice(1);
    return word.charAt(0).toLocaleUpperCase(locale) + rest;
  });
}

export function toAlternateCase(
  text: string,
  options: { startWith?: "upper" | "lower"; locale?: string } = {},
): string {
  let upper = (options.startWith ?? "lower") === "upper";
  return segmentGraphemes(text)
    .map((g) => {
      const asUpper = g.toLocaleUpperCase(options.locale);
      const asLower = g.toLocaleLowerCase(options.locale);
      if (asUpper === asLower) return g;
      const value = upper ? asUpper : asLower;
      upper = !upper;
      return value;
    })
    .join("");
}

export function convertCase(
  text: string,
  target: CaseTarget,
  options: TitleCaseOptions &
    SentenceCaseOptions &
    TokenizeOptions & {
      locale?: string;
      lowercaseRest?: boolean;
      startWith?: "upper" | "lower";
    } = {},
): string {
  switch (target) {
    case "upper":
      return toUpperCase(text, options.locale);
    case "lower":
      return toLowerCase(text, options.locale);
    case "title":
      return toTitleCase(text, options);
    case "sentence":
      return toSentenceCase(text, options);
    case "camel":
      return toCamelCase(text, options);
    case "pascal":
      return toPascalCase(text, options);
    case "snake":
      return toSnakeCase(text, options);
    case "kebab":
      return toKebabCase(text, options);
    case "constant":
      return toConstantCase(text, options);
    case "dot":
      return toDotCase(text, options);
    case "toggle":
      return toToggleCase(text, options.locale);
    case "capitalize":
      return capitalizeWords(text, {
        lowercaseRest: options.lowercaseRest,
        locale: options.locale,
      });
    case "alternate":
      return toAlternateCase(text, {
        startWith: options.startWith,
        locale: options.locale,
      });
    default:
      return text;
  }
}
