import type {
  RevenueForecastInput,
  RevenueForecastMonth,
  RevenueForecastResult,
} from "./types.ts";

const finiteNonNegative = (value: number, fallback = 0) =>
  Number.isFinite(value) && value >= 0 ? value : fallback;

export function normalizeForecastInput(
  input: RevenueForecastInput,
): RevenueForecastInput {
  const monthlyVisitors = finiteNonNegative(input.monthlyVisitors);
  const pagesPerSession = finiteNonNegative(input.pagesPerSession);
  const explicitPageviews =
    typeof input.monthlyPageviews === "number" &&
    Number.isFinite(input.monthlyPageviews) &&
    input.monthlyPageviews >= 0
      ? input.monthlyPageviews
      : undefined;
  const distribution = Array.isArray(input.geographicDistribution)
    ? input.geographicDistribution
        .filter((item) => item && finiteNonNegative(item.trafficShare) > 0)
        .map((item) => ({
          region: String(item.region || "Unspecified").slice(0, 40),
          trafficShare: finiteNonNegative(item.trafficShare),
          rpmMultiplier: finiteNonNegative(item.rpmMultiplier, 1),
          ...(typeof item.ecpmMultiplier === "number"
            ? { ecpmMultiplier: finiteNonNegative(item.ecpmMultiplier, 1) }
            : {}),
        }))
    : [];
  return {
    monthlyVisitors,
    pagesPerSession,
    ...(explicitPageviews !== undefined
      ? { monthlyPageviews: explicitPageviews }
      : {}),
    adImpressionsPerPage: finiteNonNegative(input.adImpressionsPerPage),
    fillRate: Math.min(1, finiteNonNegative(input.fillRate)),
    revenueModel:
      input.revenueModel === "impression_ecpm" ? "impression_ecpm" : "page_rpm",
    pageRpm: finiteNonNegative(input.pageRpm),
    impressionEcpm: finiteNonNegative(input.impressionEcpm),
    monthlyTrafficGrowthRate: Number.isFinite(input.monthlyTrafficGrowthRate)
      ? Math.max(-0.95, Math.min(5, input.monthlyTrafficGrowthRate))
      : 0,
    geographicDistribution: distribution,
    monthlyInfrastructureCost: finiteNonNegative(
      input.monthlyInfrastructureCost,
    ),
    monthlyCostGrowthRate: Number.isFinite(input.monthlyCostGrowthRate)
      ? Math.max(-0.95, Math.min(5, input.monthlyCostGrowthRate!))
      : 0,
  };
}

function weightedMultiplier(
  input: RevenueForecastInput,
  key: "rpmMultiplier" | "ecpmMultiplier",
): number {
  const distribution = input.geographicDistribution.filter(
    (item) => item.trafficShare > 0,
  );
  if (distribution.length === 0) return 1;
  const totalShare = distribution.reduce(
    (sum, item) => sum + item.trafficShare,
    0,
  );
  if (totalShare <= 0) return 1;
  return (
    distribution.reduce((sum, item) => {
      const multiplier =
        key === "ecpmMultiplier"
          ? (item.ecpmMultiplier ?? item.rpmMultiplier)
          : item.rpmMultiplier;
      return sum + (item.trafficShare / totalShare) * multiplier;
    }, 0) || 1
  );
}

