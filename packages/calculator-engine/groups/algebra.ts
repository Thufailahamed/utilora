import { evaluateExpression } from "../index.ts";
import {
  assertInteger,
  assertRange,
  defineCalculator,
  inputNumber,
  inputString,
  parseNumberList,
  type CalculatorInput,
  type CalculatorSpec,
} from "../core/spec.ts";
import { combinations, gcd } from "../core/math.ts";

/*
 * Algebra group: equations, polynomials, systems, inequalities, sequences,
 * series, function evaluation and composition.
 *
 * Everything is pure and bounded: polynomial degree ≤ 20, systems ≤ 3×3,
 * sequences ≤ 10,000 terms, root finding ≤ 200 bisection steps per interval.
 */

const MAX_DEGREE = 20;
const MAX_SEQUENCE_TERMS = 10000;

const n = (input: CalculatorInput, key: string) => inputNumber(input, key);
const s = (input: CalculatorInput, key: string) => inputString(input, key);

/* ------------------------------- formatting ------------------------------- */

function formatValue(value: number): string {
  if (!Number.isFinite(value)) return String(value);
  const text = Number.isInteger(value)
    ? String(value)
    : String(Number(value.toPrecision(12)));
  return text.startsWith("-") ? `−${text.slice(1)}` : text;
}

/** Collapse floating-point noise to 12 significant digits and drop negative zero. */
function cleanNumber(value: number): number {
  if (!Number.isFinite(value)) return value;
  if (value === 0) return 0;
  const cleaned = Number(value.toPrecision(12));
  return Object.is(cleaned, -0) ? 0 : cleaned;
}

function requireFiniteResult(value: number, label: string): number {
  if (!Number.isFinite(value))
    throw new Error(`${label} is too large to represent as a finite number.`);
  return value;
}

function wholeNumberInRange(
  value: number,
  min: number,
  max: number,
  label: string,
): number {
  return assertRange(assertInteger(value, label), min, max, label);
}

/* ------------------------------- polynomials ------------------------------ */
/*
 * Polynomials are stored as coefficient arrays in ascending power order:
 * [5, 0, -3, 2] is 2x^3 − 3x^2 + 5. User-facing coefficient lists are written
 * in descending power order, matching the displayed polynomial.
 */

function trimCoefficients(values: readonly number[]): number[] {
  let end = values.length;
  while (end > 1 && values[end - 1] === 0) end--;
  if (end === 0) return [0];
  return values.slice(0, end);
}

function isZeroPolynomial(coefficients: readonly number[]): boolean {
  return coefficients.every((coefficient) => coefficient === 0);
}

function polynomialDegree(coefficients: readonly number[]): number {
  const trimmed = trimCoefficients(coefficients);
  return isZeroPolynomial(trimmed) ? -1 : trimmed.length - 1;
}

function polynomialTermCount(coefficients: readonly number[]): number {
  return coefficients.filter((coefficient) => coefficient !== 0).length;
}

function polynomialScale(coefficients: readonly number[]): number {
  return (
    coefficients.reduce(
      (maximum, coefficient) => Math.max(maximum, Math.abs(coefficient)),
      0,
    ) || 1
  );
}

function formatPolynomial(
  coefficients: readonly number[],
  variable = "x",
): string {
  const trimmed = trimCoefficients(coefficients);
  let text = "";
  for (let power = trimmed.length - 1; power >= 0; power--) {
    const coefficient = trimmed[power]!;
    if (coefficient === 0) continue;
    const magnitude = Math.abs(coefficient);
    const variablePart =
      power === 0 ? "" : power === 1 ? variable : `${variable}^${power}`;
    const body =
      power === 0
        ? formatValue(magnitude)
        : magnitude === 1
          ? variablePart
          : `${formatValue(magnitude)}${variablePart}`;
    if (text === "") text = coefficient < 0 ? `−${body}` : body;
    else text += coefficient < 0 ? ` − ${body}` : ` + ${body}`;
  }
  return text || "0";
}

function addPolynomials(
  first: readonly number[],
  second: readonly number[],
  secondFactor = 1,
): number[] {
  const length = Math.max(first.length, second.length);
  const result: number[] = [];
  for (let index = 0; index < length; index++) {
    const value = (first[index] ?? 0) + secondFactor * (second[index] ?? 0);
    if (!Number.isFinite(value))
      throw new Error("The polynomial coefficients overflowed.");
    result.push(value);
  }
  return trimCoefficients(result);
}

function multiplyPolynomials(
  first: readonly number[],
  second: readonly number[],
): number[] {
  const a = trimCoefficients(first);
  const b = trimCoefficients(second);
  if (isZeroPolynomial(a) || isZeroPolynomial(b)) return [0];
  if (a.length - 1 + (b.length - 1) > MAX_DEGREE)
    throw new Error(`The result would exceed degree ${MAX_DEGREE}.`);
  const result = new Array<number>(a.length + b.length - 1).fill(0);
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      const value = result[i + j]! + a[i]! * b[j]!;
      if (!Number.isFinite(value))
        throw new Error("The polynomial coefficients overflowed.");
      result[i + j] = value;
    }
  }
  return trimCoefficients(result);
}

function dividePolynomials(
  dividend: readonly number[],
  divisor: readonly number[],
): { quotient: number[]; remainder: number[] } {
  const numerator = trimCoefficients(dividend);
  const denominator = trimCoefficients(divisor);
  if (isZeroPolynomial(denominator))
    throw new Error("The divisor polynomial must not be zero.");
  if (numerator.length < denominator.length)
    return { quotient: [0], remainder: numerator };
  const quotient = new Array<number>(
    numerator.length - denominator.length + 1,
  ).fill(0);
  const remainder = [...numerator];
  const leading = denominator[denominator.length - 1]!;
  for (let position = quotient.length - 1; position >= 0; position--) {
    const coefficient = remainder[position + denominator.length - 1]! / leading;
    quotient[position] = coefficient;
    if (coefficient === 0) continue;
    for (let index = 0; index < denominator.length; index++) {
      remainder[position + index] =
        remainder[position + index]! - coefficient * denominator[index]!;
    }
  }
  const quotientScale = Math.max(1e-300, ...quotient.map(Math.abs));
  const cleanedQuotient = quotient.map((value) =>
    Math.abs(value) < 1e-12 * quotientScale ? 0 : value,
  );
  const scale = Math.max(
    1,
    polynomialScale(numerator),
    polynomialScale(denominator),
  );
  const cleaned = remainder
    .slice(0, denominator.length - 1)
    .map((value) => (Math.abs(value) < 1e-10 * scale ? 0 : value));
  return {
    quotient: trimCoefficients(cleanedQuotient),
    remainder: trimCoefficients(cleaned.length > 0 ? cleaned : [0]),
  };
}

function evaluatePolynomialRaw(
  coefficients: readonly number[],
  x: number,
): number {
  let result = 0;
  for (let index = coefficients.length - 1; index >= 0; index--) {
    result = result * x + coefficients[index]!;
  }
  return result;
}

function evaluatePolynomial(
  coefficients: readonly number[],
  x: number,
): number {
  return requireFiniteResult(
    evaluatePolynomialRaw(coefficients, x),
    "The polynomial value",
  );
}

/* --------------------- polynomial expression parser ---------------------- */
/*
 * Recursive-descent parser for one-variable polynomial expressions with
 * + − * ^, parentheses, implicit multiplication (2x, 3(x + 1)) and x.
 * No eval/new Function; every intermediate degree is bounded by MAX_DEGREE.
 */

type PolynomialToken =
  | { type: "number"; value: number }
  | { type: "x" }
  | { type: "operator"; value: "+" | "-" | "*" | "^" }
  | { type: "lparen" }
  | { type: "rparen" };

function tokenizePolynomial(raw: string): PolynomialToken[] {
  const tokens: PolynomialToken[] = [];
  let index = 0;
  while (index < raw.length) {
    const character = raw[index]!;
    if (/\s/.test(character) || character === "·" || character === "×") {
      index++;
      continue;
    }
    if (/[0-9.]/.test(character)) {
      const match = /^(?:\d+\.?\d*|\.\d+)/.exec(raw.slice(index));
      if (!match) throw new Error(`Invalid number at position ${index + 1}.`);
      const value = Number(match[0]);
      if (!Number.isFinite(value))
        throw new Error("A coefficient is not finite.");
      tokens.push({ type: "number", value });
      index += match[0].length;
      continue;
    }
    if (character === "x" || character === "X") {
      tokens.push({ type: "x" });
      index++;
      continue;
    }
    if (
      character === "+" ||
      character === "-" ||
      character === "*" ||
      character === "^"
    ) {
      tokens.push({ type: "operator", value: character });
      index++;
      continue;
    }
    if (character === "(") {
      tokens.push({ type: "lparen" });
      index++;
      continue;
    }
    if (character === ")") {
      tokens.push({ type: "rparen" });
      index++;
      continue;
    }
    throw new Error(
      `Unexpected character “${character}” in the polynomial. Only the variable x is supported.`,
    );
  }
  if (tokens.length === 0) throw new Error("Enter a polynomial.");
  return tokens;
}

function parsePolynomialExpression(raw: string): number[] {
  const tokens = tokenizePolynomial(raw);
  let index = 0;
  const peek = () => tokens[index];

  function parseSum(): number[] {
    let value = parseTerm();
    for (;;) {
      const token = peek();
      if (
        token?.type !== "operator" ||
        (token.value !== "+" && token.value !== "-")
      )
        break;
      index++;
      const right = parseTerm();
      value = addPolynomials(value, right, token.value === "+" ? 1 : -1);
    }
    return value;
  }

  function parseTerm(): number[] {
    let value = parseFactor();
    for (;;) {
      const token = peek();
      if (token?.type === "operator" && token.value === "*") {
        index++;
        value = multiplyPolynomials(value, parseFactor());
        continue;
      }
      if (
        token?.type === "number" ||
        token?.type === "x" ||
        token?.type === "lparen"
      ) {
        value = multiplyPolynomials(value, parseFactor());
        continue;
      }
      break;
    }
    return value;
  }

  function parseFactor(): number[] {
    const token = peek();
    if (
      token?.type === "operator" &&
      (token.value === "+" || token.value === "-")
    ) {
      index++;
      const value = parseFactor();
      return token.value === "-"
        ? value.map((coefficient) => -coefficient)
        : value;
    }
    let value = parsePrimary();
    const powerToken = peek();
    if (powerToken?.type === "operator" && powerToken.value === "^") {
      index++;
      const exponentToken = peek();
      if (
        exponentToken?.type !== "number" ||
        !Number.isInteger(exponentToken.value) ||
        exponentToken.value < 0
      )
        throw new Error(
          "A polynomial exponent must be a non-negative whole number.",
        );
      if (exponentToken.value > MAX_DEGREE)
        throw new Error(`The exponent must be at most ${MAX_DEGREE}.`);
      index++;
      let result: number[] = [1];
      for (let step = 0; step < exponentToken.value; step++) {
        result = multiplyPolynomials(result, value);
      }
      value = result;
    }
    return value;
  }

  function parsePrimary(): number[] {
    const token = peek();
    if (!token) throw new Error("Unexpected end of the polynomial.");
    if (token.type === "number") {
      index++;
      return [token.value];
    }
    if (token.type === "x") {
      index++;
      return [0, 1];
    }
    if (token.type === "lparen") {
      index++;
      const value = parseSum();
      if (peek()?.type !== "rparen")
        throw new Error("Missing closing parenthesis.");
      index++;
      return value;
    }
    throw new Error("Unexpected token in the polynomial.");
  }

  const result = parseSum();
  if (index < tokens.length)
    throw new Error("Unexpected trailing input in the polynomial.");
  return trimCoefficients(result);
}

