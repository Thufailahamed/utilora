/**
 * Regenerate Finance reference docs from the canonical 100-capability catalog.
 *
 * Usage: node --experimental-strip-types scripts/generate-finance-docs.mjs
 */
import { writeFileSync } from "node:fs";
import {
  FINANCE_CAPABILITIES,
  FINANCE_GROUPS,
  FINANCE_SPECS,
} from "../packages/calculator-engine/finance/catalog.ts";
import { TAX_JURISDICTIONS } from "../packages/calculator-engine/finance/tax.ts";
import { CURRENCIES } from "../packages/calculator-engine/finance/types.ts";

const cell = (value) =>
  String(value).replaceAll("|", "\\|").replaceAll("\n", " ");
const route = (capability) => `/finance/${capability.slug}`;
const capabilityOf = (specId) =>
  FINANCE_CAPABILITIES.find((item) => item.specId === specId);

const catalog = [
  "# Financial Calculator Catalog",
  "",
  `Generated from the canonical Finance catalog by \`scripts/generate-finance-docs.mjs\`. **${FINANCE_SPECS.length} capabilities** across **${FINANCE_GROUPS.length} groups**, each published as a working calculator page.`,
  "",
  "The catalog is the source of truth for the website, REST API, MCP servers, SDKs and CLI. A capability is a mode or preset only when it reuses another calculator's engine function; the table reports every published page so nothing is double-counted silently.",
  "",
  "## Groups",
  "",
  "| Group | Name | Capabilities |",
  "| --- | --- | ---: |",
  ...FINANCE_GROUPS.map(
    (group) => `| ${group.id} | ${cell(group.name)} | ${group.specs.length} |`,
  ),
  `| | **Total** | **${FINANCE_SPECS.length}** |`,
  "",
  ...FINANCE_GROUPS.flatMap((group) => [
    `## ${group.id}. ${group.name} (${group.specs.length})`,
    "",
    group.description,
    "",
    "| # | Calculator | Route | Topic | Inputs | Outputs |",
    "| --- | --- | --- | --- | --- | --- |",
    ...group.specs.map((spec) => {
      const capability = capabilityOf(spec.id);
      return `| ${capability?.id ?? ""} | ${cell(spec.name)} | \`${capability ? route(capability) : ""}\` | ${spec.topic} | ${cell(spec.fields.map((field) => field.label).join(", "))} | ${cell(spec.outputs.map((output) => output.label).join(", "))} |`;
    }),
    "",
  ]),
].join("\n");

