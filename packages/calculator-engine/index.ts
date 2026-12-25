export type RoundingMode = "half-up" | "half-even" | "floor" | "ceil" | "trunc";

function pow10(exponent: number) {
  return 10n ** BigInt(Math.max(0, Math.trunc(exponent)));
}

function abs(value: bigint) {
  return value < 0n ? -value : value;
}

function roundQuotient(
  numerator: bigint,
  denominator: bigint,
  mode: RoundingMode,
): bigint {
  if (denominator === 0n) throw new Error("Division by zero.");
  const negative = numerator < 0n !== denominator < 0n;
  const n = abs(numerator);
  const d = abs(denominator);
  const quotient = n / d;
  const remainder = n % d;
  if (remainder === 0n) return negative ? -quotient : quotient;
  let rounded = quotient;
  switch (mode) {
    case "trunc":
      break;
    case "floor":
      if (negative) rounded += 1n;
      break;
    case "ceil":
      if (!negative) rounded += 1n;
      break;
    case "half-up": {
      if (remainder * 2n >= d) rounded += 1n;
      break;
    }
    case "half-even": {
      const twice = remainder * 2n;
      if (twice > d || (twice === d && quotient % 2n !== 0n)) rounded += 1n;
      break;
    }
  }
  return negative ? -rounded : rounded;
}

/** Arbitrary-precision decimal for financial and precision-sensitive calculations. */
export class Decimal {
  readonly unscaled: bigint;
  readonly scale: number;

  constructor(unscaled: bigint, scale: number) {
    if (!Number.isInteger(scale) || scale < 0)
      throw new Error("Decimal scale must be a non-negative integer.");
    this.unscaled = unscaled;
    this.scale = scale;
  }

  static from(value: string | number | bigint | Decimal): Decimal {
    if (value instanceof Decimal) return value;
    if (typeof value === "bigint") return new Decimal(value, 0);
    const raw = typeof value === "number" ? String(value) : value.trim();
    if (!Number.isFinite(Number(raw)))
      throw new Error("Decimal value must be finite.");
    const match = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(raw);
    if (!match || (!match[2] && !match[3]))
      throw new Error("Invalid decimal value.");
    const sign = match[1] === "-" ? -1n : 1n;
    const intPart = match[2] || "0";
    const fraction = match[3] ?? "";
    const exponent = Number(match[4] ?? 0);
    if (!Number.isInteger(exponent) || Math.abs(exponent) > 1000)
      throw new Error("Decimal exponent is out of range.");
    let digits = BigInt(`${intPart}${fraction}`);
    let scale = fraction.length - exponent;
    if (scale < 0) {
      digits *= pow10(-scale);
      scale = 0;
    }
    return new Decimal(sign * digits, scale);
  }

  private align(other: Decimal): [bigint, bigint, number] {
    if (this.scale === other.scale)
      return [this.unscaled, other.unscaled, this.scale];
    if (this.scale > other.scale)
      return [
        this.unscaled,
        other.unscaled * pow10(this.scale - other.scale),
        this.scale,
      ];
    return [
      this.unscaled * pow10(other.scale - this.scale),
      other.unscaled,
      other.scale,
    ];
  }

  add(other: Decimal | string | number) {
    const value = Decimal.from(other);
    const [a, b, scale] = this.align(value);
    return new Decimal(a + b, scale);
  }

  subtract(other: Decimal | string | number) {
    const value = Decimal.from(other);
    const [a, b, scale] = this.align(value);
    return new Decimal(a - b, scale);
  }

  multiply(other: Decimal | string | number) {
    const value = Decimal.from(other);
    return new Decimal(
      this.unscaled * value.unscaled,
      this.scale + value.scale,
    );
  }

  divide(
    other: Decimal | string | number,
    options: { precision?: number; rounding?: RoundingMode } = {},
  ) {
    const value = Decimal.from(other);
    if (value.unscaled === 0n) throw new Error("Division by zero.");
    const precision = options.precision ?? 20;
    const rounding = options.rounding ?? "half-even";
    // result = (a / 10^sa) / (b / 10^sb) = a * 10^(sb + p) / (b * 10^(sa + p)) with p precision
    const numerator = this.unscaled * pow10(1000 + value.scale + precision);
    const denominator = value.unscaled * pow10(1000 + this.scale);
    const quotient = roundQuotient(numerator, denominator, rounding);
    return new Decimal(quotient, precision).normalize();
  }

