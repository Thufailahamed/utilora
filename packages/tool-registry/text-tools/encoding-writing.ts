/**
 * Phase 5 text tools, groups F (encoding) and G (writing utilities).
 */
import { z } from "../zod-setup.ts";
import {
  asciiCodesToText,
  binaryToText,
  buildSpeechPlan,
  generateLoremIpsum,
  hexToText,
  htmlToMarkdown,
  markdownStats,
  morseToText,
  renderMarkdown,
  slugify,
  textToAsciiCodes,
  textToBinary,
  textToHex,
  textToMorse,
} from "@utilora/text-engine";
import {
  field,
  makeSimple,
  makeTool,
  outText,
  TEXT_FIELD,
  type TextDefineFn,
} from "./shared.ts";

const RADIXES = ["decimal", "hex"] as const;

export function createEncodingWritingTools(define: TextDefineFn) {
  const tool = makeTool(define);
  const simple = makeSimple(define);

  const toBinary = simple({
    id: "text_to_binary",
    name: "Text to binary",
    slug: "to-binary",
    description:
      "Convert text to its UTF-8 bytes written as 8-bit binary groups.",
    topics: ["transform", "encoding"],
    options: {
      separator: z.string().max(10).default(" "),
      groupSize: z.number().int().min(1).max(64).default(1),
    },
    example: { text: "Hi 👋" },
    fields: [
      TEXT_FIELD,
      field("separator", "Separator"),
      field("groupSize", "Bytes per group", "number"),
    ],
    run: ({ text, separator, groupSize }) =>
      textToBinary(text, { separator, groupSize }),
  });

  const fromBinary = simple({
    id: "binary_to_text",
    name: "Binary to text",
    slug: "from-binary",
    description:
      "Decode UTF-8 binary (groups of 8 bits) back into text with strict validation.",
    topics: ["transform", "encoding"],
    options: { fatal: z.boolean().default(true) },
    example: { text: "01001000 01101001" },
    fields: [TEXT_FIELD, field("fatal", "Reject invalid UTF-8", "boolean")],
    run: ({ text, fatal }) => binaryToText(text, { fatal }),
  });

  const toHex = simple({
    id: "text_to_hex",
    name: "Text to hexadecimal",
    slug: "to-hex",
    description: "Convert text to UTF-8 bytes written as hexadecimal pairs.",
    topics: ["transform", "encoding"],
    options: {
      separator: z.string().max(10).default(" "),
      groupSize: z.number().int().min(1).max(64).default(1),
      uppercase: z.boolean().default(false),
    },
    example: { text: "Hi 👋" },
    fields: [
      TEXT_FIELD,
      field("separator", "Separator"),
      field("groupSize", "Bytes per group", "number"),
      field("uppercase", "Uppercase hex", "boolean"),
    ],
    run: ({ text, separator, groupSize, uppercase }) =>
      textToHex(text, { separator, groupSize, uppercase }),
  });

  const fromHex = simple({
    id: "hex_to_text",
    name: "Hexadecimal to text",
    slug: "from-hex",
    description:
      "Decode hexadecimal UTF-8 bytes into text, rejecting malformed input.",
    topics: ["transform", "encoding"],
    options: { fatal: z.boolean().default(true) },
    example: { text: "48 69" },
    fields: [TEXT_FIELD, field("fatal", "Reject invalid UTF-8", "boolean")],
    run: ({ text, fatal }) => hexToText(text, { fatal }),
  });

  const toAscii = simple({
    id: "text_to_ascii",
    name: "Text to ASCII codes",
    slug: "to-ascii",
    description:
      "Write each Unicode code point as a decimal or hexadecimal number. Despite the familiar name, this is code-point output, not limited to ASCII.",
    topics: ["transform", "encoding"],
    options: {
      separator: z.string().max(10).default(" "),
      radix: z.enum(RADIXES).default("decimal"),
    },
    example: { text: "A é 中" },
    fields: [
      TEXT_FIELD,
      field("separator", "Separator"),
      field("radix", "Number base", "select", RADIXES),
    ],
    run: ({ text, separator, radix }) =>
      textToAsciiCodes(text, {
        separator,
        radix: radix === "hex" ? 16 : 10,
      }),
  });

  const fromAscii = simple({
    id: "ascii_to_text",
    name: "ASCII codes to text",
    slug: "from-ascii",
    description:
      "Turn decimal or hexadecimal code points back into Unicode text.",
    topics: ["transform", "encoding"],
    options: { radix: z.enum(RADIXES).default("decimal") },
    example: { text: "65 233 20013" },
    fields: [TEXT_FIELD, field("radix", "Number base", "select", RADIXES)],
    run: ({ text, radix }) =>
      asciiCodesToText(text, { radix: radix === "hex" ? 16 : 10 }),
  });

  const toMorse = simple({
    id: "text_to_morse",
    name: "Text to Morse code",
    slug: "to-morse",
    description:
      "Encode text with International Morse (ITU). Letters are separated by spaces and words by /.",
    topics: ["transform", "encoding"],
    options: {
      unsupported: z.enum(["keep", "skip", "mark"]).default("keep"),
    },
    example: { text: "SOS hello world" },
    fields: [
      TEXT_FIELD,
      field("unsupported", "Unsupported characters", "select", [
        "keep",
        "skip",
        "mark",
      ]),
    ],
    run: ({ text, unsupported }) => textToMorse(text, { unsupported }),
  });

  const fromMorse = tool({
    id: "morse_to_text",
    name: "Morse code to text",
    slug: "from-morse",
    description:
      "Decode International Morse code into uppercase text and report unknown sequences.",
    topics: ["transform", "encoding"],
    options: {
      unknown: z.enum(["question", "keep", "skip"]).default("question"),
    },
    output: z.object({
      result: z.string(),
      unknownSequences: z.number().int().nonnegative(),
    }),
    example: { text: "... --- ... / .... . .-.. .-.. ---" },
    fields: [
      TEXT_FIELD,
      field("unknown", "Unknown sequences", "select", [
        "question",
        "keep",
        "skip",
      ]),
    ],
    run: ({ text, unknown }) => {
      const decoded = morseToText(text, { unknown });
      return {
        result: decoded.text,
        unknownSequences: decoded.unknownSequences,
      };
    },
  });

  /* Group G: writing utilities */

  const lorem = define({
    id: "lorem_ipsum_generator",
    name: "Lorem Ipsum generator",
    slug: "lorem-ipsum",
    category: "text",
    description:
      "Generate deterministic placeholder paragraphs with configurable length and seed.",
    topics: ["transform", "writing"],
    input: z.object({
      paragraphs: z.number().int().min(1).max(50).default(3),
      sentencesPerParagraph: z.number().int().min(1).max(30).default(4),
      wordsPerSentence: z.number().int().min(3).max(60).default(12),
      startWithLorem: z.boolean().default(true),
      seed: z.number().int().min(0).max(2_147_483_647).default(1),
    }),
    output: outText,
    example: { paragraphs: 2, sentencesPerParagraph: 3, seed: 7 },
    fields: [
      field("paragraphs", "Paragraphs", "number"),
      field("sentencesPerParagraph", "Sentences per paragraph", "number"),
      field("wordsPerSentence", "Words per sentence", "number"),
      field("startWithLorem", "Start with Lorem ipsum", "boolean"),
      field("seed", "Seed", "number"),
    ],
    execute: (options) => ({ result: generateLoremIpsum(options) }),
  });

  const slug = simple({
    id: "text_slug_generator",
    name: "Text slug generator",
    slug: "slug",
    description:
      "Turn a title into a URL slug with Unicode-aware transliteration and a safe fallback for non-Latin scripts.",
    topics: ["transform", "writing"],
    options: {
      separator: z.enum(["-", "_"]).default("-"),
      lowercase: z.boolean().default(true),
      asciiOnly: z.boolean().default(true),
      maxLength: z.number().int().min(1).max(200).default(80),
    },
    example: { text: "Hello, World! 2024" },
    fields: [
      TEXT_FIELD,
      field("separator", "Separator", "select", ["-", "_"]),
      field("lowercase", "Lowercase", "boolean"),
      field("asciiOnly", "Transliterate to ASCII", "boolean"),
      field("maxLength", "Maximum length", "number"),
    ],
    run: ({ text, separator, lowercase, asciiOnly, maxLength }) =>
      slugify(text, { separator, lowercase, asciiOnly, maxLength }),
  });

  const markdownToHtml = tool({
    id: "markdown_to_html",
    name: "Markdown to HTML",
    slug: "markdown-to-html",
    description:
      "Render Markdown (headings, lists, tables, code, links, emphasis) to sanitized HTML. Raw HTML is escaped, never executed.",
    topics: ["transform", "writing"],
    options: {
      allowRemoteImages: z.boolean().default(false),
      headingIds: z.boolean().default(true),
    },
    output: z.object({
      html: z.string(),
      headings: z.array(
        z.object({ level: z.number().int(), text: z.string(), id: z.string() }),
      ),
      links: z.array(z.string()),
      images: z.array(z.string()),
      blockedUrls: z.array(z.string()),
    }),
    example: {
      text: "# Hello\n\n**Bold** and [link](https://utilora.com)\n\n| a | b |\n| --- | --- |\n| 1 | 2 |",
    },
    fields: [
      field("text", "Markdown"),
      field("allowRemoteImages", "Embed remote images", "boolean"),
      field("headingIds", "Add heading IDs", "boolean"),
    ],
    run: ({ text, allowRemoteImages, headingIds }) => {
      const rendered = renderMarkdown(text, { allowRemoteImages, headingIds });
      return {
        html: rendered.html,
        headings: rendered.headings,
        links: rendered.links,
        images: rendered.images,
        blockedUrls: rendered.blockedUrls,
      };
    },
  });

  const htmlToMarkdownTool = tool({
    id: "html_to_markdown",
    name: "HTML to Markdown",
    slug: "html-to-markdown",
    description:
      "Convert an HTML fragment to Markdown without a DOM: scripts and styles are dropped and unsafe URLs removed.",
    topics: ["transform", "writing"],
    output: z.object({ result: z.string(), warnings: z.array(z.string()) }),
    example: {
      text: '<h2>Hi</h2><p>Hello <strong>bold</strong> <a href="https://x.test">link</a></p>',
    },
    fields: [field("text", "HTML")],
    run: ({ text }) => {
      const converted = htmlToMarkdown(text);
      return { result: converted.markdown, warnings: converted.warnings };
    },
  });

  const markdownPreview = tool({
    id: "markdown_previewer",
    name: "Markdown previewer",
    slug: "markdown-preview",
    description:
      "Preview sanitized Markdown HTML with headings, document statistics, links and image counts.",
    topics: ["transform", "writing"],
    options: { allowRemoteImages: z.boolean().default(false) },
    output: z.object({
      html: z.string(),
      headings: z.array(
        z.object({ level: z.number().int(), text: z.string(), id: z.string() }),
      ),
      words: z.number().int().nonnegative(),
      lines: z.number().int().nonnegative(),
      links: z.number().int().nonnegative(),
      images: z.number().int().nonnegative(),
    }),
    example: {
      text: "# Title\n\n- one\n- two\n\n```js\nconst a = 1;\n```",
    },
    fields: [
      field("text", "Markdown"),
      field("allowRemoteImages", "Embed remote images", "boolean"),
    ],
    run: ({ text, allowRemoteImages }) => {
      const rendered = renderMarkdown(text, { allowRemoteImages });
      const stats = markdownStats(text);
      return {
        html: rendered.html,
        headings: rendered.headings,
        words: stats.words,
        lines: stats.lines,
        links: rendered.links.length,
        images: rendered.images.length,
      };
    },
  });

  const textToSpeech = tool({
    id: "text_to_speech",
    name: "Text to speech",
    slug: "text-to-speech",
    description:
      "Prepare text for browser speech synthesis: SSML, bounded utterance chunks and voice settings. Playback happens in the browser; no audio file is generated.",
    topics: ["transform", "writing"],
    options: {
      lang: z.string().max(20).default("en-US"),
      rate: z.number().min(0.25).max(4).default(1),
      pitch: z.number().min(0).max(2).default(1),
      volume: z.number().min(0).max(1).default(1),
    },
    output: z.object({
      ssml: z.string(),
      chunks: z.array(z.string()),
      settings: z.object({
        lang: z.string(),
        rate: z.number(),
        pitch: z.number(),
        volume: z.number(),
        voiceHint: z.string(),
      }),
      estimatedSeconds: z.number().int().nonnegative(),
      notes: z.array(z.string()),
    }),
    example: { text: "Hello from Utilora. Your text stays in the browser." },
    fields: [
      TEXT_FIELD,
      field("lang", "Language"),
      field("rate", "Rate", "number"),
      field("pitch", "Pitch", "number"),
      field("volume", "Volume", "number"),
    ],
    run: ({ text, lang, rate, pitch, volume }) =>
      buildSpeechPlan(text, { lang, rate, pitch, volume }),
  });

  return [
    toBinary,
    fromBinary,
    toHex,
    fromHex,
    toAscii,
    fromAscii,
    toMorse,
    fromMorse,
    lorem,
    slug,
    markdownToHtml,
    htmlToMarkdownTool,
    markdownPreview,
    textToSpeech,
  ] as const;
}
