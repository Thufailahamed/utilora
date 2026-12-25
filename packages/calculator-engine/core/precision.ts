/** Rounding, significant figures and display helpers shared by calculators. */
import { gcd } from "./math.ts";

export function roundTo(value: number, places = 6): number {
  if (!Number.isFinite(value)) return value;
  const factor = 10 ** Math.max(0, Math.min(15, Math.trunc(places)));
  return (
    Math.round((value + Math.sign(value) * Number.EPSILON) * factor) / factor
  );
}

export function toSignificantFigures(value: number, digits: number): number {
  if (!Number.isFinite(value) || value === 0) return value;
  const bounded = Math.max(1, Math.min(15, Math.trunc(digits)));
  return Number(value.toPrecision(bounded));
}

export function countSignificantFigures(raw: string): number {
  const text = raw.trim().replace(/^[+-]/, "");
  if (!text) throw new Error("Enter a number.");
  if (!/^\d*\.?\d*(?:[eE][+-]?\d+)?$/.test(text) || !/\d/.test(text))
    throw new Error("Enter a decimal number.");
  const [mantissa] = text.split(/[eE]/);
  const hasDecimal = (mantissa ?? "").includes(".");
  const digitsOnly = (mantissa ?? "").replace(".", "");
  if (!/[1-9]/.test(digitsOnly)) return digitsOnly.length;
  const trimmed = digitsOnly.replace(/^0+/, "");
  const withoutTrailing = hasDecimal ? trimmed : trimmed.replace(/0+$/, "");
  return withoutTrailing.length;
}

export function percentChange(from: number, to: number): number {
  if (from === 0) throw new Error("The starting value must not be zero.");
  return ((to - from) / Math.abs(from)) * 100;
}

export function percentDifference(a: number, b: number): number {
  const average = (Math.abs(a) + Math.abs(b)) / 2;
  if (average === 0) return 0;
  return (Math.abs(a - b) / average) * 100;
}

export function formatNumber(
  value: number,
  options: { maxSignificant?: number; grouping?: boolean } = {},
): string {
  if (!Number.isFinite(value)) return String(value);
  const maxSignificant = options.maxSignificant ?? 12;
  const rounded = Number(value.toPrecision(maxSignificant));
  const plain =
    Math.abs(rounded) !== 0 &&
    (Math.abs(rounded) >= 1e15 || Math.abs(rounded) < 1e-6)
      ? rounded.toExponential(6).replace(/\.?0+e/, "e")
      : String(rounded);
  if (!options.grouping) return plain;
  const [whole, fraction] = plain.split(".");
  const grouped = whole!.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return fraction ? `${grouped}.${fraction}` : grouped;
}

/** Round a list of numbers for compact, deterministic output. */
export function roundList(values: readonly number[], places = 6): number[] {
  return values.map((value) => roundTo(value, places));
}

/** Format a fraction as a mixed number when possible. */
export function mixedNumber(
  numerator: number,
  denominator: number,
): { whole: number; numerator: number; denominator: number } {
  if (!Number.isInteger(numerator) || !Number.isInteger(denominator))
    throw new Error("The fraction parts must be whole numbers.");
  if (denominator === 0) throw new Error("The denominator must not be zero.");
  const sign = denominator < 0 ? -1 : 1;
  const n = numerator * sign;
  const d = Math.abs(denominator);
  const whole = Math.trunc(n / d);
  let remainder = Math.abs(n % d);
  if (remainder === 0) return { whole, numerator: 0, denominator: d };
  const divisor = gcd(remainder, d);
  remainder /= divisor;
  const reducedDenominator = d / divisor;
  if (whole === 0 && n < 0)
    return { whole: 0, numerator: -remainder, denominator: reducedDenominator };
  return { whole, numerator: remainder, denominator: reducedDenominator };
}
