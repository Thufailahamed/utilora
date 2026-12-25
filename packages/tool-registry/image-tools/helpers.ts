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
  category: "image";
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

export type ImageFixtures = {
  examplePngBytes: Uint8Array | number[];
  exampleJpegBytes: Uint8Array | number[];
  exampleWebpBytes: Uint8Array | number[];
  exampleTiffBytes: Uint8Array | number[];
  exampleSvgBytes: Uint8Array | number[];
  exampleGifBytes: Uint8Array | number[];
  exampleAvifBytes: Uint8Array | number[];
  exampleProgressiveJpegBytes: Uint8Array | number[];
  exampleExifJpegBytes: Uint8Array | number[];
  exampleBmpBytes: Uint8Array | number[];
  exampleHeicBytes: Uint8Array | number[];
  exampleHeic10BitBytes: Uint8Array | number[];
  exampleOcrPngBytes: Uint8Array | number[];
  examplePngAltBytes: Uint8Array | number[];
};

export type ImageToolKit = {
  define: DefineFn;
  fixtures: ImageFixtures;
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
    (value) => hasOneFileSource(value as { bytes?: unknown; fileId?: string }),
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

export function field(
  key: string,
  label: string,
  kind: Field["kind"] = "text",
  options?: readonly string[],
): Field {
  return { key, label, kind, options };
}

export function extensionFor(format: string) {
  if (format === "jpeg") return "jpg";
  if (format === "ico") return "ico";
  if (format === "zip") return "zip";
  if (format === "mat") return "bin";
  return format;
}

export function mimeForFormat(format: string) {
  switch (format) {
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "avif":
      return "image/avif";
    case "gif":
      return "image/gif";
    case "bmp":
      return "image/bmp";
    case "tiff":
      return "image/tiff";
    case "svg":
      return "image/svg+xml";
    case "ico":
      return "image/x-icon";
    case "zip":
      return "application/zip";
    case "txt":
      return "text/plain";
    default:
      return "application/octet-stream";
  }
}

export function safeOutName(
  requested: string | undefined,
  fallbackBase: string,
  format: string,
) {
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

export type ImageRunContext = {
  input: Record<string, unknown>;
  ctx: ExecutionContext;
  bytes: Uint8Array;
  info: {
    format: string;
    mime: string;
    width: number;
    height: number;
    size: number;
    aspectRatio: number;
    orientation: number;
    hasAlpha: boolean | null;
    bitDepth: number | null;
    frames: number | null;
  };
  engine: typeof import("@utilora/image-engine");
};

export type SingleRunResult = {
  bytes: Uint8Array;
  filename: string;
  format: string;
  mime?: string;
  width: number;
  height: number;
  originalWidth?: number;
  originalHeight?: number;
  extra?: Record<string, unknown>;
};

export type SingleRunHandler = (
  args: ImageRunContext,
) => Promise<SingleRunResult> | SingleRunResult;

export type LooseOutput = z.ZodType<Record<string, unknown>>;

export function looseOutput<T extends z.ZodType>(
  schema: T,
): z.ZodType<Record<string, unknown>> {
  return schema as unknown as z.ZodType<Record<string, unknown>>;
}

export function createHelpers(kit: ImageToolKit) {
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

  async function readFileList(
    files: { name: string; bytes?: unknown; fileId?: string }[],
    ctx: ExecutionContext,
  ): Promise<{ name: string; bytes: Uint8Array }[]> {
    const out: { name: string; bytes: Uint8Array }[] = [];
    for (const file of files) {
      const bytes = await readBytes(file, ctx);
      out.push({ name: file.name, bytes });
    }
    return out;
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

  function baseOutputShape<T extends z.ZodRawShape>(extra?: T) {
    return {
      width: z.number().int().positive(),
      height: z.number().int().positive(),
      originalWidth: z.number().int().positive(),
      originalHeight: z.number().int().positive(),
      originalSize: z.number().int().nonnegative(),
      warnings: z.array(z.string()).optional(),
      ...(extra ?? ({} as T)),
    };
  }

  const localFile = {
    engine:
      "image-engine (Canvas/Skia + pure PNG/JPEG fallback + lazy WASM codecs)",
    workerCompatible: false,
    localOnly: true,
    progress: true,
    complexity: "medium" as const,
    maxFileBytes: kit.maxLocalFileBytes,
    fileInput: true,
  };

  async function executeSingle(
    input: Record<string, unknown>,
    ctx: ExecutionContext,
    expectedFormats: string[] | null,
    handler: SingleRunHandler,
  ): Promise<Record<string, unknown>> {
    const bytes = await readBytes(
      input as { bytes?: unknown; fileId?: string },
      ctx,
    );
    const engine = await import("@utilora/image-engine");
    const info = engine.inspectImage(bytes);
    if (
      expectedFormats &&
      expectedFormats.length > 0 &&
      !expectedFormats.includes(info.format)
    ) {
      throw toolError(
        "UNSUPPORTED_FORMAT",
        `This tool expects ${expectedFormats.map((item) => item.toUpperCase()).join(", ")} input. The selected file is ${info.format.toUpperCase()}. Choose a matching file or use the Universal Image Converter first.`,
      );
    }
    const result = await handler({ input, ctx, bytes, info, engine });
    const mime = result.mime ?? mimeForFormat(result.format);
    const file = await emitFile(
      ctx,
      result.bytes,
      result.filename,
      mime,
      result.format,
    );
    return {
      ...file,
      width: result.width,
      height: result.height,
      originalWidth: result.originalWidth ?? info.width,
      originalHeight: result.originalHeight ?? info.height,
      originalSize: bytes.length,
      ...(result.extra ?? {}),
    };
  }

  /**
   * Helper to define a single-image tool whose output is a file plus common
   * dimension/size metadata. Extra output fields are optional in the schema so
   * generic example metadata stays valid while execution populates them.
   */
  function defineSingle(spec: {
    id: string;
    name: string;
    slug: string;
    description: string;
    topics: string[];
    inputShape: z.ZodRawShape;
    /** When true the schema already includes a `files` array; do not add bytes/fileId. */
    filesField?: boolean;
    inputRefine?: {
      check: (input: Record<string, unknown>) => boolean;
      message: string;
    };
    example: Record<string, unknown>;
    fields: Field[];
    outputExtras?: z.ZodRawShape;
    expectedFormats?: string[] | null;
    run: SingleRunHandler;
    filenameBase?: string;
    workerSafe?: boolean;
    timeoutMs?: number;
    outputFormat?: string;
    complexity?: "light" | "medium" | "heavy";
    notes?: string[];
    processingOverrides?: Partial<ProcessingHints>;
    platforms?: Platform[];
    environments?: Environment[];
  }): ToolDefinition & { id: string } {
    const baseInput = spec.filesField
      ? z.object(spec.inputShape)
      : withFileSource(spec.inputShape);
    const input = spec.inputRefine
      ? baseInput.refine(
          (value) => spec.inputRefine!.check(value as Record<string, unknown>),
          spec.inputRefine.message,
        )
      : baseInput;
    const output = looseOutput(
      withOutputFile(baseOutputShape(spec.outputExtras)),
    );
    const workerSafe = Boolean(spec.workerSafe);
    const platforms =
      spec.platforms ?? (workerSafe ? platformsWebFirst : platformsLocal);
    const environments =
      spec.environments ??
      (workerSafe ? environmentsWorker : environmentsLocal);
    const processing: ProcessingHints = {
      ...localFile,
      workerCompatible: workerSafe,
      complexity: spec.complexity ?? "medium",
      ...(spec.notes ? { notes: spec.notes } : {}),
      ...(spec.processingOverrides ?? {}),
    };
    return kit.define({
      id: spec.id,
      name: spec.name,
      slug: spec.slug,
      category: "image",
      description: spec.description,
      topics: spec.topics,
      platforms,
      environments,
      timeoutMs: spec.timeoutMs ?? 45_000,
      maxInputBytes: kit.maxLocalFileBytes + 500_000,
      maxOutputBytes: Math.min(48_000_000, 8_000_000 + kit.maxLocalFileBytes),
      input,
      output,
      example: spec.example as z.input<typeof input>,
      fields: spec.fields,
      execute: async (input, ctx) => {
        if (spec.filesField) {
          const engine = await import("@utilora/image-engine");
          const info = {
            format: "multi",
            mime: "application/octet-stream",
            width: 1,
            height: 1,
            size: 0,
            aspectRatio: 1,
            orientation: 1,
            hasAlpha: null,
            bitDepth: null,
            frames: 1,
          };
          const result = await spec.run({
            input: input as Record<string, unknown>,
            ctx,
            bytes: new Uint8Array(),
            info,
            engine,
          });
          const mime = result.mime ?? mimeForFormat(result.format);
          const file = await emitFile(
            ctx,
            result.bytes,
            result.filename,
            mime,
            result.format,
          );
          return {
            ...file,
            width: result.width,
            height: result.height,
            originalWidth: result.originalWidth ?? 1,
            originalHeight: result.originalHeight ?? 1,
            originalSize:
              result.extra?.originalSizeTotal ??
              result.extra?.totalOriginal ??
              result.extra?.totalResult ??
              0,
            ...(result.extra ?? {}),
          };
        }
        return executeSingle(
          input as Record<string, unknown>,
          ctx,
          spec.expectedFormats ?? null,
          spec.run,
        );
      },
      processing,
    }) as unknown as ToolDefinition & { id: string };
  }

  return {
    kit,
    platformsLocal,
    environmentsLocal,
    platformsWebFirst,
    environmentsWorker,
    fileIdSchema,
    fileBytesSchema,
    multiFileItem,
    withFileSource,
    withOutputFile,
    readBytes,
    readFileList,
    emitFile,
    emitZip,
    zipBytes,
    baseOutputShape,
    localFile,
    executeSingle,
    defineSingle,
    looseOutput,
  };
}

export type ImageHelpers = ReturnType<typeof createHelpers>;
