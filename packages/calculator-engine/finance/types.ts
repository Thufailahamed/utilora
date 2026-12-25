/**
 * Shared finance vocabulary.
 *
 * These types describe inputs and intermediate results only. The website
 * formats money with `Intl.NumberFormat`; the engine keeps numeric values so
 * API, MCP, SDK and CLI consumers receive the same precision.
 */

export const CURRENCIES = [
  "USD",
  "EUR",
  "GBP",
  "AED",
  "SAR",
  "LKR",
  "INR",
  "SGD",
  "AUD",
  "CAD",
  "MYR",
  "JPY",
] as const;

export type CurrencyCode = (typeof CURRENCIES)[number];

export type CurrencyInfo = {
  code: CurrencyCode;
  name: string;
  locale: string;
  /** Minor-unit digits used for display rounding. */
  decimals: number;
};

export const CURRENCY_INFO: Record<CurrencyCode, CurrencyInfo> = {
  USD: { code: "USD", name: "US dollar", locale: "en-US", decimals: 2 },
  EUR: { code: "EUR", name: "Euro", locale: "de-DE", decimals: 2 },
  GBP: { code: "GBP", name: "British pound", locale: "en-GB", decimals: 2 },
  AED: {
    code: "AED",
    name: "UAE dirham",
    locale: "en-AE",
    decimals: 2,
  },
  SAR: {
    code: "SAR",
    name: "Saudi riyal",
    locale: "en-SA",
    decimals: 2,
  },
  LKR: {
    code: "LKR",
    name: "Sri Lankan rupee",
    locale: "en-LK",
    decimals: 2,
  },
  INR: { code: "INR", name: "Indian rupee", locale: "en-IN", decimals: 2 },
  SGD: {
    code: "SGD",
    name: "Singapore dollar",
    locale: "en-SG",
    decimals: 2,
  },
  AUD: {
    code: "AUD",
    name: "Australian dollar",
    locale: "en-AU",
    decimals: 2,
  },
  CAD: {
    code: "CAD",
    name: "Canadian dollar",
    locale: "en-CA",
    decimals: 2,
  },
  MYR: {
    code: "MYR",
    name: "Malaysian ringgit",
    locale: "en-MY",
    decimals: 2,
  },
  JPY: { code: "JPY", name: "Japanese yen", locale: "ja-JP", decimals: 0 },
};

export const COMPOUNDING_OPTIONS = [
  "annually",
  "semiannually",
  "quarterly",
  "monthly",
  "weekly",
  "daily",
  "continuous",
] as const;

export type CompoundingFrequency = (typeof COMPOUNDING_OPTIONS)[number];

export const COMPOUNDING_PER_YEAR: Record<CompoundingFrequency, number> = {
  annually: 1,
  semiannually: 2,
  quarterly: 4,
  monthly: 12,
  weekly: 52,
  daily: 365,
  continuous: 0,
};

export const CONTRIBUTION_FREQUENCIES = [
  "monthly",
  "quarterly",
  "annually",
] as const;

export type ContributionFrequency = (typeof CONTRIBUTION_FREQUENCIES)[number];

export const CONTRIBUTIONS_PER_YEAR: Record<ContributionFrequency, number> = {
  monthly: 12,
  quarterly: 4,
  annually: 1,
};

export const PAYMENT_TIMINGS = ["end", "begin"] as const;
export type PaymentTiming = (typeof PAYMENT_TIMINGS)[number];

export type AmortizationRow = {
  period: number;
  payment: number;
  interest: number;
  principal: number;
  balance: number;
};

export type AmortizationResult = {
  payment: number;
  rows: AmortizationRow[];
  totalInterest: number;
  totalPaid: number;
  periods: number;
  balanceSeries: number[];
  interestSeries: number[];
  principalSeries: number[];
};

export type DebtEntry = {
  name: string;
  balance: number;
  rate: number;
  minimum: number;
};

export type SeriesPoint = {
  period: number;
  value: number;
};

export function assertFiniteNumber(value: number, label: string): number {
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new Error(`${label} must be a finite number.`);
  return value;
}

export function assertFiniteNonNegative(value: number, label: string): number {
  assertFiniteNumber(value, label);
  if (value < 0) throw new Error(`${label} must not be negative.`);
  return value;
}

export function assertBoundedYears(value: number, label = "Years"): number {
  assertFiniteNumber(value, label);
  if (value <= 0) throw new Error(`${label} must be greater than zero.`);
  if (value > 120) throw new Error(`${label} must be 120 or fewer.`);
  return value;
}

export function assertRate(value: number, label = "Rate"): number {
  assertFiniteNumber(value, label);
  if (value <= -100) throw new Error(`${label} must be greater than -100%.`);
  if (value > 1_000) throw new Error(`${label} is unreasonably large.`);
  return value;
}

export function assertCurrency(value: string): CurrencyCode {
  if (!(value in CURRENCY_INFO))
    throw new Error(`Unsupported currency “${value}”.`);
  return value as CurrencyCode;
}

/** Clamp long projection series so tool outputs stay bounded. */
export function sampleSeries(
  values: readonly number[],
  maxPoints = 120,
): number[] {
  if (values.length <= maxPoints) return values.map((value) => value);
  const step = (values.length - 1) / (maxPoints - 1);
  return Array.from({ length: maxPoints }, (_, index) => {
    const position = index === maxPoints - 1 ? values.length - 1 : index * step;
    const lower = Math.floor(position);
    const upper = Math.min(values.length - 1, Math.ceil(position));
    const fraction = position - lower;
    return values[lower]! * (1 - fraction) + values[upper]! * fraction;
  });
}
