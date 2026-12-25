import {
  Decimal,
  evaluateExpression,
  roundNumber,
  type RoundingMode,
} from "../index.ts";
import {
  assertInteger,
  assertRange,
  defineCalculator,
  inputNumber,
  inputNumberList,
  inputString,
  type CalculatorInput,
  type CalculatorSpec,
} from "../core/spec.ts";
import { gcd, gcdMany, lcmMany, mean, median } from "../core/math.ts";
import {
  countSignificantFigures,
  mixedNumber,
  toSignificantFigures,
} from "../core/precision.ts";

/** Trim binary floating-point noise from transcendental results. */
const clean = (value: number) => toSignificantFigures(value, 12);

const n = (input: CalculatorInput, key: string) => inputNumber(input, key);
const s = (input: CalculatorInput, key: string) => inputString(input, key);

function simplifyFraction(numerator: number, denominator: number) {
  if (denominator === 0) throw new Error("The denominator must not be zero.");
  if (!Number.isInteger(numerator) || !Number.isInteger(denominator))
    throw new Error("Fraction parts must be whole numbers.");
  const sign = denominator < 0 ? -1 : 1;
  const divisor = gcd(numerator, denominator) || 1;
  return {
    numerator: (sign * numerator) / divisor,
    denominator: Math.abs(denominator) / divisor,
  };
}

function fractionOperation(
  n1: number,
  d1: number,
  operation: string,
  n2: number,
  d2: number,
): { numerator: number; denominator: number } {
  if (d1 === 0 || d2 === 0) throw new Error("Denominators must not be zero.");
  if (operation === "divide" && n2 === 0)
    throw new Error("Cannot divide by zero.");
  const raw =
    operation === "add"
      ? { numerator: n1 * d2 + n2 * d1, denominator: d1 * d2 }
      : operation === "subtract"
        ? { numerator: n1 * d2 - n2 * d1, denominator: d1 * d2 }
        : operation === "multiply"
          ? { numerator: n1 * n2, denominator: d1 * d2 }
          : { numerator: n1 * d2, denominator: d1 * n2 };
  const simplified = simplifyFraction(raw.numerator, raw.denominator);
  if (
    !Number.isSafeInteger(simplified.numerator) ||
    !Number.isSafeInteger(simplified.denominator)
  )
    throw new Error("The fraction result is too large to represent exactly.");
  return simplified;
}

function fractionOutputs(numerator: number, denominator: number) {
  const mixed = mixedNumber(numerator, denominator);
  return {
    numerator,
    denominator,
    decimal: numerator / denominator,
    simplified: `${numerator}/${denominator}`,
    mixed:
      mixed.numerator === 0
        ? String(mixed.whole)
        : mixed.whole === 0
          ? `${mixed.numerator}/${mixed.denominator}`
          : `${mixed.whole} ${mixed.numerator}/${mixed.denominator}`,
  };
}

function improper(whole: number, numerator: number, denominator: number) {
  if (denominator <= 0) throw new Error("The denominator must be positive.");
  if (numerator < 0) throw new Error("The numerator must not be negative.");
  if (numerator >= denominator)
    throw new Error(
      "For a mixed number the numerator must be smaller than the denominator.",
    );
  const sign = whole < 0 ? -1 : 1;
  return {
    numerator: sign * (Math.abs(whole) * denominator + numerator),
    denominator,
  };
}

function simplifyRadical(value: number): string {
  if (!Number.isInteger(value) || value < 0) return "";
  if (value === 0) return "0";
  let outside = 1;
  let inside = value;
  for (let factor = 2; factor * factor <= inside; factor++) {
    while (inside % (factor * factor) === 0) {
      outside *= factor;
      inside /= factor * factor;
    }
  }
  if (inside === 1) return String(outside);
  return outside === 1 ? `√${inside}` : `${outside}√${inside}`;
}

function primeFactors(value: number): number[] {
  assertInteger(value, "The number");
  if (value < 2) return [];
  const factors: number[] = [];
  let remaining = value;
  for (let divisor = 2; divisor * divisor <= remaining; divisor++) {
    while (remaining % divisor === 0) {
      factors.push(divisor);
      remaining /= divisor;
    }
  }
  if (remaining > 1) factors.push(remaining);
  return factors;
}

function pairList(raw: string) {
  const lines = raw
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length === 0)
    throw new Error("Enter at least one value and weight.");
  return lines.map((line, index) => {
    const parts = line.split(/[\s,;]+/).filter(Boolean);
    if (parts.length !== 2)
      throw new Error(`Line ${index + 1} must contain a value and a weight.`);
    const value = Number(parts[0]);
    const weight = Number(parts[1]);
    if (!Number.isFinite(value) || !Number.isFinite(weight))
      throw new Error(`Line ${index + 1} contains a non-numeric value.`);
    if (weight < 0) throw new Error(`Line ${index + 1} has a negative weight.`);
    return { value, weight };
  });
}

