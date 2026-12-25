import {
  assertInteger,
  assertRange,
  defineCalculator,
  inputNumber,
  inputNumberList,
  type CalculatorInput,
  type CalculatorSpec,
} from "../core/spec.ts";
import {
  chiSquarePValue,
  combinations,
  factorial,
  inverseNormal,
  inverseStudentT,
  logGamma,
  normalCdf,
  normalPdf,
  permutations,
} from "../core/math.ts";

const MAX_LIST_VALUES = 10_000;

const n = (input: CalculatorInput, key: string) => inputNumber(input, key);

function probability(input: CalculatorInput, key: string): number {
  return assertRange(n(input, key), 0, 1, `The probability “${key}”`);
}

function whole(input: CalculatorInput, key: string, label: string): number {
  return assertInteger(n(input, key), label);
}

function alphaFromLevel(level: number): number {
  if (!(level > 0 && level < 100))
    throw new Error(
      "The confidence level must be a percentage between 0 and 100.",
    );
  return 1 - level / 100;
}

/** Upper critical probability 1 − α/2 for a two-sided interval. */
function criticalProbability(level: number): number {
  const upper = 1 - alphaFromLevel(level) / 2;
  if (!(upper < 1))
    throw new Error("The confidence level is too close to 100%.");
  return upper;
}

/** Binomial PMF evaluated in log space so large n does not overflow. */
function binomialPmf(trials: number, successes: number, p: number): number {
  if (p === 0) return successes === 0 ? 1 : 0;
  if (p === 1) return successes === trials ? 1 : 0;
  const logPmf =
    logGamma(trials + 1) -
    logGamma(successes + 1) -
    logGamma(trials - successes + 1) +
    successes * Math.log(p) +
    (trials - successes) * Math.log(1 - p);
  return Math.exp(logPmf);
}

function poissonPmf(lambda: number, successes: number): number {
  return Math.exp(
    -lambda + successes * Math.log(lambda) - logGamma(successes + 1),
  );
}

function clampProbability(value: number): number {
  return Math.max(0, Math.min(1, value));
}