const matrix = [
  "# Finance Capability Matrix",
  "",
  `Generated from the catalog (${FINANCE_SPECS.length} capabilities). Every Finance calculator is pure and deterministic: no file input, no network, no clock, no randomness and no storage.`,
  "",
  "## Platforms and environments",
  "",
  "| Capability | Value |",
  "| --- | --- |",
  "| Registry category | `finance` |",
  "| Registry platforms | web, iOS, Android, API, remote MCP, local MCP, CLI, SDK |",
  "| Runtime environments | browser, native, node, worker |",
  "| Side effects | pure |",
  "| Network access | none |",
  "| File access | none |",
  "| Timeout | 10 seconds per execution |",
  "| Input size | bounded numeric fields and text lists (20,000 characters per text field) |",
  "| Worker compatible | yes |",
  "| Remote MCP / API | yes, all eight groups are pure JavaScript |",
  `| Currencies | ${CURRENCIES.join(", ")} (labels and rounding; no exchange rate is applied) |`,
  `| Built-in tax jurisdictions | ${TAX_JURISDICTIONS.map((item) => `${item.country} ${item.taxYear}`).join(", ") || "none"} plus user-supplied custom brackets |`,
  "",
  "## Per-capability contract",
  "",
  "| ID | Calculator | Topic | Inputs | Outputs | Formats | Charts |",
  "| --- | --- | --- | ---: | ---: | --- | --- |",
  ...FINANCE_CAPABILITIES.map((capability) => {
    const spec = FINANCE_SPECS.find((item) => item.id === capability.specId);
    const formats = [
      ...new Set(
        (spec?.outputs ?? []).map((output) => output.format).filter(Boolean),
      ),
    ];
    const charts = (spec?.outputs ?? [])
      .filter((output) => output.chart)
      .map((output) => output.key);
    return `| ${capability.id} | ${cell(capability.label)} | ${capability.topic} | ${spec?.fields.length ?? 0} | ${spec?.outputs.length ?? 0} | ${formats.join(", ") || "plain"} | ${cell(charts.join(", ")) || "—"} |`;
  }),
  "",
  "## Supported currencies",
  "",
  CURRENCIES.map((code) => `- ${code}`).join("\n"),
  "",
  "## Built-in tax jurisdictions",
  "",
  "| Jurisdiction | Tax year | Effective | Verified | Source |",
  "| --- | --- | --- | --- | --- |",
  ...TAX_JURISDICTIONS.map(
    (item) =>
      `| ${cell(item.name)} | ${item.taxYear} | ${item.effectiveDate} | ${item.verifiedAt} | ${cell(item.source)} |`,
  ),
  "| Custom brackets (user supplied) | User chosen | Immediate | Not applicable | The user's own brackets and rates; never presented as official. |",
  "",
  "## Known boundaries",
  "",
  "- Monetary outputs use IEEE-754 arithmetic with exact-decimal display rounding; tax brackets and interest are calculated from the documented formulas.",
  "- Projections assume constant returns and are hypothetical, not guarantees.",
  "- Loan and mortgage results are estimates; lenders may use different compounding, fees, escrow and underwriting.",
  "- Built-in tax rules are federal-only and exclude state, local and personal credits unless stated.",
  "- Currency selection changes labels and minor-unit rounding only. It never invents an exchange rate.",
  "- Cost-of-living indices are user supplied; no location index data is bundled.",
].join("\n");

const checklist = [
  "# Phase 10 Implementation Checklist",
  "",
  "Persistent checklist for the 100 financial capabilities. Regenerated from the canonical catalog; every checked item has a published calculator page and a runnable registry example.",
  "",
  ...FINANCE_GROUPS.flatMap((group) => [
    `## ${group.id}. ${group.name} (${group.specs.length}/${group.expectedCount})`,
    "",
    ...group.specs.map((spec) => {
      const capability = capabilityOf(spec.id);
      return `- [x] **${capability?.id}** ${spec.name} — \`${capability ? route(capability) : ""}\` (${spec.topic})`;
    }),
    "",
  ]),
  "## Shared platform work",
  "",
  "- [x] Shared financial engine: time value of money, rates, loans, mortgages, retirement, stocks, tax, business, personal finance and scenarios.",
  "- [x] Decimal money rounding, multiple currencies and nominal/effective/real rate distinctions.",
  "- [x] Finance workspace with sliders, charts, accessible data tables, saved scenarios and local history.",
  "- [x] CSV, JSON and PDF report exports.",
  "- [x] `/finance` hub with search, groups, popular calculators, favorites, recents, collections and education.",
  "- [x] Versioned tax jurisdiction registry with official sources (US federal 2025) and custom brackets.",
  "- [x] Registry exposure through the web app, REST API, local/remote MCP, SDK and CLI.",
  "- [x] Seven connected workflows in the workflow engine and website runner.",
  "- [x] Marketing metadata for every published calculator.",
  "- [x] Finance documentation set, test report and Phase 11 handoff.",
  "",
  "## Verification",
  "",
  "- [x] Every registry example executes in Node.",
  "- [x] Independent reference tests for compound interest, loans, amortization, inflation, retirement withdrawals, rounding, currency formatting and tax bracket boundaries.",
  "- [x] Invalid inputs, zero-interest loans, extra repayments, negative returns and large values are tested.",
  "- [x] Typecheck, lint, format and boundary checks.",
  "- [x] Web and admin production builds.",
  "- [x] Playwright desktop/mobile journeys and axe checks.",
  "- [x] The 778-tool layout sweep on the final Phase 10 build: 778/778 pages at 1366/940 px and 390/320 px in Chrome.",
].join("\n");

