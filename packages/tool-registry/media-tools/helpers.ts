/**
 * Shared helpers for the Phase 12 media tools.
 *
 * Media tools are file-in/file-out contracts around `@utilora/media-engine`.
 * The same pure functions run on the website, API, MCP, SDK and CLI; the
 * browser workspace adds previews, playback and timeline controls on top.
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

type DefineFn = <
  const Id extends string,
  I extends z.ZodType,
  O extends z.ZodType,
>(tool: {
  id: Id;
  name: string;
  slug: string;
  category: "video" | "audio";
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

export type MediaFixtures = {
  exampleMp4Bytes: Uint8Array | number[];
  exampleWavBytes: Uint8Array | number[];
  exampleWavAltBytes: Uint8Array | number[];
  exampleGifBytes: Uint8Array | number[];
  exampleSrtBytes: Uint8Array | number[];
  exampleVttBytes: Uint8Array | number[];
};

export type MediaToolKit = {
  define: DefineFn;
  fixtures: MediaFixtures;
  maxLocalFileBytes: number;
};

const MAX_INLINE_FILE_BYTES = 4_000_000;
const fileIdSchema = z
  .string()
  .min(8)
  .max(120)
  .regex(/^[A-Za-z0-9_.:-]+$/, "Invalid file reference.");

function isFileBytesValue(value: unknown): boolean {
  if (value instanceof Uint8Array) return value.byteLength <= 16 * 1024 * 1024;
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

const fileBytesSchema = z
  .unknown()
  .refine(
    isFileBytesValue,
    "Provide file bytes as a Uint8Array (max 16 MB) or a byte array (max 4 MB inline).",
  );

const hasOneFileSource = (value: { bytes?: unknown; fileId?: string }) =>
  (value.bytes !== undefined) !== (value.fileId !== undefined);

function withFileSource<T extends z.ZodRawShape>(shape: T) {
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

const multiFileItem = z
  .object({
    name: z.string().min(1).max(255),
    bytes: fileBytesSchema.optional(),
    fileId: fileIdSchema.optional(),
  })
  .refine(
    (value) => (value.bytes !== undefined) !== (value.fileId !== undefined),
    "Provide bytes or fileId for each file.",
  );

const outputFileFields = {
  fileId: fileIdSchema.optional(),
  bytes: fileBytesSchema.optional(),
  filename: z.string().min(1).max(255),
  mime: z.string().min(1).max(120),
  format: z.string().min(1).max(40),
  size: z.number().int().nonnegative(),
};

const hasOutputFile = (value: { fileId?: string; bytes?: unknown }) =>
  value.fileId !== undefined || value.bytes !== undefined;

function withOutputFile<T extends z.ZodRawShape>(shape: T) {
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

/* ------------------------------ config fields ------------------------------ */

export type ConfigField =
  | {
      kind: "number";
      key: string;
      label: string;
      default: number;
      min?: number;
      max?: number;
      step?: number;
      hint?: string;
    }
  | {
      kind: "text";
      key: string;
      label: string;
      default: string;
      rows?: number;
      hint?: string;
    }
  | {
      kind: "select";
      key: string;
      label: string;
      default: string;
      options: readonly string[];
      hint?: string;
    }
  | {
      kind: "boolean";
      key: string;
      label: string;
      default: boolean;
      hint?: string;
    };

function configSchema(field: ConfigField): z.ZodType {
  switch (field.kind) {
    case "number": {
      let schema = z.number().finite();
      if (field.min !== undefined) schema = schema.min(field.min);
      if (field.max !== undefined) schema = schema.max(field.max);
      return schema;
    }
    case "boolean":
      return z.boolean();
    case "select":
      return z.enum(field.options as unknown as [string, ...string[]]);
    case "text":
      return z.string().max(20_000);
  }
}

function configField(field: ConfigField): Field {
  return {
    key: field.key,
    label: field.label,
    kind: field.kind === "boolean" ? "boolean" : field.kind,
    ...(field.kind === "select" ? { options: field.options } : {}),
  };
}

export function extensionFor(format: string): string {
  if (format === "jpeg") return "jpg";
  if (format === "mpeg") return "mp3";
  if (format === "zip") return "zip";
  return format;
}

export function mimeForFormat(format: string): string {
  switch (format) {
    case "wav":
      return "audio/wav";
    case "mp3":
      return "audio/mpeg";
    case "ogg":
      return "audio/ogg";
    case "flac":
      return "audio/flac";
    case "m4a":
      return "audio/mp4";
    case "aac":
      return "audio/aac";
    case "opus":
      return "audio/opus";
    case "mp4":
      return "video/mp4";
    case "webm":
      return "video/webm";
    case "mov":
      return "video/quicktime";
    case "gif":
      return "image/gif";
    case "png":
      return "image/png";
    case "jpg":
    case "jpeg":
      return "image/jpeg";
    case "webp":
      return "image/webp";
    case "srt":
      return "application/x-subrip";
    case "vtt":
      return "text/vtt";
    case "json":
      return "application/json";
    case "csv":
      return "text/csv";
    case "txt":
      return "text/plain";
    case "zip":
      return "application/zip";
    default:
      return "application/octet-stream";
  }
}

