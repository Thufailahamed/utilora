/**
 * Text analysis: counting, readability and keyword statistics.
 *
 * All counts are Unicode aware. Readability formulas are English-language
 * estimates (they assume Latin script and English syllables); they are
 * reported as inapplicable rather than misleading for other scripts.
 */
import {
  detectLineEndings,
  segmentGraphemes,
  segmentSentences,
  segmentWords,
  utf8ByteLength,
} from "./unicode.ts";

export const MAX_TEXT_CHARS = 250_000;

export function assertTextSize(text: string, limit = MAX_TEXT_CHARS) {
  if (text.length > limit)
    throw new Error(`Text input exceeds the ${limit} character limit.`);
  return text;
}

export type TextStatistics = {
  /** Grapheme clusters (user-perceived characters). */
  characters: number;
  /** UTF-16 code units, i.e. JavaScript string length. */
  codeUnits: number;
  codePoints: number;
  graphemes: number;
  nonWhitespace: number;
  words: number;
  uniqueWords: number;
  sentences: number;
  paragraphs: number;
  lines: number;
  bytesUtf8: number;
  readingMinutes: number;
  lineEnding: "lf" | "crlf" | "cr" | "none";
};

export function countText(text: string): TextStatistics {
  assertTextSize(text);
  const words = segmentWords(text);
  const trimmed = text.trim();
  const graphemes = segmentGraphemes(text).length;
  return {
    characters: graphemes,
    codeUnits: text.length,
    codePoints: [...text].length,
    graphemes,
    nonWhitespace: segmentGraphemes(text.replace(/\s/gu, "")).length,
    words: words.length,
    uniqueWords: new Set(words.map((word) => word.toLocaleLowerCase())).size,
    sentences: trimmed ? segmentSentences(text).length : 0,
    paragraphs: trimmed ? trimmed.split(/\n\s*\n/u).length : 0,
    lines: text.length === 0 ? 0 : text.split(/\r\n|\r|\n/u).length,
    bytesUtf8: utf8ByteLength(text),
    readingMinutes: words.length / 200,
    lineEnding: detectLineEndings(text),
  };
}

export type TimeEstimate = {
  words: number;
  wordsPerMinute: number;
  minutes: number;
  seconds: number;
  label: string;
};

export function readingTime(words: number, wordsPerMinute = 200): TimeEstimate {
  const rate = Math.min(600, Math.max(50, wordsPerMinute));
  const minutes = words / rate;
  return {
    words,
    wordsPerMinute: rate,
    minutes,
    seconds: Math.round(minutes * 60),
    label: formatDuration(minutes),
  };
}

export function speakingTime(
  words: number,
  wordsPerMinute = 130,
): TimeEstimate {
  const rate = Math.min(400, Math.max(50, wordsPerMinute));
  const minutes = words / rate;
  return {
    words,
    wordsPerMinute: rate,
    minutes,
    seconds: Math.round(minutes * 60),
    label: formatDuration(minutes),
  };
}

export function formatDuration(minutes: number): string {
  const total = Math.round(minutes * 60);
  if (total < 60) return `${total} sec`;
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) return `${h} h ${m} min`;
  return s > 0 ? `${m} min ${s} sec` : `${m} min`;
}

/** Heuristic English syllable estimate; documented as approximate. */
export function countSyllables(word: string): number {
  const w = word
    .toLocaleLowerCase()
    .replace(/[^a-z]/g, "")
    .trim();
  if (!w) return 0;
  if (w.length <= 3) return 1;
  const stripped = w
    .replace(/(?:[^laeiouy]es|ed|[^laeiouy]e)$/, "")
    .replace(/^y/, "");
  const groups = stripped.match(/[aeiouy]{1,2}/g);
  return Math.max(1, groups ? groups.length : 1);
}

