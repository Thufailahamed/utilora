// Template: Text tool ({{id}})
import { z } from "zod";
export const templateMeta = {
  id: "{{id}}",
  name: "{{name}}",
  slug: "{{slug}}",
  category: "{{category}}",
  description: "{{description}}",
  topics: ["transform"],
  template: "text",
};
export const inputSchema = z.object({ text: z.string().max(2_000_000) });
export const outputSchema = z.object({
  result: z.string(),
  inputLength: z.number().int(),
  stats: z.object({ words: z.number(), characters: z.number() }),
});
// Reuse @utilora/text-engine for Unicode counts, line endings, transforms,
// CSV/JSON/XML parsing and regex safety. Process non-file text tools in a Worker.
export async function execute(
  _input: z.infer<typeof inputSchema>,
  _ctx: { signal: AbortSignal; progress: (value: number) => void },
) {
  void _input;
  void _ctx;
  throw Object.assign(
    new Error("Implement text processing with @utilora/text-engine."),
    { code: "NOT_IMPLEMENTED" },
  );
}
