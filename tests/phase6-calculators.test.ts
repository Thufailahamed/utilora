import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import {
  CALCULATOR_BY_ID,
  CALCULATORS,
  FORMULA_REGISTRY,
  getCalculator,
  validateCalculatorCatalog,
} from "../packages/calculator-engine/catalog.ts";
import {
  assertCalculatorSpecs,
  type CalculatorSpec,
} from "../packages/calculator-engine/core/spec.ts";
import { execute } from "../packages/tool-runtime/index.ts";
import {
  getTool,
  getToolByRoute,
  registry,
} from "../packages/tool-registry/index.ts";
import { calculatorToolUi } from "../apps/web/lib/calculator-tool-ui.ts";

const options = { environment: "node" as const, randomUUID };

function run(id: string, input: Record<string, unknown>) {
  const spec = getCalculator(id);
  if (!spec) throw new Error(`Unknown calculator ${id}`);
  return spec.compute(input);
}

describe("calculator catalog", () => {
  it("validates every spec, example and declared output", () => {
    expect(validateCalculatorCatalog()).toBe(CALCULATORS.length);
    expect(() => assertCalculatorSpecs(CALCULATORS)).not.toThrow();
  });

  it("has unique ids, slugs and formula ids", () => {
    expect(new Set(CALCULATORS.map((spec) => spec.id)).size).toBe(
      CALCULATORS.length,
    );
    expect(new Set(CALCULATORS.map((spec) => spec.slug)).size).toBe(
      CALCULATORS.length,
    );
    expect(FORMULA_REGISTRY.size).toBe(CALCULATORS.length);
  });

  it("publishes every calculator through the canonical registry", () => {
    for (const spec of CALCULATORS) {
      const category =
        spec.division === "finance"
          ? "finance"
          : spec.division === "daily"
            ? "daily"
            : "calculators";
      const tool = getTool(spec.id);
      expect(tool, spec.id).toBeDefined();
      expect(tool?.category).toBe(category);
      expect(tool?.slug).toBe(spec.slug);
      expect(getToolByRoute(category, spec.slug)?.id).toBe(spec.id);
    }
  });

  it("keeps every published calculator resolvable by id and slug", () => {
    for (const spec of CALCULATORS) {
      expect(CALCULATOR_BY_ID.get(spec.id)).toBe(spec);
      expect(getCalculator(spec.id)).toBe(spec);
    }
    expect(getCalculator("does_not_exist")).toBeUndefined();
  });

  it("executes every calculator example through the runtime", async () => {
    for (const spec of CALCULATORS) {
      const result = await execute(spec.id, spec.example, options);
      expect(result.state, spec.id).toBe("completed");
    }
  });

  it("has calculator tools only from the catalog (plus the legacy percentage tool)", () => {
    const calculatorTools = registry.filter(
      (tool) => tool.category === "calculators",
    );
    const directorySpecs = CALCULATORS.filter(
      (spec) => spec.division === "calculators",
    );
    const financeSpecs = CALCULATORS.filter(
      (spec) => spec.division === "finance",
    );
    const dailySpecs = CALCULATORS.filter((spec) => spec.division === "daily");
    expect(calculatorTools).toHaveLength(directorySpecs.length + 1);
    expect(
      calculatorTools.some((tool) => tool.id === "percentage_calculator"),
    ).toBe(true);
    expect(registry.filter((tool) => tool.category === "finance")).toHaveLength(
      financeSpecs.length,
    );
    expect(registry.filter((tool) => tool.category === "daily")).toHaveLength(
      dailySpecs.length,
    );
  });
});