export type ReadabilityScores = {
  applicable: boolean;
  reason?: string;
  words: number;
  sentences: number;
  syllables: number;
  complexWords: number;
  fleschReadingEase: number | null;
  fleschKincaidGrade: number | null;
  gunningFog: number | null;
  automatedReadabilityIndex: number | null;
  colemanLiauIndex: number | null;
  averageGradeLevel: number | null;
  interpretation: string;
};

export function readabilityScores(text: string): ReadabilityScores {
  assertTextSize(text);
  const words = segmentWords(text);
  const sentences = segmentSentences(text);
  const letters = (text.match(/\p{L}/gu) ?? []).length;
  const latinLetters = (text.match(/[A-Za-z]/g) ?? []).length;
  const latinRatio = letters === 0 ? 0 : latinLetters / letters;
  const syllableTotal = words.reduce(
    (sum, word) => sum + countSyllables(word),
    0,
  );
  const complexWords = words.filter((word) => countSyllables(word) >= 3).length;
  const base = {
    words: words.length,
    sentences: sentences.length,
    syllables: syllableTotal,
    complexWords,
    fleschReadingEase: null,
    fleschKincaidGrade: null,
    gunningFog: null,
    automatedReadabilityIndex: null,
    colemanLiauIndex: null,
    averageGradeLevel: null,
  } satisfies Omit<
    ReadabilityScores,
    "applicable" | "reason" | "interpretation"
  >;
  if (words.length < 3 || sentences.length === 0) {
    return {
      ...base,
      applicable: false,
      reason: "Enter at least a few words and one sentence.",
      interpretation: "Not enough text for a readability estimate.",
    };
  }
  if (latinRatio < 0.6) {
    return {
      ...base,
      applicable: false,
      reason:
        "These formulas assume English text in Latin script; this text is mostly another script.",
      interpretation:
        "Readability formulas were not applied. Counts above are still accurate.",
    };
  }
  const wordsPerSentence = words.length / sentences.length;
  const syllablesPerWord = syllableTotal / words.length;
  const flesch = 206.835 - 1.015 * wordsPerSentence - 84.6 * syllablesPerWord;
  const fk = 0.39 * wordsPerSentence + 11.8 * syllablesPerWord - 15.59;
  const fog = 0.4 * (wordsPerSentence + 100 * (complexWords / words.length));
  const ari =
    4.71 * (text.replace(/\s/gu, "").length / words.length) +
    0.5 * wordsPerSentence -
    21.43;
  const l = (letters / words.length) * 100;
  const s = (sentences.length / words.length) * 100;
  const cli = 0.0588 * l - 0.296 * s - 15.8;
  const round = (value: number) => Math.round(value * 100) / 100;
  const grades = [fk, fog, ari, cli].map((value) =>
    Math.min(30, Math.max(0, value)),
  );
  const averageGrade = round(
    grades.reduce((sum, value) => sum + value, 0) / grades.length,
  );
  return {
    ...base,
    applicable: true,
    fleschReadingEase: round(Math.min(121, Math.max(0, flesch))),
    fleschKincaidGrade: round(Math.max(0, fk)),
    gunningFog: round(Math.max(0, fog)),
    automatedReadabilityIndex: round(Math.max(0, ari)),
    colemanLiauIndex: round(Math.max(0, cli)),
    averageGradeLevel: averageGrade,
    interpretation: describeFlesch(flesch),
  };
}

function describeFlesch(score: number): string {
  if (score >= 90) return "Very easy (about 5th grade)";
  if (score >= 80) return "Easy (about 6th grade)";
  if (score >= 70) return "Fairly easy (about 7th grade)";
  if (score >= 60) return "Plain English (8th–9th grade)";
  if (score >= 50) return "Fairly difficult (10th–12th grade)";
  if (score >= 30) return "Difficult (college level)";
  return "Very difficult (graduate level)";
}

export type KeywordFrequency = {
  word: string;
  count: number;
  /** Share of all counted words, 0–1. */
  frequency: number;
};

export type KeywordOptions = {
  limit?: number;
  minLength?: number;
  caseSensitive?: boolean;
  stopWords?: string[];
  locale?: string;
};

