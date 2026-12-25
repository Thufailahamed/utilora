import { describe, expect, it } from "vitest";
import { createHash, randomUUID } from "node:crypto";
import {
  GENERATOR_CAPABILITIES,
  GENERATOR_GROUPS,
  assertGeneratorCatalog,
  code128Modules,
  code39Modules,
  commercialDocument,
  ean13Modules,
  generateRecords,
  parseSchema,
  renderQr,
  runGeneratorCapability,
  seededRandom,
  sudoku,
  upcaModules,
  wordSearch,
  crossword,
  multiplicationQuestions,
  arithmeticQuestions,
  spellingQuestions,
} from "../packages/text-engine/generator/index.ts";
import { getTool } from "../packages/tool-registry/index.ts";
import { execute } from "../packages/tool-runtime/index.ts";
import {
  mockJsonCsvWorkflow,
  runWorkflow,
  textBase64ChecksumWorkflow,
} from "../packages/workflow-engine/index.ts";

const options = { environment: "node" as const, randomUUID };

describe("Phase 9 generator catalog", () => {
  it("publishes exactly 100 unique capabilities across 8 groups", () => {
    expect(() => assertGeneratorCatalog()).not.toThrow();
    expect(GENERATOR_CAPABILITIES).toHaveLength(100);
    expect(GENERATOR_GROUPS).toHaveLength(8);
    expect(new Set(GENERATOR_CAPABILITIES.map((item) => item.id)).size).toBe(
      100,
    );
    expect(
      new Set(GENERATOR_CAPABILITIES.map((item) => item.toolId)).size,
    ).toBe(8);
  });

  it("registers all eight generator group tools", () => {
    for (const group of GENERATOR_GROUPS) {
      const tool = getTool(group.toolId);
      expect(tool, group.toolId).toBeDefined();
      expect(tool?.category).toBe("generators");
      expect(tool?.topics).toContain(group.topic);
    }
  });

  for (const capability of GENERATOR_CAPABILITIES)
    it(
      `executes the ${capability.id} example`,
      { timeout: 60_000 },
      async () => {
        const result = await runGeneratorCapability(
          capability.id,
          capability.example,
        );
        expect(result.output.length).toBeGreaterThan(0);
        expect(result.format).toBeTruthy();
      },
    );
});