export function calculateRevenueForecast(
  rawInput: RevenueForecastInput,
): RevenueForecastResult {
  const input = normalizeForecastInput(rawInput);
  const rpmMultiplier = weightedMultiplier(input, "rpmMultiplier");
  const ecpmMultiplier = weightedMultiplier(input, "ecpmMultiplier");
  const effectivePageRpm = input.pageRpm * rpmMultiplier;
  const effectiveImpressionEcpm = input.impressionEcpm * ecpmMultiplier;
  const basePageviews =
    input.monthlyPageviews !== undefined
      ? input.monthlyPageviews
      : input.monthlyVisitors * input.pagesPerSession;

  const months: RevenueForecastMonth[] = [];
  let cumulative = 0;
  const annual = {
    visitors: 0,
    pageviews: 0,
    adImpressions: 0,
    filledImpressions: 0,
    revenue: 0,
    infrastructureCost: 0,
    operatingProfit: 0,
  };

  for (let monthIndex = 0; monthIndex < 12; monthIndex += 1) {
    const trafficFactor = Math.pow(
      1 + input.monthlyTrafficGrowthRate,
      monthIndex,
    );
    const costFactor = Math.pow(
      1 + (input.monthlyCostGrowthRate ?? 0),
      monthIndex,
    );
    const visitors = input.monthlyVisitors * trafficFactor;
    const pageviews = basePageviews * trafficFactor;
    const adImpressions = pageviews * input.adImpressionsPerPage;
    const filledImpressions = adImpressions * input.fillRate;
    // The two revenue models are mutually exclusive so impressions and page
    // RPM are never double counted in the same projection.
    const revenue =
      input.revenueModel === "page_rpm"
        ? (pageviews / 1000) * effectivePageRpm
        : (filledImpressions / 1000) * effectiveImpressionEcpm;
    const infrastructureCost = input.monthlyInfrastructureCost * costFactor;
    const operatingProfit = revenue - infrastructureCost;
    cumulative += operatingProfit;
    const month: RevenueForecastMonth = {
      month: monthIndex + 1,
      visitors,
      pageviews,
      adImpressions,
      filledImpressions,
      revenue,
      infrastructureCost,
      operatingProfit,
      cumulativeOperatingProfit: cumulative,
    };
    months.push(month);
    annual.visitors += visitors;
    annual.pageviews += pageviews;
    annual.adImpressions += adImpressions;
    annual.filledImpressions += filledImpressions;
    annual.revenue += revenue;
    annual.infrastructureCost += infrastructureCost;
    annual.operatingProfit += operatingProfit;
  }

  return {
    input,
    effectivePageRpm,
    effectiveImpressionEcpm,
    months,
    annual,
    assumptions: [
      "Hypothetical projection only. Revenue and traffic are not guarantees.",
      "Monthly pageviews use the explicit override when provided, otherwise monthly visitors × pages per session.",
      "Page RPM and impression eCPM are mutually exclusive revenue models; only the selected model drives revenue to avoid double counting.",
      "Fill rate applies to ad impressions for reporting and for impression-eCPM revenue only.",
      "Growth compounds monthly from the selected starting values over a 12-month projection.",
      "Infrastructure cost is an operator input and does not include taxes, payment fees, refunds or ad network deductions.",
    ],
    hypothetical: true,
  };
}

export type ForecastScenario = {
  id: string;
  name: string;
  input: RevenueForecastInput;
};

export type ForecastScenarioComparison = {
  scenarios: {
    id: string;
    name: string;
    annualRevenue: number;
    annualCost: number;
    annualProfit: number;
    annualPageviews: number;
    annualFilledImpressions: number;
    effectivePageRpm: number;
    yearEndMonthlyRevenue: number;
    breakEvenMonth: number | null;
  }[];
  bestAnnualProfitScenarioId: string | null;
};

export function compareForecastScenarios(
  scenarios: ForecastScenario[],
): ForecastScenarioComparison {
  const results = scenarios.map((scenario) => {
    const result = calculateRevenueForecast(scenario.input);
    const breakEven = result.months.find(
      (month) => month.cumulativeOperatingProfit >= 0,
    );
    return {
      id: scenario.id,
      name: scenario.name,
      annualRevenue: result.annual.revenue,
      annualCost: result.annual.infrastructureCost,
      annualProfit: result.annual.operatingProfit,
      annualPageviews: result.annual.pageviews,
      annualFilledImpressions: result.annual.filledImpressions,
      effectivePageRpm: result.effectivePageRpm,
      yearEndMonthlyRevenue: result.months[11]?.revenue ?? 0,
      breakEvenMonth: breakEven?.month ?? null,
    };
  });
  const sorted = [...results].sort((a, b) => b.annualProfit - a.annualProfit);
  return {
    scenarios: results,
    bestAnnualProfitScenarioId: sorted[0]?.id ?? null,
  };
}

export const DEFAULT_FORECAST_INPUT: RevenueForecastInput = {
  monthlyVisitors: 100_000,
  pagesPerSession: 2.4,
  adImpressionsPerPage: 1.5,
  fillRate: 0.65,
  revenueModel: "page_rpm",
  pageRpm: 4.5,
  impressionEcpm: 3.2,
  monthlyTrafficGrowthRate: 0.05,
  geographicDistribution: [
    {
      region: "United States",
      trafficShare: 0.45,
      rpmMultiplier: 1.15,
      ecpmMultiplier: 1.15,
    },
    {
      region: "Europe",
      trafficShare: 0.3,
      rpmMultiplier: 0.85,
      ecpmMultiplier: 0.85,
    },
    {
      region: "Rest of world",
      trafficShare: 0.25,
      rpmMultiplier: 0.6,
      ecpmMultiplier: 0.6,
    },
  ],
  monthlyInfrastructureCost: 150,
  monthlyCostGrowthRate: 0,
};
