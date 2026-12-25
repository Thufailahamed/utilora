// What each calculator answers for its own registry example, and the formula
// it uses. Pages show these, so every figure is a real result.
import { CALCULATOR_BY_ID } from "@utilora/calculator-engine/catalog";
import {
  metadata,
  type CategoryDefinition,
  type RegisteredTool,
} from "@utilora/tool-registry";
import type { RowTool } from "@/components/finance/rows";
import { topicOf } from "@/lib/finance/topics";

/** Formula families of the engine, as groups inside a topic. */
const GROUPS: Record<string, string> = {
  algebra: "Algebra",
  geometry: "Geometry",
  trigonometry: "Trigonometry",
  calculus: "Calculus",
  linear_algebra: "Matrices and vectors",
  academic: "Grades and scale",
  physics: "Physics",
  chemistry: "Chemistry",
  electronics: "Electronics",
  mechanical: "Mechanics and heat",
  civil: "Building",
  home: "Around the home",
  statistics: "Describing data",
  probability: "Probability",
  automotive: "Driving",
  date_time: "Dates and times",
};
/** Where the formulas without a family of their own belong. */
const REST: Record<string, string> = {
  mathematics: "Numbers",
  statistics: "Describing data",
  everyday: "Percentages and costs",
};

export function groupOf(tool: RegisteredTool) {
  const topic = topicOf(tool.topics, "calculators");
  const family = CALCULATOR_BY_ID.get(tool.id)?.formula.id.split(".")[0] ?? "";
  if (topic === "everyday" && family === "home") return REST.everyday!;
  return GROUPS[family] ?? REST[topic] ?? "More";
}

const raised = (text: string) =>
  text.replace(/[-\d]/g, (c) => (c === "-" ? "⁻" : "⁰¹²³⁴⁵⁶⁷⁸⁹"[Number(c)]!));

/** The first formula with real powers, or nothing when it is a sentence. */
function shortFormula(expression: string) {
  const [first = ""] = expression.split(/;|,\s{2}/);
  const text = first
    .trim()
    .replace(/\^(-?\d+)(?![\d/])/g, (_, power: string) => raised(power));
  return text.length <= 38 && /[=≈]/.test(text) ? text : undefined;
}

/** Tools whose first figure is only a step to the answer. */
const ANSWER: Record<string, string> = {
  fraction_calculator: "Simplified fraction",
  mixed_number_calculator: "Mixed number",
  trip_fuel_calculator: "Fuel needed",
  vehicle_stopping_distance_estimator: "Total stopping distance",
  velocity_calculator: "Average velocity",
};

/** Six figures at most, with a power of ten where digits would run on. */
function number(value: number) {
  const size = Math.abs(value);
  if (size !== 0 && (size >= 1e9 || size < 1e-3)) {
    const [digits, power] = value.toExponential(3).split("e") as [
      string,
      string,
    ];
    return `${Number(digits)} × 10${raised(power.replace("+", ""))}`;
  }
  return Number(value.toPrecision(6)).toLocaleString("en-US", {
    maximumFractionDigits: 4,
  });
}

function show(value: unknown): string {
  if (typeof value === "number") return number(value);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (Array.isArray(value)) {
    const first = value.slice(0, 3).map(show).join(", ");
    return value.length > 3 ? `${first} …` : first;
  }
  return String(value ?? "");
}

export function calculatorTool(
  tool: RegisteredTool,
  category: CategoryDefinition,
): RowTool {
  const topic = topicOf(tool.topics, "calculators");
  const spec = CALCULATOR_BY_ID.get(tool.id);
  const data = metadata(tool).exampleOutput as Record<string, unknown>;
  const main =
    spec?.outputs.find((o) => o.label === ANSWER[tool.id]) ??
    // Otherwise the figure that the calculator is named after.
    spec?.outputs.find(
      (o) =>
        !o.chart && tool.name.toLowerCase().includes(o.label.toLowerCase()),
    ) ??
    spec?.outputs.find((o) => !o.chart);
  const value = main ? show(data[main.key]) : show(data.value);
  return {
    id: tool.id,
    name: tool.name,
    slug: tool.slug,
    description: tool.description,
    category: tool.category,
    topic,
    topicName: category.subcategories.find((s) => s.id === topic)?.name ?? "",
    label: main?.label ?? "Result",
    value:
      main?.unit && typeof data[main.key] === "number"
        ? `${value} ${main.unit}`
        : value,
    // The percentage calculator is older than the engine's formula list.
    formula: spec
      ? shortFormula(spec.formula.expression)
      : "part = percent ÷ 100 × whole",
    group: groupOf(tool),
  };
}