export const probabilitySpecs: CalculatorSpec[] = [
  defineCalculator({
    id: "permutation_calculator",
    name: "Permutation Calculator",
    slug: "permutation",
    topic: "statistics",
    description:
      "Count ordered arrangements of r items chosen from n distinct items.",
    keywords: ["permutation", "nPr", "ordered arrangements"],
    formula: {
      id: "probability.permutation",
      expression: "P(n, r) = n! / (n − r)!",
      variables: "n = total items, r = items chosen",
      assumptions: [
        "Order matters and items are not repeated.",
        "Requires whole numbers with 0 ≤ r ≤ n.",
        "Very large counts may exceed exact integer precision.",
      ],
      source: "Combinatorics",
    },
    fields: [
      {
        key: "n",
        label: "Total items (n)",
        kind: "number",
        default: 5,
        step: 1,
        min: 0,
      },
      {
        key: "r",
        label: "Items chosen (r)",
        kind: "number",
        default: 2,
        step: 1,
        min: 0,
      },
    ],
    outputs: [
      { key: "result", label: "Permutations P(n, r)", kind: "number" },
      { key: "expression", label: "Calculation", kind: "text" },
    ],
    example: { n: 5, r: 2 },
    compute: (input) => {
      const total = whole(input, "n", "The total number of items");
      const chosen = whole(input, "r", "The number of items chosen");
      const result = permutations(total, chosen);
      if (!Number.isFinite(result))
        throw new Error("The result is too large to represent.");
      return {
        result,
        expression: `P(${total}, ${chosen}) = ${total}! / (${total} − ${chosen})! = ${result}`,
      };
    },
  }),

  defineCalculator({
    id: "combination_calculator",
    name: "Combination Calculator",
    slug: "combination",
    topic: "statistics",
    description:
      "Count unordered selections of r items chosen from n distinct items.",
    keywords: ["combination", "nCr", "choose"],
    formula: {
      id: "probability.combination",
      expression: "C(n, r) = n! / (r! × (n − r)!)",
      variables: "n = total items, r = items chosen",
      assumptions: [
        "Order does not matter and items are not repeated.",
        "Requires whole numbers with 0 ≤ r ≤ n.",
        "Very large counts may exceed exact integer precision.",
      ],
      source: "Combinatorics",
    },
    fields: [
      {
        key: "n",
        label: "Total items (n)",
        kind: "number",
        default: 5,
        step: 1,
        min: 0,
      },
      {
        key: "r",
        label: "Items chosen (r)",
        kind: "number",
        default: 2,
        step: 1,
        min: 0,
      },
    ],
    outputs: [
      { key: "result", label: "Combinations C(n, r)", kind: "number" },
      { key: "expression", label: "Calculation", kind: "text" },
    ],
    example: { n: 5, r: 2 },
    compute: (input) => {
      const total = whole(input, "n", "The total number of items");
      const chosen = whole(input, "r", "The number of items chosen");
      const result = combinations(total, chosen);
      if (!Number.isFinite(result))
        throw new Error("The result is too large to represent.");
      return {
        result,
        expression: `C(${total}, ${chosen}) = ${total}! / (${chosen}! × (${total} − ${chosen})!) = ${result}`,
      };
    },
  }),

  defineCalculator({
    id: "factorial_calculator",
    name: "Factorial Calculator",
    slug: "factorial",
    topic: "statistics",
    description:
      "Compute n! for a whole number up to 170 with its exact digit count.",
    keywords: ["factorial", "n!", "5 factorial"],
    formula: {
      id: "probability.factorial",
      expression: "n! = n × (n − 1) × … × 2 × 1, with 0! = 1",
      variables: "n = whole number",
      assumptions: [
        "n must be a whole number from 0 to 170 (171! exceeds JavaScript's number range).",
      ],
      source: "Combinatorics",
    },
    fields: [
      {
        key: "n",
        label: "Whole number (n)",
        kind: "number",
        default: 5,
        step: 1,
        min: 0,
        max: 170,
      },
    ],
    outputs: [
      { key: "result", label: "n!", kind: "number" },
      { key: "scientificNotation", label: "Scientific notation", kind: "text" },
      { key: "digits", label: "Digits", kind: "integer" },
    ],
    example: { n: 5 },
    compute: (input) => {
      const value = whole(input, "n", "The number");
      assertRange(value, 0, 170, "The number");
      const result = factorial(value);
      let exact = 1n;
      for (let i = 2n; i <= BigInt(value); i++) exact *= i;
      return {
        result,
        scientificNotation: result.toExponential(6),
        digits: exact.toString().length,
      };
    },
  }),

  defineCalculator({
    id: "basic_probability_calculator",
    name: "Basic Probability Calculator",
    slug: "basic-probability",
    topic: "statistics",
    description:
      "Turn favorable and total outcomes into a probability, percentage and complement.",
    keywords: ["probability", "favorable outcomes", "complement"],
    formula: {
      id: "probability.basic_probability",
      expression: "P(A) = favorable outcomes / total outcomes",
      variables: "A = event of interest",
      assumptions: [
        "Outcomes are equally likely and favorable outcomes cannot exceed total outcomes.",
        "The total number of outcomes must be greater than zero.",
      ],
      source: "Classical probability",
    },
    fields: [
      {
        key: "favorableOutcomes",
        label: "Favorable outcomes",
        kind: "number",
        default: 3,
        step: 1,
        min: 0,
      },
      {
        key: "totalOutcomes",
        label: "Total outcomes",
        kind: "number",
        default: 8,
        step: 1,
        min: 1,
      },
    ],
    outputs: [
      { key: "probability", label: "Probability P(A)", kind: "number" },
      { key: "percent", label: "Probability", kind: "number", unit: "%" },
      { key: "complement", label: "Complement P(not A)", kind: "number" },
    ],
    example: { favorableOutcomes: 3, totalOutcomes: 8 },
    compute: (input) => {
      const total = whole(
        input,
        "totalOutcomes",
        "The number of total outcomes",
      );
      if (!(total > 0))
        throw new Error(
          "The total number of outcomes must be greater than zero.",
        );
      const favorable = whole(
        input,
        "favorableOutcomes",
        "The number of favorable outcomes",
      );
      assertRange(favorable, 0, total, "The number of favorable outcomes");
      const value = favorable / total;
      return {
        probability: value,
        percent: value * 100,
        complement: 1 - value,
      };
    },
  }),

  defineCalculator({
    id: "conditional_probability_calculator",
    name: "Conditional Probability Calculator",
    slug: "conditional-probability",
    topic: "statistics",
    description:
      "Compute P(A|B) from the joint probability P(A and B) and P(B).",
    keywords: ["conditional probability", "P(A|B)", "given"],
    formula: {
      id: "probability.conditional_probability",
      expression: "P(A|B) = P(A ∩ B) / P(B)",
      variables:
        "P(A ∩ B) = joint probability, P(B) = probability of the condition",
      assumptions: [
        "All probabilities are between 0 and 1.",
        "P(B) must be greater than zero and P(A ∩ B) cannot exceed P(B).",
      ],
      source: "Definition of conditional probability",
    },
    fields: [
      {
        key: "pAandB",
        label: "P(A and B)",
        kind: "number",
        default: 0.2,
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "pB",
        label: "P(B)",
        kind: "number",
        default: 0.5,
        min: 0,
        max: 1,
        step: 0.01,
      },
    ],
    outputs: [
      { key: "conditionalProbability", label: "P(A|B)", kind: "number" },
      { key: "complement", label: "P(not A|B)", kind: "number" },
    ],
    example: { pAandB: 0.2, pB: 0.5 },
    compute: (input) => {
      const joint = probability(input, "pAandB");
      const pB = probability(input, "pB");
      if (!(pB > 0)) throw new Error("P(B) must be greater than zero.");
      if (joint > pB)
        throw new Error("P(A and B) cannot be greater than P(B).");
      const conditional = joint / pB;
      return {
        conditionalProbability: conditional,
        complement: 1 - conditional,
      };
    },
  }),

  defineCalculator({
    id: "bayes_theorem_calculator",
    name: "Bayes' Theorem Calculator",
    slug: "bayes-theorem",
    topic: "statistics",
    description:
      "Update the probability of A after observing B using prior and likelihoods.",
    keywords: ["Bayes theorem", "posterior probability", "prior likelihood"],
    formula: {
      id: "probability.bayes_theorem",
      expression:
        "P(A|B) = P(B|A) × P(A) / (P(B|A) × P(A) + P(B|not A) × (1 − P(A)))",
      variables: "P(A) = prior, P(B|A) and P(B|not A) = likelihoods",
      assumptions: [
        "All probabilities are between 0 and 1.",
        "The total probability of B must be greater than zero.",
      ],
      source: "Bayes' theorem",
    },
    fields: [
      {
        key: "pA",
        label: "Prior P(A)",
        kind: "number",
        default: 0.01,
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "pBGivenA",
        label: "P(B|A)",
        kind: "number",
        default: 0.95,
        min: 0,
        max: 1,
        step: 0.01,
      },
      {
        key: "pBGivenNotA",
        label: "P(B|not A)",
        kind: "number",
        default: 0.05,
        min: 0,
        max: 1,
        step: 0.01,
      },
    ],
    outputs: [
      { key: "posterior", label: "Posterior P(A|B)", kind: "number" },
      { key: "evidence", label: "P(B)", kind: "number" },
      { key: "posteriorNotA", label: "P(not A|B)", kind: "number" },
    ],
    example: { pA: 0.01, pBGivenA: 0.95, pBGivenNotA: 0.05 },
    compute: (input) => {
      const prior = probability(input, "pA");
      const likelihoodA = probability(input, "pBGivenA");
      const likelihoodNotA = probability(input, "pBGivenNotA");
      const evidence = likelihoodA * prior + likelihoodNotA * (1 - prior);
      if (!(evidence > 0))
        throw new Error(
          "The total probability of B must be greater than zero.",
        );
      const posterior = (likelihoodA * prior) / evidence;
      return { posterior, evidence, posteriorNotA: 1 - posterior };
    },
  }),

  defineCalculator({
    id: "binomial_distribution_calculator",
    name: "Binomial Distribution Calculator",
    slug: "binomial-distribution",
    topic: "statistics",
    description:
      "Find P(X = k) and P(X ≤ k) for k successes in n independent trials.",
    keywords: [
      "binomial distribution",
      "Bernoulli trials",
      "exactly k successes",
    ],
    formula: {
      id: "probability.binomial_distribution",
      expression:
        "P(X = k) = C(n, k) × p^k × (1 − p)^(n − k); P(X ≤ k) = Σᵢ₌₀ᵏ P(X = i)",
      variables: "n = trials, k = successes, p = success probability",
      assumptions: [
        "Trials are independent with a constant success probability p.",
        "n is at most 1000 and 0 ≤ k ≤ n.",
      ],
      source: "Binomial distribution",
    },
    fields: [
      {
        key: "trials",
        label: "Trials (n)",
        kind: "number",
        default: 10,
        step: 1,
        min: 1,
        max: 1000,
      },
      {
        key: "successes",
        label: "Successes (k)",
        kind: "number",
        default: 3,
        step: 1,
        min: 0,
      },
      {
        key: "p",
        label: "Success probability (p)",
        kind: "number",
        default: 0.5,
        min: 0,
        max: 1,
        step: 0.01,
      },
    ],
    outputs: [
      { key: "pmf", label: "P(X = k)", kind: "number" },
      { key: "cdf", label: "P(X ≤ k)", kind: "number" },
      { key: "mean", label: "Mean", kind: "number" },
      { key: "standardDeviation", label: "Standard deviation", kind: "number" },
    ],
    example: { trials: 10, successes: 3, p: 0.5 },
    compute: (input) => {
      const trials = whole(input, "trials", "The number of trials");
      assertRange(trials, 1, 1000, "The number of trials");
      const successes = whole(input, "successes", "The number of successes");
      assertRange(successes, 0, trials, "The number of successes");
      const p = probability(input, "p");
      let cdf = 0;
      for (let i = 0; i <= successes; i++) cdf += binomialPmf(trials, i, p);
      return {
        pmf: binomialPmf(trials, successes, p),
        cdf: clampProbability(cdf),
        mean: trials * p,
        standardDeviation: Math.sqrt(trials * p * (1 - p)),
      };
    },
  }),

  defineCalculator({
    id: "normal_distribution_calculator",
    name: "Normal Distribution Calculator",
    slug: "normal-distribution",
    topic: "statistics",
    description:
      "Evaluate the normal PDF and CDF at a value and the probability between two bounds.",
    keywords: ["normal distribution", "Gaussian", "probability between"],
    formula: {
      id: "probability.normal_distribution",
      expression:
        "PDF = exp(−½z²) / (σ√(2π)); CDF = Φ(z); P(a ≤ X ≤ b) = Φ((b − μ)/σ) − Φ((a − μ)/σ)",
      variables: "x = value, μ = mean, σ = standard deviation, z = (x − μ)/σ",
      assumptions: [
        "The standard deviation must be greater than zero.",
        "The lower bound must not exceed the upper bound.",
      ],
      source: "Normal (Gaussian) distribution",
    },
    fields: [
      { key: "mean", label: "Mean (μ)", kind: "number", default: 0 },
      {
        key: "standardDeviation",
        label: "Standard deviation (σ)",
        kind: "number",
        default: 1,
        min: 0,
      },
      { key: "x", label: "Value (x)", kind: "number", default: 1.96 },
      {
        key: "lower",
        label: "Between: lower bound",
        kind: "number",
        default: -1,
      },
      {
        key: "upper",
        label: "Between: upper bound",
        kind: "number",
        default: 1,
      },
    ],
    outputs: [
      { key: "pdf", label: "PDF at x", kind: "number" },
      { key: "cdf", label: "P(X ≤ x)", kind: "number" },
      {
        key: "betweenProbability",
        label: "P(lower ≤ X ≤ upper)",
        kind: "number",
      },
      { key: "zScore", label: "Z-score of x", kind: "number" },
    ],
    example: { mean: 0, standardDeviation: 1, x: 1.96, lower: -1, upper: 1 },
    compute: (input) => {
      const meanValue = n(input, "mean");
      const sd = n(input, "standardDeviation");
      if (!(sd > 0))
        throw new Error("The standard deviation must be greater than zero.");
      const x = n(input, "x");
      const lower = n(input, "lower");
      const upper = n(input, "upper");
      if (lower > upper)
        throw new Error("The lower bound must not exceed the upper bound.");
      return {
        pdf: normalPdf(x, meanValue, sd),
        cdf: normalCdf(x, meanValue, sd),
        betweenProbability: clampProbability(
          normalCdf(upper, meanValue, sd) - normalCdf(lower, meanValue, sd),
        ),
        zScore: (x - meanValue) / sd,
      };
    },
  }),

  defineCalculator({
    id: "poisson_distribution_calculator",
    name: "Poisson Distribution Calculator",
    slug: "poisson-distribution",
    topic: "statistics",
    description:
      "Find P(X = k) and P(X ≤ k) for events occurring at a given average rate.",
    keywords: ["Poisson distribution", "rate", "events per interval"],
    formula: {
      id: "probability.poisson_distribution",
      expression: "P(X = k) = e^(−λ) × λ^k / k!; P(X ≤ k) = Σᵢ₌₀ᵏ P(X = i)",
      variables: "λ = average rate (mean), k = event count",
      assumptions: [
        "Events are independent and occur at a constant average rate λ.",
        "λ must be greater than zero and k must be a non-negative whole number.",
      ],
      source: "Poisson distribution",
    },
    fields: [
      {
        key: "lambda",
        label: "Average rate (λ)",
        kind: "number",
        default: 3,
        min: 0,
        step: 0.1,
      },
      {
        key: "k",
        label: "Events (k)",
        kind: "number",
        default: 2,
        step: 1,
        min: 0,
        max: 10000,
      },
    ],
    outputs: [
      { key: "pmf", label: "P(X = k)", kind: "number" },
      { key: "cdf", label: "P(X ≤ k)", kind: "number" },
      { key: "mean", label: "Mean", kind: "number" },
      { key: "standardDeviation", label: "Standard deviation", kind: "number" },
    ],
    example: { lambda: 3, k: 2 },
    compute: (input) => {
      const lambda = n(input, "lambda");
      if (!(lambda > 0))
        throw new Error("The average rate λ must be greater than zero.");
      const events = whole(input, "k", "The number of events");
      assertRange(events, 0, MAX_LIST_VALUES, "The number of events");
      let cdf = 0;
      for (let i = 0; i <= events; i++) cdf += poissonPmf(lambda, i);
      return {
        pmf: poissonPmf(lambda, events),
        cdf: clampProbability(cdf),
        mean: lambda,
        standardDeviation: Math.sqrt(lambda),
      };
    },
  }),

  defineCalculator({
    id: "exponential_distribution_calculator",
    name: "Exponential Distribution Calculator",
    slug: "exponential-distribution",
    topic: "statistics",
    description:
      "Evaluate the exponential PDF and CDF for waiting times at a given rate.",
    keywords: ["exponential distribution", "waiting time", "rate"],
    formula: {
      id: "probability.exponential_distribution",
      expression: "PDF = λe^(−λx); CDF = 1 − e^(−λx); P(X > x) = e^(−λx)",
      variables: "λ = rate, x = value (≥ 0)",
      assumptions: [
        "The rate λ must be greater than zero and x must not be negative.",
        "Mean and standard deviation both equal 1 / λ.",
      ],
      source: "Exponential distribution",
    },
    fields: [
      {
        key: "rate",
        label: "Rate (λ)",
        kind: "number",
        default: 0.5,
        min: 0,
        step: 0.01,
      },
      { key: "x", label: "Value (x)", kind: "number", default: 4, min: 0 },
    ],
    outputs: [
      { key: "pdf", label: "PDF at x", kind: "number" },
      { key: "cdf", label: "P(X ≤ x)", kind: "number" },
      { key: "survival", label: "P(X > x)", kind: "number" },
      { key: "mean", label: "Mean", kind: "number" },
      { key: "standardDeviation", label: "Standard deviation", kind: "number" },
    ],
    example: { rate: 0.5, x: 4 },
    compute: (input) => {
      const rate = n(input, "rate");
      if (!(rate > 0)) throw new Error("The rate λ must be greater than zero.");
      const x = n(input, "x");
      if (x < 0) throw new Error("The value x must not be negative.");
      const survival = Math.exp(-rate * x);
      return {
        pdf: rate * survival,
        cdf: 1 - survival,
        survival,
        mean: 1 / rate,
        standardDeviation: 1 / rate,
      };
    },
  }),

  defineCalculator({
    id: "confidence_interval_calculator",
    name: "Confidence Interval Calculator",
    slug: "confidence-interval",
    topic: "statistics",
    description:
      "Build a confidence interval for a mean using the t distribution when σ is unknown.",
    keywords: ["confidence interval", "margin of error", "t critical value"],
    formula: {
      id: "probability.confidence_interval",
      expression: "x̄ ± t(1 − α/2, n − 1) × s / √n",
      variables:
        "x̄ = sample mean, s = sample standard deviation, n = sample size, α = 1 − level/100",
      assumptions: [
        "The sample is random and the population is approximately normal (or n is large).",
        "The population standard deviation is unknown, so the t distribution is used.",
        "Sample size must be at least 2.",
      ],
      source: "Student's t distribution",
    },
    fields: [
      { key: "mean", label: "Sample mean (x̄)", kind: "number", default: 100 },
      {
        key: "standardDeviation",
        label: "Sample standard deviation (s)",
        kind: "number",
        default: 15,
        min: 0,
      },
      {
        key: "sampleSize",
        label: "Sample size (n)",
        kind: "number",
        default: 25,
        step: 1,
        min: 2,
      },
      {
        key: "confidenceLevel",
        label: "Confidence level (%)",
        kind: "number",
        default: 95,
        min: 0,
        max: 100,
        step: 0.1,
        hint: "Common levels are 90, 95 and 99; any value between 0 and 100 is accepted.",
      },
    ],
    outputs: [
      { key: "lowerBound", label: "Lower bound", kind: "number" },
      { key: "upperBound", label: "Upper bound", kind: "number" },
      { key: "marginOfError", label: "Margin of error", kind: "number" },
      { key: "standardError", label: "Standard error", kind: "number" },
      { key: "tCritical", label: "t critical value", kind: "number" },
    ],
    example: {
      mean: 100,
      standardDeviation: 15,
      sampleSize: 25,
      confidenceLevel: 95,
    },
    compute: (input) => {
      const meanValue = n(input, "mean");
      const sd = n(input, "standardDeviation");
      if (!(sd > 0))
        throw new Error(
          "The sample standard deviation must be greater than zero.",
        );
      const sampleSize = whole(input, "sampleSize", "The sample size");
      assertRange(sampleSize, 2, 1_000_000, "The sample size");
      const tCritical = inverseStudentT(
        criticalProbability(n(input, "confidenceLevel")),
        sampleSize - 1,
      );
      const standardError = sd / Math.sqrt(sampleSize);
      const marginOfError = tCritical * standardError;
      return {
        lowerBound: meanValue - marginOfError,
        upperBound: meanValue + marginOfError,
        marginOfError,
        standardError,
        tCritical,
      };
    },
  }),

  defineCalculator({
    id: "sample_size_calculator",
    name: "Sample Size Calculator",
    slug: "sample-size",
    topic: "statistics",
    description:
      "Find the sample size needed for a desired margin of error on a proportion.",
    keywords: ["sample size", "margin of error", "survey size"],
    formula: {
      id: "probability.sample_size",
      expression: "n = z² × p × (1 − p) / E², rounded up",
      variables:
        "z = normal critical value, p = estimated proportion, E = margin of error",
      assumptions: [
        "The margin of error and estimated proportion are proportions between 0 and 1.",
        "Uses the normal approximation without a finite population correction.",
        "The conservative size uses p = 0.5, the largest possible variance.",
      ],
      source: "Normal approximation for a proportion",
    },
    fields: [
      {
        key: "marginOfError",
        label: "Margin of error (E)",
        kind: "number",
        default: 0.05,
        min: 0,
        max: 1,
        step: 0.01,
        hint: "As a proportion: 0.05 means ±5 percentage points.",
      },
      {
        key: "confidenceLevel",
        label: "Confidence level (%)",
        kind: "number",
        default: 95,
        min: 0,
        max: 100,
        step: 0.1,
      },
      {
        key: "estimatedProportion",
        label: "Estimated proportion (p)",
        kind: "number",
        default: 0.5,
        min: 0,
        max: 1,
        step: 0.01,
      },
    ],
    outputs: [
      {
        key: "requiredSampleSize",
        label: "Required sample size",
        kind: "integer",
      },
      {
        key: "conservativeSampleSize",
        label: "Conservative size (p = 0.5)",
        kind: "integer",
      },
      { key: "zCritical", label: "z critical value", kind: "number" },
    ],
    example: {
      marginOfError: 0.05,
      confidenceLevel: 95,
      estimatedProportion: 0.5,
    },
    compute: (input) => {
      const margin = n(input, "marginOfError");
      if (!(margin > 0 && margin < 1))
        throw new Error("The margin of error must be between 0 and 1.");
      const zCritical = inverseNormal(
        criticalProbability(n(input, "confidenceLevel")),
      );
      const p = n(input, "estimatedProportion");
      if (!(p > 0 && p < 1))
        throw new Error("The estimated proportion must be between 0 and 1.");
      return {
        requiredSampleSize: Math.ceil(
          (zCritical ** 2 * p * (1 - p)) / margin ** 2,
        ),
        conservativeSampleSize: Math.ceil(
          (zCritical ** 2 * 0.25) / margin ** 2,
        ),
        zCritical,
      };
    },
  }),

  defineCalculator({
    id: "chi_square_test_calculator",
    name: "Chi-Square Test Calculator",
    slug: "chi-square-test",
    topic: "statistics",
    description:
      "Run a chi-square goodness-of-fit test on observed and expected counts and report the p-value.",
    keywords: ["chi-square test", "goodness of fit", "p-value"],
    formula: {
      id: "probability.chi_square_test",
      expression: "χ² = Σ((O − E)² / E); df = k − 1; p = P(χ²df ≥ χ²)",
      variables:
        "O = observed counts, E = expected counts, k = number of categories",
      assumptions: [
        "Observed and expected lists must have the same length (at least 2).",
        "Expected counts must be positive; observed counts must not be negative.",
        "The p-value uses the chi-square upper tail with k − 1 degrees of freedom.",
      ],
      source: "Pearson's chi-square test",
    },
    fields: [
      {
        key: "observed",
        label: "Observed counts",
        kind: "text",
        default: "10, 20, 30",
        rows: 3,
        hint: "Separate numbers with commas, spaces or new lines.",
      },
      {
        key: "expected",
        label: "Expected counts",
        kind: "text",
        default: "15, 20, 25",
        rows: 3,
        hint: "Same number of entries as the observed list.",
      },
    ],
    outputs: [
      { key: "chiSquare", label: "Chi-square statistic (χ²)", kind: "number" },
      { key: "degreesOfFreedom", label: "Degrees of freedom", kind: "integer" },
      { key: "pValue", label: "P-value", kind: "number" },
    ],
    example: { observed: "10, 20, 30", expected: "15, 20, 25" },
    compute: (input) => {
      const observed = inputNumberList(input, "observed", {
        min: 2,
        max: MAX_LIST_VALUES,
      });
      const expected = inputNumberList(input, "expected", {
        min: 2,
        max: MAX_LIST_VALUES,
      });
      if (observed.length !== expected.length)
        throw new Error(
          "The observed and expected lists must have the same number of values.",
        );
      let statistic = 0;
      for (let i = 0; i < observed.length; i++) {
        if (observed[i]! < 0)
          throw new Error("Observed counts must not be negative.");
        if (!(expected[i]! > 0))
          throw new Error("Every expected count must be greater than zero.");
        statistic += (observed[i]! - expected[i]!) ** 2 / expected[i]!;
      }
      const degreesOfFreedom = observed.length - 1;
      return {
        chiSquare: statistic,
        degreesOfFreedom,
        pValue: chiSquarePValue(statistic, degreesOfFreedom),
      };
    },
  }),
];
