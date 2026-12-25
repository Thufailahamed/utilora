// Template: Calculator tool ({{id}})
// Registry metadata, restricted expression/calculation engine usage and UI test hooks.
import { z } from "zod";
export const templateMeta = {
  id: "{{id}}",
  name: "{{name}}",
  slug: "{{slug}}",
  category: "{{category}}",
  description: "{{description}}",
  topics: ["everyday"],
  template: "calculator",
};
export const inputSchema = z.object({ expression: z.string().max(256) });
export const outputSchema = z.object({
  value: z.number(),
  display: z.string(),
  formula: z.string(),
  steps: z.array(z.string()),
  assumptions: z.array(z.string()),
  warnings: z.array(z.string()),
});
// Execute with @utilora/calculator-engine: validateExpression() then
// evaluateExpression() or Decimal arithmetic. Never use eval/new Function.
export async function execute(
  _input: z.infer<typeof inputSchema>,
  _ctx: { signal: AbortSignal; progress: (value: number) => void },
) {
  void _input;
  void _ctx;
  throw Object.assign(
    new Error("Implement the calculator using @utilora/calculator-engine."),
    { code: "NOT_IMPLEMENTED" },
  );
}
