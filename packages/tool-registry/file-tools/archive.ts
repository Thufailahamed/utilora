/**
 * Phase 5 file tools, group A: archive and compression utilities.
 *
 * Existing tools archive_zip_creator and archive_zip_inspector live in the
 * canonical registry index; this module adds extraction, GZIP, TAR and TAR.GZ.
 */
import { z } from "../zod-setup.ts";
import {
  exampleTarBytes,
  exampleTarGzBytes,
  exampleZipBytes,
} from "../fixtures.ts";
import {
  emitToolFile,
  field,
  fileBytesSchema,
  multiFileItem,
  readToolBytes,
  readToolFileList,
  safeOutName,
  withFileSource,
  withOutputFile,
  type FileDefineFn,
} from "./helpers.ts";

const PLATFORMS = [
  "web",
  "api",
  "remote-mcp",
  "local-mcp",
  "cli",
  "sdk",
] as const;
const ENVIRONMENTS = ["browser", "node", "worker"] as const;

const extractedFileSchema = z.object({
  name: z.string(),
  safeName: z.string(),
  mime: z.string(),
  format: z.string(),
  size: z.number().int().nonnegative(),
  checksum: z.string().max(128),
  bytes: fileBytesSchema.optional(),
});

const extractionOutput = z.object({
  files: z.array(extractedFileSchema).max(200),
  entryCount: z.number().int().nonnegative(),
  extractedCount: z.number().int().nonnegative(),
  totalSize: z.number().int().nonnegative(),
  skipped: z.array(z.string()).max(200),
});

