import type { CalculatorSpec } from "../core/spec.ts";
import { financeInvestmentSpecs } from "../groups/finance-investment.ts";
import { financeLoanSpecs } from "../groups/finance-loans.ts";
import { financeMortgageSpecs } from "../groups/finance-mortgage.ts";
import { financeSavingsSpecs } from "../groups/finance-savings.ts";
import { financeStockSpecs } from "../groups/finance-stocks.ts";
import { financeSalarySpecs } from "../groups/finance-salary.ts";
import { financeBusinessSpecs } from "../groups/finance-business.ts";
import { financePersonalSpecs } from "../groups/finance-personal.ts";
import { financeDecisionSpecs } from "../groups/finance-decisions.ts";

export type FinanceGroup = {
  id: string;
  name: string;
  shortName: string;
  description: string;
  expectedCount: number;
  specs: readonly CalculatorSpec[];
};

/**
 * The Finance catalog: the 100 capabilities of the product brief (A–H) and
 * the decision calculators added in group I. The category lives in one place so the website, registry, API, MCP,
 * SDK and CLI cannot drift.
 */
export const FINANCE_GROUPS: readonly FinanceGroup[] = [
  {
    id: "A",
    name: "Investment and wealth",
    shortName: "Investing",
    description:
      "Growth, compounding, returns, fees, inflation and allocation.",
    expectedCount: 15,
    specs: financeInvestmentSpecs,
  },
  {
    id: "B",
    name: "Loans and debt",
    shortName: "Loans",
    description:
      "Loan payments, amortization, refinancing, cards and payoff strategies.",
    expectedCount: 15,
    specs: financeLoanSpecs,
  },
  {
    id: "C",
    name: "Mortgages and real estate",
    shortName: "Property",
    description:
      "Mortgages, affordability, rental returns and property investment.",
    expectedCount: 15,
    specs: financeMortgageSpecs,
  },
  {
    id: "D",
    name: "Savings and retirement",
    shortName: "Savings",
    description:
      "Savings goals, emergency funds, retirement projections and drawdowns.",
    expectedCount: 10,
    specs: financeSavingsSpecs,
  },
  {
    id: "E",
    name: "Stocks and portfolio analysis",
    shortName: "Stocks",
    description:
      "Share profit, averages, dividends, valuation and portfolio analytics.",
    expectedCount: 10,
    specs: financeStockSpecs,
  },
  {
    id: "F",
    name: "Salary, income and tax",
    shortName: "Income",
    description:
      "Salary conversions, overtime, bonuses, income tax, VAT and sales tax.",
    expectedCount: 10,
    specs: financeSalarySpecs,
  },
  {
    id: "G",
    name: "Business and profitability",
    shortName: "Business",
    description:
      "Margins, break-even, cash flow, unit economics and startup runway.",
    expectedCount: 15,
    specs: financeBusinessSpecs,
  },
  {
    id: "H",
    name: "Personal finance and everyday money",
    shortName: "Everyday",
    description:
      "Budgeting, discounts, tips, inflation, net worth and cost comparisons.",
    expectedCount: 10,
    specs: financePersonalSpecs,
  },
  {
    id: "I",
    name: "Freelance, solar, insurance and software",
    shortName: "Decisions",
    description:
      "Freelance tax, solar return, insurance quote and software plan comparisons.",
    expectedCount: 4,
    specs: financeDecisionSpecs,
  },
];

export const FINANCE_SPECS: readonly CalculatorSpec[] = FINANCE_GROUPS.flatMap(
  (group) => group.specs,
);

export type FinanceCapability = {
  id: string;
  group: string;
  groupName: string;
  groupShortName: string;
  label: string;
  description: string;
  topic: string;
  specId: string;
  slug: string;
  href: string;
};

export const FINANCE_CAPABILITIES: readonly FinanceCapability[] =
  FINANCE_GROUPS.flatMap((group) =>
    group.specs.map((spec, index) => ({
      id: `${group.id}${index + 1}`,
      group: group.id,
      groupName: group.name,
      groupShortName: group.shortName,
      label: spec.name,
      description: spec.description,
      topic: spec.topic,
      specId: spec.id,
      slug: spec.slug,
      href: `/finance/${spec.slug}`,
    })),
  );

export const FINANCE_BY_ID: ReadonlyMap<string, CalculatorSpec> = new Map(
  FINANCE_SPECS.map((spec) => [spec.id, spec]),
);
export const FINANCE_BY_SLUG: ReadonlyMap<string, CalculatorSpec> = new Map(
  FINANCE_SPECS.map((spec) => [spec.slug, spec]),
);

export function assertFinanceCatalog(): number {
  const ids = new Set<string>();
  const slugs = new Set<string>();
  for (const group of FINANCE_GROUPS) {
    if (group.specs.length !== group.expectedCount)
      throw new Error(
        `Finance group ${group.id} has ${group.specs.length} capabilities; expected ${group.expectedCount}.`,
      );
    for (const spec of group.specs) {
      if (ids.has(spec.id))
        throw new Error(`Duplicate finance calculator id “${spec.id}”.`);
      if (slugs.has(spec.slug))
        throw new Error(`Duplicate finance calculator slug “${spec.slug}”.`);
      ids.add(spec.id);
      slugs.add(spec.slug);
    }
  }
  if (FINANCE_SPECS.length !== 104)
    throw new Error(
      `Finance catalog has ${FINANCE_SPECS.length} capabilities; expected 104.`,
    );
  return FINANCE_SPECS.length;
}

export function financeCapabilityBySpecId(id: string) {
  return FINANCE_CAPABILITIES.find((capability) => capability.specId === id);
}

export function financeGroupOf(specId: string) {
  return FINANCE_GROUPS.find((group) =>
    group.specs.some((spec) => spec.id === specId),
  );
}