  modulo(other: Decimal | string | number) {
    const value = Decimal.from(other);
    if (value.unscaled === 0n) throw new Error("Division by zero.");
    const [a, b, scale] = this.align(value);
    return new Decimal(a % b, scale);
  }

  pow(exponent: number, precision = 20): Decimal {
    if (!Number.isInteger(exponent))
      return Decimal.from(Math.pow(this.toNumber(), exponent));
    if (Math.abs(exponent) > 1000) throw new Error("Exponent is too large.");
    if (exponent === 0) return Decimal.from(1);
    if (exponent < 0)
      return Decimal.from(1).divide(this.pow(-exponent, precision), {
        precision,
      });
    let result = Decimal.from(1);
    let base = Decimal.from(this);
    let power = exponent;
    while (power > 0) {
      if (power & 1) result = result.multiply(base);
      power >>= 1;
      if (power) base = base.multiply(base);
    }
    return result;
  }

  negate() {
    return new Decimal(-this.unscaled, this.scale);
  }

  normalize(): Decimal {
    if (this.unscaled === 0n) return new Decimal(0n, 0);
    let unscaled = this.unscaled;
    let scale = this.scale;
    while (scale > 0 && unscaled % 10n === 0n) {
      unscaled /= 10n;
      scale -= 1;
    }
    return new Decimal(unscaled, scale);
  }

  round(places = 2, mode: RoundingMode = "half-up"): Decimal {
    if (!Number.isInteger(places) || places < 0 || places > 100)
      throw new Error("Invalid decimal places.");
    if (this.scale <= places)
      return new Decimal(this.unscaled * pow10(places - this.scale), places);
    const divisor = pow10(this.scale - places);
    return new Decimal(roundQuotient(this.unscaled, divisor, mode), places);
  }

  compare(other: Decimal | string | number) {
    const [a, b] = this.align(Decimal.from(other));
    return a === b ? 0 : a < b ? -1 : 1;
  }

  toNumber() {
    return Number(this.toString());
  }

  toString(options: { trimTrailingZeros?: boolean } = {}) {
    const value = options.trimTrailingZeros === false ? this : this.normalize();
    const negative = value.unscaled < 0n;
    const digits = abs(value.unscaled).toString();
    if (value.scale === 0) return `${negative ? "-" : ""}${digits}`;
    const padded = digits.padStart(value.scale + 1, "0");
    return `${negative ? "-" : ""}${padded.slice(0, -value.scale)}.${padded.slice(-value.scale)}`;
  }

  toFixed(places: number, mode: RoundingMode = "half-up") {
    const rounded = this.round(places, mode);
    return rounded.toString({ trimTrailingZeros: false });
  }

  /** Convert to a JSON-friendly number; use toString() for exact precision. */
  toJSON() {
    return this.toNumber();
  }
}

export function roundNumber(
  value: number,
  places = 2,
  mode: RoundingMode = "half-up",
) {
  if (!Number.isFinite(value)) return value;
  return Decimal.from(value).round(places, mode).toNumber();
}

export function formatDecimal(
  value: string | number | Decimal,
  options: { places?: number; mode?: RoundingMode; grouping?: boolean } = {},
) {
  const decimal = Decimal.from(value);
  const places = options.places ?? 2;
  const fixed = decimal.round(places, options.mode ?? "half-up").toString({
    trimTrailingZeros: false,
  });
  if (!options.grouping) return fixed;
  const [whole, fraction] = fixed.split(".");
  const sign = whole!.startsWith("-") ? "-" : "";
  const digits = sign ? whole!.slice(1) : whole!;
  return `${sign}${digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}${
    fraction ? `.${fraction}` : ""
  }`;
}

/* Restricted expression parser (no eval / new Function) */

type Token =
  | { type: "number"; value: number; raw: string; position: number }
  | { type: "identifier"; value: string; position: number }
  | { type: "operator"; value: string; position: number }
  | { type: "lparen" | "rparen" | "comma"; value: string; position: number };

