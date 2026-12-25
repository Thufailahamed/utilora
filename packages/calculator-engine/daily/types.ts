/**
 * Shared vocabulary for the Daily utility engine.
 *
 * Daily utilities are pure: dates and "now" always arrive as input values,
 * never from the system clock. The interactive website supplies live values and
 * stores personal data locally; the engine only computes.
 */

export const WEEKDAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

export const WEEKDAY_SHORT = [
  "Mon",
  "Tue",
  "Wed",
  "Thu",
  "Fri",
  "Sat",
  "Sun",
] as const;

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

export const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

/** Maximum rows accepted from a line-based text field. */
export const MAX_ROWS = 200;

export const DAILY_LIMITS = {
  rows: MAX_ROWS,
  textLength: 20_000,
  occurrences: 500,
  items: 500,
} as const;

export function assertFinite(value: number, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new Error(`${label} must be a finite number.`);
  return value;
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function round(value: number, places = 2): number {
  const factor = 10 ** places;
  return (
    Math.round((value + Number.EPSILON * Math.sign(value)) * factor) / factor
  );
}

/** Split a textarea into trimmed, non-empty lines with a hard row cap. */
export function splitLines(text: string, limit: number = MAX_ROWS): string[] {
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length > limit) throw new Error(`Enter at most ${limit} lines.`);
  return lines;
}

/** Parse `a | b | c` rows, enforcing a column range and a row cap. */
export function parseRows(
  text: string,
  options: {
    min: number;
    max?: number;
    limit?: number;
    label?: string;
  },
): string[][] {
  const label = options.label ?? "Rows";
  const max = options.max ?? options.min;
  return splitLines(text, options.limit).map((line, index) => {
    const cells = line.split("|").map((cell) => cell.trim());
    if (cells.length < options.min || cells.length > max)
      throw new Error(
        `${label} line ${index + 1} needs ${options.min === max ? options.min : `${options.min}–${max}`} columns separated by “|”.`,
      );
    return cells;
  });
}

/** Parse a loose number: allows thousands separators, currency symbols and %. */
export function toNumber(value: string, label: string): number {
  const cleaned = value
    .replace(/[,\s]/g, "")
    .replace(/^[A-Z]{3}/, "")
    .replace(/[$€£¥₹₨₩₪₫₴₦₱฿]/gu, "")
    .replace(/%$/, "");
  if (cleaned === "") throw new Error(`${label} is required.`);
  const number = Number(cleaned);
  if (!Number.isFinite(number))
    throw new Error(`${label} “${value}” is not a number.`);
  return number;
}

export function toOptionalNumber(value: string, fallback: number): number {
  return value.trim() === "" ? fallback : toNumber(value, "Value");
}

export function parseYesNo(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  if (["y", "yes", "true", "1", "done", "x", "✓"].includes(normalized))
    return true;
  if (["", "n", "no", "false", "0", "todo", "pending"].includes(normalized))
    return false;
  throw new Error(`“${value}” is not a yes/no value.`);
}

/** Format a plain number without locale surprises (deterministic outputs). */
export function formatNumber(value: number, places = 2): string {
  if (!Number.isFinite(value)) return "0";
  const fixed = value.toFixed(places);
  const [whole, fraction] = fixed.split(".");
  const sign = whole!.startsWith("-") ? "-" : "";
  const digits = sign ? whole!.slice(1) : whole!;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${sign}${grouped}${fraction ? `.${fraction}` : ""}`;
}

/** Format a duration given in minutes as `1h 30m`. */
export function formatMinutes(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest}m`;
  if (rest === 0) return `${hours}h`;
  return `${hours}h ${rest}m`;
}

/** Percent of a whole, 0 when the whole is 0. */
export function percentOf(part: number, whole: number): number {
  if (whole === 0) return 0;
  return round((part / whole) * 100, 2);
}

/** Stable id from a label, used by the interactive workspace. */
export function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .slice(0, 60);
}
