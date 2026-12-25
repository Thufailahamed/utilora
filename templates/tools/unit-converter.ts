// Template: Unit converter ({{id}})
import { z } from "zod";
export const templateMeta = {
  id: "{{id}}",
  name: "{{name}}",
  slug: "{{slug}}",
  category: "{{category}}",
  description: "{{description}}",
  topics: ["length"],
  template: "converter",
};
export const inputSchema = z.object({
  value: z.number().finite(),
  from: z.string(),
  to: z.string(),
});
export const outputSchema = z.object({
  value: z.number().finite(),
  from: z.string(),
  to: z.string(),
  display: z.string(),
});
// Use convertUnit() from @utilora/calculator-engine. Reject cross-family units
// and temperatures below absolute zero with clear structured errors.
export async function execute(
  _input: z.infer<typeof inputSchema>,
  _ctx: { signal: AbortSignal },
) {
  void _input;
  void _ctx;
  throw Object.assign(
    new Error("Implement unit conversion with @utilora/calculator-engine."),
    { code: "NOT_IMPLEMENTED" },
  );
}