const MAX_EXPRESSION_LENGTH = 256;
const MAX_TOKENS = 256;
const MAX_DEPTH = 32;

function tokenize(expression: string): Token[] {
  if (expression.length > MAX_EXPRESSION_LENGTH)
    throw new Error("Expression is too long.");
  const tokens: Token[] = [];
  let index = 0;
  while (index < expression.length) {
    const char = expression[index]!;
    if (/\s/.test(char)) {
      index++;
      continue;
    }
    const numberMatch = /^(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?/.exec(
      expression.slice(index),
    );
    if (numberMatch) {
      const raw = numberMatch[0];
      const value = Number(raw);
      if (!Number.isFinite(value)) throw new Error("Number is out of range.");
      tokens.push({ type: "number", value, raw, position: index });
      index += raw.length;
    } else if (/[A-Za-z_]/.test(char)) {
      const match = /^[A-Za-z_][A-Za-z0-9_]*/.exec(expression.slice(index))!;
      tokens.push({ type: "identifier", value: match[0], position: index });
      index += match[0].length;
    } else if ("+-*/%^".includes(char)) {
      tokens.push({ type: "operator", value: char, position: index });
      index++;
    } else if (char === "(") {
      tokens.push({ type: "lparen", value: char, position: index });
      index++;
    } else if (char === ")") {
      tokens.push({ type: "rparen", value: char, position: index });
      index++;
    } else if (char === ",") {
      tokens.push({ type: "comma", value: char, position: index });
      index++;
    } else {
      throw new Error(
        `Unexpected character “${char}” at position ${index + 1}.`,
      );
    }
    if (tokens.length > MAX_TOKENS)
      throw new Error("Expression has too many tokens.");
  }
  if (tokens.length === 0) throw new Error("Expression is empty.");
  return tokens;
}

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
};

type FunctionSpec = {
  arity: number | [number, number];
  apply: (...args: number[]) => number;
};

const FUNCTIONS: Record<string, FunctionSpec> = {
  sqrt: {
    arity: 1,
    apply: (x) => {
      if (x < 0) throw new Error("Square root of a negative number.");
      return Math.sqrt(x);
    },
  },
  abs: { arity: 1, apply: Math.abs },
  round: { arity: 1, apply: Math.round },
  floor: { arity: 1, apply: Math.floor },
  ceil: { arity: 1, apply: Math.ceil },
  ln: {
    arity: 1,
    apply: (x) => {
      if (x <= 0) throw new Error("Logarithm requires a positive value.");
      return Math.log(x);
    },
  },
  log: {
    arity: [1, 2],
    apply: (x, base) => {
      if (x <= 0) throw new Error("Logarithm requires a positive value.");
      if (base === undefined) return Math.log10(x);
      if (base <= 0 || base === 1) throw new Error("Invalid logarithm base.");
      return Math.log(x) / Math.log(base);
    },
  },
  exp: { arity: 1, apply: Math.exp },
  sin: { arity: 1, apply: Math.sin },
  cos: { arity: 1, apply: Math.cos },
  tan: { arity: 1, apply: Math.tan },
  asin: {
    arity: 1,
    apply: (x) => {
      if (x < -1 || x > 1)
        throw new Error("asin requires a value from -1 to 1.");
      return Math.asin(x);
    },
  },
  acos: {
    arity: 1,
    apply: (x) => {
      if (x < -1 || x > 1)
        throw new Error("acos requires a value from -1 to 1.");
      return Math.acos(x);
    },
  },
  atan: { arity: 1, apply: Math.atan },
  min: { arity: [1, 32], apply: (...args) => Math.min(...args) },
  max: { arity: [1, 32], apply: (...args) => Math.max(...args) },
  pow: {
    arity: 2,
    apply: (base, exponent) => {
      const value = base ** exponent;
      if (!Number.isFinite(value))
        throw new Error("Power result is not finite.");
      return value;
    },
  },
};

const ALLOWED_VARIABLES = /^[A-Za-z_][A-Za-z0-9_]{0,40}$/;

export type ExpressionOptions = {
  variables?: Record<string, number>;
  angleMode?: "radians" | "degrees";
  precision?: number;
  rounding?: RoundingMode;
};

