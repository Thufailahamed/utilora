// Template: Data processing tool ({{id}})
import { z } from "zod";
export const templateMeta = {
  id: "{{id}}",
  name: "{{name}}",
  slug: "{{slug}}",
  category: "{{category}}",
  description: "{{description}}",
  topics: ["convert"],
  template: "text",
};
export const inputSchema = z.object({
  text: z.string().max(2_000_000),
  format: z.enum(["csv", "tsv", "json"]).default("csv"),
});
export const outputSchema = z.object({
  output: z.string(),
  rowCount: z.number().int(),
  columns: z.array(z.string()),
  warnings: z.array(z.string()),
});
// Reuse @utilora/data-engine (parseTabular, filterRows, sortRows, dedupeRows,
// aggregateRows, summarizeRows, jsonToCsv) and @utilora/text-engine for safe
// parsing. Cap rows/cells, protect against prototype keys and CSV formulas.
export async function execute(_input: unknown, _ctx: unknown) {
  void _input;
  void _ctx;
  throw Object.assign(
    new Error("Implement data processing with @utilora/data-engine."),
    { code: "NOT_IMPLEMENTED" },
  );
}