export function safeOutName(
  requested: string | undefined,
  fallbackBase: string,
  format: string,
): string {
  const ext = extensionFor(format);
  const raw = (requested ?? "").trim();
  const base = raw
    ? raw
        .replace(/\.[A-Za-z0-9]{1,8}$/, "")
        .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
        .replace(/^\.+/, "")
        .slice(0, 100)
        .trim()
    : "";
  return `${base || fallbackBase}.${ext}`;
}

/* -------------------------------- toolkit ---------------------------------- */

export type MediaRunResult = {
  bytes: Uint8Array;
  filename?: string;
  format: string;
  mime?: string;
  extra?: Record<string, unknown>;
};

export type MediaRunContext = {
  input: Record<string, unknown>;
  ctx: ExecutionContext;
  bytes: Uint8Array;
  engine: typeof import("@utilora/media-engine");
};

export type MediaMultiRunContext = {
  input: Record<string, unknown>;
  ctx: ExecutionContext;
  files: { name: string; bytes: Uint8Array }[];
  engine: typeof import("@utilora/media-engine");
};

export type MediaToolSpec = {
  id: string;
  name: string;
  slug: string;
  category: "video" | "audio";
  description: string;
  topics: string[];
  config?: ConfigField[];
  exampleConfig?: Record<string, unknown>;
  /** Fixture used for the single-file example. */
  exampleFile?: keyof MediaFixtures;
  /** When set, the tool takes a list of files instead of one. */
  multi?: { exampleFiles: (keyof MediaFixtures)[]; maxFiles?: number };
  /** Tools that synthesize media from settings alone (tone generator). */
  noFile?: boolean;
  outputShape?: z.ZodRawShape;
  run?: (args: MediaRunContext) => MediaRunResult | Promise<MediaRunResult>;
  runMulti?: (
    args: MediaMultiRunContext,
  ) => MediaRunResult | Promise<MediaRunResult>;
  workerSafe?: boolean;
  timeoutMs?: number;
  complexity?: "light" | "medium" | "heavy";
  notes?: string[];
  platforms?: Platform[];
  environments?: Environment[];
  maxFileBytes?: number;
};

