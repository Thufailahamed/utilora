import { describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import {
  FINANCE_CAPABILITIES,
  FINANCE_GROUPS,
  FINANCE_SPECS,
  assertFinanceCatalog,
} from "../packages/calculator-engine/finance/catalog.ts";
import {
  amortization,
  calculateIncomeTax,
  compoundInterest,
  debtStrategy,
  effectiveAnnualRate,
  emergencyFund,
  formatMoney,
  growthProjection,
  inflationAdjustment,
  loanPayment,
  parseDebtLines,
  progressiveTax,
  realRate,
  retirementWithdrawal,
  roundMoney,
  simpleInterest,
  TAX_JURISDICTIONS,
} from "../packages/calculator-engine/finance/index.ts";
import {
  CALCULATORS,
  getCalculator,
} from "../packages/calculator-engine/catalog.ts";
import {
  FINANCE_WORKFLOWS,
  runWorkflow,
  validateWorkflow,
} from "../packages/workflow-engine/index.ts";
import { execute } from "../packages/tool-runtime/index.ts";
import {
  getTool,
  getToolByRoute,
  registry,
} from "../packages/tool-registry/index.ts";
import { calculatorToolUi } from "../apps/web/lib/calculator-tool-ui.ts";

const options = { environment: "node" as const, randomUUID };

function run(id: string, input: Record<string, unknown>) {
  const spec = getCalculator(id);
  if (!spec) throw new Error(`Unknown calculator ${id}`);
  return spec.compute(input);
}

describe("Phase 10 finance catalog", () => {
  it("publishes exactly 100 capabilities across the eight requested groups", () => {
    expect(() => assertFinanceCatalog()).not.toThrow();
    expect(FINANCE_SPECS).toHaveLength(100);
    expect(FINANCE_CAPABILITIES).toHaveLength(100);
    expect(FINANCE_GROUPS.map((group) => group.specs.length)).toEqual([
      15, 15, 15, 10, 10, 10, 15, 10,
    ]);
    expect(new Set(FINANCE_CAPABILITIES.map((item) => item.id)).size).toBe(100);
  });

  it("registers every finance calculator under the Finance division", () => {
    for (const spec of FINANCE_SPECS) {
      expect(spec.division, spec.id).toBe("finance");
      const tool = getTool(spec.id);
      expect(tool, spec.id).toBeDefined();
      expect(tool?.category).toBe("finance");
      expect(getToolByRoute("finance", spec.slug)?.id).toBe(spec.id);
    }
    expect(registry.filter((tool) => tool.category === "finance")).toHaveLength(
      100,
    );
  });

  it("populates every Finance subcategory", () => {
    const financeTools = registry.filter((tool) => tool.category === "finance");
    for (const topic of [
      "investing",
      "loans",
      "mortgages",
      "savings",
      "retirement",
      "stocks",
      "income-tax",
      "business",
      "budgeting",
      "percentages",
    ]) {
      expect(
        financeTools.filter((tool) => tool.topics.includes(topic)).length,
        topic,
      ).toBeGreaterThan(0);
    }
  });

  it("executes every finance example through the runtime", async () => {
    for (const spec of FINANCE_SPECS) {
      const result = await execute(spec.id, spec.example, options);
      expect(result.state, spec.id).toBe("completed");
    }
  });

  it("publishes result metadata for every finance calculator", () => {
    for (const spec of FINANCE_SPECS) {
      const config = calculatorToolUi[spec.id];
      expect(config, spec.id).toBeDefined();
      expect(config?.calculator?.finance).toBe(true);
      expect(config?.calculator?.outputs.length).toBe(spec.outputs.length);
      if (spec.outputs.some((output) => output.format === "currency"))
        expect(config?.calculator?.currencyField, spec.id).toBe("currency");
    }
    expect(
      CALCULATORS.filter((spec) => spec.division === "finance"),
    ).toHaveLength(100);
  });
});

describe("Phase 10 financial formulas", () => {
  it("matches independent compound-interest references", () => {
    // 10,000 at 5% nominal compounded monthly for 10 years.
    const expected = 10_000 * Math.pow(1 + 0.05 / 12, 120);
    expect(compoundInterest(10_000, 5, 10, "monthly").total).toBeCloseTo(
      expected,
      2,
    );
    // 1,000 at 12% nominal compounded monthly for one year.
    expect(compoundInterest(1_000, 12, 1, "monthly").total).toBeCloseTo(
      1_000 * Math.pow(1.01, 12),
      2,
    );
    // Continuous compounding uses e^rt.
    expect(compoundInterest(1_000, 10, 2, "continuous").total).toBeCloseTo(
      1_000 * Math.exp(0.2),
      2,
    );
  });

  it("handles zero and negative returns", () => {
    const zero = growthProjection({
      principal: 1_000,
      annualRatePct: 0,
      years: 10,
      compounding: "annually",
      contribution: 100,
      contributionFrequency: "monthly",
    });
    expect(zero.futureValue).toBe(13_000);
    expect(zero.interestEarned).toBe(0);
    const negative = growthProjection({
      principal: 10_000,
      annualRatePct: -10,
      years: 2,
      compounding: "annually",
    });
    expect(negative.futureValue).toBeCloseTo(8_100, 2);
    expect(negative.interestEarned).toBeLessThan(0);
  });

  it("distinguishes nominal, effective and real rates", () => {
    const ear = effectiveAnnualRate(12, "monthly") * 100;
    expect(ear).toBeCloseTo((Math.pow(1.01, 12) - 1) * 100, 8);
    expect(ear).toBeGreaterThan(12);
    expect(realRate(8, 3)).toBeCloseTo((1.08 / 1.03 - 1) * 100, 8);
  });

  it("matches a standard loan payment and supports zero interest", () => {
    expect(loanPayment(200_000, 6, 30)).toBeCloseTo(1_199.1, 1);
    expect(loanPayment(12_000, 0, 2)).toBe(500);
    const schedule = amortization({
      principal: 12_000,
      annualRatePct: 0,
      years: 2,
    });
    expect(schedule.periods).toBe(24);
    expect(schedule.totalInterest).toBe(0);
    expect(schedule.totalPaid).toBe(12_000);
    expect(schedule.rows[0]?.balance).toBe(11_500);
  });

  it("reduces interest and term with extra principal payments", () => {
    const baseline = amortization({
      principal: 250_000,
      annualRatePct: 6,
      years: 30,
    });
    const extra = amortization({
      principal: 250_000,
      annualRatePct: 6,
      years: 30,
      extraPayment: 250,
    });
    expect(extra.periods).toBeLessThan(baseline.periods);
    expect(extra.totalInterest).toBeLessThan(baseline.totalInterest);
    expect(extra.totalPaid).toBeLessThan(baseline.totalPaid);
  });

  it("handles inflation adjustments", () => {
    const result = inflationAdjustment(1_000, 3, 10);
    expect(result.futureCost).toBeCloseTo(1_000 * Math.pow(1.03, 10), 2);
    expect(result.realValue).toBeCloseTo(1_000 / Math.pow(1.03, 10), 2);
  });

  it("models retirement withdrawals with a recurrence", () => {
    const result = retirementWithdrawal({
      startingBalance: 100_000,
      annualWithdrawal: 10_000,
      annualReturnPct: 5,
      inflationPct: 0,
      years: 10,
    });
    const expected =
      100_000 * Math.pow(1.05, 10) -
      10_000 * 1.05 * ((Math.pow(1.05, 10) - 1) / 0.05);
    expect(result.endingBalance).toBeCloseTo(expected, 2);
    expect(result.lastedAllYears).toBe(true);
  });

  it("uses exact decimal rounding and currency formatting", () => {
    expect(roundMoney(1.005, "USD")).toBe(1);
    expect(roundMoney(2.675, "USD")).toBe(2.68);
    expect(formatMoney(1_234.5, "USD")).toBe("USD 1,234.50");
    expect(formatMoney(1_235.5, "JPY")).toBe("JPY 1,236");
  });

  it("applies US tax bracket boundaries from the versioned registry", () => {
    const us = TAX_JURISDICTIONS.find((item) => item.id === "us-federal-2025");
    expect(us).toBeDefined();
    const single = us!.brackets.single;
    expect(progressiveTax(11_925, single).tax).toBeCloseTo(1_192.5, 6);
    expect(progressiveTax(11_926, single).tax).toBeCloseTo(1_192.62, 6);
    expect(progressiveTax(0, single).tax).toBe(0);
  });

  it("calculates take-home pay for the sourced US jurisdiction", () => {
    const result = calculateIncomeTax({
      jurisdiction: "us-federal-2025",
      filingStatus: "single",
      grossIncome: 85_000,
      preTaxDeductions: 0,
      deductionMode: "standard",
      itemizedDeductions: 0,
      customBrackets: "",
      customStandardDeduction: 0,
    });
    expect(result.taxableIncome).toBe(85_000 - 15_750);
    expect(result.incomeTax).toBeGreaterThan(0);
    expect(result.socialSecurity).toBeCloseTo(85_000 * 0.062, 2);
    expect(result.medicare).toBeCloseTo(85_000 * 0.0145, 2);
    expect(result.netAnnual).toBeLessThan(85_000);
    expect(result.source).toMatch(/IRS/);
  });

  it("supports custom brackets without pretending they are official", () => {
    const result = calculateIncomeTax({
      jurisdiction: "custom",
      filingStatus: "single",
      grossIncome: 50_000,
      preTaxDeductions: 0,
      deductionMode: "standard",
      itemizedDeductions: 0,
      customBrackets: "10000:10, 30000:20, inf:30",
      customStandardDeduction: 5_000,
    });
    expect(result.incomeTax).toBeCloseTo(1_000 + 4_000 + 4_500, 2);
    expect(result.source).toMatch(/User-supplied/);
    expect(result.socialSecurity).toBe(0);
    expect(result.jurisdictionName).toMatch(/Custom/);
  });

  it("keeps business profitability arithmetic consistent", () => {
    expect(
      run("gross_profit", { revenue: 100_000, costOfGoods: 40_000 }),
    ).toEqual({
      grossProfit: 60_000,
      grossMarginPct: 60,
    });
    const breakEven = run("break_even_point", {
      fixedCosts: 50_000,
      pricePerUnit: 50,
      variableCostPerUnit: 20,
    });
    expect(breakEven.breakEvenUnits).toBeCloseTo(1_666.6667, 3);
    expect(breakEven.breakEvenRevenue).toBeCloseTo(83_333.33, 1);
  });

  it("compares debt strategies with real minimum payments", () => {
    const debts = parseDebtLines(
      "Card A, 1800, 24, 60\nCard B, 5200, 18, 140\nCar, 9000, 7, 260",
    );
    const snowball = debtStrategy({
      debts,
      extraBudget: 200,
      mode: "snowball",
    });
    const avalanche = debtStrategy({
      debts,
      extraBudget: 200,
      mode: "avalanche",
    });
    expect(snowball.months).toBeGreaterThan(0);
    expect(avalanche.totalInterest).toBeLessThanOrEqual(snowball.totalInterest);
    expect(snowball.payoffOrder).toHaveLength(3);
    expect(avalanche.payoffOrder[0]).toBe("Card A");
  });

  it("rejects invalid financial inputs", () => {
    expect(() => loanPayment(-100, 5, 10)).toThrow(/greater than zero/i);
    expect(() => loanPayment(10_000, 5, 0)).toThrow();
    expect(() =>
      amortization({ principal: 10_000, annualRatePct: 5, years: 0.01 }),
    ).toThrow();
    expect(() => parseDebtLines("Only a name")).toThrow(
      /name, balance, APR, minimum/i,
    );
    expect(() =>
      calculateIncomeTax({
        jurisdiction: "does-not-exist",
        filingStatus: "single",
        grossIncome: 1_000,
        preTaxDeductions: 0,
        deductionMode: "standard",
        itemizedDeductions: 0,
        customBrackets: "",
        customStandardDeduction: 0,
      }),
    ).toThrow(/supported tax jurisdiction/i);
    expect(() =>
      emergencyFund({
        monthlyExpenses: 2_000,
        monthsTarget: 6,
        currentSavings: 0,
        monthlySavings: 0,
      }),
    ).not.toThrow();
  });

  it("keeps large financial values finite", () => {
    const result = growthProjection({
      principal: 1_000_000_000,
      annualRatePct: 12,
      years: 40,
      compounding: "monthly",
      contribution: 1_000_000,
    });
    expect(Number.isFinite(result.futureValue)).toBe(true);
    expect(result.futureValue).toBeGreaterThan(1_000_000_000);
    const loan = amortization({
      principal: 1_000_000_000,
      annualRatePct: 12,
      years: 30,
      extraPayment: 1_000_000,
    });
    expect(Number.isFinite(loan.totalInterest)).toBe(true);
  });

  it("calculates simple interest exactly", () => {
    expect(simpleInterest(10_000, 5, 3)).toEqual({
      interest: 1_500,
      total: 11_500,
    });
  });
});

describe("Phase 10 finance workflows", () => {
  it("publishes seven validated, connected workflows", () => {
    expect(FINANCE_WORKFLOWS).toHaveLength(7);
    for (const workflow of FINANCE_WORKFLOWS) {
      const validation = validateWorkflow(workflow, { environment: "node" });
      expect(validation.valid, workflow.id).toBe(true);
      expect(workflow.steps.length, workflow.id).toBeGreaterThanOrEqual(2);
    }
  });

  it("runs every finance workflow with its documented defaults", async () => {
    for (const workflow of FINANCE_WORKFLOWS) {
      const result = await runWorkflow(workflow, {
        environment: "node",
        randomUUID,
      });
      expect(result.state, workflow.id).toBe("completed");
      expect(result.failedSteps, workflow.id).toBe(0);
      for (const key of Object.keys(workflow.outputs ?? {}))
        expect(result.outputs[key], `${workflow.id}.${key}`).toBeDefined();
    }
  }, 120_000);
});
