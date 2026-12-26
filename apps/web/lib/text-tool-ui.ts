import { getTool } from "@utilora/tool-registry";
import type { ToolLayout, ToolUiConfig } from "./tool-ui.ts";

type Spec = {
  title: string;
  description: string;
  result?: string;
  run?: string;
  how?: string[];
  limits?: string[];
  faq?: [string, string][];
  labels?: Record<string, Record<string, string>>;
  hints?: Record<string, string>;
  layout?: ToolLayout;
  modes?: string[];
  privacy?: string;
};

function build(id: string, spec: Spec): ToolUiConfig {
  const tool = getTool(id);
  const runLabel = spec.run ?? "Run tool";
  return {
    layout: spec.layout ?? "text",
    inputTitle: spec.title,
    inputDescription: spec.description,
    resultTitle: spec.result ?? "Result",
    runLabel,
    modeFields:
      spec.modes ??
      tool?.fields
        .filter(
          (field) =>
            field.kind === "select" && (field.options?.length ?? 0) <= 3,
        )
        .map((field) => field.key) ??
      [],
    fieldUi: {
      text: { rows: 10 },
      ...Object.fromEntries(
        Object.entries(spec.hints ?? {}).map(([key, hint]) => [key, { hint }]),
      ),
    },
    optionLabels: spec.labels,
    examples: tool
      ? [
          {
            label: "Load example",
            inputs: { ...(tool.example as Record<string, unknown>) },
          },
        ]
      : [],
    howTo: spec.how ?? [
      "Paste or type your text into the input.",
      "Adjust the options if needed.",
      `Select ${runLabel} and copy or download the result.`,
    ],
    limitations: spec.limits ?? [],
    privacy:
      spec.privacy ??
      "Runs locally in your browser. Your text never leaves this device.",
    faqs: [
      ...(spec.faq ?? []).map(([q, a]) => ({ q, a })),
      {
        q: "Is my text uploaded?",
        a: "No. This tool runs in your browser. Text is only sent to the ZappyKit API or MCP server if you deliberately call those interfaces yourself.",
      },
      {
        q: "What is the input limit?",
        a: "Up to 250,000 characters per text input. Very large pastes are rejected with a clear error instead of freezing the page.",
      },
    ],
  };
}

