import { evaluateExpression } from "../index.ts";
import {
  assertPositive,
  assertRange,
  defineCalculator,
  inputInteger,
  inputNumber,
  inputString,
  type CalculatorSpec,
} from "../core/spec.ts";
import { formatNumber } from "../core/precision.ts";
import { gcd } from "../core/math.ts";

/* ----------------------------- shared helpers ----------------------------- */

function valueAt(
  expression: string,
  variables: Record<string, number>,
): number {
  return evaluateExpression(expression, { variables }).value;
}

/** Run a numeric probe and turn domain errors into "no value here". */
function attempt(probe: () => number): number | null {
  try {
    const value = probe();
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

function formatValue(value: number, significant = 8): string {
  return formatNumber(value, { maxSignificant: significant });
}

/* --------------------------- numeric differentiation --------------------------- */

function centralDifference(
  f: (x: number) => number,
  x: number,
  h: number,
): number {
  return (f(x + h) - f(x - h)) / (2 * h);
}

/** Central difference with one Richardson extrapolation step. */
function firstDerivative(f: (x: number) => number, x: number): number {
  const h = 1e-4 * Math.max(1, Math.abs(x));
  const coarse = centralDifference(f, x, h);
  const fine = centralDifference(f, x, h / 2);
  const result = (4 * fine - coarse) / 3;
  if (!Number.isFinite(result))
    throw new Error(`The derivative is not finite at x = ${formatValue(x)}.`);
  return result;
}

/** Second central difference with one Richardson extrapolation step. */
function secondDerivative(f: (x: number) => number, x: number): number {
  const h = 1e-3 * Math.max(1, Math.abs(x));
  const second = (step: number) =>
    (f(x + step) - 2 * f(x) + f(x - step)) / (step * step);
  const coarse = second(h);
  const fine = second(h / 2);
  const result = (4 * fine - coarse) / 3;
  if (!Number.isFinite(result))
    throw new Error(
      `The second derivative is not finite at x = ${formatValue(x)}.`,
    );
  return result;
}

function numericPartial(
  expression: string,
  variableName: string,
  point: Record<string, number>,
): number {
  const position = point[variableName];
  if (position === undefined)
    throw new Error(`The point must include a value for ${variableName}.`);
  const f = (value: number) =>
    valueAt(expression, { ...point, [variableName]: value });
  return firstDerivative(f, position);
}

/* --------------------------------- quadrature --------------------------------- */

type QuadratureResult = { value: number; error: number; evaluations: number };

function sample(f: (x: number) => number, x: number): number {
  const value = f(x);
  if (!Number.isFinite(value))
    throw new Error(`The function is not finite at x = ${formatValue(x)}.`);
  return value;
}

/** Adaptive Simpson quadrature with a bounded evaluation budget. */
function adaptiveSimpson(
  f: (x: number) => number,
  a: number,
  b: number,
  tolerance = 1e-10,
): QuadratureResult {
  if (!Number.isFinite(a) || !Number.isFinite(b))
    throw new Error("The integration bounds must be finite.");
  if (a === b) return { value: 0, error: 0, evaluations: 0 };
  let evaluations = 0;
  const evaluate = (x: number) => {
    evaluations++;
    if (evaluations > 20000)
      throw new Error(
        "The integral did not converge within the evaluation budget; check for a singularity in the interval.",
      );
    return sample(f, x);
  };
  const simpson = (
    left: number,
    right: number,
    fLeft: number,
    fMiddle: number,
    fRight: number,
  ) => ((right - left) / 6) * (fLeft + 4 * fMiddle + fRight);
  const fA = evaluate(a);
  const fB = evaluate(b);
  const middle = (a + b) / 2;
  const fMiddle = evaluate(middle);
  const whole = simpson(a, b, fA, fMiddle, fB);
  let error = 0;
  const refine = (
    left: number,
    right: number,
    fLeft: number,
    fMid: number,
    fRight: number,
    estimate: number,
    toleranceAtLevel: number,
    depth: number,
  ): number => {
    const center = (left + right) / 2;
    const leftCenter = (left + center) / 2;
    const rightCenter = (center + right) / 2;
    const fLeftCenter = evaluate(leftCenter);
    const fRightCenter = evaluate(rightCenter);
    const leftValue = simpson(left, center, fLeft, fLeftCenter, fMid);
    const rightValue = simpson(center, right, fMid, fRightCenter, fRight);
    const delta = leftValue + rightValue - estimate;
    if (depth <= 0 || Math.abs(delta) <= 15 * toleranceAtLevel) {
      error += Math.abs(delta) / 15;
      return leftValue + rightValue + delta / 15;
    }
    return (
      refine(
        left,
        center,
        fLeft,
        fLeftCenter,
        fMid,
        leftValue,
        toleranceAtLevel / 2,
        depth - 1,
      ) +
      refine(
        center,
        right,
        fMid,
        fRightCenter,
        fRight,
        rightValue,
        toleranceAtLevel / 2,
        depth - 1,
      )
    );
  };
  const value = refine(a, b, fA, fMiddle, fB, whole, tolerance, 20);
  if (!Number.isFinite(value))
    throw new Error("The integral did not produce a finite value.");
  return { value, error, evaluations };
}

type QuadratureMethod = "trapezoid" | "midpoint" | "simpson";

function compositeQuadrature(
  f: (x: number) => number,
  a: number,
  b: number,
  intervals: number,
  method: QuadratureMethod,
): number {
  if (!Number.isInteger(intervals) || intervals < 1)
    throw new Error(
      "The number of intervals must be a whole number of at least 1.",
    );
  if (method === "simpson" && intervals % 2 !== 0)
    throw new Error("Simpson's rule needs an even number of intervals.");
  const h = (b - a) / intervals;
  if (method === "trapezoid") {
    let total = (sample(f, a) + sample(f, b)) / 2;
    for (let index = 1; index < intervals; index++)
      total += sample(f, a + index * h);
    return total * h;
  }
  if (method === "midpoint") {
    let total = 0;
    for (let index = 0; index < intervals; index++)
      total += sample(f, a + (index + 0.5) * h);
    return total * h;
  }
  let total = sample(f, a) + sample(f, b);
  for (let index = 1; index < intervals; index++)
    total += sample(f, a + index * h) * (index % 2 === 0 ? 2 : 4);
  return (h / 3) * total;
}

/** Romberg integration (Richardson extrapolation of the trapezoidal rule). */
function rombergIntegration(
  f: (x: number) => number,
  a: number,
  b: number,
  levels: number,
): { value: number; error: number } {
  if (!Number.isInteger(levels) || levels < 2)
    throw new Error("Romberg integration needs at least 2 levels.");
  if (levels > 12) throw new Error("At most 12 Romberg levels are supported.");
  const table: number[][] = [];
  let h = b - a;
  table.push([(h / 2) * (sample(f, a) + sample(f, b))]);
  for (let level = 1; level < levels; level++) {
    h /= 2;
    let total = 0;
    const count = 2 ** (level - 1);
    for (let index = 1; index <= count; index++)
      total += sample(f, a + (2 * index - 1) * h);
    const row: number[] = [table[level - 1]![0]! / 2 + h * total];
    for (let order = 1; order <= level; order++) {
      const factor = 4 ** order;
      row[order] =
        row[order - 1]! +
        (row[order - 1]! - table[level - 1]![order - 1]!) / (factor - 1);
    }
    table.push(row);
  }
  const last = table[levels - 1]!;
  return {
    value: last[levels - 1]!,
    error: Math.abs(last[levels - 1]! - last[levels - 2]!),
  };
}

/* ------------------------- bounded symbolic engine ------------------------- */

type SymExpr =
  | { kind: "number"; value: number }
  | { kind: "variable"; name: string }
  | { kind: "negate"; arg: SymExpr }
  | {
      kind: "binary";
      op: "+" | "-" | "*" | "/" | "^";
      left: SymExpr;
      right: SymExpr;
    }
  | {
      kind: "call";
      name: "sin" | "cos" | "exp" | "ln" | "sqrt" | "abs";
      arg: SymExpr;
    };

const symNumber = (value: number): SymExpr => ({ kind: "number", value });
const symVariable = (name: string): SymExpr => ({ kind: "variable", name });
const symNegate = (arg: SymExpr): SymExpr => ({ kind: "negate", arg });
const symBinary = (
  op: "+" | "-" | "*" | "/" | "^",
  left: SymExpr,
  right: SymExpr,
): SymExpr => ({ kind: "binary", op, left, right });

type SymToken =
  | { type: "number"; value: number }
  | { type: "identifier"; value: string }
  | { type: "operator"; value: string }
  | { type: "lparen" }
  | { type: "rparen" }
  | { type: "comma" };

const SYM_FUNCTIONS = new Set(["sin", "cos", "exp", "ln", "sqrt", "abs"]);
const SYM_CONSTANTS: Record<string, number> = { pi: Math.PI, e: Math.E };

function tokenizeSym(expression: string): SymToken[] {
  if (expression.length > 256)
    throw new Error("The expression is too long (256 characters maximum).");
  const tokens: SymToken[] = [];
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
      tokens.push({ type: "number", value: Number(numberMatch[0]) });
      index += numberMatch[0].length;
      continue;
    }
    if (/[A-Za-z_]/.test(char)) {
      const match = /^[A-Za-z_][A-Za-z0-9_]*/.exec(expression.slice(index))!;
      tokens.push({ type: "identifier", value: match[0] });
      index += match[0].length;
      continue;
    }
    if ("+-*/^".includes(char)) {
      tokens.push({ type: "operator", value: char });
      index++;
      continue;
    }
    if (char === "(") {
      tokens.push({ type: "lparen" });
      index++;
      continue;
    }
    if (char === ")") {
      tokens.push({ type: "rparen" });
      index++;
      continue;
    }
    if (char === ",") {
      tokens.push({ type: "comma" });
      index++;
      continue;
    }
    throw new Error(`Unexpected character “${char}” in the expression.`);
  }
  if (tokens.length === 0) throw new Error("The expression is empty.");
  if (tokens.length > 256)
    throw new Error("The expression has too many tokens.");
  return tokens;
}