type ParserState = {
  tokens: Token[];
  index: number;
  variables: Record<string, number>;
  angleMode: "radians" | "degrees";
  depth: number;
  usedVariables: Set<string>;
  usedFunctions: Set<string>;
};

function current(state: ParserState): Token | undefined {
  return state.tokens[state.index];
}

function convertAngle(value: number, state: ParserState, inverse: boolean) {
  if (state.angleMode === "radians") return value;
  return inverse ? (value * 180) / Math.PI : (value * Math.PI) / 180;
}

function parsePrimary(state: ParserState): number {
  if (++state.depth > MAX_DEPTH)
    throw new Error("Expression nesting is too deep.");
  try {
    const token = current(state);
    if (!token) throw new Error("Unexpected end of expression.");
    if (token.type === "number") {
      state.index++;
      return token.value;
    }
    if (token.type === "lparen") {
      state.index++;
      const value = parseAdditive(state);
      if (current(state)?.type !== "rparen")
        throw new Error("Missing closing parenthesis.");
      state.index++;
      return value;
    }
    if (
      token.type === "operator" &&
      (token.value === "+" || token.value === "-")
    ) {
      state.index++;
      const operand = parseUnary(state);
      return token.value === "-" ? -operand : operand;
    }
    if (token.type === "identifier") {
      state.index++;
      const name = token.value.toLowerCase();
      if (current(state)?.type === "lparen") {
        const spec = FUNCTIONS[name];
        if (!spec) throw new Error(`Unknown function “${token.value}”.`);
        state.index++;
        const args: number[] = [];
        if (current(state)?.type === "rparen") {
          state.index++;
        } else {
          while (true) {
            args.push(parseAdditive(state));
            const next = current(state);
            if (next?.type === "comma") {
              state.index++;
              continue;
            }
            if (next?.type === "rparen") {
              state.index++;
              break;
            }
            throw new Error("Expected comma or closing parenthesis.");
          }
        }
        const minArity = Array.isArray(spec.arity) ? spec.arity[0] : spec.arity;
        const maxArity = Array.isArray(spec.arity) ? spec.arity[1] : spec.arity;
        if (args.length < minArity || args.length > maxArity)
          throw new Error(
            `Function “${name}” received the wrong number of arguments.`,
          );
        state.usedFunctions.add(name);
        const converted =
          state.angleMode === "degrees" && ["sin", "cos", "tan"].includes(name)
            ? args.map((arg) => convertAngle(arg, state, false))
            : args;
        const result = spec.apply(...converted);
        const final =
          state.angleMode === "degrees" &&
          ["asin", "acos", "atan"].includes(name)
            ? convertAngle(result, state, true)
            : result;
        if (!Number.isFinite(final))
          throw new Error("Result is not a finite number.");
        return final;
      }
      if (name in CONSTANTS) return CONSTANTS[name]!;
      if (!ALLOWED_VARIABLES.test(token.value))
        throw new Error("Invalid variable name.");
      if (!(token.value in state.variables))
        throw new Error(`Unknown variable “${token.value}”.`);
      const value = state.variables[token.value]!;
      if (typeof value !== "number" || !Number.isFinite(value))
        throw new Error(`Variable “${token.value}” must be a finite number.`);
      state.usedVariables.add(token.value);
      return value;
    }
    throw new Error(`Unexpected token at position ${token.position + 1}.`);
  } finally {
    state.depth--;
  }
}

function parseUnary(state: ParserState): number {
  const token = current(state);
  if (
    token?.type === "operator" &&
    (token.value === "+" || token.value === "-")
  ) {
    state.index++;
    const value = parseUnary(state);
    return token.value === "-" ? -value : value;
  }
  return parsePower(state);
}

function parsePower(state: ParserState): number {
  const base = parsePrimary(state);
  const token = current(state);
  if (token?.type === "operator" && token.value === "^") {
    state.index++;
    const exponent = parseUnary(state);
    const value = base ** exponent;
    if (!Number.isFinite(value)) throw new Error("Power result is not finite.");
    return value;
  }
  return base;
}