export const arithmeticSpecs: CalculatorSpec[] = [
  defineCalculator({
    id: "basic_calculator",
    name: "Basic calculator",
    slug: "basic",
    topic: "mathematics",
    description:
      "Evaluate an arithmetic expression with parentheses, powers and percentages using a safe parser.",
    keywords: ["arithmetic", "add", "subtract", "multiply", "divide"],
    formula: {
      id: "basic_arithmetic_expression",
      expression: "evaluate(expression) with + − × ÷ % ^ and parentheses",
      assumptions: [
        "Expressions are limited to 256 characters and 256 tokens.",
      ],
      source: "Standard arithmetic precedence rules",
    },
    fields: [
      {
        key: "expression",
        label: "Expression",
        kind: "text",
        default: "12 + 8 * 3",
        rows: 3,
        hint: "Use + - * / % ^ and parentheses. Functions such as sqrt() are also accepted.",
      },
    ],
    outputs: [
      { key: "result", label: "Result", kind: "number" },
      { key: "decimal", label: "Rounded value", kind: "text" },
    ],
    example: { expression: "12 + 8 * 3" },
    compute: (input) => {
      const evaluated = evaluateExpression(s(input, "expression"));
      return { result: evaluated.value, decimal: evaluated.decimal };
    },
  }),

  defineCalculator({
    id: "scientific_calculator",
    name: "Scientific calculator",
    slug: "scientific",
    topic: "mathematics",
    description:
      "Evaluate functions, constants and powers with degree or radian trigonometry.",
    keywords: ["sin", "cos", "tan", "log", "scientific"],
    formula: {
      id: "scientific_expression",
      expression: "evaluate(expression, angleMode)",
      assumptions: [
        "Supported functions: sqrt, abs, round, floor, ceil, ln, log, exp, sin, cos, tan, asin, acos, atan, min, max, pow.",
        "Constants: pi, e, tau.",
      ],
      source: "Standard scientific function definitions",
    },
    fields: [
      {
        key: "expression",
        label: "Expression",
        kind: "text",
        default: "sin(30) + sqrt(16)",
        rows: 3,
      },
      {
        key: "angleMode",
        label: "Angle mode",
        kind: "select",
        default: "degrees",
        options: ["degrees", "radians"],
      },
    ],
    outputs: [
      { key: "result", label: "Result", kind: "number" },
      { key: "decimal", label: "Rounded value", kind: "text" },
      { key: "functions", label: "Functions used", kind: "text" },
    ],
    example: { expression: "sin(30) + sqrt(16)", angleMode: "degrees" },
    compute: (input) => {
      const mode = s(input, "angleMode") === "degrees" ? "degrees" : "radians";
      const evaluated = evaluateExpression(s(input, "expression"), {
        angleMode: mode,
      });
      return {
        result: evaluated.value,
        decimal: evaluated.decimal,
        functions: evaluated.functions.length
          ? evaluated.functions.join(", ")
          : "none",
      };
    },
  }),

  defineCalculator({
    id: "percentage_increase_calculator",
    name: "Percentage increase calculator",
    slug: "percentage-increase",
    topic: "everyday",
    description: "Increase a value by a percentage and see the added amount.",
    keywords: ["percent increase", "raise by percent", "markup"],
    formula: {
      id: "percentage_increase",
      expression: "result = value × (1 + percent / 100)",
      variables: "value = starting amount, percent = increase",
      source: "Percentage definition",
    },
    fields: [
      { key: "value", label: "Starting value", kind: "number", default: 200 },
      { key: "percent", label: "Increase (%)", kind: "number", default: 10 },
    ],
    outputs: [
      { key: "result", label: "Increased value", kind: "number" },
      { key: "increase", label: "Amount added", kind: "number" },
      { key: "formula", label: "Calculation", kind: "text" },
    ],
    example: { value: 200, percent: 10 },
    compute: (input) => {
      const value = n(input, "value");
      const percent = n(input, "percent");
      const increase = (value * percent) / 100;
      return {
        result: value + increase,
        increase,
        formula: `${value} + ${percent}% = ${value + increase}`,
      };
    },
  }),

  defineCalculator({
    id: "percentage_decrease_calculator",
    name: "Percentage decrease calculator",
    slug: "percentage-decrease",
    topic: "everyday",
    description: "Decrease a value by a percentage and see the removed amount.",
    keywords: ["percent decrease", "discount", "reduce by percent"],
    formula: {
      id: "percentage_decrease",
      expression: "result = value × (1 − percent / 100)",
      variables: "value = starting amount, percent = decrease",
      source: "Percentage definition",
    },
    fields: [
      { key: "value", label: "Starting value", kind: "number", default: 200 },
      { key: "percent", label: "Decrease (%)", kind: "number", default: 15 },
    ],
    outputs: [
      { key: "result", label: "Decreased value", kind: "number" },
      { key: "decrease", label: "Amount removed", kind: "number" },
      { key: "formula", label: "Calculation", kind: "text" },
    ],
    example: { value: 200, percent: 15 },
    compute: (input) => {
      const value = n(input, "value");
      const percent = n(input, "percent");
      const decrease = (value * percent) / 100;
      return {
        result: value - decrease,
        decrease,
        formula: `${value} − ${percent}% = ${value - decrease}`,
      };
    },
  }),

  defineCalculator({
    id: "reverse_percentage_calculator",
    name: "Reverse percentage calculator",
    slug: "reverse-percentage",
    topic: "everyday",
    description:
      "Find the original amount when a value is a known percentage of it.",
    keywords: ["reverse percent", "original value", "before discount"],
    formula: {
      id: "reverse_percentage",
      expression: "original = value ÷ (percent / 100)",
      variables: "value = known part, percent = part as a percentage",
      assumptions: ["The percentage must not be zero."],
      source: "Percentage definition",
    },
    fields: [
      { key: "value", label: "Known value", kind: "number", default: 80 },
      {
        key: "percent",
        label: "It is (%) of the original",
        kind: "number",
        default: 20,
      },
    ],
    outputs: [
      { key: "result", label: "Original value", kind: "number" },
      { key: "formula", label: "Calculation", kind: "text" },
    ],
    example: { value: 80, percent: 20 },
    compute: (input) => {
      const value = n(input, "value");
      const percent = n(input, "percent");
      if (percent === 0) throw new Error("The percentage must not be zero.");
      const original = value / (percent / 100);
      return {
        result: original,
        formula: `${value} ÷ ${percent}% = ${original}`,
      };
    },
  }),

  defineCalculator({
    id: "fraction_calculator",
    name: "Fraction calculator",
    slug: "fractions",
    topic: "mathematics",
    description:
      "Add, subtract, multiply or divide two fractions with an exact simplified result.",
    keywords: ["1/2 + 1/3", "fraction math", "simplify fraction"],
    formula: {
      id: "fraction_arithmetic",
      expression:
        "a/b ± c/d = (ad ± cb) / bd, reduced by the greatest common divisor",
      assumptions: [
        "Denominators must be non-zero.",
        "Parts must fit exact integer arithmetic.",
      ],
      source: "Rational number arithmetic",
    },
    fields: [
      {
        key: "numerator1",
        label: "First numerator",
        kind: "number",
        default: 1,
        step: 1,
      },
      {
        key: "denominator1",
        label: "First denominator",
        kind: "number",
        default: 2,
        step: 1,
      },
      {
        key: "operation",
        label: "Operation",
        kind: "select",
        default: "add",
        options: ["add", "subtract", "multiply", "divide"],
      },
      {
        key: "numerator2",
        label: "Second numerator",
        kind: "number",
        default: 3,
        step: 1,
      },
      {
        key: "denominator2",
        label: "Second denominator",
        kind: "number",
        default: 4,
        step: 1,
      },
    ],
    outputs: [
      { key: "numerator", label: "Result numerator", kind: "integer" },
      { key: "denominator", label: "Result denominator", kind: "integer" },
      { key: "decimal", label: "Decimal value", kind: "number" },
      { key: "simplified", label: "Simplified fraction", kind: "text" },
      { key: "mixed", label: "Mixed number", kind: "text" },
    ],
    example: {
      numerator1: 1,
      denominator1: 2,
      operation: "add",
      numerator2: 3,
      denominator2: 4,
    },
    compute: (input) => {
      const result = fractionOperation(
        n(input, "numerator1"),
        n(input, "denominator1"),
        s(input, "operation"),
        n(input, "numerator2"),
        n(input, "denominator2"),
      );
      return fractionOutputs(result.numerator, result.denominator);
    },
  }),

  defineCalculator({
    id: "mixed_number_calculator",
    name: "Mixed number calculator",
    slug: "mixed-numbers",
    topic: "mathematics",
    description:
      "Add, subtract, multiply or divide mixed numbers and return a simplified mixed result.",
    keywords: ["mixed fraction", "1 1/2", "improper fraction"],
    formula: {
      id: "mixed_number_arithmetic",
      expression: "w n/d = (w·d + n)/d, then apply fraction arithmetic",
      assumptions: [
        "Denominators must be positive.",
        "Each numerator must be smaller than its denominator.",
      ],
      source: "Rational number arithmetic",
    },
    fields: [
      {
        key: "whole1",
        label: "First whole number",
        kind: "number",
        default: 1,
        step: 1,
      },
      {
        key: "numerator1",
        label: "First numerator",
        kind: "number",
        default: 1,
        step: 1,
      },
      {
        key: "denominator1",
        label: "First denominator",
        kind: "number",
        default: 2,
        step: 1,
        min: 1,
      },
      {
        key: "operation",
        label: "Operation",
        kind: "select",
        default: "add",
        options: ["add", "subtract", "multiply", "divide"],
      },
      {
        key: "whole2",
        label: "Second whole number",
        kind: "number",
        default: 2,
        step: 1,
      },
      {
        key: "numerator2",
        label: "Second numerator",
        kind: "number",
        default: 3,
        step: 1,
      },
      {
        key: "denominator2",
        label: "Second denominator",
        kind: "number",
        default: 4,
        step: 1,
        min: 1,
      },
    ],
    outputs: [
      { key: "numerator", label: "Result numerator", kind: "integer" },
      { key: "denominator", label: "Result denominator", kind: "integer" },
      { key: "decimal", label: "Decimal value", kind: "number" },
      { key: "simplified", label: "Simplified fraction", kind: "text" },
      { key: "mixed", label: "Mixed number", kind: "text" },
    ],
    example: {
      whole1: 1,
      numerator1: 1,
      denominator1: 2,
      operation: "add",
      whole2: 2,
      numerator2: 3,
      denominator2: 4,
    },
    compute: (input) => {
      const first = improper(
        n(input, "whole1"),
        n(input, "numerator1"),
        n(input, "denominator1"),
      );
      const second = improper(
        n(input, "whole2"),
        n(input, "numerator2"),
        n(input, "denominator2"),
      );
      const result = fractionOperation(
        first.numerator,
        first.denominator,
        s(input, "operation"),
        second.numerator,
        second.denominator,
      );
      return fractionOutputs(result.numerator, result.denominator);
    },
  }),

  defineCalculator({
    id: "decimal_calculator",
    name: "Decimal calculator",
    slug: "decimals",
    topic: "mathematics",
    description:
      "Add, subtract, multiply or divide decimals exactly instead of inheriting binary floating-point noise.",
    keywords: ["0.1 + 0.2", "decimal arithmetic", "exact decimal"],
    formula: {
      id: "decimal_arithmetic",
      expression: "arbitrary-precision decimal operation on the input digits",
      assumptions: ["Division is rounded to 20 decimal places (half-even)."],
      source: "IEEE 754 decimal arithmetic principles",
    },
    fields: [
      { key: "a", label: "First decimal", kind: "number", default: 1.1 },
      {
        key: "operation",
        label: "Operation",
        kind: "select",
        default: "add",
        options: ["add", "subtract", "multiply", "divide"],
      },
      { key: "b", label: "Second decimal", kind: "number", default: 2.2 },
    ],
    outputs: [
      { key: "result", label: "Result", kind: "number" },
      { key: "exact", label: "Exact decimal", kind: "text" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { a: 1.1, operation: "add", b: 2.2 },
    compute: (input) => {
      const a = Decimal.from(n(input, "a"));
      const b = Decimal.from(n(input, "b"));
      const operation = s(input, "operation");
      const result =
        operation === "add"
          ? a.add(b)
          : operation === "subtract"
            ? a.subtract(b)
            : operation === "multiply"
              ? a.multiply(b)
              : a.divide(b);
      return {
        result: result.toNumber(),
        exact: result.toString(),
        note:
          operation === "divide"
            ? "Division is rounded to 20 decimal places."
            : "Exact decimal arithmetic (no binary rounding).",
      };
    },
  }),

  defineCalculator({
    id: "ratio_calculator",
    name: "Ratio calculator",
    slug: "ratio",
    topic: "mathematics",
    description:
      "Simplify a ratio and show its decimal value and greatest common divisor.",
    keywords: ["simplify ratio", "12:18", "aspect ratio math"],
    formula: {
      id: "ratio_simplify",
      expression: "a : b = (a ÷ g) : (b ÷ g) where g = gcd(|a|, |b|)",
      assumptions: ["The second term must not be zero."],
      source: "Ratio and proportion definitions",
    },
    fields: [
      { key: "a", label: "First term", kind: "number", default: 12, step: 1 },
      { key: "b", label: "Second term", kind: "number", default: 18, step: 1 },
    ],
    outputs: [
      { key: "simplified", label: "Simplified ratio", kind: "text" },
      { key: "decimal", label: "Decimal value", kind: "number" },
      { key: "divisor", label: "Greatest common divisor", kind: "integer" },
    ],
    example: { a: 12, b: 18 },
    compute: (input) => {
      const a = n(input, "a");
      const b = n(input, "b");
      if (b === 0) throw new Error("The second term must not be zero.");
      const divisor = gcd(a, b) || 1;
      return {
        simplified: `${a / divisor} : ${b / divisor}`,
        decimal: a / b,
        divisor,
      };
    },
  }),

  defineCalculator({
    id: "proportion_calculator",
    name: "Proportion calculator",
    slug: "proportion",
    topic: "mathematics",
    description: "Solve a proportion a / b = c / x for the missing value x.",
    keywords: ["cross multiply", "solve proportion", "missing value"],
    formula: {
      id: "proportion_solve",
      expression: "x = (b × c) ÷ a",
      variables: "a, b, c known terms; x missing fourth term",
      assumptions: ["The first term must not be zero."],
      source: "Cross multiplication",
    },
    fields: [
      { key: "a", label: "a", kind: "number", default: 3 },
      { key: "b", label: "b", kind: "number", default: 4 },
      { key: "c", label: "c", kind: "number", default: 15 },
    ],
    outputs: [
      { key: "result", label: "x", kind: "number" },
      { key: "equation", label: "Proportion", kind: "text" },
    ],
    example: { a: 3, b: 4, c: 15 },
    compute: (input) => {
      const a = n(input, "a");
      const b = n(input, "b");
      const c = n(input, "c");
      if (a === 0) throw new Error("The first term must not be zero.");
      return {
        result: (b * c) / a,
        equation: `a/b = c/x  →  ${a}/${b} = ${c}/x`,
      };
    },
  }),

  defineCalculator({
    id: "average_calculator",
    name: "Average calculator",
    slug: "average",
    topic: "mathematics",
    description: "Find the mean, median, mode and sum of a list of numbers.",
    keywords: ["mean", "median", "mode", "arithmetic mean"],
    formula: {
      id: "average_mean",
      expression:
        "mean = Σx / n; median = middle ordered value; mode = most frequent value",
      source: "Descriptive statistics",
    },
    fields: [
      {
        key: "values",
        label: "Numbers",
        kind: "text",
        default: "4, 8, 15, 16, 23, 42",
        hint: "Separate with commas, spaces or new lines.",
      },
    ],
    outputs: [
      { key: "average", label: "Mean", kind: "number" },
      { key: "median", label: "Median", kind: "number" },
      { key: "mode", label: "Mode", kind: "text" },
      { key: "count", label: "Count", kind: "integer" },
      { key: "sum", label: "Sum", kind: "number" },
    ],
    example: { values: "4, 8, 15, 16, 23, 42" },
    compute: (input) => {
      const values = inputNumberList(input, "values");
      const counts = new Map<number, number>();
      for (const value of values)
        counts.set(value, (counts.get(value) ?? 0) + 1);
      const max = Math.max(...counts.values());
      const modes =
        max > 1
          ? [...counts.entries()]
              .filter(([, count]) => count === max)
              .map(([value]) => value)
              .sort((a, b) => a - b)
          : [];
      return {
        average: mean(values),
        median: median(values),
        mode: modes.length ? modes.join(", ") : "No mode (all values differ)",
        count: values.length,
        sum: values.reduce((total, value) => total + value, 0),
      };
    },
  }),

  defineCalculator({
    id: "weighted_average_calculator",
    name: "Weighted average calculator",
    slug: "weighted-average",
    topic: "statistics",
    description:
      "Average values that carry different weights, such as grades or prices.",
    keywords: ["weighted mean", "grades weighted", "GPA weighted"],
    formula: {
      id: "weighted_average",
      expression: "weighted mean = Σ(value × weight) / Σweight",
      assumptions: [
        "Weights must be non-negative and at least one weight must be positive.",
      ],
      source: "Weighted arithmetic mean",
    },
    fields: [
      {
        key: "pairs",
        label: "Value, weight pairs",
        kind: "text",
        default: "90, 3\n80, 2\n70, 1",
        rows: 4,
        hint: "One pair per line: value, weight.",
      },
    ],
    outputs: [
      { key: "average", label: "Weighted average", kind: "number" },
      { key: "totalWeight", label: "Total weight", kind: "number" },
      { key: "count", label: "Pairs", kind: "integer" },
    ],
    example: { pairs: "90, 3\n80, 2\n70, 1" },
    compute: (input) => {
      const pairs = pairList(s(input, "pairs"));
      const totalWeight = pairs.reduce((total, pair) => total + pair.weight, 0);
      if (totalWeight === 0)
        throw new Error("At least one weight must be positive.");
      return {
        average:
          pairs.reduce((total, pair) => total + pair.value * pair.weight, 0) /
          totalWeight,
        totalWeight,
        count: pairs.length,
      };
    },
  }),

  defineCalculator({
    id: "gcd_calculator",
    name: "Greatest common divisor calculator",
    slug: "gcd",
    topic: "mathematics",
    description:
      "Find the greatest common divisor of two or more whole numbers.",
    keywords: ["GCF", "HCF", "greatest common factor"],
    formula: {
      id: "gcd_euclid",
      expression: "gcd(a, b) = gcd(b, a mod b), applied across the list",
      assumptions: ["At least one number must be non-zero."],
      source: "Euclidean algorithm",
    },
    fields: [
      {
        key: "values",
        label: "Numbers",
        kind: "text",
        default: "24, 36, 60",
        hint: "Separate with commas, spaces or new lines.",
      },
    ],
    outputs: [
      { key: "result", label: "GCD", kind: "integer" },
      { key: "count", label: "Numbers", kind: "integer" },
    ],
    example: { values: "24, 36, 60" },
    compute: (input) => {
      const values = inputNumberList(input, "values").map((value) =>
        assertInteger(value, "Every value"),
      );
      if (values.every((value) => value === 0))
        throw new Error("At least one number must be non-zero.");
      return { result: gcdMany(values), count: values.length };
    },
  }),

  defineCalculator({
    id: "lcm_calculator",
    name: "Least common multiple calculator",
    slug: "lcm",
    topic: "mathematics",
    description: "Find the least common multiple of two or more whole numbers.",
    keywords: ["LCD", "lowest common multiple", "least common denominator"],
    formula: {
      id: "lcm_definition",
      expression: "lcm(a, b) = |a × b| ÷ gcd(a, b), applied across the list",
      assumptions: ["Numbers must be whole and within safe integer range."],
      source: "Euclidean algorithm",
    },
    fields: [
      {
        key: "values",
        label: "Numbers",
        kind: "text",
        default: "4, 6, 10",
        hint: "Separate with commas, spaces or new lines.",
      },
    ],
    outputs: [
      { key: "result", label: "LCM", kind: "number" },
      { key: "count", label: "Numbers", kind: "integer" },
    ],
    example: { values: "4, 6, 10" },
    compute: (input) => {
      const values = inputNumberList(input, "values").map((value) =>
        assertInteger(value, "Every value"),
      );
      if (values.some((value) => value === 0))
        throw new Error("Zero has no non-zero multiple; exclude it.");
      return { result: lcmMany(values), count: values.length };
    },
  }),

  defineCalculator({
    id: "prime_number_checker",
    name: "Prime number checker",
    slug: "prime-checker",
    topic: "mathematics",
    description:
      "Test whether a whole number is prime using deterministic trial division.",
    keywords: ["is 97 prime", "prime test", "composite"],
    formula: {
      id: "primality_trial_division",
      expression: "n is prime ⇔ n > 1 and no integer d, 2 ≤ d ≤ √n, divides n",
      assumptions: ["Numbers up to 1,000,000,000,000 are tested."],
      source: "Definition of a prime number",
    },
    fields: [
      {
        key: "n",
        label: "Whole number",
        kind: "number",
        default: 97,
        step: 1,
        min: 0,
        max: 1e12,
      },
    ],
    outputs: [
      { key: "isPrime", label: "Prime?", kind: "boolean" },
      { key: "message", label: "Explanation", kind: "text" },
      { key: "testLimit", label: "Largest divisor tested", kind: "integer" },
    ],
    example: { n: 97 },
    compute: (input) => {
      const value = assertInteger(n(input, "n"), "The number");
      assertRange(value, 0, 1e12, "The number");
      if (value < 2)
        return {
          isPrime: false,
          message:
            value === 1
              ? "1 is neither prime nor composite."
              : "0 is not prime.",
          testLimit: 0,
        };
      const limit = Math.floor(Math.sqrt(value));
      for (let divisor = 2; divisor <= limit; divisor++)
        if (value % divisor === 0)
          return {
            isPrime: false,
            message: `${value} is composite: ${divisor} × ${value / divisor}.`,
            testLimit: limit,
          };
      return { isPrime: true, message: `${value} is prime.`, testLimit: limit };
    },
  }),

  defineCalculator({
    id: "prime_factorization_calculator",
    name: "Prime factorization calculator",
    slug: "prime-factorization",
    topic: "mathematics",
    description: "Break a whole number into its prime factors with exponents.",
    keywords: ["factor tree", "prime factors", "360 factorization"],
    formula: {
      id: "fundamental_theorem_arithmetic",
      expression: "n = p₁^a₁ × p₂^a₂ × … × pₖ^aₖ",
      assumptions: ["The number must be between 2 and 1,000,000,000,000."],
      source: "Fundamental theorem of arithmetic",
    },
    fields: [
      {
        key: "n",
        label: "Whole number",
        kind: "number",
        default: 360,
        step: 1,
        min: 2,
        max: 1e12,
      },
    ],
    outputs: [
      { key: "factorization", label: "Factorization", kind: "text" },
      { key: "factors", label: "Prime factors", kind: "numbers" },
      { key: "distinctCount", label: "Distinct primes", kind: "integer" },
      { key: "isPrime", label: "Prime?", kind: "boolean" },
    ],
    example: { n: 360 },
    compute: (input) => {
      const value = assertInteger(n(input, "n"), "The number");
      assertRange(value, 2, 1e12, "The number");
      const factors = primeFactors(value);
      const counts = new Map<number, number>();
      for (const factor of factors)
        counts.set(factor, (counts.get(factor) ?? 0) + 1);
      return {
        factorization: [...counts.entries()]
          .map(([prime, count]) =>
            count === 1 ? `${prime}` : `${prime}^${count}`,
          )
          .join(" × "),
        factors,
        distinctCount: counts.size,
        isPrime: factors.length === 1,
      };
    },
  }),

  defineCalculator({
    id: "factor_calculator",
    name: "Factor calculator",
    slug: "factors",
    topic: "mathematics",
    description:
      "List all divisors of a whole number with their count, sum and classification.",
    keywords: ["divisors", "is 28 perfect", "factor list"],
    formula: {
      id: "divisor_enumeration",
      expression: "d divides n ⇔ n mod d = 0, for 1 ≤ d ≤ √n (and n/d)",
      assumptions: ["The number must be between 1 and 1,000,000,000,000."],
      source: "Elementary number theory",
    },
    fields: [
      {
        key: "n",
        label: "Whole number",
        kind: "number",
        default: 36,
        step: 1,
        min: 1,
        max: 1e12,
      },
    ],
    outputs: [
      { key: "divisors", label: "Divisors", kind: "numbers" },
      { key: "count", label: "Number of divisors", kind: "integer" },
      { key: "sum", label: "Sum of divisors", kind: "number" },
      { key: "properSum", label: "Sum of proper divisors", kind: "number" },
      { key: "classification", label: "Classification", kind: "text" },
    ],
    example: { n: 36 },
    compute: (input) => {
      const value = assertInteger(n(input, "n"), "The number");
      assertRange(value, 1, 1e12, "The number");
      const divisors: number[] = [];
      for (let divisor = 1; divisor * divisor <= value; divisor++) {
        if (value % divisor !== 0) continue;
        divisors.push(divisor);
        const pair = value / divisor;
        if (pair !== divisor) divisors.push(pair);
      }
      divisors.sort((a, b) => a - b);
      const total = divisors.reduce((sum, divisor) => sum + divisor, 0);
      const properSum = total - value;
      return {
        divisors,
        count: divisors.length,
        sum: total,
        properSum,
        classification:
          value === 1
            ? "Neither prime nor composite"
            : properSum === value
              ? "Perfect number"
              : properSum > value
                ? "Abundant number"
                : "Deficient number",
      };
    },
  }),

  defineCalculator({
    id: "multiples_calculator",
    name: "Multiples calculator",
    slug: "multiples",
    topic: "mathematics",
    description: "List the first multiples of a number.",
    keywords: ["times table", "multiples of 7", "skip counting"],
    formula: {
      id: "multiples_definition",
      expression: "multiples of n: n, 2n, 3n, …",
      assumptions: ["The count is limited to 100."],
      source: "Multiplication",
    },
    fields: [
      { key: "value", label: "Number", kind: "number", default: 7 },
      {
        key: "count",
        label: "How many multiples",
        kind: "number",
        default: 10,
        step: 1,
        min: 1,
        max: 100,
      },
    ],
    outputs: [
      { key: "multiples", label: "Multiples", kind: "numbers" },
      { key: "text", label: "List", kind: "text" },
    ],
    example: { value: 7, count: 10 },
    compute: (input) => {
      const value = n(input, "value");
      const count = assertRange(
        assertInteger(n(input, "count"), "The count"),
        1,
        100,
        "The count",
      );
      const multiples = Array.from(
        { length: count },
        (_, index) => value * (index + 1),
      );
      return { multiples, text: multiples.join(", ") };
    },
  }),

  defineCalculator({
    id: "exponent_calculator",
    name: "Exponent calculator",
    slug: "exponent",
    topic: "mathematics",
    description:
      "Raise a base to a power, including negative and fractional exponents.",
    keywords: ["power", "2^10", "base exponent"],
    formula: {
      id: "exponentiation",
      expression: "result = base^exponent",
      assumptions: [
        "A negative base with a fractional exponent has no real result.",
        "Zero to a negative power is undefined.",
      ],
      source: "Exponentiation rules",
    },
    fields: [
      { key: "base", label: "Base", kind: "number", default: 2 },
      { key: "exponent", label: "Exponent", kind: "number", default: 10 },
    ],
    outputs: [
      { key: "result", label: "Result", kind: "number" },
      { key: "reciprocal", label: "Reciprocal of result", kind: "number" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { base: 2, exponent: 10 },
    compute: (input) => {
      const base = n(input, "base");
      const exponent = n(input, "exponent");
      if (base === 0 && exponent < 0)
        throw new Error("Zero cannot be raised to a negative power.");
      const result = base ** exponent;
      if (!Number.isFinite(result))
        throw new Error("The result is not a finite number.");
      return {
        result,
        reciprocal: result === 0 ? 0 : 1 / result,
        note:
          base === 0 && exponent === 0
            ? "0^0 is indeterminate; this calculator returns 1 by the empty-product convention."
            : "Real-number exponentiation.",
      };
    },
  }),

  defineCalculator({
    id: "square_root_calculator",
    name: "Square root calculator",
    slug: "square-root",
    topic: "mathematics",
    description:
      "Find the principal square root, detect perfect squares and simplify the radical.",
    keywords: ["sqrt", "√", "perfect square"],
    formula: {
      id: "square_root",
      expression: "√n = n^(1/2), n ≥ 0",
      assumptions: [
        "The principal (non-negative) root is returned for real numbers.",
      ],
      source: "Radical definitions",
    },
    fields: [
      { key: "n", label: "Number", kind: "number", default: 72, min: 0 },
    ],
    outputs: [
      { key: "squareRoot", label: "Square root", kind: "number" },
      { key: "isPerfect", label: "Perfect square?", kind: "boolean" },
      { key: "simplified", label: "Simplified radical", kind: "text" },
    ],
    example: { n: 72 },
    compute: (input) => {
      const value = n(input, "n");
      if (value < 0)
        throw new Error("The square root of a negative number is not real.");
      const root = Math.sqrt(value);
      return {
        squareRoot: root,
        isPerfect: Number.isInteger(root),
        simplified: simplifyRadical(value),
      };
    },
  }),

  defineCalculator({
    id: "cube_root_calculator",
    name: "Cube root calculator",
    slug: "cube-root",
    topic: "mathematics",
    description:
      "Find the real cube root of a number, including negative numbers.",
    keywords: ["∛", "cbrt", "perfect cube"],
    formula: {
      id: "cube_root",
      expression: "∛n = n^(1/3) (real root, sign preserved)",
      source: "Radical definitions",
    },
    fields: [{ key: "n", label: "Number", kind: "number", default: 27 }],
    outputs: [
      { key: "cubeRoot", label: "Cube root", kind: "number" },
      { key: "isPerfect", label: "Perfect cube?", kind: "boolean" },
    ],
    example: { n: 27 },
    compute: (input) => {
      const value = n(input, "n");
      const root = Math.cbrt(value);
      const rounded = Math.round(root);
      return { cubeRoot: root, isPerfect: rounded ** 3 === value };
    },
  }),

  defineCalculator({
    id: "nth_root_calculator",
    name: "Nth root calculator",
    slug: "nth-root",
    topic: "mathematics",
    description:
      "Find the real nth root of a number for any positive integer index.",
    keywords: ["5th root", "radical", "root index"],
    formula: {
      id: "nth_root",
      expression: "ⁿ√x = x^(1/n); for even n require x ≥ 0",
      assumptions: [
        "Odd indices accept negative radicands; even indices do not.",
      ],
      source: "Radical definitions",
    },
    fields: [
      { key: "n", label: "Number", kind: "number", default: 32 },
      {
        key: "index",
        label: "Root index",
        kind: "number",
        default: 5,
        step: 1,
        min: 1,
        max: 100,
      },
    ],
    outputs: [
      { key: "root", label: "Root", kind: "number" },
      { key: "isPerfect", label: "Perfect power?", kind: "boolean" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { n: 32, index: 5 },
    compute: (input) => {
      const value = n(input, "n");
      const index = assertRange(
        assertInteger(n(input, "index"), "The root index"),
        1,
        100,
        "The root index",
      );
      if (value < 0 && index % 2 === 0)
        throw new Error("An even root of a negative number is not real.");
      const magnitude = Math.abs(value) ** (1 / index);
      const root = value < 0 ? -magnitude : magnitude;
      const rounded = Math.round(root);
      return {
        root,
        isPerfect: rounded ** index === value,
        note:
          index === 1
            ? "The first root is the number itself."
            : "Real nth root.",
      };
    },
  }),

  defineCalculator({
    id: "logarithm_calculator",
    name: "Logarithm calculator",
    slug: "logarithm",
    topic: "mathematics",
    description: "Compute a logarithm in any valid base.",
    keywords: ["log base 10", "log2", "change of base"],
    formula: {
      id: "logarithm_change_of_base",
      expression: "log_b(x) = ln(x) / ln(b)",
      assumptions: ["x > 0 and b > 0, b ≠ 1."],
      source: "Logarithm identities",
    },
    fields: [
      { key: "value", label: "Value", kind: "number", default: 1000, min: 0 },
      { key: "base", label: "Base", kind: "number", default: 10, min: 0 },
    ],
    outputs: [
      { key: "result", label: "Logarithm", kind: "number" },
      { key: "naturalLog", label: "Natural log of value", kind: "number" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { value: 1000, base: 10 },
    compute: (input) => {
      const value = n(input, "value");
      const base = n(input, "base");
      if (value <= 0) throw new Error("The value must be greater than zero.");
      if (base <= 0 || base === 1)
        throw new Error("The base must be positive and not equal to 1.");
      return {
        result: clean(Math.log(value) / Math.log(base)),
        naturalLog: clean(Math.log(value)),
        note: "Uses the real-valued logarithm.",
      };
    },
  }),

  defineCalculator({
    id: "natural_logarithm_calculator",
    name: "Natural logarithm calculator",
    slug: "natural-logarithm",
    topic: "mathematics",
    description: "Compute ln(x), log₁₀(x) and log₂(x) for a positive value.",
    keywords: ["ln", "log e", "e^x inverse"],
    formula: {
      id: "natural_logarithm",
      expression: "ln(x) = log_e(x), x > 0",
      assumptions: ["x must be greater than zero."],
      source: "Logarithm definition",
    },
    fields: [
      { key: "value", label: "Value", kind: "number", default: 10, min: 0 },
    ],
    outputs: [
      { key: "naturalLog", label: "ln(x)", kind: "number" },
      { key: "log10", label: "log₁₀(x)", kind: "number" },
      { key: "log2", label: "log₂(x)", kind: "number" },
    ],
    example: { value: 10 },
    compute: (input) => {
      const value = n(input, "value");
      if (value <= 0) throw new Error("The value must be greater than zero.");
      return {
        naturalLog: clean(Math.log(value)),
        log10: clean(Math.log10(value)),
        log2: clean(Math.log2(value)),
      };
    },
  }),

  defineCalculator({
    id: "absolute_value_calculator",
    name: "Absolute value calculator",
    slug: "absolute-value",
    topic: "mathematics",
    description: "Return the distance of a number from zero.",
    keywords: ["|x|", "modulus", "distance from zero"],
    formula: {
      id: "absolute_value",
      expression: "|x| = x if x ≥ 0, else −x",
      source: "Absolute value definition",
    },
    fields: [{ key: "value", label: "Number", kind: "number", default: -12 }],
    outputs: [
      { key: "result", label: "Absolute value", kind: "number" },
      { key: "sign", label: "Sign of input", kind: "text" },
    ],
    example: { value: -12 },
    compute: (input) => {
      const value = n(input, "value");
      return {
        result: Math.abs(value),
        sign: value > 0 ? "positive" : value < 0 ? "negative" : "zero",
      };
    },
  }),

  defineCalculator({
    id: "modulo_calculator",
    name: "Modulo calculator",
    slug: "modulo",
    topic: "mathematics",
    description:
      "Find the remainder of a division, the truncated quotient and the non-negative modulo.",
    keywords: ["remainder", "17 mod 5", "clock arithmetic"],
    formula: {
      id: "modulo_remainder",
      expression: "a = q·b + r, r = a mod b",
      assumptions: ["The divisor must not be zero."],
      source: "Euclidean division",
    },
    fields: [
      { key: "a", label: "Dividend", kind: "number", default: 17 },
      { key: "b", label: "Divisor", kind: "number", default: 5 },
    ],
    outputs: [
      { key: "remainder", label: "Remainder", kind: "number" },
      { key: "quotient", label: "Truncated quotient", kind: "integer" },
      { key: "positiveModulo", label: "Non-negative modulo", kind: "number" },
    ],
    example: { a: 17, b: 5 },
    compute: (input) => {
      const a = n(input, "a");
      const b = n(input, "b");
      if (b === 0) throw new Error("The divisor must not be zero.");
      return {
        remainder: a % b,
        quotient: Math.trunc(a / b),
        positiveModulo: ((a % b) + b) % b,
      };
    },
  }),

  defineCalculator({
    id: "rounding_calculator",
    name: "Rounding calculator",
    slug: "rounding",
    topic: "mathematics",
    description:
      "Round a number to a chosen number of decimal places with five rounding modes.",
    keywords: ["round to 2 decimals", "half up", "nearest integer"],
    formula: {
      id: "rounding",
      expression: "round(x, places, mode)",
      assumptions: ["Places are limited to 0–15."],
      source: "Standard rounding conventions",
    },
    fields: [
      { key: "value", label: "Number", kind: "number", default: 3.14159 },
      {
        key: "places",
        label: "Decimal places",
        kind: "number",
        default: 2,
        step: 1,
        min: 0,
        max: 15,
      },
      {
        key: "mode",
        label: "Rounding mode",
        kind: "select",
        default: "half-up",
        options: ["half-up", "half-even", "floor", "ceil", "trunc"],
      },
    ],
    outputs: [
      { key: "rounded", label: "Rounded", kind: "number" },
      { key: "integer", label: "Nearest integer", kind: "integer" },
      { key: "difference", label: "Difference from input", kind: "number" },
    ],
    example: { value: 3.14159, places: 2, mode: "half-up" },
    compute: (input) => {
      const value = n(input, "value");
      const places = assertRange(
        assertInteger(n(input, "places"), "Decimal places"),
        0,
        15,
        "Decimal places",
      );
      const mode = s(input, "mode") as RoundingMode;
      const rounded = roundNumber(value, places, mode);
      return {
        rounded,
        integer: roundNumber(value, 0, mode),
        difference: rounded - value,
      };
    },
  }),

  defineCalculator({
    id: "significant_figures_calculator",
    name: "Significant figures calculator",
    slug: "significant-figures",
    topic: "mathematics",
    description:
      "Count significant figures in a written number and round it to a chosen precision.",
    keywords: ["sig figs", "significant digits", "trailing zeros"],
    formula: {
      id: "significant_figures",
      expression:
        "leading zeros are not significant; interior and trailing (with a decimal) zeros are",
      assumptions: ["Written as text so trailing zeros are preserved."],
      source: "Standard significant-figure rules",
    },
    fields: [
      {
        key: "value",
        label: "Number as written",
        kind: "text",
        default: "0.004560",
      },
      {
        key: "digits",
        label: "Round to significant figures",
        kind: "number",
        default: 3,
        step: 1,
        min: 1,
        max: 15,
      },
    ],
    outputs: [
      {
        key: "significantFigures",
        label: "Significant figures",
        kind: "integer",
      },
      { key: "rounded", label: "Rounded value", kind: "number" },
      { key: "scientific", label: "Scientific notation", kind: "text" },
    ],
    example: { value: "0.004560", digits: 3 },
    compute: (input) => {
      const raw = s(input, "value");
      const digits = assertRange(
        assertInteger(n(input, "digits"), "Significant figures"),
        1,
        15,
        "Significant figures",
      );
      const numeric = Number(raw);
      if (!Number.isFinite(numeric))
        throw new Error("Enter a finite decimal number.");
      return {
        significantFigures: countSignificantFigures(raw),
        rounded: toSignificantFigures(numeric, digits),
        scientific: numeric.toExponential(digits - 1),
      };
    },
  }),
];