const DEFAULT_STOP_WORDS = new Set([
  "the",
  "be",
  "to",
  "of",
  "and",
  "a",
  "in",
  "that",
  "have",
  "i",
  "it",
  "for",
  "not",
  "on",
  "with",
  "he",
  "as",
  "you",
  "do",
  "at",
  "this",
  "but",
  "his",
  "by",
  "from",
  "they",
  "we",
  "say",
  "her",
  "she",
  "or",
  "an",
  "will",
  "my",
  "one",
  "all",
  "would",
  "there",
  "their",
  "what",
  "so",
  "up",
  "out",
  "if",
  "about",
  "who",
  "get",
  "which",
  "go",
  "me",
  "is",
  "are",
  "was",
  "were",
  "been",
  "has",
  "had",
  "can",
  "could",
  "should",
  "may",
  "might",
  "must",
  "shall",
  "than",
  "then",
  "when",
  "where",
  "why",
  "how",
  "into",
  "over",
  "under",
  "again",
  "very",
  "just",
  "also",
]);

export function keywordFrequency(
  text: string,
  options: KeywordOptions = {},
): KeywordFrequency[] {
  assertTextSize(text);
  const {
    limit = 20,
    minLength = 2,
    caseSensitive = false,
    stopWords = [],
    locale,
  } = options;
  const stop = new Set([
    ...DEFAULT_STOP_WORDS,
    ...stopWords.map((word) => word.toLowerCase()),
  ]);
  const words = segmentWords(text, locale);
  const counts = new Map<string, number>();
  let total = 0;
  for (const raw of words) {
    const word = caseSensitive ? raw : raw.toLocaleLowerCase(locale);
    if (word.length < minLength) continue;
    if (!caseSensitive && stop.has(word)) continue;
    counts.set(word, (counts.get(word) ?? 0) + 1);
    total += 1;
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], locale))
    .slice(0, Math.min(100, Math.max(1, limit)))
    .map(([word, count]) => ({
      word,
      count,
      frequency: total === 0 ? 0 : Math.round((count / total) * 10000) / 10000,
    }));
}

export type TextAnalysisOptions = {
  wordsPerMinute?: number;
  speakingWordsPerMinute?: number;
  locale?: string;
  topKeywords?: number;
};

export type TextAnalysis = TextStatistics & {
  averageWordLength: number;
  averageSentenceLength: number;
  averageParagraphLength: number;
  longestWord: string;
  readingTime: TimeEstimate;
  speakingTime: TimeEstimate;
  readability: ReadabilityScores;
  topKeywords: KeywordFrequency[];
};

export function analyzeText(
  text: string,
  options: TextAnalysisOptions = {},
): TextAnalysis {
  const stats = countText(text);
  const words = segmentWords(text, options.locale);
  const wordLengths = words.map((word) => segmentGraphemes(word).length);
  const averageWordLength =
    words.length === 0
      ? 0
      : Math.round(
          (wordLengths.reduce((sum, length) => sum + length, 0) /
            words.length) *
            100,
        ) / 100;
  return {
    ...stats,
    averageWordLength,
    averageSentenceLength:
      stats.sentences === 0
        ? 0
        : Math.round((stats.words / stats.sentences) * 100) / 100,
    averageParagraphLength:
      stats.paragraphs === 0
        ? 0
        : Math.round((stats.words / stats.paragraphs) * 100) / 100,
    longestWord: words.reduce(
      (longest, word) =>
        segmentGraphemes(word).length > segmentGraphemes(longest).length
          ? word
          : longest,
      "",
    ),
    readingTime: readingTime(stats.words, options.wordsPerMinute ?? 200),
    speakingTime: speakingTime(
      stats.words,
      options.speakingWordsPerMinute ?? 130,
    ),
    readability: readabilityScores(text),
    topKeywords: keywordFrequency(text, {
      limit: options.topKeywords ?? 10,
      locale: options.locale,
    }),
  };
}