describe("arithmetic group", () => {
  it("evaluates basic and scientific expressions safely", () => {
    expect(run("basic_calculator", { expression: "12 + 8 * 3" })).toMatchObject(
      {
        result: 36,
      },
    );
    expect(
      run("scientific_calculator", {
        expression: "sin(30) + sqrt(16)",
        angleMode: "degrees",
      }),
    ).toMatchObject({ result: 4.5 });
    expect(() => run("basic_calculator", { expression: "1 / 0" })).toThrow(
      /zero/i,
    );
    expect(() =>
      run("basic_calculator", { expression: "eval('1')" }),
    ).toThrow();
  });

  it("computes percentages and their inverses", () => {
    expect(
      run("percentage_increase_calculator", { value: 200, percent: 10 }),
    ).toMatchObject({ result: 220, increase: 20 });
    expect(
      run("percentage_decrease_calculator", { value: 200, percent: 15 }),
    ).toMatchObject({ result: 170, decrease: 30 });
    expect(
      run("reverse_percentage_calculator", { value: 80, percent: 20 }),
    ).toMatchObject({ result: 400 });
    expect(() =>
      run("reverse_percentage_calculator", { value: 80, percent: 0 }),
    ).toThrow();
  });

  it("does exact fraction and decimal arithmetic", () => {
    expect(
      run("fraction_calculator", {
        numerator1: 1,
        denominator1: 2,
        operation: "add",
        numerator2: 3,
        denominator2: 4,
      }),
    ).toMatchObject({ numerator: 5, denominator: 4, mixed: "1 1/4" });
    expect(
      run("mixed_number_calculator", {
        whole1: 1,
        numerator1: 1,
        denominator1: 2,
        operation: "add",
        whole2: 2,
        numerator2: 3,
        denominator2: 4,
      }),
    ).toMatchObject({ numerator: 17, denominator: 4, mixed: "4 1/4" });
    expect(
      run("decimal_calculator", { a: 0.1, operation: "add", b: 0.2 }),
    ).toMatchObject({ result: 0.3, exact: "0.3" });
    expect(() =>
      run("fraction_calculator", {
        numerator1: 1,
        denominator1: 0,
        operation: "add",
        numerator2: 1,
        denominator2: 2,
      }),
    ).toThrow(/denominator/i);
  });

  it("computes number-theory results", () => {
    expect(run("gcd_calculator", { values: "24, 36, 60" })).toMatchObject({
      result: 12,
    });
    expect(run("lcm_calculator", { values: "4, 6, 10" })).toMatchObject({
      result: 60,
    });
    expect(run("prime_number_checker", { n: 97 })).toMatchObject({
      isPrime: true,
    });
    expect(run("prime_number_checker", { n: 91 })).toMatchObject({
      isPrime: false,
    });
    expect(run("prime_factorization_calculator", { n: 360 })).toMatchObject({
      factorization: "2^3 × 3^2 × 5",
      distinctCount: 3,
    });
    expect(run("factor_calculator", { n: 36 })).toMatchObject({
      count: 9,
      sum: 91,
      properSum: 55,
      classification: "Abundant number",
    });
  });

  it("handles roots, powers and logarithms with domain checks", () => {
    expect(run("square_root_calculator", { n: 72 })).toMatchObject({
      isPerfect: false,
      simplified: "6√2",
    });
    expect(run("square_root_calculator", { n: 144 })).toMatchObject({
      squareRoot: 12,
      isPerfect: true,
    });
    expect(run("cube_root_calculator", { n: -27 })).toMatchObject({
      cubeRoot: -3,
      isPerfect: true,
    });
    expect(run("nth_root_calculator", { n: 32, index: 5 })).toMatchObject({
      root: 2,
      isPerfect: true,
    });
    expect(() => run("nth_root_calculator", { n: -16, index: 4 })).toThrow();
    expect(run("exponent_calculator", { base: 2, exponent: 10 })).toMatchObject(
      {
        result: 1024,
      },
    );
    expect(
      run("logarithm_calculator", { value: 1000, base: 10 }),
    ).toMatchObject({
      result: 3,
    });
    expect(() => run("logarithm_calculator", { value: 0, base: 10 })).toThrow();
  });

  it("rounds and counts significant figures honestly", () => {
    expect(
      run("rounding_calculator", {
        value: 3.14159,
        places: 2,
        mode: "half-up",
      }),
    ).toMatchObject({ rounded: 3.14, integer: 3 });
    expect(
      run("rounding_calculator", { value: 2.5, places: 0, mode: "half-even" }),
    ).toMatchObject({ rounded: 2 });
    expect(
      run("significant_figures_calculator", { value: "0.004560", digits: 3 }),
    ).toMatchObject({ significantFigures: 4, rounded: 0.00456 });
    expect(run("modulo_calculator", { a: -17, b: 5 })).toMatchObject({
      remainder: -2,
      quotient: -3,
      positiveModulo: 3,
    });
  });
});

