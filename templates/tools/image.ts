// Template: Image processing tool ({{id}})
import { z } from "zod";
export const templateMeta = {
  id: "{{id}}",
  name: "{{name}}",
  slug: "{{slug}}",
  category: "{{category}}",
  description: "{{description}}",
  topics: ["edit"],
  template: "file",
};
export const inputSchema = z
  .object({
    bytes: z.unknown().optional(),
    fileId: z.string().optional(),
    quality: z.number().int().min(1).max(100).default(80),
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
    width: z.number().int(),
    height: z.number().int(),
  })
  .refine(
    (v) => v.fileId !== undefined || v.bytes !== undefined,
    "Output file reference required.",
  );
// Use lazy import("@utilora/image-engine"). Canvas/OffscreenCanvas in browsers,
// pure PNG/JPEG codecs in Node/Worker. Cap pixels/dimensions, apply EXIF
// orientation, and report real progress for large resizes.
export async function execute(_input: unknown, _ctx: unknown) {
  void _input;
  void _ctx;
  throw Object.assign(
    new Error("Implement image processing with @utilora/image-engine."),
    { code: "NOT_IMPLEMENTED" },
  );
}
