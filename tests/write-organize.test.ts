import { describe, expect, it } from "vitest";
import { dedupeLines } from "../packages/text-engine/index";
import { runDeveloperCapability } from "../packages/text-engine/developer/index";
import { detect, SAMPLES } from "../apps/web/components/developer/detect";
import {
  CHECKS,
  fixAll,
  marksOf,
  SAMPLE,
} from "../apps/web/components/text/text-checks";

const find = (id: string, text: string) =>
  CHECKS.find((check) => check.id === id)!.find(text);

describe("text desk checks", () => {
  it("leaves nothing it is sure about after one press", () => {
    for (const text of [
      SAMPLE,
      "<p>a</p>\n\n\n<p>a</p>",
      "a\u00A0\u00A0b\n \n \n \nc  ",
      "x\n\nx\n\ny",
    ]) {
      const fixed = fixAll(text);
      for (const check of CHECKS.filter((entry) => !entry.ask))
        expect([check.id, check.find(fixed)]).toEqual([check.id, []]);
      expect(fixAll(fixed)).toBe(fixed);
    }
  });
  it("does not mistake comparisons or repeated syllables", () => {
    expect(find("tags", "3 < 5 and 7 > 2")).toEqual([]);
    expect(fixAll("3 < 5")).toBe("3 < 5");
    expect(find("twice", "the theme, bye-bye bye")).toEqual([]);
    expect(find("twice", "The the end")).toEqual([[0, 7]]);
  });
  it("draws overlapping finds once, in order", () => {
    const marks = marksOf([
      { id: "lines", ranges: [[0, 10]] },
      {
        id: "spaces",
        ranges: [
          [8, 12],
          [14, 16],
        ],
      },
    ]);
    expect(marks.map(({ from, to }) => [from, to])).toEqual([
      [0, 10],
      [14, 16],
    ]);
  });
  it("keeps the empty lines between paragraphs when removing repeats", () => {
    expect(dedupeLines("a\n\nb\n\na")).toBe("a\n\nb\n");
    expect(dedupeLines("a\n\nb", { preserveEmptyLines: false })).toBe("a\nb");
  });
});

describe("developer detection", () => {
  it("runs every sample without an error", async () => {
    for (const [, text] of SAMPLES)
      for (const move of detect(text)!.moves)
        expect(
          (await runDeveloperCapability(move.id, move.input)).output,
        ).not.toBe("");
  });
  it("stays quick on hostile input", () => {
    const start = performance.now();
    for (const text of [
      "a".repeat(200_000),
      "* ".repeat(100_000),
      "{".repeat(200_000),
      "<".repeat(200_000),
      "a:".repeat(100_000),
      "ab ".repeat(66_000),
      "a,\n".repeat(66_000),
      "x{y".repeat(66_000),
    ])
      detect(text);
    expect(performance.now() - start).toBeLessThan(3000);
  });
});

describe("developer engine fixes", () => {
  it("reads cURL commands that run over several lines", async () => {
    const { output } = await runDeveloperCapability("curl_to_javascript", {
      input: "curl https://api.example.com/v1 \\\n  -H 'A: b' \\\r\n  -d 'x=1'",
    });
    expect(output).toContain('fetch("https://api.example.com/v1"');
    expect(output).toContain('"A": "b"');
  });
  it("only passes headers to Python when there are some", async () => {
    const bare = await runDeveloperCapability("curl_to_python", {
      input: "curl https://api.example.com/v1",
    });
    expect(bare.output).not.toContain("headers");
    const full = await runDeveloperCapability("curl_to_python", {
      input: "curl -H 'A: b' -d 'x=1' https://api.example.com/v1",
    });
    expect(full.output).toContain("headers=headers,");
    expect(full.output).toContain('data="x=1",');
  });
  it("hides passwords inside connection strings", async () => {
    const { output } = await runDeveloperCapability("env_editor", {
      input:
        "DATABASE_URL=postgres://app:hunter2@db/x\nSITE=https://a.example/b",
      mode: "redact",
    });
    expect(output).not.toContain("hunter2");
    expect(output).toContain("postgres://app:***REDACTED***@db/x");
    expect(output).toContain("SITE=https://a.example/b");
  });
  it("does not declare a JSON object type twice", async () => {
    const { output } = await runDeveloperCapability("json_to_typescript", {
      input: '{"a":1}',
      name: "Root",
    });
    expect(output.match(/Root/g)).toHaveLength(1);
  });
});
