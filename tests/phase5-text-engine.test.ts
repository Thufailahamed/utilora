import { describe, expect, it } from "vitest";
import {
  addLineNumbers,
  analyzeText,
  asciiCodesToText,
  binaryToText,
  buildSpeechPlan,
  compareSimilarity,
  countText,
  dedupeLines,
  diffText,
  extractBetweenDelimiters,
  extractEmails,
  extractPhoneNumbers,
  extractUrls,
  findReplace,
  generateLoremIpsum,
  hexToText,
  htmlToMarkdown,
  keywordFrequency,
  levenshteinDistance,
  morseToText,
  readabilityScores,
  removeAccents,
  removeEmojis,
  renderMarkdown,
  reverseText,
  segmentGraphemes,
  segmentWords,
  slugify,
  sortLines,
  stripHtmlTags,
  textToAsciiCodes,
  textToBinary,
  textToHex,
  textToMorse,
  toCamelCase,
  toKebabCase,
  toSnakeCase,
  toTitleCase,
  tokenizeIdentifier,
} from "../packages/text-engine/index.ts";

const MULTILINGUAL = [
  "English text with words.",
  "نص عربي للاختبار",
  "தமிழ் உரை சோதனை",
  "සිංහල පෙළ",
  "हिन्दी पाठ परीक्षण",
  "中文测试文本",
  "日本語のテスト",
  "Texte français avec des accents éàü.",
  "Deutscher Text mit Umlauten äöüß.",
  "Texto en español con ñ y acentos.",
];

describe("Phase 5 text engine: Unicode counting", () => {
  it("distinguishes graphemes, code points and code units", () => {
    const stats = countText("a👨‍👩‍👧‍👦e\u0301");
    expect(stats.graphemes).toBe(3);
    expect(stats.codeUnits).toBe("a👨‍👩‍👧‍👦e\u0301".length);
    expect(stats.codePoints).toBe(1 + 7 + 2);
    expect(stats.characters).toBe(stats.graphemes);
  });
  it("keeps ZWJ emoji and combining sequences intact", () => {
    expect(segmentGraphemes("👨‍👩‍👧‍👦")).toHaveLength(1);
    expect(segmentGraphemes("e\u0301")).toHaveLength(1);
    expect(reverseText("a👨‍👩‍👧‍👦e\u0301")).toBe("e\u0301👨‍👩‍👧‍👦a");
  });
  it("segments words in every supported script", () => {
    for (const sample of MULTILINGUAL) {
      expect(segmentWords(sample).length).toBeGreaterThan(0);
      expect(countText(sample).words).toBeGreaterThan(0);
    }
  });
  it("counts lines and paragraphs with mixed line endings", () => {
    const stats = countText("one\r\ntwo\rthree\n\nfour");
    expect(stats.lines).toBe(5);
    expect(stats.paragraphs).toBe(2);
    expect(stats.lineEnding).toBe("crlf");
  });
});

describe("Phase 5 text engine: analysis", () => {
  it("computes reading and speaking time", () => {
    const report = analyzeText("word ".repeat(400));
    expect(report.readingTime.words).toBe(400);
    expect(report.readingTime.minutes).toBeCloseTo(2, 1);
    expect(report.speakingTime.wordsPerMinute).toBe(130);
  });
  it("applies English readability formulas only to Latin text", () => {
    const english = readabilityScores(
      "The cat sat on the mat. It was a sunny day. The dog ran outside.",
    );
    expect(english.applicable).toBe(true);
    expect(english.fleschReadingEase).not.toBeNull();
    expect(english.fleschKincaidGrade).not.toBeNull();
    const arabic = readabilityScores("نص عربي طويل للاختبار. جملة أخرى هنا.");
    expect(arabic.applicable).toBe(false);
    expect(arabic.fleschReadingEase).toBeNull();
  });
  it("ranks keywords and drops common stop words", () => {
    const top = keywordFrequency("garden garden plant the the rose rose rose");
    expect(top[0]).toMatchObject({ word: "rose", count: 3 });
    expect(top.find((item) => item.word === "the")).toBeUndefined();
  });
});

