// Template: PDF processing tool ({{id}})
import { z } from "zod";
export const templateMeta = {
  id: "{{id}}",
  name: "{{name}}",
  slug: "{{slug}}",
  category: "{{category}}",
  description: "{{description}}",
  topics: ["organize"],
  template: "file",
};
export const inputSchema = z
  .object({
    bytes: z.unknown().optional(),
    fileId: z.string().optional(),
    pages: z.string().default("all"),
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
    mime: z.literal("application/pdf"),
    format: z.literal("pdf"),
    size: z.number().int(),
    pageCount: z.number().int(),
  })
  .refine(
    (v) => v.fileId !== undefined || v.bytes !== undefined,
    "Output file reference required.",
  );
// Use lazy import("@utilora/pdf-engine"), never bypass encryption/passwords.
// Supported foundations: inspect, extract, rotate, reorder, delete, merge,
// create, embed text/image. Keep compression/OCR/forms/signatures deferred.
export async function execute(_input: unknown, _ctx: unknown) {
  void _input;
  void _ctx;
  throw Object.assign(
    new Error("Implement PDF processing with @utilora/pdf-engine."),
    { code: "NOT_IMPLEMENTED" },
  );
}