export function createMediaHelpers(kit: MediaToolKit) {
  const platformsLocal: Platform[] = ["web", "local-mcp", "cli", "sdk"];
  const environmentsLocal: Environment[] = ["browser", "node"];
  const platformsWebFirst: Platform[] = [
    "web",
    "api",
    "remote-mcp",
    "local-mcp",
    "cli",
    "sdk",
  ];
  const environmentsWorker: Environment[] = ["browser", "node", "worker"];

  async function readBytes(
    input: { bytes?: unknown; fileId?: string },
    ctx: ExecutionContext,
  ): Promise<Uint8Array> {
    if (input.bytes !== undefined) {
      if (input.bytes instanceof Uint8Array) return input.bytes;
      if (Array.isArray(input.bytes))
        return Uint8Array.from(input.bytes as number[]);
      throw toolError(
        "INVALID_INPUT",
        "Provide file bytes or a file reference.",
      );
    }
    if (!input.fileId) throw toolError("INVALID_INPUT", "A file is required.");
    if (!ctx.files?.readFile)
      throw toolError(
        "FILE_UNAVAILABLE",
        "Structured file references require an authorized file store in this environment.",
      );
    return ctx.files.readFile(input.fileId);
  }

  async function emitFile(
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

  async function zipBytes(files: { name: string; bytes: Uint8Array }[]) {
    const archive = await import("@utilora/archive-engine");
    return archive.createZip(files, { level: 6 }).bytes;
  }

  async function emitZip(
    ctx: ExecutionContext,
    files: { name: string; bytes: Uint8Array }[],
    archiveName: string,
  ) {
    const archive = await import("@utilora/archive-engine");
    const zip = archive.createZip(files, { level: 6 });
    return emitFile(ctx, zip.bytes, archiveName, "application/zip", "zip");
  }

  function fixture(key: keyof MediaFixtures): Uint8Array {
    const value = kit.fixtures[key];
    return value instanceof Uint8Array ? value : Uint8Array.from(value);
  }

  function defineMedia(spec: MediaToolSpec): ToolDefinition & { id: string } {
    const config = spec.config ?? [];
    const configShape = Object.fromEntries(
      config.map((field) => [field.key, configSchema(field)]),
    );
    const input = spec.noFile
      ? z.object(configShape)
      : spec.multi
        ? z.object({
            files: z
              .array(multiFileItem)
              .min(1)
              .max(spec.multi.maxFiles ?? 20),
            ...configShape,
          })
        : withFileSource(configShape);
    const output = withOutputFile(spec.outputShape ?? {});
    const workerSafe = spec.workerSafe ?? true;
    const platforms =
      spec.platforms ?? (workerSafe ? platformsWebFirst : platformsLocal);
    const environments =
      spec.environments ??
      (workerSafe ? environmentsWorker : environmentsLocal);
    // Materialize config defaults so every example parses against its schema.
    const exampleConfig = {
      ...Object.fromEntries(config.map((field) => [field.key, field.default])),
      ...(spec.exampleConfig ?? {}),
    };
    const example = spec.noFile
      ? { ...exampleConfig }
      : spec.multi
        ? {
            files: spec.multi.exampleFiles.map((key, index) => ({
              name: `clip-${index + 1}.wav`,
              bytes: fixture(key),
            })),
            ...exampleConfig,
          }
        : {
            bytes: fixture(spec.exampleFile ?? "exampleWavBytes"),
            ...exampleConfig,
          };
    return kit.define({
      id: spec.id as never,
      name: spec.name,
      slug: spec.slug,
      category: spec.category,
      description: spec.description,
      topics: spec.topics,
      platforms,
      environments,
      timeoutMs: spec.timeoutMs ?? 45_000,
      maxInputBytes: (spec.maxFileBytes ?? kit.maxLocalFileBytes) + 500_000,
      maxOutputBytes: 48_000_000,
      input,
      output,
      example: example as never,
      fields: [
        ...(spec.noFile
          ? []
          : spec.multi
            ? [{ key: "files", label: "Media files", kind: "file" as const }]
            : [{ key: "bytes", label: "Media file", kind: "file" as const }]),
        ...config.map(configField),
      ],
      processing: {
        engine: "media-engine (WAV PCM, DSP, GIF, subtitles, timeline)",
        workerCompatible: workerSafe,
        localOnly: true,
        progress: false,
        complexity: spec.complexity ?? "light",
        maxFileBytes: spec.maxFileBytes ?? kit.maxLocalFileBytes,
        fileInput: true,
        ...(spec.notes ? { notes: spec.notes } : {}),
      },
      execute: async (raw, ctx) => {
        const engine = await import("@utilora/media-engine");
        const inputRecord = raw as Record<string, unknown>;
        if (spec.noFile) {
          if (!spec.run)
            throw toolError(
              "INVALID_INPUT",
              "This tool needs a processing function.",
            );
          const result = await spec.run({
            input: inputRecord,
            ctx,
            bytes: new Uint8Array(),
            engine,
          });
          const mime = result.mime ?? mimeForFormat(result.format);
          const file = await emitFile(
            ctx,
            result.bytes,
            safeOutName(result.filename, spec.slug, result.format),
            mime,
            result.format,
          );
          return { ...file, ...(result.extra ?? {}) } as never;
        }
        if (spec.multi) {
          if (!spec.runMulti)
            throw toolError(
              "INVALID_INPUT",
              "This tool does not accept multiple files.",
            );
          const files = [];
          for (const file of inputRecord.files as {
            name: string;
            bytes?: unknown;
            fileId?: string;
          }[]) {
            files.push({ name: file.name, bytes: await readBytes(file, ctx) });
          }
          const result = await spec.runMulti({
            input: inputRecord,
            ctx,
            files,
            engine,
          });
          const mime = result.mime ?? mimeForFormat(result.format);
          const file = await emitFile(
            ctx,
            result.bytes,
            safeOutName(result.filename, spec.slug, result.format),
            mime,
            result.format,
          );
          return { ...file, ...(result.extra ?? {}) } as never;
        }
        if (!spec.run)
          throw toolError(
            "INVALID_INPUT",
            "This tool needs a processing function.",
          );
        const bytes = await readBytes(
          inputRecord as { bytes?: unknown; fileId?: string },
          ctx,
        );
        const result = await spec.run({
          input: inputRecord,
          ctx,
          bytes,
          engine,
        });
        const mime = result.mime ?? mimeForFormat(result.format);
        const file = await emitFile(
          ctx,
          result.bytes,
          safeOutName(result.filename, spec.slug, result.format),
          mime,
          result.format,
        );
        return { ...file, ...(result.extra ?? {}) } as never;
      },
    });
  }

  return { defineMedia, readBytes, emitFile, emitZip, zipBytes, fixture };
}

export type MediaHelpers = ReturnType<typeof createMediaHelpers>;