export function createArchiveTools(define: FileDefineFn) {
  const zipExtractor = define({
    id: "archive_zip_extractor",
    name: "ZIP archive extractor",
    slug: "extract-zip",
    category: "files",
    description:
      "Safely extract ZIP entries with path-traversal, bomb and entry-count protection, returning each file for download.",
    topics: ["extract", "compress"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    timeoutMs: 30_000,
    maxInputBytes: 16 * 1024 * 1024,
    maxOutputBytes: 16 * 1024 * 1024,
    input: withFileSource({
      selected: z.array(z.string().max(240)).max(200).optional(),
      allowNested: z.boolean().default(false),
    }),
    output: extractionOutput,
    example: { bytes: exampleZipBytes },
    fields: [
      field("bytes", "ZIP archive", "file"),
      field("selected", "Selected entry names (optional)"),
      field("allowNested", "Allow nested archives", "boolean"),
    ],
    execute: async (input, ctx) => {
      const engine = await import("@utilora/archive-engine");
      const bytes = await readToolBytes(input, ctx);
      ctx.progress(0.2);
      const result = engine.extractZip(bytes, {
        allowNestedArchives: input.allowNested,
        maxExtractedFiles: 200,
      });
      ctx.progress(0.8);
      const selected = input.selected
        ? new Set(input.selected.map((name) => name.replace(/\\/g, "/")))
        : null;
      const files = result.files.filter(
        (file) => !selected || selected.has(file.name),
      );
      return {
        files: files.map((file) => ({
          name: file.name,
          safeName: file.safeName,
          mime: file.mime,
          format: file.format,
          size: file.size,
          checksum: file.checksum,
          bytes: Array.from(file.bytes),
        })),
        entryCount: result.inspection.entryCount,
        extractedCount: files.length,
        totalSize: files.reduce((sum, file) => sum + file.size, 0),
        skipped: result.skipped,
      };
    },
    processing: {
      engine: "archive-engine (fflate)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
    },
  });

  const gzipCompressor = define({
    id: "gzip_compressor",
    name: "GZIP compressor",
    slug: "gzip-compress",
    category: "files",
    description:
      "Compress any file into a GZIP stream (not a multi-file archive) with a configurable level.",
    topics: ["compress"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    timeoutMs: 30_000,
    maxInputBytes: 16 * 1024 * 1024,
    maxOutputBytes: 16 * 1024 * 1024,
    input: withFileSource({
      level: z.number().int().min(0).max(9).default(6),
      outputName: z.string().max(120).optional(),
    }),
    output: withOutputFile({
      originalSize: z.number().int().nonnegative(),
      compressedSize: z.number().int().nonnegative(),
      reduction: z.number(),
    }),
    example: { bytes: Array.from(new TextEncoder().encode("Hello Utilora")) },
    fields: [
      field("bytes", "File", "file"),
      field("level", "Compression level (0–9)", "number"),
      field("outputName", "Output name"),
    ],
    execute: async (input, ctx) => {
      const engine = await import("@utilora/archive-engine");
      const bytes = await readToolBytes(input, ctx);
      ctx.progress(0.3);
      const result = engine.gzipBytes(
        bytes,
        input.level as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9,
      );
      const stored = await emitToolFile(
        ctx,
        result.bytes,
        safeOutName(input.outputName, "archive", "gz"),
        "application/gzip",
        "gz",
      );
      return {
        ...stored,
        originalSize: result.originalSize,
        compressedSize: result.compressedSize,
        reduction: result.reduction,
      };
    },
    processing: {
      engine: "archive-engine (fflate)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
    },
  });

  const gzipDecompressor = define({
    id: "gzip_decompressor",
    name: "GZIP decompressor",
    slug: "gzip-decompress",
    category: "files",
    description:
      "Decompress a GZIP stream back to its original bytes with declared-size preflight and a hard ceiling.",
    topics: ["extract", "compress"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    timeoutMs: 30_000,
    maxInputBytes: 16 * 1024 * 1024,
    maxOutputBytes: 16 * 1024 * 1024,
    input: withFileSource({ outputName: z.string().max(120).optional() }),
    output: withOutputFile({
      originalSize: z.number().int().nonnegative(),
      compressedSize: z.number().int().nonnegative(),
    }),
    example: { bytes: exampleTarGzBytes },
    fields: [
      field("bytes", "GZIP file", "file"),
      field("outputName", "Output name"),
    ],
    execute: async (input, ctx) => {
      const engine = await import("@utilora/archive-engine");
      const bytes = await readToolBytes(input, ctx);
      ctx.progress(0.3);
      const result = engine.gunzipBytes(bytes, { maxBytes: 16 * 1024 * 1024 });
      const stored = await emitToolFile(
        ctx,
        result.bytes,
        safeOutName(input.outputName, "decompressed", "bin"),
        "application/octet-stream",
        "bin",
      );
      return {
        ...stored,
        originalSize: result.originalSize,
        compressedSize: result.compressedSize,
      };
    },
    processing: {
      engine: "archive-engine (fflate)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
    },
  });

  const tarCreator = define({
    id: "tar_creator",
    name: "TAR archive creator",
    slug: "tar-create",
    category: "files",
    description:
      "Package files into an uncompressed USTAR archive (TAR is not compressed by itself).",
    topics: ["compress", "organize"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    timeoutMs: 30_000,
    maxInputBytes: 16 * 1024 * 1024 + 500_000,
    maxOutputBytes: 16 * 1024 * 1024,
    input: z.object({
      files: z.array(multiFileItem).min(1).max(20),
      outputName: z.string().max(120).optional(),
    }),
    output: withOutputFile({
      entryCount: z.number().int().positive().max(20),
      originalSize: z.number().int().nonnegative(),
    }),
    example: {
      files: [
        {
          name: "hello.txt",
          bytes: Array.from(new TextEncoder().encode("hello")),
        },
      ],
    },
    fields: [
      field("files", "Files to archive", "file"),
      field("outputName", "Output name"),
    ],
    execute: async (input, ctx) => {
      const engine = await import("@utilora/archive-engine");
      const files = await readToolFileList(input.files, ctx);
      const result = engine.createTar(files);
      const stored = await emitToolFile(
        ctx,
        result.bytes,
        safeOutName(input.outputName, "archive", "tar"),
        "application/x-tar",
        "tar",
      );
      return {
        ...stored,
        entryCount: result.entryCount,
        originalSize: result.originalSize,
      };
    },
    processing: {
      engine: "archive-engine (USTAR)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      batch: true,
    },
  });

  const tarExtractor = define({
    id: "tar_extractor",
    name: "TAR archive extractor",
    slug: "tar-extract",
    category: "files",
    description:
      "Safely extract USTAR entries after validating checksums, bounds, paths and size limits.",
    topics: ["extract", "compress"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    timeoutMs: 30_000,
    maxInputBytes: 16 * 1024 * 1024,
    maxOutputBytes: 16 * 1024 * 1024,
    input: withFileSource({
      selected: z.array(z.string().max(240)).max(200).optional(),
    }),
    output: extractionOutput,
    example: { bytes: exampleTarBytes },
    fields: [
      field("bytes", "TAR archive", "file"),
      field("selected", "Selected entry names (optional)"),
    ],
    execute: async (input, ctx) => {
      const engine = await import("@utilora/archive-engine");
      const bytes = await readToolBytes(input, ctx);
      ctx.progress(0.2);
      const result = engine.extractTar(bytes, {
        selected: input.selected,
        maxExtractedFiles: 200,
      });
      ctx.progress(0.8);
      return {
        files: result.files.map((file) => ({
          name: file.name,
          safeName: file.safeName,
          mime: file.mime,
          format: file.format,
          size: file.size,
          checksum: file.checksum,
          bytes: Array.from(file.bytes),
        })),
        entryCount: result.inspection.entryCount,
        extractedCount: result.files.length,
        totalSize: result.files.reduce((sum, file) => sum + file.size, 0),
        skipped: result.skipped,
      };
    },
    processing: {
      engine: "archive-engine (USTAR)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
    },
  });

  const tarGzCreator = define({
    id: "targz_creator",
    name: "TAR.GZ archive creator",
    slug: "targz-create",
    category: "files",
    description:
      "Package files into a TAR archive and compress it as GZIP (.tar.gz / .tgz).",
    topics: ["compress", "organize"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    timeoutMs: 30_000,
    maxInputBytes: 16 * 1024 * 1024 + 500_000,
    maxOutputBytes: 16 * 1024 * 1024,
    input: z.object({
      files: z.array(multiFileItem).min(1).max(20),
      level: z.number().int().min(0).max(9).default(6),
      outputName: z.string().max(120).optional(),
    }),
    output: withOutputFile({
      entryCount: z.number().int().positive().max(20),
      originalSize: z.number().int().nonnegative(),
      tarSize: z.number().int().nonnegative(),
      compressedSize: z.number().int().nonnegative(),
    }),
    example: {
      files: [
        {
          name: "hello.txt",
          bytes: Array.from(new TextEncoder().encode("hello")),
        },
      ],
    },
    fields: [
      field("files", "Files to archive", "file"),
      field("level", "Compression level (0–9)", "number"),
      field("outputName", "Output name"),
    ],
    execute: async (input, ctx) => {
      const engine = await import("@utilora/archive-engine");
      const files = await readToolFileList(input.files, ctx);
      const result = engine.createTarGz(files, {
        level: input.level as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9,
      });
      const stored = await emitToolFile(
        ctx,
        result.bytes,
        safeOutName(input.outputName, "archive", "tar.gz"),
        "application/gzip",
        "targz",
      );
      return {
        ...stored,
        entryCount: result.entryCount,
        originalSize: result.originalSize,
        tarSize: result.tarSize,
        compressedSize: result.compressedSize,
      };
    },
    processing: {
      engine: "archive-engine (USTAR + fflate)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      batch: true,
    },
  });

  const tarGzExtractor = define({
    id: "targz_extractor",
    name: "TAR.GZ archive extractor",
    slug: "targz-extract",
    category: "files",
    description:
      "Decompress and safely extract a .tar.gz archive with the same checksum, path and bomb protections as TAR.",
    topics: ["extract", "compress"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    timeoutMs: 30_000,
    maxInputBytes: 16 * 1024 * 1024,
    maxOutputBytes: 16 * 1024 * 1024,
    input: withFileSource({
      selected: z.array(z.string().max(240)).max(200).optional(),
    }),
    output: extractionOutput.extend({
      compressedSize: z.number().int().nonnegative(),
      tarSize: z.number().int().nonnegative(),
    }),
    example: { bytes: exampleTarGzBytes },
    fields: [
      field("bytes", "TAR.GZ archive", "file"),
      field("selected", "Selected entry names (optional)"),
    ],
    execute: async (input, ctx) => {
      const engine = await import("@utilora/archive-engine");
      const bytes = await readToolBytes(input, ctx);
      ctx.progress(0.2);
      const result = engine.extractTarGz(bytes, {
        selected: input.selected,
        maxExtractedFiles: 200,
      });
      ctx.progress(0.8);
      return {
        files: result.files.map((file) => ({
          name: file.name,
          safeName: file.safeName,
          mime: file.mime,
          format: file.format,
          size: file.size,
          checksum: file.checksum,
          bytes: Array.from(file.bytes),
        })),
        entryCount: result.inspection.entryCount,
        extractedCount: result.files.length,
        totalSize: result.files.reduce((sum, file) => sum + file.size, 0),
        skipped: result.skipped,
        compressedSize: result.compressedSize,
        tarSize: result.tarSize,
      };
    },
    processing: {
      engine: "archive-engine (USTAR + fflate)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
    },
  });

  return [
    zipExtractor,
    gzipCompressor,
    gzipDecompressor,
    tarCreator,
    tarExtractor,
    tarGzCreator,
    tarGzExtractor,
  ] as const;
}
