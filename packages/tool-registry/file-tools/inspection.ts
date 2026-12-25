/**
 * Phase 5 file tools, group B: inspection, checksums and comparison.
 */
import { z } from "../zod-setup.ts";
import {
  field,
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

const algorithms = [
  "sha256",
  "sha384",
  "sha512",
  "sha1",
  "md5",
  "crc32",
] as const;

const categorySchema = z.enum([
  "pdf",
  "image",
  "video",
  "audio",
  "text",
  "data",
  "archive",
  "document",
  "unknown",
]);

export function createInspectionTools(define: FileDefineFn) {
  const fileInfo = define({
    id: "file_info_inspector",
    name: "File information inspector",
    slug: "info",
    category: "files",
    description:
      "Report filename, declared extension, detected format, MIME type, size, signature bytes and SHA-256 checksum.",
    topics: ["inspect"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024,
    input: withFileSource({ name: z.string().max(255).optional() }),
    output: z.object({
      name: z.string(),
      extension: z.string(),
      detectedFormat: z.string(),
      mime: z.string(),
      detectedExtension: z.string(),
      category: categorySchema,
      confidence: z.enum(["signature", "structure", "heuristic", "declared"]),
      declaredMismatch: z.boolean(),
      size: z.number().int().nonnegative(),
      signatureHex: z.string(),
      checksumSha256: z.string(),
    }),
    example: {
      bytes: Array.from(new TextEncoder().encode("Utilora file info example")),
      name: "notes.txt",
    },
    fields: [
      field("bytes", "File", "file"),
      field("name", "Filename (optional, helps detection)"),
    ],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const bytes = await readToolBytes(input, ctx);
      const detected = fileCore.detectFileFormat({
        bytes,
        name: input.name,
      });
      const signature = [...bytes.slice(0, 16)]
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join(" ");
      return {
        name: input.name ?? "",
        extension: input.name ? fileCore.fileExtension(input.name) : "",
        detectedFormat: detected.format,
        mime: detected.mime,
        detectedExtension: detected.extension,
        category: detected.category as z.infer<typeof categorySchema>,
        confidence: detected.confidence,
        declaredMismatch: detected.declaredMismatch,
        size: bytes.length,
        signatureHex: signature,
        checksumSha256: fileCore.checksumBytes(bytes, "sha256"),
      };
    },
    processing: {
      engine: "file-core (signature detection)",
      workerCompatible: true,
      localOnly: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
    },
  });

  const typeDetector = define({
    id: "file_type_detector",
    name: "File type detector",
    slug: "detect-type",
    category: "files",
    description:
      "Detect a file's real format from magic bytes and structure, independent of its extension. This is not malware scanning.",
    topics: ["inspect"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024,
    input: withFileSource({ name: z.string().max(255).optional() }),
    output: z.object({
      format: z.string(),
      mime: z.string(),
      extension: z.string(),
      category: categorySchema,
      confidence: z.enum(["signature", "structure", "heuristic", "declared"]),
      declaredMismatch: z.boolean(),
      note: z.string(),
    }),
    example: {
      bytes: Array.from(
        Uint8Array.from(
          atob(
            "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAFklEQVR4nGOQs6n4/x+IGeROABlADABQIQofmDu+kAAAAABJRU5ErkJggg==",
          ),
          (char) => char.charCodeAt(0),
        ),
      ),
      name: "photo.jpg",
    },
    fields: [
      field("bytes", "File", "file"),
      field("name", "Declared filename"),
    ],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const bytes = await readToolBytes(input, ctx);
      const detected = fileCore.detectFileFormat({ bytes, name: input.name });
      return {
        format: detected.format,
        mime: detected.mime,
        extension: detected.extension,
        category: detected.category as z.infer<typeof categorySchema>,
        confidence: detected.confidence,
        declaredMismatch: detected.declaredMismatch,
        note: detected.declaredMismatch
          ? "The filename extension disagrees with the detected content."
          : "Detection is based on content, not on the filename.",
      };
    },
  });

  const extensionInspector = define({
    id: "file_extension_inspector",
    name: "File extension inspector",
    slug: "extension-inspector",
    category: "files",
    description:
      "Compare a filename's declared extension with the format detected from its bytes, and explain the difference between renaming and converting.",
    topics: ["inspect"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024,
    input: withFileSource({ name: z.string().min(1).max(255) }),
    output: z.object({
      name: z.string(),
      declaredExtension: z.string(),
      detectedExtension: z.string(),
      detectedFormat: z.string(),
      matches: z.boolean(),
      note: z.string(),
    }),
    example: {
      bytes: Array.from(new TextEncoder().encode("plain text")),
      name: "report.pdf",
    },
    fields: [field("bytes", "File", "file"), field("name", "Filename")],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const bytes = await readToolBytes(input, ctx);
      const declaredExtension = fileCore.fileExtension(input.name);
      const detected = fileCore.detectFileFormat({
        bytes,
        name: input.name,
      });
      const matches = declaredExtension === detected.extension;
      return {
        name: input.name,
        declaredExtension,
        detectedExtension: detected.extension,
        detectedFormat: detected.format,
        matches,
        note: matches
          ? "The extension agrees with the detected content."
          : "The extension does not match the content. Renaming the file does not convert it; use a format conversion tool for that.",
      };
    },
  });

  const checksum = define({
    id: "file_checksum",
    name: "File checksum generator",
    slug: "checksum",
    category: "files",
    description:
      "Compute SHA-256, SHA-384, SHA-512, SHA-1, MD5 or CRC32 for one or more files, with an exportable manifest.",
    topics: ["inspect", "protect"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024 * 4,
    input: z.object({
      files: z.array(multiFileItem).min(1).max(20),
      algorithm: z.enum(algorithms).default("sha256"),
      manifest: z.boolean().default(true),
    }),
    output: z.object({
      algorithm: z.enum(algorithms),
      legacy: z.boolean(),
      results: z
        .array(
          z.object({
            name: z.string(),
            size: z.number().int().nonnegative(),
            checksum: z.string(),
          }),
        )
        .max(20),
      manifest: z.string().optional(),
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
      field("files", "Files", "file"),
      field("algorithm", "Algorithm", "select", algorithms),
      field("manifest", "Include manifest", "boolean"),
    ],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const files = await readToolFileList(input.files, ctx);
      const results = files.map((file) => ({
        name: file.name,
        size: file.bytes.length,
        checksum: fileCore.checksumBytes(file.bytes, input.algorithm),
      }));
      const legacy = fileCore.LEGACY_CHECKSUM_ALGORITHMS.includes(
        input.algorithm,
      );
      return {
        algorithm: input.algorithm,
        legacy,
        results,
        manifest: input.manifest
          ? results.map((item) => `${item.checksum}  ${item.name}`).join("\n")
          : undefined,
      };
    },
    processing: {
      engine: "file-core (@noble/hashes, CRC32)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      batch: true,
    },
  });

  const checksumVerifier = define({
    id: "file_checksum_verifier",
    name: "File checksum verifier",
    slug: "verify-checksum",
    category: "files",
    description:
      "Verify files against an expected checksum or a checksum manifest, with case-insensitive hex comparison and per-file results.",
    topics: ["protect", "inspect"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024 * 4,
    input: z.object({
      files: z.array(multiFileItem).min(1).max(20),
      expected: z.string().min(1).max(20_000),
      algorithm: z.enum(algorithms).optional(),
    }),
    output: z.object({
      results: z
        .array(
          z.object({
            name: z.string(),
            size: z.number().int().nonnegative(),
            expected: z.string().nullable(),
            actual: z.string(),
            algorithm: z.enum(algorithms).nullable(),
            match: z.boolean(),
            note: z.string().optional(),
          }),
        )
        .max(20),
      allMatch: z.boolean(),
      checked: z.number().int().nonnegative(),
    }),
    example: {
      files: [
        {
          name: "abc.txt",
          bytes: Array.from(new TextEncoder().encode("abc")),
        },
      ],
      expected:
        "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    },
    fields: [
      field("files", "Files", "file"),
      field("expected", "Expected checksum or manifest"),
      field("algorithm", "Algorithm (optional)", "select", algorithms),
    ],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const files = await readToolFileList(input.files, ctx);
      const lines = input.expected
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean)
        .map((line) => {
          const match = line.match(/^([0-9a-fA-F]{8,128})\s+\*?(.+)?$/);
          return match
            ? { checksum: match[1] ?? "", name: match[2]?.trim() ?? "" }
            : { checksum: line, name: "" };
        });
      const named = lines.some((line) => line.name);
      const results = files.map((file) => {
        const line = named
          ? lines.find(
              (item) =>
                item.name &&
                (item.name === file.name ||
                  item.name.endsWith(`/${file.name}`) ||
                  file.name.endsWith(`/${item.name}`)),
            )
          : lines.length === 1
            ? lines[0]
            : undefined;
        const actual = fileCore.checksumBytes(
          file.bytes,
          input.algorithm ?? "sha256",
        );
        const resolvedAlgorithm =
          input.algorithm ??
          (line ? fileCore.guessChecksumAlgorithm(line.checksum) : null);
        const actualResolved = resolvedAlgorithm
          ? fileCore.checksumBytes(file.bytes, resolvedAlgorithm)
          : actual;
        return {
          name: file.name,
          size: file.bytes.length,
          expected: line?.checksum.toLowerCase() ?? null,
          actual: actualResolved,
          algorithm: resolvedAlgorithm ?? null,
          match: Boolean(
            line && actualResolved === line.checksum.toLowerCase(),
          ),
          note: line
            ? undefined
            : ("No matching checksum line for this file." as string),
        };
      });
      return {
        results,
        allMatch: results.every((item) => item.match),
        checked: results.filter((item) => item.expected !== null).length,
      };
    },
    processing: {
      engine: "file-core (@noble/hashes)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      batch: true,
    },
  });

  const binaryCompare = define({
    id: "binary_file_compare",
    name: "Binary file comparison",
    slug: "compare",
    category: "files",
    description:
      "Compare two files byte by byte: sizes, first differing offset, difference count and SHA-256 of each.",
    topics: ["inspect"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024 * 2,
    input: z.object({ files: z.array(multiFileItem).length(2) }),
    output: z.object({
      nameA: z.string(),
      nameB: z.string(),
      equal: z.boolean(),
      lengthA: z.number().int().nonnegative(),
      lengthB: z.number().int().nonnegative(),
      comparedBytes: z.number().int().nonnegative(),
      firstDifference: z.number().int().nonnegative().nullable(),
      differenceCount: z.number().int().nonnegative(),
      checksumA: z.string(),
      checksumB: z.string(),
      note: z.string(),
    }),
    example: {
      files: [
        { name: "a.txt", bytes: Array.from(new TextEncoder().encode("hello")) },
        { name: "b.txt", bytes: Array.from(new TextEncoder().encode("hallo")) },
      ],
    },
    fields: [field("files", "Two files", "file")],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const files = await readToolFileList(input.files, ctx);
      const [a, b] = files;
      if (!a || !b) throw new Error("Exactly two files are required.");
      const result = fileCore.compareBytes(a.bytes, b.bytes);
      return {
        nameA: a.name,
        nameB: b.name,
        ...result,
        note: "Binary equality only; it does not judge document or visual equivalence.",
      };
    },
    processing: {
      engine: "file-core (byte comparison)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
    },
  });

  const duplicateFinder = define({
    id: "duplicate_file_finder",
    name: "Duplicate file finder",
    slug: "find-duplicates",
    category: "files",
    description:
      "Group files by size and SHA-256 to find exact duplicates and estimate redundant storage. Nothing is deleted.",
    topics: ["inspect", "organize"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024 * 4,
    input: z.object({ files: z.array(multiFileItem).min(2).max(20) }),
    output: z.object({
      groups: z
        .array(
          z.object({
            size: z.number().int().nonnegative(),
            checksum: z.string(),
            names: z.array(z.string()).min(2),
            count: z.number().int().min(2),
            redundantBytes: z.number().int().nonnegative(),
          }),
        )
        .max(20),
      duplicateGroups: z.number().int().nonnegative(),
      duplicateFiles: z.number().int().nonnegative(),
      potentialSavings: z.number().int().nonnegative(),
      files: z
        .array(
          z.object({
            name: z.string(),
            size: z.number().int().nonnegative(),
            checksum: z.string(),
          }),
        )
        .max(20),
      note: z.string(),
    }),
    example: {
      files: [
        {
          name: "one.txt",
          bytes: Array.from(new TextEncoder().encode("same")),
        },
        {
          name: "two.txt",
          bytes: Array.from(new TextEncoder().encode("same")),
        },
        {
          name: "other.txt",
          bytes: Array.from(new TextEncoder().encode("different")),
        },
      ],
    },
    fields: [field("files", "Files to compare", "file")],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const files = await readToolFileList(input.files, ctx);
      const bySize = new Map<number, typeof files>();
      for (const file of files) {
        const list = bySize.get(file.bytes.length) ?? [];
        list.push(file);
        bySize.set(file.bytes.length, list);
      }
      const groups: {
        size: number;
        checksum: string;
        names: string[];
        count: number;
        redundantBytes: number;
      }[] = [];
      const summaries: { name: string; size: number; checksum: string }[] = [];
      for (const [size, candidates] of bySize) {
        if (candidates.length < 2) {
          for (const file of candidates)
            summaries.push({
              name: file.name,
              size,
              checksum: fileCore.checksumBytes(file.bytes, "sha256"),
            });
          continue;
        }
        const byHash = new Map<string, string[]>();
        for (const file of candidates) {
          const hash = fileCore.checksumBytes(file.bytes, "sha256");
          const list = byHash.get(hash) ?? [];
          list.push(file.name);
          byHash.set(hash, list);
          summaries.push({ name: file.name, size, checksum: hash });
        }
        for (const [hash, names] of byHash) {
          if (names.length < 2) continue;
          groups.push({
            size,
            checksum: hash,
            names,
            count: names.length,
            redundantBytes: size * (names.length - 1),
          });
        }
      }
      return {
        groups,
        duplicateGroups: groups.length,
        duplicateFiles: groups.reduce((sum, group) => sum + group.count - 1, 0),
        potentialSavings: groups.reduce(
          (sum, group) => sum + group.redundantBytes,
          0,
        ),
        files: summaries,
        note: "Exact byte duplicates only. Files are never deleted.",
      };
    },
    processing: {
      engine: "file-core (SHA-256 grouping)",
      workerCompatible: true,
      localOnly: true,
      progress: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
      batch: true,
    },
  });

  const entropyAnalyzer = define({
    id: "file_entropy_analyzer",
    name: "File entropy analyzer",
    slug: "entropy",
    category: "files",
    description:
      "Measure Shannon entropy over the byte distribution, with the most common bytes and a normalized score.",
    topics: ["inspect"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024,
    input: withFileSource({}),
    output: z.object({
      entropy: z.number().min(0).max(8),
      maxEntropy: z.number(),
      normalized: z.number(),
      size: z.number().int().nonnegative(),
      distinctBytes: z.number().int().nonnegative(),
      mostCommon: z
        .array(
          z.object({
            byte: z.number().int(),
            count: z.number().int(),
            probability: z.number(),
          }),
        )
        .max(16),
      interpretation: z.string(),
    }),
    example: { bytes: Array.from(new TextEncoder().encode("entropy example")) },
    fields: [field("bytes", "File", "file")],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const bytes = await readToolBytes(input, ctx);
      const report = fileCore.shannonEntropy(bytes);
      return {
        ...report,
        interpretation:
          report.entropy > 7.5
            ? "High entropy is typical of compressed or encrypted data. Entropy alone cannot identify malware, encryption or authenticity."
            : report.entropy > 4.5
              ? "Medium entropy, typical of mixed or structured binary data. Entropy alone cannot identify a file's purpose."
              : "Low entropy, typical of plain text or repetitive data. Entropy alone cannot identify a file's purpose.",
      };
    },
  });

  return [
    fileInfo,
    typeDetector,
    extensionInspector,
    checksum,
    checksumVerifier,
    binaryCompare,
    duplicateFinder,
    entropyAnalyzer,
  ] as const;
}