/**
 * Accept either a descending coefficient list ("2, -3, 0, 5" = 2x^3 − 3x^2 + 5)
 * or a polynomial expression ("2x^2 + 3x - 5").
 */
function parsePolynomialInput(raw: string): number[] {
  const text = raw.trim();
  if (!text) throw new Error("Enter a polynomial.");
  if (/[xX()^*]/.test(text)) return parsePolynomialExpression(text);
  const values = parseNumberList(text);
  if (values.length > MAX_DEGREE + 1)
    throw new Error(
      `Enter at most ${MAX_DEGREE + 1} coefficients (degree ≤ ${MAX_DEGREE}).`,
    );
  return [...values].reverse();
}

/* ----------------------------- real roots -------------------------------- */
/*
 * Bracketing on the monotonic intervals delimited by the derivative's roots,
 * then bisection and Newton refinement. All real roots of a degree-20
 * polynomial are found without complex arithmetic, and repeated roots that
 * touch zero at a critical point are reported as well.
 */

function cauchyRootBound(coefficients: readonly number[]): number {
  const leading = Math.abs(coefficients[coefficients.length - 1]!);
  let maximum = 0;
  for (let index = 0; index < coefficients.length - 1; index++) {
    maximum = Math.max(maximum, Math.abs(coefficients[index]!) / leading);
  }
  return 1 + maximum;
}

function derivativePolynomial(coefficients: readonly number[]): number[] {
  return coefficients
    .slice(1)
    .map((coefficient, index) => coefficient * (index + 1));
}

function dedupeSorted(values: readonly number[]): number[] {
  const sorted = [...values].sort((first, second) => first - second);
  const unique: number[] = [];
  for (const value of sorted) {
    const previous = unique[unique.length - 1];
    if (
      previous === undefined ||
      Math.abs(value - previous) >
        1e-7 * Math.max(1, Math.abs(value), Math.abs(previous))
    )
      unique.push(value);
  }
  return unique;
}

function polishRoot(coefficients: readonly number[], root: number): number {
  const derivative = derivativePolynomial(coefficients);
  const scale = polynomialScale(coefficients);
  let value = root;
  for (let iteration = 0; iteration < 30; iteration++) {
    const at = evaluatePolynomialRaw(coefficients, value);
    if (
      Math.abs(at) <=
      1e-15 * scale * Math.pow(1 + Math.abs(value), coefficients.length - 1)
    )
      break;
    const slope = evaluatePolynomialRaw(derivative, value);
    if (!Number.isFinite(slope) || slope === 0) break;
    const next = value - at / slope;
    if (!Number.isFinite(next)) break;
    if (Math.abs(evaluatePolynomialRaw(coefficients, next)) > Math.abs(at))
      break;
    value = next;
  }
  return value;
}

function realPolynomialRoots(coefficients: readonly number[]): number[] {
  const polynomial = trimCoefficients(coefficients);
  const degree = polynomial.length - 1;
  if (degree <= 0) return [];
  if (degree === 1) return [-polynomial[0]! / polynomial[1]!];
  const criticalPoints = [
    ...new Set(
      realPolynomialRoots(derivativePolynomial(polynomial)).map(cleanNumber),
    ),
  ].sort((first, second) => first - second);
  const bound = cauchyRootBound(polynomial);
  const scale = polynomialScale(polynomial);
  const points = [
    -bound,
    ...criticalPoints.filter((point) => point > -bound && point < bound),
    bound,
  ];
  const roots: number[] = [];
  for (let index = 0; index < points.length - 1; index++) {
    let low = points[index]!;
    let high = points[index + 1]!;
    let lowValue = evaluatePolynomialRaw(polynomial, low);
    const highValue = evaluatePolynomialRaw(polynomial, high);
    if (lowValue === 0) roots.push(low);
    if (lowValue * highValue < 0) {
      for (let iteration = 0; iteration < 200; iteration++) {
        const middle = (low + high) / 2;
        const middleValue = evaluatePolynomialRaw(polynomial, middle);
        if (middleValue === 0) {
          low = middle;
          high = middle;
          break;
        }
        if (lowValue * middleValue < 0) high = middle;
        else {
          low = middle;
          lowValue = middleValue;
        }
      }
      roots.push((low + high) / 2);
    }
  }
  const lastPoint = points[points.length - 1]!;
  if (evaluatePolynomialRaw(polynomial, lastPoint) === 0) roots.push(lastPoint);
  for (const point of criticalPoints) {
    if (
      Math.abs(evaluatePolynomialRaw(polynomial, point)) <=
      1e-12 * scale * Math.pow(1 + Math.abs(point), degree)
    )
      roots.push(point);
  }
  return dedupeSorted(roots).map((root) => polishRoot(polynomial, root));
}

/** Detect how many times each reported root repeats using derivative tests. */
function rootMultiplicities(
  coefficients: readonly number[],
  roots: readonly number[],
): number[] {
  return roots.map((root) => {
    let multiplicity = 1;
    let derivative = [...coefficients];
    for (let order = 1; order < coefficients.length - 1; order++) {
      derivative = derivativePolynomial(derivative);
      const value = Math.abs(evaluatePolynomialRaw(derivative, root));
      const scale =
        polynomialScale(derivative) *
        Math.pow(1 + Math.abs(root), Math.max(0, derivative.length - 1));
      if (value <= 1e-7 * scale) multiplicity++;
      else break;
    }
    return multiplicity;
  });
}

function multiplicitySummary(
  roots: readonly number[],
  multiplicities: readonly number[],
): string {
  if (roots.length === 0) return "No real roots";
  return roots
    .map((root, index) => {
      const multiplicity = multiplicities[index] ?? 1;
      const label =
        multiplicity === 1
          ? "simple"
          : multiplicity === 2
            ? "double"
            : multiplicity === 3
              ? "triple"
              : `multiplicity ${multiplicity}`;
      return `${formatValue(cleanNumber(root))} (${label})`;
    })
    .join(", ");
}

/* --------------------------- exact factorization ------------------------- */
/*
 * Integer-coefficient polynomials only. x^k is extracted first, then
 * rational roots p/q (p divides the constant, q divides the leading
 * coefficient) are divided out as (q x − p). The remaining factor is kept
 * verbatim and its real roots are approximated numerically.
 */

function positiveDivisors(value: number): number[] {
  const magnitude = Math.abs(Math.trunc(value));
  if (magnitude === 0) return [0];
  if (magnitude > 1_000_000)
    throw new Error(
      "Coefficients must be at most 1,000,000 in magnitude for exact factorization.",
    );
  const result: number[] = [];
  for (let divisor = 1; divisor * divisor <= magnitude; divisor++) {
    if (magnitude % divisor !== 0) continue;
    result.push(divisor);
    if (divisor * divisor !== magnitude) result.push(magnitude / divisor);
  }
  return result;
}

function formatLinearFactor(numerator: number, denominator: number): string {
  const term = denominator === 1 ? "x" : `${formatValue(denominator)}x`;
  if (numerator === 0) return `(${term})`;
  return numerator > 0
    ? `(${term} − ${formatValue(numerator)})`
    : `(${term} + ${formatValue(-numerator)})`;
}

function factorIntegerPolynomial(input: readonly number[]): {
  factorization: string;
  roots: number[];
  degree: number;
  leadingCoefficient: number;
  note: string;
} {
  let polynomial = trimCoefficients(input);
  if (!polynomial.every((coefficient) => Number.isInteger(coefficient)))
    throw new Error("Factorization requires integer coefficients.");
  if (isZeroPolynomial(polynomial))
    throw new Error("The zero polynomial cannot be factored.");
  const degree = polynomialDegree(polynomial);
  const leadingCoefficient = polynomial[polynomial.length - 1]!;
  const linearFactors: string[] = [];
  const rationalRoots: number[] = [];

  let powerOfX = 0;
  while (polynomial.length > 1 && polynomial[0] === 0) {
    polynomial = polynomial.slice(1);
    powerOfX++;
  }

  let guard = 0;
  while (polynomialDegree(polynomial) >= 1) {
    if (++guard > MAX_DEGREE)
      throw new Error("Factorization did not converge.");
    const currentDegree = polynomialDegree(polynomial);
    const constant = polynomial[0]!;
    const leading = polynomial[currentDegree]!;
    if (constant === 0) break;
    const numerators = positiveDivisors(constant);
    const denominators = positiveDivisors(leading);
    if (numerators.length * denominators.length > 5000)
      throw new Error(
        "There are too many candidate rational roots; reduce the coefficient size.",
      );
    let applied = false;
    for (const denominator of denominators) {
      for (const numerator of numerators) {
        for (const sign of [1, -1]) {
          const candidate = (sign * numerator) / denominator;
          const value = evaluatePolynomialRaw(polynomial, candidate);
          const tolerance =
            1e-9 *
            polynomialScale(polynomial) *
            Math.pow(1 + Math.abs(candidate), currentDegree);
          if (!(Math.abs(value) <= tolerance)) continue;
          const common = gcd(numerator, denominator) || 1;
          const p = (sign * numerator) / common;
          const q = denominator / common;
          const division = dividePolynomials(polynomial, [-p, q]);
          if (!isZeroPolynomial(division.remainder)) continue;
          const rounded = division.quotient.map((coefficient) =>
            Math.round(coefficient),
          );
          const exact = rounded.every(
            (coefficient, index) =>
              Math.abs(coefficient - division.quotient[index]!) <=
              1e-6 * Math.max(1, Math.abs(coefficient)),
          );
          if (!exact) continue;
          polynomial = trimCoefficients(rounded);
          linearFactors.push(formatLinearFactor(p, q));
          rationalRoots.push(p / q);
          applied = true;
          break;
        }
        if (applied) break;
      }
      if (applied) break;
    }
    if (!applied) break;
  }

  const remainingDegree = polynomialDegree(polynomial);
  let content =
    remainingDegree >= 0
      ? polynomial.reduce(
          (divisor, coefficient) => gcd(divisor, coefficient),
          0,
        ) || 1
      : 1;
  // Keep the sign on the leading coefficient so the remaining factor is not lost.
  if (remainingDegree >= 0 && polynomial[remainingDegree]! < 0)
    content = -content;
  const primitive = polynomial.map((coefficient) => coefficient / content);

  const grouped = new Map<string, number>();
  for (const factor of linearFactors)
    grouped.set(factor, (grouped.get(factor) ?? 0) + 1);
  let text = content === 1 ? "" : content === -1 ? "−" : formatValue(content);
  if (powerOfX > 0) text += powerOfX === 1 ? "x" : `x^${powerOfX}`;
  for (const [factor, count] of grouped) {
    text += count === 1 ? factor : `${factor}^${count}`;
  }
  if (remainingDegree > 0) {
    const remainingText = formatPolynomial(primitive);
    text += text === "" ? remainingText : `(${remainingText})`;
  }
  if (!text) text = "1";

  const roots = [...rationalRoots];
  if (powerOfX > 0) roots.push(0);
  if (remainingDegree >= 1) roots.push(...realPolynomialRoots(primitive));

  const note =
    remainingDegree > 2
      ? "The factor text is exact over the rationals; real roots of the remaining factor are approximated numerically."
      : remainingDegree === 2 &&
          primitive[1]! ** 2 - 4 * primitive[2]! * primitive[0]! < 0
        ? "The remaining quadratic factor is irreducible over the real numbers; only rational roots are listed."
        : "Factors are exact over the rationals; non-rational roots are rounded to 12 significant digits.";

  return {
    factorization: text,
    roots: dedupeSorted(roots).map(cleanNumber),
    degree,
    leadingCoefficient,
    note,
  };
}

