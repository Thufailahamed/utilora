/**
 * Phase 5 text tools, groups C (cleaning) and D (manipulation).
 */
import { z } from "../zod-setup.ts";
import {
  addLineNumbers,
  addPrefixSuffix,
  collapseWhitespace,
  dedupeLines,
  findReplace,
  joinLines,
  normalizeUnicode,
  removeAccents,
  removeAllWhitespace,
  removeEmojis,
  removeEmptyLines,
  removeLineBreaks,
  removeNumbers,
  removePunctuation,
  removeSpecialCharacters,
  repeatText,
  replaceSafeRegex,
  reverseLines,
  reverseText,
  reverseWords,
  shuffleLines,
  sortLines,
  splitText,
  stripHtmlTags,
  type SplitMode,
  type UnicodeForm,
} from "@utilora/text-engine";
import { field, makeSimple, TEXT_FIELD, type TextDefineFn } from "./shared.ts";

const SORT_ORDERS = ["asc", "desc"] as const;
const SORT_MODES = ["alphabetical", "numeric", "natural", "length"] as const;
const EMPTY_LINES = ["keep", "remove", "end"] as const;
const SPLIT_MODES = [
  "lines",
  "delimiter",
  "sentences",
  "words",
  "chunks",
] as const;
const UNICODE_FORMS = ["NFC", "NFD", "NFKC", "NFKD"] as const;