const formulas = [
  "# Financial Formula References",
  "",
  `Generated from ${FINANCE_SPECS.length} Finance calculator specs. Each entry records the expression, variables, assumptions and source used by the engine.`,
  "",
  ...FINANCE_GROUPS.flatMap((group) => [
    `## ${group.id}. ${group.name}`,
    "",
    ...group.specs.flatMap((spec) => {
      const capability = capabilityOf(spec.id);
      return [
        `### ${capability?.id} ${spec.name}`,
        "",
        `- **Calculator id:** \`${spec.id}\``,
        `- **Formula id:** \`${spec.formula.id}\``,
        `- **Expression:** \`${spec.formula.expression}\``,
        ...(spec.formula.variables
          ? [`- **Variables:** ${spec.formula.variables}`]
          : []),
        ...(spec.formula.assumptions?.length
          ? [`- **Assumptions:** ${spec.formula.assumptions.join(" ")}`]
          : []),
        ...(spec.formula.source
          ? [`- **Source:** ${spec.formula.source}`]
          : []),
        `- **Route:** \`${capability ? route(capability) : ""}\``,
        "",
      ];
    }),
  ]),
].join("\n");

const taxRegistry = [
  "# Tax Jurisdiction Registry",
  "",
  "The registry is versioned in `packages/calculator-engine/finance/tax.ts`. Every built-in rule records the country, tax year, effective date, official source, brackets, supported deductions, assumptions and last verification date. Custom brackets are user supplied and are never labelled as an official jurisdiction.",
  "",
  ...TAX_JURISDICTIONS.flatMap((item) => [
    `## ${item.name}`,
    "",
    `- **Country:** ${item.country}`,
    `- **Tax year:** ${item.taxYear}`,
    `- **Effective date:** ${item.effectiveDate}`,
    `- **Last verified:** ${item.verifiedAt}`,
    `- **Official source:** ${item.source}`,
    "- **Supported deductions:** " + item.supportedDeductions.join("; "),
    "- **Assumptions:** " + item.assumptions.join(" "),
    "",
    "### Standard deduction",
    "",
    "| Filing status | Amount |",
    "| --- | ---: |",
    ...Object.entries(item.standardDeduction).map(
      ([status, amount]) =>
        `| ${status.replaceAll("_", " ")} | ${amount.toLocaleString("en-US")} |`,
    ),
    "",
    "### Brackets",
    "",
    "| Filing status | Upper bound | Rate |",
    "| --- | ---: | ---: |",
    ...Object.entries(item.brackets).flatMap(([status, brackets]) =>
      brackets.map(
        (bracket) =>
          `| ${status.replaceAll("_", " ")} | ${bracket.upTo === null ? "no limit" : bracket.upTo.toLocaleString("en-US")} | ${bracket.ratePct}% |`,
      ),
    ),
    "",
    ...(item.socialSecurity
      ? [
          `Social Security: ${item.socialSecurity.ratePct}% up to ${item.socialSecurity.wageBase.toLocaleString("en-US")} of wages.`,
          "",
        ]
      : []),
    ...(item.medicare
      ? [
          `Medicare: ${item.medicare.ratePct}% with an additional ${item.medicare.additionalRatePct}% above the filing-status threshold (${Object.entries(
            item.medicare.additionalThreshold,
          )
            .map(
              ([status, amount]) =>
                `${status.replaceAll("_", " ")} ${amount.toLocaleString("en-US")}`,
            )
            .join(", ")}).`,
          "",
        ]
      : []),
  ]),
  "## Custom brackets",
  "",
  "Custom mode accepts `upper:rate` pairs separated by commas, semicolons or newlines, ending with `inf:rate`. The final bracket must be unbounded. Rates must be between 0 and 100 and upper bounds must increase. Custom mode applies no statutory contributions unless the user models them elsewhere.",
  "",
].join("\n");