function parseMultiplicative(state: ParserState): number {
  let value = parseUnary(state);
  while (true) {
    const token = current(state);
    if (token?.type !== "operator" || !["*", "/", "%"].includes(token.value))
      break;
    state.index++;
    const right = parseUnary(state);
    if (token.value === "*") value *= right;
    else if (token.value === "/") {
      if (right === 0) throw new Error("Division by zero.");
      value /= right;
    } else {
      if (right === 0) throw new Error("Division by zero.");
      value %= right;
    }
    if (!Number.isFinite(value))
      throw new Error("Result is not a finite number.");
  }
  return value;
}

function parseAdditive(state: ParserState): number {
  let value = parseMultiplicative(state);
  while (true) {
    const token = current(state);
    if (token?.type !== "operator" || !["+", "-"].includes(token.value)) break;
    state.index++;
    const right = parseMultiplicative(state);
    value = token.value === "+" ? value + right : value - right;
    if (!Number.isFinite(value))
      throw new Error("Result is not a finite number.");
  }
  return value;
}

/** Parse a mathematical expression without eval/new Function. */
export function validateExpression(
  expression: string,
  variables?: Record<string, number>,
): {
  valid: boolean;
  error?: string;
  variables: string[];
  functions: string[];
} {
  try {
    const state: ParserState = {
      tokens: tokenize(expression),
      index: 0,
      variables: variables ?? {},
      angleMode: "radians",
      depth: 0,
      usedVariables: new Set(),
      usedFunctions: new Set(),
    };
    parseAdditive(state);
    if (state.index < state.tokens.length)
      throw new Error("Unexpected trailing input.");
    return {
      valid: true,
      variables: [...state.usedVariables],
      functions: [...state.usedFunctions],
    };
  } catch (error) {
    return {
      valid: false,
      error: error instanceof Error ? error.message : "Invalid expression.",
      variables: [],
      functions: [],
    };
  }
}

export function evaluateExpression(
  expression: string,
  options: ExpressionOptions = {},
) {
  const state: ParserState = {
    tokens: tokenize(expression),
    index: 0,
    variables: options.variables ?? {},
    angleMode: options.angleMode ?? "radians",
    depth: 0,
    usedVariables: new Set(),
    usedFunctions: new Set(),
  };
  const value = parseAdditive(state);
  if (state.index < state.tokens.length)
    throw new Error(
      `Unexpected input at position ${state.tokens[state.index]!.position + 1}.`,
    );
  if (!Number.isFinite(value))
    throw new Error("Result is not a finite number.");
  const precision = options.precision ?? 12;
  return {
    value,
    decimal: Decimal.from(value)
      .round(precision, options.rounding ?? "half-up")
      .toString({ trimTrailingZeros: true }),
    variables: [...state.usedVariables],
    functions: [...state.usedFunctions],
  };
}

/* Statistics */

export type Statistics = {
  count: number;
  sum: number;
  mean: number;
  median: number;
  mode: number[];
  min: number;
  max: number;
  variance: number;
  standardDeviation: number;
  q1: number;
  q3: number;
};

function requireFinite(values: number[]) {
  if (values.length === 0) throw new Error("At least one value is required.");
  if (values.some((value) => !Number.isFinite(value)))
    throw new Error("All values must be finite numbers.");
}

