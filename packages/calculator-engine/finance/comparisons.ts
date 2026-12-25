import { roundMoney } from "./money.ts";

function assertAmount(value: number, label: string) {
  if (!Number.isFinite(value) || value < 0)
    throw new Error(`${label} must be zero or more.`);
}

export type InsuranceQuote = {
  name: string;
  annualPremium: number;
  deductible: number;
  annualFees: number;
};

export function compareInsuranceQuotes(options: {
  quotes: readonly InsuranceQuote[];
  claimChancePct: number;
  claimAmount: number;
}) {
  if (options.quotes.length < 2 || options.quotes.length > 3)
    throw new Error("Enter two or three quotes.");
  assertAmount(options.claimAmount, "Typical claim");
  assertAmount(options.claimChancePct, "Claim chance");
  if (options.claimChancePct > 100)
    throw new Error("Claim chance must not be more than 100%.");
  const chance = options.claimChancePct / 100;
  const rows = options.quotes.map((quote) => {
    assertAmount(quote.annualPremium, `${quote.name} premium`);
    assertAmount(quote.deductible, `${quote.name} deductible`);
    assertAmount(quote.annualFees, `${quote.name} fees`);
    const fixed = quote.annualPremium + quote.annualFees;
    const outOfPocket = Math.min(quote.deductible, options.claimAmount);
    return {
      name: quote.name,
      fixed,
      outOfPocket,
      expected: fixed + chance * outOfPocket,
      withClaim: fixed + outOfPocket,
    };
  });
  const ranked = [...rows].sort((a, b) => a.expected - b.expected);
  const best = ranked[0]!;
  const next = ranked[1]!;
  // Claim chance at which the two cheapest quotes cost the same.
  const slope = best.outOfPocket - next.outOfPocket;
  const breakEven = slope === 0 ? null : (next.fixed - best.fixed) / slope;
  return {
    rows,
    cheapest: best.name,
    expectedSaving: roundMoney(next.expected - best.expected),
    breakEven:
      breakEven !== null && breakEven >= 0 && breakEven <= 1
        ? `${best.name} and ${next.name} cost the same at a ${(breakEven * 100).toFixed(1)}% yearly claim chance.`
        : `No claim chance from 0 to 100% changes the order of ${best.name} and ${next.name}.`,
  };
}

export type SaasPlan = {
  name: string;
  monthlyBase: number;
  pricePerSeat: number;
  includedSeats: number;
  discountPct: number;
  setupFee: number;
};

export const MAX_SEAT_SCAN = 500;

function planCost(plan: SaasPlan, seats: number, months: number) {
  const monthly =
    plan.monthlyBase +
    Math.max(0, seats - plan.includedSeats) * plan.pricePerSeat;
  return plan.setupFee + months * monthly * (1 - plan.discountPct / 100);
}

export function compareSaasPlans(options: {
  plans: readonly SaasPlan[];
  seats: number;
  months: number;
}) {
  const { plans, seats, months } = options;
  if (plans.length < 2 || plans.length > 3)
    throw new Error("Enter two or three plans.");
  if (!Number.isInteger(seats) || seats < 1 || seats > 100_000)
    throw new Error("Seats must be a whole number from 1 to 100,000.");
  if (!Number.isInteger(months) || months < 1 || months > 120)
    throw new Error("Months must be a whole number from 1 to 120.");
  for (const plan of plans) {
    assertAmount(plan.monthlyBase, `${plan.name} base price`);
    assertAmount(plan.pricePerSeat, `${plan.name} seat price`);
    assertAmount(plan.includedSeats, `${plan.name} included seats`);
    assertAmount(plan.setupFee, `${plan.name} setup fee`);
    assertAmount(plan.discountPct, `${plan.name} discount`);
    if (plan.discountPct > 100)
      throw new Error(`${plan.name} discount must not be more than 100%.`);
  }
  const rows = plans.map((plan) => {
    const total = planCost(plan, seats, months);
    return {
      name: plan.name,
      total,
      perSeatMonth: total / seats / months,
    };
  });
  const ranked = [...rows].sort((a, b) => a.total - b.total);
  const cheapestAt = (size: number) =>
    plans.reduce((best, plan) =>
      planCost(plan, size, months) < planCost(best, size, months) ? plan : best,
    ).name;
  const bands: string[] = [];
  let start = 1;
  let current = cheapestAt(1);
  for (let size = 2; size <= MAX_SEAT_SCAN + 1; size += 1) {
    const name = size <= MAX_SEAT_SCAN ? cheapestAt(size) : "";
    if (name === current) continue;
    bands.push(
      `${start === size - 1 ? `${start}` : `${start}–${size - 1}`} seats: ${current}`,
    );
    start = size;
    current = name;
  }
  return {
    rows,
    cheapest: ranked[0]!.name,
    saving: roundMoney(ranked[ranked.length - 1]!.total - ranked[0]!.total),
    bands,
  };
}
