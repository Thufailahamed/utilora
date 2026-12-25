import {
  defineCalculator,
  inputNumber,
  inputNumberList,
  type CalculatorInput,
  type CalculatorSpec,
} from "../core/spec.ts";
import {
  mean,
  median,
  normalCdf,
  quantile,
  standardDeviation,
  variance,
} from "../core/math.ts";

const MAX_LIST_VALUES = 10_000;

const n = (input: CalculatorInput, key: string) => inputNumber(input, key);

function list(input: CalculatorInput, key = "values", min = 1): number[] {
  return inputNumberList(input, key, { min, max: MAX_LIST_VALUES });
}

function pairedLists(
  input: CalculatorInput,
  xKey: string,
  yKey: string,
  min: number,
): { x: number[]; y: number[] } {
  const x = inputNumberList(input, xKey, { min, max: MAX_LIST_VALUES });
  const y = inputNumberList(input, yKey, { min, max: MAX_LIST_VALUES });
  if (x.length !== y.length)
    throw new Error("Both lists must contain the same number of values.");
  return { x, y };
}

function valuesField(defaultValue: string, label = "Values", key = "values") {
  return {
    key,
    label,
    kind: "text" as const,
    default: defaultValue,
    rows: 4,
    hint: "Separate numbers with commas, spaces or new lines.",
  };
}

function sortedValues(values: readonly number[]): number[] {
  return [...values].sort((a, b) => a - b);
}

function modeSummary(values: readonly number[]): {
  modes: number[];
  frequency: number;
} {
  const counts = new Map<number, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  let frequency = 0;
  for (const count of counts.values()) frequency = Math.max(frequency, count);
  const modes =
    frequency > 1
      ? [...counts.entries()]
          .filter(([, count]) => count === frequency)
          .map(([value]) => value)
          .sort((a, b) => a - b)
      : [];
  return { modes, frequency };
}

function requireVariation(values: readonly number[], label: string): void {
  if (new Set(values).size < 2)
    throw new Error(`${label} must contain at least two different values.`);
}

function covarianceOf(
  x: readonly number[],
  y: readonly number[],
  sample: boolean,
): number {
  const meanX = mean(x);
  const meanY = mean(y);
  let total = 0;
  for (let i = 0; i < x.length; i++) total += (x[i]! - meanX) * (y[i]! - meanY);
  return total / (x.length - (sample ? 1 : 0));
}

function pearsonOf(x: readonly number[], y: readonly number[]): number {
  requireVariation(x, "The first list");
  requireVariation(y, "The second list");
  const denominator = standardDeviation(x, true) * standardDeviation(y, true);
  if (!(denominator > 0))
    throw new Error("Correlation is undefined when a list has no variation.");
  const r = covarianceOf(x, y, true) / denominator;
  return Math.max(-1, Math.min(1, r));
}

/** Ranks with average ranks for ties (needed by Spearman correlation). */
function averageRanks(values: readonly number[]): number[] {
  const entries = values
    .map((value, index) => ({ value, index }))
    .sort((a, b) => a.value - b.value);
  const ranks = new Array<number>(values.length).fill(0);
  let start = 0;
  while (start < entries.length) {
    let end = start;
    while (
      end + 1 < entries.length &&
      entries[end + 1]!.value === entries[start]!.value
    )
      end++;
    const rank = (start + end) / 2 + 1;
    for (let i = start; i <= end; i++) ranks[entries[i]!.index] = rank;
    start = end + 1;
  }
  return ranks;
}

function formatCoefficient(value: number): string {
  return Number(value.toPrecision(6)).toString();
}

