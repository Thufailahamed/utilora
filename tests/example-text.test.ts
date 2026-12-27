import { describe, expect, it } from "vitest";
import { exampleText, shorten } from "../apps/web/lib/example-text";
import { metadata, registry } from "../packages/tool-registry/index";

describe("examples shown to people", () => {
  it("replaces file contents and keeps everything else", () => {
    const bytes = Array.from({ length: 1200 }, (_, i) => i % 256);
    const input = { files: [{ name: "a.wav", bytes }], at: 2, note: null };
    const text = exampleText(input, 2);
    expect(JSON.parse(text)).toEqual({
      files: [{ name: "a.wav", bytes: expect.stringContaining("1,200") }],
      at: 2,
      note: null,
    });
    expect(exampleText({ bytes: new Uint8Array(1200) })).toBe(
      exampleText({ bytes }),
    );
    expect(input.files[0]!.bytes).toBe(bytes);
    expect(exampleText({ base64: "A".repeat(4000) })).toContain("4,000");
    const short = { bytes: [1, 2, 3], values: bytes, base64: "AAAA" };
    expect(shorten(short)).toEqual(short);
  });

  it("keeps the examples of all tools small", () => {
    for (const tool of registry)
      for (const example of [tool.example, metadata(tool).exampleOutput])
        expect(exampleText(example, 2).length, tool.id).toBeLessThan(20_000);
  });
});
