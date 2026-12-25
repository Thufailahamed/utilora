import {
  defineCalculator,
  type CalculatorField,
  type CalculatorInput,
  type CalculatorOutputSpec,
  type CalculatorSpec,
} from "../core/spec.ts";

export type DailyTopic =
  | "time"
  | "productivity"
  | "calendar"
  | "travel"
  | "shopping"
  | "household"
  | "cooking"
  | "family"
  | "decisions"
  | "digital";

export const TIMER_DISCLAIMER =
  "Browser timers are best-effort: alarms can be late or silent when the tab is closed, the device sleeps or the browser throttles background work.";

export const ESTIMATE_DISCLAIMER =
  "This is an estimate based on the values you enter. Appliance ratings, tariffs and distances vary; check your bill or meter.";

export const FOOD_DISCLAIMER =
  "Expiry dates and substitutions are general guidance, not a food-safety guarantee. When in doubt, throw it out.";

export const PLANNING_DISCLAIMER =
  "Generated plans are starting drafts from explicit rules, not professional advice.";

export const DECISION_DISCLAIMER =
  "Scores make your own criteria transparent; they do not make a decision objectively correct.";

/** Wrap a spec with the Daily division and its subcategory topic. */
export function dailyCalculator(
  spec: Omit<CalculatorSpec, "division">,
): CalculatorSpec {
  return defineCalculator({ ...spec, division: "daily" });
}

export function numberField(
  key: string,
  label: string,
  defaultValue: number,
  options: { min?: number; max?: number; step?: number; hint?: string } = {},
): CalculatorField {
  return { key, label, kind: "number", default: defaultValue, ...options };
}

export function textField(
  key: string,
  label: string,
  defaultValue: string,
  options: { rows?: number; hint?: string } = {},
): CalculatorField {
  return {
    key,
    label,
    kind: "text",
    default: defaultValue,
    rows: options.rows ?? 4,
    ...(options.hint ? { hint: options.hint } : {}),
  };
}

export function selectField(
  key: string,
  label: string,
  defaultValue: string,
  options: readonly string[],
  hint?: string,
): CalculatorField {
  return {
    key,
    label,
    kind: "select",
    default: defaultValue,
    options: [...options],
    ...(hint ? { hint } : {}),
  };
}

export function booleanField(
  key: string,
  label: string,
  defaultValue = false,
  hint?: string,
): CalculatorField {
  return {
    key,
    label,
    kind: "boolean",
    default: defaultValue,
    ...(hint ? { hint } : {}),
  };
}

export function numberOutput(
  key: string,
  label: string,
  unit?: string,
): CalculatorOutputSpec {
  return { key, label, kind: "number", ...(unit ? { unit } : {}) };
}

export function integerOutput(
  key: string,
  label: string,
  unit?: string,
): CalculatorOutputSpec {
  return { key, label, kind: "integer", ...(unit ? { unit } : {}) };
}

export function moneyOutput(key: string, label: string): CalculatorOutputSpec {
  return { key, label, kind: "number", format: "currency" };
}

export function percentOutput(
  key: string,
  label: string,
): CalculatorOutputSpec {
  return { key, label, kind: "number", format: "percent" };
}

export function textOutput(key: string, label: string): CalculatorOutputSpec {
  return { key, label, kind: "text" };
}

export function booleanOutput(
  key: string,
  label: string,
): CalculatorOutputSpec {
  return { key, label, kind: "boolean" };
}

export function listOutput(key: string, label: string): CalculatorOutputSpec {
  return { key, label, kind: "texts" };
}

export function seriesOutput(key: string, label: string): CalculatorOutputSpec {
  return { key, label, kind: "numbers", chart: true };
}

export function readString(input: CalculatorInput, key: string): string {
  const value = input[key];
  return typeof value === "string" ? value : "";
}
