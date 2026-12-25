/**
 * TAR (USTAR) creation, inspection and safe extraction.
 *
 * TAR is an uncompressed multi-file archive; TAR.GZ is a TAR wrapped in a
 * GZIP stream. Extraction preflights every header (checksum, bounds, path
 * traversal, entry count, total size) before copying any bytes.
 */
import {
  checksumSha256,
  detectFileFormat,
  sanitizeFilename,
  toUint8Array,
} from "@utilora/file-core";
import {
  DEFAULT_ARCHIVE_LIMITS,
  gzipBytes,
  gunzipBytes,
  sanitizeZipPath,
  type ArchiveLimits,
  type ExtractedFile,
} from "./index.ts";

const BLOCK = 512;

export type TarEntryType = "file" | "directory" | "symlink" | "other";

export type TarInspectionEntry = {
  name: string;
  safePath: string;
  type: TarEntryType;
  size: number;
  mode: number;
  mtime: number;
  offset: number;
  unsafe: boolean;
  issues: string[];
};

export type TarInspection = {
  valid: boolean;
  entryCount: number;
  totalBytes: number;
  entries: TarInspectionEntry[];
  errors: string[];
  warnings: string[];
};

function octal(view: DataView, offset: number, length: number): number {
  let value = 0;
  let digits = 0;
  for (let index = 0; index < length; index += 1) {
    const byte = view.getUint8(offset + index);
    if (byte === 0 || byte === 0x20) {
      if (digits > 0) break;
      continue;
    }
    if (byte < 0x30 || byte > 0x37)
      throw new Error("Invalid octal field in TAR header.");
    value = value * 8 + (byte - 0x30);
    digits += 1;
  }
  return value;
}

function readString(bytes: Uint8Array, offset: number, length: number): string {
  const slice = bytes.subarray(offset, offset + length);
  const end = slice.indexOf(0);
  const value = end === -1 ? slice : slice.subarray(0, end);
  return new TextDecoder("utf-8", { fatal: false }).decode(value).trim();
}

function headerChecksum(header: Uint8Array): number {
  let sum = 0;
  for (let index = 0; index < BLOCK; index += 1) {
    // The checksum field itself is treated as spaces.
    sum += index >= 148 && index < 156 ? 0x20 : (header[index] ?? 0);
  }
  return sum;
}

export function inspectTar(
  input: Uint8Array | ArrayLike<number>,
  options: Partial<ArchiveLimits> = {},
): TarInspection {
  const bytes = toUint8Array(input);
  const limits = { ...DEFAULT_ARCHIVE_LIMITS, ...options };
  const errors: string[] = [];
  const warnings: string[] = [];
  const entries: TarInspectionEntry[] = [];
  if (bytes.length > limits.maxInputBytes)
    return {
      valid: false,
      entryCount: 0,
      totalBytes: 0,
      entries,
      errors: [`Archive exceeds the ${limits.maxInputBytes} byte input limit.`],
      warnings,
    };
  let offset = 0;
  let totalBytes = 0;
  let zeroBlocks = 0;
  while (offset + BLOCK <= bytes.length) {
    const header = bytes.subarray(offset, offset + BLOCK);
    if (header.every((byte) => byte === 0)) {
      zeroBlocks += 1;
      offset += BLOCK;
      if (zeroBlocks >= 2) break;
      continue;
    }
    zeroBlocks = 0;
    const view = new DataView(
      header.buffer,
      header.byteOffset,
      header.byteLength,
    );
    const stored = octal(view, 148, 8);
    const computed = headerChecksum(header);
    if (stored !== computed) {
      errors.push(
        `Header checksum mismatch at offset ${offset} (stored ${stored}, computed ${computed}).`,
      );
      break;
    }
    const name = readString(header, 0, 100);
    const prefix = readString(header, 345, 155);
    const fullName = prefix ? `${prefix}/${name}` : name;
    const mode = octal(view, 100, 8);
    const size = octal(view, 124, 12);
    const mtime = octal(view, 136, 12);
    const flag = String.fromCharCode(header[156] ?? 0x30);
    const type: TarEntryType =
      flag === "0" || flag === "\u0000"
        ? "file"
        : flag === "5"
          ? "directory"
          : flag === "2"
            ? "symlink"
            : flag === "1"
              ? "other"
              : "other";
    const path = sanitizeZipPath(fullName || "file");
    const issues = [...path.issues];
    let blocking = issues.length > 0;
    if (type === "symlink" || type === "other") {
      issues.push("Links and special entries are not extracted.");
      blocking = true;
    }
    if (size > limits.maxEntryBytes) {
      issues.push("Entry exceeds the uncompressed size limit.");
      blocking = true;
    }
    if (offset + BLOCK + size > bytes.length) {
      issues.push("Entry data is out of bounds.");
      blocking = true;
    }
    if (entries.length >= limits.maxEntries) {
      errors.push(`Archive has more than ${limits.maxEntries} entries.`);
      break;
    }
    totalBytes += size;
    if (totalBytes > limits.maxTotalBytes) {
      errors.push("Archive total uncompressed size exceeds the limit.");
      break;
    }
    if (blocking) errors.push(`${fullName}: ${issues.join(" ")}`);
    else if (issues.length) warnings.push(`${fullName}: ${issues.join(" ")}`);
    entries.push({
      name: fullName,
      safePath: path.path,
      type,
      size,
      mode,
      mtime,
      offset: offset + BLOCK,
      unsafe: blocking || !path.safe,
      issues,
    });
    offset += BLOCK + Math.ceil(size / BLOCK) * BLOCK;
  }
  if (entries.length === 0 && errors.length === 0)
    errors.push("No valid TAR entries were found.");
  if (zeroBlocks < 2 && entries.length > 0)
    warnings.push("TAR end-of-archive marker is missing or truncated.");
  return {
    valid: errors.length === 0,
    entryCount: entries.length,
    totalBytes,
    entries,
    errors,
    warnings,
  };
}

