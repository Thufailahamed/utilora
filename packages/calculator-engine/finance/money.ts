import { Decimal } from "../index.ts";
import {
  CURRENCY_INFO,
  assertCurrency,
  assertFiniteNumber,
  type CurrencyCode,
} from "./types.ts";

/** Round a monetary value to the currency's minor unit using half-even. */
export function roundMoney(value: number, currency: CurrencyCode = "USD") {
  assertFiniteNumber(value, "Amount");
  const info = CURRENCY_INFO[assertCurrency(currency)];
  return Decimal.from(value).round(info.decimals, "half-even").toNumber();
}

/** Deterministic money text, for engine outputs that need a readable amount. */
export function formatMoney(
  value: number,
  currency: CurrencyCode = "USD",
): string {
  const info = CURRENCY_INFO[assertCurrency(currency)];
  const rounded = roundMoney(value, currency);
  const fixed = Decimal.from(rounded)
    .round(info.decimals, "half-even")
    .toString({ trimTrailingZeros: false });
  const [whole, fraction] = fixed.split(".");
  const sign = whole!.startsWith("-") ? "-" : "";
  const digits = sign ? whole!.slice(1) : whole!;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return `${info.code} ${sign}${grouped}${fraction ? `.${fraction}` : ""}`;
}

export function formatPercent(value: number, places = 2): string {
  assertFiniteNumber(value, "Percentage");
  return `${Decimal.from(value).round(places, "half-even").toString()}%`;
}

/** Round a percentage for compact numeric outputs. */
export function roundPercent(value: number, places = 4): number {
  return Decimal.from(value).round(places, "half-even").toNumber();
}

/** Sum monetary values without accumulating binary floating-point drift. */
export function sumMoney(values: readonly number[]): number {
  return values
    .reduce((total, value) => total.add(value), Decimal.from(0))
    .toNumber();
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