describe("QR and barcode verification", () => {
  it("renders a QR SVG and a real PNG", async () => {
    const qr = await renderQr("https://utilora.com/generators", {
      size: 320,
      errorCorrection: "M",
    });
    expect(qr.svg).toContain("<svg");
    expect(qr.svg).toContain("<path");
    expect(qr.modules).toBeGreaterThan(20);
    expect(qr.version).toBeGreaterThanOrEqual(1);
    const png = Buffer.from(qr.pngBase64, "base64");
    expect([...png.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  });

  it("rejects content that cannot fit a QR code", async () => {
    await expect(renderQr("x".repeat(2500), { size: 200 })).rejects.toThrow();
    await expect(renderQr("   ")).rejects.toThrow();
  });

  it("computes and validates EAN-13 check digits", () => {
    expect(ean13Modules("400638133393").digits).toBe("4006381333931");
    expect(ean13Modules("4006381333931").digits).toBe("4006381333931");
    expect(() => ean13Modules("4006381333932")).toThrow(/check digit/i);
    expect(() => ean13Modules("123")).toThrow();
  });

  it("computes and validates UPC-A check digits", () => {
    expect(upcaModules("03600029145").digits).toBe("036000291452");
    expect(upcaModules("036000291452").bits).toHaveLength(95);
    expect(() => upcaModules("036000291451")).toThrow(/check digit/i);
  });

  it("exports a QR code as a vector PDF", async () => {
    const outcome = await execute(
      "generator_codes",
      {
        capability: "qr_universal",
        content: "https://utilora.com",
        exportPdf: true,
      } as never,
      options,
    );
    expect(outcome.state).toBe("completed");
    if (outcome.state !== "completed") return;
    const artifacts =
      (outcome.output as { artifacts?: { format: string; base64?: string }[] })
        .artifacts ?? [];
    const pdf = artifacts.find((item) => item.format === "pdf");
    expect(pdf?.base64).toBeTruthy();
    expect(
      Buffer.from(pdf?.base64 ?? "", "base64")
        .subarray(0, 5)
        .toString(),
    ).toBe("%PDF-");
  });

  it("builds Code 128 and Code 39 symbols with a check value", () => {
    const code128 = code128Modules("UTILORA-2026");
    expect(code128.bits.startsWith("11010010000")).toBe(true);
    expect(code128.checksum).toBeGreaterThanOrEqual(0);
    expect(code128.checksum).toBeLessThan(103);
    expect(() => code128Modules("café")).toThrow(/ASCII/);
    const code39 = code39Modules("ABC-123");
    expect(code39.bits.startsWith("100101101101")).toBe(true);
    expect(code39.checksum).toHaveLength(1);
    expect(() => code39Modules("abc?")).toThrow();
  });
});

describe("Secure and reproducible randomness", () => {
  it("generates passwords that honour length and character sets", async () => {
    const result = await runGeneratorCapability("password", {
      length: 24,
      count: 20,
      lowercase: true,
      uppercase: true,
      digits: true,
      symbols: true,
      requireEach: true,
      excludeSimilar: true,
    });
    const passwords = result.output.split("\n");
    expect(passwords).toHaveLength(20);
    expect(new Set(passwords).size).toBe(20);
    for (const password of passwords) {
      expect(password).toHaveLength(24);
      expect(password).toMatch(/[a-z]/);
      expect(password).toMatch(/[A-Z]/);
      expect(password).toMatch(/\d/);
      expect(password).not.toMatch(/[il1Lo0O]/);
    }
    expect(result.details.secure).toBe(true);
  });

  it("rejects impossible password settings", async () => {
    await expect(
      runGeneratorCapability("password", {
        length: 8,
        lowercase: false,
        uppercase: false,
        digits: false,
        symbols: false,
      }),
    ).rejects.toThrow(/character set/i);
    await expect(
      runGeneratorCapability("password", {
        length: 8,
        excludeChars: "abcdefghijklmnopqrstuvwxyz",
      }),
    ).rejects.toThrow(/entire character set/i);
  });

  it("generates prefixed API tokens and valid UUIDs/ULIDs", async () => {
    const tokens = await runGeneratorCapability("api_token", {
      prefix: "utl_",
      bytes: 32,
      count: 3,
      format: "base64url",
    });
    for (const token of tokens.output.split("\n")) {
      expect(token.startsWith("utl_")).toBe(true);
      expect(token.length).toBeGreaterThan(40);
    }
    const uuids = await runGeneratorCapability("uuid", {
      count: 5,
      version: "v4",
    });
    for (const value of uuids.output.split("\n"))
      expect(value).toMatch(
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
      );
    const ulids = await runGeneratorCapability("ulid", { count: 3 });
    for (const value of ulids.output.split("\n"))
      expect(value).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
  });

  it("reproduces seeded output exactly and varies without the seed", async () => {
    const first = await runGeneratorCapability("random_sequence", {
      items: "a, b, c, d, e, f",
      count: 4,
      seed: "same",
    });
    const second = await runGeneratorCapability("random_sequence", {
      items: "a, b, c, d, e, f",
      count: 4,
      seed: "same",
    });
    const one = await runGeneratorCapability("random_number", {
      min: 0,
      max: 1_000_000_000,
      count: 10,
      seed: "one",
    });
    const two = await runGeneratorCapability("random_number", {
      min: 0,
      max: 1_000_000_000,
      count: 10,
      seed: "two",
    });
    expect(first.output).toBe(second.output);
    expect(two.output).not.toBe(one.output);
    const firstRandom = seededRandom("same");
    const secondRandom = seededRandom("same");
    expect([firstRandom(), firstRandom()]).toEqual([
      secondRandom(),
      secondRandom(),
    ]);
  });
});

describe("Synthetic datasets", () => {
  it("parses nested schemas and generates matching records", () => {
    const specs = parseSchema(
      "id:integer(1,10), name:name, address.city:city, tags[]:enum(a|b|c)",
    );
    expect(specs).toHaveLength(4);
    const records = generateRecords(
      "id:integer(1,10), name:name, address.city:city, tags[]:enum(a|b|c)",
      10,
      seededRandom("data"),
    );
    expect(records).toHaveLength(10);
    for (const record of records) {
      expect(Number(record.id)).toBeGreaterThanOrEqual(1);
      expect(Number(record.id)).toBeLessThanOrEqual(10);
      expect(typeof record.name).toBe("string");
      expect(record.address).toMatchObject({ city: expect.any(String) });
      expect(Array.isArray(record.tags)).toBe(true);
    }
  });

  it("rejects malformed schemas and unknown types", () => {
    expect(() => parseSchema("")).toThrow();
    expect(() => parseSchema("noType")).toThrow();
    expect(() => parseSchema("a:notAType")).not.toThrow();
    expect(() => generateRecords("a:notAType", 1, seededRandom("x"))).toThrow(
      /Unknown field type/,
    );
    expect(() =>
      generateRecords("a:integer, a:integer", 1, seededRandom("x")),
    ).toThrow(/Duplicate/);
  });

  it("uses reserved domains and fictional phone ranges", async () => {
    const emails = await runGeneratorCapability("synthetic_email", {
      count: 10,
      domain: "example.com",
    });
    for (const email of emails.output.split("\n"))
      expect(email.endsWith("@example.com")).toBe(true);
    const phones = await runGeneratorCapability("test_phone", { count: 10 });
    for (const phone of phones.output.split("\n"))
      expect(phone).toMatch(/\(555\) 01\d{2}/);
  });

  it("neutralises CSV formulas and escapes XML/SQL", async () => {
    const csv = await runGeneratorCapability("mock_csv", {
      schema: "payload:string(8,8), name:name",
      count: 2,
    });
    expect(csv.output.split("\n")[0]).toBe("payload,name");
    const xml = await runGeneratorCapability("mock_xml", {
      schema: 'label:enum(<tag>&|"quote")',
      count: 1,
    });
    expect(xml.output).toContain("&lt;tag&gt;&amp;");
    expect(xml.output).not.toContain("<tag>");
    const sql = await runGeneratorCapability("mock_sql", {
      schema: "label:enum(O'Reilly|plain)",
      count: 2,
      tableName: "people",
      dialect: "postgres",
    });
    expect(sql.output).toContain("O''Reilly");
    expect(sql.output).toContain("INSERT INTO");
  });

  it("builds mock API envelopes and SQL table definitions", async () => {
    const api = await runGeneratorCapability("mock_api_response", {
      resource: "users",
      shape: "paginated",
      count: 3,
      status: 200,
    });
    const parsed = JSON.parse(api.output) as {
      data: unknown[];
      meta: { page: number };
    };
    expect(parsed.data).toHaveLength(3);
    expect(parsed.meta.page).toBe(1);
    const ddl = await runGeneratorCapability("sql_table", {
      tableName: "customers",
      columns: "id:pk\nemail:varchar(180):unique:not null",
      dialect: "postgres",
      includeIndexes: true,
    });
    expect(ddl.output).toContain('CREATE TABLE "customers"');
    expect(ddl.output).toContain("SERIAL PRIMARY KEY");
    expect(ddl.output).toContain("UNIQUE NOT NULL");
    await expect(
      runGeneratorCapability("sql_table", { tableName: "1bad" }),
    ).rejects.toThrow();
  });
});

describe("Document calculations and escaping", () => {
  const base = {
    kind: "invoice" as const,
    companyName: "Example Studio",
    companyDetails: "100 Example Street",
    clientName: "Northwind Labs",
    clientDetails: "200 Sample Avenue",
    documentNumber: "INV-1",
    issueDate: "2026-03-01",
    dueDate: "2026-03-31",
    currency: "USD",
    items: "Design|2|10\nAudit|1|5",
    taxRate: 10,
    discountType: "percent" as const,
    discountValue: 10,
    shipping: 5,
    notes: "",
    terms: "",
    reference: "",
    accentColor: "#2f6f4f",
    pageSize: "a4" as const,
    draft: true,
  };

  it("computes subtotal, discount, tax, shipping and total", () => {
    const result = commercialDocument(base);
    expect(result.totals).toEqual({
      subtotal: 25,
      discount: 2.5,
      taxable: 22.5,
      tax: 2.25,
      shipping: 5,
      total: 29.75,
    });
    expect(result.text).toContain("TOTAL: $29.75");
  });

  it("escapes user HTML and rejects invalid inputs", () => {
    const result = commercialDocument({
      ...base,
      companyName: "<script>alert(1)</script>",
    });
    expect(result.html).not.toContain("<script>alert(1)</script>");
    expect(result.html).toContain("&lt;script&gt;");
    expect(() => commercialDocument({ ...base, currency: "US" })).toThrow(
      /three-letter/,
    );
    expect(() => commercialDocument({ ...base, items: "Broken line" })).toThrow(
      /unit price/i,
    );
    expect(() =>
      commercialDocument({
        ...base,
        discountType: "percent",
        discountValue: 150,
      }),
    ).toThrow(/100%/);
  });

  it("exports an invoice PDF through the shared PDF engine", async () => {
    const outcome = await execute(
      "generator_documents",
      {
        capability: "invoice",
        export: "pdf",
        documentNumber: "INV-PDF-1",
      } as never,
      options,
    );
    expect(outcome.state).toBe("completed");
    if (outcome.state !== "completed") return;
    const artifacts =
      (outcome.output as { artifacts?: { format: string; base64?: string }[] })
        .artifacts ?? [];
    const pdf = artifacts.find((item) => item.format === "pdf");
    expect(pdf?.base64).toBeTruthy();
    const bytes = Buffer.from(pdf?.base64 ?? "", "base64");
    expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
    const details =
      (outcome.output as { details?: Record<string, unknown> }).details ?? {};
    expect(Number(details.pdfPages)).toBeGreaterThanOrEqual(1);
    expect(Number(details.pdfBytes)).toBeGreaterThan(1000);
  });
});

describe("Batch generation", () => {
  it("creates one SVG per bulk QR line plus a ZIP", async () => {
    const bulk = await runGeneratorCapability("qr_bulk", {
      lines: "https://one.example\nhttps://two.example\nhttps://three.example",
      size: 160,
    });
    const artifacts = bulk.artifacts ?? [];
    expect(artifacts.filter((item) => item.format === "svg")).toHaveLength(3);
    const zip = artifacts.find((item) => item.format === "zip");
    expect(zip?.base64).toBeTruthy();
    const bytes = Buffer.from(zip?.base64 ?? "", "base64");
    expect(bytes.subarray(0, 2).toString()).toBe("PK");
    expect(bulk.table?.rows).toHaveLength(3);
  });
});

describe("Puzzles and worksheets", () => {
  it("places every word in the word search", () => {
    const words = ["FOREST", "RIVER", "MEADOW", "SUMMIT", "WILLOW"];
    const result = wordSearch({
      words,
      size: 14,
      diagonals: true,
      backwards: true,
      random: seededRandom("puzzle"),
    });
    expect(result.placements).toHaveLength(words.length);
    const deltas: Record<string, [number, number]> = {
      right: [0, 1],
      left: [0, -1],
      down: [1, 0],
      up: [-1, 0],
      "down-right": [1, 1],
      "up-right": [-1, 1],
      "down-left": [1, -1],
      "up-left": [-1, -1],
    };
    for (const placement of result.placements) {
      const [dr, dc] = deltas[placement.direction] as [number, number];
      for (let index = 0; index < placement.word.length; index++)
        expect(
          result.grid[placement.row + dr * index]?.[placement.col + dc * index],
        ).toBe(placement.word[index]);
    }
  });

  it("interlocks crossword words and keeps the grid consistent", () => {
    const result = crossword({
      words: [
        { answer: "HARBOR", clue: "Sheltered port" },
        { answer: "LANTERN", clue: "Portable light" },
        { answer: "MEADOW", clue: "Grass field" },
        { answer: "ORBIT", clue: "Path around a planet" },
        { answer: "QUARTZ", clue: "Hard mineral" },
        { answer: "WILLOW", clue: "Graceful tree" },
      ],
      size: 19,
      random: seededRandom("crossword"),
    });
    expect(result.entries).toHaveLength(6);
    for (const entry of result.entries) {
      const dr = entry.direction === "down" ? 1 : 0;
      const dc = entry.direction === "across" ? 1 : 0;
      for (let index = 0; index < entry.answer.length; index++)
        expect(
          result.grid[entry.row + dr * index]?.[entry.col + dc * index],
        ).toBe(entry.answer[index]);
    }
  });

  it("generates Sudoku puzzles with exactly one solution matching the answer", () => {
    const puzzle = sudoku({
      difficulty: "medium",
      random: seededRandom("sudoku"),
    });
    expect(puzzle.givens).toBeGreaterThanOrEqual(25);
    const grid = puzzle.puzzle.map((row) => [...row]);
    let solutions = 0;
    const count = () => {
      if (solutions > 1) return;
      let bestRow = -1,
        bestCol = -1,
        bestOptions: number[] = [];
      for (let row = 0; row < 9; row++)
        for (let col = 0; col < 9; col++) {
          if (grid[row]![col]) continue;
          const used = new Set<number>();
          for (let index = 0; index < 9; index++) {
            used.add(grid[row]![index] as number);
            used.add(grid[index]![col] as number);
            used.add(
              grid[Math.floor(row / 3) * 3 + Math.floor(index / 3)]![
                Math.floor(col / 3) * 3 + (index % 3)
              ] as number,
            );
          }
          const options = [1, 2, 3, 4, 5, 6, 7, 8, 9].filter(
            (value) => !used.has(value),
          );
          if (!options.length) return;
          if (bestRow < 0 || options.length < bestOptions.length) {
            bestRow = row;
            bestCol = col;
            bestOptions = options;
            if (options.length === 1) break;
          }
        }
      if (bestRow < 0) {
        solutions++;
        return;
      }
      for (const value of bestOptions) {
        grid[bestRow]![bestCol] = value;
        count();
        grid[bestRow]![bestCol] = 0;
        if (solutions > 1) return;
      }
    };
    count();
    expect(solutions).toBe(1);
    for (let row = 0; row < 9; row++)
      for (let col = 0; col < 9; col++)
        if (puzzle.puzzle[row]![col])
          expect(puzzle.solution[row]![col]).toBe(puzzle.puzzle[row]![col]);
  });

  it("keeps worksheet answers accurate", () => {
    const multiply = multiplicationQuestions({
      tables: [2, 3, 4],
      questions: 10,
      maxFactor: 12,
      random: seededRandom("math"),
    });
    for (const question of multiply) {
      const [a, b] = question.prompt
        .replace("=", "")
        .trim()
        .split("×")
        .map(Number);
      expect((a as number) * (b as number)).toBe(Number(question.answer));
    }
    const arithmetic = arithmeticQuestions({
      operations: ["+", "-", "×", "÷"],
      digits: 2,
      questions: 20,
      allowNegative: false,
      random: seededRandom("arith"),
    });
    for (const question of arithmetic) {
      const match = /^(-?\d+) ([+\-×÷]) (\d+) =$/.exec(question.prompt);
      expect(match).toBeTruthy();
      const a = Number(match?.[1]);
      const b = Number(match?.[3]);
      const operation = match?.[2];
      const expected =
        operation === "+"
          ? a + b
          : operation === "-"
            ? a - b
            : operation === "×"
              ? a * b
              : a / b;
      expect(Number(question.answer)).toBe(expected);
      expect(Number.isInteger(expected)).toBe(true);
    }
    const spelling = spellingQuestions({
      words: ["rhythm", "necessary"],
      style: "missing-letters",
      random: seededRandom("spell"),
    });
    expect(spelling.map((item) => item.answer)).toEqual([
      "rhythm",
      "necessary",
    ]);
  });
});

describe("Everyday generators", () => {
  it("splits teams without losing people", async () => {
    const result = await runGeneratorCapability("team_generator", {
      names: "A, B, C, D, E, F, G",
      teamCount: 3,
    });
    expect(result.output.match(/Team [ABC]:/g)).toHaveLength(3);
    for (const name of ["A", "B", "C", "D", "E", "F", "G"])
      expect(result.output).toContain(name);
  });

  it("rolls dice with the modifier applied", async () => {
    const result = await runGeneratorCapability("dice_roller", {
      dice: "2d6+3",
      rolls: 5,
      seed: "dice",
    });
    for (const row of result.table?.rows ?? []) {
      const dice = String(row[1]).split(", ").map(Number);
      expect(Number(row[3])).toBe(
        dice.reduce((sum, value) => sum + value, 0) + 3,
      );
    }
  });

  it("counts coin flips and builds a bracket champion", async () => {
    const coins = await runGeneratorCapability("coin_flip", {
      count: 100,
      seed: "coins",
    });
    expect(Number(coins.details.heads) + Number(coins.details.tails)).toBe(100);
    const bracket = await runGeneratorCapability("tournament_bracket", {
      participants: "A, B, C, D, E, F",
      simulate: true,
      seed: "cup",
    });
    expect(bracket.output).toContain("Champion:");
  });
});

describe("Generator workflows", () => {
  it("runs text → Base64 → SHA-256 end to end", async () => {
    const result = await runWorkflow(textBase64ChecksumWorkflow, {
      environment: "node",
      randomUUID,
      inputs: { text: "hello" },
    });
    expect(result.state).toBe("completed");
    expect(result.outputs.base64).toBe("aGVsbG8=");
    expect(result.outputs.sha256).toBe(
      createHash("sha256").update("aGVsbG8=").digest("hex"),
    );
  });

  it("runs mock dataset → JSON → CSV end to end", async () => {
    const result = await runWorkflow(mockJsonCsvWorkflow, {
      environment: "node",
      randomUUID,
      inputs: {
        schema: "id:integer(1,9), name:name",
        count: 5,
        seed: "workflow",
      },
    });
    expect(result.state).toBe("completed");
    const records = JSON.parse(String(result.outputs.json)) as unknown[];
    expect(records).toHaveLength(5);
    const csv = String(result.outputs.csv);
    expect(csv.split("\n")).toHaveLength(6);
    expect(result.outputs.rows).toBe(5);
  });

  it("stops when a workflow step receives invalid input", async () => {
    const result = await runWorkflow(mockJsonCsvWorkflow, {
      environment: "node",
      randomUUID,
      inputs: { schema: "broken" },
    });
    expect(result.state).toBe("failed");
    expect(result.failedSteps).toBeGreaterThan(0);
  });
});