export const statisticsSpecs: CalculatorSpec[] = [
  defineCalculator({
    id: "mean_calculator",
    name: "Mean Calculator",
    slug: "mean",
    topic: "statistics",
    description:
      "Find the arithmetic mean of a list of numbers with its sum, count and median.",
    keywords: ["mean", "average", "arithmetic mean"],
    formula: {
      id: "statistics.mean",
      expression: "mean = (x₁ + x₂ + … + xₙ) / n",
      variables: "x₁…xₙ = values, n = count",
      assumptions: ["At least one finite value is required."],
      source: "Descriptive statistics",
    },
    fields: [valuesField("4, 8, 15, 16, 23, 42")],
    outputs: [
      { key: "mean", label: "Mean", kind: "number" },
      { key: "sum", label: "Sum", kind: "number" },
      { key: "count", label: "Count", kind: "integer" },
      { key: "median", label: "Median", kind: "number" },
    ],
    example: { values: "4, 8, 15, 16, 23, 42" },
    compute: (input) => {
      const values = list(input);
      return {
        mean: mean(values),
        sum: values.reduce((total, value) => total + value, 0),
        count: values.length,
        median: median(values),
      };
    },
  }),

  defineCalculator({
    id: "median_calculator",
    name: "Median Calculator",
    slug: "median",
    topic: "statistics",
    description:
      "Find the middle value of a list, averaging the two middle values when the count is even.",
    keywords: ["median", "middle value", "50th percentile"],
    formula: {
      id: "statistics.median",
      expression:
        "median = middle ordered value; for even n, (xₙ/₂ + xₙ/₂₊₁) / 2",
      variables: "x = ordered values, n = count",
      assumptions: ["At least one finite value is required."],
      source: "Descriptive statistics",
    },
    fields: [valuesField("7, 3, 9, 1, 5")],
    outputs: [
      { key: "median", label: "Median", kind: "number" },
      { key: "sortedValues", label: "Sorted values", kind: "numbers" },
      { key: "count", label: "Count", kind: "integer" },
    ],
    example: { values: "7, 3, 9, 1, 5" },
    compute: (input) => {
      const values = list(input);
      return {
        median: median(values),
        sortedValues: sortedValues(values),
        count: values.length,
      };
    },
  }),

  defineCalculator({
    id: "mode_calculator",
    name: "Mode Calculator",
    slug: "mode",
    topic: "statistics",
    description:
      "Find the most frequent value or values and report how often they occur.",
    keywords: ["mode", "most frequent", "bimodal"],
    formula: {
      id: "statistics.mode",
      expression: "mode = value(s) with the highest frequency",
      variables: "frequency = number of occurrences of a value",
      assumptions: [
        "A list where every value occurs once has no mode.",
        "Several values can tie for the mode.",
      ],
      source: "Descriptive statistics",
    },
    fields: [valuesField("2, 3, 3, 5, 7, 7, 9")],
    outputs: [
      { key: "mode", label: "Mode", kind: "text" },
      { key: "modes", label: "Modal values", kind: "numbers" },
      { key: "frequency", label: "Highest frequency", kind: "integer" },
      { key: "count", label: "Count", kind: "integer" },
    ],
    example: { values: "2, 3, 3, 5, 7, 7, 9" },
    compute: (input) => {
      const values = list(input);
      const summary = modeSummary(values);
      return {
        mode: summary.modes.length
          ? summary.modes.join(", ")
          : "No mode (every value occurs once)",
        modes: summary.modes,
        frequency: summary.frequency,
        count: values.length,
      };
    },
  }),

  defineCalculator({
    id: "range_calculator",
    name: "Range Calculator",
    slug: "range",
    topic: "statistics",
    description:
      "Find the range of a list as the difference between its maximum and minimum.",
    keywords: ["range", "max minus min", "spread"],
    formula: {
      id: "statistics.range",
      expression: "range = maximum − minimum",
      assumptions: ["At least one finite value is required."],
      source: "Descriptive statistics",
    },
    fields: [valuesField("12, 4, 9, 21, 7")],
    outputs: [
      { key: "range", label: "Range", kind: "number" },
      { key: "minimum", label: "Minimum", kind: "number" },
      { key: "maximum", label: "Maximum", kind: "number" },
      { key: "count", label: "Count", kind: "integer" },
    ],
    example: { values: "12, 4, 9, 21, 7" },
    compute: (input) => {
      const values = list(input);
      const sorted = sortedValues(values);
      const minimum = sorted[0]!;
      const maximum = sorted[sorted.length - 1]!;
      return {
        range: maximum - minimum,
        minimum,
        maximum,
        count: values.length,
      };
    },
  }),

  defineCalculator({
    id: "variance_calculator",
    name: "Variance Calculator",
    slug: "variance",
    topic: "statistics",
    description:
      "Compute both the sample and population variance and standard deviation, clearly labelled.",
    keywords: ["variance", "sample variance", "population variance"],
    formula: {
      id: "statistics.variance",
      expression:
        "sample s² = Σ(x − x̄)² / (n − 1); population σ² = Σ(x − x̄)² / n",
      variables: "x = values, x̄ = mean, n = count",
      assumptions: [
        "The sample variance divides by n − 1 and needs at least two values.",
        "The population variance divides by n.",
      ],
      source: "Descriptive statistics",
    },
    fields: [valuesField("2, 4, 4, 4, 5, 5, 7, 9")],
    outputs: [
      {
        key: "sampleVariance",
        label: "Sample variance (n − 1)",
        kind: "number",
      },
      {
        key: "populationVariance",
        label: "Population variance (n)",
        kind: "number",
      },
      {
        key: "sampleStandardDeviation",
        label: "Sample standard deviation",
        kind: "number",
      },
      {
        key: "populationStandardDeviation",
        label: "Population standard deviation",
        kind: "number",
      },
      { key: "mean", label: "Mean", kind: "number" },
    ],
    example: { values: "2, 4, 4, 4, 5, 5, 7, 9" },
    compute: (input) => {
      const values = list(input, "values", 2);
      return {
        sampleVariance: variance(values, true),
        populationVariance: variance(values, false),
        sampleStandardDeviation: standardDeviation(values, true),
        populationStandardDeviation: standardDeviation(values, false),
        mean: mean(values),
      };
    },
  }),

  defineCalculator({
    id: "standard_deviation_calculator",
    name: "Standard Deviation Calculator",
    slug: "standard-deviation",
    topic: "statistics",
    description:
      "Compute both the sample and population standard deviation with their variances.",
    keywords: ["standard deviation", "SD", "sigma"],
    formula: {
      id: "statistics.standard_deviation",
      expression:
        "sample s = √(Σ(x − x̄)² / (n − 1)); population σ = √(Σ(x − x̄)² / n)",
      variables: "x = values, x̄ = mean, n = count",
      assumptions: [
        "The sample standard deviation divides by n − 1 and needs at least two values.",
        "The population standard deviation divides by n.",
      ],
      source: "Descriptive statistics",
    },
    fields: [valuesField("2, 4, 4, 4, 5, 5, 7, 9")],
    outputs: [
      {
        key: "sampleStandardDeviation",
        label: "Sample standard deviation (n − 1)",
        kind: "number",
      },
      {
        key: "populationStandardDeviation",
        label: "Population standard deviation (n)",
        kind: "number",
      },
      { key: "sampleVariance", label: "Sample variance", kind: "number" },
      {
        key: "populationVariance",
        label: "Population variance",
        kind: "number",
      },
      { key: "mean", label: "Mean", kind: "number" },
    ],
    example: { values: "2, 4, 4, 4, 5, 5, 7, 9" },
    compute: (input) => {
      const values = list(input, "values", 2);
      return {
        sampleStandardDeviation: standardDeviation(values, true),
        populationStandardDeviation: standardDeviation(values, false),
        sampleVariance: variance(values, true),
        populationVariance: variance(values, false),
        mean: mean(values),
      };
    },
  }),

  defineCalculator({
    id: "population_standard_deviation_calculator",
    name: "Population Standard Deviation Calculator",
    slug: "population-standard-deviation",
    topic: "statistics",
    description:
      "Compute the population standard deviation σ, dividing squared deviations by N.",
    keywords: ["population standard deviation", "sigma", "divide by N"],
    formula: {
      id: "statistics.population_standard_deviation",
      expression: "σ = √(Σ(x − μ)² / N)",
      variables: "x = values, μ = population mean, N = count",
      assumptions: [
        "Use this when the list is the entire population, not a sample.",
      ],
      source: "Descriptive statistics",
    },
    fields: [valuesField("2, 4, 4, 4, 5, 5, 7, 9")],
    outputs: [
      {
        key: "standardDeviation",
        label: "Population standard deviation (σ)",
        kind: "number",
      },
      { key: "variance", label: "Population variance (σ²)", kind: "number" },
      { key: "mean", label: "Population mean (μ)", kind: "number" },
      { key: "count", label: "Population size (N)", kind: "integer" },
    ],
    example: { values: "2, 4, 4, 4, 5, 5, 7, 9" },
    compute: (input) => {
      const values = list(input);
      return {
        standardDeviation: standardDeviation(values, false),
        variance: variance(values, false),
        mean: mean(values),
        count: values.length,
      };
    },
  }),

  defineCalculator({
    id: "sample_standard_deviation_calculator",
    name: "Sample Standard Deviation Calculator",
    slug: "sample-standard-deviation",
    topic: "statistics",
    description:
      "Compute the sample standard deviation s, dividing squared deviations by n − 1.",
    keywords: ["sample standard deviation", "s", "divide by n-1"],
    formula: {
      id: "statistics.sample_standard_deviation",
      expression: "s = √(Σ(x − x̄)² / (n − 1))",
      variables: "x = values, x̄ = sample mean, n = count",
      assumptions: [
        "Use this when the list is a sample of a larger population.",
        "At least two values are required.",
      ],
      source: "Descriptive statistics",
    },
    fields: [valuesField("2, 4, 4, 4, 5, 5, 7, 9")],
    outputs: [
      {
        key: "standardDeviation",
        label: "Sample standard deviation (s)",
        kind: "number",
      },
      { key: "variance", label: "Sample variance (s²)", kind: "number" },
      { key: "mean", label: "Sample mean (x̄)", kind: "number" },
      { key: "count", label: "Sample size (n)", kind: "integer" },
    ],
    example: { values: "2, 4, 4, 4, 5, 5, 7, 9" },
    compute: (input) => {
      const values = list(input, "values", 2);
      return {
        standardDeviation: standardDeviation(values, true),
        variance: variance(values, true),
        mean: mean(values),
        count: values.length,
      };
    },
  }),

  defineCalculator({
    id: "quartile_calculator",
    name: "Quartile Calculator",
    slug: "quartile",
    topic: "statistics",
    description:
      "Find the first, second and third quartiles and the interquartile range of a list.",
    keywords: ["quartile", "Q1", "Q3", "IQR"],
    formula: {
      id: "statistics.quartile",
      expression: "Q1 = P25, Q2 = P50 (median), Q3 = P75, IQR = Q3 − Q1",
      variables: "P = percentile of the ordered values",
      assumptions: [
        "Quartiles use linear interpolation between closest ranks (the R-7 / PERCENTILE.INC method).",
      ],
      source: "Descriptive statistics",
    },
    fields: [valuesField("1, 2, 3, 4, 5, 6, 7, 8, 9")],
    outputs: [
      { key: "q1", label: "First quartile (Q1)", kind: "number" },
      { key: "q2", label: "Second quartile (Q2, median)", kind: "number" },
      { key: "q3", label: "Third quartile (Q3)", kind: "number" },
      { key: "iqr", label: "Interquartile range (IQR)", kind: "number" },
      { key: "count", label: "Count", kind: "integer" },
    ],
    example: { values: "1, 2, 3, 4, 5, 6, 7, 8, 9" },
    compute: (input) => {
      const values = list(input);
      const q1 = quantile(values, 25);
      const q2 = quantile(values, 50);
      const q3 = quantile(values, 75);
      return { q1, q2, q3, iqr: q3 - q1, count: values.length };
    },
  }),

  defineCalculator({
    id: "interquartile_range_calculator",
    name: "Interquartile Range Calculator",
    slug: "interquartile-range",
    topic: "statistics",
    description:
      "Compute the interquartile range as the spread of the middle half of a list.",
    keywords: ["IQR", "middle 50%", "Q3 minus Q1"],
    formula: {
      id: "statistics.interquartile_range",
      expression: "IQR = Q3 − Q1 = P75 − P25",
      variables: "Q1 = first quartile, Q3 = third quartile",
      assumptions: [
        "Quartiles use linear interpolation between closest ranks (the R-7 / PERCENTILE.INC method).",
      ],
      source: "Descriptive statistics",
    },
    fields: [valuesField("4, 8, 15, 16, 23, 42")],
    outputs: [
      { key: "iqr", label: "Interquartile range (IQR)", kind: "number" },
      { key: "q1", label: "First quartile (Q1)", kind: "number" },
      { key: "q3", label: "Third quartile (Q3)", kind: "number" },
      { key: "count", label: "Count", kind: "integer" },
    ],
    example: { values: "4, 8, 15, 16, 23, 42" },
    compute: (input) => {
      const values = list(input);
      const q1 = quantile(values, 25);
      const q3 = quantile(values, 75);
      return { iqr: q3 - q1, q1, q3, count: values.length };
    },
  }),

  defineCalculator({
    id: "percentile_calculator",
    name: "Percentile Calculator",
    slug: "percentile",
    topic: "statistics",
    description:
      "Find the value at a chosen percentile of a list using linear interpolation.",
    keywords: ["percentile", "P90", "rank"],
    formula: {
      id: "statistics.percentile",
      expression: "Pp = value at rank (p / 100) × (n − 1), interpolated",
      variables: "p = percentile 0–100, n = count",
      assumptions: [
        "Uses linear interpolation between closest ranks (the R-7 / PERCENTILE.INC method).",
        "The 0th percentile is the minimum and the 100th is the maximum.",
      ],
      source: "Descriptive statistics",
    },
    fields: [
      valuesField("15, 20, 35, 40, 50"),
      {
        key: "percentile",
        label: "Percentile (%)",
        kind: "number",
        default: 90,
        min: 0,
        max: 100,
        step: 1,
      },
    ],
    outputs: [
      { key: "percentileValue", label: "Value at percentile", kind: "number" },
      { key: "percentile", label: "Percentile", kind: "number", unit: "%" },
      { key: "count", label: "Count", kind: "integer" },
    ],
    example: { values: "15, 20, 35, 40, 50", percentile: 90 },
    compute: (input) => {
      const values = list(input);
      const percentile = n(input, "percentile");
      return {
        percentileValue: quantile(values, percentile),
        percentile,
        count: values.length,
      };
    },
  }),

  defineCalculator({
    id: "z_score_calculator",
    name: "Z-Score Calculator",
    slug: "z-score",
    topic: "statistics",
    description:
      "Measure how many standard deviations a value lies from the mean and its normal percentile.",
    keywords: ["z-score", "standard score", "percentile from z"],
    formula: {
      id: "statistics.z_score",
      expression: "z = (x − μ) / σ; percentile = Φ(z) × 100",
      variables:
        "x = value, μ = mean, σ = standard deviation, Φ = standard normal CDF",
      assumptions: [
        "The standard deviation must be greater than zero.",
        "The percentile assumes the data are approximately normally distributed.",
      ],
      source: "Standard score definition",
    },
    fields: [
      { key: "value", label: "Value (x)", kind: "number", default: 85 },
      { key: "mean", label: "Mean (μ)", kind: "number", default: 70 },
      {
        key: "standardDeviation",
        label: "Standard deviation (σ)",
        kind: "number",
        default: 10,
        min: 0,
      },
    ],
    outputs: [
      { key: "zScore", label: "Z-score", kind: "number" },
      {
        key: "probabilityBelow",
        label: "Probability below (Φ(z))",
        kind: "number",
      },
      { key: "percentile", label: "Percentile", kind: "number", unit: "%" },
    ],
    example: { value: 85, mean: 70, standardDeviation: 10 },
    compute: (input) => {
      const value = n(input, "value");
      const meanValue = n(input, "mean");
      const sd = n(input, "standardDeviation");
      if (!(sd > 0))
        throw new Error("The standard deviation must be greater than zero.");
      const zScore = (value - meanValue) / sd;
      const probabilityBelow = normalCdf(zScore);
      return { zScore, probabilityBelow, percentile: probabilityBelow * 100 };
    },
  }),

  defineCalculator({
    id: "standard_error_calculator",
    name: "Standard Error Calculator",
    slug: "standard-error",
    topic: "statistics",
    description:
      "Compute the standard error of the mean from a list using s / √n.",
    keywords: ["standard error", "SEM", "standard error of the mean"],
    formula: {
      id: "statistics.standard_error",
      expression: "SE = s / √n",
      variables: "s = sample standard deviation, n = count",
      assumptions: [
        "Uses the sample standard deviation (n − 1) and needs at least two values.",
      ],
      source: "Sampling theory",
    },
    fields: [valuesField("2, 4, 4, 4, 5, 5, 7, 9")],
    outputs: [
      {
        key: "standardError",
        label: "Standard error of the mean",
        kind: "number",
      },
      {
        key: "standardDeviation",
        label: "Sample standard deviation",
        kind: "number",
      },
      { key: "mean", label: "Mean", kind: "number" },
      { key: "count", label: "Sample size", kind: "integer" },
    ],
    example: { values: "2, 4, 4, 4, 5, 5, 7, 9" },
    compute: (input) => {
      const values = list(input, "values", 2);
      const sd = standardDeviation(values, true);
      return {
        standardError: sd / Math.sqrt(values.length),
        standardDeviation: sd,
        mean: mean(values),
        count: values.length,
      };
    },
  }),

  defineCalculator({
    id: "coefficient_of_variation_calculator",
    name: "Coefficient of Variation Calculator",
    slug: "coefficient-of-variation",
    topic: "statistics",
    description:
      "Express the sample standard deviation as a percentage of the mean to compare relative spread.",
    keywords: ["coefficient of variation", "CV", "relative standard deviation"],
    formula: {
      id: "statistics.coefficient_of_variation",
      expression: "CV = (s / |x̄|) × 100%",
      variables: "s = sample standard deviation, x̄ = mean",
      assumptions: [
        "The mean must not be zero.",
        "Uses the sample standard deviation (n − 1) and needs at least two values.",
      ],
      source: "Descriptive statistics",
    },
    fields: [valuesField("2, 4, 4, 4, 5, 5, 7, 9")],
    outputs: [
      {
        key: "coefficientOfVariation",
        label: "Coefficient of variation",
        kind: "number",
        unit: "%",
      },
      {
        key: "standardDeviation",
        label: "Sample standard deviation",
        kind: "number",
      },
      { key: "mean", label: "Mean", kind: "number" },
    ],
    example: { values: "2, 4, 4, 4, 5, 5, 7, 9" },
    compute: (input) => {
      const values = list(input, "values", 2);
      const average = mean(values);
      if (average === 0)
        throw new Error(
          "The coefficient of variation is undefined when the mean is zero.",
        );
      return {
        coefficientOfVariation:
          (standardDeviation(values, true) / Math.abs(average)) * 100,
        standardDeviation: standardDeviation(values, true),
        mean: average,
      };
    },
  }),

  defineCalculator({
    id: "geometric_mean_calculator",
    name: "Geometric Mean Calculator",
    slug: "geometric-mean",
    topic: "statistics",
    description:
      "Find the geometric mean of positive numbers as the nth root of their product.",
    keywords: ["geometric mean", "compound average", "nth root of product"],
    formula: {
      id: "statistics.geometric_mean",
      expression: "GM = ⁿ√(x₁ × x₂ × … × xₙ) = exp(mean(ln x))",
      variables: "x = positive values, n = count",
      assumptions: ["All values must be greater than zero."],
      source: "Means (Pythagorean means)",
    },
    fields: [valuesField("2, 8, 32")],
    outputs: [
      { key: "geometricMean", label: "Geometric mean", kind: "number" },
      { key: "arithmeticMean", label: "Arithmetic mean", kind: "number" },
      { key: "count", label: "Count", kind: "integer" },
    ],
    example: { values: "2, 8, 32" },
    compute: (input) => {
      const values = list(input);
      if (values.some((value) => !(value > 0)))
        throw new Error(
          "The geometric mean requires all values to be greater than zero.",
        );
      const geometricMean = Math.exp(
        values.reduce((total, value) => total + Math.log(value), 0) /
          values.length,
      );
      if (!Number.isFinite(geometricMean))
        throw new Error("The geometric mean is too large to represent.");
      return {
        geometricMean,
        arithmeticMean: mean(values),
        count: values.length,
      };
    },
  }),

  defineCalculator({
    id: "harmonic_mean_calculator",
    name: "Harmonic Mean Calculator",
    slug: "harmonic-mean",
    topic: "statistics",
    description:
      "Find the harmonic mean of positive numbers, the right average for rates and ratios.",
    keywords: ["harmonic mean", "average speed", "reciprocal mean"],
    formula: {
      id: "statistics.harmonic_mean",
      expression: "HM = n / (1/x₁ + 1/x₂ + … + 1/xₙ)",
      variables: "x = positive values, n = count",
      assumptions: ["All values must be greater than zero."],
      source: "Means (Pythagorean means)",
    },
    fields: [valuesField("2, 4, 8")],
    outputs: [
      { key: "harmonicMean", label: "Harmonic mean", kind: "number" },
      { key: "arithmeticMean", label: "Arithmetic mean", kind: "number" },
      { key: "count", label: "Count", kind: "integer" },
    ],
    example: { values: "2, 4, 8" },
    compute: (input) => {
      const values = list(input);
      if (values.some((value) => !(value > 0)))
        throw new Error(
          "The harmonic mean requires all values to be greater than zero.",
        );
      const reciprocalSum = values.reduce(
        (total, value) => total + 1 / value,
        0,
      );
      return {
        harmonicMean: values.length / reciprocalSum,
        arithmeticMean: mean(values),
        count: values.length,
      };
    },
  }),

  defineCalculator({
    id: "root_mean_square_calculator",
    name: "Root Mean Square Calculator",
    slug: "root-mean-square",
    topic: "statistics",
    description:
      "Compute the root mean square (quadratic mean) of a list of numbers.",
    keywords: ["RMS", "root mean square", "quadratic mean"],
    formula: {
      id: "statistics.root_mean_square",
      expression: "RMS = √((x₁² + x₂² + … + xₙ²) / n)",
      variables: "x = values, n = count",
      assumptions: ["At least one finite value is required."],
      source: "Means (Pythagorean means)",
    },
    fields: [valuesField("3, 4, 0")],
    outputs: [
      { key: "rootMeanSquare", label: "Root mean square", kind: "number" },
      { key: "mean", label: "Arithmetic mean", kind: "number" },
      { key: "count", label: "Count", kind: "integer" },
    ],
    example: { values: "3, 4, 0" },
    compute: (input) => {
      const values = list(input);
      const squares = values.reduce((total, value) => total + value * value, 0);
      return {
        rootMeanSquare: Math.sqrt(squares / values.length),
        mean: mean(values),
        count: values.length,
      };
    },
  }),

  defineCalculator({
    id: "pearson_correlation_calculator",
    name: "Pearson Correlation Calculator",
    slug: "pearson-correlation",
    topic: "statistics",
    description:
      "Measure the strength of a linear relationship between two paired lists.",
    keywords: ["Pearson correlation", "r", "linear correlation"],
    formula: {
      id: "statistics.pearson_correlation",
      expression: "r = Σ((x − x̄)(y − ȳ)) / √(Σ(x − x̄)² × Σ(y − ȳ)²)",
      variables: "x, y = paired values of equal length",
      assumptions: [
        "Both lists must have the same length (at least 3) and each must vary.",
        "r measures linear association only, from −1 to 1.",
      ],
      source: "Karl Pearson's correlation coefficient",
    },
    fields: [
      valuesField("1, 2, 3, 4, 5", "X values"),
      valuesField("2, 4, 5, 4, 5", "Y values", "valuesY"),
    ],
    outputs: [
      { key: "correlation", label: "Pearson correlation (r)", kind: "number" },
      { key: "covariance", label: "Sample covariance", kind: "number" },
      { key: "count", label: "Pairs", kind: "integer" },
    ],
    example: { values: "1, 2, 3, 4, 5", valuesY: "2, 4, 5, 4, 5" },
    compute: (input) => {
      const { x, y } = pairedLists(input, "values", "valuesY", 3);
      return {
        correlation: pearsonOf(x, y),
        covariance: covarianceOf(x, y, true),
        count: x.length,
      };
    },
  }),

  defineCalculator({
    id: "spearman_correlation_calculator",
    name: "Spearman Correlation Calculator",
    slug: "spearman-correlation",
    topic: "statistics",
    description:
      "Measure the strength of a monotonic relationship between two paired lists using ranks.",
    keywords: ["Spearman correlation", "rank correlation", "rho"],
    formula: {
      id: "statistics.spearman_correlation",
      expression: "ρ = Pearson correlation of the average ranks of x and y",
      variables: "x, y = paired values of equal length",
      assumptions: [
        "Both lists must have the same length (at least 3) and each must vary.",
        "Tied values receive their average rank.",
      ],
      source: "Charles Spearman's rank correlation coefficient",
    },
    fields: [
      valuesField("1, 2, 3, 4, 5", "X values"),
      valuesField("1, 4, 9, 16, 25", "Y values", "valuesY"),
    ],
    outputs: [
      { key: "correlation", label: "Spearman correlation (ρ)", kind: "number" },
      { key: "count", label: "Pairs", kind: "integer" },
    ],
    example: { values: "1, 2, 3, 4, 5", valuesY: "1, 4, 9, 16, 25" },
    compute: (input) => {
      const { x, y } = pairedLists(input, "values", "valuesY", 3);
      return {
        correlation: pearsonOf(averageRanks(x), averageRanks(y)),
        count: x.length,
      };
    },
  }),

  defineCalculator({
    id: "linear_regression_calculator",
    name: "Linear Regression Calculator",
    slug: "linear-regression",
    topic: "statistics",
    description:
      "Fit the least-squares line y = mx + b to paired data and report its equation and r².",
    keywords: ["linear regression", "least squares", "line of best fit"],
    formula: {
      id: "statistics.linear_regression",
      expression:
        "slope = Σ((x − x̄)(y − ȳ)) / Σ(x − x̄)²; intercept = ȳ − slope × x̄; R² = 1 − SSres/SST",
      variables: "x = predictor values, y = response values",
      assumptions: [
        "Both lists must have the same length (at least 2) and x must vary.",
        "The y values must vary to compute R².",
        "The fit minimizes squared vertical residuals.",
      ],
      source: "Ordinary least squares",
    },
    fields: [
      valuesField("1, 2, 3, 4, 5", "X values"),
      valuesField("2, 4, 5, 4, 5", "Y values", "valuesY"),
    ],
    outputs: [
      { key: "slope", label: "Slope (m)", kind: "number" },
      { key: "intercept", label: "Intercept (b)", kind: "number" },
      { key: "equation", label: "Equation", kind: "text" },
      { key: "rSquared", label: "R²", kind: "number" },
      { key: "count", label: "Pairs", kind: "integer" },
    ],
    example: { values: "1, 2, 3, 4, 5", valuesY: "2, 4, 5, 4, 5" },
    compute: (input) => {
      const { x, y } = pairedLists(input, "values", "valuesY", 2);
      requireVariation(x, "The X list");
      requireVariation(y, "The Y list");
      const meanX = mean(x);
      const meanY = mean(y);
      let sxy = 0;
      let sxx = 0;
      for (let i = 0; i < x.length; i++) {
        sxy += (x[i]! - meanX) * (y[i]! - meanY);
        sxx += (x[i]! - meanX) ** 2;
      }
      const slope = sxy / sxx;
      const intercept = meanY - slope * meanX;
      const residualSum = y.reduce(
        (total, value, index) =>
          total + (value - (slope * x[index]! + intercept)) ** 2,
        0,
      );
      const totalSum = y.reduce(
        (total, value) => total + (value - meanY) ** 2,
        0,
      );
      if (!(totalSum > 0))
        throw new Error("The Y values must vary to compute R².");
      return {
        slope,
        intercept,
        equation: `y = ${formatCoefficient(slope)}x ${
          intercept < 0 ? "−" : "+"
        } ${formatCoefficient(Math.abs(intercept))}`,
        rSquared: 1 - residualSum / totalSum,
        count: x.length,
      };
    },
  }),

  defineCalculator({
    id: "r_squared_calculator",
    name: "R-Squared Calculator",
    slug: "r-squared",
    topic: "statistics",
    description:
      "Compute the coefficient of determination 1 − SSres/SST from observed and predicted values.",
    keywords: ["R squared", "coefficient of determination", "goodness of fit"],
    formula: {
      id: "statistics.r_squared",
      expression: "R² = 1 − SSres / SST; SSres = Σ(y − ŷ)²; SST = Σ(y − ȳ)²",
      variables:
        "y = observed values, ŷ = predicted values, ȳ = mean of observed",
      assumptions: [
        "Both lists must have the same length (at least 2).",
        "The observed values must vary (SST > 0).",
        "R² can be negative when predictions are worse than the mean.",
      ],
      source: "Coefficient of determination",
    },
    fields: [
      valuesField("3, 5, 7, 9", "Observed values"),
      valuesField("2.9, 5.1, 6.8, 9.2", "Predicted values", "valuesY"),
    ],
    outputs: [
      { key: "rSquared", label: "R²", kind: "number" },
      { key: "ssResidual", label: "Residual sum of squares", kind: "number" },
      { key: "ssTotal", label: "Total sum of squares", kind: "number" },
      { key: "count", label: "Pairs", kind: "integer" },
    ],
    example: { values: "3, 5, 7, 9", valuesY: "2.9, 5.1, 6.8, 9.2" },
    compute: (input) => {
      const { x: observed, y: predicted } = pairedLists(
        input,
        "values",
        "valuesY",
        2,
      );
      requireVariation(observed, "The observed list");
      const meanObserved = mean(observed);
      let ssResidual = 0;
      let ssTotal = 0;
      for (let i = 0; i < observed.length; i++) {
        ssResidual += (observed[i]! - predicted[i]!) ** 2;
        ssTotal += (observed[i]! - meanObserved) ** 2;
      }
      return {
        rSquared: 1 - ssResidual / ssTotal,
        ssResidual,
        ssTotal,
        count: observed.length,
      };
    },
  }),

  defineCalculator({
    id: "covariance_calculator",
    name: "Covariance Calculator",
    slug: "covariance",
    topic: "statistics",
    description:
      "Measure how two paired lists vary together, reported as both sample and population covariance.",
    keywords: ["covariance", "joint variation", "sample covariance"],
    formula: {
      id: "statistics.covariance",
      expression:
        "sample cov = Σ((x − x̄)(y − ȳ)) / (n − 1); population cov = Σ((x − x̄)(y − ȳ)) / n",
      variables: "x, y = paired values of equal length",
      assumptions: [
        "Both lists must have the same length (at least 2).",
        "The sample covariance divides by n − 1; the population covariance divides by n.",
      ],
      source: "Descriptive statistics",
    },
    fields: [
      valuesField("1, 2, 3, 4, 5", "X values"),
      valuesField("2, 4, 5, 4, 5", "Y values", "valuesY"),
    ],
    outputs: [
      {
        key: "sampleCovariance",
        label: "Sample covariance (n − 1)",
        kind: "number",
      },
      {
        key: "populationCovariance",
        label: "Population covariance (n)",
        kind: "number",
      },
      { key: "count", label: "Pairs", kind: "integer" },
    ],
    example: { values: "1, 2, 3, 4, 5", valuesY: "2, 4, 5, 4, 5" },
    compute: (input) => {
      const { x, y } = pairedLists(input, "values", "valuesY", 2);
      return {
        sampleCovariance: covarianceOf(x, y, true),
        populationCovariance: covarianceOf(x, y, false),
        count: x.length,
      };
    },
  }),
];
