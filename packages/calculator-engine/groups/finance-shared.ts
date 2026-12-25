import {
  defineCalculator,
  type CalculatorField,
  type CalculatorOutputSpec,
  type CalculatorSpec,
  type CalculatorInput,
} from "../core/spec.ts";
import {
  COMPOUNDING_OPTIONS,
  CONTRIBUTION_FREQUENCIES,
  CURRENCIES,
  PAYMENT_TIMINGS,
  type CurrencyCode,
} from "../finance/types.ts";

export type FinanceTopic =
  | "investing"
  | "loans"
  | "mortgages"
  | "savings"
  | "retirement"
  | "stocks"
  | "income-tax"
  | "business"
  | "budgeting"
  | "percentages";

export const INVESTMENT_DISCLAIMER =
  "Projections are hypothetical, assume a constant return, and are not guaranteed. Investments can lose value; actual returns vary.";

export const LOAN_DISCLAIMER =
  "This is an estimate using a fixed rate and regular payments. Lender fees, escrow, rate changes and approval criteria may produce different terms.";

export const TAX_DISCLAIMER =
  "Tax results are estimates for the selected jurisdiction and tax year only. They are not tax advice and omit credits, state or local taxes and personal circumstances.";

export const GENERAL_DISCLAIMER =
  "This calculator is educational and does not provide personalized financial advice.";

/** Wrap a finance spec with the Finance division and its subcategory topic. */
export function financeCalculator(
  spec: Omit<CalculatorSpec, "division">,
): CalculatorSpec {
  return defineCalculator({ ...spec, division: "finance" });
}

export function numberField(
  key: string,
  label: string,
  defaultValue: number,
  options: {
    min?: number;
    max?: number;
    step?: number;
    hint?: string;
  } = {},
): CalculatorField {
  return {
    key,
    label,
    kind: "number",
    default: defaultValue,
    ...options,
  };
}

export function percentField(
  key: string,
  label: string,
  defaultValue: number,
  options: { min?: number; max?: number; hint?: string } = {},
): CalculatorField {
  return numberField(key, label, defaultValue, {
    min: options.min ?? -100,
    max: options.max ?? 1_000,
    step: 0.1,
    hint: options.hint ?? "Percent (%)",
  });
}

export function yearsField(
  key = "years",
  label = "Years",
  defaultValue = 10,
): CalculatorField {
  return numberField(key, label, defaultValue, {
    min: 0.1,
    max: 120,
    step: 0.5,
  });
}

export function currencyField(
  defaultValue: CurrencyCode = "USD",
): CalculatorField {
  return {
    key: "currency",
    label: "Currency",
    kind: "select",
    default: defaultValue,
    options: [...CURRENCIES],
    hint: "Used for labels and rounding; no exchange rate is applied.",
  };
}

export function compoundingField(
  defaultValue: string = "annually",
): CalculatorField {
  return {
    key: "compounding",
    label: "Compounding",
    kind: "select",
    default: defaultValue,
    options: [...COMPOUNDING_OPTIONS],
  };
}

export function contributionFrequencyField(
  defaultValue: string = "monthly",
): CalculatorField {
  return {
    key: "contributionFrequency",
    label: "Contribution frequency",
    kind: "select",
    default: defaultValue,
    options: [...CONTRIBUTION_FREQUENCIES],
  };
}

export function timingField(defaultValue: string = "end"): CalculatorField {
  return {
    key: "timing",
    label: "Payment timing",
    kind: "select",
    default: defaultValue,
    options: [...PAYMENT_TIMINGS],
    hint: "Beginning-of-period payments earn one extra period.",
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

export function moneyOutput(key: string, label: string): CalculatorOutputSpec {
  return { key, label, kind: "number", format: "currency" };
}

export function percentOutput(
  key: string,
  label: string,
): CalculatorOutputSpec {
  return { key, label, kind: "number", format: "percent" };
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

export function textOutput(key: string, label: string): CalculatorOutputSpec {
  return { key, label, kind: "text" };
}

export function seriesOutput(key: string, label: string): CalculatorOutputSpec {
  return { key, label, kind: "numbers", chart: true };
}

export function labelsOutput(key: string, label: string): CalculatorOutputSpec {
  return { key, label, kind: "texts", chart: true };
}

export function listOutput(key: string, label: string): CalculatorOutputSpec {
  return { key, label, kind: "texts" };
}

export function readCurrency(input: CalculatorInput): CurrencyCode {
  const value = input.currency;
  return typeof value === "string" &&
    (CURRENCIES as readonly string[]).includes(value)
    ? (value as CurrencyCode)
    : "USD";
}