export function extractTar(
  input: Uint8Array | ArrayLike<number>,
  options: Partial<ArchiveLimits> & {
    selected?: string[];
    maxExtractedFiles?: number;
  } = {},
): { files: ExtractedFile[]; skipped: string[]; inspection: TarInspection } {
  const bytes = toUint8Array(input);
  const inspection = inspectTar(bytes, options);
  if (!inspection.valid)
    throw new Error(
      inspection.errors[0] ?? "Archive failed safety validation.",
    );
  const limits = { ...DEFAULT_ARCHIVE_LIMITS, ...options };
  const selected = options.selected
    ? new Set(options.selected.map((name) => name.replace(/\\/g, "/")))
    : null;
  const maxFiles = options.maxExtractedFiles ?? 200;
  const skipped: string[] = [];
  const files: ExtractedFile[] = [];
  let total = 0;
  for (const entry of inspection.entries) {
    if (entry.type !== "file") {
      skipped.push(`${entry.name} (${entry.type})`);
      continue;
    }
    if (selected && !selected.has(entry.name)) {
      skipped.push(`${entry.name} (not selected)`);
      continue;
    }
    if (entry.unsafe) {
      skipped.push(`${entry.name} (${entry.issues.join(" ")})`);
      continue;
    }
    if (files.length >= maxFiles)
      throw new Error("Archive has more files than this operation allows.");
    const data = bytes.subarray(entry.offset, entry.offset + entry.size);
    total += data.length;
    if (total > limits.maxTotalBytes)
      throw new Error("Extracted archive exceeds the total size limit.");
    const detected = detectFileFormat({ bytes: data, name: entry.name });
    files.push({
      name: entry.name,
      safeName: sanitizeFilename(entry.name.split("/").pop() ?? "file"),
      format: detected.format,
      mime: detected.mime,
      bytes: data,
      size: data.length,
      checksum: checksumSha256(data),
    });
  }
  return { files, skipped, inspection };
}

function encodeOctal(value: number, length: number): Uint8Array {
  if (!Number.isFinite(value) || value < 0)
    throw new Error("TAR header values must be non-negative.");
  const digits = Math.max(0, length - 1);
  const text = Math.floor(value).toString(8).padStart(digits, "0");
  if (text.length > digits) throw new Error("TAR header value is too large.");
  return new TextEncoder().encode(`${text}\0`);
}

function writeString(
  header: Uint8Array,
  offset: number,
  length: number,
  value: string,
) {
  const bytes = new TextEncoder().encode(value);
  if (bytes.length > length)
    throw new Error(`TAR header field is too long: ${value}`);
  header.set(bytes.subarray(0, length), offset);
}