export function percentile(values: number[], p: number) {
  requireFinite(values);
  if (!Number.isFinite(p) || p < 0 || p > 100)
    throw new Error("Percentile must be between 0 and 100.");
  const sorted = [...values].sort((a, b) => a - b);
  const index = (p / 100) * (sorted.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  const weight = index - lower;
  return sorted[lower]! * (1 - weight) + sorted[upper]! * weight;
}

export function calculateStatistics(values: number[]): Statistics {
  requireFinite(values);
  const count = values.length;
  const sorted = [...values].sort((a, b) => a - b);
  const sum = values.reduce((total, value) => total + value, 0);
  const mean = sum / count;
  const median =
    count % 2 === 1
      ? sorted[(count - 1) / 2]!
      : (sorted[count / 2 - 1]! + sorted[count / 2]!) / 2;
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  const maxCount = Math.max(...counts.values());
  const mode =
    maxCount <= 1
      ? []
      : [...counts.entries()]
          .filter(([, occurrences]) => occurrences === maxCount)
          .map(([value]) => value)
          .sort((a, b) => a - b);
  const variance =
    count > 1
      ? values.reduce((total, value) => total + (value - mean) ** 2, 0) /
        (count - 1)
      : 0;
  return {
    count,
    sum,
    mean,
    median,
    mode,
    min: sorted[0]!,
    max: sorted[count - 1]!,
    variance,
    standardDeviation: Math.sqrt(variance),
    q1: percentile(values, 25),
    q3: percentile(values, 75),
  };
}

/* Unit conversion registry */

export type UnitDefinition = {
  id: string;
  family: string;
  label: string;
  toBase: (value: number) => number;
  fromBase: (value: number) => number;
};

const linear = (factor: number) => ({
  toBase: (value: number) => value * factor,
  fromBase: (value: number) => value / factor,
});

export const DEFAULT_UNITS: Record<string, UnitDefinition> = {
  m: { id: "m", family: "length", label: "Meters", ...linear(1) },
  km: { id: "km", family: "length", label: "Kilometers", ...linear(1000) },
  cm: { id: "cm", family: "length", label: "Centimeters", ...linear(0.01) },
  mm: { id: "mm", family: "length", label: "Millimeters", ...linear(0.001) },
  mi: { id: "mi", family: "length", label: "Miles", ...linear(1609.344) },
  ft: { id: "ft", family: "length", label: "Feet", ...linear(0.3048) },
  in: { id: "in", family: "length", label: "Inches", ...linear(0.0254) },
  kg: { id: "kg", family: "mass", label: "Kilograms", ...linear(1) },
  g: { id: "g", family: "mass", label: "Grams", ...linear(0.001) },
  lb: { id: "lb", family: "mass", label: "Pounds", ...linear(0.45359237) },
  oz: { id: "oz", family: "mass", label: "Ounces", ...linear(0.028349523125) },
  C: {
    id: "C",
    family: "temperature",
    label: "Celsius",
    toBase: (value) => value,
    fromBase: (value) => value,
  },
  F: {
    id: "F",
    family: "temperature",
    label: "Fahrenheit",
    toBase: (value) => ((value - 32) * 5) / 9,
    fromBase: (value) => (value * 9) / 5 + 32,
  },
  K: {
    id: "K",
    family: "temperature",
    label: "Kelvin",
    toBase: (value) => value - 273.15,
    fromBase: (value) => value + 273.15,
  },
};

export function convertUnit(
  value: number,
  from: string,
  to: string,
  units: Record<string, UnitDefinition> = DEFAULT_UNITS,
) {
  if (!Number.isFinite(value))
    throw new Error("Value must be a finite number.");
  const source = units[from];
  const target = units[to];
  if (!source || !target) throw new Error("Unknown unit.");
  if (source.family !== target.family)
    throw new Error("Units belong to different measurement families.");
  if (source.family === "temperature") {
    const celsius = source.toBase(value);
    if (celsius < -273.15)
      throw new Error("Temperature is below absolute zero.");
    return target.fromBase(celsius);
  }
  return target.fromBase(source.toBase(value));
}

export type CalculationResult = {
  value: number;
  display: string;
  formula: string;
  unit?: string;
  steps: string[];
  assumptions: string[];
  warnings: string[];
  chartData?: { label: string; value: number }[];
  exact?: string;
};

export function createCalculationResult(input: {
  value: number;
  formula: string;
  display?: string;
  unit?: string;
  steps?: string[];
  assumptions?: string[];
  warnings?: string[];
  chartData?: { label: string; value: number }[];
  exact?: string;
}): CalculationResult {
  if (!Number.isFinite(input.value))
    throw new Error("Calculation result must be a finite number.");
  return {
    value: input.value,
    display:
      input.display ??
      `${formatDecimal(input.value, { places: 6, grouping: true })}${input.unit ? ` ${input.unit}` : ""}`,
    formula: input.formula,
    unit: input.unit,
    steps: input.steps ?? [],
    assumptions: input.assumptions ?? [],
    warnings: input.warnings ?? [],
    chartData: input.chartData,
    exact: input.exact,
  };
}

/* Phase 6 calculator platform modules (the catalog is exported separately). */
export * from "./core/spec.ts";
export * from "./core/math.ts";
export * from "./core/precision.ts";
export * from "./units.ts";
export * from "./constants.ts";
