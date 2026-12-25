import { Gunzip, gzipSync, unzipSync, zipSync, type Zippable } from "fflate";
import {
  checksumSha256,
  detectFileFormat,
  sanitizeFilename,
  toUint8Array,
} from "@utilora/file-core";

export type ArchiveLimits = {
  maxInputBytes: number;
  maxEntries: number;
  maxEntryBytes: number;
  maxTotalBytes: number;
  maxCompressionRatio: number;
  maxNesting: number;
  allowNestedArchives: boolean;
};

export const DEFAULT_ARCHIVE_LIMITS: ArchiveLimits = {
  maxInputBytes: 64 * 1024 * 1024,
  maxEntries: 500,
  maxEntryBytes: 32 * 1024 * 1024,
  maxTotalBytes: 128 * 1024 * 1024,
  // Highly repetitive text legitimately exceeds 100:1. Entry and total size
  // caps remain the hard decompression-bomb bound; the ratio is a secondary
  // heuristic.
  maxCompressionRatio: 1000,
  maxNesting: 1,
  allowNestedArchives: false,
};

export type ZipInspectionEntry = {
  name: string;
  safeName: string;
  safePath: string;
  directory: boolean;
  size: number;
  compressedSize: number;
  ratio: number;
  encrypted: boolean;
  nestedArchive: boolean;
  method: number;
  crc32: number;
  unsafe: boolean;
  issues: string[];
};

export type ZipInspection = {
  valid: boolean;
  entryCount: number;
  totalUncompressed: number;
  totalCompressed: number;
  entries: ZipInspectionEntry[];
  errors: string[];
  warnings: string[];
};

const NESTED_EXTENSIONS = [
  ".zip",
  ".gz",
  ".tar",
  ".7z",
  ".rar",
  ".bz2",
  ".xz",
  ".docx",
  ".xlsx",
  ".pptx",
];

function isNestedArchive(name: string) {
  const lower = name.toLowerCase();
  return NESTED_EXTENSIONS.some((extension) => lower.endsWith(extension));
}

/** Validate an archive entry path against traversal, absolute and unsafe names. */
export function sanitizeZipPath(rawName: string): {
  safe: boolean;
  path: string;
  issues: string[];
} {
  const issues: string[] = [];
  if (!rawName)
    return { safe: false, path: "file", issues: ["Empty entry name."] };
  if (rawName.includes("\u0000")) issues.push("Entry name contains NUL.");
  if (rawName.length > 240) issues.push("Entry path is too long.");
  const normalized = rawName.replace(/\\/g, "/");
  if (normalized.startsWith("/")) issues.push("Absolute entry path.");
  if (/^[A-Za-z]:/.test(normalized)) issues.push("Drive-letter entry path.");
  const segments = normalized.split("/");
  if (segments.some((segment) => segment === ".."))
    issues.push("Parent-directory traversal.");
  if (segments.some((segment) => segment === "."))
    issues.push("Dot segment in path.");
  const directory = normalized.endsWith("/");
  const cleanedSegments = segments
    .filter((segment) => segment && segment !== "." && segment !== "..")
    .map((segment) => sanitizeFilename(segment, { maxLength: 80 }));
  const path = `${cleanedSegments.join("/")}${directory ? "/" : ""}` || "file";
  if (!cleanedSegments.length) issues.push("Empty sanitized entry path.");
  return { safe: issues.length === 0, path, issues };
}

function u16(view: DataView, offset: number) {
  return view.getUint16(offset, true);
}
function u32(view: DataView, offset: number) {
  return view.getUint32(offset, true);
}

type CentralEntry = {
  name: string;
  flags: number;
  method: number;
  crc32: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
};

