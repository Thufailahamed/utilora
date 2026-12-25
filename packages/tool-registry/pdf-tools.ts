import { z } from "./zod-setup.ts";
import {
  exampleEncryptedPdfBytes,
  exampleFormPdfBytes,
  exampleJpegBytes,
  examplePdfWithImageBytes,
  exampleTiffBytes,
  exampleWebpBytes,
} from "./fixtures.ts";
import type {
  Environment,
  ExecutionContext,
  Field,
  Platform,
  ProcessingHints,
  ToolDefinition,
} from "./index.ts";

type DefineFn = <
  const Id extends string,
  I extends z.ZodType,
  O extends z.ZodType,
>(tool: {
  id: Id;
  name: string;
  slug: string;
  category: "pdf";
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

export type PdfToolKit = {
  define: DefineFn;
  examplePdfBytes: Uint8Array | number[];
  examplePngBytes: Uint8Array | number[];
  maxLocalFileBytes: number;
};

const MAX_INLINE_FILE_BYTES = 4_000_000;
const FONT_VALUES = [
  "helvetica",
  "helvetica-bold",
  "helvetica-italic",
  "times",
  "times-bold",
  "times-italic",
  "courier",
  "courier-bold",
] as const;
const PAGE_SIZE_VALUES = [
  "a4",
  "a3",
  "a5",
  "a6",
  "letter",
  "legal",
  "tabloid",
  "custom",
] as const;
const POSITION_VALUES = [
  "top-left",
  "top-center",
  "top-right",
  "middle-left",
  "center",
  "middle-right",
  "bottom-left",
  "bottom-center",
  "bottom-right",
] as const;
const YES_NO = ["no", "yes"] as const;

const fileIdSchema = z
  .string()
  .min(8)
  .max(120)
  .regex(/^[A-Za-z0-9_.:-]+$/, "Invalid file reference.");

function isFileBytesValue(value: unknown): boolean {
  if (value instanceof Uint8Array) {
    return value.byteLength <= 16 * 1024 * 1024;
  }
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

function withOptionalOutputFile<T extends z.ZodRawShape>(shape: T) {
  return z.object({
    fileId: fileIdSchema.optional(),
    bytes: fileBytesSchema.optional(),
    filename: z.string().min(1).max(255).optional(),
    mime: z.string().min(1).max(120).optional(),
    format: z.string().min(1).max(40).optional(),
    size: z.number().int().nonnegative().optional(),
    ...shape,
  });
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

function toolError(code: string, message: string) {
  return Object.assign(new Error(message), { code });
}

async function readBytes(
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

async function readFileList(
  files: { name: string; bytes?: unknown; fileId?: string }[],
  ctx: ExecutionContext,
): Promise<{ name: string; bytes: Uint8Array }[]> {
  const out: { name: string; bytes: Uint8Array }[] = [];
  for (const file of files) {
    out.push({ name: file.name, bytes: await readBytes(file, ctx) });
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

async function emitZip(
  ctx: ExecutionContext,
  files: { name: string; bytes: Uint8Array }[],
  archiveName: string,
) {
  const archive = await import("@utilora/archive-engine");
  const zip = archive.createZip(files, { level: 6 });
  return emitFile(ctx, zip.bytes, archiveName, "application/zip", "zip");
}

function safePdfFilename(value: string | undefined, fallback: string) {
  const base = (value ?? "")
    .trim()
    .replace(/\.pdf$/i, "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "-")
    .replace(/^\.+/, "")
    .slice(0, 100)
    .trim();
  return `${base || fallback.replace(/\.pdf$/i, "")}.pdf`;
}

function percents(progress: (value: number) => void, from: number, to: number) {
  return (value: number) =>
    progress(from + Math.max(0, Math.min(1, value)) * (to - from));
}

const fileField = (label = "PDF file") => ({
  key: "bytes",
  label,
  kind: "file" as const,
});
const field = (
  key: string,
  label: string,
  kind: Field["kind"] = "text",
  options?: readonly string[],
): Field => ({ key, label, kind, options });

export function createPdfTools(kit: PdfToolKit) {
  const { define, examplePdfBytes, examplePngBytes } = kit;
  const platforms: Platform[] = [
    "web",
    "api",
    "remote-mcp",
    "local-mcp",
    "cli",
    "sdk",
  ];
  const environments: Environment[] = ["browser", "node", "worker"];
  // Canvas, OCR and Office export toolchains run locally in browsers and Node
  // (CLI/local MCP); they are not exposed for remote API or remote MCP
  // execution in Workers.
  const localPlatforms: Platform[] = ["web", "local-mcp", "cli", "sdk"];
  const localEnvironments: Environment[] = ["browser", "node"];
  const localFile = {
    engine: "pdf-engine (pdf-lib)",
    workerCompatible: true,
    localOnly: true,
    progress: true,
    complexity: "medium" as const,
    maxFileBytes: 16 * 1024 * 1024,
    fileInput: true,
  };
  const base = {
    category: "pdf" as const,
    platforms,
    environments,
    maxInputBytes: 16 * 1024 * 1024 + 500_000,
    maxOutputBytes: 24_000_000,
  };

  /* ---------------------------------------------------------------------- */
  /* Group A — Organize PDF                                                  */
  /* ---------------------------------------------------------------------- */

  const pdfInspector = define({
    ...base,
    id: "pdf_inspector",
    name: "PDF information inspector",
    slug: "info",
    description:
      "Inspect PDF metadata, version, pages, forms, annotations, embedded fonts, images, signatures and attachments locally.",
    topics: ["inspect"],
    sideEffects: "read-only",
    input: withFileSource({ filename: z.string().max(255).optional() }),
    output: z.object({
      filename: z.string().nullable(),
      size: z.number().int().nonnegative(),
      version: z.string().nullable(),
      pageCount: z.number().int().nonnegative().max(500),
      pages: z
        .array(
          z.object({
            page: z.number().int().positive(),
            width: z.number(),
            height: z.number(),
            rotation: z.number().int(),
            orientation: z.enum(["portrait", "landscape", "square"]),
          }),
        )
        .max(500),
      distinctPageSizes: z.array(z.string()).max(500),
      title: z.string().nullable(),
      author: z.string().nullable(),
      subject: z.string().nullable(),
      keywords: z.array(z.string()).nullable(),
      creator: z.string().nullable(),
      producer: z.string().nullable(),
      creationDate: z.string().nullable(),
      modificationDate: z.string().nullable(),
      encrypted: z.boolean(),
      hasForms: z.boolean(),
      formFieldCount: z.number().int().nonnegative(),
      isXfa: z.boolean(),
      annotationCount: z.number().int().nonnegative(),
      annotationTypes: z.record(z.string(), z.number().int().nonnegative()),
      embeddedFonts: z.array(
        z.object({ name: z.string(), embedded: z.boolean() }),
      ),
      embeddedImages: z.array(
        z.object({
          name: z.string(),
          width: z.number().nullable(),
          height: z.number().nullable(),
        }),
      ),
      signatureFieldCount: z.number().int().nonnegative(),
      attachments: z.array(
        z.object({
          name: z.string(),
          size: z.number().int().nonnegative(),
          mimeType: z.string().nullable(),
        }),
      ),
      hasJavaScript: z.boolean(),
      warnings: z.array(z.string()),
    }),
    example: { bytes: examplePdfBytes },
    fields: [fileField("PDF file to inspect")],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      return engine.inspectPdfDocument(bytes, {
        filename: input.filename,
        progress: ctx.progress,
      });
    },
    processing: {
      engine: "pdf-engine (pdf-lib + PDF.js)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "medium",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      notes: [
        "Reports encryption status without decrypting; encrypted metadata is unreadable until unlocked with the authorized password.",
        "Inspection reads document structure; it never executes JavaScript or opens embedded attachments.",
      ],
    },
  });

  const pdfPageExtractor = define({
    ...base,
    id: "pdf_page_extractor",
    name: "Extract PDF pages",
    slug: "extract-pages",
    description:
      "Extract selected pages from a PDF into a new document with page ranges or the visual page organizer.",
    topics: ["organize", "extract"],
    timeoutMs: 30_000,
    input: withFileSource({
      pages: z.string().max(300).optional(),
      plan: z.string().max(300_000).optional(),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      pages: z.array(z.number().int().positive()).max(500),
      originalSize: z.number().int().nonnegative(),
      source: z.enum(["plan", "range"]),
    }),
    example: { bytes: examplePdfBytes, pages: "1" },
    fields: [
      fileField(),
      field("pages", "Pages to extract"),
      field("plan", "Visual page plan (JSON)"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const plan = input.plan?.trim();
      if (plan) {
        const result = await engine.applyPagePlan([bytes], plan, {
          progress: ctx.progress,
        });
        const file = await emitFile(
          ctx,
          result.bytes,
          "extracted-pages.pdf",
          "application/pdf",
          "pdf",
        );
        return {
          ...file,
          pageCount: result.pageCount,
          pages: result.pages,
          originalSize: result.originalSize,
          source: "plan" as const,
        };
      }
      if (!input.pages?.trim())
        throw toolError(
          "INVALID_PAGE_RANGE",
          "Enter pages to extract (for example 1,3-5) or use the visual page organizer.",
        );
      const result = await engine.extractPdfPages(bytes, input.pages, {
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "extracted-pages.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        pages: result.pages,
        originalSize: result.originalSize,
        source: "range" as const,
      };
    },
    processing: localFile,
  });

  const pdfPageRotator = define({
    ...base,
    id: "pdf_page_rotator",
    name: "Rotate PDF",
    slug: "rotate",
    description:
      "Rotate all or selected PDF pages clockwise by 90, 180 or 270 degrees, or set per-page rotation in the visual organizer.",
    topics: ["organize", "edit"],
    timeoutMs: 30_000,
    input: withFileSource({
      pages: z.string().min(1).max(300).default("all"),
      degrees: z.enum(["90", "180", "270"]).default("90"),
      plan: z.string().max(300_000).optional(),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      pages: z.array(z.number().int().positive()).max(500),
      degrees: z.union([
        z.literal(0),
        z.literal(90),
        z.literal(180),
        z.literal(270),
      ]),
      originalSize: z.number().int().nonnegative(),
    }),
    example: { bytes: examplePdfBytes, pages: "1", degrees: "90" },
    fields: [
      fileField(),
      field("pages", "Pages to rotate"),
      field("degrees", "Rotation", "select", ["90", "180", "270"]),
      field("plan", "Visual rotation plan (JSON)"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const plan = input.plan?.trim();
      if (plan) {
        const result = await engine.applyPagePlan([bytes], plan, {
          progress: ctx.progress,
        });
        const file = await emitFile(
          ctx,
          result.bytes,
          "rotated-pages.pdf",
          "application/pdf",
          "pdf",
        );
        return {
          ...file,
          pageCount: result.pageCount,
          pages: result.pages,
          degrees: 0 as const,
          originalSize: result.originalSize,
        };
      }
      const result = await engine.rotatePdfPages(bytes, {
        pages: input.pages,
        degrees: Number(input.degrees),
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "rotated-pages.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        pages: result.pages,
        degrees: result.degrees as 90 | 180 | 270,
        originalSize: result.originalSize,
      };
    },
    processing: localFile,
  });

  const pdfMerge = define({
    ...base,
    id: "pdf_merge",
    name: "Merge PDF",
    slug: "merge",
    description:
      "Combine multiple PDF documents into one in your chosen order, with optional page-level organization.",
    topics: ["organize"],
    timeoutMs: 60_000,
    input: z
      .object({
        files: z.array(multiFileItem).min(2).max(30),
        plan: z.string().max(400_000).optional(),
        outputName: z.string().max(100).optional(),
      })
      .refine(
        (value) => !value.plan || value.plan.trim().length > 0,
        "Page plan is invalid.",
      ),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      sourceCount: z.number().int().positive().max(30),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      files: [
        { name: "first.pdf", bytes: examplePdfBytes },
        { name: "second.pdf", bytes: examplePdfBytes },
      ],
    },
    fields: [
      field("files", "PDF files to merge", "file"),
      field("outputName", "Output filename"),
      field("plan", "Visual merge plan (JSON)"),
    ],
    execute: async (input, ctx) => {
      const files = await readFileList(input.files, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.mergePdfs(
        files.map((file) => file.bytes),
        {
          plan: input.plan?.trim() || undefined,
          progress: percents(ctx.progress, 0.05, 0.9),
        },
      );
      const file = await emitFile(
        ctx,
        result.bytes,
        safePdfFilename(input.outputName, "merged"),
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        sourceCount: files.length,
        originalSize: result.originalSize,
      };
    },
    processing: {
      ...localFile,
      notes: [
        "Encrypted or corrupted inputs are rejected; forms and tags may not be preserved across merged documents.",
      ],
    },
  });

  const pdfSplit = define({
    ...base,
    id: "pdf_split",
    name: "Split PDF",
    slug: "split",
    description:
      "Split a PDF into page ranges, individual pages, fixed intervals, odd/even pages or selected pages and download as PDF or ZIP.",
    topics: ["organize", "extract"],
    timeoutMs: 60_000,
    input: withFileSource({
      mode: z
        .enum(["ranges", "individual", "fixed", "odd-even", "selected"])
        .default("ranges"),
      ranges: z.string().max(2000).default("1-1"),
      interval: z.number().int().min(1).max(500).default(2),
      selectedPages: z.string().max(500).default(""),
      filenamePattern: z.string().max(120).default("part-{index}"),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      fileCount: z.number().int().positive().max(501),
      singleFile: z.boolean(),
      groups: z.array(
        z.object({
          name: z.string(),
          pages: z.array(z.number().int().positive()).max(500),
        }),
      ),
      uncoveredPages: z.array(z.number().int().positive()).max(500),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      bytes: examplePdfBytes,
      mode: "ranges",
      ranges: "1;2",
      interval: 2,
      selectedPages: "",
      filenamePattern: "part-{index}",
    },
    fields: [
      fileField(),
      field("mode", "Split method", "select", [
        "ranges",
        "individual",
        "fixed",
        "odd-even",
        "selected",
      ]),
      field("ranges", "Page ranges (separate groups with ;)"),
      field("interval", "Pages per file (fixed mode)", "number"),
      field("filenamePattern", "Output filename pattern"),
      field("selectedPages", "Selected pages", "text"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.splitPdf(bytes, {
        mode: input.mode,
        ranges: input.ranges,
        interval: input.interval,
        selectedPages: input.selectedPages,
        filenamePattern: input.filenamePattern,
        progress: ctx.progress,
      });
      const groups = result.files.map((file) => ({
        name: file.name,
        pages: file.pages,
      }));
      if (result.files.length === 1) {
        const only = result.files[0]!;
        const file = await emitFile(
          ctx,
          only.bytes,
          only.name,
          "application/pdf",
          "pdf",
        );
        return {
          ...file,
          pageCount: result.pageCount,
          fileCount: 1,
          singleFile: true,
          groups,
          uncoveredPages: result.uncoveredPages,
          originalSize: result.originalSize,
        };
      }
      const file = await emitZip(
        ctx,
        result.files.map((entry) => ({ name: entry.name, bytes: entry.bytes })),
        "split-pdf-files.zip",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        fileCount: result.files.length,
        singleFile: false,
        groups,
        uncoveredPages: result.uncoveredPages,
        originalSize: result.originalSize,
      };
    },
    processing: localFile,
  });

  const pdfDeletePages = define({
    ...base,
    id: "pdf_delete_pages",
    name: "Delete PDF pages",
    slug: "delete-pages",
    description:
      "Remove selected pages from a PDF while keeping the remaining pages in their original order.",
    topics: ["organize"],
    input: withFileSource({
      pages: z.string().max(300).optional(),
      plan: z.string().max(300_000).optional(),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      pages: z.array(z.number().int().positive()).max(500),
      removedPages: z.number().int().nonnegative(),
      originalSize: z.number().int().nonnegative(),
    }),
    example: { bytes: examplePdfBytes, pages: "1" },
    fields: [
      fileField(),
      field("pages", "Pages to delete"),
      field("plan", "Visual page plan (JSON)"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const plan = input.plan?.trim();
      if (plan) {
        const result = await engine.applyPagePlan([bytes], plan, {
          progress: ctx.progress,
        });
        const file = await emitFile(
          ctx,
          result.bytes,
          "pages-deleted.pdf",
          "application/pdf",
          "pdf",
        );
        const originalCount = (await engine.inspectPdf(bytes)).pageCount;
        return {
          ...file,
          pageCount: result.pageCount,
          pages: result.pages,
          removedPages: Math.max(0, originalCount - result.pageCount),
          originalSize: result.originalSize,
        };
      }
      if (!input.pages?.trim())
        throw toolError("INVALID_PAGE_RANGE", "Enter pages to delete.");
      const original = await engine.inspectPdf(bytes);
      const result = await engine.deletePdfPages(bytes, input.pages, {
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "pages-deleted.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        pages: result.pages,
        removedPages: original.pageCount - result.pageCount,
        originalSize: result.originalSize,
      };
    },
    processing: localFile,
  });

  const pdfReorderPages = define({
    ...base,
    id: "pdf_reorder_pages",
    name: "Reorder PDF pages",
    slug: "reorder-pages",
    description:
      "Rearrange PDF pages with drag-and-drop controls in the visual organizer or a comma-separated page order.",
    topics: ["organize"],
    input: withFileSource({
      order: z.string().max(2000).optional(),
      plan: z.string().max(300_000).optional(),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      pages: z.array(z.number().int().positive()).max(500),
      originalSize: z.number().int().nonnegative(),
    }),
    example: { bytes: examplePdfBytes, order: "2,1" },
    fields: [
      fileField(),
      field("order", "New page order"),
      field("plan", "Visual page plan (JSON)"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const plan = input.plan?.trim();
      let result;
      if (plan) {
        result = await engine.applyPagePlan([bytes], plan, {
          progress: ctx.progress,
        });
      } else {
        if (!input.order?.trim())
          throw toolError("INVALID_ORDER", "Enter the new page order.");
        const info = await engine.inspectPdf(bytes);
        const order = engine.parsePageList(input.order, info.pageCount, {
          allowDuplicates: true,
          sort: false,
        });
        const valid =
          order.length === info.pageCount &&
          new Set(order).size === info.pageCount;
        if (!valid)
          throw toolError(
            "INVALID_ORDER",
            `List every page from 1 to ${info.pageCount} exactly once.`,
          );
        result = await engine.applyPagePlan(
          [bytes],
          order.map((page: number) => ({ source: 0, page })),
          { progress: ctx.progress },
        );
      }
      const file = await emitFile(
        ctx,
        result.bytes,
        "reordered.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        pages: result.pages,
        originalSize: result.originalSize,
      };
    },
    processing: localFile,
  });

  const pdfReversePages = define({
    ...base,
    id: "pdf_reverse_pages",
    name: "Reverse PDF pages",
    slug: "reverse-pages",
    description:
      "Reverse the page order of a PDF, turning the last page into the first.",
    topics: ["organize"],
    input: withFileSource({}),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      pages: z.array(z.number().int().positive()).max(500),
      originalSize: z.number().int().nonnegative(),
    }),
    example: { bytes: examplePdfBytes },
    fields: [fileField()],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.reversePdfPages(bytes);
      ctx.progress(1);
      const file = await emitFile(
        ctx,
        result.bytes,
        "reversed.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        pages: result.pages,
        originalSize: result.originalSize,
      };
    },
    processing: localFile,
  });

  const pdfDuplicatePages = define({
    ...base,
    id: "pdf_duplicate_pages",
    name: "Duplicate PDF pages",
    slug: "duplicate-pages",
    description:
      "Duplicate selected PDF pages one or more times, placing copies after each original or at the end.",
    topics: ["organize"],
    input: withFileSource({
      pages: z.string().max(300).optional(),
      copies: z.number().int().min(1).max(5).default(1),
      placement: z.enum(["after", "end"]).default("after"),
      plan: z.string().max(300_000).optional(),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      pages: z.array(z.number().int().positive()).max(500),
      duplicatedPages: z.array(z.number().int().positive()).max(500),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      bytes: examplePdfBytes,
      pages: "1",
      copies: 1,
      placement: "after",
    },
    fields: [
      fileField(),
      field("pages", "Pages to duplicate"),
      field("copies", "Copies per page", "number"),
      field("placement", "Placement", "select", ["after", "end"]),
      field("plan", "Visual page plan (JSON)"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const plan = input.plan?.trim();
      if (plan) {
        const result = await engine.applyPagePlan([bytes], plan, {
          progress: ctx.progress,
        });
        const file = await emitFile(
          ctx,
          result.bytes,
          "duplicated-pages.pdf",
          "application/pdf",
          "pdf",
        );
        return {
          ...file,
          pageCount: result.pageCount,
          pages: result.pages,
          duplicatedPages: [],
          originalSize: result.originalSize,
        };
      }
      if (!input.pages?.trim())
        throw toolError("INVALID_PAGE_RANGE", "Enter pages to duplicate.");
      const result = await engine.duplicatePdfPages(bytes, input.pages, {
        copies: input.copies,
        placement: input.placement,
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "duplicated-pages.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        pages: result.pages,
        duplicatedPages: result.duplicated,
        originalSize: result.originalSize,
      };
    },
    processing: localFile,
  });

  const pdfInsertPages = define({
    ...base,
    id: "pdf_insert_pages",
    name: "Insert PDF pages",
    slug: "insert-pages",
    description:
      "Insert pages from another PDF, and optionally blank pages, at any position in a document.",
    topics: ["organize"],
    input: z
      .object({
        files: z.array(multiFileItem).min(1).max(2),
        pages: z.string().max(300).default("all"),
        afterPage: z.number().int().min(0).max(500).default(1),
        blankPages: z.number().int().min(0).max(100).default(0),
        basePlan: z.string().max(300_000).optional(),
      })
      .refine(
        (value) => value.files.length === 2 || value.blankPages > 0,
        "Add a second PDF to insert or choose at least one blank page.",
      ),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      insertedPages: z.number().int().positive().max(200),
      pages: z.array(z.number().int().positive()).max(500),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      files: [
        { name: "base.pdf", bytes: examplePdfBytes },
        { name: "insert.pdf", bytes: examplePdfBytes },
      ],
      pages: "1",
      afterPage: 1,
      blankPages: 0,
    },
    fields: [
      field("files", "Base PDF, then the PDF to insert", "file"),
      field("pages", "Pages from the second PDF"),
      field("afterPage", "Insert after page (0 = start)", "number"),
      field("blankPages", "Blank page(s) to add", "number"),
      field("basePlan", "Visual base plan (JSON)"),
    ],
    execute: async (input, ctx) => {
      const files = await readFileList(input.files, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.insertPdfPages(files[0]!.bytes, {
        insert: files[1]?.bytes,
        pages: input.pages,
        afterPage: input.afterPage,
        blankPages: input.blankPages,
        basePlan: input.basePlan?.trim() || undefined,
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "pages-inserted.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        insertedPages: result.insertedPages,
        pages: result.pages,
        originalSize: result.originalSize,
      };
    },
    processing: localFile,
  });

  const pdfCrop = define({
    ...base,
    id: "pdf_crop",
    name: "Crop PDF",
    slug: "crop",
    description:
      "Trim PDF page boundaries with custom margins on selected pages. Cropping hides outside content without deleting it.",
    topics: ["edit", "organize"],
    input: withFileSource({
      pages: z.string().min(1).max(300).default("all"),
      top: z.number().min(0).max(2000).default(20),
      right: z.number().min(0).max(2000).default(20),
      bottom: z.number().min(0).max(2000).default(20),
      left: z.number().min(0).max(2000).default(20),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      pages: z.array(z.number().int().positive()).max(500),
      cropBoxes: z.array(
        z.object({
          page: z.number().int().positive(),
          x: z.number(),
          y: z.number(),
          width: z.number(),
          height: z.number(),
        }),
      ),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      bytes: examplePdfBytes,
      pages: "all",
      top: 10,
      right: 10,
      bottom: 10,
      left: 10,
    },
    fields: [
      fileField(),
      field("pages", "Pages to crop"),
      field("top", "Top margin (pt)", "number"),
      field("right", "Right margin (pt)", "number"),
      field("bottom", "Bottom margin (pt)", "number"),
      field("left", "Left margin (pt)", "number"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.cropPdfPages(bytes, {
        pages: input.pages,
        margins: {
          top: input.top,
          right: input.right,
          bottom: input.bottom,
          left: input.left,
        },
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "cropped.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        pages: result.pages,
        cropBoxes: result.cropBoxes,
        originalSize: result.originalSize,
      };
    },
    processing: {
      ...localFile,
      notes: [
        "Cropping adjusts the PDF CropBox; hidden content outside the visible area remains inside the file. Use Redact or rasterization if content must be removed.",
      ],
    },
  });

  const pdfResize = define({
    ...base,
    id: "pdf_resize",
    name: "Resize PDF pages",
    slug: "resize",
    description:
      "Resize PDF pages to A3, A4, A5, A6, US Letter, Legal, Tabloid or custom dimensions, scaling or resizing boundaries.",
    topics: ["edit", "organize"],
    timeoutMs: 60_000,
    input: withFileSource({
      pages: z.string().min(1).max(300).default("all"),
      size: z.enum(PAGE_SIZE_VALUES).default("a4"),
      width: z.number().min(0).max(14400).default(0),
      height: z.number().min(0).max(14400).default(0),
      orientation: z
        .enum(["portrait", "landscape", "auto"])
        .default("portrait"),
      mode: z.enum(["scale", "stretch", "boundaries"]).default("scale"),
      margins: z.number().min(0).max(500).default(0),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      pages: z.array(z.number().int().positive()).max(500),
      width: z.number().positive(),
      height: z.number().positive(),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      bytes: examplePdfBytes,
      pages: "all",
      size: "a4",
      width: 0,
      height: 0,
      orientation: "portrait",
      mode: "scale",
      margins: 0,
    },
    fields: [
      fileField(),
      field("pages", "Pages to resize"),
      field("size", "Page size", "select", PAGE_SIZE_VALUES),
      field("width", "Custom width (pt)", "number"),
      field("height", "Custom height (pt)", "number"),
      field("orientation", "Orientation", "select", [
        "portrait",
        "landscape",
        "auto",
      ]),
      field("mode", "Resize mode", "select", [
        "scale",
        "stretch",
        "boundaries",
      ]),
      field("margins", "Content margin (pt)", "number"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.resizePdfPages(bytes, {
        pages: input.pages,
        size: input.size,
        width: input.width || undefined,
        height: input.height || undefined,
        orientation: input.orientation,
        mode: input.mode,
        margins: input.margins,
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "resized.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        pages: result.pages,
        width: result.width,
        height: result.height,
        originalSize: result.originalSize,
      };
    },
    processing: {
      ...localFile,
      notes: [
        "Scale and stretch modes place page content into new page dimensions; interactive forms and annotations may not be preserved. Boundaries mode changes page boxes without scaling content.",
      ],
    },
  });

  const pdfOrganize = define({
    ...base,
    id: "pdf_organize",
    name: "Organize PDF",
    slug: "organize",
    description:
      "Visually reorder, rotate, duplicate and delete PDF pages in one workspace, then export the organized document.",
    topics: ["organize"],
    timeoutMs: 60_000,
    input: withFileSource({ plan: z.string().min(2).max(300_000) }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      pages: z.array(z.number().int().positive()).max(500),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      bytes: examplePdfBytes,
      plan: JSON.stringify([
        { source: 0, page: 1 },
        { source: 0, page: 2, rotation: 90 },
      ]),
    },
    fields: [fileField(), field("plan", "Visual page plan (JSON)")],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.applyPagePlan([bytes], input.plan, {
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "organized.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        pages: result.pages,
        originalSize: result.originalSize,
      };
    },
    processing: localFile,
  });

  /* ---------------------------------------------------------------------- */
  /* Group B — Convert to PDF                                                */
  /* ---------------------------------------------------------------------- */

  const imageOptionsShape = {
    pageSize: z.enum(PAGE_SIZE_VALUES).default("a4"),
    width: z.number().min(0).max(14400).default(0),
    height: z.number().min(0).max(14400).default(0),
    orientation: z.enum(["portrait", "landscape", "auto"]).default("auto"),
    margin: z.number().min(0).max(300).default(24),
    fit: z.enum(["contain", "cover", "stretch"]).default("contain"),
    align: z
      .enum([
        "center",
        "top-left",
        "top",
        "top-right",
        "left",
        "right",
        "bottom-left",
        "bottom",
        "bottom-right",
      ])
      .default("center"),
    quality: z.number().int().min(1).max(100).default(85),
    background: z.string().max(20).default("#ffffff"),
    imagesPerPage: z
      .union([z.literal(1), z.literal(2), z.literal(4)])
      .default(1),
    outputName: z.string().max(100).optional(),
  };
  const imageOptionFields = [
    field("pageSize", "Page size", "select", PAGE_SIZE_VALUES),
    field("orientation", "Orientation", "select", [
      "auto",
      "portrait",
      "landscape",
    ]),
    field("fit", "Image fit", "select", ["contain", "cover", "stretch"]),
    field("align", "Image alignment", "select", [
      "center",
      "top-left",
      "top",
      "top-right",
      "left",
      "right",
      "bottom-left",
      "bottom",
      "bottom-right",
    ]),
    field("margin", "Margin (pt)", "number"),
    field("imagesPerPage", "Images per page", "select", ["1", "2", "4"]),
    field("quality", "Image quality", "number"),
    field("background", "Background color"),
    field("width", "Custom width (pt)", "number"),
    field("height", "Custom height (pt)", "number"),
    field("outputName", "Output filename"),
  ];
  const imageOutputSchema = withOutputFile({
    pageCount: z.number().int().positive().max(200),
    imageCount: z.number().int().positive().max(200),
    filesProcessed: z.number().int().positive().max(100),
    originalSize: z.number().int().nonnegative(),
    warnings: z.array(z.string()),
  });
  const imageProcessing: ProcessingHints = {
    engine: "pdf-engine images-to-PDF (pdf-lib + @utilora/image-engine + utif)",
    workerCompatible: true,
    localOnly: true,
    progress: true,
    complexity: "medium",
    maxFileBytes: 16 * 1024 * 1024,
    fileInput: true,
    notes: [
      "JPEG, PNG, WebP (browser canvas), TIFF and sanitized SVG are supported. HEIC/HEIF is not decoded in this build.",
      "JPEG EXIF orientation is applied by decoding and re-encoding before embedding.",
    ],
  };
  const countOrDefault = (value: unknown, fallback = 1) =>
    value ? value : fallback;
  const imageOptionsFromInput = (input: Record<string, unknown>) => ({
    pageSize: input.pageSize as (typeof PAGE_SIZE_VALUES)[number],
    width: input.width as number,
    height: input.height as number,
    orientation: input.orientation as "portrait" | "landscape" | "auto",
    margin: input.margin as number,
    fit: input.fit as "contain" | "cover" | "stretch",
    align: input.align as
      | "center"
      | "top-left"
      | "top"
      | "top-right"
      | "left"
      | "right"
      | "bottom-left"
      | "bottom"
      | "bottom-right",
    quality: input.quality as number,
    background: input.background as string,
    imagesPerPage: countOrDefault(input.imagesPerPage, 1) as 1 | 2 | 4,
  });

  function makeSingleImageTool(options: {
    id: string;
    name: string;
    slug: string;
    description: string;
    exampleBytes: Uint8Array | number[];
    exampleName: string;
    outputFallback: string;
    localOnlyRuntime?: boolean;
  }) {
    return define({
      ...base,
      ...(options.localOnlyRuntime
        ? { platforms: localPlatforms, environments: localEnvironments }
        : {}),
      id: options.id,
      name: options.name,
      slug: options.slug,
      description: options.description,
      topics: ["convert"],
      timeoutMs: 60_000,
      input: withFileSource({
        ...imageOptionsShape,
        imagesPerPage: z
          .union([z.literal(1), z.literal(2), z.literal(4)])
          .default(1),
      }),
      output: imageOutputSchema,
      example: {
        bytes: options.exampleBytes,
        pageSize: "a4",
        width: 0,
        height: 0,
        orientation: "auto",
        margin: 24,
        fit: "contain",
        align: "center",
        quality: 85,
        background: "#ffffff",
        imagesPerPage: 1,
      },
      fields: [fileField(`${options.name} image`), ...imageOptionFields],
      execute: async (input, ctx) => {
        const bytes = await readBytes(input, ctx);
        const engine = await import("@utilora/pdf-engine");
        const result = await engine.imagesToPdf(
          [{ name: options.exampleName, bytes }],
          {
            ...imageOptionsFromInput(
              input as unknown as Record<string, unknown>,
            ),
            progress: ctx.progress,
          },
        );
        const file = await emitFile(
          ctx,
          result.bytes,
          safePdfFilename(input.outputName, options.outputFallback),
          "application/pdf",
          "pdf",
        );
        return {
          ...file,
          pageCount: result.pageCount,
          imageCount: result.imageCount,
          filesProcessed: result.filesProcessed,
          originalSize: result.originalSize,
          warnings: result.warnings,
        };
      },
      processing: options.localOnlyRuntime
        ? { ...imageProcessing, workerCompatible: false }
        : imageProcessing,
    });
  }

  const pdfJpgToPdf = makeSingleImageTool({
    id: "pdf_jpg_to_pdf",
    name: "JPG to PDF",
    slug: "jpg-to-pdf",
    description:
      "Convert JPG or JPEG images into a PDF with page size, margins, fit and quality controls.",
    exampleBytes: exampleJpegBytes,
    exampleName: "photo.jpg",
    outputFallback: "jpg-to-pdf.pdf",
  });
  const pdfPngToPdf = makeSingleImageTool({
    id: "pdf_png_to_pdf",
    name: "PNG to PDF",
    slug: "png-to-pdf",
    description:
      "Convert PNG images with transparency into a PDF with page size, margins and fit controls.",
    exampleBytes: examplePngBytes,
    exampleName: "image.png",
    outputFallback: "png-to-pdf.pdf",
  });
  const pdfWebpToPdf = makeSingleImageTool({
    id: "pdf_webp_to_pdf",
    name: "WebP to PDF",
    slug: "webp-to-pdf",
    description:
      "Convert WebP images into a PDF in your browser with page size, fit and quality settings.",
    exampleBytes: exampleWebpBytes,
    exampleName: "image.webp",
    outputFallback: "webp-to-pdf.pdf",
    localOnlyRuntime: true,
  });
  const pdfTiffToPdf = makeSingleImageTool({
    id: "pdf_tiff_to_pdf",
    name: "TIFF to PDF",
    slug: "tiff-to-pdf",
    description:
      "Convert single-page or multi-page TIFF scans into PDF pages locally.",
    exampleBytes: exampleTiffBytes,
    exampleName: "scan.tiff",
    outputFallback: "tiff-to-pdf.pdf",
  });
  const pdfSvgToPdf = makeSingleImageTool({
    id: "pdf_svg_to_pdf",
    name: "SVG to PDF",
    slug: "svg-to-pdf",
    description:
      "Convert sanitized SVG vector graphics into a PDF page without executing scripts or loading external resources.",
    exampleBytes: new TextEncoder().encode(
      '<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80"><rect width="120" height="80" fill="#d3fa72"/><text x="12" y="46" font-size="18">Utilora</text></svg>',
    ),
    exampleName: "graphic.svg",
    outputFallback: "svg-to-pdf.pdf",
  });

  const pdfImagesToPdf = define({
    ...base,
    platforms: localPlatforms,
    environments: localEnvironments,
    id: "pdf_images_to_pdf",
    name: "Images to PDF",
    slug: "images-to-pdf",
    description:
      "Combine JPG, PNG, WebP, TIFF and sanitized SVG images into one PDF in your chosen order, with grid layouts and page controls.",
    topics: ["convert"],
    timeoutMs: 90_000,
    input: z.object({
      files: z.array(multiFileItem).min(1).max(100),
      ...imageOptionsShape,
    }),
    output: imageOutputSchema,
    example: {
      files: [
        { name: "page-1.png", bytes: examplePngBytes },
        { name: "page-2.png", bytes: examplePngBytes },
      ],
      pageSize: "a4",
      width: 0,
      height: 0,
      orientation: "auto",
      margin: 24,
      fit: "contain",
      align: "center",
      quality: 85,
      background: "#ffffff",
      imagesPerPage: 1,
    },
    fields: [
      field("files", "Images in page order", "file"),
      ...imageOptionFields,
    ],
    execute: async (input, ctx) => {
      const files = await readFileList(input.files, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.imagesToPdf(files, {
        ...imageOptionsFromInput(input as unknown as Record<string, unknown>),
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        safePdfFilename(input.outputName, "images.pdf"),
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        imageCount: result.imageCount,
        filesProcessed: result.filesProcessed,
        originalSize: result.originalSize,
        warnings: result.warnings,
      };
    },
    processing: {
      ...imageProcessing,
      workerCompatible: false,
      complexity: "heavy",
      notes: [
        ...(imageProcessing.notes ?? []),
        "Images are processed locally in order; files are never uploaded.",
      ],
    },
  });

  const pdfTextToPdf = define({
    ...base,
    id: "pdf_text_to_pdf",
    name: "Text to PDF",
    slug: "text-to-pdf",
    description:
      "Create a PDF from plain text with font, size, color, page size, margins, line spacing, alignment and automatic pagination.",
    topics: ["convert"],
    platforms,
    environments,
    timeoutMs: 30_000,
    input: z.object({
      text: z.string().min(1).max(250_000),
      font: z.enum(FONT_VALUES).default("helvetica"),
      fontSize: z.number().min(6).max(96).default(12),
      color: z.string().max(20).default("#111111"),
      size: z.enum(PAGE_SIZE_VALUES).default("a4"),
      width: z.number().min(0).max(14400).default(0),
      height: z.number().min(0).max(14400).default(0),
      orientation: z.enum(["portrait", "landscape"]).default("portrait"),
      margins: z.number().min(0).max(200).default(54),
      lineSpacing: z.number().min(1).max(3).default(1.45),
      alignment: z.enum(["left", "center", "right"]).default("left"),
      title: z.string().max(200).default(""),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      lineCount: z.number().int().nonnegative(),
    }),
    example: {
      text: "Utilora PDF\n\nType or paste text to create a clean, paginated PDF entirely in your browser.",
      font: "helvetica",
      fontSize: 12,
      color: "#111111",
      size: "a4",
      width: 0,
      height: 0,
      orientation: "portrait",
      margins: 54,
      lineSpacing: 1.45,
      alignment: "left",
      title: "Text document",
    },
    fields: [
      field("text", "Text"),
      field("font", "Font", "select", FONT_VALUES),
      field("fontSize", "Font size", "number"),
      field("color", "Text color"),
      field("size", "Page size", "select", PAGE_SIZE_VALUES),
      field("orientation", "Orientation", "select", ["portrait", "landscape"]),
      field("margins", "Margins (pt)", "number"),
      field("lineSpacing", "Line spacing", "number"),
      field("alignment", "Alignment", "select", ["left", "center", "right"]),
      field("title", "Document title"),
      field("width", "Custom width (pt)", "number"),
      field("height", "Custom height (pt)", "number"),
    ],
    execute: async (input, ctx) => {
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.textToPdf({
        text: input.text,
        font: input.font,
        fontSize: input.fontSize,
        color: input.color,
        size: input.size,
        width: input.width || undefined,
        height: input.height || undefined,
        orientation: input.orientation,
        margins: input.margins,
        lineSpacing: input.lineSpacing,
        alignment: input.alignment,
        title: input.title || undefined,
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "text-document.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        lineCount: result.lineCount,
      };
    },
    processing: {
      engine: "pdf-engine (pdf-lib standard fonts)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      fileInput: false,
      notes: [
        "Standard PDF fonts cover WinAnsi/Latin characters; unsupported Unicode characters are replaced with ?.",
      ],
    },
  });

  const pdfHtmlToPdf = define({
    ...base,
    id: "pdf_html_to_pdf",
    name: "HTML to PDF",
    slug: "html-to-pdf",
    description:
      "Convert a safe subset of HTML (headings, paragraphs, lists, emphasis, preformatted text and simple tables) into a PDF without scripts, CSS or network access.",
    topics: ["convert"],
    timeoutMs: 30_000,
    input: z.object({
      html: z.string().min(1).max(200_000),
      fontSize: z.number().min(6).max(48).default(12),
      size: z.enum(PAGE_SIZE_VALUES).default("a4"),
      width: z.number().min(0).max(14400).default(0),
      height: z.number().min(0).max(14400).default(0),
      orientation: z.enum(["portrait", "landscape"]).default("portrait"),
      margins: z.number().min(0).max(200).default(54),
      title: z.string().max(200).default(""),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      blockCount: z.number().int().nonnegative(),
      removedDangerousBlocks: z.number().int().nonnegative(),
      warnings: z.array(z.string()),
    }),
    example: {
      html: "<h1>Project brief</h1><p>Convert <strong>clean HTML</strong> into a PDF locally.</p><ul><li>No scripts</li><li>No external resources</li></ul>",
      fontSize: 12,
      size: "a4",
      width: 0,
      height: 0,
      orientation: "portrait",
      margins: 54,
      title: "HTML document",
    },
    fields: [
      field("html", "HTML source"),
      field("fontSize", "Base font size", "number"),
      field("size", "Page size", "select", PAGE_SIZE_VALUES),
      field("orientation", "Orientation", "select", ["portrait", "landscape"]),
      field("margins", "Margins (pt)", "number"),
      field("title", "Document title"),
      field("width", "Custom width (pt)", "number"),
      field("height", "Custom height (pt)", "number"),
    ],
    execute: async (input, ctx) => {
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.htmlToPdf({
        html: input.html,
        fontSize: input.fontSize,
        size: input.size,
        width: input.width || undefined,
        height: input.height || undefined,
        orientation: input.orientation,
        margins: input.margins,
        title: input.title || undefined,
      });
      ctx.progress(1);
      const file = await emitFile(
        ctx,
        result.bytes,
        "html-document.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        blockCount: result.blockCount,
        removedDangerousBlocks: result.removedDangerousBlocks,
        warnings: result.warnings,
      };
    },
    processing: {
      engine: "pdf-engine safe HTML subset + pdf-lib",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "medium",
      fileInput: false,
      notes: [
        "Scripts, styles, iframes, objects, SVG and external resources are removed or never loaded; CSS layout and images are not rendered.",
      ],
    },
  });

  /* ---------------------------------------------------------------------- */
  /* Group C — Convert from PDF                                              */
  /* ---------------------------------------------------------------------- */

  function makePdfToImageTool(options: {
    id: string;
    name: string;
    slug: string;
    format: "jpeg" | "png" | "webp";
    extension: string;
    mime: string;
    description: string;
  }) {
    return define({
      ...base,
      platforms: localPlatforms,
      environments: localEnvironments,
      id: options.id,
      name: options.name,
      slug: options.slug,
      description: options.description,
      topics: ["convert", "extract"],
      timeoutMs: 120_000,
      input: withFileSource({
        pages: z.string().min(1).max(300).default("all"),
        dpi: z.number().int().min(36).max(600).default(150),
        quality: z.number().int().min(1).max(100).default(85),
        background: z.string().max(20).default("#ffffff"),
      }),
      output: withOutputFile({
        pageCount: z.number().int().positive().max(500),
        imageCount: z.number().int().positive().max(100),
        renderedPages: z.array(z.number().int().positive()).max(100),
        dpi: z.number().int().positive(),
        singleFile: z.boolean(),
        originalSize: z.number().int().nonnegative(),
      }),
      example: {
        bytes: examplePdfBytes,
        pages: "1",
        dpi: 150,
        quality: 85,
        background: "#ffffff",
      },
      fields: [
        fileField(),
        field("pages", "Pages to render"),
        field("dpi", "Resolution (DPI)", "number"),
        field("quality", "Image quality", "number"),
        field("background", "Background color"),
      ],
      execute: async (input, ctx) => {
        const bytes = await readBytes(input, ctx);
        const engine = await import("@utilora/pdf-engine");
        const rendered = await engine.renderPdfPages(bytes, {
          pages: input.pages,
          format: options.format,
          dpi: input.dpi,
          quality: input.quality,
          background:
            input.background === "transparent" ? undefined : input.background,
          maxPages: 100,
          progress: ctx.progress,
        });
        const named = rendered.pages.map((page) => ({
          name: `page-${page.page}.${options.extension}`,
          bytes: page.bytes,
        }));
        const renderedPages = rendered.pages.map((page) => page.page);
        if (named.length === 1) {
          const file = await emitFile(
            ctx,
            named[0]!.bytes,
            named[0]!.name,
            options.mime,
            options.extension,
          );
          return {
            ...file,
            pageCount: rendered.pageCount,
            imageCount: 1,
            renderedPages,
            dpi: rendered.dpi,
            singleFile: true,
            originalSize: bytes.length,
          };
        }
        const file = await emitZip(
          ctx,
          named,
          `pdf-to-${options.extension}.zip`,
        );
        return {
          ...file,
          pageCount: rendered.pageCount,
          imageCount: named.length,
          renderedPages,
          dpi: rendered.dpi,
          singleFile: false,
          originalSize: bytes.length,
        };
      },
      processing: {
        engine: "pdf-engine rendering (PDF.js + Canvas)",
        workerCompatible: false,
        localOnly: true,
        progress: true,
        complexity: "heavy",
        maxFileBytes: 16 * 1024 * 1024,
        fileInput: true,
        notes: [
          "Pages render locally with PDF.js and Canvas. Up to 100 pages per run and safe pixel limits apply.",
          "In Node/CLI, @napi-rs/canvas supplies the canvas implementation; Cloudflare Workers cannot rasterize pages.",
        ],
      },
    });
  }

  const pdfToJpg = makePdfToImageTool({
    id: "pdf_to_jpg",
    name: "PDF to JPG",
    slug: "to-jpg",
    format: "jpeg",
    extension: "jpg",
    mime: "image/jpeg",
    description:
      "Convert PDF pages into JPG images at your chosen DPI and quality. Single pages download directly; multiple pages download as a ZIP.",
  });
  const pdfToPng = makePdfToImageTool({
    id: "pdf_to_png",
    name: "PDF to PNG",
    slug: "to-png",
    format: "png",
    extension: "png",
    mime: "image/png",
    description:
      "Convert PDF pages into lossless PNG images at your chosen resolution, with transparent or colored backgrounds.",
  });
  const pdfToWebp = makePdfToImageTool({
    id: "pdf_to_webp",
    name: "PDF to WebP",
    slug: "to-webp",
    format: "webp",
    extension: "webp",
    mime: "image/webp",
    description:
      "Convert PDF pages into WebP images at your chosen DPI and quality for smaller web-friendly page exports.",
  });

  const pdfToText = define({
    ...base,
    id: "pdf_to_text",
    name: "PDF to Text",
    slug: "to-text",
    description:
      "Extract searchable text from PDF pages using PDF.js, with page selection, separators, preview and TXT download.",
    topics: ["convert", "extract"],
    timeoutMs: 60_000,
    input: withFileSource({
      pages: z.string().min(1).max(300).default("all"),
      separator: z
        .enum(["markers", "form-feed", "blank", "none"])
        .default("markers"),
    }),
    output: z.object({
      text: z.string().max(12_000_000),
      pageCount: z.number().int().positive().max(500),
      extractedPages: z.array(z.number().int().positive()).max(500),
      pages: z.array(
        z.object({
          page: z.number().int().positive(),
          chars: z.number().int().nonnegative(),
        }),
      ),
      totalChars: z.number().int().nonnegative(),
      likelyScanned: z.boolean(),
      warnings: z.array(z.string()),
    }),
    example: { bytes: examplePdfBytes, pages: "all", separator: "markers" },
    fields: [
      fileField(),
      field("pages", "Pages to extract text from"),
      field("separator", "Page separator", "select", [
        "markers",
        "form-feed",
        "blank",
        "none",
      ]),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.extractPdfText(bytes, {
        pages: input.pages,
        separator: input.separator,
        progress: ctx.progress,
      });
      return {
        text: result.text,
        pageCount: result.pageCount,
        extractedPages: result.extractedPages,
        pages: result.pages.map((page) => ({
          page: page.page,
          chars: page.text.length,
        })),
        totalChars: result.totalChars,
        likelyScanned: result.likelyScanned,
        warnings: result.warnings,
      };
    },
    processing: {
      engine: "pdf-engine text extraction (PDF.js)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "medium",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      notes: [
        "Scanned image-only PDFs return little or no text; use OCR PDF to create a text layer.",
        "Complex multi-column layouts, tables and unusual reading orders may need manual cleanup.",
      ],
    },
  });

  const pdfToWord = define({
    ...base,
    platforms: localPlatforms,
    environments: localEnvironments,
    id: "pdf_to_word",
    name: "PDF to Word",
    slug: "to-word",
    description:
      "Reconstruct editable Word paragraphs and headings from PDF text, with page selection and honest layout limitations.",
    topics: ["convert"],
    timeoutMs: 90_000,
    input: withFileSource({
      pages: z.string().min(1).max(300).default("all"),
      title: z.string().max(200).default(""),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(150),
      extractedPages: z.array(z.number().int().positive()).max(150),
      paragraphCount: z.number().int().nonnegative(),
      wordCount: z.number().int().nonnegative(),
      warnings: z.array(z.string()),
    }),
    example: { bytes: examplePdfBytes, pages: "all", title: "" },
    fields: [
      fileField(),
      field("pages", "Pages to convert"),
      field("title", "Document title"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.pdfToWord(bytes, {
        pages: input.pages,
        title: input.title || undefined,
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "reconstructed.docx",
        "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        "docx",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        extractedPages: result.extractedPages,
        paragraphCount: result.paragraphCount,
        wordCount: result.wordCount,
        warnings: result.warnings,
      };
    },
    processing: {
      engine: "pdf-engine Office reconstruction (PDF.js + docx)",
      workerCompatible: false,
      localOnly: true,
      progress: true,
      complexity: "heavy",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      notes: [
        "Produces editable paragraphs and headings from PDF text; not a pixel-perfect facsimile and not an image-only DOCX.",
      ],
    },
  });

  const pdfToExcel = define({
    ...base,
    platforms: localPlatforms,
    environments: localEnvironments,
    id: "pdf_to_excel",
    name: "PDF to Excel",
    slug: "to-excel",
    description:
      "Reconstruct spreadsheet rows and columns from PDF text positions and download an editable XLSX workbook.",
    topics: ["convert", "extract"],
    timeoutMs: 90_000,
    input: withFileSource({
      pages: z.string().min(1).max(300).default("all"),
      layout: z.enum(["per-page", "single-sheet"]).default("per-page"),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(100),
      sheetCount: z.number().int().positive().max(101),
      rowCount: z.number().int().nonnegative(),
      columnCount: z.number().int().positive().max(40),
      warnings: z.array(z.string()),
    }),
    example: { bytes: examplePdfBytes, pages: "all", layout: "per-page" },
    fields: [
      fileField(),
      field("pages", "Pages to convert"),
      field("layout", "Worksheet layout", "select", [
        "per-page",
        "single-sheet",
      ]),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.pdfToExcel(bytes, {
        pages: input.pages,
        layout: input.layout,
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "extracted-tables.xlsx",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "xlsx",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        sheetCount: result.sheetCount,
        rowCount: result.rowCount,
        columnCount: result.columnCount,
        warnings: result.warnings,
      };
    },
    processing: {
      engine: "pdf-engine Office reconstruction (PDF.js + SheetJS)",
      workerCompatible: false,
      localOnly: true,
      progress: true,
      complexity: "heavy",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      notes: [
        "Reconstructs rows/columns from text coordinates; merged cells, styles, formulas and charts are not preserved.",
      ],
    },
  });

  const pdfToPowerPoint = define({
    ...base,
    platforms: localPlatforms,
    environments: localEnvironments,
    id: "pdf_to_powerpoint",
    name: "PDF to PowerPoint",
    slug: "to-powerpoint",
    description:
      "Turn each PDF page into an editable PowerPoint slide with positioned text boxes for presentations.",
    topics: ["convert"],
    timeoutMs: 90_000,
    input: withFileSource({
      pages: z.string().min(1).max(300).default("all"),
      title: z.string().max(200).default(""),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(100),
      slideCount: z.number().int().positive().max(100),
      textBoxCount: z.number().int().nonnegative(),
      warnings: z.array(z.string()),
    }),
    example: { bytes: examplePdfBytes, pages: "all", title: "" },
    fields: [
      fileField(),
      field("pages", "Pages to convert"),
      field("title", "Presentation title"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.pdfToPowerPoint(bytes, {
        pages: input.pages,
        title: input.title || undefined,
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "reconstructed-slides.pptx",
        "application/vnd.openxmlformats-officedocument.presentationml.presentation",
        "pptx",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        slideCount: result.slideCount,
        textBoxCount: result.textBoxCount,
        warnings: result.warnings,
      };
    },
    processing: {
      engine: "pdf-engine Office reconstruction (PDF.js + PptxGenJS)",
      workerCompatible: false,
      localOnly: true,
      progress: true,
      complexity: "heavy",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      notes: [
        "Produces 16:9 slides with editable text boxes from PDF text layout; images and vector graphics are not reconstructed.",
      ],
    },
  });

  const pdfExtractImages = define({
    ...base,
    platforms: localPlatforms,
    environments: localEnvironments,
    id: "pdf_extract_images",
    name: "Extract images from PDF",
    slug: "extract-images",
    description:
      "Extract embedded raster images from PDF pages as PNG or JPG files, downloaded individually or as a ZIP.",
    topics: ["extract", "convert"],
    timeoutMs: 120_000,
    input: withFileSource({
      pages: z.string().min(1).max(300).default("all"),
      format: z.enum(["png", "jpeg"]).default("png"),
      quality: z.number().int().min(1).max(100).default(85),
      minWidth: z.number().int().min(0).max(10000).default(0),
      minHeight: z.number().int().min(0).max(10000).default(0),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      imageCount: z.number().int().positive().max(300),
      skipped: z.number().int().nonnegative(),
      singleFile: z.boolean(),
      warnings: z.array(z.string()),
    }),
    example: {
      bytes: examplePdfWithImageBytes,
      pages: "all",
      format: "png",
      quality: 85,
      minWidth: 0,
      minHeight: 0,
    },
    fields: [
      fileField(),
      field("pages", "Pages to scan for images"),
      field("format", "Output format", "select", ["png", "jpeg"]),
      field("quality", "JPEG quality", "number"),
      field("minWidth", "Minimum width (px)", "number"),
      field("minHeight", "Minimum height (px)", "number"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.extractPdfImages(bytes, {
        pages: input.pages,
        format: input.format,
        quality: input.quality,
        minWidth: input.minWidth,
        minHeight: input.minHeight,
        progress: ctx.progress,
      });
      if (!result.images.length)
        throw toolError(
          "NO_IMAGES",
          result.warnings[0] ??
            "No extractable raster images were found in the selected pages. Vector shapes and scanned text are not raster images.",
        );
      if (result.images.length === 1) {
        const only = result.images[0]!;
        const file = await emitFile(
          ctx,
          only.bytes,
          only.name,
          only.format === "jpeg" ? "image/jpeg" : "image/png",
          only.format === "jpeg" ? "jpg" : "png",
        );
        return {
          ...file,
          pageCount: result.pageCount,
          imageCount: 1,
          skipped: result.skipped,
          singleFile: true,
          warnings: result.warnings,
        };
      }
      const file = await emitZip(
        ctx,
        result.images.map((image) => ({
          name: image.name,
          bytes: image.bytes,
        })),
        "extracted-pdf-images.zip",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        imageCount: result.images.length,
        skipped: result.skipped,
        singleFile: false,
        warnings: result.warnings,
      };
    },
    processing: {
      engine: "pdf-engine image extraction (PDF.js + image-engine)",
      workerCompatible: false,
      localOnly: true,
      progress: true,
      complexity: "heavy",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
    },
  });

  /* ---------------------------------------------------------------------- */
  /* Group D — Edit and customize PDF                                        */
  /* ---------------------------------------------------------------------- */

  const pdfEdit = define({
    ...base,
    id: "pdf_edit",
    name: "Edit PDF",
    slug: "edit",
    description:
      "Add text, images, shapes, lines and freehand drawings to PDF pages in a visual editor and export a flattened PDF.",
    topics: ["edit"],
    timeoutMs: 60_000,
    input: withFileSource({ elements: z.string().min(2).max(2_000_000) }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      elementCount: z.number().int().positive().max(200),
      pagesEdited: z.array(z.number().int().positive()).max(500),
      warnings: z.array(z.string()),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      bytes: examplePdfBytes,
      elements: JSON.stringify([
        {
          type: "text",
          page: 1,
          x: 0.1,
          y: 0.1,
          width: 0.6,
          height: 0.1,
          text: "Edited with Utilora",
          fontSize: 16,
          color: "#111827",
        },
      ]),
    },
    fields: [fileField(), field("elements", "Editor elements (JSON)")],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.editPdf(bytes, input.elements, {
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "edited.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        elementCount: result.elementCount,
        pagesEdited: result.pagesEdited,
        warnings: [result.warning],
        originalSize: result.originalSize,
      };
    },
    processing: {
      ...localFile,
      notes: [
        "Adds new visual elements on top of existing pages. Existing embedded text is not edited or reflowed.",
      ],
    },
  });

  const pdfAddPageNumbers = define({
    ...base,
    id: "pdf_add_page_numbers",
    name: "Add page numbers",
    slug: "add-page-numbers",
    description:
      "Add customizable page numbers to selected PDF pages with start number, formats, prefixes, fonts, colors and nine positions.",
    topics: ["edit"],
    input: withFileSource({
      pages: z.string().min(1).max(300).default("all"),
      start: z.number().int().min(-99999).max(999999).default(1),
      format: z
        .enum(["number", "number-of-total", "page-x-of-y", "roman", "alpha"])
        .default("number"),
      prefix: z.string().max(60).default(""),
      suffix: z.string().max(60).default(""),
      position: z.enum(POSITION_VALUES).default("bottom-center"),
      font: z.enum(FONT_VALUES).default("helvetica"),
      fontSize: z.number().min(5).max(72).default(11),
      color: z.string().max(20).default("#374151"),
      margin: z.number().min(4).max(200).default(28),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      numberedPages: z.array(z.number().int().positive()).max(500),
      startNumber: z.number().int(),
      totalNumbered: z.number().int().positive(),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      bytes: examplePdfBytes,
      pages: "all",
      start: 1,
      format: "number",
      prefix: "",
      suffix: "",
      position: "bottom-center",
      font: "helvetica",
      fontSize: 11,
      color: "#374151",
      margin: 28,
    },
    fields: [
      fileField(),
      field("pages", "Pages to number"),
      field("start", "Starting number", "number"),
      field("format", "Number format", "select", [
        "number",
        "number-of-total",
        "page-x-of-y",
        "roman",
        "alpha",
      ]),
      field("position", "Position", "select", POSITION_VALUES),
      field("prefix", "Prefix"),
      field("suffix", "Suffix"),
      field("font", "Font", "select", FONT_VALUES),
      field("fontSize", "Font size", "number"),
      field("color", "Color"),
      field("margin", "Margin (pt)", "number"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.addPageNumbers(bytes, {
        pages: input.pages,
        start: input.start,
        format: input.format,
        prefix: input.prefix,
        suffix: input.suffix,
        position: input.position,
        font: input.font,
        fontSize: input.fontSize,
        color: input.color,
        margin: input.margin,
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "numbered.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        numberedPages: result.numberedPages,
        startNumber: result.startNumber,
        totalNumbered: result.totalNumbered,
        originalSize: result.originalSize,
      };
    },
    processing: localFile,
  });

  const pdfAddWatermark = define({
    ...base,
    id: "pdf_add_watermark",
    name: "Add watermark",
    slug: "add-watermark",
    description:
      "Add text or image watermarks to selected PDF pages with opacity, rotation, tiling, placement, size and color controls.",
    topics: ["edit"],
    timeoutMs: 45_000,
    input: withFileSource({
      watermarkType: z.enum(["text", "image"]).default("text"),
      text: z.string().max(200).default("CONFIDENTIAL"),
      imageDataUrl: z.string().max(8_000_000).default(""),
      opacity: z.number().min(0.02).max(1).default(0.18),
      rotation: z.number().min(-180).max(180).default(45),
      fontSize: z.number().min(6).max(300).default(52),
      font: z.enum(FONT_VALUES).default("helvetica-bold"),
      color: z.string().max(20).default("#6b7280"),
      position: z.enum([...POSITION_VALUES, "tile"] as const).default("center"),
      scale: z.number().min(0.05).max(1).default(0.35),
      pages: z.string().min(1).max(300).default("all"),
      placement: z.enum(["foreground", "background"]).default("foreground"),
      margin: z.number().min(0).max(300).default(36),
    }).refine(
      (value) =>
        value.watermarkType !== "image" || value.imageDataUrl.length > 20,
      "Upload a PNG or JPEG watermark image.",
    ),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      watermarkedPages: z.array(z.number().int().positive()).max(500),
      watermarkType: z.enum(["text", "image"]),
      placement: z.enum(["foreground", "background"]),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      bytes: examplePdfBytes,
      watermarkType: "text",
      text: "CONFIDENTIAL",
      imageDataUrl: "",
      opacity: 0.18,
      rotation: 45,
      fontSize: 52,
      font: "helvetica-bold",
      color: "#6b7280",
      position: "center",
      scale: 0.35,
      pages: "all",
      placement: "foreground",
      margin: 36,
    },
    fields: [
      fileField(),
      field("watermarkType", "Watermark type", "select", ["text", "image"]),
      field("text", "Watermark text"),
      field("imageDataUrl", "Watermark image (PNG/JPEG data URL)"),
      field("position", "Position", "select", [...POSITION_VALUES, "tile"]),
      field("placement", "Placement", "select", ["foreground", "background"]),
      field("opacity", "Opacity", "number"),
      field("rotation", "Rotation (degrees)", "number"),
      field("fontSize", "Font size", "number"),
      field("font", "Font", "select", FONT_VALUES),
      field("color", "Color"),
      field("scale", "Image scale (fraction of page width)", "number"),
      field("pages", "Pages"),
      field("margin", "Margin (pt)", "number"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.addWatermark(bytes, {
        watermarkType: input.watermarkType,
        text: input.text,
        imageDataUrl: input.imageDataUrl || undefined,
        opacity: input.opacity,
        rotation: input.rotation,
        fontSize: input.fontSize,
        font: input.font,
        color: input.color,
        position: input.position,
        scale: input.scale,
        pages: input.pages,
        placement: input.placement,
        margin: input.margin,
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "watermarked.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        watermarkedPages: result.watermarkedPages,
        watermarkType: result.watermarkType,
        placement: result.placement,
        originalSize: result.originalSize,
      };
    },
    processing: localFile,
  });

  const pdfAddHeaderFooter = define({
    ...base,
    id: "pdf_add_header_footer",
    name: "Add header and footer",
    slug: "add-header-footer",
    description:
      "Add left, center and right headers and footers with page numbers, dates, titles, lines, fonts and margins.",
    topics: ["edit"],
    input: withFileSource({
      pages: z.string().min(1).max(300).default("all"),
      headerLeft: z.string().max(300).default(""),
      headerCenter: z.string().max(300).default(""),
      headerRight: z.string().max(300).default(""),
      footerLeft: z.string().max(300).default(""),
      footerCenter: z.string().max(300).default(""),
      footerRight: z.string().max(300).default(""),
      fontSize: z.number().min(5).max(48).default(10),
      font: z.enum(FONT_VALUES).default("helvetica"),
      color: z.string().max(20).default("#4b5563"),
      margin: z.number().min(8).max(200).default(28),
      line: z.enum(YES_NO).default("yes"),
    }).refine(
      (value) =>
        [
          value.headerLeft,
          value.headerCenter,
          value.headerRight,
          value.footerLeft,
          value.footerCenter,
          value.footerRight,
        ].some((text) => text.trim().length > 0),
      "Enter header or footer text for at least one position.",
    ),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      updatedPages: z.array(z.number().int().positive()).max(500),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      bytes: examplePdfBytes,
      pages: "all",
      headerLeft: "Utilora",
      headerCenter: "",
      headerRight: "{title}",
      footerLeft: "",
      footerCenter: "Page {page} of {pages}",
      footerRight: "{date}",
      fontSize: 10,
      font: "helvetica",
      color: "#4b5563",
      margin: 28,
      line: "yes",
    },
    fields: [
      fileField(),
      field("pages", "Pages"),
      field("headerLeft", "Header left"),
      field("headerCenter", "Header center"),
      field("headerRight", "Header right"),
      field("footerLeft", "Footer left"),
      field("footerCenter", "Footer center"),
      field("footerRight", "Footer right"),
      field("fontSize", "Font size", "number"),
      field("font", "Font", "select", FONT_VALUES),
      field("color", "Color"),
      field("margin", "Margin (pt)", "number"),
      field("line", "Separator line", "select", YES_NO),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.addHeaderFooter(bytes, {
        pages: input.pages,
        headerLeft: input.headerLeft,
        headerCenter: input.headerCenter,
        headerRight: input.headerRight,
        footerLeft: input.footerLeft,
        footerCenter: input.footerCenter,
        footerRight: input.footerRight,
        fontSize: input.fontSize,
        font: input.font,
        color: input.color,
        margin: input.margin,
        line: input.line === "yes",
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "headers-footers.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        updatedPages: result.updatedPages,
        originalSize: result.originalSize,
      };
    },
    processing: {
      ...localFile,
      notes: [
        "Tokens {page}, {pages}, {date} and {title} are replaced per page. Standard fonts cover Latin text.",
      ],
    },
  });

  const pdfAnnotate = define({
    ...base,
    id: "pdf_annotate",
    name: "Annotate PDF",
    slug: "annotate",
    description:
      "Add highlights, underlines, strike-throughs, shapes, lines, freehand ink, sticky notes and text boxes as standard annotations or flattened overlays.",
    topics: ["edit"],
    timeoutMs: 60_000,
    input: withFileSource({
      annotations: z.string().min(2).max(2_000_000),
      renderMode: z.enum(["objects", "flatten"]).default("objects"),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      mode: z.enum(["objects", "flatten"]),
      annotationCount: z.number().int().positive().max(150),
      createdObjects: z.number().int().nonnegative(),
      flattened: z.number().int().nonnegative(),
      warnings: z.array(z.string()),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      bytes: examplePdfBytes,
      annotations: JSON.stringify([
        {
          type: "highlight",
          page: 1,
          x: 0.1,
          y: 0.1,
          width: 0.5,
          height: 0.08,
          color: "#facc15",
        },
      ]),
      renderMode: "objects",
    },
    fields: [
      fileField(),
      field("renderMode", "Annotation mode", "select", ["objects", "flatten"]),
      field("annotations", "Annotations (JSON)"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.addAnnotations(bytes, input.annotations, {
        mode: input.renderMode,
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "annotated.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        mode: result.mode,
        annotationCount: result.annotationCount,
        createdObjects: result.createdObjects,
        flattened: result.flattened,
        warnings: result.warnings,
        originalSize: result.originalSize,
      };
    },
    processing: {
      ...localFile,
      notes: [
        "Objects mode writes standard PDF annotation dictionaries for highlight, underline, strikeout, shapes, lines, ink and sticky notes; text boxes are flattened for consistent rendering.",
      ],
    },
  });

  const pdfSign = define({
    ...base,
    id: "pdf_sign",
    name: "Sign PDF",
    slug: "sign",
    description:
      "Place a handwritten, typed or image-based visual signature with date and name on PDF pages. Not a cryptographic digital signature.",
    topics: ["edit"],
    timeoutMs: 45_000,
    input: withFileSource({ signature: z.string().min(2).max(8_000_000) }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      signatureCount: z.number().int().positive().max(30),
      existingSignatureFields: z.number().int().nonnegative(),
      cryptographic: z.literal(false),
      warnings: z.array(z.string()),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      bytes: examplePdfBytes,
      signature: JSON.stringify([
        {
          page: 1,
          x: 0.55,
          y: 0.8,
          width: 0.32,
          height: 0.08,
          kind: "text",
          text: "Ada Lovelace",
          includeDate: true,
        },
      ]),
    },
    fields: [fileField(), field("signature", "Signature placements (JSON)")],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.signPdf(bytes, input.signature, {
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "signed.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        signatureCount: result.signatureCount,
        existingSignatureFields: result.existingSignatureFields,
        cryptographic: false as const,
        warnings: result.warnings,
        originalSize: result.originalSize,
      };
    },
    processing: {
      ...localFile,
      notes: [
        "Visual electronic signature only (not certificate-based). Signature images/canvas data stay in browser memory and are never stored or uploaded by Utilora.",
      ],
    },
  });

  const pdfFillForms = define({
    ...base,
    id: "pdf_fill_forms",
    name: "Fill PDF forms",
    slug: "fill-forms",
    description:
      "Detect compatible AcroForm fields, fill text fields, checkboxes, radio buttons, dropdowns and option lists, validate required fields and optionally flatten.",
    topics: ["edit"],
    timeoutMs: 45_000,
    input: withFileSource({
      values: z.string().max(300_000).default("{}"),
      flatten: z.enum(YES_NO).default("no"),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      fieldCount: z.number().int().nonnegative(),
      filledFields: z.array(z.string()).max(500),
      flattened: z.boolean(),
      warnings: z.array(z.string()),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      bytes: exampleFormPdfBytes,
      values: JSON.stringify({
        full_name: "Ada Lovelace",
        subscribe: true,
        plan: "Pro",
      }),
      flatten: "no",
    },
    fields: [
      fileField(),
      field("flatten", "Flatten after filling", "select", YES_NO),
      field("values", "Form values (JSON)"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.fillPdfForm(bytes, input.values, {
        flatten: input.flatten === "yes",
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "filled-form.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        fieldCount: result.fieldCount,
        filledFields: result.filledFields,
        flattened: result.flattened,
        warnings: result.warnings,
        originalSize: result.originalSize,
      };
    },
    processing: {
      ...localFile,
      notes: [
        "Supports static AcroForm fields; dynamic XFA forms are rejected with a clear message.",
      ],
    },
  });

  const pdfFlatten = define({
    ...base,
    id: "pdf_flatten",
    name: "Flatten PDF",
    slug: "flatten",
    description:
      "Flatten supported form fields and annotations into page content while keeping vector text searchable where possible.",
    topics: ["edit"],
    input: withFileSource({
      forms: z.enum(YES_NO).default("yes"),
      annotations: z.enum(YES_NO).default("yes"),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      flattenedForms: z.number().int().nonnegative(),
      flattenedAnnotations: z.number().int().nonnegative(),
      skippedAnnotations: z.number().int().nonnegative(),
      warnings: z.array(z.string()),
      originalSize: z.number().int().nonnegative(),
    }),
    example: { bytes: examplePdfBytes, forms: "yes", annotations: "yes" },
    fields: [
      fileField(),
      field("forms", "Flatten form fields", "select", YES_NO),
      field("annotations", "Flatten annotations", "select", YES_NO),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.flattenPdf(bytes, {
        forms: input.forms === "yes",
        annotations: input.annotations === "yes",
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "flattened.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        flattenedForms: result.flattenedForms,
        flattenedAnnotations: result.flattenedAnnotations,
        skippedAnnotations: result.skippedAnnotations,
        warnings: result.warnings,
        originalSize: result.originalSize,
      };
    },
    processing: {
      ...localFile,
      notes: [
        "Forms are flattened with vector appearances. Annotations with standard appearance streams are drawn into page content; annotations without appearance streams are left untouched and reported.",
      ],
    },
  });

  const pdfRedact = define({
    ...base,
    platforms: localPlatforms,
    environments: localEnvironments,
    id: "pdf_redact",
    name: "Redact PDF",
    slug: "redact",
    description:
      "Permanently remove sensitive content by painting selected regions black and rebuilding a clean image-only PDF with no hidden text, metadata or annotations.",
    topics: ["protect", "edit"],
    timeoutMs: 120_000,
    input: withFileSource({
      regions: z.string().min(2).max(200_000),
      dpi: z.number().int().min(96).max(300).default(150),
      format: z.enum(["png", "jpeg"]).default("png"),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      redactedPages: z.array(z.number().int().positive()).max(500),
      regionCount: z.number().int().positive().max(100),
      rasterized: z.literal(true),
      textLayerPreserved: z.literal(false),
      warnings: z.array(z.string()),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      bytes: examplePdfBytes,
      regions: JSON.stringify([
        { page: 1, x: 0.1, y: 0.1, width: 0.4, height: 0.1 },
      ]),
      dpi: 150,
      format: "png",
    },
    fields: [
      fileField(),
      field("regions", "Redaction regions (JSON)"),
      field("dpi", "Output resolution (DPI)", "number"),
      field("format", "Image format", "select", ["png", "jpeg"]),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.redactPdf(bytes, input.regions, {
        dpi: input.dpi,
        format: input.format,
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "redacted.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        redactedPages: result.redactedPages,
        regionCount: result.regionCount,
        rasterized: true as const,
        textLayerPreserved: false as const,
        warnings: result.warnings,
        originalSize: result.originalSize,
      };
    },
    processing: {
      engine:
        "pdf-engine secure raster reconstruction (PDF.js + Canvas + pdf-lib)",
      workerCompatible: false,
      localOnly: true,
      progress: true,
      complexity: "heavy",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      notes: [
        "Secure reconstruction rasterizes every page with redacted regions painted black and writes a fresh PDF without text, metadata, annotations, forms, attachments or hidden layers.",
        "Output is intentionally not searchable; verify redacted output before external release.",
      ],
    },
  });

  const pdfEditMetadata = define({
    ...base,
    id: "pdf_edit_metadata",
    name: "Edit PDF metadata",
    slug: "edit-metadata",
    description:
      "Edit or clear PDF title, author, subject, keywords, creator, producer and dates locally.",
    topics: ["edit"],
    input: withFileSource({
      title: z.string().max(2000).optional(),
      author: z.string().max(2000).optional(),
      subject: z.string().max(2000).optional(),
      keywords: z.string().max(2000).optional(),
      creator: z.string().max(2000).optional(),
      producer: z.string().max(2000).optional(),
      creationDate: z.string().max(100).optional(),
      modificationDate: z.string().max(100).optional(),
      removeAll: z.enum(YES_NO).default("no"),
    }).refine(
      (value) =>
        value.removeAll === "yes" ||
        [
          value.title,
          value.author,
          value.subject,
          value.keywords,
          value.creator,
          value.producer,
          value.creationDate,
          value.modificationDate,
        ].some((field) => field !== undefined),
      "Enter at least one metadata field or choose to remove all metadata.",
    ),
    output: withOutputFile({
      appliedFields: z.array(z.string()),
      warning: z.string(),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      bytes: examplePdfBytes,
      title: "Updated document title",
      removeAll: "no",
    },
    fields: [
      fileField(),
      field("removeAll", "Remove all metadata", "select", YES_NO),
      field("title", "Title"),
      field("author", "Author"),
      field("subject", "Subject"),
      field("keywords", "Keywords (comma separated)"),
      field("creator", "Creator"),
      field("producer", "Producer"),
      field("creationDate", "Creation date (ISO)"),
      field("modificationDate", "Modification date (ISO)"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.editPdfMetadata(bytes, {
        title: input.title,
        author: input.author,
        subject: input.subject,
        keywords: input.keywords,
        creator: input.creator,
        producer: input.producer,
        creationDate: input.creationDate,
        modificationDate: input.modificationDate,
        removeAll: input.removeAll === "yes",
      });
      ctx.progress(1);
      const file = await emitFile(
        ctx,
        result.bytes,
        "metadata-updated.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        appliedFields: result.appliedFields,
        warning: result.warning,
        originalSize: result.originalSize,
      };
    },
    processing: localFile,
  });

  /* ---------------------------------------------------------------------- */
  /* Group E — Optimize, protect and inspect                                 */
  /* ---------------------------------------------------------------------- */

  const pdfCompress = define({
    ...base,
    platforms: localPlatforms,
    environments: localEnvironments,
    id: "pdf_compress",
    name: "Compress PDF",
    slug: "compress",
    description:
      "Reduce PDF size with genuine image recompression, downsampling, metadata removal and clean rewrite, or opt-in destructive page rasterization.",
    topics: ["compress"],
    timeoutMs: 120_000,
    input: withFileSource({
      preset: z.enum(["low", "balanced", "high", "custom"]).default("balanced"),
      quality: z.number().int().min(10).max(100).default(75),
      maxDimension: z.number().int().min(200).max(10000).default(2000),
      stripMetadata: z.enum(YES_NO).default("no"),
      rasterize: z.enum(YES_NO).default("no"),
      dpi: z.number().int().min(48).max(300).default(120),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      originalSize: z.number().int().nonnegative(),
      resultSize: z.number().int().nonnegative(),
      savedBytes: z.number().int().nonnegative(),
      reduction: z.number(),
      keptOriginal: z.boolean(),
      preset: z.enum(["low", "balanced", "high", "custom"]),
      strategy: z.enum(["image-optimization", "rasterization", "none"]),
      imagesOptimized: z.number().int().nonnegative(),
      imagesResampled: z.number().int().nonnegative(),
      imagesSkipped: z.number().int().nonnegative(),
      rasterized: z.boolean(),
      warnings: z.array(z.string()),
    }),
    example: {
      bytes: examplePdfBytes,
      preset: "balanced",
      quality: 75,
      maxDimension: 2000,
      stripMetadata: "no",
      rasterize: "no",
      dpi: 120,
    },
    fields: [
      fileField(),
      field("preset", "Compression preset", "select", [
        "low",
        "balanced",
        "high",
        "custom",
      ]),
      field("quality", "Image quality (custom)", "number"),
      field("maxDimension", "Max image dimension (px)", "number"),
      field("stripMetadata", "Remove metadata", "select", YES_NO),
      field("rasterize", "Rasterize pages (destructive)", "select", YES_NO),
      field("dpi", "Rasterization DPI", "number"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.compressPdf(bytes, {
        preset: input.preset,
        quality: input.quality,
        maxDimension: input.maxDimension,
        stripMetadata: input.stripMetadata === "yes",
        rasterize: input.rasterize === "yes",
        dpi: input.dpi,
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "compressed.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        size: result.resultSize,
        pageCount: result.pageCount,
        originalSize: result.originalSize,
        resultSize: result.resultSize,
        savedBytes: result.savedBytes,
        reduction: result.reduction,
        keptOriginal: result.keptOriginal,
        preset: result.preset,
        strategy: result.strategy,
        imagesOptimized: result.imagesOptimized,
        imagesResampled: result.imagesResampled,
        imagesSkipped: result.imagesSkipped,
        rasterized: result.rasterized,
        warnings: result.warnings,
      };
    },
    processing: {
      engine:
        "pdf-engine compression (pdf-lib streams + image-engine + PDF.js rasterizer)",
      workerCompatible: false,
      localOnly: true,
      progress: true,
      complexity: "heavy",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      notes: [
        "Default mode recompresses JPEG images and RGB/grayscale Flate images and downsamples oversized images; if the result is not smaller the original bytes are returned.",
        "Rasterizing pages removes selectable text and vector content and is clearly reported as destructive.",
      ],
    },
  });

  const pdfCompressToSize = define({
    ...base,
    platforms: localPlatforms,
    environments: localEnvironments,
    id: "pdf_compress_to_size",
    name: "Compress PDF to target size",
    slug: "compress-to-size",
    description:
      "Iteratively optimize a PDF toward 100 KB, 200 KB, 500 KB, 1 MB, 2 MB, 5 MB or a custom target and report the closest achievable result honestly.",
    topics: ["compress"],
    timeoutMs: 180_000,
    input: withFileSource({
      targetSize: z.number().min(10).max(102400).default(500),
      allowRasterize: z.enum(YES_NO).default("yes"),
      stripMetadata: z.enum(YES_NO).default("yes"),
    }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      targetBytes: z.number().int().positive(),
      originalSize: z.number().int().nonnegative(),
      resultSize: z.number().int().nonnegative(),
      targetMet: z.boolean(),
      keptOriginal: z.boolean(),
      strategyUsed: z.enum(["image-optimization", "rasterization", "none"]),
      rasterized: z.boolean(),
      attempts: z.array(
        z.object({
          strategy: z.enum(["image-optimization", "rasterization"]),
          quality: z.number(),
          maxDimension: z.number().optional(),
          dpi: z.number().optional(),
          size: z.number().int().nonnegative(),
        }),
      ),
      warnings: z.array(z.string()),
    }),
    example: {
      bytes: examplePdfBytes,
      targetSize: 500,
      allowRasterize: "yes",
      stripMetadata: "yes",
    },
    fields: [
      fileField(),
      field("targetSize", "Target size (KB)", "number"),
      field("allowRasterize", "Allow page rasterization", "select", YES_NO),
      field("stripMetadata", "Remove metadata", "select", YES_NO),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.compressPdfToTargetSize(bytes, {
        targetBytes: Math.round(input.targetSize * 1024),
        allowRasterize: input.allowRasterize === "yes",
        stripMetadata: input.stripMetadata === "yes",
        progress: ctx.progress,
      });
      const file = await emitFile(
        ctx,
        result.bytes,
        "compressed-to-target.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        size: result.resultSize,
        pageCount: result.pageCount,
        targetBytes: result.targetBytes,
        originalSize: result.originalSize,
        resultSize: result.resultSize,
        targetMet: result.targetMet,
        keptOriginal: result.keptOriginal,
        strategyUsed: result.strategyUsed,
        rasterized: result.rasterized,
        attempts: result.attempts,
        warnings: result.warnings,
      };
    },
    processing: {
      engine:
        "pdf-engine bounded target-size optimizer (pdf-lib streams + image-engine + PDF.js rasterizer)",
      workerCompatible: false,
      localOnly: true,
      progress: true,
      complexity: "heavy",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      notes: [
        "Runs a bounded number of optimization attempts (maximum 10) and never loops indefinitely.",
        "If the target cannot be reached without unacceptable quality loss, the closest result is returned with targetMet=false and an explanation.",
      ],
    },
  });

  const pdfProtect = define({
    ...base,
    id: "pdf_protect",
    name: "Protect PDF",
    slug: "protect",
    description:
      "Encrypt a PDF with AES-256 or AES-128, user and owner passwords and configurable printing, copying, editing and accessibility permissions.",
    topics: ["protect"],
    input: withFileSource({
      userPassword: z.string().max(128).default(""),
      ownerPassword: z.string().max(128).default(""),
      algorithm: z.enum(["AES-256", "AES-128"]).default("AES-256"),
      printing: z
        .enum(["highResolution", "lowResolution", "none"])
        .default("highResolution"),
      allowCopying: z.enum(YES_NO).default("no"),
      allowModifying: z.enum(YES_NO).default("no"),
      allowAnnotating: z.enum(YES_NO).default("no"),
      allowFillingForms: z.enum(YES_NO).default("yes"),
      allowAccessibility: z.enum(YES_NO).default("yes"),
      allowAssembly: z.enum(YES_NO).default("no"),
    }).refine(
      (value) => Boolean(value.userPassword) || Boolean(value.ownerPassword),
      "Enter a user password, an owner password or both.",
    ),
    output: withOutputFile({
      algorithm: z.enum(["AES-256", "AES-128"]),
      permissions: z.object({
        printing: z.enum(["highResolution", "lowResolution", "none"]),
        copying: z.boolean(),
        modifying: z.boolean(),
        annotating: z.boolean(),
        fillingForms: z.boolean(),
        contentAccessibility: z.boolean(),
        documentAssembly: z.boolean(),
      }),
      hasUserPassword: z.boolean(),
      hasOwnerPassword: z.boolean(),
      warning: z.string(),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      bytes: examplePdfBytes,
      userPassword: "example-user-password",
      ownerPassword: "example-owner-password",
      algorithm: "AES-256",
      printing: "highResolution",
      allowCopying: "no",
      allowModifying: "no",
      allowAnnotating: "no",
      allowFillingForms: "yes",
      allowAccessibility: "yes",
      allowAssembly: "no",
    },
    fields: [
      fileField(),
      field("algorithm", "Encryption", "select", ["AES-256", "AES-128"]),
      field("userPassword", "User password (to open)"),
      field("ownerPassword", "Owner password (full access)"),
      field("printing", "Printing", "select", [
        "highResolution",
        "lowResolution",
        "none",
      ]),
      field("allowCopying", "Allow copying text/graphics", "select", YES_NO),
      field("allowModifying", "Allow modifying content", "select", YES_NO),
      field("allowAnnotating", "Allow annotations", "select", YES_NO),
      field("allowFillingForms", "Allow form filling", "select", YES_NO),
      field(
        "allowAccessibility",
        "Allow accessibility extraction",
        "select",
        YES_NO,
      ),
      field("allowAssembly", "Allow page assembly", "select", YES_NO),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.protectPdf(bytes, {
        userPassword: input.userPassword,
        ownerPassword: input.ownerPassword,
        algorithm: input.algorithm,
        printing: input.printing,
        copying: input.allowCopying === "yes",
        modifying: input.allowModifying === "yes",
        annotating: input.allowAnnotating === "yes",
        fillingForms: input.allowFillingForms === "yes",
        contentAccessibility: input.allowAccessibility === "yes",
        documentAssembly: input.allowAssembly === "yes",
      });
      ctx.progress(1);
      const file = await emitFile(
        ctx,
        result.bytes,
        "protected.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        algorithm: result.algorithm,
        permissions: result.permissions,
        hasUserPassword: result.hasUserPassword,
        hasOwnerPassword: result.hasOwnerPassword,
        warning: result.warning,
        originalSize: result.originalSize,
      };
    },
    processing: {
      ...localFile,
      notes: [
        "Uses the PDF standard security handler with AES-256 (default) or AES-128. Passwords are never logged, persisted or sent to analytics.",
        "Owner passwords cannot be recovered; keep them safe.",
      ],
    },
  });

  const pdfUnlock = define({
    ...base,
    id: "pdf_unlock",
    name: "Unlock PDF",
    slug: "unlock",
    description:
      "Remove supported PDF password protection and encryption using the authorized password. No cracking or bypassing.",
    topics: ["protect"],
    input: withFileSource({ password: z.string().min(1).max(128) }),
    output: withOutputFile({
      pageCount: z.number().int().positive().max(500),
      wasProtected: z.boolean(),
      originalSize: z.number().int().nonnegative(),
    }),
    example: { bytes: exampleEncryptedPdfBytes, password: "example-password" },
    fields: [
      fileField("Protected PDF"),
      field("password", "Authorized password"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.unlockPdf(bytes, {
        password: input.password,
      });
      ctx.progress(1);
      const file = await emitFile(
        ctx,
        result.bytes,
        "unlocked.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        pageCount: result.pageCount,
        wasProtected: result.wasProtected,
        originalSize: result.originalSize,
      };
    },
    processing: {
      ...localFile,
      notes: [
        "Requires the authorized password. Wrong passwords fail; cracking, brute force and password bypass are intentionally not implemented.",
        "Password-protected inputs bypass front-end structure checks and are validated by the encryption handler.",
      ],
    },
  });

  const pdfOcr = define({
    ...base,
    platforms: localPlatforms,
    environments: localEnvironments,
    id: "pdf_ocr",
    name: "OCR PDF",
    slug: "ocr",
    description:
      "Recognize text in scanned PDF pages with local Tesseract OCR and create a searchable PDF with an invisible text layer plus extracted text.",
    topics: ["extract", "convert"],
    timeoutMs: 180_000,
    maxOutputBytes: 40_000_000,
    input: withFileSource({
      pages: z.string().min(1).max(300).default("all"),
      language: z.enum(["eng"]).default("eng"),
      output: z.enum(["searchable-pdf", "text"]).default("searchable-pdf"),
      dpi: z.number().int().min(120).max(300).default(200),
      preprocess: z
        .enum(["grayscale", "high-contrast", "none"])
        .default("grayscale"),
    }),
    output: withOptionalOutputFile({
      text: z.string().max(12_000_000),
      pageCount: z.number().int().positive().max(500),
      processedPages: z.array(z.number().int().positive()).max(50),
      pages: z.array(
        z.object({
          page: z.number().int().positive(),
          confidence: z.number(),
          wordCount: z.number().int().nonnegative(),
        }),
      ),
      language: z.enum(["eng"]),
      averageConfidence: z.number(),
      wordCount: z.number().int().nonnegative(),
      searchable: z.boolean(),
      warnings: z.array(z.string()),
    }),
    example: {
      bytes: examplePdfBytes,
      pages: "1",
      language: "eng",
      output: "searchable-pdf",
      dpi: 200,
      preprocess: "grayscale",
    },
    fields: [
      fileField("Scanned PDF"),
      field("pages", "Pages to OCR"),
      field("language", "OCR language", "select", ["eng"]),
      field("output", "Output", "select", ["searchable-pdf", "text"]),
      field("dpi", "Render resolution (DPI)", "number"),
      field("preprocess", "Image preprocessing", "select", [
        "grayscale",
        "high-contrast",
        "none",
      ]),
    ],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.ocrPdf(bytes, {
        pages: input.pages,
        language: input.language,
        output: input.output,
        dpi: input.dpi,
        preprocess: input.preprocess,
        progress: ctx.progress,
        signal: ctx.signal,
      });
      const baseResult = {
        text: result.text,
        pageCount: result.pageCount,
        processedPages: result.processedPages,
        pages: result.pages.map((page) => ({
          page: page.page,
          confidence: page.confidence,
          wordCount: page.wordCount,
        })),
        language: result.language,
        averageConfidence: result.averageConfidence,
        wordCount: result.wordCount,
        searchable: result.searchable,
        warnings: result.warnings,
      };
      if (result.pdfBytes) {
        const file = await emitFile(
          ctx,
          result.pdfBytes,
          "ocr-searchable.pdf",
          "application/pdf",
          "pdf",
        );
        return { ...file, ...baseResult };
      }
      return baseResult;
    },
    processing: {
      engine: "pdf-engine OCR (PDF.js + Tesseract.js + pdf-lib)",
      workerCompatible: false,
      localOnly: true,
      progress: true,
      complexity: "heavy",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      notes: [
        "English (eng) is the only installed and tested OCR model in this build; additional tessdata_fast models can be added to /ocr and registered in OCR_LANGUAGES.",
        "OCR models and WASM load lazily from same-origin /ocr assets; documents and images never leave the browser.",
      ],
    },
  });

  const pdfRepair = define({
    ...base,
    id: "pdf_repair",
    name: "Repair PDF",
    slug: "repair",
    description:
      "Recover supported damaged PDFs with broken cross-reference tables, missing EOF markers or leading junk, and validate the recovered copy.",
    topics: ["inspect", "edit"],
    input: withFileSource({}),
    output: withOutputFile({
      recovered: z.literal(true),
      pageCount: z.number().int().positive().max(500),
      recoveredPages: z.number().int().positive().max(500),
      repairs: z.array(z.string()),
      warnings: z.array(z.string()),
      originalSize: z.number().int().nonnegative(),
    }),
    example: { bytes: examplePdfBytes },
    fields: [fileField("Damaged PDF")],
    execute: async (input, ctx) => {
      const bytes = await readBytes(input, ctx);
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.repairPdf(bytes, { progress: ctx.progress });
      const file = await emitFile(
        ctx,
        result.bytes,
        "repaired.pdf",
        "application/pdf",
        "pdf",
      );
      return {
        ...file,
        recovered: true as const,
        pageCount: result.pageCount,
        recoveredPages: result.recoveredPages,
        repairs: result.repairs,
        warnings: result.warnings,
        originalSize: result.originalSize,
      };
    },
    processing: {
      engine: "pdf-engine repair (pdf-lib recovery parser)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "medium",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      notes: [
        "Recovers supported structural damage by parsing readable objects and rebuilding a clean document. It never modifies the original file and cannot recover every corrupted PDF.",
      ],
    },
  });

  const pdfCompare = define({
    ...base,
    platforms: localPlatforms,
    environments: localEnvironments,
    id: "pdf_compare",
    name: "Compare PDF documents",
    slug: "compare",
    description:
      "Compare two PDFs by metadata, page counts, extracted text and visual page differences, with changed pages and an exportable diff report ZIP.",
    topics: ["inspect"],
    timeoutMs: 150_000,
    input: z.object({
      files: z
        .array(multiFileItem)
        .length(2, "Choose exactly two PDFs to compare."),
      compareText: z.enum(YES_NO).default("yes"),
      compareVisual: z.enum(YES_NO).default("yes"),
      dpi: z.number().int().min(48).max(150).default(72),
      threshold: z.number().int().min(4).max(255).default(24),
    }),
    output: withOutputFile({
      pageCountA: z.number().int().positive().max(500),
      pageCountB: z.number().int().positive().max(500),
      pageCountEqual: z.boolean(),
      metadata: z.array(
        z.object({
          field: z.string(),
          a: z.string().nullable(),
          b: z.string().nullable(),
          changed: z.boolean(),
        }),
      ),
      metadataChanged: z.array(z.string()),
      pages: z.array(
        z.object({
          page: z.number().int().positive(),
          inA: z.boolean(),
          inB: z.boolean(),
          textEqual: z.boolean().nullable(),
          visualDifference: z.number().nullable(),
          addedLines: z.array(z.string()).max(200),
          removedLines: z.array(z.string()).max(200),
          widthA: z.number().nullable(),
          heightA: z.number().nullable(),
          widthB: z.number().nullable(),
          heightB: z.number().nullable(),
          dimensionsDiffer: z.boolean(),
        }),
      ),
      changedPages: z.array(z.number().int().positive()),
      addedPages: z.array(z.number().int().positive()),
      removedPages: z.array(z.number().int().positive()),
      textDifferentPages: z.array(z.number().int().positive()),
      visuallyDifferentPages: z.array(z.number().int().positive()),
      identicalText: z.boolean(),
      identicalVisual: z.boolean(),
      visualUnavailable: z.boolean(),
      diffImagesIncluded: z.number().int().nonnegative(),
      warnings: z.array(z.string()),
    }),
    example: {
      files: [
        { name: "original.pdf", bytes: examplePdfBytes },
        { name: "revised.pdf", bytes: examplePdfBytes },
      ],
      compareText: "yes",
      compareVisual: "yes",
      dpi: 72,
      threshold: 24,
    },
    fields: [
      field("files", "Two PDFs to compare (A then B)", "file"),
      field("compareText", "Compare extracted text", "select", YES_NO),
      field("compareVisual", "Compare rendered pages", "select", YES_NO),
      field("dpi", "Visual comparison DPI", "number"),
      field("threshold", "Pixel difference threshold", "number"),
    ],
    execute: async (input, ctx) => {
      const files = await readFileList(input.files, ctx);
      if (files.length !== 2)
        throw toolError("INVALID_INPUT", "Choose exactly two PDFs to compare.");
      const engine = await import("@utilora/pdf-engine");
      const result = await engine.comparePdfs(
        files[0]!.bytes,
        files[1]!.bytes,
        {
          compareText: input.compareText === "yes",
          compareVisual: input.compareVisual === "yes",
          dpi: input.dpi,
          threshold: input.threshold,
          progress: percents(ctx.progress, 0, 0.85),
          signal: ctx.signal,
        },
      );
      const reportFiles = [
        {
          name: "report.txt",
          bytes: new TextEncoder().encode(result.reportText),
        },
        {
          name: "comparison.json",
          bytes: new TextEncoder().encode(
            JSON.stringify(
              {
                pageCountA: result.pageCountA,
                pageCountB: result.pageCountB,
                metadata: result.metadata,
                changedPages: result.changedPages,
                addedPages: result.addedPages,
                removedPages: result.removedPages,
                pages: result.pages,
                warnings: result.warnings,
              },
              null,
              2,
            ),
          ),
        },
        ...result.diffImages.map((image) => ({
          name: `diff-page-${image.page}.png`,
          bytes: image.bytes,
        })),
      ];
      const file = await emitZip(ctx, reportFiles, "pdf-comparison-report.zip");
      ctx.progress(1);
      return {
        ...file,
        pageCountA: result.pageCountA,
        pageCountB: result.pageCountB,
        pageCountEqual: result.pageCountEqual,
        metadata: result.metadata,
        metadataChanged: result.metadataChanged,
        pages: result.pages,
        changedPages: result.changedPages,
        addedPages: result.addedPages,
        removedPages: result.removedPages,
        textDifferentPages: result.textDifferentPages,
        visuallyDifferentPages: result.visuallyDifferentPages,
        identicalText: result.identicalText,
        identicalVisual: result.identicalVisual,
        visualUnavailable: result.visualUnavailable,
        diffImagesIncluded: result.diffImages.length,
        warnings: result.warnings,
      };
    },
    processing: {
      engine: "pdf-engine comparison (pdf-lib + PDF.js + image-engine)",
      workerCompatible: false,
      localOnly: true,
      progress: true,
      complexity: "heavy",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      notes: [
        "Text comparison uses extracted text; visual comparison renders pages at low resolution and reports pixel differences. Similar renders do not prove semantic equivalence.",
      ],
    },
  });

  return [
    pdfInspector,
    pdfPageExtractor,
    pdfPageRotator,
    pdfMerge,
    pdfSplit,
    pdfDeletePages,
    pdfReorderPages,
    pdfReversePages,
    pdfDuplicatePages,
    pdfInsertPages,
    pdfCrop,
    pdfResize,
    pdfOrganize,
    pdfJpgToPdf,
    pdfPngToPdf,
    pdfWebpToPdf,
    pdfTiffToPdf,
    pdfSvgToPdf,
    pdfImagesToPdf,
    pdfTextToPdf,
    pdfHtmlToPdf,
    pdfToJpg,
    pdfToPng,
    pdfToWebp,
    pdfToText,
    pdfToWord,
    pdfToExcel,
    pdfToPowerPoint,
    pdfExtractImages,
    pdfEdit,
    pdfAddPageNumbers,
    pdfAddWatermark,
    pdfAddHeaderFooter,
    pdfAnnotate,
    pdfSign,
    pdfFillForms,
    pdfFlatten,
    pdfRedact,
    pdfEditMetadata,
    pdfCompress,
    pdfCompressToSize,
    pdfProtect,
    pdfUnlock,
    pdfOcr,
    pdfRepair,
    pdfCompare,
  ] as const;
}