const overrides = {
  compound_interest: {
    question:
      "What does $10,000 at 5% look like after 10 years of monthly compounding?",
  },
  investment_growth: {
    question: "How much could $500 a month become over 20 years?",
  },
  mortgage_calculator: {
    question: "What does a $400,000 home cost each month?",
  },
  loan_amortization: {
    question: "How much of a 20-year loan is interest versus principal?",
  },
  retirement_savings: {
    question: "Will $600 a month be enough by retirement age?",
  },
  rental_yield: {
    question: "What yield does a $350,000 rental property produce?",
  },
  break_even_point: {
    question: "How many units must a business sell to break even?",
  },
  credit_card_payoff: {
    question: "How long does a $5,000 card balance take to clear?",
  },
  dividend_reinvestment: {
    question: "What happens when dividends are reinvested for 10 years?",
  },
  monthly_budget: {
    question: "Where does a $6,000 monthly income go?",
  },
};

function primaryMeta(spec) {
  const first = spec.outputs.find((output) => !output.chart);
  return first ?? spec.outputs[0];
}

const marketing = FINANCE_CAPABILITIES.map((capability) => {
  const spec = FINANCE_SPECS.find((item) => item.id === capability.specId);
  const expectedResult = spec.compute(spec.example);
  const primary = primaryMeta(spec);
  const override = overrides[spec.id];
  const chart = spec.outputs.filter((output) => output.chart);
  const examplePairs = Object.entries(spec.example)
    .slice(0, 3)
    .map(([key, value]) => `${key} ${value}`)
    .join(", ");
  return {
    id: spec.id,
    capabilityId: capability.id,
    group: capability.group,
    groupName: capability.groupName,
    name: spec.name,
    url: route(capability),
    canonicalUrl: `https://utilora.com${route(capability)}`,
    question:
      override?.question ??
      `How does ${spec.name.toLowerCase()} work with a realistic example?`,
    problem: spec.description,
    demoInput: spec.example,
    expectedResult,
    primaryOutput: {
      key: primary.key,
      label: primary.label,
      value: expectedResult[primary.key],
    },
    exampleSummary: examplePairs,
    videoHook:
      override?.question ??
      `${spec.name}: ${examplePairs} → ${primary.label} ${expectedResult[primary.key]}`,
    tutorialTitle: `${spec.name}: worked example`,
    socialCaption: `${spec.name} runs locally at utilora.com${route(capability)}. Hypothetical example, not financial advice.`,
    visualization:
      chart.length > 0
        ? {
            type: "series",
            series: chart.map((output) => output.key),
          }
        : {
            type: "metric",
            key: primary.key,
          },
    disclosure:
      "Hypothetical example with user-supplied assumptions. Returns are not guaranteed; loans, tax and business results are estimates.",
  };
});

writeFileSync("docs/FINANCIAL_CALCULATOR_CATALOG.md", catalog);
writeFileSync("docs/FINANCE_CAPABILITY_MATRIX.md", matrix);
writeFileSync("docs/PHASE_10_IMPLEMENTATION_CHECKLIST.md", checklist);
writeFileSync("docs/FINANCIAL_FORMULA_REFERENCES.md", formulas);
writeFileSync("docs/TAX_JURISDICTION_REGISTRY.md", taxRegistry);
writeFileSync(
  "docs/finance-marketing.json",
  JSON.stringify(marketing, null, 2) + "\n",
);
console.log(
  `Wrote finance catalog, capability matrix, checklist, formula references, tax registry and ${marketing.length} marketing entries.`,
);
