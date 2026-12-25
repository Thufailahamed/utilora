import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { getTool, registry } from "../packages/tool-registry/index.ts";
import { execute } from "../packages/tool-runtime/index.ts";

const options = {
  environment: "node" as const,
  randomUUID: () => crypto.randomUUID(),
};

async function run(id: string, input: unknown) {
  return execute(id, input as never, options);
}

function bytesOf(output: unknown): Uint8Array {
  const value = (output as { bytes?: unknown }).bytes;
  if (value instanceof Uint8Array) return value;
  if (Array.isArray(value)) return Uint8Array.from(value as number[]);
  throw new Error("Output did not include bytes");
}

describe("Phase 14 registry test matrix artifact", () => {
  const matrix = JSON.parse(
    readFileSync("docs/tool-test-matrix.json", "utf8"),
  ) as {
    summary: {
      registryCount: number;
      tested: number;
      passed: number;
      failed: number;
      testTotals: Record<string, { pass: number; fail: number }>;
    };
    tools: {
      id: string;
      overall: string;
      tests: Record<string, { status: string }>;
    }[];
  };

  it("covers every published registry tool with zero failures", () => {
    expect(matrix.summary.registryCount).toBe(registry.length);
    expect(matrix.summary.tested).toBe(registry.length);
    expect(matrix.summary.passed).toBe(registry.length);
    expect(matrix.summary.failed).toBe(0);
    expect(new Set(matrix.tools.map((tool) => tool.id)).size).toBe(
      registry.length,
    );
    expect(matrix.tools.every((tool) => tool.overall === "pass")).toBe(true);
    for (const required of [
      "validExample",
      "emptyInput",
      "invalidInput",
      "nullInput",
      "cancellation",
      "metadata",
    ]) {
      expect(matrix.summary.testTotals[required]).toEqual({
        pass: registry.length,
        fail: 0,
      });
    }
    expect(matrix.summary.testTotals.deterministicRepeat).toEqual({
      pass: 626,
      fail: 0,
    });
  });

  it("has unique IDs, unique slugs per category and unique routes", () => {
    expect(new Set(registry.map((tool) => tool.id)).size).toBe(registry.length);
    const routes = registry.map((tool) => `${tool.category}/${tool.slug}`);
    expect(new Set(routes).size).toBe(registry.length);
  });
});

describe("Phase 14 independent reference calculations", () => {
  it("computes percentage modes and rejects zero-denominator change", async () => {
    expect(
      await run("percentage_calculator", { mode: "of", a: 20, b: 150 }),
    ).toMatchObject({ state: "completed", output: { value: 30 } });
    expect(
      await run("percentage_calculator", { mode: "change", a: 120, b: 150 }),
    ).toMatchObject({ state: "completed", output: { value: 25 } });
    expect(
      await run("percentage_calculator", { mode: "difference", a: 90, b: 110 }),
    ).toMatchObject({ state: "completed", output: { value: 20 } });
    const zero = await run("percentage_calculator", {
      mode: "change",
      a: 0,
      b: 10,
    });
    expect(zero.state).toBe("failed");
    expect(zero.error?.code).toBeTruthy();
  });

  it("matches exact unit conversion factors (length, mass, temperature, digital)", async () => {
    const convert = (query: string) =>
      run("convert_units", {
        query,
        precision: 10,
        notation: "auto",
        locale: "en-US",
      });
    expect(await convert("1 inch to cm")).toMatchObject({
      output: { value: 2.54, unit: "cm" },
    });
    expect(await convert("0 celsius to fahrenheit")).toMatchObject({
      output: { value: 32, unit: "F" },
    });
    expect(await convert("100 celsius to fahrenheit")).toMatchObject({
      output: { value: 212, unit: "F" },
    });
    const kg = await convert("1 kg to lb");
    expect(kg.state).toBe("completed");
    expect((kg.output as { value: number }).value).toBeCloseTo(2.2046226218, 8);
    expect(await convert("1024 MB to GB")).toMatchObject({
      output: { value: 1.024, unit: "GB" },
    });
    expect(
      await run("digital_converter", {
        capability: "f_digital_storage",
        value: 1,
        from: "GiB",
        to: "MiB",
        precision: 6,
        notation: "auto",
        locale: "en-US",
      }),
    ).toMatchObject({ output: { value: 1024 } });
  });

  it("matches independent loan and mortgage payment formulas", async () => {
    // P * r * (1+r)^n / ((1+r)^n - 1), P=320000, r=0.065/12, n=360.
    const mortgage = await run("mortgage_calculator", {
      currency: "USD",
      price: 400000,
      downPayment: 80000,
      annualRate: 6.5,
      years: 30,
      annualPropertyTax: 4800,
      annualInsurance: 1800,
      monthlyHoa: 0,
      monthlyPmi: 0,
    });
    expect(mortgage.state).toBe("completed");
    const mortgageOut = mortgage.output as Record<string, number>;
    expect(mortgageOut.monthlyPayment).toBeCloseTo(2572.62, 2);
    expect(mortgageOut.principalInterest).toBeCloseTo(2022.62, 2);
    expect(mortgageOut.loanAmount).toBe(320000);
    expect(mortgageOut.totalPaid).toBeCloseTo(
      mortgageOut.totalInterest + mortgageOut.loanAmount + (4800 + 1800) * 30,
      2,
    );

    const loan = await run("universal_loan", {
      currency: "USD",
      principal: 25000,
      annualRate: 6.5,
      years: 10,
      paymentsPerYear: 12,
      extraPayment: 0,
    });
    expect(loan.state).toBe("completed");
    const loanOut = loan.output as Record<string, number>;
    expect(loanOut.monthlyPayment).toBeCloseTo(283.87, 2);
    expect(loanOut.payoffPayments).toBe(120);
    expect(loanOut.totalPaid).toBeCloseTo(loanOut.totalInterest + 25000, 2);
  });

  it("matches compound interest and arithmetic references", async () => {
    const compound = await run("compound_interest", {
      currency: "USD",
      principal: 10000,
      annualRate: 5,
      years: 10,
      compounding: "monthly",
    });
    expect(compound.state).toBe("completed");
    const compoundOut = compound.output as Record<string, number>;
    // 10000 * (1 + 0.05/12)^120 = 16470.0949...
    const matches = Object.values(compoundOut).some(
      (value) => typeof value === "number" && Math.abs(value - 16470.09) < 0.02,
    );
    expect(matches).toBe(true);

    expect(
      await run("basic_calculator", { expression: "12 + 8 * 3" }),
    ).toMatchObject({ state: "completed", output: { result: 36 } });
    expect(await run("sha256_checksum", { text: "abc" })).toMatchObject({
      output: {
        result:
          "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
      },
    });
  });
});

