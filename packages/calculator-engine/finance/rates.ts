import {
  COMPOUNDING_PER_YEAR,
  assertFiniteNumber,
  assertRate,
  type CompoundingFrequency,
} from "./types.ts";

/** Convert a nominal annual percentage rate to an effective annual rate. */
export function effectiveAnnualRate(
  annualRatePct: number,
  compounding: CompoundingFrequency,
): number {
  assertRate(annualRatePct);
  const rate = annualRatePct / 100;
  const periods = COMPOUNDING_PER_YEAR[compounding];
  if (periods === 0) return Math.expm1(rate);
  if (periods === 1) return rate;
  return Math.pow(1 + rate / periods, periods) - 1;
}

/** Nominal annual rate for a target effective annual rate. */
export function nominalAnnualRate(
  effectivePct: number,
  compounding: CompoundingFrequency,
): number {
  assertRate(effectivePct);
  const effective = effectivePct / 100;
  if (effective <= -1) throw new Error("The effective rate is out of range.");
  const periods = COMPOUNDING_PER_YEAR[compounding];
  if (periods === 0) return Math.log1p(effective) * 100;
  if (periods === 1) return effective * 100;
  return (Math.pow(1 + effective, 1 / periods) - 1) * periods * 100;
}

/** Effective rate for one contribution/payment period from an annual EAR. */
export function periodicRateFromEffective(
  effectiveAnnual: number,
  periodsPerYear: number,
): number {
  assertFiniteNumber(effectiveAnnual, "Effective annual rate");
  if (effectiveAnnual <= -1)
    throw new Error("The effective annual rate must be greater than -100%.");
  if (!Number.isFinite(periodsPerYear) || periodsPerYear <= 0)
    throw new Error("Periods per year must be greater than zero.");
  if (effectiveAnnual === 0) return 0;
  return Math.pow(1 + effectiveAnnual, 1 / periodsPerYear) - 1;
}

/** Fisher real return from a nominal return and inflation rate. */
export function realRate(nominalPct: number, inflationPct: number): number {
  assertRate(nominalPct, "Nominal return");
  assertRate(inflationPct, "Inflation");
  if (inflationPct <= -100) throw new Error("Inflation must exceed -100%.");
  return ((1 + nominalPct / 100) / (1 + inflationPct / 100) - 1) * 100;
}

/** Combine a gross return with an annual fee drag. */
export function netOfFeeRate(grossPct: number, feePct: number): number {
  assertRate(grossPct, "Gross return");
  assertRate(feePct, "Fee");
  if (feePct <= -100) throw new Error("The fee must exceed -100%.");
  return ((1 + grossPct / 100) / (1 + feePct / 100) - 1) * 100;
}

/** Annual percentage rate implied by a nominal periodic rate. */
export function annualPercentageRate(
  periodicRate: number,
  periodsPerYear: number,
): number {
  assertFiniteNumber(periodicRate, "Periodic rate");
  if (!Number.isFinite(periodsPerYear) || periodsPerYear <= 0)
    throw new Error("Periods per year must be greater than zero.");
  return periodicRate * periodsPerYear * 100;
}
