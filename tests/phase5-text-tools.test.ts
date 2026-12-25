import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import { registry, validateRegistry } from "../packages/tool-registry/index.ts";
import { execute } from "../packages/tool-runtime/index.ts";

const options = { environment: "node" as const, randomUUID };
const textTools = registry.filter((tool) => tool.category === "text");

async function run(id: string, input: Record<string, unknown>) {
  return execute(id, input, options);
}

describe("Phase 5 text tool catalog", () => {
  it("publishes the full text division around the existing tools", () => {
    expect(textTools).toHaveLength(71);
    expect(textTools.some((tool) => tool.id === "word_counter")).toBe(true);
    expect(textTools.some((tool) => tool.id === "text_diff")).toBe(true);
    expect(new Set(textTools.map((tool) => tool.id)).size).toBe(71);
    expect(new Set(textTools.map((tool) => tool.slug)).size).toBe(71);
    expect(() => validateRegistry()).not.toThrow();
  });

  it("keeps every text tool route under /text and every topic registered", () => {
    for (const tool of textTools) {
      expect(tool.category).toBe("text");
      expect(tool.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(tool.topics.length).toBeGreaterThan(0);
      expect(tool.platforms).toContain("web");
      expect(tool.platforms).toContain("local-mcp");
      expect(tool.platforms).toContain("cli");
    }
  });
});

describe("Phase 5 text tools execute", () => {
  it("counts graphemes rather than code units", async () => {
    const result = await run("character_counter", {
      text: "a👨‍👩‍👧‍👦e\u0301",
    });
    expect(result.state).toBe("completed");
    expect(result.output).toMatchObject({
      characters: 3,
      codePoints: 10,
      codeUnits: 14,
    });
  });

  it("counts sentences, paragraphs and lines", async () => {
    expect(
      await run("sentence_counter", { text: "One. Two! Three?" }),
    ).toMatchObject({
      output: { sentences: 3 },
    });
    expect(
      await run("paragraph_counter", { text: "a b\n\nc d\n\n e" }),
    ).toMatchObject({ output: { paragraphs: 3 } });
    expect(await run("line_counter", { text: "a\nb\n\nc" })).toMatchObject({
      output: { lines: 4, nonEmptyLines: 3 },
    });
  });

  it("estimates reading and speaking time", async () => {
    const words = "word ".repeat(200).trim();
    expect(
      await run("reading_time", { text: words, wordsPerMinute: 200 }),
    ).toMatchObject({ output: { words: 200, minutes: 1 } });
    expect(
      await run("speaking_time", { text: words, wordsPerMinute: 130 }),
    ).toMatchObject({ output: { words: 200 } });
  });

  it("analyzes keywords, readability and full statistics", async () => {
    const keywords = await run("keyword_frequency", {
      text: "garden garden plant the the rose rose rose",
    });
    expect(keywords.state).toBe("completed");
    expect(
      (keywords.output as { keywords: { word: string }[] }).keywords[0],
    ).toMatchObject({ word: "rose" });
    const readability = await run("readability_analyzer", {
      text: "The cat sat on the mat. It was a sunny day. The dog ran outside.",
    });
    expect(readability).toMatchObject({ output: { applicable: true } });
    const arabic = await run("readability_analyzer", {
      text: "نص عربي طويل للاختبار. جملة أخرى هنا.",
    });
    expect(arabic).toMatchObject({ output: { applicable: false } });
    expect(
      await run("text_statistics", { text: "Some text here." }),
    ).toMatchObject({
      state: "completed",
    });
  });

  it("converts every case through the universal converter", async () => {
    const cases: [string, string][] = [
      ["upper", "HELLO WORLD"],
      ["lower", "hello world"],
      ["snake", "hello_world"],
      ["kebab", "hello-world"],
      ["camel", "helloWorld"],
      ["pascal", "HelloWorld"],
      ["constant", "HELLO_WORLD"],
      ["dot", "hello.world"],
    ];
    for (const [target, expected] of cases) {
      const result = await run("case_converter", {
        text: "Hello World",
        target,
      });
      expect(result.state, target).toBe("completed");
      expect((result.output as { result: string }).result, target).toBe(
        expected,
      );
    }
  });

  it("cleans whitespace, markup, duplicates and emoji", async () => {
    expect(
      (await run("remove_extra_spaces", { text: "  a   b\t c  " })).output,
    ).toMatchObject({ result: "a b c" });
    const html = await run("remove_html_tags", {
      text: "<p>Hi</p><script>alert(1)</script>",
    });
    expect(JSON.stringify(html.output)).not.toContain("alert");
    expect(
      (
        await run("remove_duplicate_lines", {
          text: "a\nA\nb\na",
          caseSensitive: false,
        })
      ).output,
    ).toMatchObject({ result: "a\nb" });
    expect(
      (await run("remove_emojis", { text: "ok 👋🏽" })).output,
    ).toMatchObject({ result: "ok " });
    expect(
      (await run("unicode_normalizer", { text: "e\u0301", form: "NFC" }))
        .output,
    ).toMatchObject({ result: "é" });
  });

  it("manipulates lines safely", async () => {
    expect(
      (await run("sort_lines", { text: "10\n2\n1", mode: "numeric" })).output,
    ).toMatchObject({ result: "1\n2\n10" });
    expect(
      (await run("shuffle_lines", { text: "a\nb\nc\nd", seed: 42 })).output,
    ).toMatchObject({
      result: (await run("shuffle_lines", { text: "a\nb\nc\nd", seed: 42 }))
        .output?.result,
    });
    expect(
      (
        await run("find_replace", {
          text: "cat catalog cat",
          find: "cat",
          replace: "dog",
          wholeWord: true,
        })
      ).output,
    ).toMatchObject({ result: "dog catalog dog" });
    expect(
      (
        await run("regex_replace", {
          text: "Order 123",
          pattern: "(\\d+)",
          replacement: "#$1",
        })
      ).output,
    ).toMatchObject({ result: "Order #123" });
  });

  it("rejects unsafe regular expressions", async () => {
    const result = await run("regex_replace", {
      text: "aaaaaaaaaaaaaaaaaaaaaaaaaaaa!",
      pattern: "(a+)+$",
      replacement: "x",
    });
    expect(result.state).toBe("failed");
  });

  it("extracts candidates without verifying them", async () => {
    const emails = await run("extract_emails", {
      text: "a@example.com and b@example.org",
    });
    expect(emails.output).toMatchObject({
      matches: ["a@example.com", "b@example.org"],
      count: 2,
    });
    const urls = await run("extract_urls", {
      text: "See https://utilora.com and www.example.org.",
    });
    expect(urls.output).toMatchObject({
      matches: ["https://utilora.com", "www.example.org"],
    });
    expect(
      (
        await run("extract_between_delimiters", {
          text: "[a] [b]",
          start: "[",
          end: "]",
        })
      ).output,
    ).toMatchObject({ matches: ["a", "b"] });
  });

  it("compares texts and reports lexical similarity", async () => {
    const diff = await run("text_diff", {
      before: "Hello\nworld",
      after: "Hello\nUtilora",
    });
    expect(diff.state).toBe("completed");
    expect(
      (await run("text_similarity", { a: "the quick fox", b: "the quick fox" }))
        .output,
    ).toMatchObject({ jaccard: 1, identical: true });
  });

  it("round-trips binary, hex, code points and Morse", async () => {
    const sample = "héllo 👋";
    const binary = await run("text_to_binary", { text: sample });
    expect(
      (
        await run("binary_to_text", {
          text: (binary.output as { result: string }).result,
        })
      ).output,
    ).toMatchObject({ result: sample });
    const hex = await run("text_to_hex", { text: sample });
    expect(
      (
        await run("hex_to_text", {
          text: (hex.output as { result: string }).result,
        })
      ).output,
    ).toMatchObject({ result: sample });
    const codes = await run("text_to_ascii", { text: "A é 中" });
    expect(
      (
        await run("ascii_to_text", {
          text: (codes.output as { result: string }).result,
        })
      ).output,
    ).toMatchObject({ result: "A é 中" });
    const morse = await run("text_to_morse", { text: "SOS hello" });
    expect(
      (
        await run("morse_to_text", {
          text: (morse.output as { result: string }).result,
        })
      ).output,
    ).toMatchObject({ result: "SOS HELLO" });
  });

  it("reports invalid encodings as tool errors", async () => {
    expect((await run("hex_to_text", { text: "zz" })).state).toBe("failed");
    expect((await run("binary_to_text", { text: "101" })).state).toBe("failed");
  });

  it("renders Markdown without executing raw HTML or unsafe links", async () => {
    const result = await run("markdown_to_html", {
      text: "<script>alert(1)</script>\n\n[click](javascript:alert(1))",
    });
    expect(result.state).toBe("completed");
    const output = result.output as {
      html: string;
      blockedUrls: string[];
    };
    expect(output.html).not.toContain("<script>");
    expect(output.html).toContain("&lt;script&gt;");
    expect(output.html).not.toContain("javascript:");
    expect(output.blockedUrls).toHaveLength(1);
  });

  it("converts HTML to Markdown and previews Markdown", async () => {
    expect(
      (
        await run("html_to_markdown", {
          text: "<h2>Hi</h2><p><strong>bold</strong></p>",
        })
      ).output,
    ).toMatchObject({ result: expect.stringContaining("## Hi") });
    expect(
      await run("markdown_previewer", { text: "# Title\n\n- one\n- two" }),
    ).toMatchObject({
      state: "completed",
      output: { headings: [{ level: 1, text: "Title" }] },
    });
  });

  it("generates deterministic Lorem Ipsum and slugs", async () => {
    const first = await run("lorem_ipsum_generator", {
      paragraphs: 2,
      seed: 7,
    });
    const second = await run("lorem_ipsum_generator", {
      paragraphs: 2,
      seed: 7,
    });
    expect(first.output).toEqual(second.output);
    expect(
      (await run("text_slug_generator", { text: "Hello, World! 2024" })).output,
    ).toMatchObject({ result: "hello-world-2024" });
  });

  it("builds a speech plan without producing audio", async () => {
    const result = await run("text_to_speech", {
      text: "Hello <world> & friends.",
      rate: 1.5,
    });
    expect(result.state).toBe("completed");
    const output = result.output as {
      ssml: string;
      chunks: string[];
      notes: string[];
      settings: { rate: number };
    };
    expect(output.ssml).toContain("&lt;world&gt;");
    expect(output.ssml).toContain("&amp;");
    expect(output.settings.rate).toBe(1.5);
    expect(output.chunks.length).toBeGreaterThan(0);
    expect(output.notes.join(" ")).toContain("voices differ");
  });

  it("rejects text beyond the documented limit", async () => {
    const result = await run("uppercase_converter", {
      text: "a".repeat(250_001),
    });
    expect(result.state).toBe("failed");
  });
});
