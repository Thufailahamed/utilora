// Template: File conversion tool ({{id}})
import { z } from "zod";
export const templateMeta = {
  id: "{{id}}",
  name: "{{name}}",
  slug: "{{slug}}",
  category: "{{category}}",
  description: "{{description}}",
  topics: ["convert"],
  template: "file",
};
export const inputSchema = z
  .object({
    bytes: z.unknown().optional(),
    fileId: z.string().optional(),
    format: z.enum(["png", "jpeg", "pdf", "csv", "json"]).default("png"),
  })
  .refine(
    (v) => (v.bytes !== undefined) !== (v.fileId !== undefined),
    "Provide bytes or fileId.",
  );
export const outputSchema = z
  .object({
    fileId: z.string().optional(),
    bytes: z.array(z.number().int().min(0).max(255)).optional(),
    filename: z.string(),
    mime: z.string(),
    format: z.string(),
    size: z.number().int(),
  })
  .refine(
    (v) => v.fileId !== undefined || v.bytes !== undefined,
    "Output file reference required.",
  );
// Reference: image_converter / csv_to_json / json_to_csv. Detect input format
// from bytes (never trust extension), convert with lazy shared engine imports,
// report real progress and include original/result sizes for the result UI.
export async function execute(_input: unknown, _ctx: unknown) {
  void _input;
  void _ctx;
  throw Object.assign(
    new Error("Implement conversion with the matching shared engine."),
    { code: "NOT_IMPLEMENTED" },
  );
}
