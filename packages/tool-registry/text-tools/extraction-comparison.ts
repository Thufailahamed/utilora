/**
 * Phase 5 text tools, group E (extraction and comparison).
 */
import { z } from "../zod-setup.ts";
import {
  compareSimilarity,
  extractBetweenDelimiters,
  extractByKind,
  extractUniqueWords,
  type ExtractKind,
} from "@utilora/text-engine";
import {
  field,
  makeTool,
  TEXT_FIELD,
  textSchema,
  type TextDefineFn,
} from "./shared.ts";

const EXTRACT_KINDS: Record<
  ExtractKind,
  {
    id: string;
    name: string;
    slug: string;
    description: string;
    example: string;
  }
> = {
  emails: {
    id: "extract_emails",
    name: "Extract email addresses",
    slug: "extract-emails",
    description:
      "Find email address candidates in text. Extracted addresses are not verified and no message is sent.",
    example:
      "Contact a.b+c@example.co.uk or support@utilora.com. Invalid: not-an-email@",
  },
  urls: {
    id: "extract_urls",
    name: "Extract URLs",
    slug: "extract-urls",
    description:
      "Find http(s) and www URLs in text. Extracted URLs are not fetched or checked.",
    example:
      "Read https://utilora.com/text, mirror www.example.org/path and ignore example",
  },
  phones: {
    id: "extract_phone_numbers",
    name: "Extract phone number candidates",
    slug: "extract-phones",
    description:
      "Find phone-number-like sequences of 7–15 digits. Candidates are not verified as active numbers.",
    example: "Call +1 (555) 010-9999 or 555-0100, not 2024.",
  },
  numbers: {
    id: "extract_numbers",
    name: "Extract numbers",
    slug: "extract-numbers",
    description: "Find integers and decimals, preserving signs.",
    example: "Invoices -12.50, 40 and 3.14 total 30.64",
  },
  hashtags: {
    id: "extract_hashtags",
    name: "Extract hashtags",
    slug: "extract-hashtags",
    description:
      "Find #hashtag tokens with Unicode letters, numbers and underscores.",
    example: "Learning #TypeScript and #தமிழ் with #Utilora2026 #100DaysOfCode",
  },
  mentions: {
    id: "extract_mentions",
    name: "Extract mentions",
    slug: "extract-mentions",
    description: "Find @username mentions while ignoring email addresses.",
    example: "Thanks @ada and @utilora_dev, mail team@utilora.com",
  },
  "unique-words": {
    id: "extract_unique_words",
    name: "Extract unique words",
    slug: "unique-words",
    description:
      "List each distinct word once in first-seen order using Unicode word segmentation.",
    example: "the quick brown fox jumps over the lazy dog the end",
  },
};

export function createExtractionComparisonTools(define: TextDefineFn) {
  const tool = makeTool(define);

  const extractOutput = z.object({
    matches: z.array(z.string()),
    count: z.number().int().nonnegative(),
    uniqueCount: z.number().int().nonnegative(),
  });

  const extractionOptions = {
    unique: z.boolean().default(true),
    sort: z.enum(["none", "asc", "desc"]).default("none"),
  };

  const extractionFields = [
    TEXT_FIELD,
    field("unique", "Remove duplicates", "boolean"),
    field("sort", "Sort results", "select", ["none", "asc", "desc"]),
  ];

  const extractionTools = (Object.keys(EXTRACT_KINDS) as ExtractKind[])
    .filter((kind) => kind !== "unique-words")
    .map((kind) => {
      const meta = EXTRACT_KINDS[kind];
      return tool({
        id: meta.id,
        name: meta.name,
        slug: meta.slug,
        description: meta.description,
        topics: ["transform", "extraction"],
        options: extractionOptions,
        output: extractOutput,
        example: { text: meta.example },
        fields: extractionFields,
        run: ({ text, unique, sort }) =>
          extractByKind(text, kind, { unique, sort }),
      });
    });

  const uniqueWords = tool({
    id: EXTRACT_KINDS["unique-words"].id,
    name: EXTRACT_KINDS["unique-words"].name,
    slug: EXTRACT_KINDS["unique-words"].slug,
    description: EXTRACT_KINDS["unique-words"].description,
    topics: ["count", "extraction"],
    options: {
      caseSensitive: z.boolean().default(false),
      minLength: z.number().int().min(1).max(100).default(1),
    },
    output: extractOutput,
    example: { text: EXTRACT_KINDS["unique-words"].example },
    fields: [
      TEXT_FIELD,
      field("caseSensitive", "Case sensitive", "boolean"),
      field("minLength", "Minimum word length", "number"),
    ],
    run: ({ text, caseSensitive, minLength }) =>
      extractUniqueWords(text, { caseSensitive, minLength }),
  });

  const between = tool({
    id: "extract_between_delimiters",
    name: "Extract text between delimiters",
    slug: "extract-between",
    description:
      "Pull every value between a start and end delimiter, for example text in brackets or tags.",
    topics: ["transform", "extraction"],
    options: {
      start: z.string().min(1).max(100),
      end: z.string().min(1).max(100),
      includeDelimiters: z.boolean().default(false),
      multiline: z.boolean().default(true),
      unique: z.boolean().default(false),
    },
    output: extractOutput,
    example: {
      text: "Results: [alpha] and [beta] and [alpha]",
      start: "[",
      end: "]",
    },
    fields: [
      TEXT_FIELD,
      field("start", "Start delimiter"),
      field("end", "End delimiter"),
      field("includeDelimiters", "Include delimiters", "boolean"),
      field("multiline", "Allow across lines", "boolean"),
      field("unique", "Remove duplicates", "boolean"),
    ],
    run: ({ text, start, end, includeDelimiters, multiline, unique }) =>
      extractBetweenDelimiters(text, {
        start,
        end,
        includeDelimiters,
        multiline,
        unique,
      }),
  });

  const similarity = define({
    id: "text_similarity",
    name: "Text similarity checker",
    slug: "similarity",
    category: "text",
    description:
      "Compare two texts with Levenshtein distance, Jaccard, token overlap and cosine similarity. Scores are lexical, not semantic.",
    topics: ["compare", "comparison"],
    input: z.object({
      a: textSchema,
      b: textSchema,
      ignoreCase: z.boolean().default(true),
    }),
    output: z.object({
      levenshteinDistance: z.number().int().nonnegative().nullable(),
      levenshteinSimilarity: z.number().min(0).max(1).nullable(),
      jaccard: z.number().min(0).max(1),
      tokenOverlap: z.number().min(0).max(1),
      cosine: z.number().min(0).max(1),
      wordsA: z.number().int().nonnegative(),
      wordsB: z.number().int().nonnegative(),
      sharedWords: z.number().int().nonnegative(),
      identical: z.boolean(),
      note: z.string(),
    }),
    example: {
      a: "the quick brown fox jumps over the lazy dog",
      b: "the quick red fox jumped over a lazy dog",
    },
    fields: [
      field("a", "First text"),
      field("b", "Second text"),
      field("ignoreCase", "Ignore case", "boolean"),
    ],
    execute: ({ a, b, ignoreCase }) => compareSimilarity(a, b, { ignoreCase }),
  });

  return [similarity, ...extractionTools, uniqueWords, between] as const;
}
