/**
 * Shared helpers for the Phase 5 file tool definitions.
 *
 * File tools accept inline bytes (small API fallback) or structured fileId
 * references resolved by the runtime's file store. Outputs prefer fileId
 * references when the environment supports them.
 */
import { z } from "../zod-setup.ts";
import type {
  Environment,
  ExecutionContext,
  Field,
  Platform,
  ProcessingHints,
  ToolDefinition,
} from "../index.ts";

export type FileDefineFn = <
  const Id extends string,
  I extends z.ZodType,
  O extends z.ZodType,
>(tool: {
  id: Id;
  name: string;
  slug: string;
  category: "files";
  description: string;
  input: I;
  output: O;
  example: z.input<I>;
  fields: Field[];
  execute: (
    input: z.output<I>,
    ctx: ExecutionContext,
  ) => z.output<O> | Promise<z.output<O>>;
  topics?: string[];
  platforms?: Platform[];
  environments?: Environment[];
  sideEffects?: "pure" | "read-only";
  timeoutMs?: number;
  maxInputBytes?: number;
  maxOutputBytes?: number;
  processing?: ProcessingHints;
}) => ToolDefinition<I, O> & { id: Id };

export const MAX_INLINE_FILE_BYTES = 4_000_000;
export const MAX_LOCAL_FILE_BYTES = 16 * 1024 * 1024;

export const fileIdSchema = z
  .string()
  .min(8)
  .max(120)
  .regex(/^[A-Za-z0-9_.:-]+$/, "Invalid file reference.");

export function isFileBytesValue(value: unknown): boolean {
  if (value instanceof Uint8Array)
    return value.byteLength <= MAX_LOCAL_FILE_BYTES;
  return (
    Array.isArray(value) &&
    value.length <= MAX_INLINE_FILE_BYTES &&
    value.every(
      (byte) =>
        typeof byte === "number" &&
        Number.isInteger(byte) &&
        byte >= 0 &&
        byte <= 255,
    )
  );
}

export const fileBytesSchema = z
  .unknown()
  .refine(
    isFileBytesValue,
    "Provide file bytes as a Uint8Array (max 16 MB) or a byte array (max 4 MB inline).",
  );

export const hasOneFileSource = (value: { bytes?: unknown; fileId?: string }) =>
  (value.bytes !== undefined) !== (value.fileId !== undefined);

export function withFileSource<T extends z.ZodRawShape>(shape: T) {
  return z
    .object({
      bytes: fileBytesSchema.optional(),
      fileId: fileIdSchema.optional(),
      ...shape,
    })
    .refine(
      (value) =>
        hasOneFileSource(value as { bytes?: unknown; fileId?: string }),
      "Provide exactly one file source: bytes or fileId.",
    );
}

export const multiFileItem = z
  .object({
    name: z.string().min(1).max(255),
    bytes: fileBytesSchema.optional(),
    fileId: fileIdSchema.optional(),
  })
  .refine(
    (value) => hasOneFileSource(value as { bytes?: unknown; fileId?: string }),
    "Provide bytes or fileId for each file.",
  );

export const outputFileFields = {
  fileId: fileIdSchema.optional(),
  bytes: fileBytesSchema.optional(),
  filename: z.string().min(1).max(255),
  mime: z.string().min(1).max(120),
  format: z.string().min(1).max(40),
  size: z.number().int().nonnegative(),
};

const hasOutputFile = (value: { fileId?: string; bytes?: unknown }) =>
  value.fileId !== undefined || value.bytes !== undefined;

export function withOutputFile<T extends z.ZodRawShape>(shape: T) {
  return z
    .object({ ...outputFileFields, ...shape })
    .refine(
      (value) => hasOutputFile(value as { fileId?: string; bytes?: unknown }),
      "Output file reference is required.",
    );
}

export function toolError(code: string, message: string) {
  return Object.assign(new Error(message), { code });
}

export function field(
  key: string,
  label: string,
  kind: Field["kind"] = "text",
  options?: readonly string[],
): Field {
  return { key, label, kind, ...(options ? { options } : {}) };
}

export async function readToolBytes(
  input: { bytes?: unknown; fileId?: string },
  ctx: ExecutionContext,
): Promise<Uint8Array> {
  if (input.bytes !== undefined) {
    if (input.bytes instanceof Uint8Array) return input.bytes;
    if (Array.isArray(input.bytes))
      return Uint8Array.from(input.bytes as number[]);
    throw toolError("INVALID_INPUT", "Provide file bytes or a file reference.");
  }
  if (!input.fileId) throw toolError("INVALID_INPUT", "A file is required.");
  if (!ctx.files?.readFile)
    throw toolError(
      "FILE_UNAVAILABLE",
      "Structured file references require an authorized file store in this environment.",
    );
  return ctx.files.readFile(input.fileId);
}

export async function emitToolFile(
  ctx: ExecutionContext,
  data: Uint8Array,
  name: string,
  mime: string,
  format: string,
) {
  if (ctx.files?.preferReferences && ctx.files.writeFile) {
    const stored = await ctx.files.writeFile(data, { name, mime });
    return {
      fileId: stored.fileId,
      filename: stored.name,
      mime: stored.mime || mime,
      format: stored.format ?? format,
      size: stored.size,
    };
  }
  return {
    bytes: Array.from(data),
    filename: name,
    mime,
    format,
    size: data.length,
  };
}

export function safeOutName(
  requested: string | undefined,
  fallbackBase: string,
  extension: string,
): string {
  const ext = extension.replace(/^\./, "").toLowerCase();
  const raw = (requested ?? "").trim();
  const rawBase = raw.toLowerCase().endsWith(`.${ext}`)
    ? raw.slice(0, -(ext.length + 1))
    : raw.replace(/\.[A-Za-z0-9]{1,8}$/, "");
  const base = rawBase
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .replace(/^\.+/, "")
    .slice(0, 100)
    .trim();
  return `${base || fallbackBase}.${ext}`;
}

export const MIME_BY_FORMAT: Record<string, string> = {
  txt: "text/plain",
  csv: "text/csv",
  tsv: "text/tab-separated-values",
  json: "application/json",
  zip: "application/zip",
  gz: "application/gzip",
  tar: "application/x-tar",
  targz: "application/gzip",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  bin: "application/octet-stream",
};

export function mimeForFormat(format: string): string {
  return MIME_BY_FORMAT[format] ?? "application/octet-stream";
}

export function looseOutput<T extends z.ZodType>(
  schema: T,
): z.ZodType<Record<string, unknown>> {
  return schema as unknown as z.ZodType<Record<string, unknown>>;
}

/** Read an array of file entries, resolving fileIds through the runtime. */
export async function readToolFileList(
  files: { name: string; bytes?: unknown; fileId?: string }[],
  ctx: ExecutionContext,
): Promise<{ name: string; bytes: Uint8Array }[]> {
  const output: { name: string; bytes: Uint8Array }[] = [];
  for (const [index, entry] of files.entries()) {
    output.push({
      name: entry.name || `file-${index + 1}.bin`,
      bytes: await readToolBytes(entry, ctx),
    });
    ctx.progress((index + 1) / (files.length + 1));
  }
  return output;
}
