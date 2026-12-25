import { describe, expect, it } from "vitest";
import { getCalculator } from "../packages/calculator-engine/catalog.ts";
import {
  TAX_JURISDICTIONS,
  compareSaasPlans,
  progressiveTax,
} from "../packages/calculator-engine/finance/index.ts";

function run(id: string, input: Record<string, unknown> = {}) {
  const spec = getCalculator(id);
  if (!spec) throw new Error(`Unknown calculator ${id}`);
  return spec.compute({ ...spec.example, ...input });
}

describe("US federal 2026 rules", () => {
  // Cumulative tax at the top of each 35% band, from Rev. Proc. 2025-32.
  const published = {
    single: [640_600, 192_979.25],
    married_jointly: [768_700, 206_583.5],
    married_separately: [384_350, 103_291.75],
    head_of_household: [640_600, 191_171],
  } as const;

  it("matches the published cumulative tax for every filing status", () => {
    const rules = TAX_JURISDICTIONS.find((i) => i.id === "us-federal-2026")!;
    for (const [status, [income, tax]] of Object.entries(published))
      expect(
        progressiveTax(income, rules.brackets[status as "single"]).tax,
        status,
      ).toBeCloseTo(tax, 2);
  });
});

describe("freelance tax", () => {
  it("matches a hand-worked 2026 single filer", () => {
    expect(run("freelance_tax")).toMatchObject({
      netProfit: 80000,
      selfEmploymentTax: 11303.64,
      halfSeDeduction: 5651.82,
      taxableIncome: 58248.18,
      incomeTax: 7526.6,
      totalTax: 18830.24,
      quarterlyPayment: 4707.56,
      takeHome: 61169.76,
    });
  });

  it("charges no self-employment tax below $400 of net earnings", () => {
    expect(
      run("freelance_tax", { revenue: 400, expenses: 0 }).selfEmploymentTax,
    ).toBe(0);
  });

  it("counts W-2 wages against the Social Security wage base", () => {
    // Wages already fill the base, so only 2.9% and 0.9% Medicare remain.
    const result = run("freelance_tax", {
      revenue: 100000,
      expenses: 0,
      w2Wages: 200000,
    });
    expect(result.selfEmploymentTax).toBeCloseTo(92350 * 0.038, 2);
  });
});

describe("solar ROI", () => {
  it("computes a flat cash flow exactly", () => {
    expect(
      run("solar_panel_roi", {
        systemCost: 10000,
        annualProductionKwh: 5000,
        selfUsePct: 100,
        electricityPrice: 0.2,
        priceIncreasePct: 0,
        degradationPct: 0,
        annualMaintenance: 0,
        years: 20,
        discountRatePct: 0,
      }),
    ).toMatchObject({
      payback: "10.0 years",
      lifetimeSavings: 20000,
      netProfit: 10000,
      roiPct: 100,
      npv: 10000,
    });
  });

  it("says when the cost is never recovered", () => {
    expect(run("solar_panel_roi", { systemCost: 1e9 }).payback).toBe(
      "Not within 25 years",
    );
  });

  it("rejects incentives that cover the whole cost", () => {
    expect(() => run("solar_panel_roi", { incentives: 18000 })).toThrow();
  });
});

describe("car insurance comparison", () => {
  it("ranks by expected cost and finds the break-even chance", () => {
    expect(run("car_insurance_comparison")).toMatchObject({
      cheapest: "Quote B",
      expectedSaving: 150,
      expectedCosts: [1550, 1400],
      breakEven:
        "Quote B and Quote A cost the same at a 25.0% yearly claim chance.",
    });
  });
});

describe("SaaS pricing comparison", () => {
  it("totals each plan over the term", () => {
    expect(run("saas_pricing_comparison")).toMatchObject({
      totals: [2160, 1860, 3588],
      cheapest: "Plan B",
      saving: 1728,
    });
  });

  it("reports contiguous team-size bands up to 500 seats", () => {
    const bands = compareSaasPlans({
      seats: 1,
      months: 1,
      plans: [
        {
          name: "Seat",
          monthlyBase: 0,
          pricePerSeat: 10,
          includedSeats: 0,
          discountPct: 0,
          setupFee: 0,
        },
        {
          name: "Flat",
          monthlyBase: 100,
          pricePerSeat: 0,
          includedSeats: 0,
          discountPct: 0,
          setupFee: 0,
        },
      ],
    }).bands;
    expect(bands).toEqual(["1–10 seats: Seat", "11–500 seats: Flat"]);
  });
});