function parseSymbolic(expression: string): SymExpr {
  const tokens = tokenizeSym(expression);
  let index = 0;

  function peek(): SymToken | undefined {
    return tokens[index];
  }

  function parseAdditive(): SymExpr {
    let left = parseMultiplicative();
    for (;;) {
      const token = peek();
      if (
        token?.type !== "operator" ||
        (token.value !== "+" && token.value !== "-")
      )
        break;
      index++;
      left = symBinary(token.value, left, parseMultiplicative());
    }
    return left;
  }

  function parseMultiplicative(): SymExpr {
    let left = parseUnary();
    for (;;) {
      const token = peek();
      if (
        token?.type !== "operator" ||
        (token.value !== "*" && token.value !== "/")
      )
        break;
      index++;
      left = symBinary(token.value, left, parseUnary());
    }
    return left;
  }

  function parseUnary(): SymExpr {
    const token = peek();
    if (
      token?.type === "operator" &&
      (token.value === "+" || token.value === "-")
    ) {
      index++;
      const operand = parseUnary();
      return token.value === "-" ? symNegate(operand) : operand;
    }
    return parsePower();
  }

  function parsePower(): SymExpr {
    const base = parsePrimary();
    const token = peek();
    if (token?.type === "operator" && token.value === "^") {
      index++;
      return symBinary("^", base, parseUnary());
    }
    return base;
  }

  function parsePrimary(): SymExpr {
    const token = peek();
    if (!token) throw new Error("Unexpected end of the expression.");
    index++;
    if (token.type === "number") return symNumber(token.value);
    if (token.type === "lparen") {
      const inner = parseAdditive();
      if (peek()?.type !== "rparen")
        throw new Error("Missing closing parenthesis.");
      index++;
      return inner;
    }
    if (token.type === "identifier") {
      const name = token.value.toLowerCase();
      if (peek()?.type === "lparen") {
        if (!SYM_FUNCTIONS.has(name))
          throw new Error(
            `Unknown function “${token.value}” in the symbolic engine.`,
          );
        index++;
        const arg = parseAdditive();
        if (peek()?.type !== "rparen")
          throw new Error("Expected a closing parenthesis.");
        index++;
        return {
          kind: "call",
          name: name as "sin" | "cos" | "exp" | "ln" | "sqrt" | "abs",
          arg,
        };
      }
      if (name in SYM_CONSTANTS) return symNumber(SYM_CONSTANTS[name]!);
      return symVariable(token.value);
    }
    throw new Error("Unexpected token in the expression.");
  }

  const result = parseAdditive();
  if (index < tokens.length)
    throw new Error("Unexpected trailing input in the expression.");
  return result;
}

function simplify(expr: SymExpr): SymExpr {
  if (expr.kind === "number" || expr.kind === "variable") return expr;
  if (expr.kind === "negate") {
    const arg = simplify(expr.arg);
    if (arg.kind === "number") return symNumber(-arg.value);
    if (arg.kind === "negate") return arg.arg;
    return symNegate(arg);
  }
  if (expr.kind === "call") {
    const arg = simplify(expr.arg);
    if (arg.kind === "number") {
      const value =
        expr.name === "sin"
          ? Math.sin(arg.value)
          : expr.name === "cos"
            ? Math.cos(arg.value)
            : expr.name === "exp"
              ? Math.exp(arg.value)
              : expr.name === "ln"
                ? arg.value > 0
                  ? Math.log(arg.value)
                  : Number.NaN
                : expr.name === "sqrt"
                  ? arg.value >= 0
                    ? Math.sqrt(arg.value)
                    : Number.NaN
                  : Math.abs(arg.value);
      if (Number.isFinite(value)) return symNumber(value);
    }
    return { kind: "call", name: expr.name, arg };
  }
  const left = simplify(expr.left);
  const right = simplify(expr.right);
  if (expr.op === "+") {
    if (left.kind === "number" && right.kind === "number")
      return symNumber(left.value + right.value);
    if (left.kind === "number" && left.value === 0) return right;
    if (right.kind === "number" && right.value === 0) return left;
    return symBinary("+", left, right);
  }
  if (expr.op === "-") {
    if (left.kind === "number" && right.kind === "number")
      return symNumber(left.value - right.value);
    if (right.kind === "number" && right.value === 0) return left;
    if (left.kind === "number" && left.value === 0)
      return simplify(symNegate(right));
    return symBinary("-", left, right);
  }
  if (expr.op === "*") {
    if (left.kind === "number" && right.kind === "number")
      return symNumber(left.value * right.value);
    if (
      (left.kind === "number" && left.value === 0) ||
      (right.kind === "number" && right.value === 0)
    )
      return symNumber(0);
    if (left.kind === "number" && left.value === 1) return right;
    if (right.kind === "number" && right.value === 1) return left;
    if (right.kind === "binary" && right.op === "/")
      return simplify(
        symBinary("/", symBinary("*", left, right.left), right.right),
      );
    if (
      left.kind === "number" &&
      right.kind === "binary" &&
      right.op === "*" &&
      right.left.kind === "number"
    )
      return simplify(
        symBinary("*", symNumber(left.value * right.left.value), right.right),
      );
    return symBinary("*", left, right);
  }
  if (expr.op === "/") {
    if (right.kind === "number" && right.value === 0)
      throw new Error("The symbolic expression divides by zero.");
    if (right.kind === "number" && right.value === 1) return left;
    if (right.kind === "number" && right.value === -1)
      return simplify(symNegate(left));
    if (
      left.kind === "number" &&
      right.kind === "number" &&
      left.value % right.value === 0
    )
      return symNumber(left.value / right.value);
    if (
      left.kind === "number" &&
      right.kind === "number" &&
      Number.isInteger(left.value) &&
      Number.isInteger(right.value)
    ) {
      const divisor = gcd(left.value, right.value) || 1;
      let numerator = left.value / divisor;
      let denominator = right.value / divisor;
      if (denominator < 0) {
        numerator = -numerator;
        denominator = -denominator;
      }
      if (denominator === 1) return symNumber(numerator);
      if (divisor > 1)
        return symBinary("/", symNumber(numerator), symNumber(denominator));
    }
    if (
      right.kind === "number" &&
      left.kind === "binary" &&
      left.op === "*" &&
      left.left.kind === "number"
    )
      return simplify(
        symBinary("*", symNumber(left.left.value / right.value), left.right),
      );
    if (
      right.kind === "number" &&
      left.kind === "binary" &&
      left.op === "*" &&
      left.right.kind === "number"
    )
      return simplify(
        symBinary("*", symNumber(left.right.value / right.value), left.left),
      );
    return symBinary("/", left, right);
  }
  if (right.kind === "number" && right.value === 1) return left;
  if (right.kind === "number" && right.value === 0) return symNumber(1);
  if (
    left.kind === "number" &&
    right.kind === "number" &&
    Number.isInteger(right.value)
  ) {
    const value = left.value ** right.value;
    if (Number.isFinite(value)) return symNumber(value);
  }
  return symBinary("^", left, right);
}

function symPrecedence(expr: SymExpr): number {
  if (expr.kind === "binary")
    return expr.op === "+" || expr.op === "-"
      ? 1
      : expr.op === "*" || expr.op === "/"
        ? 2
        : 3;
  if (expr.kind === "negate") return 4;
  return 5;
}

function formatSym(expr: SymExpr): string {
  switch (expr.kind) {
    case "number":
      return formatNumber(expr.value, { maxSignificant: 12 });
    case "variable":
      return expr.name;
    case "negate": {
      const inner = formatSym(expr.arg);
      return expr.arg.kind === "binary" || expr.arg.kind === "negate"
        ? `-(${inner})`
        : `-${inner}`;
    }
    case "call":
      return `${expr.name}(${formatSym(expr.arg)})`;
    case "binary": {
      const precedence =
        expr.op === "+" || expr.op === "-"
          ? 1
          : expr.op === "*" || expr.op === "/"
            ? 2
            : 3;
      const left = formatSym(expr.left);
      const right = formatSym(expr.right);
      const leftText =
        expr.left.kind === "binary" && symPrecedence(expr.left) < precedence
          ? `(${left})`
          : left;
      const rightText =
        expr.right.kind === "binary" &&
        (symPrecedence(expr.right) < precedence ||
          ((expr.op === "-" || expr.op === "/") &&
            symPrecedence(expr.right) === precedence))
          ? `(${right})`
          : right;
      if (expr.op === "^") return `${leftText}^${rightText}`;
      return `${leftText} ${expr.op} ${rightText}`;
    }
  }
}

function dependsOn(expr: SymExpr, variableName: string): boolean {
  switch (expr.kind) {
    case "number":
      return false;
    case "variable":
      return expr.name === variableName;
    case "negate":
      return dependsOn(expr.arg, variableName);
    case "call":
      return dependsOn(expr.arg, variableName);
    case "binary":
      return (
        dependsOn(expr.left, variableName) ||
        dependsOn(expr.right, variableName)
      );
  }
}

function hasAnyVariable(expr: SymExpr): boolean {
  switch (expr.kind) {
    case "number":
      return false;
    case "variable":
      return true;
    case "negate":
      return hasAnyVariable(expr.arg);
    case "call":
      return hasAnyVariable(expr.arg);
    case "binary":
      return hasAnyVariable(expr.left) || hasAnyVariable(expr.right);
  }
}

function evaluateSym(expr: SymExpr, variables: Record<string, number>): number {
  switch (expr.kind) {
    case "number":
      return expr.value;
    case "variable": {
      const value = variables[expr.name];
      if (value === undefined)
        throw new Error(`Unknown variable “${expr.name}”.`);
      return value;
    }
    case "negate":
      return -evaluateSym(expr.arg, variables);
    case "call": {
      const value = evaluateSym(expr.arg, variables);
      switch (expr.name) {
        case "sin":
          return Math.sin(value);
        case "cos":
          return Math.cos(value);
        case "exp":
          return Math.exp(value);
        case "ln":
          if (value <= 0) throw new Error("ln() needs a positive argument.");
          return Math.log(value);
        case "sqrt":
          if (value < 0)
            throw new Error("sqrt() needs a non-negative argument.");
          return Math.sqrt(value);
        case "abs":
          return Math.abs(value);
      }
      throw new Error("Unsupported function.");
    }
    case "binary": {
      const left = evaluateSym(expr.left, variables);
      const right = evaluateSym(expr.right, variables);
      switch (expr.op) {
        case "+":
          return left + right;
        case "-":
          return left - right;
        case "*":
          return left * right;
        case "/":
          if (right === 0) throw new Error("Division by zero.");
          return left / right;
        case "^": {
          const value = left ** right;
          if (!Number.isFinite(value))
            throw new Error("The power is not finite.");
          return value;
        }
      }
      throw new Error("Unsupported operator.");
    }
  }
}

function constantValue(expr: SymExpr): number | null {
  if (hasAnyVariable(expr)) return null;
  try {
    const value = evaluateSym(expr, {});
    return Number.isFinite(value) ? value : null;
  } catch {
    return null;
  }
}

/** Slope of a linear expression a·v + b, or null when it is not linear. */
function linearSlope(expr: SymExpr, variableName: string): number | null {
  if (!dependsOn(expr, variableName)) return null;
  if (expr.kind === "variable") return expr.name === variableName ? 1 : null;
  if (expr.kind === "negate") {
    const inner = linearSlope(expr.arg, variableName);
    return inner === null ? null : -inner;
  }
  if (expr.kind === "binary") {
    if (expr.op === "+" || expr.op === "-") {
      const left = linearSlope(expr.left, variableName);
      const right = linearSlope(expr.right, variableName);
      if (left !== null && right !== null)
        return expr.op === "+" ? left + right : left - right;
      if (left !== null && constantValue(expr.right) !== null) return left;
      if (right !== null && constantValue(expr.left) !== null)
        return expr.op === "+" ? right : -right;
      return null;
    }
    if (expr.op === "*") {
      const leftConstant = constantValue(expr.left);
      if (leftConstant !== null) {
        const inner = linearSlope(expr.right, variableName);
        if (inner !== null) return leftConstant * inner;
      }
      const rightConstant = constantValue(expr.right);
      if (rightConstant !== null) {
        const inner = linearSlope(expr.left, variableName);
        if (inner !== null) return rightConstant * inner;
      }
      return null;
    }
    if (expr.op === "/") {
      const denominator = constantValue(expr.right);
      if (denominator !== null) {
        const inner = linearSlope(expr.left, variableName);
        if (inner !== null) return inner / denominator;
      }
    }
  }
  return null;
}