export function createCleaningManipulationTools(define: TextDefineFn) {
  const simple = makeSimple(define);

  const removeExtraSpaces = simple({
    id: "remove_extra_spaces",
    name: "Remove extra spaces",
    slug: "remove-extra-spaces",
    description:
      "Collapse repeated spaces and tabs into single spaces while keeping line structure.",
    topics: ["clean", "cleaning"],
    options: {
      preserveParagraphs: z.boolean().default(false),
      preserveTabs: z.boolean().default(false),
      trim: z.boolean().default(true),
    },
    example: { text: "  Hello   world\t\tfrom   Utilora  " },
    fields: [
      TEXT_FIELD,
      field("preserveParagraphs", "Preserve paragraph breaks", "boolean"),
      field("preserveTabs", "Preserve tabs", "boolean"),
      field("trim", "Trim the result", "boolean"),
    ],
    run: ({ text, preserveParagraphs, preserveTabs, trim }) =>
      collapseWhitespace(text, { preserveParagraphs, preserveTabs, trim }),
  });

  const removeAllWhitespaceTool = simple({
    id: "remove_all_whitespace",
    name: "Remove all whitespace",
    slug: "remove-all-whitespace",
    description:
      "Delete every space, tab and line break, producing one continuous string.",
    topics: ["clean", "cleaning"],
    example: { text: "Hello world\nfrom Utilora" },
    run: ({ text }) => removeAllWhitespace(text),
  });

  const removeEmptyLinesTool = simple({
    id: "remove_empty_lines",
    name: "Remove empty lines",
    slug: "remove-empty-lines",
    description:
      "Remove blank lines, optionally treating whitespace-only lines as empty.",
    topics: ["clean", "cleaning"],
    options: { trim: z.boolean().default(false) },
    example: { text: "first\n\nsecond\n   \nthird" },
    fields: [
      TEXT_FIELD,
      field("trim", "Treat whitespace-only lines as empty", "boolean"),
    ],
    run: ({ text, trim }) => removeEmptyLines(text, { trim }),
  });

  const removeDuplicateLinesTool = simple({
    id: "remove_duplicate_lines",
    name: "Remove duplicate lines",
    slug: "remove-duplicate-lines",
    description:
      "Keep one copy of each line, with options for case sensitivity, trimming and which copy to keep.",
    topics: ["clean", "cleaning"],
    options: {
      caseSensitive: z.boolean().default(true),
      trim: z.boolean().default(false),
      keep: z.enum(["first", "last"]).default("first"),
      preserveEmptyLines: z.boolean().default(true),
    },
    example: { text: "apple\nbanana\napple\ncherry\nbanana" },
    fields: [
      TEXT_FIELD,
      field("caseSensitive", "Case sensitive", "boolean"),
      field("trim", "Ignore surrounding whitespace", "boolean"),
      field("keep", "Keep", "select", ["first", "last"]),
      field("preserveEmptyLines", "Preserve empty lines", "boolean"),
    ],
    run: ({ text, ...options }) => dedupeLines(text, options),
  });

  const removeLineBreaksTool = simple({
    id: "remove_line_breaks",
    name: "Remove line breaks",
    slug: "remove-line-breaks",
    description:
      "Replace line breaks with a space or a custom replacement to reflow text.",
    topics: ["clean", "cleaning"],
    options: { replacement: z.string().max(20).default(" ") },
    example: { text: "one line\ntwo line\nthree line" },
    fields: [TEXT_FIELD, field("replacement", "Replacement")],
    run: ({ text, replacement }) => removeLineBreaks(text, { replacement }),
  });

  const removeHtmlTagsTool = simple({
    id: "remove_html_tags",
    name: "Remove HTML tags",
    slug: "remove-html-tags",
    description:
      "Strip markup safely, dropping script, style and iframe content, converting block tags to line breaks and optionally decoding entities.",
    topics: ["clean", "cleaning"],
    options: {
      decodeEntities: z.boolean().default(true),
      blockTagsToNewlines: z.boolean().default(true),
    },
    example: {
      text: "<h1>Hello</h1><script>alert(1)</script><p>World &amp; more</p>",
    },
    fields: [
      TEXT_FIELD,
      field("decodeEntities", "Decode HTML entities", "boolean"),
      field("blockTagsToNewlines", "Block tags become line breaks", "boolean"),
    ],
    run: ({ text, decodeEntities, blockTagsToNewlines }) =>
      stripHtmlTags(text, { decodeEntities, blockTagsToNewlines }),
  });

  const removePunctuationTool = simple({
    id: "remove_punctuation",
    name: "Remove punctuation",
    slug: "remove-punctuation",
    description:
      "Remove Unicode punctuation while optionally keeping chosen characters such as apostrophes or hyphens.",
    topics: ["clean", "cleaning"],
    options: { keep: z.string().max(100).default("") },
    example: { text: "Hello, world! (How are you?)" },
    fields: [TEXT_FIELD, field("keep", "Characters to keep")],
    run: ({ text, keep }) => removePunctuation(text, { keep }),
  });

  const removeNumbersTool = simple({
    id: "remove_numbers",
    name: "Remove numbers from text",
    slug: "remove-numbers",
    description:
      "Delete all Unicode digits from text, keeping words and punctuation intact.",
    topics: ["clean", "cleaning"],
    example: { text: "Order 123 shipped in 2024." },
    run: ({ text }) => removeNumbers(text),
  });

  const removeSpecialCharactersTool = simple({
    id: "remove_special_characters",
    name: "Remove special characters",
    slug: "remove-special-characters",
    description:
      "Keep letters, numbers and whitespace; remove symbols, punctuation and emoji unless explicitly allowed.",
    topics: ["clean", "cleaning"],
    options: {
      keep: z.string().max(100).default(""),
      keepWhitespace: z.boolean().default(true),
    },
    example: { text: "Hello @world #2024! (ok)" },
    fields: [
      TEXT_FIELD,
      field("keep", "Extra characters to keep"),
      field("keepWhitespace", "Keep whitespace", "boolean"),
    ],
    run: ({ text, keep, keepWhitespace }) =>
      removeSpecialCharacters(text, { keep, keepWhitespace }),
  });

  const removeEmojisTool = simple({
    id: "remove_emojis",
    name: "Remove emojis",
    slug: "remove-emojis",
    description:
      "Remove emoji, flags, skin tones and zero-width-joiner sequences without breaking the surrounding text.",
    topics: ["clean", "cleaning"],
    options: { replacement: z.string().max(10).default("") },
    example: { text: "Great job 👏🏽 🎉 see you 👨‍👩‍👧‍👦" },
    fields: [TEXT_FIELD, field("replacement", "Replacement")],
    run: ({ text, replacement }) => removeEmojis(text, { replacement }),
  });

  const removeAccentsTool = simple({
    id: "remove_accents",
    name: "Remove accents and diacritics",
    slug: "remove-accents",
    description:
      "Strip combining diacritics via NFD, optionally transliterating letters that do not decompose (ß, ø, ł, …).",
    topics: ["clean", "cleaning"],
    options: { transliterate: z.boolean().default(false) },
    example: { text: "Café naïve résumé" },
    fields: [
      TEXT_FIELD,
      field(
        "transliterate",
        "Transliterate non-decomposing letters",
        "boolean",
      ),
    ],
    run: ({ text, transliterate }) => removeAccents(text, { transliterate }),
  });

  const unicodeNormalizer = simple({
    id: "unicode_normalizer",
    name: "Unicode text normalizer",
    slug: "unicode-normalizer",
    description:
      "Apply NFC, NFD, NFKC or NFKD normalization and report whether the text changed and what compatibility normalization can affect.",
    topics: ["clean", "cleaning"],
    options: { form: z.enum(UNICODE_FORMS).default("NFC") },
    example: { text: "e\u0301cole\ufb01le", form: "NFC" },
    fields: [
      TEXT_FIELD,
      field("form", "Normalization form", "select", UNICODE_FORMS),
    ],
    run: ({ text, form }) => {
      const normalized = normalizeUnicode(text, form as UnicodeForm);
      return normalized.result;
    },
  });

  /* Group D: manipulation */

  const findReplaceTool = simple({
    id: "find_replace",
    name: "Find and replace text",
    slug: "find-replace",
    description:
      "Replace literal text with optional case sensitivity, whole-word matching and a replacement limit.",
    topics: ["transform", "manipulation"],
    options: {
      find: z.string().min(1).max(10_000),
      replace: z.string().max(10_000).default(""),
      caseSensitive: z.boolean().default(true),
      wholeWord: z.boolean().default(false),
    },
    example: { text: "Hello world", find: "world", replace: "Utilora" },
    fields: [
      TEXT_FIELD,
      field("find", "Find"),
      field("replace", "Replace with"),
      field("caseSensitive", "Case sensitive", "boolean"),
      field("wholeWord", "Whole words only", "boolean"),
    ],
    run: ({ text, find, replace, caseSensitive, wholeWord }) =>
      findReplace(text, find, replace, { caseSensitive, wholeWord }).result,
  });

  const regexReplaceTool = simple({
    id: "regex_replace",
    name: "Regular expression replace",
    slug: "regex-replace",
    description:
      "Replace matches with capture-group support ($1, $&) using a bounded, ReDoS-screened regular expression.",
    topics: ["transform", "manipulation"],
    options: {
      pattern: z.string().min(1).max(200),
      replacement: z.string().max(10_000).default(""),
      flags: z
        .string()
        .max(8)
        .regex(/^[gimsu]*$/)
        .default("g"),
    },
    example: { text: "Order 123 and 456", pattern: "\\d+", replacement: "#" },
    fields: [
      TEXT_FIELD,
      field("pattern", "Pattern"),
      field("replacement", "Replacement ($1, $&, …)"),
      field("flags", "Flags (g i m s u)"),
    ],
    run: ({ text, pattern, replacement, flags }) =>
      replaceSafeRegex(pattern, flags, text, replacement).result,
  });

  const reverseTextTool = simple({
    id: "reverse_text",
    name: "Reverse text",
    slug: "reverse",
    description:
      "Reverse text by grapheme cluster so emoji, flags and combining marks stay intact.",
    topics: ["transform", "manipulation"],
    example: { text: "Hello 👋🏽 world" },
    run: ({ text }) => reverseText(text),
  });

  const reverseWordsTool = simple({
    id: "reverse_words",
    name: "Reverse word order",
    slug: "reverse-words",
    description:
      "Reverse the order of words while keeping the original whitespace layout.",
    topics: ["transform", "manipulation"],
    example: { text: "one two three" },
    run: ({ text }) => reverseWords(text),
  });

  const reverseLinesTool = simple({
    id: "reverse_lines",
    name: "Reverse line order",
    slug: "reverse-lines",
    description: "Put the last line first and the first line last.",
    topics: ["transform", "manipulation"],
    example: { text: "one\ntwo\nthree" },
    run: ({ text }) => reverseLines(text),
  });

  const sortLinesTool = simple({
    id: "sort_lines",
    name: "Sort text lines",
    slug: "sort-lines",
    description:
      "Sort lines alphabetically, numerically, naturally or by length, ascending or descending.",
    topics: ["transform", "manipulation"],
    options: {
      order: z.enum(SORT_ORDERS).default("asc"),
      mode: z.enum(SORT_MODES).default("alphabetical"),
      caseSensitive: z.boolean().default(true),
      emptyLines: z.enum(EMPTY_LINES).default("keep"),
    },
    example: { text: "banana\napple\ncherry" },
    fields: [
      TEXT_FIELD,
      field("order", "Order", "select", SORT_ORDERS),
      field("mode", "Sort by", "select", SORT_MODES),
      field("caseSensitive", "Case sensitive", "boolean"),
      field("emptyLines", "Empty lines", "select", EMPTY_LINES),
    ],
    run: ({ text, order, mode, caseSensitive, emptyLines }) =>
      sortLines(text, { order, mode, caseSensitive, emptyLines }),
  });

  const shuffleLinesTool = simple({
    id: "shuffle_lines",
    name: "Shuffle text lines",
    slug: "shuffle-lines",
    description:
      "Randomly reorder lines. Provide a seed for a reproducible shuffle.",
    topics: ["transform", "manipulation"],
    options: { seed: z.number().int().min(0).max(2_147_483_647).optional() },
    example: { text: "one\ntwo\nthree\nfour", seed: 42 },
    fields: [TEXT_FIELD, field("seed", "Seed (optional)", "number")],
    run: ({ text, seed }) => shuffleLines(text, { seed }),
  });

  const addLineNumbersTool = simple({
    id: "add_line_numbers",
    name: "Add line numbers",
    slug: "add-line-numbers",
    description:
      "Prefix every line with a number, with configurable start, separator and zero padding.",
    topics: ["transform", "manipulation"],
    options: {
      start: z.number().int().min(0).max(1_000_000).default(1),
      separator: z.string().max(20).default(". "),
      pad: z.boolean().default(false),
      onlyNonEmpty: z.boolean().default(false),
    },
    example: { text: "first\nsecond" },
    fields: [
      TEXT_FIELD,
      field("start", "Start at", "number"),
      field("separator", "Separator"),
      field("pad", "Pad numbers", "boolean"),
      field("onlyNonEmpty", "Number non-empty lines only", "boolean"),
    ],
    run: ({ text, ...options }) => addLineNumbers(text, options),
  });

  const addPrefixSuffixTool = simple({
    id: "add_prefix_suffix",
    name: "Add prefix and suffix",
    slug: "add-prefix-suffix",
    description: "Wrap the whole text or every line with a prefix and suffix.",
    topics: ["transform", "manipulation"],
    options: {
      prefix: z.string().max(1000).default(""),
      suffix: z.string().max(1000).default(""),
      perLine: z.boolean().default(false),
      skipEmptyLines: z.boolean().default(false),
    },
    example: { text: "one\ntwo", prefix: "- ", perLine: true },
    fields: [
      TEXT_FIELD,
      field("prefix", "Prefix"),
      field("suffix", "Suffix"),
      field("perLine", "Apply to each line", "boolean"),
      field("skipEmptyLines", "Skip empty lines", "boolean"),
    ],
    run: ({ text, ...options }) => addPrefixSuffix(text, options),
  });

  const textRepeater = simple({
    id: "text_repeater",
    name: "Text repeater",
    slug: "repeat",
    description:
      "Repeat text a number of times with an optional separator and a hard output cap.",
    topics: ["transform", "manipulation"],
    options: {
      count: z.number().int().min(0).max(10_000).default(3),
      separator: z.string().max(100).default(""),
    },
    example: { text: "ab", count: 3, separator: "-" },
    fields: [
      TEXT_FIELD,
      field("count", "Repeat count", "number"),
      field("separator", "Separator"),
    ],
    run: ({ text, count, separator }) =>
      repeatText(text, { count, separator }).result,
  });

  const splitTextTool = simple({
    id: "split_text",
    name: "Split text",
    slug: "split",
    description:
      "Split text by delimiter, lines, sentences, words or fixed-size chunks and return the parts.",
    topics: ["transform", "manipulation"],
    options: {
      mode: z.enum(SPLIT_MODES).default("lines"),
      delimiter: z.string().max(100).default(","),
      chunkSize: z.number().int().min(1).max(100_000).default(1000),
    },
    example: { text: "one,two,three", mode: "delimiter", delimiter: "," },
    fields: [
      TEXT_FIELD,
      field("mode", "Split by", "select", SPLIT_MODES),
      field("delimiter", "Delimiter"),
      field("chunkSize", "Chunk size", "number"),
    ],
    run: ({ text, mode, delimiter, chunkSize }) =>
      splitText(text, { mode: mode as SplitMode, delimiter, chunkSize }).join(
        "\n",
      ),
  });

  const joinLinesTool = simple({
    id: "join_lines",
    name: "Join text lines",
    slug: "join-lines",
    description:
      "Join lines with a separator, optionally trimming and dropping empty lines.",
    topics: ["transform", "manipulation"],
    options: {
      separator: z.string().max(100).default(" "),
      trimLines: z.boolean().default(false),
      removeEmptyLines: z.boolean().default(false),
    },
    example: { text: "one\ntwo\nthree", separator: " | " },
    fields: [
      TEXT_FIELD,
      field("separator", "Separator"),
      field("trimLines", "Trim lines", "boolean"),
      field("removeEmptyLines", "Remove empty lines", "boolean"),
    ],
    run: ({ text, separator, trimLines, removeEmptyLines }) =>
      joinLines(text, { separator, trimLines, removeEmptyLines }),
  });

  return [
    removeExtraSpaces,
    removeAllWhitespaceTool,
    removeEmptyLinesTool,
    removeDuplicateLinesTool,
    removeLineBreaksTool,
    removeHtmlTagsTool,
    removePunctuationTool,
    removeNumbersTool,
    removeSpecialCharactersTool,
    removeEmojisTool,
    removeAccentsTool,
    unicodeNormalizer,
    findReplaceTool,
    regexReplaceTool,
    reverseTextTool,
    reverseWordsTool,
    reverseLinesTool,
    sortLinesTool,
    shuffleLinesTool,
    addLineNumbersTool,
    addPrefixSuffixTool,
    textRepeater,
    splitTextTool,
    joinLinesTool,
  ] as const;
}