function parseCentralDirectory(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const min = Math.max(0, bytes.length - 65_557);
  for (let offset = bytes.length - 22; offset >= min; offset--) {
    if (u32(view, offset) === 0x06054b50) {
      eocd = offset;
      break;
    }
  }
  if (eocd < 0)
    throw new Error("ZIP end-of-central-directory record not found.");
  const totalEntries = u16(view, eocd + 10);
  const centralSize = u32(view, eocd + 12);
  const centralOffset = u32(view, eocd + 16);
  if (centralOffset + centralSize > bytes.length)
    throw new Error("ZIP central directory is out of bounds.");
  if (totalEntries > 4096) throw new Error("ZIP has too many entries.");
  const entries: CentralEntry[] = [];
  let offset = centralOffset;
  const end = centralOffset + centralSize;
  while (offset + 46 <= end && entries.length < totalEntries) {
    if (u32(view, offset) !== 0x02014b50)
      throw new Error("Invalid ZIP central directory entry.");
    const flags = u16(view, offset + 8);
    const method = u16(view, offset + 10);
    const crc = u32(view, offset + 16);
    const compressedSize = u32(view, offset + 20);
    const uncompressedSize = u32(view, offset + 24);
    const nameLength = u16(view, offset + 28);
    const extraLength = u16(view, offset + 30);
    const commentLength = u16(view, offset + 32);
    const localOffset = u32(view, offset + 42);
    const nameStart = offset + 46;
    if (nameStart + nameLength > bytes.length)
      throw new Error("ZIP entry name is out of bounds.");
    const nameBytes = bytes.subarray(nameStart, nameStart + nameLength);
    const name = new TextDecoder("utf-8", { fatal: false }).decode(nameBytes);
    entries.push({
      name,
      flags,
      method,
      crc32: crc,
      compressedSize,
      uncompressedSize,
      localHeaderOffset: localOffset,
    });
    offset = nameStart + nameLength + extraLength + commentLength;
  }
  if (entries.length !== totalEntries)
    throw new Error("ZIP central directory entry count mismatch.");
  return entries;
}

/** Inspect ZIP structure and safety without decompressing any content. */
export function inspectZip(
  input: Uint8Array | ArrayLike<number>,
  options: Partial<ArchiveLimits> = {},
): ZipInspection {
  const bytes = toUint8Array(input);
  const limits = { ...DEFAULT_ARCHIVE_LIMITS, ...options };
  const errors: string[] = [];
  const warnings: string[] = [];
  if (bytes.length > limits.maxInputBytes)
    return {
      valid: false,
      entryCount: 0,
      totalUncompressed: 0,
      totalCompressed: 0,
      entries: [],
      errors: [`Archive exceeds the ${limits.maxInputBytes} byte input limit.`],
      warnings,
    };
  let central: CentralEntry[];
  try {
    central = parseCentralDirectory(bytes);
  } catch (error) {
    return {
      valid: false,
      entryCount: 0,
      totalUncompressed: 0,
      totalCompressed: 0,
      entries: [],
      errors: [error instanceof Error ? error.message : "Invalid ZIP archive."],
      warnings,
    };
  }
  if (central.length > limits.maxEntries)
    errors.push(`Archive has more than ${limits.maxEntries} entries.`);
  let totalUncompressed = 0;
  let totalCompressed = 0;
  const entries: ZipInspectionEntry[] = central.map((entry) => {
    const directory = entry.name.endsWith("/");
    const path = sanitizeZipPath(entry.name);
    const encrypted = (entry.flags & 1) === 1;
    const ratio =
      entry.compressedSize > 0
        ? entry.uncompressedSize / entry.compressedSize
        : entry.uncompressedSize > 0
          ? Number.POSITIVE_INFINITY
          : 0;
    const nestedArchive = !directory && isNestedArchive(entry.name);
    const issues = [...path.issues];
    let blocking = path.issues.length > 0;
    if (encrypted) {
      issues.push("Encrypted ZIP entries are not supported.");
      blocking = true;
    }
    if (entry.method !== 0 && entry.method !== 8) {
      issues.push(`Unsupported compression method ${entry.method}.`);
      blocking = true;
    }
    if (!directory && entry.uncompressedSize > limits.maxEntryBytes) {
      issues.push("Entry exceeds the uncompressed size limit.");
      blocking = true;
    }
    if (entry.compressedSize > limits.maxInputBytes) {
      issues.push("Entry compressed size is out of bounds.");
      blocking = true;
    }
    if (ratio > limits.maxCompressionRatio) {
      issues.push(
        `Compression ratio ${Math.round(ratio)}:1 exceeds the limit.`,
      );
      blocking = true;
    }
    if (nestedArchive && !limits.allowNestedArchives)
      issues.push("Nested archives are not extracted by default.");
    const safeName = sanitizeFilename(entry.name.split("/").pop() ?? "file");
    totalUncompressed += entry.uncompressedSize;
    totalCompressed += entry.compressedSize;
    if (issues.length) {
      if (blocking) errors.push(`${entry.name}: ${issues.join(" ")}`);
      else warnings.push(`${entry.name}: ${issues.join(" ")}`);
    }
    return {
      name: entry.name,
      safeName,
      safePath: path.path,
      directory,
      size: entry.uncompressedSize,
      compressedSize: entry.compressedSize,
      ratio,
      encrypted,
      nestedArchive,
      method: entry.method,
      crc32: entry.crc32,
      unsafe: !path.safe || encrypted,
      issues,
    };
  });
  if (totalUncompressed > limits.maxTotalBytes)
    errors.push("Archive total uncompressed size exceeds the limit.");
  return {
    valid: errors.length === 0,
    entryCount: entries.length,
    totalUncompressed,
    totalCompressed,
    entries,
    errors,
    warnings,
  };
}