describe("cross-group known values", () => {
  const output = (id: string) => {
    const spec = getCalculator(id);
    expect(spec, id).toBeDefined();
    return spec!.compute(spec!.example);
  };
  const check = (id: string, expected: Record<string, unknown>) => {
    expect(output(id), id).toMatchObject(expected);
  };
  const close = (id: string, key: string, expected: number, digits = 9) => {
    expect(Number(output(id)[key]), `${id}.${key}`).toBeCloseTo(
      expected,
      digits,
    );
  };

  it("matches independently checked results across every group", () => {
    check("quadratic_equation_solver", { roots: [2, 3], discriminant: 1 });
    check("matrix_determinant_calculator", {
      determinant: -2,
      singular: false,
    });
    check("mean_calculator", { mean: 18, median: 15.5, count: 6 });
    check("combination_calculator", { result: 10 });
    check("kinetic_energy_calculator", { kineticEnergy: 9, momentum: 6 });
    check("ohms_law_calculator", { current: 3, power: 36 });
    check("concrete_volume_calculator", {
      volumeM3: 4,
      volumeWithWasteM3: 4.2,
      concreteMassKg: 9600,
    });
    check("gear_ratio_calculator", { gearRatio: 2, ratioText: "2 : 1" });
    check("gpa_calculator", { gpa: 3.58, totalCredits: 10 });
    check("derivative_calculator", {
      derivative: "6 * x + 2",
      valueAtPoint: 14,
    });
    check("newton_raphson_calculator", { converged: true });
    close("circle_area_calculator", "area", Math.PI * 25, 10);
    close("sine_calculator", "sine", 0.5, 10);
    close("molar_mass_calculator", "molarMass", 249.677, 6);
    close("fuel_consumption_calculator", "lPer100Km", 7, 9);
    close("numerical_integration_calculator", "result", 1 / 3, 10);
    close("simpson_rule_calculator", "result", 1 / 3, 10);
    close("trapezoidal_rule_calculator", "result", 0.33335, 10);
    close("newton_raphson_calculator", "root", Math.SQRT2, 9);
  });
});

describe("calculator website presentation", () => {
  it("has a unique UI config with matching outputs and examples", () => {
    expect(Object.keys(calculatorToolUi)).toHaveLength(CALCULATORS.length);
    for (const spec of CALCULATORS) {
      const config = calculatorToolUi[spec.id];
      expect(config, spec.id).toBeDefined();
      expect(
        config?.calculator?.outputs.map((output) => output.key),
        spec.id,
      ).toEqual(spec.outputs.map((output) => output.key));
      expect(config?.examples[0]?.inputs, spec.id).toEqual(spec.example);
      expect(config?.faqs.length, spec.id).toBeGreaterThanOrEqual(3);
      expect(config?.howTo.length, spec.id).toBeGreaterThanOrEqual(3);
    }
    const titles = Object.values(calculatorToolUi).map(
      (config) => config.inputTitle,
    );
    expect(new Set(titles).size).toBe(titles.length);
  });
});

describe("calculator robustness", () => {
  it(
    "never returns a non-finite or undeclared output for mutated inputs",
    { timeout: 180_000 },
    () => {
      for (const spec of CALCULATORS) {
        const mutations: Record<string, unknown>[] = [];
        for (const field of spec.fields) {
          if (field.kind === "number") {
            for (const value of [field.min ?? -1, field.max ?? 10_000, 0])
              mutations.push({ ...spec.example, [field.key]: value });
          } else if (field.kind === "select") {
            for (const option of field.options ?? [])
              mutations.push({ ...spec.example, [field.key]: option });
          } else if (field.kind === "boolean") {
            mutations.push({
              ...spec.example,
              [field.key]: !spec.example[field.key],
            });
          } else {
            for (const value of ["", "abc", "1 2; 3"])
              mutations.push({ ...spec.example, [field.key]: value });
          }
        }
        for (const input of mutations) {
          let output;
          try {
            output = spec.compute(input);
          } catch (error) {
            expect(error, `${spec.id} threw a non-Error`).toBeInstanceOf(Error);
            continue;
          }
          for (const [key, value] of Object.entries(output)) {
            expect(
              spec.outputs.some((declared) => declared.key === key),
              `${spec.id}.${key} is undeclared`,
            ).toBe(true);
            if (typeof value === "number")
              expect(Number.isFinite(value), `${spec.id}.${key}`).toBe(true);
            if (Array.isArray(value)) {
              expect(value.length, `${spec.id}.${key}`).toBeLessThanOrEqual(
                10_000,
              );
              for (const item of value)
                if (typeof item === "number")
                  expect(Number.isFinite(item), `${spec.id}.${key}`).toBe(true);
            }
          }
        }
      }
    },
  );
});

describe("calculator spec invariants", () => {
  it("every spec has at least one field, output and source formula", () => {
    for (const spec of CALCULATORS as readonly CalculatorSpec[]) {
      expect(spec.fields.length, spec.id).toBeGreaterThan(0);
      expect(spec.outputs.length, spec.id).toBeGreaterThan(0);
      expect(spec.formula.expression.trim(), spec.id).not.toBe("");
      expect(spec.formula.id, spec.id).toMatch(/^[a-z][a-z0-9_.]+$/);
      expect(spec.example, spec.id).toMatchObject(
        Object.fromEntries(
          spec.fields.map((field) => [field.key, expect.anything()]),
        ),
      );
    }
  });
});
