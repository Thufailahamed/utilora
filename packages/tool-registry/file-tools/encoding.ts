/**
 * Phase 5 file tools, group D: encoding and binary utilities.
 *
 * Base64 and hexadecimal are representations, not encryption.
 */
import { z } from "../zod-setup.ts";
import {
  emitToolFile,
  field,
  readToolBytes,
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

const MAX_ENCODABLE = 8 * 1024 * 1024;

function rowsFor(
  bytes: Uint8Array,
  bytesPerRow: number,
  offset: number,
  maxRows: number,
) {
  const rows: { offset: number; hex: string; ascii: string }[] = [];
  let cursor = offset;
  while (cursor < bytes.length && rows.length < maxRows) {
    const slice = bytes.subarray(
      cursor,
      Math.min(bytes.length, cursor + bytesPerRow),
    );
    rows.push({
      offset: cursor,
      hex: [...slice]
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join(" "),
      ascii: [...slice]
        .map((byte) =>
          byte >= 0x20 && byte <= 0x7e ? String.fromCharCode(byte) : ".",
        )
        .join(""),
    });
    cursor += bytesPerRow;
  }
  return { rows, nextOffset: cursor };
}

export function createEncodingTools(define: FileDefineFn) {
  const toBase64 = define({
    id: "file_to_base64",
    name: "File to Base64",
    slug: "to-base64",
    category: "files",
    description:
      "Encode a file as Base64 text or a data URL. Encoding provides no confidentiality.",
    topics: ["convert"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: MAX_ENCODABLE,
    maxOutputBytes: MAX_ENCODABLE * 2,
    input: withFileSource({
      dataUrl: z.boolean().default(false),
      mime: z.string().max(120).optional(),
    }),
    output: z.object({
      result: z.string(),
      size: z.number().int().nonnegative(),
      encodedSize: z.number().int().nonnegative(),
      mime: z.string(),
    }),
    example: { bytes: Array.from(new TextEncoder().encode("hello")) },
    fields: [
      field("bytes", "File", "file"),
      field("dataUrl", "Include data URL prefix", "boolean"),
      field("mime", "MIME type for data URL"),
    ],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const bytes = await readToolBytes(input, ctx);
      if (bytes.length > MAX_ENCODABLE)
        throw new Error("File exceeds the 8 MB Base64 limit.");
      const mime =
        input.mime ??
        fileCore.detectFileFormat({ bytes }).mime ??
        "application/octet-stream";
      const encoded = fileCore.bytesToBase64(bytes);
      return {
        result: input.dataUrl ? `data:${mime};base64,${encoded}` : encoded,
        size: bytes.length,
        encodedSize: encoded.length,
        mime,
      };
    },
    processing: {
      engine: "file-core (Base64)",
      workerCompatible: true,
      localOnly: true,
      complexity: "light",
      maxFileBytes: MAX_ENCODABLE,
      fileInput: true,
    },
  });

  const fromBase64 = define({
    id: "base64_to_file",
    name: "Base64 to file",
    slug: "from-base64",
    category: "files",
    description:
      "Decode Base64 text or a data URL into a downloadable file with detected type.",
    topics: ["convert"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: MAX_ENCODABLE * 2,
    maxOutputBytes: MAX_ENCODABLE,
    input: z.object({
      text: z
        .string()
        .min(1)
        .max(MAX_ENCODABLE * 2),
      filename: z.string().max(255).optional(),
    }),
    output: withOutputFile({}),
    example: { text: "aGVsbG8=" },
    fields: [
      field("text", "Base64 or data URL"),
      field("filename", "Output filename"),
    ],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const bytes = fileCore.base64ToBytes(input.text);
      const detected = fileCore.detectFileFormat({ bytes });
      const stored = await emitToolFile(
        ctx,
        bytes,
        input.filename?.trim() ||
          safeOutName(undefined, "decoded", detected.extension || "bin"),
        detected.mime,
        detected.format,
      );
      return stored;
    },
  });

  const toHex = define({
    id: "file_to_hex",
    name: "File to hexadecimal",
    slug: "to-hex",
    category: "files",
    description:
      "Encode a file as hexadecimal with configurable separators, grouping and case.",
    topics: ["convert"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: MAX_ENCODABLE,
    maxOutputBytes: MAX_ENCODABLE * 2,
    input: withFileSource({
      separator: z.string().max(10).default(" "),
      groupSize: z.number().int().min(1).max(256).default(16),
      uppercase: z.boolean().default(false),
    }),
    output: z.object({
      result: z.string(),
      size: z.number().int().nonnegative(),
      encodedSize: z.number().int().nonnegative(),
    }),
    example: { bytes: Array.from(new TextEncoder().encode("hello")) },
    fields: [
      field("bytes", "File", "file"),
      field("separator", "Separator"),
      field("groupSize", "Bytes per group", "number"),
      field("uppercase", "Uppercase", "boolean"),
    ],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const bytes = await readToolBytes(input, ctx);
      if (bytes.length > MAX_ENCODABLE)
        throw new Error("File exceeds the 8 MB hexadecimal limit.");
      const result = fileCore.bytesToHex(bytes, {
        separator: input.separator,
        groupSize: input.groupSize,
        uppercase: input.uppercase,
      });
      return { result, size: bytes.length, encodedSize: result.length };
    },
    processing: {
      engine: "file-core (hex)",
      workerCompatible: true,
      localOnly: true,
      complexity: "light",
      maxFileBytes: MAX_ENCODABLE,
      fileInput: true,
    },
  });

  const fromHex = define({
    id: "hex_to_file",
    name: "Hexadecimal to file",
    slug: "from-hex",
    category: "files",
    description:
      "Decode hexadecimal text (any separators, optional 0x prefixes) into a downloadable file.",
    topics: ["convert"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: MAX_ENCODABLE * 2,
    maxOutputBytes: MAX_ENCODABLE,
    input: z.object({
      text: z
        .string()
        .min(2)
        .max(MAX_ENCODABLE * 2),
      filename: z.string().max(255).optional(),
    }),
    output: withOutputFile({}),
    example: { text: "68 65 6c 6c 6f" },
    fields: [
      field("text", "Hexadecimal text"),
      field("filename", "Output filename"),
    ],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const bytes = fileCore.hexToBytes(input.text);
      const detected = fileCore.detectFileFormat({ bytes });
      return emitToolFile(
        ctx,
        bytes,
        input.filename?.trim() ||
          safeOutName(undefined, "decoded", detected.extension || "bin"),
        detected.mime,
        detected.format,
      );
    },
  });

  const binaryViewer = define({
    id: "binary_file_viewer",
    name: "Binary file viewer",
    slug: "binary-viewer",
    category: "files",
    description:
      "Page through a file as offset / hex / ASCII rows. Rendering is bounded; use the offset to continue.",
    topics: ["inspect"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024,
    input: withFileSource({
      bytesPerRow: z.number().int().min(4).max(64).default(16),
      offset: z.number().int().min(0).default(0),
      maxRows: z.number().int().min(1).max(512).default(128),
    }),
    output: z.object({
      rows: z
        .array(
          z.object({
            offset: z.number().int().nonnegative(),
            hex: z.string(),
            ascii: z.string(),
          }),
        )
        .max(512),
      totalBytes: z.number().int().nonnegative(),
      shownBytes: z.number().int().nonnegative(),
      nextOffset: z.number().int().nonnegative(),
      truncated: z.boolean(),
    }),
    example: {
      bytes: Array.from(new TextEncoder().encode("Utilora binary viewer")),
    },
    fields: [
      field("bytes", "File", "file"),
      field("bytesPerRow", "Bytes per row", "number"),
      field("offset", "Start offset", "number"),
      field("maxRows", "Maximum rows", "number"),
    ],
    execute: async (input, ctx) => {
      const bytes = await readToolBytes(input, ctx);
      const offset = Math.min(input.offset, bytes.length);
      const { rows, nextOffset } = rowsFor(
        bytes,
        input.bytesPerRow,
        offset,
        input.maxRows,
      );
      const shownBytes = rows.reduce(
        (sum, row) => sum + row.hex.split(" ").filter(Boolean).length,
        0,
      );
      return {
        rows,
        totalBytes: bytes.length,
        shownBytes,
        nextOffset,
        truncated: nextOffset < bytes.length,
      };
    },
  });

  const hexEditor = define({
    id: "hex_editor",
    name: "Hex editor",
    slug: "hex-editor",
    category: "files",
    description:
      "Apply controlled byte replacements at offsets and download a modified copy. The original file is never overwritten.",
    topics: ["inspect"],
    platforms: [...PLATFORMS],
    environments: [...ENVIRONMENTS],
    maxInputBytes: 16 * 1024 * 1024,
    maxOutputBytes: 16 * 1024 * 1024,
    input: withFileSource({
      edits: z
        .array(
          z.object({
            offset: z.number().int().min(0),
            hex: z
              .string()
              .min(2)
              .max(4096)
              .regex(/^[0-9a-fA-F\s]+$/, "Use hexadecimal pairs."),
          }),
        )
        .min(1)
        .max(1000),
      outputName: z.string().max(120).optional(),
    }),
    output: withOutputFile({
      originalSize: z.number().int().nonnegative(),
      modifiedBytes: z.number().int().nonnegative(),
      editCount: z.number().int().positive(),
      originalChecksum: z.string(),
      checksum: z.string(),
    }),
    example: {
      bytes: Array.from(new TextEncoder().encode("Hello Utilora")),
      edits: [{ offset: 0, hex: "4a" }],
    },
    fields: [
      field("bytes", "File", "file"),
      field("edits", "Edits (JSON array of offset + hex)"),
      field("outputName", "Output name"),
    ],
    execute: async (input, ctx) => {
      const fileCore = await import("@utilora/file-core");
      const bytes = await readToolBytes(input, ctx);
      const output = Uint8Array.from(bytes);
      let modifiedBytes = 0;
      for (const edit of input.edits) {
        const replacement = fileCore.hexToBytes(edit.hex);
        if (edit.offset + replacement.length > output.length)
          throw new Error(
            `Edit at offset ${edit.offset} extends past the end of the file (${output.length} bytes).`,
          );
        output.set(replacement, edit.offset);
        modifiedBytes += replacement.length;
      }
      const stored = await emitToolFile(
        ctx,
        output,
        safeOutName(input.outputName, "modified", "bin"),
        "application/octet-stream",
        "bin",
      );
      return {
        ...stored,
        originalSize: bytes.length,
        modifiedBytes,
        editCount: input.edits.length,
        originalChecksum: fileCore.checksumBytes(bytes, "sha256"),
        checksum: fileCore.checksumBytes(output, "sha256"),
      };
    },
    processing: {
      engine: "file-core (binary edit)",
      workerCompatible: true,
      localOnly: true,
      complexity: "light",
      maxFileBytes: 16 * 1024 * 1024,
      fileInput: true,
    },
  });

  return [
    toBase64,
    fromBase64,
    toHex,
    fromHex,
    binaryViewer,
    hexEditor,
  ] as const;
}