export type ExtractedFile = {
  name: string;
  safeName: string;
  format: string;
  mime: string;
  bytes: Uint8Array;
  size: number;
  checksum: string;
};

/** Safely extract ZIP entries after preflight checks against bombs and traversal. */
export function extractZip(
  input: Uint8Array | ArrayLike<number>,
  options: Partial<ArchiveLimits> & { maxExtractedFiles?: number } = {},
): { files: ExtractedFile[]; skipped: string[]; inspection: ZipInspection } {
  const bytes = toUint8Array(input);
  const inspection = inspectZip(bytes, options);
  const limits = { ...DEFAULT_ARCHIVE_LIMITS, ...options };
  if (!inspection.valid)
    throw new Error(
      inspection.errors[0] ?? "Archive failed safety validation.",
    );
  const skipped: string[] = [];
  const maxFiles = options.maxExtractedFiles ?? 200;
  if (inspection.entryCount > maxFiles)
    throw new Error("Archive has more files than this operation allows.");
  const extracted = unzipSync(bytes, {
    filter: (file) => {
      const entry = inspection.entries.find((item) => item.name === file.name);
      if (!entry) return false;
      if (entry.directory) return false;
      if (entry.nestedArchive && !limits.allowNestedArchives) {
        skipped.push(`${entry.name} (nested archive)`);
        return false;
      }
      if (entry.issues.length) {
        skipped.push(`${entry.name} (${entry.issues.join(" ")})`);
        return false;
      }
      return true;
    },
  });
  const files: ExtractedFile[] = [];
  let total = 0;
  for (const entry of inspection.entries) {
    if (entry.directory) continue;
    const data = extracted[entry.name];
    if (!data) continue;
    if (data.length > limits.maxEntryBytes)
      throw new Error("Extracted entry exceeds the size limit.");
    total += data.length;
    if (total > limits.maxTotalBytes)
      throw new Error("Extracted archive exceeds the total size limit.");
    const detected = detectFileFormat({ bytes: data, name: entry.name });
    files.push({
      name: entry.name,
      safeName: entry.safeName,
      format: detected.format,
      mime: detected.mime,
      bytes: data,
      size: data.length,
      checksum: checksumSha256(data),
    });
  }
  return { files, skipped, inspection };
}

function uniqueName(name: string, used: Set<string>) {
  if (!used.has(name)) {
    used.add(name);
    return name;
  }
  const dot = name.lastIndexOf(".");
  const stem = dot > 0 ? name.slice(0, dot) : name;
  const ext = dot > 0 ? name.slice(dot) : "";
  let index = 2;
  while (used.has(`${stem}-${index}${ext}`)) index++;
  const next = `${stem}-${index}${ext}`;
  used.add(next);
  return next;
}