/* --------------------------- linear systems ------------------------------ */

function parseAugmentedSystem(raw: string, size: number): number[][] {
  const lines = raw
    .split(/[;\n]+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length !== size)
    throw new Error(`Enter exactly ${size} equations, one per line.`);
  return lines.map((line, index) => {
    const parts = line.split("|");
    if (parts.length !== 2)
      throw new Error(
        `Line ${index + 1} must use “coefficients | right-hand side”.`,
      );
    const coefficients = parseNumberList(parts[0]!);
    const right = parseNumberList(parts[1]!);
    if (coefficients.length !== size)
      throw new Error(
        `Line ${index + 1} must contain exactly ${size} coefficients.`,
      );
    if (right.length !== 1)
      throw new Error(
        `Line ${index + 1} must contain exactly one right-hand side value.`,
      );
    return [...coefficients, right[0]!];
  });
}

function solveLinearSystem(
  rows: readonly number[][],
  size: number,
): { solution: number[]; determinant: number } {
  const matrix = rows.map((row) => [...row]);
  const matrixScale = Math.max(
    1,
    ...matrix.flatMap((row) => row.slice(0, size).map(Math.abs)),
  );
  const pivotTolerance = 1e-12 * matrixScale;
  let determinant = 1;
  for (let column = 0; column < size; column++) {
    let pivot = column;
    for (let row = column + 1; row < size; row++) {
      if (Math.abs(matrix[row]![column]!) > Math.abs(matrix[pivot]![column]!))
        pivot = row;
    }
    if (Math.abs(matrix[pivot]![column]!) < pivotTolerance) {
      const inconsistent = matrix
        .slice(column)
        .some(
          (row) =>
            Math.abs(row[size]!) > pivotTolerance &&
            row
              .slice(0, size)
              .every((value) => Math.abs(value) < pivotTolerance),
        );
      throw new Error(
        inconsistent
          ? "The system is inconsistent: the equations have no common solution."
          : "The system is singular: it has infinitely many solutions (the equations are dependent).",
      );
    }
    if (pivot !== column) {
      const swapped = matrix[column]!;
      matrix[column] = matrix[pivot]!;
      matrix[pivot] = swapped;
      determinant = -determinant;
    }
    const pivotValue = matrix[column]![column]!;
    determinant *= pivotValue;
    for (let row = column + 1; row < size; row++) {
      const factor = matrix[row]![column]! / pivotValue;
      if (factor === 0) continue;
      const target = matrix[row]!;
      const source = matrix[column]!;
      for (let index = column; index <= size; index++) {
        target[index] = target[index]! - factor * source[index]!;
      }
    }
  }
  const solution = new Array<number>(size).fill(0);
  for (let row = size - 1; row >= 0; row--) {
    let total = matrix[row]![size]!;
    for (let column = row + 1; column < size; column++) {
      total -= matrix[row]![column]! * solution[column]!;
    }
    solution[row] = total / matrix[row]![row]!;
  }
  return { solution, determinant };
}

/* ------------------------- inequalities and intervals -------------------- */

type Relation = "<" | "<=" | ">" | ">=";

const RELATION_SYMBOL: Record<Relation, string> = {
  "<": "<",
  "<=": "≤",
  ">": ">",
  ">=": "≥",
};

function parseRelation(raw: string): Relation {
  if (raw === "<" || raw === "<=" || raw === ">" || raw === ">=") return raw;
  throw new Error("Choose one of the relations <, ≤, > or ≥.");
}

function flipRelation(relation: Relation): Relation {
  if (relation === "<") return ">";
  if (relation === ">") return "<";
  if (relation === "<=") return ">=";
  return "<=";
}

function intervalText(
  low: number | null,
  lowClosed: boolean,
  high: number | null,
  highClosed: boolean,
): string {
  const left =
    low === null
      ? "(−∞"
      : `${lowClosed ? "[" : "("}${formatValue(cleanNumber(low))}`;
  const right =
    high === null
      ? "∞)"
      : `${formatValue(cleanNumber(high))}${highClosed ? "]" : ")"}`;
  return `${left}, ${right}`;
}

function quadraticInequalitySolution(
  a: number,
  b: number,
  c: number,
  relation: Relation,
): {
  solution: string;
  interval: string;
  roots: number[];
  discriminant: number;
} {
  if (a === 0)
    throw new Error(
      "The coefficient a must not be zero; use the linear inequality solver instead.",
    );
  let A = a;
  let B = b;
  let C = c;
  let rel = relation;
  if (A < 0) {
    A = -A;
    B = -B;
    C = -C;
    rel = flipRelation(rel);
  }
  const discriminant = B * B - 4 * A * C;
  const format = (value: number) => formatValue(cleanNumber(value));
  if (discriminant > 0) {
    const squareRoot = Math.sqrt(discriminant);
    const raw = [(-B - squareRoot) / (2 * A), (-B + squareRoot) / (2 * A)].sort(
      (first, second) => first - second,
    );
    const low = cleanNumber(raw[0]!);
    const high = cleanNumber(raw[1]!);
    const roots = [low, high];
    if (rel === "<")
      return {
        solution: `${format(low)} < x < ${format(high)}`,
        interval: intervalText(low, false, high, false),
        roots,
        discriminant,
      };
    if (rel === "<=")
      return {
        solution: `${format(low)} ≤ x ≤ ${format(high)}`,
        interval: intervalText(low, true, high, true),
        roots,
        discriminant,
      };
    if (rel === ">")
      return {
        solution: `x < ${format(low)} or x > ${format(high)}`,
        interval: `${intervalText(null, false, low, false)} ∪ ${intervalText(high, false, null, false)}`,
        roots,
        discriminant,
      };
    return {
      solution: `x ≤ ${format(low)} or x ≥ ${format(high)}`,
      interval: `${intervalText(null, false, low, true)} ∪ ${intervalText(high, true, null, false)}`,
      roots,
      discriminant,
    };
  }
  if (discriminant === 0) {
    const root = cleanNumber(-B / (2 * A));
    if (rel === "<")
      return {
        solution: "No solution",
        interval: "∅",
        roots: [root],
        discriminant,
      };
    if (rel === "<=")
      return {
        solution: `x = ${format(root)}`,
        interval: `[${format(root)}, ${format(root)}]`,
        roots: [root],
        discriminant,
      };
    if (rel === ">")
      return {
        solution: `x ≠ ${format(root)}`,
        interval: `(−∞, ${format(root)}) ∪ (${format(root)}, ∞)`,
        roots: [root],
        discriminant,
      };
    return {
      solution: "All real numbers",
      interval: "(−∞, ∞)",
      roots: [root],
      discriminant,
    };
  }
  if (rel === "<" || rel === "<=")
    return { solution: "No solution", interval: "∅", roots: [], discriminant };
  return {
    solution: "All real numbers",
    interval: "(−∞, ∞)",
    roots: [],
    discriminant,
  };
}

/* ----------------------------- sequences -------------------------------- */

function firstTermsText(
  term: (index: number) => number,
  count: number,
  limit = 10,
): string {
  const shown = Math.min(count, limit);
  const terms: string[] = [];
  for (let index = 0; index < shown; index++) {
    const value = term(index);
    if (!Number.isFinite(value))
      throw new Error("A term is too large to represent as a finite number.");
    terms.push(formatValue(value));
  }
  return `${terms.join(", ")}${count > limit ? ", …" : ""}`;
}

function sequenceCount(value: number, label = "The number of terms"): number {
  return wholeNumberInRange(value, 1, MAX_SEQUENCE_TERMS, label);
}

/* --------------------------- equation text ------------------------------- */

function formatLinearSide(
  coefficient: number,
  constant: number,
  variable = "x",
): string {
  const variablePart =
    coefficient === 1
      ? variable
      : coefficient === -1
        ? `−${variable}`
        : `${formatValue(coefficient)}${variable}`;
  if (constant === 0) return variablePart;
  return `${variablePart} ${constant < 0 ? "−" : "+"} ${formatValue(Math.abs(constant))}`;
}

function formatLinearEquation(slope: number, intercept: number): string {
  const slopeText =
    slope === 0
      ? ""
      : slope === 1
        ? "x"
        : slope === -1
          ? "−x"
          : `${formatValue(slope)}x`;
  if (slopeText === "") return `y = ${formatValue(intercept)}`;
  if (intercept === 0) return `y = ${slopeText}`;
  return `y = ${slopeText} ${intercept > 0 ? "+" : "−"} ${formatValue(Math.abs(intercept))}`;
}

function formatStandardForm(slope: number, intercept: number): string {
  let a = slope;
  let b = -1;
  let c = -intercept;
  if (a < 0 || (a === 0 && b < 0)) {
    a = -a;
    b = -b;
    c = -c;
  }
  const parts: string[] = [];
  const push = (coefficient: number, variable: string) => {
    if (coefficient === 0) return;
    const magnitude = Math.abs(coefficient);
    const body =
      magnitude === 1 ? variable : `${formatValue(magnitude)}${variable}`;
    if (parts.length === 0) parts.push(coefficient < 0 ? `−${body}` : body);
    else parts.push(coefficient < 0 ? ` − ${body}` : ` + ${body}`);
  };
  push(a, "x");
  push(b, "y");
  return `${parts.join("") || "0"} = ${formatValue(c)}`;
}

function formatVertexForm(a: number, h: number, k: number): string {
  const lead = a === 1 ? "" : a === -1 ? "−" : formatValue(a);
  const inner =
    h === 0
      ? "x²"
      : h > 0
        ? `(x − ${formatValue(h)})²`
        : `(x + ${formatValue(-h)})²`;
  const tail =
    k === 0 ? "" : k > 0 ? ` + ${formatValue(k)}` : ` − ${formatValue(-k)}`;
  return `${lead}${inner}${tail}`;
}

function formatPointSlope(slope: number, x1: number, y1: number): string {
  const left =
    y1 === 0
      ? "y"
      : y1 > 0
        ? `y − ${formatValue(y1)}`
        : `y + ${formatValue(-y1)}`;
  const slopeText = slope === 1 ? "" : slope === -1 ? "−" : formatValue(slope);
  const inner =
    x1 === 0
      ? "x"
      : x1 > 0
        ? `(x − ${formatValue(x1)})`
        : `(x + ${formatValue(-x1)})`;
  return `${left} = ${slope === 0 ? "0" : `${slopeText}${inner}`}`;
}

/* ------------------------------- specs ----------------------------------- */

