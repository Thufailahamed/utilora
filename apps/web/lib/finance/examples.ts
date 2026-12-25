// What each Finance calculator answers for its own registry example. Pages show
// these as examples, so every number and curve is a real result.
import { FINANCE_BY_ID } from "@utilora/calculator-engine/finance/catalog";
import {
  getTool,
  metadata,
  type CategoryDefinition,
  type RegisteredTool,
} from "@utilora/tool-registry";
import type { RowTool } from "@/components/finance/rows";
import { topicOf } from "./topics";

/** Tools whose first figure repeats an input: show the answer instead. */
const ANSWER: Record<string, string> = {
  gross_to_net_salary: "netAnnual",
  income_tax: "totalTax",
};

const outputOf = (tool: RegisteredTool) =>
  metadata(tool).exampleOutput as Record<string, unknown>;

function show(
  value: unknown,
  output: { format?: string; unit?: string },
  currency: string,
) {
  if (typeof value !== "number") return String(value);
  if (output.format === "currency")
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: Math.abs(value) >= 1000 ? 0 : 2,
      minimumFractionDigits: Number.isInteger(value) || value >= 1000 ? 0 : 2,
    }).format(value);
  const number = value.toLocaleString("en-US", { maximumFractionDigits: 1 });
  if (output.format === "percent") return `${number}%`;
  return output.unit ? `${number} ${output.unit}` : number;
}

export function financeTool(
  tool: RegisteredTool,
  category: CategoryDefinition,
): RowTool {
  const topic = topicOf(tool.topics);
  const data = outputOf(tool);
  const main = FINANCE_BY_ID.get(tool.id)?.outputs.find((o) =>
    ANSWER[tool.id] ? o.key === ANSWER[tool.id] : !o.chart,
  );
  const currency = String(
    (tool.example as Record<string, unknown>).currency ?? "USD",
  );
  return {
    id: tool.id,
    name: tool.name,
    slug: tool.slug,
    description: tool.description,
    category: tool.category,
    topic,
    topicName:
      category.subcategories.find((s) => s.id === topic)?.name ?? "Finance",
    label: main?.label ?? "",
    value: main ? show(data[main.key], main, currency) : "",
  };
}

/** Example results of one calculator, for drawings and sentences. */
export function exampleData(id: string) {
  const tool = getTool(id);
  if (!tool) return null;
  return {
    input: tool.example as Record<string, unknown>,
    output: outputOf(tool),
  };
}
/** Number lists of an example, thinned to at most `points` values. */
export function exampleSeries(id: string, keys: string[], points = 40) {
  const data = exampleData(id)?.output ?? {};
  return keys.flatMap((key) => {
    const all = data[key];
    if (!Array.isArray(all) || typeof all[0] !== "number") return [];
    const list = all as number[];
    if (list.length <= points) return [list];
    return [
      Array.from({ length: points }, (_, i) => {
        // Between two values, so that the curve has no steps.
        const at = (i / (points - 1)) * (list.length - 1);
        const low = Math.min(Math.floor(at), list.length - 2);
        return list[low]! + (list[low + 1]! - list[low]!) * (at - low);
      }),
    ];
  });
}