describe("Phase 5 text engine: case conversion", () => {
  it("tokenizes camel, acronyms, digits and separators", () => {
    expect(tokenizeIdentifier("HTTPServer-error 2")).toEqual([
      "HTTP",
      "Server",
      "error",
      "2",
    ]);
  });
  it("converts developer cases", () => {
    expect(toCamelCase("hello world")).toBe("helloWorld");
    expect(toSnakeCase("HTTPServer error")).toBe("http_server_error");
    expect(toKebabCase("Hello World 2")).toBe("hello-world-2");
  });
  it("title-cases with small-word rules and preserves acronyms", () => {
    expect(toTitleCase("the war of the worlds")).toBe("The War of the Worlds");
    expect(toTitleCase("NASA and the moon")).toBe("NASA and the Moon");
  });
});

describe("Phase 5 text engine: cleaning", () => {
  it("deduplicates lines case-insensitively when asked", () => {
    expect(dedupeLines("a\nA\nb\na", { caseSensitive: false })).toBe("a\nb");
    expect(dedupeLines("a\nb\na", { keep: "last" })).toBe("b\na");
  });
  it("strips HTML including script content", () => {
    const output = stripHtmlTags(
      "<h1>Hello</h1><script>alert(1)</script><p>World &amp; more</p>",
    );
    expect(output).toContain("Hello");
    expect(output).toContain("World & more");
    expect(output).not.toContain("alert");
    expect(output).not.toContain("<h1>");
  });
  it("removes emoji sequences but keeps text", () => {
    expect(removeEmojis("hi 👋🏽 👨‍👩‍👧‍👦 there")).toBe("hi   there");
  });
  it("removes diacritics and optionally transliterates", () => {
    expect(removeAccents("café naïve")).toBe("cafe naive");
    expect(removeAccents("straße", { transliterate: true })).toBe("strasse");
  });
});

describe("Phase 5 text engine: manipulation", () => {
  it("replaces literally with case and whole-word options", () => {
    expect(findReplace("Cat cat catalog", "cat", "dog").result).toBe(
      "Cat dog dogalog",
    );
    expect(
      findReplace("Cat cat catalog", "cat", "dog", {
        caseSensitive: false,
        wholeWord: true,
      }),
    ).toMatchObject({ result: "dog dog catalog", replacements: 2 });
  });
  it("sorts numerically, naturally and by length", () => {
    expect(sortLines("10\n2\n1", { mode: "numeric" })).toBe("1\n2\n10");
    expect(sortLines("item10\nitem2", { mode: "natural" })).toBe(
      "item2\nitem10",
    );
    expect(sortLines("aaa\nb\ncc", { mode: "length" })).toBe("b\ncc\naaa");
  });
  it("numbers lines with padding", () => {
    expect(addLineNumbers("a\nb", { start: 9, pad: true })).toBe(
      "09. a\n10. b",
    );
  });
});

describe("Phase 5 text engine: extraction", () => {
  it("extracts emails, URLs and phone candidates without verifying them", () => {
    expect(
      extractEmails("write to a.b+c@example.co.uk or x@y.io").matches,
    ).toEqual(["a.b+c@example.co.uk", "x@y.io"]);
    expect(
      extractUrls("See https://utilora.com/text, and www.example.org/path."),
    ).toMatchObject({
      matches: ["https://utilora.com/text", "www.example.org/path"],
    });
    expect(
      extractPhoneNumbers("Call +1 (555) 010-9999 or 555-0100.").matches,
    ).toEqual(["+1 (555) 010-9999", "555-0100"]);
  });
  it("extracts text between delimiters", () => {
    expect(
      extractBetweenDelimiters("x [one] y [two] z", {
        start: "[",
        end: "]",
      }).matches,
    ).toEqual(["one", "two"]);
  });
});