function buildHeader(
  name: string,
  size: number,
  mode: number,
  mtime: number,
): Uint8Array {
  const header = new Uint8Array(BLOCK);
  let prefix = "";
  let shortName = name;
  if (new TextEncoder().encode(name).length > 100) {
    const slash = name.lastIndexOf("/");
    if (slash <= 0) throw new Error(`TAR entry name is too long: ${name}`);
    prefix = name.slice(0, slash);
    shortName = name.slice(slash + 1);
    if (
      new TextEncoder().encode(prefix).length > 155 ||
      new TextEncoder().encode(shortName).length > 100
    )
      throw new Error(`TAR entry name is too long: ${name}`);
  }
  writeString(header, 0, 100, shortName);
  header.set(encodeOctal(mode, 8), 100);
  header.set(encodeOctal(0, 8), 108);
  header.set(encodeOctal(0, 8), 116);
  header.set(encodeOctal(size, 12), 124);
  header.set(encodeOctal(mtime, 12), 136);
  header.set(new TextEncoder().encode("        "), 148);
  header[156] = 0x30; // regular file
  writeString(header, 257, 6, "ustar");
  header[262] = 0;
  writeString(header, 263, 2, "00");
  writeString(header, 265, 32, "utilora");
  writeString(header, 297, 32, "utilora");
  header.set(encodeOctal(0, 8), 329);
  header.set(encodeOctal(0, 8), 337);
  writeString(header, 345, 155, prefix);
  const checksum = headerChecksum(header);
  const checksumText = `${checksum.toString(8).padStart(6, "0")}\0 `;
  header.set(new TextEncoder().encode(checksumText), 148);
  return header;
}

export type TarSourceFile = {
  name: string;
  bytes: Uint8Array | ArrayLike<number>;
  mode?: number;
  mtime?: number;
};

/** Create an uncompressed USTAR archive from named files. */
export function createTar(
  files: TarSourceFile[],
  options: { maxTotalBytes?: number } = {},
): {
  bytes: Uint8Array;
  size: number;
  entryCount: number;
  originalSize: number;
} {
  if (files.length === 0)
    throw new Error("Add at least one file to create a TAR archive.");
  if (files.length > DEFAULT_ARCHIVE_LIMITS.maxEntries)
    throw new Error(
      `A TAR archive can contain at most ${DEFAULT_ARCHIVE_LIMITS.maxEntries} files.`,
    );
  const maxTotal = options.maxTotalBytes ?? 64 * 1024 * 1024;
  const parts: Uint8Array[] = [];
  const used = new Set<string>();
  let total = 0;
  for (const file of files) {
    const bytes = toUint8Array(file.bytes);
    total += bytes.length;
    if (total > maxTotal)
      throw new Error(`Combined files exceed the ${maxTotal} byte limit.`);
    const path = sanitizeZipPath(file.name);
    if (!path.safe) throw new Error(`Unsafe archive path: ${file.name}`);
    let name = path.path.replace(/\/$/, "");
    if (used.has(name)) {
      const dot = name.lastIndexOf(".");
      const stem = dot > 0 ? name.slice(0, dot) : name;
      const extension = dot > 0 ? name.slice(dot) : "";
      let index = 2;
      while (used.has(`${stem}-${index}${extension}`)) index += 1;
      name = `${stem}-${index}${extension}`;
    }
    used.add(name);
    const mtime = Math.max(0, Math.floor((file.mtime ?? 0) / 1000));
    parts.push(buildHeader(name, bytes.length, file.mode ?? 0o644, mtime));
    parts.push(bytes);
    const padding = (BLOCK - (bytes.length % BLOCK)) % BLOCK;
    if (padding) parts.push(new Uint8Array(padding));
  }
  parts.push(new Uint8Array(BLOCK * 2));
  const size = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(size);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return {
    bytes: output,
    size,
    entryCount: files.length,
    originalSize: total,
  };
}

export function createTarGz(
  files: TarSourceFile[],
  options: { level?: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 } = {},
) {
  const tar = createTar(files);
  const gzip = gzipBytes(tar.bytes, options.level ?? 6);
  return {
    ...gzip,
    entryCount: tar.entryCount,
    tarSize: tar.size,
    originalSize: tar.originalSize,
  };
}

export function extractTarGz(
  input: Uint8Array,
  options: Partial<ArchiveLimits> & {
    selected?: string[];
    maxExtractedFiles?: number;
    maxBytes?: number;
  } = {},
) {
  const decompressed = gunzipBytes(input, { maxBytes: options.maxBytes });
  return {
    ...extractTar(decompressed.bytes, options),
    compressedSize: input.length,
    tarSize: decompressed.originalSize,
  };
}

export function tarEntryNameIsSafe(name: string) {
  return sanitizeZipPath(name).safe;
}