const SPECS: Record<string, Spec> = {
  /* Group A: analysis */
  character_counter: {
    title: "Character counter",
    description:
      "Count user-perceived characters, Unicode code points, UTF-16 code units, non-whitespace characters and UTF-8 bytes.",
    result: "Character counts",
    run: "Count characters",
    how: [
      "Paste or type text, including emoji or combining accents.",
      "Select Count characters.",
      "Compare graphemes (what people see) with code points and code units (what programs index).",
    ],
    limits: [
      "Grapheme counts use Intl.Segmenter; environments without it fall back to code points.",
      "A family emoji can be 1 grapheme, 7 code points and 11 UTF-16 code units at the same time.",
    ],
    faq: [
      [
        "Why do the numbers differ?",
        "Emoji sequences, flags and combining accents span several code points but read as one character. Editors often report code units; this tool shows every convention explicitly.",
      ],
    ],
  },
  sentence_counter: {
    title: "Sentence counter",
    description:
      "Count sentences with locale-aware segmentation and see the average and longest sentence.",
    result: "Sentence statistics",
    run: "Count sentences",
    limits: [
      "Sentence boundaries are language-dependent; abbreviations such as “Dr.” may split a sentence in some locales.",
    ],
  },
  paragraph_counter: {
    title: "Paragraph counter",
    description:
      "Count paragraphs separated by blank lines and average words per paragraph.",
    result: "Paragraph statistics",
    run: "Count paragraphs",
    limits: ["Paragraphs are separated by one or more blank lines."],
  },
  line_counter: {
    title: "Line counter",
    description:
      "Count lines and non-empty lines, find the longest line and detect LF, CRLF or CR endings.",
    result: "Line statistics",
    run: "Count lines",
    limits: ["A trailing line break counts as a final empty line."],
  },
  reading_time: {
    title: "Reading time calculator",
    description:
      "Estimate how long text takes to read at a configurable speed.",
    result: "Reading time",
    run: "Estimate reading time",
    hints: {
      wordsPerMinute:
        "Typical adult reading speed is 200–250 words per minute.",
    },
    limits: [
      "Estimates assume continuous reading; code, tables and dense technical text usually read slower.",
    ],
  },
  speaking_time: {
    title: "Speaking time calculator",
    description:
      "Estimate how long text takes to speak aloud, useful for scripts, talks and podcasts.",
    result: "Speaking time",
    run: "Estimate speaking time",
    hints: {
      wordsPerMinute:
        "A comfortable presentation pace is about 130 words per minute.",
    },
    limits: ["Estimates do not include pauses, emphasis or slide changes."],
  },
  keyword_frequency: {
    title: "Keyword frequency analyzer",
    description:
      "Rank frequent words with counts and share, dropping common stop words by default.",
    result: "Keyword ranking",
    run: "Analyze keywords",
    limits: [
      "Words are segmented with Unicode rules; stemming and lemmatization are not applied, so “run” and “running” count separately.",
    ],
  },
  readability_analyzer: {
    title: "Readability analyzer",
    description:
      "Score English text with Flesch Reading Ease, Flesch-Kincaid, Gunning Fog, ARI and Coleman-Liau.",
    result: "Readability scores",
    run: "Analyze readability",
    limits: [
      "Formulas assume English text in Latin script and estimate syllables heuristically.",
      "Scores are estimates, not an objective judgment of writing quality.",
    ],
    faq: [
      [
        "Which score should I use?",
        "Flesch Reading Ease is easiest to read (higher is simpler). Grade-level scores map to US school years. Use them as signals, not targets.",
      ],
    ],
  },
  text_statistics: {
    title: "Text statistics analyzer",
    description:
      "A complete report: counts, averages, reading and speaking time, readability and top keywords.",
    result: "Text report",
    run: "Analyze text",
    limits: [
      "Readability values are English estimates; keyword ranking excludes common stop words.",
    ],
  },

  /* Group B: case */
  case_converter: {
    title: "Universal case converter",
    description:
      "Convert text to upper, lower, title, sentence, camel, pascal, snake, kebab, constant, dot, toggle, capitalize or alternate case.",
    result: "Converted text",
    run: "Convert case",
    limits: [
      "Developer cases tokenize on separators, camel boundaries, acronyms and digits; unusual identifiers may split differently than expected.",
    ],
    labels: {
      target: {
        upper: "UPPERCASE",
        lower: "lowercase",
        title: "Title Case",
        sentence: "Sentence case",
        camel: "camelCase",
        pascal: "PascalCase",
        snake: "snake_case",
        kebab: "kebab-case",
        constant: "CONSTANT_CASE",
        dot: "dot.case",
        toggle: "tOGGLE cASE",
        capitalize: "Capitalize Words",
        alternate: "aLtErNaTe",
      },
    },
  },
  uppercase_converter: {
    title: "Uppercase converter",
    description: "Turn text into UPPERCASE with locale-aware Unicode casing.",
    result: "Uppercase text",
    run: "Convert to uppercase",
    limits: ["Some scripts are caseless; their characters are unchanged."],
  },
  lowercase_converter: {
    title: "Lowercase converter",
    description: "Turn text into lowercase with locale-aware Unicode casing.",
    result: "Lowercase text",
    run: "Convert to lowercase",
    limits: ["Case mapping can change string length in rare scripts."],
  },
  title_case_converter: {
    title: "Title case converter",
    description:
      "Capitalize major words while keeping short articles and prepositions lowercase; acronyms are preserved.",
    result: "Title-cased text",
    run: "Convert to title case",
    limits: [
      "Small-word rules follow a general English style; AP and Chicago differ on some words.",
    ],
  },
  sentence_case_converter: {
    title: "Sentence case converter",
    description:
      "Capitalize the first letter of each sentence and optionally lowercase the rest.",
    result: "Sentence-cased text",
    run: "Convert to sentence case",
    limits: [
      "Lower-rest mode will also lowercase proper nouns; choose preserve mode to leave other letters untouched.",
    ],
  },
  camel_case_converter: {
    title: "Camel case converter",
    description: "Convert words or identifiers to camelCase.",
    result: "camelCase text",
    run: "Convert to camelCase",
  },
  pascal_case_converter: {
    title: "Pascal case converter",
    description:
      "Convert words or identifiers to PascalCase for types and classes.",
    result: "PascalCase text",
    run: "Convert to PascalCase",
  },
  snake_case_converter: {
    title: "Snake case converter",
    description:
      "Convert words or identifiers to snake_case, splitting camel boundaries and acronyms.",
    result: "snake_case text",
    run: "Convert to snake_case",
  },
  kebab_case_converter: {
    title: "Kebab case converter",
    description: "Convert words or identifiers to kebab-case for URLs and CSS.",
    result: "kebab-case text",
    run: "Convert to kebab-case",
  },
  toggle_case_converter: {
    title: "Toggle case converter",
    description: "Swap the case of every letter.",
    result: "Toggled text",
    run: "Toggle case",
  },
  capitalize_words: {
    title: "Capitalize words",
    description:
      "Capitalize the first letter of every word, optionally lowercasing the rest.",
    result: "Capitalized text",
    run: "Capitalize words",
  },
  alternate_case_converter: {
    title: "Alternate case converter",
    description:
      "Alternate letter casing (aLtErNaTiNg) while leaving spaces and punctuation in place.",
    result: "Alternating text",
    run: "Alternate case",
  },

  /* Group C: cleaning */
  remove_extra_spaces: {
    title: "Remove extra spaces",
    description:
      "Collapse repeated spaces and tabs while keeping line structure.",
    result: "Cleaned text",
    run: "Clean spaces",
    limits: [
      "Only whitespace runs change; words and punctuation are untouched.",
    ],
  },
  remove_all_whitespace: {
    title: "Remove all whitespace",
    description: "Delete every space, tab and line break.",
    result: "Text without whitespace",
    run: "Remove whitespace",
    limits: ["The result is one continuous string and loses word separation."],
  },
  remove_empty_lines: {
    title: "Remove empty lines",
    description:
      "Delete blank lines, optionally treating whitespace-only lines as empty.",
    result: "Compacted text",
    run: "Remove empty lines",
  },
  remove_duplicate_lines: {
    title: "Remove duplicate lines",
    description:
      "Keep one copy of each line with options for case, trimming and first/last retention.",
    result: "Deduplicated text",
    run: "Remove duplicates",
    limits: [
      "Lines are compared exactly unless trimming or case-insensitive matching is enabled.",
    ],
  },
  remove_line_breaks: {
    title: "Remove line breaks",
    description: "Replace line breaks with a space or custom replacement.",
    result: "Reflowed text",
    run: "Remove line breaks",
  },
  remove_html_tags: {
    title: "Remove HTML tags",
    description:
      "Strip markup safely: scripts, styles and iframes are dropped, block tags become line breaks and entities can be decoded.",
    result: "Plain text",
    run: "Strip HTML",
    limits: [
      "This extracts text; it is not an HTML sanitizer for rendering. Use Markdown to HTML for safe rendering.",
    ],
  },
  remove_punctuation: {
    title: "Remove punctuation",
    description:
      "Delete Unicode punctuation while optionally keeping characters such as apostrophes or hyphens.",
    result: "Text without punctuation",
    run: "Remove punctuation",
  },
  remove_numbers: {
    title: "Remove numbers from text",
    description: "Delete all Unicode digits.",
    result: "Text without numbers",
    run: "Remove numbers",
    limits: ["Both ASCII and non-ASCII digit characters are removed."],
  },
  remove_special_characters: {
    title: "Remove special characters",
    description:
      "Keep letters, numbers and whitespace; drop symbols, punctuation and emoji unless allowed.",
    result: "Filtered text",
    run: "Remove special characters",
  },
  remove_emojis: {
    title: "Remove emojis",
    description:
      "Remove emoji, flags, skin tones and ZWJ sequences without breaking surrounding text.",
    result: "Text without emoji",
    run: "Remove emoji",
    limits: [
      "Emoji detection follows Unicode properties; rare symbol sequences may be treated as text.",
    ],
  },
  remove_accents: {
    title: "Remove accents and diacritics",
    description:
      "Strip combining diacritics with NFD, optionally transliterating ß, ø, ł and similar letters.",
    result: "Text without accents",
    run: "Remove accents",
    limits: [
      "Accent removal changes spelling and can change meaning; it is not reversible.",
      "Without transliteration, letters such as ø and ł have no decomposition and remain unchanged.",
    ],
  },
  unicode_normalizer: {
    title: "Unicode text normalizer",
    description:
      "Apply NFC, NFD, NFKC or NFKD normalization to make text compare consistently.",
    result: "Normalized text",
    run: "Normalize text",
    labels: {
      form: {
        NFC: "NFC (canonical composition)",
        NFD: "NFD (canonical decomposition)",
        NFKC: "NFKC (compatibility composition)",
        NFKD: "NFKD (compatibility decomposition)",
      },
    },
    limits: [
      "NFKC and NFKD change compatibility characters (ﬁ → fi, full-width → ASCII) and can alter meaning.",
    ],
  },

  /* Group D: manipulation */
  find_replace: {
    title: "Find and replace text",
    description:
      "Replace literal text with case-sensitive, whole-word and limit options.",
    result: "Replaced text",
    run: "Replace",
    limits: [
      "This is literal matching. Use Regular expression replace for patterns.",
    ],
  },
  regex_replace: {
    title: "Regular expression replace",
    description:
      "Replace matches with capture groups ($1, $&) using a bounded, ReDoS-screened pattern.",
    result: "Replaced text",
    run: "Replace matches",
    layout: "code",
    limits: [
      "Lookarounds and backreferences are rejected by the safety screen.",
      "JavaScript cannot pre-empt a running regex; input and replacement counts are capped instead.",
      "Flags g, i, m, s and u are supported.",
    ],
  },
  reverse_text: {
    title: "Reverse text",
    description:
      "Reverse by grapheme cluster so emoji, flags and combining marks stay intact.",
    result: "Reversed text",
    run: "Reverse text",
  },
  reverse_words: {
    title: "Reverse word order",
    description: "Reverse the order of words while keeping whitespace layout.",
    result: "Reversed words",
    run: "Reverse words",
  },
  reverse_lines: {
    title: "Reverse line order",
    description: "Put the last line first.",
    result: "Reversed lines",
    run: "Reverse lines",
  },
  sort_lines: {
    title: "Sort text lines",
    description:
      "Sort alphabetically, numerically, naturally or by length, ascending or descending.",
    result: "Sorted lines",
    run: "Sort lines",
    labels: {
      mode: {
        alphabetical: "Alphabetical",
        numeric: "Numeric",
        natural: "Natural",
        length: "Line length",
      },
      order: { asc: "Ascending", desc: "Descending" },
      emptyLines: { keep: "Keep", remove: "Remove", end: "Move to end" },
    },
  },
  shuffle_lines: {
    title: "Shuffle text lines",
    description:
      "Randomly reorder lines; a seed makes the shuffle reproducible.",
    result: "Shuffled lines",
    run: "Shuffle lines",
    hints: { seed: "Optional. The same seed always produces the same order." },
  },
  add_line_numbers: {
    title: "Add line numbers",
    description:
      "Prefix lines with numbers, with configurable start, separator and padding.",
    result: "Numbered lines",
    run: "Add line numbers",
  },
  add_prefix_suffix: {
    title: "Add prefix and suffix",
    description: "Wrap the whole text or every line with a prefix and suffix.",
    result: "Wrapped text",
    run: "Add prefix and suffix",
  },
  text_repeater: {
    title: "Text repeater",
    description:
      "Repeat text a number of times with an optional separator and a hard output cap.",
    result: "Repeated text",
    run: "Repeat text",
    limits: [
      "Output is capped at 1,000,000 characters; the result is truncated with a flag.",
    ],
  },
  split_text: {
    title: "Split text",
    description:
      "Split by delimiter, lines, sentences, words or fixed-size chunks.",
    result: "Text parts (one per line)",
    run: "Split text",
    limits: ["At most 1,000 parts are returned."],
  },
  join_lines: {
    title: "Join text lines",
    description:
      "Join lines with a separator, optionally trimming and dropping empty lines.",
    result: "Joined text",
    run: "Join lines",
  },

  /* Group E: extraction and comparison */
  text_similarity: {
    title: "Text similarity checker",
    description:
      "Compare two texts with Levenshtein distance, Jaccard, token overlap and cosine similarity.",
    result: "Similarity report",
    run: "Compare similarity",
    limits: [
      "Scores are lexical, not semantic. They do not prove plagiarism, authorship or AI generation.",
      "Levenshtein distance is skipped when the texts exceed the comparison cell limit; other metrics still run.",
    ],
  },
  extract_emails: {
    title: "Extract email addresses",
    description:
      "Find email address candidates in text. Nothing is verified or sent.",
    result: "Email candidates",
    run: "Extract emails",
    limits: [
      "Candidates are pattern matches; addresses may not exist. No verification request is made.",
    ],
  },
  extract_urls: {
    title: "Extract URLs",
    description: "Find http(s) and www URLs in text without fetching them.",
    result: "URL candidates",
    run: "Extract URLs",
    limits: [
      "URLs are not opened or checked; trailing punctuation is trimmed.",
    ],
  },
  extract_phone_numbers: {
    title: "Extract phone number candidates",
    description: "Find sequences of 7–15 digits that look like phone numbers.",
    result: "Phone candidates",
    run: "Extract phone numbers",
    limits: [
      "Candidates are not verified as active numbers and no lookup is performed.",
    ],
  },
  extract_numbers: {
    title: "Extract numbers",
    description: "Find integers and decimals, preserving signs.",
    result: "Numbers",
    run: "Extract numbers",
  },
  extract_hashtags: {
    title: "Extract hashtags",
    description:
      "Find #hashtags with Unicode letters, numbers and underscores.",
    result: "Hashtags",
    run: "Extract hashtags",
    limits: ["Hex colors such as #ff0000 also match the hashtag pattern."],
  },
  extract_mentions: {
    title: "Extract mentions",
    description: "Find @username mentions while ignoring email addresses.",
    result: "Mentions",
    run: "Extract mentions",
  },
  extract_unique_words: {
    title: "Extract unique words",
    description:
      "List each distinct word once in first-seen order using Unicode segmentation.",
    result: "Unique words",
    run: "Extract unique words",
  },
  extract_between_delimiters: {
    title: "Extract text between delimiters",
    description:
      "Pull every value between a start and end delimiter, such as text in brackets or tags.",
    result: "Extracted values",
    run: "Extract values",
    limits: [
      "Unclosed delimiters are ignored; nested identical delimiters are not balanced.",
    ],
  },

  /* Group F: encoding */
  text_to_binary: {
    title: "Text to binary",
    description: "Convert text to UTF-8 bytes written as 8-bit binary groups.",
    result: "Binary",
    run: "Encode as binary",
    layout: "code",
    limits: ["This is an encoding, not encryption."],
  },
  binary_to_text: {
    title: "Binary to text",
    description: "Decode UTF-8 binary (groups of 8 bits) back into text.",
    result: "Decoded text",
    run: "Decode binary",
    layout: "code",
    limits: [
      "Invalid bit groups or invalid UTF-8 are rejected with a clear error.",
    ],
  },
  text_to_hex: {
    title: "Text to hexadecimal",
    description: "Convert text to UTF-8 bytes as hexadecimal pairs.",
    result: "Hexadecimal",
    run: "Encode as hex",
    layout: "code",
  },
  hex_to_text: {
    title: "Hexadecimal to text",
    description: "Decode hexadecimal UTF-8 bytes into text.",
    result: "Decoded text",
    run: "Decode hex",
    layout: "code",
    limits: [
      "Odd digit counts, non-hex characters and invalid UTF-8 are rejected.",
    ],
  },
  text_to_ascii: {
    title: "Text to ASCII codes",
    description:
      "Write each Unicode code point as a decimal or hexadecimal number.",
    result: "Code points",
    run: "Encode code points",
    layout: "code",
    limits: [
      "Despite the name, this is code-point output and supports all Unicode, not only ASCII.",
    ],
  },
  ascii_to_text: {
    title: "ASCII codes to text",
    description: "Turn decimal or hexadecimal code points back into text.",
    result: "Decoded text",
    run: "Decode code points",
    layout: "code",
    limits: ["Surrogate code points are rejected."],
  },
  text_to_morse: {
    title: "Text to Morse code",
    description:
      "Encode with International Morse (ITU): letters separated by spaces, words by /.",
    result: "Morse code",
    run: "Encode Morse",
    layout: "code",
    limits: [
      "Only the International Morse alphabet is supported; other characters are kept, skipped or marked based on the option.",
    ],
  },
  morse_to_text: {
    title: "Morse code to text",
    description: "Decode International Morse and report unknown sequences.",
    result: "Decoded text",
    run: "Decode Morse",
    layout: "code",
    limits: [
      "Decoded text is uppercase because Morse does not encode letter case.",
    ],
  },

  /* Group G: writing */
  lorem_ipsum_generator: {
    title: "Lorem Ipsum generator",
    description:
      "Generate deterministic placeholder paragraphs with configurable length and seed.",
    result: "Lorem Ipsum",
    run: "Generate Lorem Ipsum",
    layout: "generator",
    limits: ["Placeholder text only; it carries no meaning."],
  },
  text_slug_generator: {
    title: "Text slug generator",
    description:
      "Turn a title into a URL slug with transliteration and a Unicode fallback.",
    result: "Slug",
    run: "Generate slug",
    limits: [
      "Transliteration covers common Latin letters; non-Latin scripts are kept as-is when an ASCII slug would be empty.",
    ],
  },
  markdown_to_html: {
    title: "Markdown to HTML",
    description:
      "Render Markdown to sanitized HTML. Raw HTML is escaped, never executed, and unsafe URLs are removed.",
    result: "HTML output",
    run: "Convert Markdown",
    layout: "code",
    limits: [
      "Supports headings, paragraphs, lists, tables, code, blockquotes, links, images and emphasis.",
      "Remote images are converted to links unless embedding is explicitly enabled.",
    ],
  },
  html_to_markdown: {
    title: "HTML to Markdown",
    description:
      "Convert an HTML fragment to Markdown without a DOM; scripts and unsafe URLs are dropped.",
    result: "Markdown output",
    run: "Convert HTML",
    layout: "code",
    limits: [
      "Complex layouts, CSS and nested tables are simplified. Script, style, iframe and SVG content is dropped.",
    ],
  },
  markdown_previewer: {
    title: "Markdown previewer",
    description:
      "Preview sanitized Markdown HTML with headings and document statistics.",
    result: "Preview",
    run: "Preview Markdown",
    layout: "code",
    limits: [
      "Raw HTML in the source is displayed as text rather than rendered.",
    ],
  },
  text_to_speech: {
    title: "Text to speech",
    description:
      "Prepare text for browser speech synthesis: SSML, utterance chunks and voice settings.",
    result: "Speech plan",
    run: "Prepare speech",
    privacy:
      "Runs locally. Playback uses your browser's built-in voices; text is not sent to a voice service and no audio file is created.",
    limits: [
      "Available voices, languages and quality vary by browser and operating system.",
      "No audio download is offered because the browser API does not provide one here.",
      "Voice cloning and impersonation are not supported.",
    ],
    hints: {
      rate: "0.25–4. 1 is normal speed.",
      pitch: "0–2. 1 is the natural pitch.",
      volume: "0–1.",
      lang: "BCP-47 language tag, for example en-US.",
    },
  },
};

export const textToolUi: Record<string, ToolUiConfig> = Object.fromEntries(
  Object.entries(SPECS).map(([id, spec]) => [id, build(id, spec)]),
);