export const algebraSpecs: CalculatorSpec[] = [
  /* 31 */
  defineCalculator({
    id: "linear_equation_solver",
    name: "Linear Equation Solver",
    slug: "linear-equation-solver",
    topic: "mathematics",
    description: "Solve a x + b = c for x and check the result.",
    keywords: ["linear equation", "solve for x", "ax + b = c"],
    formula: {
      id: "algebra.linear_equation",
      expression: "a x + b = c → x = (c − b) / a",
      variables: "a = coefficient of x, b = constant term, c = right-hand side",
      assumptions: ["a ≠ 0 so the equation is genuinely linear."],
      source: "Elementary algebra",
    },
    fields: [
      { key: "a", label: "Coefficient a", kind: "number", default: 2 },
      { key: "b", label: "Constant b", kind: "number", default: 3 },
      { key: "c", label: "Right-hand side c", kind: "number", default: 7 },
    ],
    outputs: [
      { key: "solution", label: "Solution x", kind: "number" },
      { key: "equation", label: "Equation", kind: "text" },
      { key: "check", label: "Left side at the solution", kind: "number" },
    ],
    example: { a: 2, b: 3, c: 7 },
    compute: (input) => {
      const a = n(input, "a");
      const b = n(input, "b");
      const c = n(input, "c");
      if (a === 0)
        throw new Error(
          "The coefficient a must not be zero; a x + b = c is not linear when a = 0.",
        );
      const solution = cleanNumber((c - b) / a);
      return {
        solution,
        equation: `${formatLinearSide(a, b)} = ${formatValue(c)}`,
        check: cleanNumber(a * solution + b),
      };
    },
  }),

  /* 32 */
  defineCalculator({
    id: "quadratic_equation_solver",
    name: "Quadratic Equation Solver",
    slug: "quadratic-equation-solver",
    topic: "mathematics",
    description:
      "Find the real roots, discriminant and vertex of a x² + b x + c = 0.",
    keywords: ["quadratic formula", "solve x^2", "discriminant"],
    formula: {
      id: "algebra.quadratic_equation",
      expression: "x = (−b ± √(b² − 4ac)) / (2a)",
      variables: "a, b, c = coefficients of a x² + b x + c = 0",
      assumptions: [
        "a ≠ 0.",
        "Complex roots are reported as text, not as numbers.",
      ],
      source: "Quadratic formula",
    },
    fields: [
      { key: "a", label: "Coefficient a", kind: "number", default: 1 },
      { key: "b", label: "Coefficient b", kind: "number", default: -5 },
      { key: "c", label: "Constant c", kind: "number", default: 6 },
    ],
    outputs: [
      { key: "roots", label: "Real roots", kind: "numbers" },
      { key: "discriminant", label: "Discriminant", kind: "number" },
      { key: "rootType", label: "Root type", kind: "text" },
      { key: "vertexX", label: "Vertex x", kind: "number" },
      { key: "vertexY", label: "Vertex y", kind: "number" },
    ],
    example: { a: 1, b: -5, c: 6 },
    compute: (input) => {
      const a = n(input, "a");
      const b = n(input, "b");
      const c = n(input, "c");
      if (a === 0)
        throw new Error(
          "The coefficient a must not be zero; use the linear equation solver instead.",
        );
      const discriminant = b * b - 4 * a * c;
      const vertexX = cleanNumber(-b / (2 * a));
      const vertexY = cleanNumber(c - (b * b) / (4 * a));
      let roots: number[] = [];
      let rootType: string;
      if (discriminant > 0) {
        const squareRoot = Math.sqrt(discriminant);
        const first = (-b - squareRoot) / (2 * a);
        const second = (-b + squareRoot) / (2 * a);
        roots = [Math.min(first, second), Math.max(first, second)].map(
          cleanNumber,
        );
        rootType = "Two distinct real roots";
      } else if (discriminant === 0) {
        roots = [cleanNumber(-b / (2 * a))];
        rootType = "One repeated real root";
      } else {
        const imaginary = cleanNumber(
          Math.sqrt(-discriminant) / (2 * Math.abs(a)),
        );
        rootType = `Two complex conjugate roots (${formatValue(vertexX)} ± ${formatValue(imaginary)}i)`;
      }
      return {
        roots,
        discriminant: cleanNumber(discriminant),
        rootType,
        vertexX,
        vertexY,
      };
    },
  }),

  /* 33 */
  defineCalculator({
    id: "cubic_equation_solver",
    name: "Cubic Equation Solver",
    slug: "cubic-equation-solver",
    topic: "mathematics",
    description:
      "Find every real root of a x³ + b x² + c x + d = 0 with numerical root isolation.",
    keywords: ["cubic equation", "third degree polynomial", "solve x^3"],
    formula: {
      id: "algebra.cubic_equation",
      expression: "a x³ + b x² + c x + d = 0",
      variables: "a, b, c, d = coefficients",
      assumptions: [
        "a ≠ 0.",
        "Roots are isolated on monotonic intervals and refined by bisection and Newton steps, then rounded to 12 significant digits.",
      ],
      source: "Fundamental theorem of algebra; numerical root isolation",
    },
    fields: [
      { key: "a", label: "Coefficient a", kind: "number", default: 1 },
      { key: "b", label: "Coefficient b", kind: "number", default: -6 },
      { key: "c", label: "Coefficient c", kind: "number", default: 11 },
      { key: "d", label: "Constant d", kind: "number", default: -6 },
    ],
    outputs: [
      { key: "roots", label: "Real roots", kind: "numbers" },
      { key: "rootCount", label: "Real root count", kind: "integer" },
      { key: "multiplicities", label: "Roots and multiplicity", kind: "text" },
      { key: "sum", label: "Sum of all roots", kind: "number" },
      { key: "product", label: "Product of all roots", kind: "number" },
    ],
    example: { a: 1, b: -6, c: 11, d: -6 },
    compute: (input) => {
      const a = n(input, "a");
      const b = n(input, "b");
      const c = n(input, "c");
      const d = n(input, "d");
      if (a === 0)
        throw new Error(
          "The coefficient a must not be zero; use the quadratic equation solver instead.",
        );
      const coefficients = [d, c, b, a];
      const roots = realPolynomialRoots(coefficients);
      return {
        roots: roots.map(cleanNumber),
        rootCount: roots.length,
        multiplicities: multiplicitySummary(
          roots,
          rootMultiplicities(coefficients, roots),
        ),
        sum: cleanNumber(-b / a),
        product: cleanNumber(-d / a),
      };
    },
  }),

  /* 34 */
  defineCalculator({
    id: "quartic_equation_solver",
    name: "Quartic Equation Solver",
    slug: "quartic-equation-solver",
    topic: "mathematics",
    description:
      "Find every real root of a x⁴ + b x³ + c x² + d x + e = 0 with numerical root isolation.",
    keywords: ["quartic equation", "fourth degree polynomial", "solve x^4"],
    formula: {
      id: "algebra.quartic_equation",
      expression: "a x⁴ + b x³ + c x² + d x + e = 0",
      variables: "a, b, c, d, e = coefficients",
      assumptions: [
        "a ≠ 0.",
        "Real roots are isolated between the derivative's critical points and refined numerically; complex roots are not listed.",
      ],
      source: "Fundamental theorem of algebra; numerical root isolation",
    },
    fields: [
      { key: "a", label: "Coefficient a", kind: "number", default: 1 },
      { key: "b", label: "Coefficient b", kind: "number", default: -10 },
      { key: "c", label: "Coefficient c", kind: "number", default: 35 },
      { key: "d", label: "Coefficient d", kind: "number", default: -50 },
      { key: "e", label: "Constant e", kind: "number", default: 24 },
    ],
    outputs: [
      { key: "roots", label: "Real roots", kind: "numbers" },
      { key: "rootCount", label: "Real root count", kind: "integer" },
      { key: "multiplicities", label: "Roots and multiplicity", kind: "text" },
      { key: "sum", label: "Sum of all roots", kind: "number" },
      { key: "product", label: "Product of all roots", kind: "number" },
    ],
    example: { a: 1, b: -10, c: 35, d: -50, e: 24 },
    compute: (input) => {
      const a = n(input, "a");
      const b = n(input, "b");
      const c = n(input, "c");
      const d = n(input, "d");
      const e = n(input, "e");
      if (a === 0)
        throw new Error(
          "The coefficient a must not be zero; use the cubic equation solver instead.",
        );
      const coefficients = [e, d, c, b, a];
      const roots = realPolynomialRoots(coefficients);
      return {
        roots: roots.map(cleanNumber),
        rootCount: roots.length,
        multiplicities: multiplicitySummary(
          roots,
          rootMultiplicities(coefficients, roots),
        ),
        sum: cleanNumber(-b / a),
        product: cleanNumber(e / a),
      };
    },
  }),

  /* 35 */
  defineCalculator({
    id: "polynomial_addition_calculator",
    name: "Polynomial Addition Calculator",
    slug: "polynomial-addition",
    topic: "mathematics",
    description:
      "Add two polynomials and return the combined polynomial and its coefficients.",
    keywords: ["add polynomials", "combine like terms", "polynomial sum"],
    formula: {
      id: "algebra.polynomial_addition",
      expression: "r(x) = p(x) + q(x), adding coefficients of equal powers",
      variables: "p, q = input polynomials (degree ≤ 20)",
      source: "Polynomial algebra",
    },
    fields: [
      {
        key: "first",
        label: "First polynomial",
        kind: "text",
        default: "2, -3, 0, 5",
        hint: "Coefficient list from the highest power (2, -3, 0, 5 = 2x³ − 3x² + 5) or an expression such as 2x^2 + 3x - 5.",
      },
      {
        key: "second",
        label: "Second polynomial",
        kind: "text",
        default: "1, 4",
        hint: "Coefficient list from the highest power or an expression in x.",
      },
    ],
    outputs: [
      { key: "result", label: "Sum", kind: "text" },
      { key: "degree", label: "Degree (−1 if zero)", kind: "integer" },
      {
        key: "coefficients",
        label: "Coefficients (highest power first)",
        kind: "numbers",
      },
      { key: "terms", label: "Non-zero terms", kind: "integer" },
    ],
    example: { first: "2, -3, 0, 5", second: "1, 4" },
    compute: (input) => {
      const result = addPolynomials(
        parsePolynomialInput(s(input, "first")),
        parsePolynomialInput(s(input, "second")),
      );
      return {
        result: formatPolynomial(result),
        degree: polynomialDegree(result),
        coefficients: [...result].reverse(),
        terms: polynomialTermCount(result),
      };
    },
  }),

  /* 36 */
  defineCalculator({
    id: "polynomial_subtraction_calculator",
    name: "Polynomial Subtraction Calculator",
    slug: "polynomial-subtraction",
    topic: "mathematics",
    description:
      "Subtract one polynomial from another and return the difference.",
    keywords: [
      "subtract polynomials",
      "polynomial difference",
      "minus polynomials",
    ],
    formula: {
      id: "algebra.polynomial_subtraction",
      expression:
        "r(x) = p(x) − q(x), subtracting coefficients of equal powers",
      variables: "p, q = input polynomials (degree ≤ 20)",
      source: "Polynomial algebra",
    },
    fields: [
      {
        key: "first",
        label: "First polynomial (minuend)",
        kind: "text",
        default: "2, -3, 0, 5",
        hint: "Coefficient list from the highest power or an expression in x.",
      },
      {
        key: "second",
        label: "Second polynomial (subtrahend)",
        kind: "text",
        default: "1, 4",
        hint: "Coefficient list from the highest power or an expression in x.",
      },
    ],
    outputs: [
      { key: "result", label: "Difference", kind: "text" },
      { key: "degree", label: "Degree (−1 if zero)", kind: "integer" },
      {
        key: "coefficients",
        label: "Coefficients (highest power first)",
        kind: "numbers",
      },
      { key: "terms", label: "Non-zero terms", kind: "integer" },
    ],
    example: { first: "2, -3, 0, 5", second: "1, 4" },
    compute: (input) => {
      const result = addPolynomials(
        parsePolynomialInput(s(input, "first")),
        parsePolynomialInput(s(input, "second")),
        -1,
      );
      return {
        result: formatPolynomial(result),
        degree: polynomialDegree(result),
        coefficients: [...result].reverse(),
        terms: polynomialTermCount(result),
      };
    },
  }),

  /* 37 */
  defineCalculator({
    id: "polynomial_multiplication_calculator",
    name: "Polynomial Multiplication Calculator",
    slug: "polynomial-multiplication",
    topic: "mathematics",
    description: "Multiply two polynomials and return the expanded product.",
    keywords: ["multiply polynomials", "FOIL", "polynomial product"],
    formula: {
      id: "algebra.polynomial_multiplication",
      expression: "r(x) = p(x) · q(x) = Σ (p_i · q_j) x^(i + j)",
      variables: "p, q = input polynomials",
      assumptions: ["The product degree must stay at or below 20."],
      source: "Polynomial algebra",
    },
    fields: [
      {
        key: "first",
        label: "First polynomial",
        kind: "text",
        default: "2, -3",
        hint: "Coefficient list from the highest power (2, -3 = 2x − 3) or an expression in x.",
      },
      {
        key: "second",
        label: "Second polynomial",
        kind: "text",
        default: "1, 4",
        hint: "Coefficient list from the highest power or an expression in x.",
      },
    ],
    outputs: [
      { key: "result", label: "Product", kind: "text" },
      { key: "degree", label: "Degree (−1 if zero)", kind: "integer" },
      {
        key: "coefficients",
        label: "Coefficients (highest power first)",
        kind: "numbers",
      },
      { key: "terms", label: "Non-zero terms", kind: "integer" },
    ],
    example: { first: "2, -3", second: "1, 4" },
    compute: (input) => {
      const result = multiplyPolynomials(
        parsePolynomialInput(s(input, "first")),
        parsePolynomialInput(s(input, "second")),
      );
      return {
        result: formatPolynomial(result),
        degree: polynomialDegree(result),
        coefficients: [...result].reverse(),
        terms: polynomialTermCount(result),
      };
    },
  }),

  /* 38 */
  defineCalculator({
    id: "polynomial_division_calculator",
    name: "Polynomial Division Calculator",
    slug: "polynomial-division",
    topic: "mathematics",
    description:
      "Divide one polynomial by another and report the quotient, remainder and identity.",
    keywords: [
      "polynomial long division",
      "quotient remainder",
      "synthetic division",
    ],
    formula: {
      id: "algebra.polynomial_division",
      expression: "p(x) = q(x) · d(x) + r(x), deg r < deg d",
      variables: "p = dividend, d = divisor, q = quotient, r = remainder",
      assumptions: [
        "The divisor must not be the zero polynomial.",
        "Numeric coefficients are used, so a near-zero remainder is cleaned to zero.",
      ],
      source: "Polynomial long division",
    },
    fields: [
      {
        key: "dividend",
        label: "Dividend",
        kind: "text",
        default: "2, -3, 0, 5",
        hint: "Coefficient list from the highest power or an expression in x.",
      },
      {
        key: "divisor",
        label: "Divisor",
        kind: "text",
        default: "1, -2",
        hint: "Coefficient list from the highest power (1, -2 = x − 2) or an expression in x.",
      },
    ],
    outputs: [
      { key: "quotient", label: "Quotient", kind: "text" },
      { key: "remainder", label: "Remainder", kind: "text" },
      { key: "quotientDegree", label: "Quotient degree", kind: "integer" },
      { key: "identity", label: "Division identity", kind: "text" },
    ],
    example: { dividend: "2, -3, 0, 5", divisor: "1, -2" },
    compute: (input) => {
      const dividend = parsePolynomialInput(s(input, "dividend"));
      const divisor = parsePolynomialInput(s(input, "divisor"));
      const { quotient, remainder } = dividePolynomials(dividend, divisor);
      return {
        quotient: formatPolynomial(quotient),
        remainder: formatPolynomial(remainder),
        quotientDegree: polynomialDegree(quotient),
        identity: `${formatPolynomial(dividend)} = (${formatPolynomial(divisor)})(${formatPolynomial(quotient)}) + ${formatPolynomial(remainder)}`,
      };
    },
  }),

  /* 39 */
  defineCalculator({
    id: "polynomial_evaluation_calculator",
    name: "Polynomial Evaluation Calculator",
    slug: "polynomial-evaluation",
    topic: "mathematics",
    description:
      "Evaluate a polynomial at a chosen value of x using Horner's method.",
    keywords: ["evaluate polynomial", "substitute x", "p(2)"],
    formula: {
      id: "algebra.polynomial_evaluation",
      expression:
        "p(x) = a_n x^n + … + a_1 x + a_0, evaluated by Horner's method",
      variables: "x = point of evaluation",
      assumptions: ["The polynomial degree is at most 20."],
      source: "Horner's method",
    },
    fields: [
      {
        key: "polynomial",
        label: "Polynomial",
        kind: "text",
        default: "2, -3, 0, 5",
        hint: "Coefficient list from the highest power (2, -3, 0, 5 = 2x³ − 3x² + 5) or an expression in x.",
      },
      { key: "x", label: "Value of x", kind: "number", default: 2 },
    ],
    outputs: [
      { key: "value", label: "p(x)", kind: "number" },
      { key: "degree", label: "Degree", kind: "integer" },
      { key: "polynomial", label: "Polynomial", kind: "text" },
    ],
    example: { polynomial: "2, -3, 0, 5", x: 2 },
    compute: (input) => {
      const polynomial = parsePolynomialInput(s(input, "polynomial"));
      const x = n(input, "x");
      return {
        value: cleanNumber(evaluatePolynomial(polynomial, x)),
        degree: polynomialDegree(polynomial),
        polynomial: formatPolynomial(polynomial),
      };
    },
  }),

  /* 40 */
  defineCalculator({
    id: "polynomial_factorization_calculator",
    name: "Polynomial Factorization Calculator",
    slug: "polynomial-factorization",
    topic: "mathematics",
    description:
      "Factor an integer-coefficient polynomial into rational linear factors and a remaining factor.",
    keywords: ["factor polynomial", "rational roots", "factor x^3"],
    formula: {
      id: "algebra.polynomial_factorization",
      expression: "p(x) = k · x^m · Π (q x − p) · r(x)",
      variables: "p/q = rational roots, r = remaining factor",
      assumptions: [
        "Coefficients must be integers with magnitude at most 1,000,000.",
        "The factor text is exact over the rationals; the remaining factor may be irreducible.",
      ],
      source: "Rational root theorem; factor theorem",
    },
    fields: [
      {
        key: "polynomial",
        label: "Polynomial",
        kind: "text",
        default: "1, -5, 6",
        hint: "Coefficient list from the highest power (1, -5, 6 = x² − 5x + 6) or an expression in x with integer coefficients.",
      },
    ],
    outputs: [
      { key: "factorization", label: "Factorization", kind: "text" },
      { key: "roots", label: "Real roots", kind: "numbers" },
      { key: "degree", label: "Degree", kind: "integer" },
      {
        key: "leadingCoefficient",
        label: "Leading coefficient",
        kind: "number",
      },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { polynomial: "1, -5, 6" },
    compute: (input) => {
      const factored = factorIntegerPolynomial(
        parsePolynomialInput(s(input, "polynomial")),
      );
      return {
        factorization: factored.factorization,
        roots: factored.roots,
        degree: factored.degree,
        leadingCoefficient: factored.leadingCoefficient,
        note: factored.note,
      };
    },
  }),

  /* 41 */
  defineCalculator({
    id: "simplify_algebraic_expressions",
    name: "Simplify Algebraic Expressions",
    slug: "simplify-algebraic-expressions",
    topic: "mathematics",
    description:
      "Combine like terms in a one-variable polynomial expression and return the simplified form.",
    keywords: [
      "simplify expression",
      "combine like terms",
      "algebra simplifier",
    ],
    formula: {
      id: "algebra.simplify_expression",
      expression: "collect equal powers of x and add their coefficients",
      variables: "x = single variable",
      assumptions: [
        "Only one-variable polynomial expressions in x are supported (no division by expressions, radicals or trigonometry).",
        "Degree is limited to 20.",
      ],
      source: "Polynomial algebra",
    },
    fields: [
      {
        key: "expression",
        label: "Expression",
        kind: "text",
        default: "3x + 2x^2 - x + 4 - 4 + x^2",
        rows: 3,
        hint: "Use x, numbers, + − * ^ and parentheses. Example: 3x + 2x^2 - x + x^2.",
      },
    ],
    outputs: [
      { key: "simplified", label: "Simplified expression", kind: "text" },
      { key: "degree", label: "Degree (−1 if zero)", kind: "integer" },
      { key: "terms", label: "Non-zero terms", kind: "integer" },
      {
        key: "coefficients",
        label: "Coefficients (highest power first)",
        kind: "numbers",
      },
      {
        key: "leadingCoefficient",
        label: "Leading coefficient",
        kind: "number",
      },
    ],
    example: { expression: "3x + 2x^2 - x + 4 - 4 + x^2" },
    compute: (input) => {
      const polynomial = parsePolynomialExpression(s(input, "expression"));
      return {
        simplified: formatPolynomial(polynomial),
        degree: polynomialDegree(polynomial),
        terms: polynomialTermCount(polynomial),
        coefficients: [...polynomial].reverse(),
        leadingCoefficient: polynomial[polynomial.length - 1]!,
      };
    },
  }),

  /* 42 */
  defineCalculator({
    id: "expand_algebraic_expressions",
    name: "Expand Algebraic Expressions",
    slug: "expand-algebraic-expressions",
    topic: "mathematics",
    description:
      "Distribute products and powers of a one-variable polynomial expression.",
    keywords: ["expand expression", "multiply out brackets", "FOIL expansion"],
    formula: {
      id: "algebra.expand_expression",
      expression: "distribute products over sums and apply integer powers",
      variables: "x = single variable",
      assumptions: [
        "Only one-variable polynomial expressions in x are supported.",
        "Degree is limited to 20.",
      ],
      source: "Distributive law",
    },
    fields: [
      {
        key: "expression",
        label: "Expression",
        kind: "text",
        default: "2(x + 3)(x - 1)",
        rows: 3,
        hint: "Use x, numbers, + − * ^ and parentheses, e.g. 2(x + 3)(x - 1) or (x - 2)^3.",
      },
    ],
    outputs: [
      { key: "expanded", label: "Expanded expression", kind: "text" },
      { key: "degree", label: "Degree (−1 if zero)", kind: "integer" },
      { key: "terms", label: "Non-zero terms", kind: "integer" },
      {
        key: "coefficients",
        label: "Coefficients (highest power first)",
        kind: "numbers",
      },
      {
        key: "leadingCoefficient",
        label: "Leading coefficient",
        kind: "number",
      },
    ],
    example: { expression: "2(x + 3)(x - 1)" },
    compute: (input) => {
      const polynomial = parsePolynomialExpression(s(input, "expression"));
      return {
        expanded: formatPolynomial(polynomial),
        degree: polynomialDegree(polynomial),
        terms: polynomialTermCount(polynomial),
        coefficients: [...polynomial].reverse(),
        leadingCoefficient: polynomial[polynomial.length - 1]!,
      };
    },
  }),

  /* 43 */
  defineCalculator({
    id: "two_variable_equation_system_solver",
    name: "Two-Variable Equation System Solver",
    slug: "two-variable-equation-system-solver",
    topic: "mathematics",
    description:
      "Solve a 2×2 linear system by Gaussian elimination with partial pivoting.",
    keywords: ["2x2 system", "solve x and y", "simultaneous equations"],
    formula: {
      id: "algebra.two_variable_system",
      expression: "A · [x, y]ᵀ = b solved by Gaussian elimination",
      variables: "one augmented row per equation: a b | c",
      assumptions: [
        "Exactly two equations with two unknowns.",
        "The coefficient matrix must be non-singular for a unique solution.",
      ],
      source: "Gaussian elimination",
    },
    fields: [
      {
        key: "equations",
        label: "Augmented equations",
        kind: "text",
        default: "1 1 | 3\n1 -1 | 1",
        rows: 3,
        hint: "One equation per line: coefficients | right-hand side, e.g. 2 3 | 8.",
      },
    ],
    outputs: [
      { key: "x", label: "x", kind: "number" },
      { key: "y", label: "y", kind: "number" },
      { key: "determinant", label: "Determinant", kind: "number" },
      { key: "classification", label: "Classification", kind: "text" },
      { key: "solution", label: "Solution", kind: "text" },
    ],
    example: { equations: "1 1 | 3\n1 -1 | 1" },
    compute: (input) => {
      const { solution, determinant } = solveLinearSystem(
        parseAugmentedSystem(s(input, "equations"), 2),
        2,
      );
      const [x, y] = solution.map(cleanNumber) as [number, number];
      return {
        x,
        y,
        determinant: cleanNumber(determinant),
        classification: "Unique solution (independent equations)",
        solution: `x = ${formatValue(x)}, y = ${formatValue(y)}`,
      };
    },
  }),

  /* 44 */
  defineCalculator({
    id: "three_variable_equation_system_solver",
    name: "Three-Variable Equation System Solver",
    slug: "three-variable-equation-system-solver",
    topic: "mathematics",
    description:
      "Solve a 3×3 linear system by Gaussian elimination with partial pivoting.",
    keywords: ["3x3 system", "solve x y z", "three equations"],
    formula: {
      id: "algebra.three_variable_system",
      expression: "A · [x, y, z]ᵀ = b solved by Gaussian elimination",
      variables: "one augmented row per equation: a b c | d",
      assumptions: [
        "Exactly three equations with three unknowns.",
        "The coefficient matrix must be non-singular for a unique solution.",
      ],
      source: "Gaussian elimination",
    },
    fields: [
      {
        key: "equations",
        label: "Augmented equations",
        kind: "text",
        default: "1 1 1 | 6\n2 -1 1 | 3\n1 2 -1 | 2",
        rows: 4,
        hint: "One equation per line: coefficients | right-hand side, e.g. 2 3 1 | 8.",
      },
    ],
    outputs: [
      { key: "x", label: "x", kind: "number" },
      { key: "y", label: "y", kind: "number" },
      { key: "z", label: "z", kind: "number" },
      { key: "determinant", label: "Determinant", kind: "number" },
      { key: "solution", label: "Solution", kind: "text" },
    ],
    example: { equations: "1 1 1 | 6\n2 -1 1 | 3\n1 2 -1 | 2" },
    compute: (input) => {
      const { solution, determinant } = solveLinearSystem(
        parseAugmentedSystem(s(input, "equations"), 3),
        3,
      );
      const [x, y, z] = solution.map(cleanNumber) as [number, number, number];
      return {
        x,
        y,
        z,
        determinant: cleanNumber(determinant),
        solution: `x = ${formatValue(x)}, y = ${formatValue(y)}, z = ${formatValue(z)}`,
      };
    },
  }),

  /* 45 */
  defineCalculator({
    id: "linear_inequality_solver",
    name: "Linear Inequality Solver",
    slug: "linear-inequality-solver",
    topic: "mathematics",
    description:
      "Solve a x + b (relation) c and report the boundary and interval notation.",
    keywords: ["linear inequality", "solve inequality", "interval notation"],
    formula: {
      id: "algebra.linear_inequality",
      expression: "a x + b ⋚ c → x ⋚ (c − b) / a (direction flips when a < 0)",
      variables: "a = coefficient, b = constant, c = right-hand side",
      assumptions: ["a ≠ 0."],
      source: "Elementary algebra",
    },
    fields: [
      { key: "a", label: "Coefficient a", kind: "number", default: 2 },
      { key: "b", label: "Constant b", kind: "number", default: 3 },
      {
        key: "relation",
        label: "Relation",
        kind: "select",
        default: "<",
        options: ["<", "<=", ">", ">="],
      },
      { key: "c", label: "Right-hand side c", kind: "number", default: 7 },
    ],
    outputs: [
      { key: "boundary", label: "Boundary", kind: "number" },
      { key: "solution", label: "Solution", kind: "text" },
      { key: "interval", label: "Interval notation", kind: "text" },
    ],
    example: { a: 2, b: 3, relation: "<", c: 7 },
    compute: (input) => {
      const a = n(input, "a");
      const b = n(input, "b");
      const c = n(input, "c");
      const relation = parseRelation(s(input, "relation"));
      if (a === 0) throw new Error("The coefficient a must not be zero.");
      const boundary = cleanNumber((c - b) / a);
      const effective = a > 0 ? relation : flipRelation(relation);
      const symbol = RELATION_SYMBOL[effective];
      const interval =
        effective === "<"
          ? intervalText(null, false, boundary, false)
          : effective === "<="
            ? intervalText(null, false, boundary, true)
            : effective === ">"
              ? intervalText(boundary, false, null, false)
              : intervalText(boundary, true, null, false);
      return {
        boundary,
        solution: `x ${symbol} ${formatValue(boundary)}`,
        interval,
      };
    },
  }),

  /* 46 */
  defineCalculator({
    id: "quadratic_inequality_solver",
    name: "Quadratic Inequality Solver",
    slug: "quadratic-inequality-solver",
    topic: "mathematics",
    description:
      "Solve a x² + b x + c (relation) 0 using its real roots and interval notation.",
    keywords: ["quadratic inequality", "x^2 inequality", "sign chart"],
    formula: {
      id: "algebra.quadratic_inequality",
      expression:
        "a x² + b x + c ⋚ 0, decided by the sign of a and the real roots",
      variables: "a, b, c = coefficients",
      assumptions: [
        "a ≠ 0.",
        "The sign is analysed exactly for the reported real roots.",
      ],
      source: "Sign analysis of quadratic functions",
    },
    fields: [
      { key: "a", label: "Coefficient a", kind: "number", default: 1 },
      { key: "b", label: "Coefficient b", kind: "number", default: -5 },
      { key: "c", label: "Constant c", kind: "number", default: 6 },
      {
        key: "relation",
        label: "Relation",
        kind: "select",
        default: "<",
        options: ["<", "<=", ">", ">="],
      },
    ],
    outputs: [
      { key: "solution", label: "Solution", kind: "text" },
      { key: "interval", label: "Interval notation", kind: "text" },
      { key: "roots", label: "Real roots", kind: "numbers" },
      { key: "discriminant", label: "Discriminant", kind: "number" },
    ],
    example: { a: 1, b: -5, c: 6, relation: "<" },
    compute: (input) => {
      const result = quadraticInequalitySolution(
        n(input, "a"),
        n(input, "b"),
        n(input, "c"),
        parseRelation(s(input, "relation")),
      );
      return {
        solution: result.solution,
        interval: result.interval,
        roots: result.roots.map(cleanNumber),
        discriminant: cleanNumber(result.discriminant),
      };
    },
  }),

  /* 47 */
  defineCalculator({
    id: "absolute_value_equation_solver",
    name: "Absolute Value Equation Solver",
    slug: "absolute-value-equation-solver",
    topic: "mathematics",
    description: "Solve |a x + b| = c and list every real solution.",
    keywords: ["absolute value equation", "|2x - 4| = 6", "modulus equation"],
    formula: {
      id: "algebra.absolute_value_equation",
      expression: "|a x + b| = c → x = (−b ± c) / a, c ≥ 0",
      variables: "a = coefficient, b = constant, c = right-hand side",
      assumptions: [
        "a ≠ 0.",
        "A negative c has no solution because an absolute value is never negative.",
      ],
      source: "Definition of absolute value",
    },
    fields: [
      { key: "a", label: "Coefficient a", kind: "number", default: 2 },
      { key: "b", label: "Constant b", kind: "number", default: -4 },
      { key: "c", label: "Right-hand side c", kind: "number", default: 6 },
    ],
    outputs: [
      { key: "solutions", label: "Solutions", kind: "numbers" },
      { key: "count", label: "Solution count", kind: "integer" },
      { key: "solution", label: "Solution text", kind: "text" },
    ],
    example: { a: 2, b: -4, c: 6 },
    compute: (input) => {
      const a = n(input, "a");
      const b = n(input, "b");
      const c = n(input, "c");
      if (a === 0) throw new Error("The coefficient a must not be zero.");
      if (c < 0)
        return {
          solutions: [],
          count: 0,
          solution: `No solution: an absolute value cannot equal ${formatValue(c)}.`,
        };
      const solutions = dedupeSorted([(-b + c) / a, (-b - c) / a]).map(
        cleanNumber,
      );
      return {
        solutions,
        count: solutions.length,
        solution: solutions
          .map((value) => `x = ${formatValue(value)}`)
          .join(" or "),
      };
    },
  }),

  /* 48 */
  defineCalculator({
    id: "exponential_equation_solver",
    name: "Exponential Equation Solver",
    slug: "exponential-equation-solver",
    topic: "mathematics",
    description:
      "Solve a · b^x = c for x using logarithms, with domain validation.",
    keywords: ["exponential equation", "solve 2*3^x = 18", "logarithm"],
    formula: {
      id: "algebra.exponential_equation",
      expression: "a · b^x = c → x = ln(c / a) / ln(b)",
      variables: "a = coefficient, b = base, c = right-hand side",
      assumptions: [
        "a ≠ 0, b > 0 and b ≠ 1.",
        "c / a must be positive because b^x is always positive.",
      ],
      source: "Definition of the logarithm as the inverse of exponentiation",
    },
    fields: [
      { key: "a", label: "Coefficient a", kind: "number", default: 2 },
      { key: "b", label: "Base b", kind: "number", default: 3 },
      { key: "c", label: "Right-hand side c", kind: "number", default: 18 },
    ],
    outputs: [
      { key: "solution", label: "Solution x", kind: "number" },
      { key: "equation", label: "Equation", kind: "text" },
      { key: "logForm", label: "Logarithmic form", kind: "text" },
    ],
    example: { a: 2, b: 3, c: 18 },
    compute: (input) => {
      const a = n(input, "a");
      const b = n(input, "b");
      const c = n(input, "c");
      if (a === 0) throw new Error("The coefficient a must not be zero.");
      if (!(b > 0) || b === 1)
        throw new Error("The base b must be positive and not equal to 1.");
      if (c / a <= 0)
        throw new Error(
          "No real solution: b^x is always positive, so c / a must be positive.",
        );
      const solution = cleanNumber(Math.log(c / a) / Math.log(b));
      return {
        solution,
        equation: `${formatValue(a)} × ${formatValue(b)}^x = ${formatValue(c)}`,
        logForm: `x = ln(${formatValue(cleanNumber(c / a))}) / ln(${formatValue(b)})`,
      };
    },
  }),

  /* 49 */
  defineCalculator({
    id: "logarithmic_equation_solver",
    name: "Logarithmic Equation Solver",
    slug: "logarithmic-equation-solver",
    topic: "mathematics",
    description: "Solve log_b(x) = c for x and verify the logarithmic domain.",
    keywords: ["logarithmic equation", "log base 2 of x", "solve log"],
    formula: {
      id: "algebra.logarithmic_equation",
      expression: "log_b(x) = c → x = b^c",
      variables: "b = base, c = right-hand side",
      assumptions: [
        "b > 0 and b ≠ 1.",
        "x must be positive, which b^c always is.",
      ],
      source: "Definition of the logarithm",
    },
    fields: [
      { key: "base", label: "Base b", kind: "number", default: 2 },
      {
        key: "rightSide",
        label: "Right-hand side c",
        kind: "number",
        default: 5,
      },
    ],
    outputs: [
      { key: "solution", label: "Solution x", kind: "number" },
      { key: "equation", label: "Equation", kind: "text" },
      { key: "check", label: "log_b(x)", kind: "number" },
    ],
    example: { base: 2, rightSide: 5 },
    compute: (input) => {
      const base = n(input, "base");
      const rightSide = n(input, "rightSide");
      if (!(base > 0) || base === 1)
        throw new Error("The base b must be positive and not equal to 1.");
      const solution = requireFiniteResult(
        base ** rightSide,
        "The solution b^c",
      );
      if (!(solution > 0))
        throw new Error(
          "The solution b^c underflows to zero; choose a smaller right-hand side.",
        );
      return {
        solution: cleanNumber(solution),
        equation: `log_${formatValue(base)}(x) = ${formatValue(rightSide)}`,
        check: cleanNumber(Math.log(solution) / Math.log(base)),
      };
    },
  }),

  /* 50 */
  defineCalculator({
    id: "arithmetic_sequence_calculator",
    name: "Arithmetic Sequence Calculator",
    slug: "arithmetic-sequence",
    topic: "mathematics",
    description:
      "Find the nth term, formula and first terms of an arithmetic sequence.",
    keywords: ["arithmetic progression", "common difference", "nth term"],
    formula: {
      id: "algebra.arithmetic_sequence",
      expression: "aₙ = a₁ + (n − 1) d",
      variables: "a₁ = first term, d = common difference, n = term index",
      assumptions: ["1 ≤ n ≤ 10,000."],
      source: "Definition of an arithmetic sequence",
    },
    fields: [
      { key: "firstTerm", label: "First term a₁", kind: "number", default: 3 },
      {
        key: "commonDifference",
        label: "Common difference d",
        kind: "number",
        default: 2,
      },
      {
        key: "terms",
        label: "Term index n",
        kind: "number",
        default: 10,
        step: 1,
        min: 1,
        max: MAX_SEQUENCE_TERMS,
      },
    ],
    outputs: [
      { key: "nthTerm", label: "nth term", kind: "number" },
      { key: "formula", label: "Formula", kind: "text" },
      { key: "firstTerms", label: "First terms", kind: "text" },
      { key: "commonDifference", label: "Common difference", kind: "number" },
    ],
    example: { firstTerm: 3, commonDifference: 2, terms: 10 },
    compute: (input) => {
      const firstTerm = n(input, "firstTerm");
      const difference = n(input, "commonDifference");
      const count = sequenceCount(n(input, "terms"));
      return {
        nthTerm: cleanNumber(
          requireFiniteResult(
            firstTerm + (count - 1) * difference,
            "The nth term",
          ),
        ),
        formula:
          difference === 0
            ? `aₙ = ${formatValue(firstTerm)}`
            : `aₙ = ${formatValue(firstTerm)} ${difference < 0 ? "−" : "+"} ${formatValue(Math.abs(difference))}(n − 1)`,
        firstTerms: firstTermsText(
          (index) => firstTerm + index * difference,
          count,
        ),
        commonDifference: difference,
      };
    },
  }),

  /* 51 */
  defineCalculator({
    id: "geometric_sequence_calculator",
    name: "Geometric Sequence Calculator",
    slug: "geometric-sequence",
    topic: "mathematics",
    description:
      "Find the nth term, formula and first terms of a geometric sequence.",
    keywords: ["geometric progression", "common ratio", "nth term"],
    formula: {
      id: "algebra.geometric_sequence",
      expression: "aₙ = a₁ r^(n − 1)",
      variables: "a₁ = first term, r = common ratio, n = term index",
      assumptions: ["1 ≤ n ≤ 10,000.", "Terms must remain finite."],
      source: "Definition of a geometric sequence",
    },
    fields: [
      { key: "firstTerm", label: "First term a₁", kind: "number", default: 2 },
      { key: "ratio", label: "Common ratio r", kind: "number", default: 3 },
      {
        key: "terms",
        label: "Term index n",
        kind: "number",
        default: 5,
        step: 1,
        min: 1,
        max: MAX_SEQUENCE_TERMS,
      },
    ],
    outputs: [
      { key: "nthTerm", label: "nth term", kind: "number" },
      { key: "formula", label: "Formula", kind: "text" },
      { key: "firstTerms", label: "First terms", kind: "text" },
      { key: "ratio", label: "Common ratio", kind: "number" },
    ],
    example: { firstTerm: 2, ratio: 3, terms: 5 },
    compute: (input) => {
      const firstTerm = n(input, "firstTerm");
      const ratio = n(input, "ratio");
      const count = sequenceCount(n(input, "terms"));
      return {
        nthTerm: cleanNumber(
          requireFiniteResult(firstTerm * ratio ** (count - 1), "The nth term"),
        ),
        formula:
          ratio === 1
            ? `aₙ = ${formatValue(firstTerm)}`
            : `aₙ = ${formatValue(firstTerm)} × ${formatValue(ratio)}^(n − 1)`,
        firstTerms: firstTermsText(
          (index) => requireFiniteResult(firstTerm * ratio ** index, "A term"),
          count,
        ),
        ratio,
      };
    },
  }),

  /* 52 */
  defineCalculator({
    id: "arithmetic_series_calculator",
    name: "Arithmetic Series Calculator",
    slug: "arithmetic-series",
    topic: "mathematics",
    description: "Sum the first n terms of an arithmetic sequence.",
    keywords: ["arithmetic series", "sum of progression", "series sum"],
    formula: {
      id: "algebra.arithmetic_series",
      expression: "Sₙ = n (2a₁ + (n − 1) d) / 2",
      variables: "a₁ = first term, d = common difference, n = term count",
      assumptions: ["1 ≤ n ≤ 10,000."],
      source: "Sum of an arithmetic progression",
    },
    fields: [
      { key: "firstTerm", label: "First term a₁", kind: "number", default: 3 },
      {
        key: "commonDifference",
        label: "Common difference d",
        kind: "number",
        default: 2,
      },
      {
        key: "terms",
        label: "Number of terms n",
        kind: "number",
        default: 10,
        step: 1,
        min: 1,
        max: MAX_SEQUENCE_TERMS,
      },
    ],
    outputs: [
      { key: "sum", label: "Sum Sₙ", kind: "number" },
      { key: "nthTerm", label: "Last term", kind: "number" },
      { key: "averageTerm", label: "Average term", kind: "number" },
    ],
    example: { firstTerm: 3, commonDifference: 2, terms: 10 },
    compute: (input) => {
      const firstTerm = n(input, "firstTerm");
      const difference = n(input, "commonDifference");
      const count = sequenceCount(n(input, "terms"));
      const sum = requireFiniteResult(
        (count * (2 * firstTerm + (count - 1) * difference)) / 2,
        "The series sum",
      );
      return {
        sum: cleanNumber(sum),
        nthTerm: cleanNumber(
          requireFiniteResult(
            firstTerm + (count - 1) * difference,
            "The last term",
          ),
        ),
        averageTerm: cleanNumber(sum / count),
      };
    },
  }),

  /* 53 */
  defineCalculator({
    id: "geometric_series_calculator",
    name: "Geometric Series Calculator",
    slug: "geometric-series",
    topic: "mathematics",
    description:
      "Sum the first n terms of a geometric sequence and report convergence of the infinite series.",
    keywords: ["geometric series", "sum of powers", "convergent series"],
    formula: {
      id: "algebra.geometric_series",
      expression: "Sₙ = a₁ (1 − rⁿ) / (1 − r) for r ≠ 1, Sₙ = n a₁ for r = 1",
      variables: "a₁ = first term, r = common ratio, n = term count",
      assumptions: ["1 ≤ n ≤ 10,000.", "The sum must remain finite."],
      source: "Sum of a geometric progression",
    },
    fields: [
      { key: "firstTerm", label: "First term a₁", kind: "number", default: 2 },
      { key: "ratio", label: "Common ratio r", kind: "number", default: 3 },
      {
        key: "terms",
        label: "Number of terms n",
        kind: "number",
        default: 4,
        step: 1,
        min: 1,
        max: MAX_SEQUENCE_TERMS,
      },
    ],
    outputs: [
      { key: "sum", label: "Sum Sₙ", kind: "number" },
      { key: "nthTerm", label: "Last term", kind: "number" },
      { key: "infiniteSum", label: "Infinite series", kind: "text" },
    ],
    example: { firstTerm: 2, ratio: 3, terms: 4 },
    compute: (input) => {
      const firstTerm = n(input, "firstTerm");
      const ratio = n(input, "ratio");
      const count = sequenceCount(n(input, "terms"));
      const power =
        ratio === 1 ? 1 : requireFiniteResult(ratio ** count, "r^n");
      const sum =
        ratio === 1
          ? requireFiniteResult(count * firstTerm, "The series sum")
          : requireFiniteResult(
              (firstTerm * (power - 1)) / (ratio - 1),
              "The series sum",
            );
      return {
        sum: cleanNumber(sum),
        nthTerm: cleanNumber(
          requireFiniteResult(
            firstTerm * ratio ** (count - 1),
            "The last term",
          ),
        ),
        infiniteSum:
          Math.abs(ratio) < 1
            ? `Converges to ${formatValue(cleanNumber(firstTerm / (1 - ratio)))}`
            : "Diverges (|r| ≥ 1)",
      };
    },
  }),

  /* 54 */
  defineCalculator({
    id: "fibonacci_sequence_calculator",
    name: "Fibonacci Sequence Calculator",
    slug: "fibonacci-sequence",
    topic: "mathematics",
    description:
      "Return the nth Fibonacci number, its predecessor and the golden-ratio ratio.",
    keywords: ["fibonacci", "golden ratio", "F(10)"],
    formula: {
      id: "algebra.fibonacci_sequence",
      expression: "F₁ = F₂ = 1, Fₙ = Fₙ₋₁ + Fₙ₋₂",
      variables: "n = term index",
      assumptions: [
        "2 ≤ n ≤ 1474 so the value stays a finite double-precision number.",
      ],
      source: "Definition of the Fibonacci sequence",
    },
    fields: [
      {
        key: "terms",
        label: "Term index n",
        kind: "number",
        default: 10,
        step: 1,
        min: 2,
        max: 1474,
        hint: "F(1) = F(2) = 1; values stay finite up to n = 1474.",
      },
    ],
    outputs: [
      { key: "value", label: "F(n)", kind: "number" },
      { key: "previous", label: "F(n − 1)", kind: "number" },
      { key: "ratio", label: "F(n) / F(n − 1)", kind: "number" },
      { key: "firstTerms", label: "First terms", kind: "text" },
    ],
    example: { terms: 10 },
    compute: (input) => {
      const count = wholeNumberInRange(
        n(input, "terms"),
        2,
        1474,
        "The term index",
      );
      let previous = 0;
      let current = 1;
      for (let index = 1; index < count; index++) {
        const next = previous + current;
        previous = current;
        current = next;
      }
      const shown: string[] = [];
      let first = 1;
      let second = 1;
      for (let index = 0; index < Math.min(count, 10); index++) {
        shown.push(formatValue(first));
        const next = first + second;
        first = second;
        second = next;
      }
      return {
        value: requireFiniteResult(current, "F(n)"),
        previous,
        ratio: cleanNumber(current / previous),
        firstTerms: `${shown.join(", ")}${count > 10 ? ", …" : ""}`,
      };
    },
  }),

  /* 55 */
  defineCalculator({
    id: "binomial_expansion_calculator",
    name: "Binomial Expansion Calculator",
    slug: "binomial-expansion",
    topic: "mathematics",
    description:
      "Expand (a x + b)ⁿ with the binomial theorem and list its coefficients.",
    keywords: ["binomial theorem", "Pascal triangle", "(x+1)^4"],
    formula: {
      id: "algebra.binomial_expansion",
      expression: "(a x + b)ⁿ = Σ C(n, k) (a x)^k b^(n − k)",
      variables:
        "a = coefficient of x, b = constant, n = non-negative integer exponent",
      assumptions: ["0 ≤ n ≤ 50.", "All coefficients must remain finite."],
      source: "Binomial theorem",
    },
    fields: [
      { key: "a", label: "Coefficient of x (a)", kind: "number", default: 1 },
      { key: "b", label: "Constant term (b)", kind: "number", default: 1 },
      {
        key: "exponent",
        label: "Exponent n",
        kind: "number",
        default: 4,
        step: 1,
        min: 0,
        max: 50,
      },
    ],
    outputs: [
      { key: "expansion", label: "Expansion", kind: "text" },
      {
        key: "coefficients",
        label: "Coefficients (highest power first)",
        kind: "numbers",
      },
      { key: "termCount", label: "Non-zero terms", kind: "integer" },
      {
        key: "largestCoefficient",
        label: "Largest coefficient",
        kind: "number",
      },
    ],
    example: { a: 1, b: 1, exponent: 4 },
    compute: (input) => {
      const a = n(input, "a");
      const b = n(input, "b");
      const exponent = wholeNumberInRange(
        n(input, "exponent"),
        0,
        50,
        "The exponent",
      );
      const ascending = new Array<number>(exponent + 1).fill(0);
      for (let power = 0; power <= exponent; power++) {
        const coefficient =
          combinations(exponent, power) * a ** power * b ** (exponent - power);
        if (!Number.isFinite(coefficient))
          throw new Error(
            "The expansion coefficients overflow; use smaller values.",
          );
        ascending[power] = coefficient;
      }
      const polynomial = trimCoefficients(ascending);
      return {
        expansion: formatPolynomial(polynomial),
        coefficients: [...polynomial].reverse(),
        termCount: polynomialTermCount(polynomial),
        largestCoefficient: Math.max(...polynomial),
      };
    },
  }),

  /* 56 */
  defineCalculator({
    id: "completing_the_square_calculator",
    name: "Completing the Square Calculator",
    slug: "completing-the-square",
    topic: "mathematics",
    description:
      "Rewrite a x² + b x + c in vertex form a(x − h)² + k and report the vertex.",
    keywords: ["complete the square", "vertex form", "h and k"],
    formula: {
      id: "algebra.completing_the_square",
      expression:
        "a x² + b x + c = a(x − h)² + k, h = −b/(2a), k = c − b²/(4a)",
      variables: "a, b, c = coefficients",
      assumptions: ["a ≠ 0."],
      source: "Completing the square",
    },
    fields: [
      { key: "a", label: "Coefficient a", kind: "number", default: 1 },
      { key: "b", label: "Coefficient b", kind: "number", default: -6 },
      { key: "c", label: "Constant c", kind: "number", default: 5 },
    ],
    outputs: [
      { key: "vertexForm", label: "Vertex form", kind: "text" },
      { key: "h", label: "h", kind: "number" },
      { key: "k", label: "k", kind: "number" },
      { key: "vertex", label: "Vertex", kind: "text" },
      { key: "discriminant", label: "Discriminant", kind: "number" },
    ],
    example: { a: 1, b: -6, c: 5 },
    compute: (input) => {
      const a = n(input, "a");
      const b = n(input, "b");
      const c = n(input, "c");
      if (a === 0) throw new Error("The coefficient a must not be zero.");
      const h = cleanNumber(-b / (2 * a));
      const k = cleanNumber(c - (b * b) / (4 * a));
      return {
        vertexForm: formatVertexForm(a, h, k),
        h,
        k,
        vertex: `(${formatValue(h)}, ${formatValue(k)})`,
        discriminant: cleanNumber(b * b - 4 * a * c),
      };
    },
  }),

  /* 57 */
  defineCalculator({
    id: "slope_intercept_form_calculator",
    name: "Slope-Intercept Form Calculator",
    slug: "slope-intercept-form",
    topic: "mathematics",
    description:
      "Find the slope, y-intercept and y = m x + b equation through two points.",
    keywords: ["slope intercept", "y = mx + b", "line from two points"],
    formula: {
      id: "algebra.slope_intercept",
      expression: "m = (y₂ − y₁) / (x₂ − x₁), b = y₁ − m x₁",
      variables: "(x₁, y₁), (x₂, y₂) = two points on the line",
      assumptions: [
        "The points must have different x-coordinates (no vertical line).",
      ],
      source: "Analytic geometry of lines",
    },
    fields: [
      { key: "x1", label: "x₁", kind: "number", default: 1 },
      { key: "y1", label: "y₁", kind: "number", default: 2 },
      { key: "x2", label: "x₂", kind: "number", default: 3 },
      { key: "y2", label: "y₂", kind: "number", default: 6 },
    ],
    outputs: [
      { key: "slope", label: "Slope m", kind: "number" },
      { key: "intercept", label: "y-intercept b", kind: "number" },
      { key: "equation", label: "Slope-intercept form", kind: "text" },
      { key: "standardForm", label: "Standard form", kind: "text" },
    ],
    example: { x1: 1, y1: 2, x2: 3, y2: 6 },
    compute: (input) => {
      const x1 = n(input, "x1");
      const y1 = n(input, "y1");
      const x2 = n(input, "x2");
      const y2 = n(input, "y2");
      if (x1 === x2)
        throw new Error(
          "The line through these points is vertical; its slope is undefined, so it has no slope-intercept form.",
        );
      const rawSlope = (y2 - y1) / (x2 - x1);
      const rawIntercept = y1 - rawSlope * x1;
      const slope = cleanNumber(rawSlope);
      const intercept = cleanNumber(rawIntercept);
      return {
        slope,
        intercept,
        equation: formatLinearEquation(slope, intercept),
        standardForm: formatStandardForm(slope, intercept),
      };
    },
  }),

  /* 58 */
  defineCalculator({
    id: "point_slope_form_calculator",
    name: "Point-Slope Form Calculator",
    slug: "point-slope-form",
    topic: "mathematics",
    description:
      "Write the point-slope equation through a point with a given slope, plus its slope-intercept form.",
    keywords: ["point slope", "y - y1 = m(x - x1)", "line equation"],
    formula: {
      id: "algebra.point_slope",
      expression: "y − y₁ = m(x − x₁)",
      variables: "m = slope, (x₁, y₁) = point on the line",
      source: "Analytic geometry of lines",
    },
    fields: [
      { key: "x1", label: "x₁", kind: "number", default: 2 },
      { key: "y1", label: "y₁", kind: "number", default: 3 },
      { key: "slope", label: "Slope m", kind: "number", default: 4 },
    ],
    outputs: [
      { key: "pointSlope", label: "Point-slope form", kind: "text" },
      { key: "slopeIntercept", label: "Slope-intercept form", kind: "text" },
      { key: "slope", label: "Slope", kind: "number" },
      { key: "intercept", label: "y-intercept", kind: "number" },
    ],
    example: { x1: 2, y1: 3, slope: 4 },
    compute: (input) => {
      const x1 = n(input, "x1");
      const y1 = n(input, "y1");
      const slope = n(input, "slope");
      const intercept = cleanNumber(y1 - slope * x1);
      return {
        pointSlope: formatPointSlope(slope, x1, y1),
        slopeIntercept: formatLinearEquation(slope, intercept),
        slope,
        intercept,
      };
    },
  }),

  /* 59 */
  defineCalculator({
    id: "function_evaluation_calculator",
    name: "Function Evaluation Calculator",
    slug: "function-evaluation",
    topic: "mathematics",
    description:
      "Evaluate a function expression at a value of x with the safe expression parser.",
    keywords: ["evaluate function", "f(2)", "plug in x"],
    formula: {
      id: "algebra.function_evaluation",
      expression: "f(x) = expression evaluated at x",
      variables: "x = input value",
      assumptions: [
        "Allowed functions: sqrt, abs, round, floor, ceil, ln, log, exp, sin, cos, tan, asin, acos, atan, min, max, pow.",
        "Use * for multiplication and ^ for powers; the variable is x.",
      ],
      source: "Standard function notation",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x)",
        kind: "text",
        default: "x^2 + 3*x - 4",
        rows: 3,
        hint: "Use * for multiplication, ^ for powers and x as the variable. Functions such as sqrt() and sin() are accepted.",
      },
      { key: "x", label: "Value of x", kind: "number", default: 2 },
    ],
    outputs: [
      { key: "result", label: "f(x)", kind: "number" },
      { key: "decimal", label: "Rounded value", kind: "text" },
      { key: "functions", label: "Functions used", kind: "text" },
      { key: "variables", label: "Variables used", kind: "text" },
    ],
    example: { expression: "x^2 + 3*x - 4", x: 2 },
    compute: (input) => {
      const evaluated = evaluateExpression(s(input, "expression"), {
        variables: { x: n(input, "x") },
      });
      return {
        result: cleanNumber(evaluated.value),
        decimal: evaluated.decimal,
        functions: evaluated.functions.length
          ? evaluated.functions.join(", ")
          : "none",
        variables: evaluated.variables.length
          ? evaluated.variables.join(", ")
          : "none",
      };
    },
  }),

  /* 60 */
  defineCalculator({
    id: "function_composition_calculator",
    name: "Function Composition Calculator",
    slug: "function-composition",
    topic: "mathematics",
    description:
      "Evaluate f(g(x)) at a value of x given both function expressions.",
    keywords: ["function composition", "f(g(x))", "composite function"],
    formula: {
      id: "algebra.function_composition",
      expression: "(f ∘ g)(x) = f(g(x))",
      variables: "f, g = function expressions in x, x = input value",
      assumptions: [
        "Allowed functions: sqrt, abs, round, floor, ceil, ln, log, exp, sin, cos, tan, asin, acos, atan, min, max, pow.",
        "The output of g must lie in the domain of f.",
      ],
      source: "Definition of function composition",
    },
    fields: [
      {
        key: "f",
        label: "Outer function f(x)",
        kind: "text",
        default: "x^2",
        rows: 2,
        hint: "Use * for multiplication and ^ for powers; x is the variable.",
      },
      {
        key: "g",
        label: "Inner function g(x)",
        kind: "text",
        default: "x + 1",
        rows: 2,
        hint: "Use * for multiplication and ^ for powers; x is the variable.",
      },
      { key: "x", label: "Value of x", kind: "number", default: 2 },
    ],
    outputs: [
      { key: "innerValue", label: "g(x)", kind: "number" },
      { key: "result", label: "f(g(x))", kind: "number" },
      { key: "steps", label: "Steps", kind: "text" },
    ],
    example: { f: "x^2", g: "x + 1", x: 2 },
    compute: (input) => {
      const x = n(input, "x");
      const inner = evaluateExpression(s(input, "g"), { variables: { x } });
      const outer = evaluateExpression(s(input, "f"), {
        variables: { x: inner.value },
      });
      const innerValue = cleanNumber(inner.value);
      const result = cleanNumber(outer.value);
      return {
        innerValue,
        result,
        steps: `g(${formatValue(x)}) = ${formatValue(innerValue)}; f(${formatValue(innerValue)}) = ${formatValue(result)}`,
      };
    },
  }),
];
