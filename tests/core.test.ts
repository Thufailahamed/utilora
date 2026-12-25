import { describe, it, expect } from "vitest";
import {
  registry,
  validateRegistry,
  searchTools,
} from "../packages/tool-registry/index.ts";
import { execute } from "../packages/tool-runtime/index.ts";
import { formattedJsonChecksum } from "../packages/workflow-engine/index.ts";
import { randomUUID } from "node:crypto";
const options = { environment: "node" as const, randomUUID };
describe("canonical registry", () => {
  it("has 678 valid entries", () => {
    expect(registry).toHaveLength(931);
    expect(() => validateRegistry()).not.toThrow();
  });
  it("finds a matching tool", () =>
    expect(searchTools("percentage")[0]?.id).toBe("percentage_calculator"));
  for (const tool of registry)
    it(`executes ${tool.id} reference input`, { timeout: 30_000 }, async () =>
      expect((await execute(tool.id, tool.example, options)).state).toBe(
        "completed",
      ),
    );
});
describe("execution", () => {
  it("computes percentages", async () =>
    expect(
      await execute(
        "percentage_calculator",
        { a: 20, b: 150, mode: "of" },
        options,
      ),
    ).toMatchObject({ state: "completed", output: { value: 30 } }));
  it("converts freezing point", async () =>
    expect(
      await execute(
        "unit_converter",
        { value: 32, from: "F", to: "C" },
        options,
      ),
    ).toMatchObject({ output: { value: 0 } }));
  it("rejects invalid JSON safely", async () =>
    expect(
      await execute("json_formatter", { text: "{", mode: "format" }, options),
    ).toMatchObject({ state: "failed" }));
  it("rejects invalid Base64", async () =>
    expect(
      await execute(
        "base64_converter",
        { text: "%%%", mode: "decode" },
        options,
      ),
    ).toMatchObject({ state: "failed" }));
  it("computes known digest", async () =>
    expect(
      await execute("sha256_checksum", { text: "abc" }, options),
    ).toMatchObject({
      output: {
        result:
          "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      },
    }));
  it("honors cancellation", async () => {
    const c = new AbortController();
    c.abort();
    expect(
      await execute(
        "word_counter",
        { text: "abc" },
        { ...options, signal: c.signal },
      ),
    ).toMatchObject({ state: "cancelled" });
  });
  it("runs the reference workflow", async () =>
    expect(await formattedJsonChecksum('{"a":1}', options)).toMatchObject({
      state: "completed",
      formatted: '{\n  "a": 1\n}',
    }));
});
describe("reference tool boundaries", () => {
  it("uses percentage change and difference formulas", async () => {
    expect(
      await execute(
        "percentage_calculator",
        { mode: "change", a: 100, b: 150 },
        options,
      ),
    ).toMatchObject({ output: { value: 50 } });
    expect(
      await execute(
        "percentage_calculator",
        { mode: "difference", a: 90, b: 110 },
        options,
      ),
    ).toMatchObject({ output: { value: 20 } });
    expect(
      (
        await execute(
          "percentage_calculator",
          { mode: "change", a: 0, b: 10 },
          options,
        )
      ).state,
    ).toBe("failed");
  });
  it("rejects incompatible units and temperatures below absolute zero", async () => {
    expect(
      (
        await execute(
          "unit_converter",
          { value: 1, from: "kg", to: "m" },
          options,
        )
      ).state,
    ).toBe("failed");
    expect(
      (
        await execute(
          "unit_converter",
          { value: -1, from: "K", to: "C" },
          options,
        )
      ).state,
    ).toBe("failed");
  });
  it("counts Unicode code points", async () =>
    expect(
      await execute("word_counter", { text: "é 🌍\n\n東京" }, options),
    ).toMatchObject({
      output: { words: 2, characters: 7, nonWhitespace: 4, paragraphs: 2 },
    }));
  it("produces a QR matrix with square dimensions", async () => {
    const r = await execute(
      "qr_generator",
      { text: "https://example.org", size: 256 },
      options,
    );
    expect(r.state).toBe("completed");
    if (r.state === "completed") {
      const o = r.output as { matrix: string[]; svg: string };
      expect(o.svg).toContain("<svg");
      expect(o.matrix.every((row) => row.length === o.matrix.length)).toBe(
        true,
      );
    }
  });
  it("supports Unicode Base64 and URL round trips", async () => {
    const value = "Hello 世界 🌍";
    const encoded = await execute(
      "base64_converter",
      { text: value, mode: "encode" },
      options,
    );
    if (encoded.state !== "completed") throw Error("encoding failed");
    expect(
      await execute(
        "base64_converter",
        { text: (encoded.output as { result: string }).result, mode: "decode" },
        options,
      ),
    ).toMatchObject({ output: { result: value } });
    expect(
      await execute(
        "url_converter",
        { text: "%E4%B8%96%E7%95%8C", mode: "decode" },
        options,
      ),
    ).toMatchObject({ output: { result: "世界" } });
  });
  it("generates distinct batch v4 identifiers", async () => {
    const r = await execute("uuid_generator", { count: 10 }, options);
    if (r.state !== "completed") throw Error("UUID failed");
    const values = (r.output as { values: string[] }).values;
    expect(new Set(values).size).toBe(10);
    expect(values.every((v) => v[14] === "4")).toBe(true);
  });
  it("counts quoted CSV fields and missing values", async () =>
    expect(
      await execute(
        "csv_inspector",
        { text: 'name,city\n"Doe, Jane",\nBob,Paris', header: "yes" },
        options,
      ),
    ).toMatchObject({
      output: {
        rows: 2,
        columns: 2,
        headers: ["name", "city"],
        missing: [0, 1],
      },
    }));
  it("detects line additions and removals", async () => {
    const r = await execute(
      "text_diff",
      { before: "a\nb\n", after: "a\nc\n" },
      options,
    );
    expect(r).toMatchObject({
      state: "completed",
      output: {
        changes: [
          { kind: "unchanged", text: "a\n" },
          { kind: "removed", text: "b\n" },
          { kind: "added", text: "c\n" },
        ],
      },
    });
  });
  it("rejects unsupported images", async () =>
    expect(
      (await execute("image_inspector", { bytes: [1, 2, 3] }, options)).state,
    ).toBe("failed"));
});
