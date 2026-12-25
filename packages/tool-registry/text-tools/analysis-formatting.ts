/**
 * Phase 5 text tools, groups A (analysis) and B (case and formatting).
 */
import { z } from "../zod-setup.ts";
import {
  analyzeText,
  countText,
  convertCase,
  keywordFrequency,
  readabilityScores,
  readingTime,
  segmentSentences,
  segmentWords,
  speakingTime,
  type CaseTarget,
} from "@utilora/text-engine";
import {
  field,
  makeSimple,
  makeTool,
  TEXT_FIELD,
  type TextDefineFn,
} from "./shared.ts";

export const CASE_TARGETS = [
  "upper",
  "lower",
  "title",
  "sentence",
  "camel",
  "pascal",
  "snake",
  "kebab",
  "constant",
  "dot",
  "toggle",
  "capitalize",
  "alternate",
] as const;

export function createAnalysisFormattingTools(define: TextDefineFn) {
  const tool = makeTool(define);
  const simple = makeSimple(define);

  const characterCounter = tool({
    id: "character_counter",
    name: "Character counter",
    slug: "character-counter",
    description:
      "Count user-perceived characters (graphemes), code points, UTF-16 code units, non-whitespace characters and UTF-8 bytes.",
    topics: ["count", "analysis"],
    output: z.object({
      characters: z.number().int().nonnegative(),
      codePoints: z.number().int().nonnegative(),
      codeUnits: z.number().int().nonnegative(),
      nonWhitespace: z.number().int().nonnegative(),
      utf8Bytes: z.number().int().nonnegative(),
    }),
    example: { text: "Hello 🌍 e\u0301" },
    run: ({ text }) => {
      const stats = countText(text);
      return {
        characters: stats.characters,
        codePoints: stats.codePoints,
        codeUnits: stats.codeUnits,
        nonWhitespace: stats.nonWhitespace,
        utf8Bytes: stats.bytesUtf8,
      };
    },
  });

  const sentenceCounter = tool({
    id: "sentence_counter",
    name: "Sentence counter",
    slug: "sentence-counter",
    description:
      "Count sentences with locale-aware segmentation and report the average and longest sentence length.",
    topics: ["count", "analysis"],
    output: z.object({
      sentences: z.number().int().nonnegative(),
      words: z.number().int().nonnegative(),
      averageWordsPerSentence: z.number().nonnegative(),
      longestSentence: z.string(),
    }),
    example: {
      text: "Utilora runs in your browser. It is private! Is it fast?",
    },
    run: ({ text }) => {
      const sentences = segmentSentences(text);
      const words = segmentWords(text).length;
      const longest = sentences.reduce(
        (best, sentence) => (sentence.length > best.length ? sentence : best),
        "",
      );
      return {
        sentences: sentences.length,
        words,
        averageWordsPerSentence:
          sentences.length === 0
            ? 0
            : Math.round((words / sentences.length) * 100) / 100,
        longestSentence: longest,
      };
    },
  });

  const paragraphCounter = tool({
    id: "paragraph_counter",
    name: "Paragraph counter",
    slug: "paragraph-counter",
    description:
      "Count paragraphs separated by blank lines and report the average words per paragraph.",
    topics: ["count", "analysis"],
    output: z.object({
      paragraphs: z.number().int().nonnegative(),
      lines: z.number().int().nonnegative(),
      averageWordsPerParagraph: z.number().nonnegative(),
    }),
    example: {
      text: "First paragraph here.\n\nSecond paragraph with more words.",
    },
    run: ({ text }) => {
      const stats = countText(text);
      return {
        paragraphs: stats.paragraphs,
        lines: stats.lines,
        averageWordsPerParagraph:
          stats.paragraphs === 0
            ? 0
            : Math.round((stats.words / stats.paragraphs) * 100) / 100,
      };
    },
  });

  const lineCounter = tool({
    id: "line_counter",
    name: "Line counter",
    slug: "line-counter",
    description:
      "Count lines, non-empty lines, report the longest line and detect the line ending style.",
    topics: ["count", "analysis"],
    output: z.object({
      lines: z.number().int().nonnegative(),
      nonEmptyLines: z.number().int().nonnegative(),
      longestLine: z.number().int().nonnegative(),
      lineEnding: z.enum(["lf", "crlf", "cr", "none"]),
    }),
    example: { text: "first line\nsecond line\n\nlonger third line" },
    run: ({ text }) => {
      const lines = text.split(/\r\n|\r|\n/u);
      return {
        lines: text.length === 0 ? 0 : lines.length,
        nonEmptyLines: lines.filter((line) => line.trim().length > 0).length,
        longestLine: lines.reduce(
          (longest, line) => Math.max(longest, line.length),
          0,
        ),
        lineEnding: countText(text).lineEnding,
      };
    },
  });

  const readingTimeTool = tool({
    id: "reading_time",
    name: "Reading time calculator",
    slug: "reading-time",
    description:
      "Estimate reading time from the word count at a configurable reading speed.",
    topics: ["count", "analysis"],
    options: {
      wordsPerMinute: z.number().int().min(50).max(600).default(200),
    },
    output: z.object({
      words: z.number().int().nonnegative(),
      wordsPerMinute: z.number().int().positive(),
      minutes: z.number().nonnegative(),
      seconds: z.number().int().nonnegative(),
      label: z.string(),
    }),
    example: { text: "A short article. ".repeat(200), wordsPerMinute: 200 },
    fields: [TEXT_FIELD, field("wordsPerMinute", "Reading speed", "number")],
    run: ({ text, wordsPerMinute }) =>
      readingTime(segmentWords(text).length, wordsPerMinute),
  });

  const speakingTimeTool = tool({
    id: "speaking_time",
    name: "Speaking time calculator",
    slug: "speaking-time",
    description:
      "Estimate how long text takes to speak aloud at a configurable pace.",
    topics: ["count", "analysis"],
    options: {
      wordsPerMinute: z.number().int().min(50).max(400).default(130),
    },
    output: z.object({
      words: z.number().int().nonnegative(),
      wordsPerMinute: z.number().int().positive(),
      minutes: z.number().nonnegative(),
      seconds: z.number().int().nonnegative(),
      label: z.string(),
    }),
    example: { text: "Welcome to Utilora. ".repeat(100), wordsPerMinute: 130 },
    fields: [TEXT_FIELD, field("wordsPerMinute", "Speaking speed", "number")],
    run: ({ text, wordsPerMinute }) =>
      speakingTime(segmentWords(text).length, wordsPerMinute),
  });

  const keywordFrequencyTool = tool({
    id: "keyword_frequency",
    name: "Keyword frequency analyzer",
    slug: "keyword-frequency",
    description:
      "Rank the most frequent words with counts and share, optionally filtering common stop words.",
    topics: ["count", "analysis"],
    options: {
      limit: z.number().int().min(1).max(100).default(20),
      minLength: z.number().int().min(1).max(50).default(2),
      caseSensitive: z.boolean().default(false),
    },
    output: z.object({
      keywords: z.array(
        z.object({
          word: z.string(),
          count: z.number().int().positive(),
          frequency: z.number().nonnegative(),
        }),
      ),
      uniqueWords: z.number().int().nonnegative(),
      totalWords: z.number().int().nonnegative(),
    }),
    example: {
      text: "browser processing keeps files private. Browser tools are fast.",
    },
    fields: [
      TEXT_FIELD,
      field("limit", "Maximum keywords", "number"),
      field("minLength", "Minimum word length", "number"),
      field("caseSensitive", "Case sensitive", "boolean"),
    ],
    run: ({ text, limit, minLength, caseSensitive }) => {
      const stats = countText(text);
      return {
        keywords: keywordFrequency(text, {
          limit,
          minLength,
          caseSensitive,
        }),
        uniqueWords: stats.uniqueWords,
        totalWords: stats.words,
      };
    },
  });

  const readabilityTool = tool({
    id: "readability_analyzer",
    name: "Readability analyzer",
    slug: "readability",
    description:
      "Estimate English readability with Flesch, Flesch-Kincaid, Gunning Fog, ARI and Coleman-Liau scores.",
    topics: ["count", "analysis"],
    output: z.object({
      applicable: z.boolean(),
      reason: z.string().optional(),
      words: z.number().int().nonnegative(),
      sentences: z.number().int().nonnegative(),
      syllables: z.number().int().nonnegative(),
      complexWords: z.number().int().nonnegative(),
      fleschReadingEase: z.number().nullable(),
      fleschKincaidGrade: z.number().nullable(),
      gunningFog: z.number().nullable(),
      automatedReadabilityIndex: z.number().nullable(),
      colemanLiauIndex: z.number().nullable(),
      averageGradeLevel: z.number().nullable(),
      interpretation: z.string(),
    }),
    example: {
      text: "The quick brown fox jumps over the lazy dog. It was a sunny afternoon.",
    },
    run: ({ text }) => readabilityScores(text),
  });

  const statisticsTool = tool({
    id: "text_statistics",
    name: "Text statistics analyzer",
    slug: "text-statistics",
    description:
      "A comprehensive text report: counts, averages, reading and speaking time, readability and top keywords.",
    topics: ["count", "analysis"],
    options: {
      wordsPerMinute: z.number().int().min(50).max(600).default(200),
      speakingWordsPerMinute: z.number().int().min(50).max(400).default(130),
    },
    output: z.object({
      words: z.number().int().nonnegative(),
      characters: z.number().int().nonnegative(),
      sentences: z.number().int().nonnegative(),
      paragraphs: z.number().int().nonnegative(),
      lines: z.number().int().nonnegative(),
      uniqueWords: z.number().int().nonnegative(),
      averageWordLength: z.number().nonnegative(),
      averageSentenceLength: z.number().nonnegative(),
      readingMinutes: z.number().nonnegative(),
      speakingMinutes: z.number().nonnegative(),
      fleschReadingEase: z.number().nullable(),
      gradeLevel: z.number().nullable(),
      topKeywords: z.array(
        z.object({
          word: z.string(),
          count: z.number(),
          frequency: z.number(),
        }),
      ),
    }),
    example: {
      text: "Utilora processes text locally. Your writing never leaves the browser. Fast, private tools help everyone.",
    },
    fields: [
      TEXT_FIELD,
      field("wordsPerMinute", "Reading speed", "number"),
      field("speakingWordsPerMinute", "Speaking speed", "number"),
    ],
    run: ({ text, wordsPerMinute, speakingWordsPerMinute }) => {
      const report = analyzeText(text, {
        wordsPerMinute,
        speakingWordsPerMinute,
      });
      return {
        words: report.words,
        characters: report.characters,
        sentences: report.sentences,
        paragraphs: report.paragraphs,
        lines: report.lines,
        uniqueWords: report.uniqueWords,
        averageWordLength: report.averageWordLength,
        averageSentenceLength: report.averageSentenceLength,
        readingMinutes: Math.round(report.readingTime.minutes * 100) / 100,
        speakingMinutes: Math.round(report.speakingTime.minutes * 100) / 100,
        fleschReadingEase: report.readability.fleschReadingEase,
        gradeLevel: report.readability.averageGradeLevel,
        topKeywords: report.topKeywords.slice(0, 5),
      };
    },
  });

  /* Group B: case and formatting */

  const caseConverter = simple({
    id: "case_converter",
    name: "Universal case converter",
    slug: "case-converter",
    description:
      "Convert text to any supported case: upper, lower, title, sentence, camel, pascal, snake, kebab, constant, dot, toggle, capitalize or alternate.",
    topics: ["transform", "case"],
    options: {
      target: z.enum(CASE_TARGETS).default("snake"),
      preserveAcronyms: z.boolean().default(true),
      lowercaseRest: z.boolean().default(false),
    },
    example: { text: "Hello World from Utilora", target: "snake" },
    fields: [
      TEXT_FIELD,
      field("target", "Target case", "select", CASE_TARGETS),
      field("preserveAcronyms", "Preserve acronyms in title case", "boolean"),
      field("lowercaseRest", "Lowercase the rest of each word", "boolean"),
    ],
    run: ({ text, target, preserveAcronyms, lowercaseRest }) =>
      convertCase(text, target as CaseTarget, {
        preserveAcronyms,
        lowercaseRest,
      }),
  });

  const uppercase = simple({
    id: "uppercase_converter",
    name: "Uppercase converter",
    slug: "uppercase",
    description: "Convert text to UPPERCASE using locale-aware Unicode casing.",
    topics: ["transform", "case"],
    example: { text: "Hello world" },
    run: ({ text }) => text.toLocaleUpperCase(),
  });

  const lowercase = simple({
    id: "lowercase_converter",
    name: "Lowercase converter",
    slug: "lowercase",
    description: "Convert text to lowercase using locale-aware Unicode casing.",
    topics: ["transform", "case"],
    example: { text: "Hello WORLD" },
    run: ({ text }) => text.toLocaleLowerCase(),
  });

  const titleCase = simple({
    id: "title_case_converter",
    name: "Title case converter",
    slug: "title-case",
    description:
      "Capitalize major words and keep short articles and prepositions lowercase, with acronym preservation.",
    topics: ["transform", "case"],
    options: { preserveAcronyms: z.boolean().default(true) },
    example: { text: "the war of the worlds" },
    fields: [
      TEXT_FIELD,
      field("preserveAcronyms", "Preserve acronyms", "boolean"),
    ],
    run: ({ text, preserveAcronyms }) =>
      convertCase(text, "title", { preserveAcronyms }),
  });

  const sentenceCase = simple({
    id: "sentence_case_converter",
    name: "Sentence case converter",
    slug: "sentence-case",
    description:
      "Capitalize the first letter of each sentence and optionally lowercase the rest.",
    topics: ["transform", "case"],
    options: {
      mode: z.enum(["lower-rest", "preserve"]).default("lower-rest"),
    },
    example: { text: "THIS IS A SENTENCE. AND ANOTHER ONE!" },
    fields: [
      TEXT_FIELD,
      field("mode", "Mode", "select", ["lower-rest", "preserve"]),
    ],
    run: ({ text, mode }) => convertCase(text, "sentence", { mode }),
  });

  const camelCase = simple({
    id: "camel_case_converter",
    name: "Camel case converter",
    slug: "camel-case",
    description:
      "Convert words and identifiers to camelCase, handling separators, acronyms and numbers.",
    topics: ["transform", "case"],
    example: { text: "Hello world example" },
    run: ({ text }) => convertCase(text, "camel"),
  });

  const pascalCase = simple({
    id: "pascal_case_converter",
    name: "Pascal case converter",
    slug: "pascal-case",
    description:
      "Convert words and identifiers to PascalCase for class and type names.",
    topics: ["transform", "case"],
    example: { text: "hello world example" },
    run: ({ text }) => convertCase(text, "pascal"),
  });

  const snakeCase = simple({
    id: "snake_case_converter",
    name: "Snake case converter",
    slug: "snake-case",
    description:
      "Convert words and identifiers to snake_case, splitting camel boundaries and acronyms.",
    topics: ["transform", "case"],
    example: { text: "HTTPServer error" },
    run: ({ text }) => convertCase(text, "snake"),
  });

  const kebabCase = simple({
    id: "kebab_case_converter",
    name: "Kebab case converter",
    slug: "kebab-case",
    description:
      "Convert words and identifiers to kebab-case, ideal for URLs and CSS names.",
    topics: ["transform", "case"],
    example: { text: "Hello World Example" },
    run: ({ text }) => convertCase(text, "kebab"),
  });

  const toggleCase = simple({
    id: "toggle_case_converter",
    name: "Toggle case converter",
    slug: "toggle-case",
    description: "Swap the case of every letter: UPPER becomes lower and back.",
    topics: ["transform", "case"],
    example: { text: "Hello World" },
    run: ({ text }) => convertCase(text, "toggle"),
  });

  const capitalizeWordsTool = simple({
    id: "capitalize_words",
    name: "Capitalize words",
    slug: "capitalize-words",
    description:
      "Capitalize the first letter of every word, optionally lowercasing the rest.",
    topics: ["transform", "case"],
    options: { lowercaseRest: z.boolean().default(false) },
    example: { text: "hello world from utilora" },
    fields: [
      TEXT_FIELD,
      field("lowercaseRest", "Lowercase the rest", "boolean"),
    ],
    run: ({ text, lowercaseRest }) =>
      convertCase(text, "capitalize", { lowercaseRest }),
  });

  const alternateCase = simple({
    id: "alternate_case_converter",
    name: "Alternate case converter",
    slug: "alternate-case",
    description:
      "Alternate letter casing (aLtErNaTiNg) across letters while leaving spaces and punctuation in place.",
    topics: ["transform", "case"],
    options: { startWith: z.enum(["upper", "lower"]).default("lower") },
    example: { text: "Hello world" },
    fields: [
      TEXT_FIELD,
      field("startWith", "Start with", "select", ["upper", "lower"]),
    ],
    run: ({ text, startWith }) => convertCase(text, "alternate", { startWith }),
  });

  return [
    characterCounter,
    sentenceCounter,
    paragraphCounter,
    lineCounter,
    readingTimeTool,
    speakingTimeTool,
    keywordFrequencyTool,
    readabilityTool,
    statisticsTool,
    caseConverter,
    uppercase,
    lowercase,
    titleCase,
    sentenceCase,
    camelCase,
    pascalCase,
    snakeCase,
    kebabCase,
    toggleCase,
    capitalizeWordsTool,
    alternateCase,
  ] as const;
}