function differentiate(expr: SymExpr, variableName: string): SymExpr {
  switch (expr.kind) {
    case "number":
      return symNumber(0);
    case "variable":
      return symNumber(expr.name === variableName ? 1 : 0);
    case "negate":
      return symNegate(differentiate(expr.arg, variableName));
    case "call": {
      const inner = differentiate(expr.arg, variableName);
      const arg = expr.arg;
      switch (expr.name) {
        case "sin":
          return symBinary("*", { kind: "call", name: "cos", arg }, inner);
        case "cos":
          return symNegate(
            symBinary("*", { kind: "call", name: "sin", arg }, inner),
          );
        case "exp":
          return symBinary("*", { kind: "call", name: "exp", arg }, inner);
        case "ln":
          return symBinary("/", inner, arg);
        case "sqrt":
          return symBinary(
            "/",
            inner,
            symBinary("*", symNumber(2), { kind: "call", name: "sqrt", arg }),
          );
        case "abs":
          throw new Error(
            "The symbolic engine does not support differentiating abs().",
          );
      }
      throw new Error("The symbolic engine does not support this function.");
    }
    case "binary": {
      const dLeft = differentiate(expr.left, variableName);
      const dRight = differentiate(expr.right, variableName);
      switch (expr.op) {
        case "+":
          return symBinary("+", dLeft, dRight);
        case "-":
          return symBinary("-", dLeft, dRight);
        case "*":
          return symBinary(
            "+",
            symBinary("*", dLeft, expr.right),
            symBinary("*", expr.left, dRight),
          );
        case "/":
          return symBinary(
            "/",
            symBinary(
              "-",
              symBinary("*", dLeft, expr.right),
              symBinary("*", expr.left, dRight),
            ),
            symBinary("^", expr.right, symNumber(2)),
          );
        case "^": {
          if (expr.right.kind === "number") {
            const exponent = expr.right.value;
            return symBinary(
              "*",
              symBinary(
                "*",
                symNumber(exponent),
                symBinary("^", expr.left, symNumber(exponent - 1)),
              ),
              dLeft,
            );
          }
          if (!dependsOn(expr.right, variableName)) {
            return symBinary(
              "*",
              symBinary(
                "*",
                expr.right,
                symBinary(
                  "^",
                  expr.left,
                  symBinary("-", expr.right, symNumber(1)),
                ),
              ),
              dLeft,
            );
          }
          if (!dependsOn(expr.left, variableName)) {
            return symBinary(
              "*",
              symBinary(
                "*",
                { kind: "call", name: "ln", arg: expr.left },
                symBinary("^", expr.left, expr.right),
              ),
              dRight,
            );
          }
          throw new Error(
            "The symbolic engine only supports powers with a constant exponent.",
          );
        }
      }
      throw new Error("The symbolic engine does not support this operator.");
    }
  }
}

function integrate(expr: SymExpr, variableName: string): SymExpr {
  const simplified = simplify(expr);
  if (!dependsOn(simplified, variableName))
    return symBinary("*", simplified, symVariable(variableName));
  if (simplified.kind === "variable")
    return symBinary(
      "/",
      symBinary("^", simplified, symNumber(2)),
      symNumber(2),
    );
  if (simplified.kind === "negate")
    return symNegate(integrate(simplified.arg, variableName));
  if (simplified.kind === "binary") {
    if (simplified.op === "+" || simplified.op === "-")
      return symBinary(
        simplified.op,
        integrate(simplified.left, variableName),
        integrate(simplified.right, variableName),
      );
    if (simplified.op === "*") {
      if (!dependsOn(simplified.left, variableName))
        return symBinary(
          "*",
          simplified.left,
          integrate(simplified.right, variableName),
        );
      if (!dependsOn(simplified.right, variableName))
        return symBinary(
          "*",
          simplified.right,
          integrate(simplified.left, variableName),
        );
    }
    if (simplified.op === "/") {
      const denominatorSlope = linearSlope(simplified.right, variableName);
      if (
        !dependsOn(simplified.left, variableName) &&
        denominatorSlope !== null
      )
        return symBinary(
          "*",
          symBinary("/", simplified.left, symNumber(denominatorSlope)),
          {
            kind: "call",
            name: "ln",
            arg: { kind: "call", name: "abs", arg: simplified.right },
          },
        );
      if (!dependsOn(simplified.right, variableName))
        return symBinary(
          "/",
          integrate(simplified.left, variableName),
          simplified.right,
        );
    }
    if (simplified.op === "^") {
      const slope = linearSlope(simplified.left, variableName);
      if (slope !== null && simplified.right.kind === "number") {
        const exponent = simplified.right.value;
        if (exponent === -1)
          return symBinary(
            "/",
            {
              kind: "call",
              name: "ln",
              arg: { kind: "call", name: "abs", arg: simplified.left },
            },
            symNumber(slope),
          );
        return symBinary(
          "/",
          symBinary("^", simplified.left, symNumber(exponent + 1)),
          symNumber(slope * (exponent + 1)),
        );
      }
    }
  }
  if (simplified.kind === "call") {
    const slope = linearSlope(simplified.arg, variableName);
    if (slope !== null) {
      const arg = simplified.arg;
      switch (simplified.name) {
        case "sin":
          return symBinary(
            "/",
            symNegate({ kind: "call", name: "cos", arg }),
            symNumber(slope),
          );
        case "cos":
          return symBinary(
            "/",
            { kind: "call", name: "sin", arg },
            symNumber(slope),
          );
        case "exp":
          return symBinary(
            "/",
            { kind: "call", name: "exp", arg },
            symNumber(slope),
          );
        case "ln":
          return symBinary(
            "/",
            symBinary(
              "-",
              symBinary("*", arg, { kind: "call", name: "ln", arg }),
              arg,
            ),
            symNumber(slope),
          );
        case "sqrt":
          return symBinary(
            "/",
            symBinary(
              "*",
              symNumber(2 / 3),
              symBinary("^", arg, symNumber(1.5)),
            ),
            symNumber(slope),
          );
        case "abs":
          break;
      }
    }
  }
  throw new Error(
    `The symbolic engine does not support integrating “${formatSym(simplified)}”.`,
  );
}

/* ------------------------ Taylor coefficients (numeric) ------------------------ */

/** Fornberg's finite-difference weights on a stencil. */
function fornbergWeights(
  nodes: number[],
  point: number,
  maxOrder: number,
): number[][] {
  const count = nodes.length;
  const weights: number[][] = Array.from({ length: count }, () =>
    new Array<number>(maxOrder + 1).fill(0),
  );
  weights[0]![0] = 1;
  let c1 = 1;
  let c4 = nodes[0]! - point;
  for (let i = 1; i < count; i++) {
    const mn = Math.min(i, maxOrder);
    let c2 = 1;
    const c5 = c4;
    c4 = nodes[i]! - point;
    for (let j = 0; j < i; j++) {
      const c3 = nodes[i]! - nodes[j]!;
      c2 *= c3;
      if (j === i - 1) {
        for (let k = mn; k >= 1; k--)
          weights[i]![k] =
            (c1 * (k * weights[i - 1]![k - 1]! - c5 * weights[i - 1]![k]!)) /
            c2;
        weights[i]![0] = (-c1 * c5 * weights[i - 1]![0]!) / c2;
      }
      for (let k = mn; k >= 1; k--)
        weights[j]![k] = (c4 * weights[j]![k]! - k * weights[j]![k - 1]!) / c3;
      weights[j]![0] = (c4 * weights[j]![0]!) / c3;
    }
    c1 = c2;
  }
  return weights;
}

/** Numeric Taylor coefficients f⁽ᵏ⁾(center) / k! for k = 0…order. */
function taylorCoefficients(
  f: (x: number) => number,
  center: number,
  order: number,
): number[] {
  const count = 13;
  const half = Math.floor(count / 2);
  const spacing = Math.max(1, Math.abs(center)) * 0.05;
  const nodes = Array.from(
    { length: count },
    (_, index) => center + (index - half) * spacing,
  );
  const values = nodes.map((node) => {
    const value = f(node);
    if (!Number.isFinite(value))
      throw new Error(
        `The function is not finite at x = ${formatValue(node)}.`,
      );
    return value;
  });
  const weights = fornbergWeights(nodes, center, order);
  const coefficients: number[] = [];
  let factorial = 1;
  for (let derivative = 0; derivative <= order; derivative++) {
    let total = 0;
    for (let index = 0; index < count; index++)
      total += weights[index]![derivative]! * values[index]!;
    if (derivative > 0) factorial *= derivative;
    const coefficient = total / factorial;
    if (!Number.isFinite(coefficient))
      throw new Error(
        "A Taylor coefficient could not be computed numerically.",
      );
    coefficients.push(coefficient);
  }
  return coefficients;
}

function buildSeries(center: number, coefficients: number[]): string {
  const variable = center === 0 ? "x" : `(x - ${formatNumber(center)})`;
  const terms: string[] = [];
  coefficients.forEach((coefficient, order) => {
    if (Math.abs(coefficient) < 1e-12) return;
    const magnitude = formatNumber(Math.abs(coefficient), {
      maxSignificant: 6,
    });
    const factor =
      order === 0 ? "" : order === 1 ? `*${variable}` : `*${variable}^${order}`;
    if (terms.length === 0)
      terms.push(`${coefficient < 0 ? "-" : ""}${magnitude}${factor}`);
    else terms.push(`${coefficient < 0 ? "-" : "+"} ${magnitude}${factor}`);
  });
  return terms.length === 0 ? "0" : terms.join(" ");
}

/* --------------------------- root finding on a grid --------------------------- */

/** Roots of fn on [a, b] by grid sign changes plus bisection (bounded). */
function findRoots(
  fn: (x: number) => number,
  a: number,
  b: number,
  samples = 400,
): number[] {
  if (!(a < b))
    throw new Error("The range start must be smaller than the range end.");
  const step = (b - a) / samples;
  const roots: number[] = [];
  let previousX = a;
  let previousValue = attempt(() => fn(a));
  for (let index = 1; index <= samples; index++) {
    const x = a + index * step;
    const value = attempt(() => fn(x));
    if (previousValue !== null && value !== null) {
      if (previousValue === 0) roots.push(previousX);
      else if (value === 0) roots.push(x);
      else if (previousValue * value < 0) {
        let low = previousX;
        let high = x;
        let lowValue = previousValue;
        for (let iteration = 0; iteration < 100; iteration++) {
          const middle = (low + high) / 2;
          const middleValue = attempt(() => fn(middle));
          if (middleValue === null) break;
          if (lowValue * middleValue <= 0) high = middle;
          else {
            low = middle;
            lowValue = middleValue;
          }
        }
        roots.push((low + high) / 2);
      }
    }
    previousX = x;
    previousValue = value;
  }
  const unique: number[] = [];
  for (const root of roots.sort((p, q) => p - q)) {
    const last = unique[unique.length - 1];
    if (
      last === undefined ||
      Math.abs(root - last) > 1e-6 * Math.max(1, Math.abs(root))
    )
      unique.push(root);
  }
  return unique;
}

type StationaryPoint = {
  x: number;
  kind: "minimum" | "maximum" | "undetermined";
};

function findStationaryPoints(
  f: (x: number) => number,
  a: number,
  b: number,
): StationaryPoint[] {
  const roots = findRoots((x) => firstDerivative(f, x), a, b);
  return roots.map((x) => {
    const second = attempt(() => secondDerivative(f, x));
    return {
      x,
      kind:
        second === null
          ? "undetermined"
          : second > 1e-8
            ? "minimum"
            : second < -1e-8
              ? "maximum"
              : "undetermined",
    };
  });
}

