// Template: Single-file processing tool ({{id}})
import { z } from "zod";
export const templateMeta = {
  id: "{{id}}",
  name: "{{name}}",
  slug: "{{slug}}",
  category: "{{category}}",
  description: "{{description}}",
  topics: ["inspect"],
  template: "file",
};
export const inputSchema = z
  .object({
    bytes: z.unknown().optional(),
    fileId: z.string().min(8).max(120).optional(),
  })
  .refine(
    (v) => (v.bytes !== undefined) !== (v.fileId !== undefined),
    "Provide exactly one file source: bytes or fileId.",
  );
export const outputSchema = z
  .object({
    fileId: z.string().optional(),
    bytes: z.array(z.number().int().min(0).max(255)).optional(),
    filename: z.string(),
    mime: z.string(),
    format: z.string(),
    size: z.number().int().nonnegative(),
  })
  .refine(
    (v) => v.fileId !== undefined || v.bytes !== undefined,
    "Output file reference required.",
  );
// Reference: packages/tool-registry/index.ts pdf_inspector / pdf_page_rotator.
// Validate signatures with @utilora/file-core before parsing, use ctx.progress
// for real stages, emit fileId references via ctx.files.writeFile when
// ctx.files.preferReferences is true, and expose local-first privacy metadata.
export async function execute(_input: unknown, _ctx: unknown) {
  void _input;
  void _ctx;
  throw Object.assign(
    new Error("Implement the single-file pipeline with shared engines."),
    { code: "NOT_IMPLEMENTED" },
  );
}
