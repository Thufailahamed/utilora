// Template: Video processing tool ({{id}})
import { z } from "zod";
export const templateMeta = {
  id: "{{id}}",
  name: "{{name}}",
  slug: "{{slug}}",
  category: "{{category}}",
  description: "{{description}}",
  topics: ["trim"],
  template: "file",
};
export const inputSchema = z
  .object({
    bytes: z.unknown().optional(),
    fileId: z.string().optional(),
    startSec: z.number().min(0).default(0),
    endSec: z.number().positive().optional(),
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
    durationSec: z.number().nullable(),
  })
  .refine(
    (v) => v.fileId !== undefined || v.bytes !== undefined,
    "Output file reference required.",
  );
// Video processing is deferred beyond metadata inspection unless WebCodecs or
// a lazy worker-hosted codec proves feasible. Never force heavy workloads into
// Cloudflare Workers; require explicit remote consent for isolated compute.
export async function execute(_input: unknown, _ctx: unknown) {
  void _input;
  void _ctx;
  throw Object.assign(
    new Error("Video editing needs an approved processing adapter."),
    { code: "NOT_IMPLEMENTED" },
  );
}
