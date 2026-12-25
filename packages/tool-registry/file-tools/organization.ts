/**
 * Phase 5 file tools, group C: organization, renaming, splitting and joining.
 *
 * Renaming tools only produce a validated plan. bulk_file_renamer can also
 * emit a ZIP bundle of renamed copies; no file on disk is ever modified.
 */
import { z } from "../zod-setup.ts";
import {
  emitToolFile,
  field,
  fileBytesSchema,
  fileIdSchema,
  multiFileItem,
  readToolBytes,
  readToolFileList,
  withFileSource,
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

const CASE_MODES = [
  "none",
  "lower",
  "upper",
  "title",
  "sentence",
  "snake",
  "kebab",
  "camel",
  "pascal",
] as const;

const planEntrySchema = z.object({
  original: z.string(),
  proposed: z.string(),
  status: z.enum(["ok", "unchanged", "conflict", "invalid", "too-long"]),
  issues: z.array(z.string()).max(10),
  size: z.number().int().nonnegative(),
});

const planOutput = z.object({
  entries: z.array(planEntrySchema).max(20),
  changed: z.number().int().nonnegative(),
  conflicts: z.number().int().nonnegative(),
  invalid: z.number().int().nonnegative(),
});

const RESERVED = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i;
const INVALID_CHARS = /[<>:"/\\|?*\u0000-\u001f]/;

type Planned = {
  original: string;
  proposed: string;
  status: "ok" | "unchanged" | "conflict" | "invalid" | "too-long";
  issues: string[];
  size: number;
};

/** Validate proposed names against each other and platform rules. */
function validatePlan(
  items: { original: string; proposed: string; size: number }[],
): { entries: Planned[]; changed: number; conflicts: number; invalid: number } {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = item.proposed.toLowerCase();
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const entries = items.map((item): Planned => {
    const issues: string[] = [];
    let status: Planned["status"] = "ok";
    if (item.proposed === item.original) status = "unchanged";
    if (!item.proposed.trim()) {
      issues.push("The name would be empty.");
      status = "invalid";
    }
    if (INVALID_CHARS.test(item.proposed)) {
      issues.push('Contains an invalid character (< > : " / \\ | ? *).');
      status = "invalid";
    }
    if (RESERVED.test(item.proposed)) {
      issues.push("Reserved device name on Windows.");
      status = "invalid";
    }
    if (/^[. ]|[. ]$/.test(item.proposed)) {
      issues.push("Names cannot start or end with a dot or space.");
      status = "invalid";
    }
    if (item.proposed.length > 255) {
      issues.push("Longer than 255 characters.");
      status = "too-long";
    }
    if ((counts.get(item.proposed.toLowerCase()) ?? 0) > 1) {
      issues.push("Another file would get the same name.");
      status = "conflict";
    }
    return { ...item, status, issues };
  });
  return {
    entries,
    changed: entries.filter((entry) => entry.status === "ok").length,
    conflicts: entries.filter((entry) => entry.status === "conflict").length,
    invalid: entries.filter(
      (entry) => entry.status === "invalid" || entry.status === "too-long",
    ).length,
  };
}

function splitName(name: string): { stem: string; extension: string } {
  const dot = name.lastIndexOf(".");
  if (dot <= 0 || dot === name.length - 1) return { stem: name, extension: "" };
  return { stem: name.slice(0, dot), extension: name.slice(dot + 1) };
}

export function createOrganizationTools(define: FileDefineFn) {
  const bulkRenamer = define({
    id: "bulk_file_renamer",
    name: "Bulk file renamer",
    slug: "bulk-rename",
    category: "files",
    description:
      "Preview and validate batch renames with find/replace, prefixes, suffixes, numbering, case and templates, then download renamed copies as a ZIP.",
    topics: ["organize"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    timeoutMs: 30_000,
    maxInputBytes: 16 * 1024 * 1024 * 4,
    maxOutputBytes: 16 * 1024 * 1024 * 4,
    input: z.object({
      files: z.array(multiFileItem).min(1).max(20),
      find: z.string().max(255).default(""),
      replace: z.string().max(255).default(""),
      prefix: z.string().max(120).default(""),
      suffix: z.string().max(120).default(""),
      caseMode: z.enum(CASE_MODES).default("none"),
      whitespace: z.enum(["keep", "-", "_", " "]).default("keep"),
      numbering: z.boolean().default(false),
      start: z.number().int().min(0).max(1_000_000).default(1),
      padding: z.number().int().min(1).max(8).default(2),
      newExtension: z.string().max(16).default(""),
      template: z.string().max(200).default(""),
      bundle: z.boolean().default(true),
    }),
    output: planOutput.extend({
      fileId: fileIdSchema.optional(),
      bytes: fileBytesSchema.optional(),
      filename: z.string().optional(),
      mime: z.string().optional(),
      format: z.string().optional(),
      size: z.number().int().nonnegative().optional(),
      bundleCreated: z.boolean(),
    }),
    example: {
      files: [
        {
          name: "IMG 001.JPG",
          bytes: Array.from(new TextEncoder().encode("a")),
        },
        {
          name: "IMG 002.JPG",
          bytes: Array.from(new TextEncoder().encode("b")),
        },
      ],
      find: "IMG",
      replace: "photo",
      whitespace: "-",
      caseMode: "lower",
    },
    fields: [
      field("files", "Files", "file"),
      field("find", "Find"),
      field("replace", "Replace"),
      field("prefix", "Prefix"),
      field("suffix", "Suffix"),
      field("caseMode", "Case", "select", CASE_MODES),
      field("whitespace", "Whitespace", "select", ["keep", "-", "_", " "]),
      field("numbering", "Add numbering", "boolean"),
      field("start", "Start number", "number"),
      field("padding", "Number padding", "number"),
      field("newExtension", "New extension (optional)"),
      field("template", "Template ({name} {ext} {index})"),
      field("bundle", "Create a ZIP of renamed copies", "boolean"),
    ],
    execute: async (input, ctx) => {
      const files = await readToolFileList(input.files, ctx);
      const textEngine = await import("@utilora/text-engine");
      const items = files.map((file, index) => {
        const { stem, extension } = splitName(file.name);
        let base = input.template
          ? input.template
              .replaceAll("{name}", stem)
              .replaceAll("{ext}", extension)
              .replaceAll(
                "{index}",
                String(input.start + index).padStart(input.padding, "0"),
              )
          : stem;
        if (!input.template) {
          if (input.find) base = base.split(input.find).join(input.replace);
          if (input.whitespace !== "keep")
            base = base.replace(/\s+/g, input.whitespace);
          if (input.caseMode !== "none")
            base = textEngine.convertCase(base, input.caseMode);
          base = `${input.prefix}${base}${input.suffix}`;
          if (input.numbering)
            base = `${base}-${String(input.start + index).padStart(input.padding, "0")}`;
        }
        const finalExtension = input.newExtension
          ? input.newExtension.replace(/^\./, "")
          : extension;
        const proposed = finalExtension ? `${base}.${finalExtension}` : base;
        return { original: file.name, proposed, size: file.bytes.length };
      });
      const plan = validatePlan(items);
      if (!input.bundle) return { ...plan, bundleCreated: false };
      const engine = await import("@utilora/archive-engine");
      const renamed = files.map((file, index) => ({
        name: plan.entries[index]?.proposed ?? file.name,
        bytes: file.bytes,
      }));
      const archive = engine.createZip(renamed, { level: 6 });
      const stored = await emitToolFile(
        ctx,
        archive.bytes,
        "renamed-files.zip",
        "application/zip",
        "zip",
      );
      return { ...plan, ...stored, bundleCreated: true };
    },
    processing: {
      engine: "archive-engine (fflate) + text-engine",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      batch: true,
    },
  });

  const nameCleaner = define({
    id: "file_name_cleaner",
    name: "File name cleaner",
    slug: "clean-filenames",
    category: "files",
    description:
      "Preview cross-platform safe filenames: invalid characters, control characters, reserved names, whitespace and length issues.",
    topics: ["organize"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024,
    input: z.object({
      files: z.array(multiFileItem).min(1).max(20),
      maxLength: z.number().int().min(16).max(200).default(120),
    }),
    output: planOutput,
    example: {
      files: [
        {
          name: 'My <report>: "final"?.pdf',
          bytes: Array.from(new TextEncoder().encode("x")),
        },
        {
          name: "  spaced name  .txt",
          bytes: Array.from(new TextEncoder().encode("y")),
        },
      ],
    },
    fields: [
      field("files", "Files", "file"),
      field("maxLength", "Maximum length", "number"),
    ],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const files = await readToolFileList(input.files, ctx);
      return validatePlan(
        files.map((file) => ({
          original: file.name,
          proposed: fileCore.sanitizeFilename(file.name, {
            maxLength: input.maxLength,
          }),
          size: file.bytes.length,
        })),
      );
    },
  });

  const nameCase = define({
    id: "file_name_case_converter",
    name: "File name case converter",
    slug: "filename-case",
    category: "files",
    description:
      "Preview filename case changes (lower, upper, title, sentence, snake, kebab, camel, pascal) while keeping extensions intact.",
    topics: ["organize"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024,
    input: z.object({
      files: z.array(multiFileItem).min(1).max(20),
      caseMode: z
        .enum(CASE_MODES.filter((mode) => mode !== "none"))
        .default("kebab"),
      applyToExtension: z.boolean().default(false),
    }),
    output: planOutput,
    example: {
      files: [
        {
          name: "My Report Final.PDF",
          bytes: Array.from(new TextEncoder().encode("x")),
        },
        {
          name: "another File.TXT",
          bytes: Array.from(new TextEncoder().encode("y")),
        },
      ],
    },
    fields: [
      field("files", "Files", "file"),
      field(
        "caseMode",
        "Case",
        "select",
        CASE_MODES.filter((mode) => mode !== "none"),
      ),
      field("applyToExtension", "Also change extension", "boolean"),
    ],
    execute: async (input, ctx) => {
      const textEngine = await import("@utilora/text-engine");
      const files = await readToolFileList(input.files, ctx);
      return validatePlan(
        files.map((file) => {
          const { stem, extension } = splitName(file.name);
          const convertedStem = textEngine.convertCase(stem, input.caseMode);
          const convertedExtension = input.applyToExtension
            ? textEngine.convertCase(extension, input.caseMode)
            : extension;
          return {
            original: file.name,
            proposed: convertedExtension
              ? `${convertedStem}.${convertedExtension}`
              : convertedStem,
            size: file.bytes.length,
          };
        }),
      );
    },
  });

  const extensionRenamer = define({
    id: "file_extension_renamer",
    name: "File extension renamer",
    slug: "rename-extension",
    category: "files",
    description:
      "Preview extension changes only. Renaming an extension does not convert the file format.",
    topics: ["organize"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024,
    input: z.object({
      files: z.array(multiFileItem).min(1).max(20),
      newExtension: z
        .string()
        .min(1)
        .max(16)
        .regex(/^[A-Za-z0-9]+$/, "Use letters and digits only."),
    }),
    output: planOutput.extend({
      warning: z.string(),
    }),
    example: {
      files: [
        { name: "notes.txt", bytes: Array.from(new TextEncoder().encode("x")) },
      ],
      newExtension: "md",
    },
    fields: [
      field("files", "Files", "file"),
      field("newExtension", "New extension"),
    ],
    execute: async (input, ctx) => {
      const files = await readToolFileList(input.files, ctx);
      const plan = validatePlan(
        files.map((file) => {
          const { stem } = splitName(file.name);
          return {
            original: file.name,
            proposed: `${stem}.${input.newExtension}`,
            size: file.bytes.length,
          };
        }),
      );
      return {
        ...plan,
        warning:
          "This changes only the filename. The bytes and real format stay the same; use a conversion tool to change the format.",
      };
    },
  });

  const fileList = define({
    id: "file_list_generator",
    name: "File list generator",
    slug: "file-list",
    category: "files",
    description:
      "Generate an inventory of selected files as text, CSV or JSON with names, sizes, detected formats and totals.",
    topics: ["organize", "inspect"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024 * 4,
    input: z.object({
      files: z.array(multiFileItem).min(1).max(20),
      format: z.enum(["text", "csv", "json"]).default("text"),
      includeSize: z.boolean().default(true),
      includeType: z.boolean().default(true),
    }),
    output: z.object({
      result: z.string(),
      count: z.number().int().positive(),
      totalSize: z.number().int().nonnegative(),
    }),
    example: {
      files: [
        { name: "a.txt", bytes: Array.from(new TextEncoder().encode("a")) },
        { name: "b.json", bytes: Array.from(new TextEncoder().encode("{}")) },
      ],
    },
    fields: [
      field("files", "Files", "file"),
      field("format", "Format", "select", ["text", "csv", "json"]),
      field("includeSize", "Include size", "boolean"),
      field("includeType", "Include detected type", "boolean"),
    ],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const files = await readToolFileList(input.files, ctx);
      const rows = files.map((file) => {
        const detected = fileCore.detectFileFormat({
          bytes: file.bytes,
          name: file.name,
        });
        return {
          name: file.name,
          size: file.bytes.length,
          format: detected.format,
          mime: detected.mime,
        };
      });
      const totalSize = rows.reduce((sum, row) => sum + row.size, 0);
      if (input.format === "json")
        return {
          result: JSON.stringify(rows, null, 2),
          count: rows.length,
          totalSize,
        };
      if (input.format === "csv")
        return {
          result: [
            "name,size,format,mime",
            ...rows.map(
              (row) =>
                `${JSON.stringify(row.name)},${row.size},${row.format},${row.mime}`,
            ),
          ].join("\n"),
          count: rows.length,
          totalSize,
        };
      return {
        result: [
          ...rows.map(
            (row) =>
              `${row.name}\t${input.includeSize ? row.size : ""}${input.includeType ? `\t${row.format}` : ""}`,
          ),
          `Total\t${totalSize}`,
        ].join("\n"),
        count: rows.length,
        totalSize,
      };
    },
  });

  const sizeAnalyzer = define({
    id: "file_size_analyzer",
    name: "File size analyzer",
    slug: "size-analyzer",
    category: "files",
    description:
      "Summarize total, average, largest and smallest file sizes and group them by extension.",
    topics: ["organize", "inspect"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024 * 4,
    input: z.object({ files: z.array(multiFileItem).min(1).max(20) }),
    output: z.object({
      count: z.number().int().positive(),
      totalSize: z.number().int().nonnegative(),
      averageSize: z.number().nonnegative(),
      largest: z.object({ name: z.string(), size: z.number().int() }),
      smallest: z.object({ name: z.string(), size: z.number().int() }),
      byExtension: z.array(
        z.object({
          extension: z.string(),
          count: z.number().int(),
          size: z.number().int(),
        }),
      ),
    }),
    example: {
      files: [
        { name: "a.txt", bytes: Array.from(new TextEncoder().encode("aaa")) },
        { name: "b.json", bytes: Array.from(new TextEncoder().encode("bb")) },
      ],
    },
    fields: [field("files", "Files", "file")],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const files = await readToolFileList(input.files, ctx);
      const sorted = [...files].sort((a, b) => b.bytes.length - a.bytes.length);
      const totalSize = files.reduce((sum, file) => sum + file.bytes.length, 0);
      const byExtensionMap = new Map<string, { count: number; size: number }>();
      for (const file of files) {
        const extension = fileCore.fileExtension(file.name);
        const current = byExtensionMap.get(extension) ?? { count: 0, size: 0 };
        byExtensionMap.set(extension, {
          count: current.count + 1,
          size: current.size + file.bytes.length,
        });
      }
      return {
        count: files.length,
        totalSize,
        averageSize: totalSize / files.length,
        largest: {
          name: sorted[0]?.name ?? "",
          size: sorted[0]?.bytes.length ?? 0,
        },
        smallest: {
          name: sorted[sorted.length - 1]?.name ?? "",
          size: sorted[sorted.length - 1]?.bytes.length ?? 0,
        },
        byExtension: [...byExtensionMap.entries()].map(
          ([extension, value]) => ({ extension, ...value }),
        ),
      };
    },
  });

  const splitter = define({
    id: "file_splitter",
    name: "File splitter",
    slug: "split",
    category: "files",
    description:
      "Split a binary file into ordered parts by chunk size or part count, with per-part checksums and a reconstruction manifest.",
    topics: ["organize"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024,
    maxOutputBytes: 16 * 1024 * 1024,
    input: withFileSource({
      chunkSize: z
        .number()
        .int()
        .min(1)
        .max(16 * 1024 * 1024)
        .optional(),
      parts: z.number().int().min(2).max(100).optional(),
      baseName: z.string().max(100).default("part"),
    }),
    output: z.object({
      parts: z
        .array(
          z.object({
            index: z.number().int().nonnegative(),
            name: z.string(),
            size: z.number().int().nonnegative(),
            checksum: z.string(),
            bytes: fileBytesSchema.optional(),
          }),
        )
        .max(100),
      partCount: z.number().int().positive(),
      originalSize: z.number().int().nonnegative(),
      originalChecksum: z.string(),
      manifest: z.string(),
    }),
    example: {
      bytes: Array.from(new TextEncoder().encode("Utilora split example")),
      parts: 2,
      baseName: "demo",
    },
    fields: [
      field("bytes", "File", "file"),
      field("chunkSize", "Chunk size in bytes (optional)", "number"),
      field("parts", "Number of parts (optional)", "number"),
      field("baseName", "Part base name"),
    ],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const bytes = await readToolBytes(input, ctx);
      const result = fileCore.splitBytes(bytes, {
        chunkSize: input.chunkSize,
        parts: input.parts,
        baseName: input.baseName,
      });
      return {
        parts: result.parts.map((part) => ({
          index: part.index,
          name: part.name,
          size: part.size,
          checksum: part.checksum,
          bytes: Array.from(part.bytes),
        })),
        partCount: result.manifest.partCount,
        originalSize: result.manifest.originalSize,
        originalChecksum: result.manifest.originalChecksum,
        manifest: JSON.stringify(result.manifest, null, 2),
      };
    },
    processing: {
      engine: "file-core (binary split)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
    },
  });

  const joiner = define({
    id: "file_joiner",
    name: "File joiner",
    slug: "join",
    category: "files",
    description:
      "Join parts in order with missing/duplicate detection and optional manifest checksum verification.",
    topics: ["organize"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024,
    maxOutputBytes: 16 * 1024 * 1024,
    input: z.object({
      files: z.array(multiFileItem).min(1).max(100),
      manifest: z.string().max(100_000).optional(),
      outputName: z.string().max(120).optional(),
    }),
    output: z.object({
      fileId: fileIdSchema.optional(),
      bytes: fileBytesSchema.optional(),
      filename: z.string(),
      mime: z.string(),
      format: z.string(),
      size: z.number().int().nonnegative(),
      checksum: z.string(),
      partCount: z.number().int().positive(),
      warnings: z.array(z.string()).max(10),
    }),
    example: {
      files: [
        {
          name: "demo.1",
          bytes: Array.from(new TextEncoder().encode("Utilora ")),
        },
        { name: "demo.2", bytes: Array.from(new TextEncoder().encode("join")) },
      ],
    },
    fields: [
      field("files", "Parts in order", "file"),
      field("manifest", "Manifest JSON (optional)"),
      field("outputName", "Output name"),
    ],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const files = await readToolFileList(input.files, ctx);
      let manifest;
      if (input.manifest?.trim()) {
        try {
          manifest = JSON.parse(input.manifest);
        } catch {
          throw new Error("Manifest is not valid JSON.");
        }
      }
      const joined = fileCore.joinBytes(
        files.map((file) => ({ name: file.name, bytes: file.bytes })),
        manifest,
      );
      const stored = await emitToolFile(
        ctx,
        joined.bytes,
        input.outputName?.trim() || "joined.bin",
        "application/octet-stream",
        "bin",
      );
      return {
        ...stored,
        checksum: joined.checksum,
        partCount: joined.partCount,
        warnings: joined.warnings,
      };
    },
    processing: {
      engine: "file-core (binary join)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      batch: true,
    },
  });

  return [
    bulkRenamer,
    nameCleaner,
    nameCase,
    extensionRenamer,
    fileList,
    sizeAnalyzer,
    splitter,
    joiner,
  ] as const;
}