describe("Phase 14 file validation, limits and binary outputs", () => {
  it("produces independently recognizable PDF, JPEG and WAV signatures", async () => {
    const pdfTool = getTool("pdf_text_to_pdf")!;
    const pdf = await run("pdf_text_to_pdf", pdfTool.example);
    expect(pdf.state).toBe("completed");
    const pdfBytes = bytesOf(pdf.output);
    expect(new TextDecoder().decode(pdfBytes.slice(0, 5))).toBe("%PDF-");
    const inspected = await run("pdf_inspector", {
      bytes: Array.from(pdfBytes),
    });
    expect(inspected.state).toBe("completed");
    expect(
      (inspected.output as { pageCount?: number }).pageCount,
    ).toBeGreaterThanOrEqual(1);

    const imageTool = getTool("image_compressor")!;
    const image = await run("image_compressor", imageTool.example);
    expect(image.state).toBe("completed");
    const imageBytes = bytesOf(image.output);
    expect(Array.from(imageBytes.slice(0, 3))).toEqual([0xff, 0xd8, 0xff]);

    const audioTool = getTool("audio_tone_generator")!;
    const audio = await run("audio_tone_generator", audioTool.example);
    expect(audio.state).toBe("completed");
    const audioBytes = bytesOf(audio.output);
    expect(new TextDecoder().decode(audioBytes.slice(0, 4))).toBe("RIFF");
    expect(new TextDecoder().decode(audioBytes.slice(8, 12))).toBe("WAVE");
  });

  it("rejects malformed files and invalid JSON/Base64 cleanly", async () => {
    const badPdf = await run("pdf_inspector", {
      bytes: [1, 2, 3, 4, 5, 6, 7, 8],
    });
    expect(badPdf.state).toBe("failed");
    expect(badPdf.error?.code).toBeTruthy();

    const badJson = await run("json_formatter", { text: "{", mode: "format" });
    expect(badJson.state).toBe("failed");
    const badBase64 = await run("base64_converter", {
      text: "%%%",
      mode: "decode",
    });
    expect(badBase64.state).toBe("failed");
  });

  it("handles large text within cap and rejects input beyond the byte cap", async () => {
    const words = Array.from({ length: 50_000 }, (_, i) => `w${i % 97}`);
    const text = words.join(" ");
    expect(text.length).toBeLessThan(250_000);
    const ok = await run("word_counter", { text });
    expect(ok.state).toBe("completed");
    expect(ok.output).toMatchObject({ words: 50_000 });

    // 250,001 chars exceeds the text schema cap; 4.2 MB exceeds runtime cap.
    for (const tooLargeText of ["a".repeat(250_001), "a ".repeat(2_100_000)]) {
      const tooLarge = await run("word_counter", { text: tooLargeText });
      expect(tooLarge.state).toBe("failed");
      expect(["INPUT_LIMIT", "INVALID_INPUT"]).toContain(tooLarge.error?.code);
    }
  });

  it("keeps unsafe regex patterns bounded/failed instead of hanging", async () => {
    const tool = getTool("regex_replace")!;
    const start = performance.now();
    const result = await run("regex_replace", {
      ...(tool.example as Record<string, unknown>),
      text: "a".repeat(26) + "b",
      pattern: "(a+)+$",
      replacement: "x",
      flags: "g",
    });
    expect(performance.now() - start).toBeLessThan(5000);
    // Either the bounded runner rejects the unsafe pattern or completes safely.
    expect(["completed", "failed"]).toContain(result.state);
  });
});