/** Create a ZIP archive from named byte arrays with safe, unique entry names. */
export function createZip(
  files: { name: string; bytes: Uint8Array | ArrayLike<number> }[],
  options: {
    level?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
    maxTotalBytes?: number;
  } = {},
) {
  if (files.length === 0)
    throw new Error("Add at least one file to create a ZIP archive.");
  const maxTotal = options.maxTotalBytes ?? 64 * 1024 * 1024;
  const maxEntries = DEFAULT_ARCHIVE_LIMITS.maxEntries;
  if (files.length > maxEntries)
    throw new Error(`A ZIP archive can contain at most ${maxEntries} files.`);
  const used = new Set<string>();
  const zippable: Zippable = {};
  let total = 0;
  for (const file of files) {
    const bytes = toUint8Array(file.bytes);
    total += bytes.length;
    if (total > maxTotal)
      throw new Error(`Combined files exceed the ${maxTotal} byte limit.`);
    const path = sanitizeZipPath(file.name);
    if (!path.safe) throw new Error(`Unsafe archive path: ${file.name}`);
    const name = uniqueName(path.path, used);
    zippable[name] = [bytes, { level: options.level ?? 6 }];
  }
  const zipped = zipSync(zippable, { level: options.level ?? 6 });
  const inspection = inspectZip(zipped);
  return {
    bytes: zipped,
    size: zipped.length,
    entryCount: files.length,
    originalSize: total,
    entries: inspection.entries,
  };
}

/** GZIP compress bytes using a pure JS implementation (all runtimes). */
export function gzipBytes(
  bytes: Uint8Array,
  level: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 = 6,
) {
  const input = toUint8Array(bytes);
  const compressed = gzipSync(input, { level });
  return {
    bytes: compressed,
    originalSize: input.length,
    compressedSize: compressed.length,
    reduction: input.length === 0 ? 0 : 1 - compressed.length / input.length,
  };
}

/** GZIP decompress with declared-size preflight and a hard output ceiling. */
export function gunzipBytes(
  bytes: Uint8Array,
  options: { maxBytes?: number } = {},
): { bytes: Uint8Array; originalSize: number; compressedSize: number } {
  const input = toUint8Array(bytes);
  const maxBytes = options.maxBytes ?? 64 * 1024 * 1024;
  if (input.length < 18) throw new Error("GZIP data is too short.");
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const declared = view.getUint32(input.length - 4, true);
  if (declared > maxBytes)
    throw new Error("GZIP output exceeds the decompression limit.");
  const chunks: Uint8Array[] = [];
  let produced = 0;
  const gunzip = new Gunzip((chunk) => {
    produced += chunk.length;
    if (produced > maxBytes) {
      throw new Error("GZIP output exceeds the decompression limit.");
    }
    chunks.push(chunk);
  });
  try {
    gunzip.push(input, true);
  } catch (error) {
    if (
      error instanceof Error &&
      error.message === "GZIP output exceeds the decompression limit."
    )
      throw error;
    throw error;
  }
  const output = new Uint8Array(produced);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.length;
  }
  return {
    bytes: output,
    originalSize: output.length,
    compressedSize: input.length,
  };
}

export function inspectArchiveBytes(bytes: Uint8Array) {
  const detected = detectFileFormat({ bytes });
  if (detected.format === "gzip") {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    return {
      format: "gzip",
      valid: bytes.length >= 18 && bytes[0] === 0x1f && bytes[1] === 0x8b,
      originalSize:
        bytes.length >= 4 ? view.getUint32(bytes.length - 4, true) : 0,
      compressedSize: bytes.length,
      entryCount: 1,
      entries: [],
    };
  }
  return inspectZip(bytes);
}

export function hexChecksum(bytes: Uint8Array) {
  return checksumSha256(bytes);
}

export * from "./tar.ts";
export { crc32, crc32Hex } from "@utilora/file-core";