function parsePointPairs(raw: string): { x: number; y: number }[] {
  const lines = raw
    .split(/\n+/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2)
    throw new Error("Enter at least two points, one “x, y” pair per line.");
  if (lines.length > 50) throw new Error("Enter at most 50 points.");
  return lines.map((line, index) => {
    const parts = line.split(/[\s,;]+/).filter(Boolean);
    if (parts.length !== 2)
      throw new Error(`Line ${index + 1} must contain an x and a y value.`);
    const x = Number(parts[0]);
    const y = Number(parts[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y))
      throw new Error(`Line ${index + 1} contains a non-numeric value.`);
    return { x, y };
  });
}

function formatLine(slope: number, intercept: number): string {
  if (Math.abs(slope) < 1e-12)
    return `y = ${formatNumber(intercept, { maxSignificant: 8 })}`;
  const slopeText = formatNumber(slope, { maxSignificant: 8 });
  if (Math.abs(intercept) < 1e-12) return `y = ${slopeText}*x`;
  return `y = ${slopeText}*x ${intercept > 0 ? "+" : "-"} ${formatNumber(
    Math.abs(intercept),
    { maxSignificant: 8 },
  )}`;
}

/* ---------------------------------- specs ---------------------------------- */

export const calculusSpecs: CalculatorSpec[] = [
  defineCalculator({
    id: "derivative_calculator",
    name: "Derivative calculator",
    slug: "derivative",
    topic: "mathematics",
    description:
      "Differentiate a polynomial or standard function symbolically and evaluate the result at a point.",
    keywords: ["differentiate", "d/dx", "slope of tangent"],
    formula: {
      id: "calculus.derivative",
      expression:
        "d/dx f(x) using the power, product, quotient, chain and standard derivative rules",
      assumptions: [
        "The symbolic engine supports polynomials, sin, cos, exp, ln, sqrt and constant powers.",
        "Unsupported terms raise an explicit error instead of an approximate answer.",
      ],
      source: "Standard differentiation rules",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x)",
        kind: "text",
        default: "3*x^2 + 2*x - 5",
        rows: 2,
        hint: "Use x as the variable, for example sin(x) + x^3.",
      },
      { key: "point", label: "Evaluate at x", kind: "number", default: 2 },
    ],
    outputs: [
      { key: "derivative", label: "Derivative f′(x)", kind: "text" },
      { key: "valueAtPoint", label: "Value at the point", kind: "number" },
    ],
    example: { expression: "3*x^2 + 2*x - 5", point: 2 },
    compute: (input) => {
      const derivative = simplify(
        differentiate(parseSymbolic(inputString(input, "expression")), "x"),
      );
      const point = inputNumber(input, "point");
      const valueAtPoint = evaluateSym(derivative, { x: point });
      if (!Number.isFinite(valueAtPoint))
        throw new Error("The derivative is not finite at this point.");
      return { derivative: formatSym(derivative), valueAtPoint };
    },
  }),

  defineCalculator({
    id: "second_derivative_calculator",
    name: "Second derivative calculator",
    slug: "second-derivative",
    topic: "mathematics",
    description:
      "Differentiate twice symbolically and report the concavity at a point.",
    keywords: ["d²y/dx²", "second derivative", "concavity"],
    formula: {
      id: "calculus.second_derivative",
      expression: "f″(x) = d/dx (d/dx f(x))",
      assumptions: [
        "Uses the same bounded symbolic engine as the derivative calculator.",
        "Concavity is read from the sign of the second derivative at the point.",
      ],
      source: "Standard differentiation rules",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x)",
        kind: "text",
        default: "x^4 - 2*x^2",
        rows: 2,
      },
      { key: "point", label: "Evaluate at x", kind: "number", default: 1 },
    ],
    outputs: [
      {
        key: "secondDerivative",
        label: "Second derivative f″(x)",
        kind: "text",
      },
      { key: "valueAtPoint", label: "Value at the point", kind: "number" },
      { key: "concavity", label: "Concavity at the point", kind: "text" },
    ],
    example: { expression: "x^4 - 2*x^2", point: 1 },
    compute: (input) => {
      const first = simplify(
        differentiate(parseSymbolic(inputString(input, "expression")), "x"),
      );
      const second = simplify(differentiate(first, "x"));
      const point = inputNumber(input, "point");
      const valueAtPoint = evaluateSym(second, { x: point });
      if (!Number.isFinite(valueAtPoint))
        throw new Error("The second derivative is not finite at this point.");
      return {
        secondDerivative: formatSym(second),
        valueAtPoint,
        concavity:
          valueAtPoint > 1e-9
            ? "Concave up"
            : valueAtPoint < -1e-9
              ? "Concave down"
              : "Flat (no concavity signal at this point)",
      };
    },
  }),

  defineCalculator({
    id: "partial_derivative_calculator",
    name: "Partial derivative calculator",
    slug: "partial-derivative",
    topic: "mathematics",
    description:
      "Differentiate a multivariable expression with respect to x, y or z and evaluate it at a point.",
    keywords: ["∂f/∂x", "partial derivative", "multivariable"],
    formula: {
      id: "calculus.partial_derivative",
      expression:
        "∂f/∂x, ∂f/∂y or ∂f/∂z with the other variables held constant",
      assumptions: [
        "The symbolic engine supports polynomials, sin, cos, exp, ln, sqrt and constant powers.",
        "Other variables are treated as constants during differentiation.",
      ],
      source: "Partial differentiation",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x, y, z)",
        kind: "text",
        default: "x^2*y + sin(z)",
        rows: 2,
      },
      {
        key: "variable",
        label: "Differentiate with respect to",
        kind: "select",
        default: "x",
        options: ["x", "y", "z"],
      },
      { key: "pointX", label: "Point x", kind: "number", default: 2 },
      { key: "pointY", label: "Point y", kind: "number", default: 3 },
      { key: "pointZ", label: "Point z", kind: "number", default: 0 },
    ],
    outputs: [
      { key: "partialDerivative", label: "Partial derivative", kind: "text" },
      { key: "valueAtPoint", label: "Value at the point", kind: "number" },
    ],
    example: {
      expression: "x^2*y + sin(z)",
      variable: "x",
      pointX: 2,
      pointY: 3,
      pointZ: 0,
    },
    compute: (input) => {
      const variable = inputString(input, "variable");
      const derivative = simplify(
        differentiate(
          parseSymbolic(inputString(input, "expression")),
          variable,
        ),
      );
      const point = {
        x: inputNumber(input, "pointX"),
        y: inputNumber(input, "pointY"),
        z: inputNumber(input, "pointZ"),
      };
      const value = evaluateSym(derivative, point);
      if (!Number.isFinite(value))
        throw new Error("The partial derivative is not finite at this point.");
      return { partialDerivative: formatSym(derivative), valueAtPoint: value };
    },
  }),

  defineCalculator({
    id: "indefinite_integral_calculator",
    name: "Indefinite integral calculator",
    slug: "indefinite-integral",
    topic: "mathematics",
    description:
      "Find an antiderivative of a polynomial or standard function symbolically.",
    keywords: ["antiderivative", "∫ f(x) dx", "integrate"],
    formula: {
      id: "calculus.indefinite_integral",
      expression: "∫ f(x) dx = F(x) + C where F′(x) = f(x)",
      assumptions: [
        "The symbolic engine supports polynomials, sin, cos, exp, ln, sqrt and 1/x (with linear arguments).",
        "Unsupported integrands raise an explicit error; the constant of integration is omitted.",
      ],
      source: "Standard integration rules",
    },
    fields: [
      {
        key: "expression",
        label: "Integrand f(x)",
        kind: "text",
        default: "3*x^2 + 2*x",
        rows: 2,
        hint: "Use x as the variable, for example x^3 + sin(x).",
      },
    ],
    outputs: [
      { key: "antiderivative", label: "Antiderivative F(x)", kind: "text" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { expression: "3*x^2 + 2*x" },
    compute: (input) => {
      const antiderivative = simplify(
        integrate(parseSymbolic(inputString(input, "expression")), "x"),
      );
      return {
        antiderivative: formatSym(antiderivative),
        note: "A constant of integration C may be added to this antiderivative.",
      };
    },
  }),

  defineCalculator({
    id: "definite_integral_calculator",
    name: "Definite integral calculator",
    slug: "definite-integral",
    topic: "mathematics",
    description:
      "Evaluate a definite integral numerically with adaptive Simpson quadrature.",
    keywords: ["∫ from a to b", "area under curve", "definite integral"],
    formula: {
      id: "calculus.definite_integral",
      expression: "∫ₐᵇ f(x) dx ≈ adaptive Simpson quadrature",
      variables: "a, b = integration bounds",
      assumptions: [
        "The result is a numerical approximation with a reported error estimate.",
        "The function must be finite on the interval; singularities stop the calculation.",
      ],
      source: "Adaptive Simpson quadrature",
    },
    fields: [
      {
        key: "expression",
        label: "Integrand f(x)",
        kind: "text",
        default: "x^2",
        rows: 2,
      },
      { key: "lower", label: "Lower bound a", kind: "number", default: 0 },
      { key: "upper", label: "Upper bound b", kind: "number", default: 1 },
    ],
    outputs: [
      { key: "integral", label: "Integral", kind: "number" },
      { key: "errorEstimate", label: "Estimated error", kind: "number" },
    ],
    example: { expression: "x^2", lower: 0, upper: 1 },
    compute: (input) => {
      const expression = inputString(input, "expression");
      const lower = inputNumber(input, "lower");
      const upper = inputNumber(input, "upper");
      const f = (x: number) => valueAt(expression, { x });
      const result =
        lower <= upper
          ? adaptiveSimpson(f, lower, upper)
          : adaptiveSimpson(f, upper, lower);
      return {
        integral: lower <= upper ? result.value : -result.value,
        errorEstimate: result.error,
      };
    },
  }),

  defineCalculator({
    id: "numerical_integration_calculator",
    name: "Numerical integration calculator",
    slug: "numerical-integration",
    topic: "mathematics",
    description:
      "Integrate a function with Romberg extrapolation and report the estimated error.",
    keywords: ["Romberg integration", "numeric integral", "extrapolation"],
    formula: {
      id: "calculus.numerical_integration",
      expression: "R(i, j) = R(i, j−1) + (R(i, j−1) − R(i−1, j−1)) / (4ʲ − 1)",
      variables: "R = Romberg table built from the trapezoidal rule",
      assumptions: [
        "The result is a numerical approximation; more levels usually improve accuracy.",
        "The function must be finite on the interval.",
      ],
      source: "Romberg integration",
    },
    fields: [
      {
        key: "expression",
        label: "Integrand f(x)",
        kind: "text",
        default: "x^2",
        rows: 2,
      },
      { key: "lower", label: "Lower bound a", kind: "number", default: 0 },
      { key: "upper", label: "Upper bound b", kind: "number", default: 1 },
      {
        key: "levels",
        label: "Extrapolation levels",
        kind: "number",
        default: 5,
        step: 1,
        min: 2,
        max: 12,
      },
    ],
    outputs: [
      { key: "result", label: "Integral", kind: "number" },
      { key: "errorEstimate", label: "Estimated error", kind: "number" },
      { key: "levels", label: "Levels used", kind: "integer" },
    ],
    example: { expression: "x^2", lower: 0, upper: 1, levels: 5 },
    compute: (input) => {
      const levels = assertRange(
        inputInteger(input, "levels"),
        2,
        12,
        "Extrapolation levels",
      );
      const expression = inputString(input, "expression");
      const lower = inputNumber(input, "lower");
      const upper = inputNumber(input, "upper");
      if (lower === upper) return { result: 0, errorEstimate: 0, levels };
      const f = (x: number) => valueAt(expression, { x });
      const result = rombergIntegration(f, lower, upper, levels);
      return { result: result.value, errorEstimate: result.error, levels };
    },
  }),

  defineCalculator({
    id: "limit_calculator",
    name: "Limit calculator",
    slug: "limit",
    topic: "mathematics",
    description:
      "Estimate a limit numerically from both sides and report one-sided values when they differ.",
    keywords: ["lim x→a", "one-sided limit", "limit at a point"],
    formula: {
      id: "calculus.limit",
      expression: "lim_{x→a} f(x), checked from x = a ± h for shrinking h",
      variables: "a = approach point",
      assumptions: [
        "The limit is estimated numerically by sampling halving distances; it is not a proof.",
        "When the left and right estimates disagree, both one-sided values are reported.",
      ],
      source: "Limit definition (numerical sampling)",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x)",
        kind: "text",
        default: "sin(x)/x",
        rows: 2,
      },
      { key: "point", label: "Approach x = a", kind: "number", default: 0 },
    ],
    outputs: [
      { key: "limit", label: "Two-sided limit", kind: "text" },
      { key: "leftLimit", label: "Left limit", kind: "text" },
      { key: "rightLimit", label: "Right limit", kind: "text" },
      { key: "exists", label: "Two-sided limit exists?", kind: "boolean" },
    ],
    example: { expression: "sin(x)/x", point: 0 },
    compute: (input) => {
      const expression = inputString(input, "expression");
      const point = inputNumber(input, "point");
      const f = (x: number) => valueAt(expression, { x });
      type Side = { value: number | null; infinite: 0 | 1 | -1 };
      const side = (direction: 1 | -1): Side => {
        const values: number[] = [];
        const scale = Math.max(1, Math.abs(point));
        for (let power = 2; power <= 8; power++) {
          const h = scale * 10 ** -power;
          const value = attempt(() => f(point + direction * h));
          if (value !== null) values.push(value);
        }
        if (values.length < 2) return { value: null, infinite: 0 };
        const last = values[values.length - 1]!;
        const previous = values[values.length - 2]!;
        if (Math.abs(last) > 1e6 && Math.abs(last) >= 5 * Math.abs(previous))
          return { value: null, infinite: last > 0 ? 1 : -1 };
        return { value: last, infinite: 0 };
      };
      const left = side(-1);
      const right = side(1);
      if (
        left.value === null &&
        right.value === null &&
        left.infinite === 0 &&
        right.infinite === 0
      )
        throw new Error(
          `The function could not be evaluated near x = ${formatValue(point)}.`,
        );
      const describe = (result: Side): string =>
        result.infinite !== 0
          ? result.infinite > 0
            ? "∞"
            : "-∞"
          : result.value === null
            ? "undefined"
            : `≈ ${formatValue(result.value)}`;
      const exists =
        left.infinite === right.infinite &&
        (left.infinite !== 0 ||
          (left.value !== null &&
            right.value !== null &&
            Math.abs(left.value - right.value) <=
              1e-4 * Math.max(1, Math.abs(left.value), Math.abs(right.value))));
      return {
        limit: exists
          ? left.infinite !== 0
            ? left.infinite > 0
              ? "∞"
              : "-∞"
            : `≈ ${formatValue((left.value! + right.value!) / 2)}`
          : "Does not exist",
        leftLimit: describe(left),
        rightLimit: describe(right),
        exists,
      };
    },
  }),

  defineCalculator({
    id: "taylor_series_calculator",
    name: "Taylor series calculator",
    slug: "taylor-series",
    topic: "mathematics",
    description:
      "Expand a function around a point into a Taylor polynomial with numeric coefficients.",
    keywords: [
      "Taylor expansion",
      "series around a",
      "polynomial approximation",
    ],
    formula: {
      id: "calculus.taylor_series",
      expression: "f(x) ≈ Σₖ₌₀ⁿ f⁽ᵏ⁾(a) / k! · (x − a)ᵏ",
      variables: "a = center, n = order",
      assumptions: [
        "Coefficients are computed numerically with finite differences and factorial denominators.",
        "They are approximations, not exact symbolic coefficients.",
      ],
      source: "Taylor's theorem",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x)",
        kind: "text",
        default: "sin(x)",
        rows: 2,
      },
      { key: "center", label: "Center a", kind: "number", default: 0 },
      {
        key: "order",
        label: "Order n",
        kind: "number",
        default: 5,
        step: 1,
        min: 1,
        max: 8,
      },
    ],
    outputs: [
      { key: "coefficients", label: "Coefficients c₀…cₙ", kind: "numbers" },
      { key: "series", label: "Series", kind: "text" },
    ],
    example: { expression: "sin(x)", center: 0, order: 5 },
    compute: (input) => {
      const expression = inputString(input, "expression");
      const center = inputNumber(input, "center");
      const order = assertRange(
        inputInteger(input, "order"),
        1,
        8,
        "The order",
      );
      const f = (x: number) => valueAt(expression, { x });
      const coefficients = taylorCoefficients(f, center, order);
      return { coefficients, series: buildSeries(center, coefficients) };
    },
  }),

  defineCalculator({
    id: "maclaurin_series_calculator",
    name: "Maclaurin series calculator",
    slug: "maclaurin-series",
    topic: "mathematics",
    description:
      "Expand a function around zero into a Maclaurin polynomial with numeric coefficients.",
    keywords: ["Maclaurin expansion", "series at 0", "Taylor at zero"],
    formula: {
      id: "calculus.maclaurin_series",
      expression: "f(x) ≈ Σₖ₌₀ⁿ f⁽ᵏ⁾(0) / k! · xᵏ",
      variables: "n = order",
      assumptions: [
        "Coefficients are computed numerically with finite differences and factorial denominators.",
        "They are approximations, not exact symbolic coefficients.",
      ],
      source: "Maclaurin series (Taylor at zero)",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x)",
        kind: "text",
        default: "exp(x)",
        rows: 2,
      },
      {
        key: "order",
        label: "Order n",
        kind: "number",
        default: 5,
        step: 1,
        min: 1,
        max: 8,
      },
    ],
    outputs: [
      { key: "coefficients", label: "Coefficients c₀…cₙ", kind: "numbers" },
      { key: "series", label: "Series", kind: "text" },
    ],
    example: { expression: "exp(x)", order: 5 },
    compute: (input) => {
      const expression = inputString(input, "expression");
      const order = assertRange(
        inputInteger(input, "order"),
        1,
        8,
        "The order",
      );
      const f = (x: number) => valueAt(expression, { x });
      const coefficients = taylorCoefficients(f, 0, order);
      return { coefficients, series: buildSeries(0, coefficients) };
    },
  }),

  defineCalculator({
    id: "gradient_calculator",
    name: "Gradient calculator",
    slug: "gradient",
    topic: "mathematics",
    description:
      "Compute the gradient vector and its magnitude for f(x, y, z) at a point.",
    keywords: ["∇f", "gradient vector", "directional derivative base"],
    formula: {
      id: "calculus.gradient",
      expression: "∇f = (∂f/∂x, ∂f/∂y, ∂f/∂z)",
      variables: "f = scalar function of x, y, z",
      assumptions: [
        "Partial derivatives are computed numerically with central differences.",
      ],
      source: "Vector calculus",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x, y, z)",
        kind: "text",
        default: "x^2 + y^2 + z^2",
        rows: 2,
      },
      { key: "pointX", label: "Point x", kind: "number", default: 1 },
      { key: "pointY", label: "Point y", kind: "number", default: 2 },
      { key: "pointZ", label: "Point z", kind: "number", default: 3 },
    ],
    outputs: [
      { key: "gradientX", label: "∂f/∂x", kind: "number" },
      { key: "gradientY", label: "∂f/∂y", kind: "number" },
      { key: "gradientZ", label: "∂f/∂z", kind: "number" },
      { key: "magnitude", label: "Magnitude |∇f|", kind: "number" },
    ],
    example: {
      expression: "x^2 + y^2 + z^2",
      pointX: 1,
      pointY: 2,
      pointZ: 3,
    },
    compute: (input) => {
      const expression = inputString(input, "expression");
      const point = {
        x: inputNumber(input, "pointX"),
        y: inputNumber(input, "pointY"),
        z: inputNumber(input, "pointZ"),
      };
      const gradientX = numericPartial(expression, "x", point);
      const gradientY = numericPartial(expression, "y", point);
      const gradientZ = numericPartial(expression, "z", point);
      return {
        gradientX,
        gradientY,
        gradientZ,
        magnitude: Math.hypot(gradientX, gradientY, gradientZ),
      };
    },
  }),

  defineCalculator({
    id: "divergence_calculator",
    name: "Divergence calculator",
    slug: "divergence",
    topic: "mathematics",
    description:
      "Compute the divergence of a vector field F(x, y, z) at a point.",
    keywords: ["∇·F", "div F", "vector field divergence"],
    formula: {
      id: "calculus.divergence",
      expression: "∇·F = ∂Fₓ/∂x + ∂F_y/∂y + ∂F_z/∂z",
      variables: "F = (Fₓ, F_y, F_z) at the point",
      assumptions: [
        "Partial derivatives are computed numerically with central differences.",
      ],
      source: "Vector calculus",
    },
    fields: [
      {
        key: "fieldX",
        label: "Fₓ(x, y, z)",
        kind: "text",
        default: "x^2",
        rows: 1,
      },
      {
        key: "fieldY",
        label: "F_y(x, y, z)",
        kind: "text",
        default: "y^2",
        rows: 1,
      },
      {
        key: "fieldZ",
        label: "F_z(x, y, z)",
        kind: "text",
        default: "z^2",
        rows: 1,
      },
      { key: "pointX", label: "Point x", kind: "number", default: 1 },
      { key: "pointY", label: "Point y", kind: "number", default: 2 },
      { key: "pointZ", label: "Point z", kind: "number", default: 3 },
    ],
    outputs: [
      { key: "divergence", label: "Divergence ∇·F", kind: "number" },
      { key: "dFxDx", label: "∂Fₓ/∂x", kind: "number" },
      { key: "dFyDy", label: "∂F_y/∂y", kind: "number" },
      { key: "dFzDz", label: "∂F_z/∂z", kind: "number" },
    ],
    example: {
      fieldX: "x^2",
      fieldY: "y^2",
      fieldZ: "z^2",
      pointX: 1,
      pointY: 2,
      pointZ: 3,
    },
    compute: (input) => {
      const point = {
        x: inputNumber(input, "pointX"),
        y: inputNumber(input, "pointY"),
        z: inputNumber(input, "pointZ"),
      };
      const dFxDx = numericPartial(inputString(input, "fieldX"), "x", point);
      const dFyDy = numericPartial(inputString(input, "fieldY"), "y", point);
      const dFzDz = numericPartial(inputString(input, "fieldZ"), "z", point);
      return { divergence: dFxDx + dFyDy + dFzDz, dFxDx, dFyDy, dFzDz };
    },
  }),

  defineCalculator({
    id: "curl_calculator",
    name: "Curl calculator",
    slug: "curl",
    topic: "mathematics",
    description: "Compute the curl of a vector field F(x, y, z) at a point.",
    keywords: ["∇×F", "curl F", "rotation of a vector field"],
    formula: {
      id: "calculus.curl",
      expression:
        "∇×F = (∂F_z/∂y − ∂F_y/∂z, ∂Fₓ/∂z − ∂F_z/∂x, ∂F_y/∂x − ∂Fₓ/∂y)",
      variables: "F = (Fₓ, F_y, F_z) at the point",
      assumptions: [
        "Partial derivatives are computed numerically with central differences.",
      ],
      source: "Vector calculus",
    },
    fields: [
      {
        key: "fieldX",
        label: "Fₓ(x, y, z)",
        kind: "text",
        default: "-y",
        rows: 1,
      },
      {
        key: "fieldY",
        label: "F_y(x, y, z)",
        kind: "text",
        default: "x",
        rows: 1,
      },
      {
        key: "fieldZ",
        label: "F_z(x, y, z)",
        kind: "text",
        default: "0",
        rows: 1,
      },
      { key: "pointX", label: "Point x", kind: "number", default: 1 },
      { key: "pointY", label: "Point y", kind: "number", default: 1 },
      { key: "pointZ", label: "Point z", kind: "number", default: 0 },
    ],
    outputs: [
      { key: "curlX", label: "Curl x", kind: "number" },
      { key: "curlY", label: "Curl y", kind: "number" },
      { key: "curlZ", label: "Curl z", kind: "number" },
      { key: "magnitude", label: "Magnitude |∇×F|", kind: "number" },
    ],
    example: {
      fieldX: "-y",
      fieldY: "x",
      fieldZ: "0",
      pointX: 1,
      pointY: 1,
      pointZ: 0,
    },
    compute: (input) => {
      const point = {
        x: inputNumber(input, "pointX"),
        y: inputNumber(input, "pointY"),
        z: inputNumber(input, "pointZ"),
      };
      const fieldX = inputString(input, "fieldX");
      const fieldY = inputString(input, "fieldY");
      const fieldZ = inputString(input, "fieldZ");
      const curlX =
        numericPartial(fieldZ, "y", point) - numericPartial(fieldY, "z", point);
      const curlY =
        numericPartial(fieldX, "z", point) - numericPartial(fieldZ, "x", point);
      const curlZ =
        numericPartial(fieldY, "x", point) - numericPartial(fieldX, "y", point);
      return {
        curlX,
        curlY,
        curlZ,
        magnitude: Math.hypot(curlX, curlY, curlZ),
      };
    },
  }),

  defineCalculator({
    id: "tangent_line_calculator",
    name: "Tangent line calculator",
    slug: "tangent-line",
    topic: "mathematics",
    description:
      "Find the slope and equation of the tangent line to f(x) at a point.",
    keywords: ["tangent equation", "line tangent to curve", "slope at point"],
    formula: {
      id: "calculus.tangent_line",
      expression: "y = f′(a)·(x − a) + f(a)",
      variables: "a = point of tangency",
      assumptions: [
        "The slope is computed numerically with central differences.",
      ],
      source: "Point-slope form of a line",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x)",
        kind: "text",
        default: "x^2",
        rows: 2,
      },
      { key: "point", label: "Point a", kind: "number", default: 3 },
    ],
    outputs: [
      { key: "slope", label: "Tangent slope", kind: "number" },
      { key: "intercept", label: "y-intercept", kind: "number" },
      { key: "line", label: "Tangent line", kind: "text" },
    ],
    example: { expression: "x^2", point: 3 },
    compute: (input) => {
      const expression = inputString(input, "expression");
      const point = inputNumber(input, "point");
      const f = (x: number) => valueAt(expression, { x });
      const value = f(point);
      const slope = firstDerivative(f, point);
      const intercept = value - slope * point;
      return { slope, intercept, line: formatLine(slope, intercept) };
    },
  }),

  defineCalculator({
    id: "normal_line_calculator",
    name: "Normal line calculator",
    slug: "normal-line",
    topic: "mathematics",
    description: "Find the line perpendicular to the curve f(x) at a point.",
    keywords: ["normal equation", "perpendicular to tangent", "line normal"],
    formula: {
      id: "calculus.normal_line",
      expression: "y = −(x − a) / f′(a) + f(a)",
      variables: "a = point on the curve",
      assumptions: [
        "The slope is computed numerically with central differences.",
        "When the tangent is horizontal the normal line is vertical, so its slope is undefined.",
      ],
      source: "Perpendicular lines (m₁·m₂ = −1)",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x)",
        kind: "text",
        default: "x^2",
        rows: 2,
      },
      { key: "point", label: "Point a", kind: "number", default: 1 },
    ],
    outputs: [
      { key: "tangentSlope", label: "Tangent slope", kind: "number" },
      { key: "normalSlope", label: "Normal slope", kind: "text" },
      { key: "line", label: "Normal line", kind: "text" },
    ],
    example: { expression: "x^2", point: 1 },
    compute: (input) => {
      const expression = inputString(input, "expression");
      const point = inputNumber(input, "point");
      const f = (x: number) => valueAt(expression, { x });
      const value = f(point);
      const tangentSlope = firstDerivative(f, point);
      if (Math.abs(tangentSlope) < 1e-12)
        return {
          tangentSlope,
          normalSlope: "Undefined (vertical)",
          line: `x = ${formatNumber(point, { maxSignificant: 8 })}`,
        };
      const normalSlope = -1 / tangentSlope;
      const intercept = value - normalSlope * point;
      return {
        tangentSlope,
        normalSlope: formatNumber(normalSlope, { maxSignificant: 8 }),
        line: formatLine(normalSlope, intercept),
      };
    },
  }),

  defineCalculator({
    id: "critical_point_calculator",
    name: "Critical point calculator",
    slug: "critical-point",
    topic: "mathematics",
    description: "Find where f′(x) = 0 on an interval and classify each point.",
    keywords: ["stationary point", "f'(x) = 0", "critical numbers"],
    formula: {
      id: "calculus.critical_point",
      expression: "f′(x) = 0, classified by the sign of f″(x)",
      variables: "x searched on [a, b]",
      assumptions: [
        "The search is numerical on a 400-point grid with bisection; points where f′ is undefined are not reported.",
      ],
      source: "First and second derivative tests",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x)",
        kind: "text",
        default: "x^3 - 3*x",
        rows: 2,
      },
      {
        key: "rangeStart",
        label: "Range start a",
        kind: "number",
        default: -3,
      },
      { key: "rangeEnd", label: "Range end b", kind: "number", default: 3 },
    ],
    outputs: [
      { key: "criticalPoints", label: "Critical points", kind: "numbers" },
      { key: "count", label: "Count", kind: "integer" },
      { key: "classification", label: "Classification", kind: "text" },
    ],
    example: { expression: "x^3 - 3*x", rangeStart: -3, rangeEnd: 3 },
    compute: (input) => {
      const expression = inputString(input, "expression");
      const f = (x: number) => valueAt(expression, { x });
      const points = findStationaryPoints(
        f,
        inputNumber(input, "rangeStart"),
        inputNumber(input, "rangeEnd"),
      );
      return {
        criticalPoints: points.map((point) => point.x),
        count: points.length,
        classification:
          points.length === 0
            ? "No stationary points found in the range."
            : points
                .map((point) => `x = ${formatValue(point.x)} (${point.kind})`)
                .join("; "),
      };
    },
  }),

  defineCalculator({
    id: "local_extrema_calculator",
    name: "Local extrema calculator",
    slug: "local-extrema",
    topic: "mathematics",
    description: "Locate local minima and maxima of f(x) on an interval.",
    keywords: ["local minimum", "local maximum", "extrema"],
    formula: {
      id: "calculus.local_extrema",
      expression: "stationary points where f′ changes sign",
      variables: "x searched on [a, b]",
      assumptions: [
        "The search is numerical on a 400-point grid with bisection; global extrema are not guaranteed.",
      ],
      source: "Second derivative test",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x)",
        kind: "text",
        default: "x^3 - 3*x",
        rows: 2,
      },
      {
        key: "rangeStart",
        label: "Range start a",
        kind: "number",
        default: -3,
      },
      { key: "rangeEnd", label: "Range end b", kind: "number", default: 3 },
    ],
    outputs: [
      { key: "minima", label: "Local minima (x)", kind: "numbers" },
      { key: "maxima", label: "Local maxima (x)", kind: "numbers" },
      { key: "summary", label: "Summary", kind: "text" },
    ],
    example: { expression: "x^3 - 3*x", rangeStart: -3, rangeEnd: 3 },
    compute: (input) => {
      const expression = inputString(input, "expression");
      const f = (x: number) => valueAt(expression, { x });
      const points = findStationaryPoints(
        f,
        inputNumber(input, "rangeStart"),
        inputNumber(input, "rangeEnd"),
      );
      const minima = points
        .filter((point) => point.kind === "minimum")
        .map((point) => point.x);
      const maxima = points
        .filter((point) => point.kind === "maximum")
        .map((point) => point.x);
      const undetermined = points.filter(
        (point) => point.kind === "undetermined",
      ).length;
      return {
        minima,
        maxima,
        summary:
          points.length === 0
            ? "No stationary points found in the range."
            : `${minima.length} local minimum(s), ${maxima.length} local maximum(s)${
                undetermined > 0
                  ? `, ${undetermined} undetermined stationary point(s)`
                  : ""
              }.`,
      };
    },
  }),

  defineCalculator({
    id: "inflection_point_calculator",
    name: "Inflection point calculator",
    slug: "inflection-point",
    topic: "mathematics",
    description: "Find where the concavity of f(x) changes on an interval.",
    keywords: ["f''(x) = 0", "concavity change", "inflection"],
    formula: {
      id: "calculus.inflection_point",
      expression: "f″(x) = 0 with a change of sign of f″",
      variables: "x searched on [a, b]",
      assumptions: [
        "The search is numerical on a 400-point grid with bisection; flat points without a sign change are not reported.",
      ],
      source: "Concavity and the second derivative",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x)",
        kind: "text",
        default: "x^3 - 3*x",
        rows: 2,
      },
      {
        key: "rangeStart",
        label: "Range start a",
        kind: "number",
        default: -3,
      },
      { key: "rangeEnd", label: "Range end b", kind: "number", default: 3 },
    ],
    outputs: [
      {
        key: "inflectionPoints",
        label: "Inflection points (x)",
        kind: "numbers",
      },
      { key: "count", label: "Count", kind: "integer" },
      { key: "summary", label: "Summary", kind: "text" },
    ],
    example: { expression: "x^3 - 3*x", rangeStart: -3, rangeEnd: 3 },
    compute: (input) => {
      const expression = inputString(input, "expression");
      const f = (x: number) => valueAt(expression, { x });
      const points = findRoots(
        (x) => secondDerivative(f, x),
        inputNumber(input, "rangeStart"),
        inputNumber(input, "rangeEnd"),
      );
      return {
        inflectionPoints: points,
        count: points.length,
        summary:
          points.length === 0
            ? "No inflection points found in the range."
            : points
                .map((x) => {
                  const left = attempt(() => secondDerivative(f, x - 0.1));
                  const right = attempt(() => secondDerivative(f, x + 0.1));
                  const detail =
                    left !== null && right !== null && left * right < 0
                      ? left > 0
                        ? "concavity changes from up to down"
                        : "concavity changes from down to up"
                      : "concavity change not resolved numerically";
                  return `x = ${formatValue(x)} (${detail})`;
                })
                .join("; "),
      };
    },
  }),

  defineCalculator({
    id: "newton_raphson_calculator",
    name: "Newton–Raphson calculator",
    slug: "newton-raphson",
    topic: "mathematics",
    description:
      "Find a root of f(x) = 0 with Newton–Raphson iterations from a starting guess.",
    keywords: ["Newton's method", "Newton iteration", "root finding"],
    formula: {
      id: "calculus.newton_raphson",
      expression: "xₙ₊₁ = xₙ − f(xₙ) / f′(xₙ)",
      variables: "x₀ = initial guess",
      assumptions: [
        "Iterations stop at the tolerance, at the iteration cap, or when the derivative vanishes.",
        "A reported root is only as good as the convergence test; the function value is shown too.",
      ],
      source: "Newton–Raphson method",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x)",
        kind: "text",
        default: "x^2 - 2",
        rows: 2,
      },
      {
        key: "initialGuess",
        label: "Initial guess x₀",
        kind: "number",
        default: 1,
      },
      {
        key: "tolerance",
        label: "Tolerance",
        kind: "number",
        default: 1e-7,
        min: 1e-12,
      },
      {
        key: "maxIterations",
        label: "Maximum iterations",
        kind: "number",
        default: 50,
        step: 1,
        min: 1,
        max: 1000,
      },
    ],
    outputs: [
      { key: "root", label: "Approximate root", kind: "number" },
      { key: "iterations", label: "Iterations", kind: "integer" },
      { key: "converged", label: "Converged?", kind: "boolean" },
      { key: "functionValue", label: "f(root)", kind: "number" },
      { key: "message", label: "Status", kind: "text" },
    ],
    example: {
      expression: "x^2 - 2",
      initialGuess: 1,
      tolerance: 1e-7,
      maxIterations: 50,
    },
    compute: (input) => {
      const expression = inputString(input, "expression");
      const tolerance = assertPositive(
        inputNumber(input, "tolerance"),
        "Tolerance",
      );
      const maxIterations = assertRange(
        inputInteger(input, "maxIterations"),
        1,
        1000,
        "Maximum iterations",
      );
      const f = (x: number) => valueAt(expression, { x });
      let x = inputNumber(input, "initialGuess");
      let fx = f(x);
      let iterations = 0;
      let converged = false;
      for (let index = 0; index < maxIterations; index++) {
        const slope = firstDerivative(f, x);
        if (Math.abs(slope) < 1e-14)
          throw new Error(
            "The derivative is zero at the current point; Newton–Raphson cannot continue.",
          );
        const next = x - fx / slope;
        if (!Number.isFinite(next))
          throw new Error(
            "Newton–Raphson produced a non-finite value; try another starting point.",
          );
        const nextFx = f(next);
        iterations = index + 1;
        const step = Math.abs(next - x);
        x = next;
        fx = nextFx;
        if (step < tolerance || Math.abs(fx) < tolerance) {
          converged = true;
          break;
        }
      }
      return {
        root: x,
        iterations,
        converged,
        functionValue: fx,
        message: converged
          ? `Converged to ${formatValue(x)} after ${iterations} iteration(s).`
          : `Stopped after ${iterations} iteration(s) without meeting the tolerance.`,
      };
    },
  }),

  defineCalculator({
    id: "bisection_method_calculator",
    name: "Bisection method calculator",
    slug: "bisection-method",
    topic: "mathematics",
    description:
      "Find a root of f(x) = 0 by repeatedly halving a bracketing interval.",
    keywords: ["bisection root", "interval halving", "bracket root"],
    formula: {
      id: "calculus.bisection_method",
      expression: "m = (a + b) / 2; keep the half where f changes sign",
      variables: "a, b = bracket with f(a)·f(b) < 0",
      assumptions: [
        "A sign change on [a, b] is required.",
        "Iterations stop at the tolerance, at the iteration cap, or when the bracket collapses.",
      ],
      source: "Intermediate value theorem",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x)",
        kind: "text",
        default: "x^2 - 2",
        rows: 2,
      },
      { key: "start", label: "Interval start a", kind: "number", default: 1 },
      { key: "end", label: "Interval end b", kind: "number", default: 2 },
      {
        key: "tolerance",
        label: "Tolerance",
        kind: "number",
        default: 1e-7,
        min: 1e-12,
      },
      {
        key: "maxIterations",
        label: "Maximum iterations",
        kind: "number",
        default: 100,
        step: 1,
        min: 1,
        max: 1000,
      },
    ],
    outputs: [
      { key: "root", label: "Approximate root", kind: "number" },
      { key: "iterations", label: "Iterations", kind: "integer" },
      { key: "converged", label: "Converged?", kind: "boolean" },
      { key: "functionValue", label: "f(root)", kind: "number" },
      { key: "message", label: "Status", kind: "text" },
    ],
    example: {
      expression: "x^2 - 2",
      start: 1,
      end: 2,
      tolerance: 1e-7,
      maxIterations: 100,
    },
    compute: (input) => {
      const expression = inputString(input, "expression");
      const tolerance = assertPositive(
        inputNumber(input, "tolerance"),
        "Tolerance",
      );
      const maxIterations = assertRange(
        inputInteger(input, "maxIterations"),
        1,
        1000,
        "Maximum iterations",
      );
      const f = (x: number) => valueAt(expression, { x });
      let low = inputNumber(input, "start");
      let high = inputNumber(input, "end");
      if (!(low < high))
        throw new Error("The interval start must be below the end.");
      let fLow = f(low);
      const fHigh = f(high);
      if (Math.abs(fLow) < tolerance)
        return {
          root: low,
          iterations: 0,
          converged: true,
          functionValue: fLow,
          message: `The left endpoint is already a root (${formatValue(low)}).`,
        };
      if (Math.abs(fHigh) < tolerance)
        return {
          root: high,
          iterations: 0,
          converged: true,
          functionValue: fHigh,
          message: `The right endpoint is already a root (${formatValue(high)}).`,
        };
      if (fLow * fHigh > 0)
        throw new Error(
          "Bisection needs f(a) and f(b) with opposite signs (a bracketing interval).",
        );
      let root = (low + high) / 2;
      let iterations = 0;
      let converged = false;
      for (let index = 0; index < maxIterations; index++) {
        root = (low + high) / 2;
        const fRoot = f(root);
        iterations = index + 1;
        if (
          Math.abs(high - low) / 2 < tolerance ||
          Math.abs(fRoot) < tolerance
        ) {
          converged = true;
          break;
        }
        if (fLow * fRoot <= 0) {
          high = root;
        } else {
          low = root;
          fLow = fRoot;
        }
      }
      const functionValue = f(root);
      return {
        root,
        iterations,
        converged,
        functionValue,
        message: converged
          ? `Converged to ${formatValue(root)} after ${iterations} iteration(s).`
          : `Stopped after ${iterations} iteration(s) without meeting the tolerance.`,
      };
    },
  }),

  defineCalculator({
    id: "secant_method_calculator",
    name: "Secant method calculator",
    slug: "secant-method",
    topic: "mathematics",
    description:
      "Find a root of f(x) = 0 with the secant method from two starting points.",
    keywords: ["secant root", "false position variant", "root iteration"],
    formula: {
      id: "calculus.secant_method",
      expression: "xₙ₊₁ = xₙ − f(xₙ)·(xₙ − xₙ₋₁) / (f(xₙ) − f(xₙ₋₁))",
      variables: "x₀, x₁ = starting points",
      assumptions: [
        "No derivative is needed, but a near-zero secant slope stops the iteration.",
        "Iterations are capped at 1,000.",
      ],
      source: "Secant method",
    },
    fields: [
      {
        key: "expression",
        label: "Function f(x)",
        kind: "text",
        default: "x^2 - 2",
        rows: 2,
      },
      { key: "first", label: "First point x₀", kind: "number", default: 1 },
      { key: "second", label: "Second point x₁", kind: "number", default: 2 },
      {
        key: "tolerance",
        label: "Tolerance",
        kind: "number",
        default: 1e-7,
        min: 1e-12,
      },
      {
        key: "maxIterations",
        label: "Maximum iterations",
        kind: "number",
        default: 100,
        step: 1,
        min: 1,
        max: 1000,
      },
    ],
    outputs: [
      { key: "root", label: "Approximate root", kind: "number" },
      { key: "iterations", label: "Iterations", kind: "integer" },
      { key: "converged", label: "Converged?", kind: "boolean" },
      { key: "functionValue", label: "f(root)", kind: "number" },
      { key: "message", label: "Status", kind: "text" },
    ],
    example: {
      expression: "x^2 - 2",
      first: 1,
      second: 2,
      tolerance: 1e-7,
      maxIterations: 100,
    },
    compute: (input) => {
      const expression = inputString(input, "expression");
      const tolerance = assertPositive(
        inputNumber(input, "tolerance"),
        "Tolerance",
      );
      const maxIterations = assertRange(
        inputInteger(input, "maxIterations"),
        1,
        1000,
        "Maximum iterations",
      );
      const f = (x: number) => valueAt(expression, { x });
      let x0 = inputNumber(input, "first");
      let x1 = inputNumber(input, "second");
      let f0 = f(x0);
      let f1 = f(x1);
      let iterations = 0;
      let converged = false;
      let root = x1;
      for (let index = 0; index < maxIterations; index++) {
        const denominator = f1 - f0;
        if (Math.abs(denominator) < 1e-14) break;
        const next = x1 - (f1 * (x1 - x0)) / denominator;
        if (!Number.isFinite(next))
          throw new Error(
            "The secant method produced a non-finite value; try other starting points.",
          );
        const nextValue = f(next);
        iterations = index + 1;
        const step = Math.abs(next - x1);
        x0 = x1;
        f0 = f1;
        x1 = next;
        f1 = nextValue;
        root = next;
        if (step < tolerance || Math.abs(f1) < tolerance) {
          converged = true;
          break;
        }
      }
      return {
        root,
        iterations,
        converged,
        functionValue: f1,
        message: converged
          ? `Converged to ${formatValue(root)} after ${iterations} iteration(s).`
          : Math.abs(f1 - f0) < 1e-14
            ? "Stopped because the secant slope became zero."
            : `Stopped after ${iterations} iteration(s) without meeting the tolerance.`,
      };
    },
  }),

  defineCalculator({
    id: "trapezoidal_rule_calculator",
    name: "Trapezoidal rule calculator",
    slug: "trapezoidal-rule",
    topic: "mathematics",
    description:
      "Approximate a definite integral with the composite trapezoidal rule.",
    keywords: ["trapezoid rule", "numerical integral", "composite trapezoid"],
    formula: {
      id: "calculus.trapezoidal_rule",
      expression: "∫ₐᵇ f(x) dx ≈ h·[f(a)/2 + f(a+h) + … + f(b)/2]",
      variables: "h = (b − a) / n",
      assumptions: [
        "The result is a numerical approximation; the error estimate compares n and 2n intervals.",
      ],
      source: "Composite trapezoidal rule",
    },
    fields: [
      {
        key: "expression",
        label: "Integrand f(x)",
        kind: "text",
        default: "x^2",
        rows: 2,
      },
      { key: "lower", label: "Lower bound a", kind: "number", default: 0 },
      { key: "upper", label: "Upper bound b", kind: "number", default: 1 },
      {
        key: "intervals",
        label: "Intervals n",
        kind: "number",
        default: 100,
        step: 1,
        min: 1,
        max: 10000,
      },
    ],
    outputs: [
      { key: "result", label: "Approximation", kind: "number" },
      { key: "intervalWidth", label: "Interval width h", kind: "number" },
      { key: "intervals", label: "Intervals", kind: "integer" },
      { key: "errorEstimate", label: "Estimated error", kind: "number" },
    ],
    example: { expression: "x^2", lower: 0, upper: 1, intervals: 100 },
    compute: (input) => {
      const intervals = assertRange(
        inputInteger(input, "intervals"),
        1,
        10000,
        "Intervals",
      );
      const expression = inputString(input, "expression");
      const lower = inputNumber(input, "lower");
      const upper = inputNumber(input, "upper");
      const f = (x: number) => valueAt(expression, { x });
      const result = compositeQuadrature(
        f,
        lower,
        upper,
        intervals,
        "trapezoid",
      );
      const doubled = compositeQuadrature(
        f,
        lower,
        upper,
        intervals * 2,
        "trapezoid",
      );
      return {
        result,
        intervalWidth: (upper - lower) / intervals,
        intervals,
        errorEstimate: Math.abs(doubled - result) / 3,
      };
    },
  }),

  defineCalculator({
    id: "simpson_rule_calculator",
    name: "Simpson's rule calculator",
    slug: "simpson-rule",
    topic: "mathematics",
    description:
      "Approximate a definite integral with the composite Simpson's rule.",
    keywords: ["Simpson rule", "parabolic rule", "numerical integral"],
    formula: {
      id: "calculus.simpson_rule",
      expression: "∫ₐᵇ f(x) dx ≈ h/3 · [f(a) + 4f(x₁) + 2f(x₂) + … + f(b)]",
      variables: "h = (b − a) / n with n even",
      assumptions: [
        "The number of intervals must be even.",
        "The result is a numerical approximation; the error estimate compares n and 2n intervals.",
      ],
      source: "Composite Simpson's rule",
    },
    fields: [
      {
        key: "expression",
        label: "Integrand f(x)",
        kind: "text",
        default: "x^2",
        rows: 2,
      },
      { key: "lower", label: "Lower bound a", kind: "number", default: 0 },
      { key: "upper", label: "Upper bound b", kind: "number", default: 1 },
      {
        key: "intervals",
        label: "Even intervals n",
        kind: "number",
        default: 100,
        step: 2,
        min: 2,
        max: 10000,
      },
    ],
    outputs: [
      { key: "result", label: "Approximation", kind: "number" },
      { key: "intervalWidth", label: "Interval width h", kind: "number" },
      { key: "intervals", label: "Intervals", kind: "integer" },
      { key: "errorEstimate", label: "Estimated error", kind: "number" },
    ],
    example: { expression: "x^2", lower: 0, upper: 1, intervals: 100 },
    compute: (input) => {
      const intervals = assertRange(
        inputInteger(input, "intervals"),
        2,
        10000,
        "Intervals",
      );
      if (intervals % 2 !== 0)
        throw new Error("Simpson's rule needs an even number of intervals.");
      const expression = inputString(input, "expression");
      const lower = inputNumber(input, "lower");
      const upper = inputNumber(input, "upper");
      const f = (x: number) => valueAt(expression, { x });
      const result = compositeQuadrature(f, lower, upper, intervals, "simpson");
      const doubled = compositeQuadrature(
        f,
        lower,
        upper,
        intervals * 2,
        "simpson",
      );
      return {
        result,
        intervalWidth: (upper - lower) / intervals,
        intervals,
        errorEstimate: Math.abs(doubled - result) / 15,
      };
    },
  }),

  defineCalculator({
    id: "linear_interpolation_calculator",
    name: "Linear interpolation calculator",
    slug: "linear-interpolation",
    topic: "mathematics",
    description:
      "Estimate y at a target x by interpolating between two known points.",
    keywords: ["interpolate between points", "lerp", "linear estimate"],
    formula: {
      id: "calculus.linear_interpolation",
      expression: "y = y₁ + (y₂ − y₁)·(x − x₁) / (x₂ − x₁)",
      variables: "P₁ = (x₁, y₁), P₂ = (x₂, y₂), x = target",
      assumptions: [
        "The two points must have different x values.",
        "A target outside the segment is an extrapolation, which is labelled as such.",
      ],
      source: "Linear interpolation",
    },
    fields: [
      { key: "x1", label: "x₁", kind: "number", default: 1 },
      { key: "y1", label: "y₁", kind: "number", default: 2 },
      { key: "x2", label: "x₂", kind: "number", default: 3 },
      { key: "y2", label: "y₂", kind: "number", default: 6 },
      { key: "targetX", label: "Target x", kind: "number", default: 2 },
    ],
    outputs: [
      { key: "value", label: "Interpolated y", kind: "number" },
      { key: "slope", label: "Slope", kind: "number" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { x1: 1, y1: 2, x2: 3, y2: 6, targetX: 2 },
    compute: (input) => {
      const x1 = inputNumber(input, "x1");
      const y1 = inputNumber(input, "y1");
      const x2 = inputNumber(input, "x2");
      const y2 = inputNumber(input, "y2");
      const targetX = inputNumber(input, "targetX");
      if (x1 === x2)
        throw new Error("The two points must have different x values.");
      const slope = (y2 - y1) / (x2 - x1);
      const value = y1 + slope * (targetX - x1);
      const outside = targetX < Math.min(x1, x2) || targetX > Math.max(x1, x2);
      return {
        value,
        slope,
        note: outside
          ? "Extrapolation: the target lies outside the segment between the points."
          : "Interpolation: the target lies between the points.",
      };
    },
  }),

  defineCalculator({
    id: "polynomial_interpolation_calculator",
    name: "Polynomial interpolation calculator",
    slug: "polynomial-interpolation",
    topic: "mathematics",
    description:
      "Fit the unique polynomial through point pairs and evaluate it at a target x.",
    keywords: [
      "Lagrange interpolation",
      "Newton divided differences",
      "fit points",
    ],
    formula: {
      id: "calculus.polynomial_interpolation",
      expression: "p(x) = Σ yᵢ·∏_{j≠i} (x − xⱼ) / (xᵢ − xⱼ)",
      variables: "point pairs (xᵢ, yᵢ), target x",
      assumptions: [
        "Requires at least two points with distinct x values; at most 50 points are accepted.",
        "High-degree interpolation can oscillate (Runge phenomenon) between points.",
      ],
      source: "Lagrange interpolation / Newton divided differences",
    },
    fields: [
      {
        key: "points",
        label: "Points (x, y per line)",
        kind: "text",
        default: "0, 1\n1, 2\n2, 5",
        rows: 4,
        hint: "One pair per line, for example 0, 1.",
      },
      { key: "targetX", label: "Evaluate at x", kind: "number", default: 3 },
    ],
    outputs: [
      { key: "value", label: "p(target)", kind: "number" },
      { key: "degree", label: "Polynomial degree", kind: "integer" },
      {
        key: "coefficients",
        label: "Divided-difference coefficients",
        kind: "numbers",
      },
    ],
    example: { points: "0, 1\n1, 2\n2, 5", targetX: 3 },
    compute: (input) => {
      const points = parsePointPairs(inputString(input, "points"));
      const targetX = inputNumber(input, "targetX");
      const coefficients = points.map((point) => point.y);
      for (let order = 1; order < points.length; order++) {
        for (let index = points.length - 1; index >= order; index--) {
          const denominator = points[index]!.x - points[index - order]!.x;
          if (Math.abs(denominator) < 1e-12)
            throw new Error(
              "Every point must have a distinct x value for polynomial interpolation.",
            );
          coefficients[index] =
            (coefficients[index]! - coefficients[index - 1]!) / denominator;
        }
      }
      let value = coefficients[points.length - 1]!;
      for (let index = points.length - 2; index >= 0; index--)
        value = value * (targetX - points[index]!.x) + coefficients[index]!;
      if (!Number.isFinite(value))
        throw new Error("The interpolated value is not finite.");
      return {
        value,
        degree: points.length - 1,
        coefficients,
      };
    },
  }),

  defineCalculator({
    id: "eulers_method_calculator",
    name: "Euler's method calculator",
    slug: "eulers-method",
    topic: "mathematics",
    description:
      "Approximate the solution of y′ = f(x, y) with Euler's method.",
    keywords: ["Euler method", "ODE step", "initial value problem"],
    formula: {
      id: "calculus.eulers_method",
      expression: "yₙ₊₁ = yₙ + h·f(xₙ, yₙ), xₙ₊₁ = xₙ + h",
      variables: "f = dy/dx expression, (x₀, y₀) = initial condition, h = step",
      assumptions: [
        "Euler's method is first order, so the result is an approximation.",
        "At most 1,000 steps are allowed; the step is adjusted to land exactly on the target x.",
      ],
      source: "Explicit Euler method",
    },
    fields: [
      {
        key: "expression",
        label: "dy/dx = f(x, y)",
        kind: "text",
        default: "x + y",
        rows: 2,
      },
      { key: "x0", label: "Initial x₀", kind: "number", default: 0 },
      { key: "y0", label: "Initial y₀", kind: "number", default: 1 },
      { key: "step", label: "Step size h", kind: "number", default: 0.1 },
      { key: "targetX", label: "Target x", kind: "number", default: 1 },
    ],
    outputs: [
      { key: "result", label: "Approximate y", kind: "number" },
      { key: "steps", label: "Steps", kind: "integer" },
      { key: "finalX", label: "Final x", kind: "number" },
      { key: "note", label: "Note", kind: "text" },
    ],
    example: { expression: "x + y", x0: 0, y0: 1, step: 0.1, targetX: 1 },
    compute: (input) => {
      const expression = inputString(input, "expression");
      const x0 = inputNumber(input, "x0");
      let y = inputNumber(input, "y0");
      const step = inputNumber(input, "step");
      const targetX = inputNumber(input, "targetX");
      if (step === 0) throw new Error("The step size must not be zero.");
      const delta = targetX - x0;
      if (delta === 0)
        throw new Error("The target x must differ from the initial x.");
      if (Math.sign(delta) !== Math.sign(step))
        throw new Error(
          "The step size must move from the initial x toward the target x.",
        );
      const steps = Math.ceil(Math.abs(delta / step));
      if (steps > 1000)
        throw new Error(
          "That would need more than 1,000 steps; increase the step size.",
        );
      const h = delta / steps;
      let x = x0;
      for (let index = 0; index < steps; index++) {
        const slope = valueAt(expression, { x, y });
        if (!Number.isFinite(slope))
          throw new Error(`The slope is not finite at x = ${formatValue(x)}.`);
        y += h * slope;
        x += h;
      }
      if (!Number.isFinite(y))
        throw new Error("The approximation overflowed to a non-finite value.");
      return {
        result: y,
        steps,
        finalX: x,
        note: `Euler approximation with ${steps} step(s) of h = ${formatValue(h)}.`,
      };
    },
  }),
];