describe("Phase 5 text engine: comparison", () => {
  it("computes Levenshtein distance", () => {
    expect(levenshteinDistance("kitten", "sitting")).toBe(3);
    expect(levenshteinDistance("", "abc")).toBe(3);
  });
  it("diffs words and reports identical text", () => {
    const diff = diffText("hello brave world", "hello world", {
      mode: "words",
    });
    expect(diff.identical).toBe(false);
    expect(diff.parts.some((part) => part.kind === "removed")).toBe(true);
    expect(diffText("same", "same").identical).toBe(true);
  });
  it("reports lexical similarity with an honest note", () => {
    const report = compareSimilarity(
      "the quick brown fox",
      "the quick red fox",
    );
    expect(report.jaccard).toBeGreaterThan(0.5);
    expect(report.note).toContain("plagiarism");
  });
});

describe("Phase 5 text engine: encodings", () => {
  it("round-trips UTF-8 binary and hex", () => {
    const sample = "héllo 👋";
    expect(binaryToText(textToBinary(sample))).toBe(sample);
    expect(hexToText(textToHex(sample))).toBe(sample);
  });
  it("round-trips code points", () => {
    const sample = "A é 中 👋";
    expect(asciiCodesToText(textToAsciiCodes(sample))).toBe(sample);
  });
  it("encodes and decodes International Morse", () => {
    const morse = textToMorse("SOS hello world");
    expect(morse).toContain("... --- ...");
    expect(morseToText(morse).text).toBe("SOS HELLO WORLD");
    expect(textToMorse("coffee ☕")).toContain("☕");
  });
  it("rejects invalid byte sequences", () => {
    expect(() => binaryToText("101")).toThrow();
    expect(() => hexToText("zz")).toThrow();
  });
});

describe("Phase 5 text engine: Markdown safety", () => {
  it("escapes raw HTML instead of executing it", () => {
    const rendered = renderMarkdown(
      "<script>alert(1)</script>\n\n**bold** and `code`",
    );
    expect(rendered.html).not.toContain("<script>");
    expect(rendered.html).toContain("&lt;script&gt;");
    expect(rendered.html).toContain("<strong>bold</strong>");
    expect(rendered.html).toContain("<code>code</code>");
  });
  it("blocks unsafe link and image schemes", () => {
    const rendered = renderMarkdown(
      "[click](javascript:alert(1)) ![img](data:image/png;base64,xx)",
    );
    expect(rendered.html).not.toContain("javascript:");
    expect(rendered.html).not.toContain("data:image");
    expect(rendered.blockedUrls).toHaveLength(2);
  });
  it("renders GFM tables and collects headings", () => {
    const rendered = renderMarkdown(
      "# Title\n\n| a | b |\n| --- | --- |\n| 1 | 2 |",
    );
    expect(rendered.html).toContain("<table>");
    expect(rendered.headings[0]).toMatchObject({ level: 1, text: "Title" });
  });
  it("converts simple HTML to Markdown", () => {
    const { markdown } = htmlToMarkdown(
      '<h2>Hi</h2><p>Hello <strong>bold</strong> <a href="https://x.test">link</a></p><script>bad()</script>',
    );
    expect(markdown).toContain("## Hi");
    expect(markdown).toContain("**bold**");
    expect(markdown).toContain("[link](https://x.test)");
    expect(markdown).not.toContain("bad()");
  });
});

describe("Phase 5 text engine: writing utilities", () => {
  it("slugs Unicode text without returning empty strings", () => {
    expect(slugify("Hello, World! 2024")).toBe("hello-world-2024");
    expect(slugify("தமிழ் உரை")).not.toBe("");
  });
  it("generates deterministic Lorem Ipsum", () => {
    const first = generateLoremIpsum({ paragraphs: 2, seed: 7 });
    expect(generateLoremIpsum({ paragraphs: 2, seed: 7 })).toBe(first);
    expect(first.startsWith("Lorem ipsum")).toBe(true);
    expect(first.split("\n\n")).toHaveLength(2);
  });
  it("builds a speech plan without claiming audio output", () => {
    const plan = buildSpeechPlan("Hello <world> & friends.", {
      rate: 1.5,
      lang: "en-US",
    });
    expect(plan.ssml).toContain("&lt;world&gt;");
    expect(plan.ssml).toContain("&amp;");
    expect(plan.settings.rate).toBe(1.5);
    expect(plan.chunks.length).toBeGreaterThan(0);
    expect(plan.notes.join(" ")).toContain("voices differ");
  });
});
