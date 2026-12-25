/**
 * Binary and encoding helpers shared by file tools.
 *
 * Base64 and hexadecimal are representations, not encryption: they provide no
 * confidentiality. All functions are pure and work in every runtime.
 */
import { checksumBytes } from "./checksums.ts";

const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const BASE64_LOOKUP = new Map(
  [...BASE64_ALPHABET].map((char, index) => [char, index]),
);

export const MAX_ENCODED_FILE_BYTES = 16 * 1024 * 1024;

/** Encode bytes as standard padded Base64 without Buffer or btoa. */
export function bytesToBase64(bytes: Uint8Array): string {
  if (bytes.length > MAX_ENCODED_FILE_BYTES)
    throw new Error("File exceeds the 16 MB encoding limit.");
  const parts: string[] = [];
  let chunk = "";
  for (let index = 0; index < bytes.length; index += 3) {
    const a = bytes[index] ?? 0;
    const b = bytes[index + 1];
    const c = bytes[index + 2];
    const triple = (a << 16) | ((b ?? 0) << 8) | (c ?? 0);
    chunk +=
      (BASE64_ALPHABET[(triple >> 18) & 63] ?? "") +
      (BASE64_ALPHABET[(triple >> 12) & 63] ?? "") +
      (b === undefined ? "=" : (BASE64_ALPHABET[(triple >> 6) & 63] ?? "")) +
      (c === undefined ? "=" : (BASE64_ALPHABET[triple & 63] ?? ""));
    if (chunk.length >= 8192) {
      parts.push(chunk);
      chunk = "";
    }
  }
  parts.push(chunk);
  return parts.join("");
}

export function base64ToBytes(value: string): Uint8Array {
  let text = value.trim();
  const dataUrl = text.match(/^data:([^,;]*)(?:;[^,]*)?;base64,/i);
  if (dataUrl) text = text.slice(dataUrl[0].length);
  text = text
    .replace(/\s+/g, "")
    .replace(/-/g, "+")
    .replace(/_/g, "/")
    .replace(/=+$/, "");
  if (text.length % 4 === 1) throw new Error("Invalid Base64 length.");
  const bytes: number[] = [];
  let buffer = 0;
  let bits = 0;
  for (const char of text) {
    const value = BASE64_LOOKUP.get(char);
    if (value === undefined)
      throw new Error(`Invalid Base64 character: ${char}`);
    buffer = (buffer << 6) | value;
    bits += 6;
    if (bits >= 8) {
      bits -= 8;
      bytes.push((buffer >> bits) & 0xff);
    }
  }
  if (bytes.length > MAX_ENCODED_FILE_BYTES)
    throw new Error("Decoded file exceeds the 16 MB limit.");
  return Uint8Array.from(bytes);
}

export type HexFormatOptions = {
  separator?: string;
  uppercase?: boolean;
  groupSize?: number;
};

export function bytesToHex(
  bytes: Uint8Array,
  options: HexFormatOptions = {},
): string {
  const { separator = "", uppercase = false, groupSize = 1 } = options;
  if (bytes.length > MAX_ENCODED_FILE_BYTES)
    throw new Error("File exceeds the 16 MB encoding limit.");
  const values: string[] = [];
  for (const byte of bytes) values.push(byte.toString(16).padStart(2, "0"));
  const grouped: string[] = [];
  const size = Math.min(256, Math.max(1, Math.trunc(groupSize)));
  for (let index = 0; index < values.length; index += size)
    grouped.push(values.slice(index, index + size).join(separator));
  const output = grouped.join(separator);
  return uppercase ? output.toUpperCase() : output;
}

export function hexToBytes(value: string): Uint8Array {
  const cleaned = value
    .replace(/0x/gi, "")
    .replace(/[\s,;:_-]+/g, "")
    .trim();
  if (!cleaned) return new Uint8Array();
  if (!/^[0-9a-fA-F]+$/.test(cleaned))
    throw new Error("Hexadecimal input contains non-hex characters.");
  if (cleaned.length % 2 !== 0)
    throw new Error("Hexadecimal input must contain pairs of digits.");
  if (cleaned.length / 2 > MAX_ENCODED_FILE_BYTES)
    throw new Error("Decoded file exceeds the 16 MB limit.");
  const bytes = new Uint8Array(cleaned.length / 2);
  for (let index = 0; index < cleaned.length; index += 2)
    bytes[index / 2] = Number.parseInt(cleaned.slice(index, index + 2), 16);
  return bytes;
}

export type BinaryComparison = {
  equal: boolean;
  lengthA: number;
  lengthB: number;
  comparedBytes: number;
  firstDifference: number | null;
  differenceCount: number;
  checksumA: string;
  checksumB: string;
};

/** Compare two byte sequences. Differences are counted across the overlap. */
export function compareBytes(a: Uint8Array, b: Uint8Array): BinaryComparison {
  const overlap = Math.min(a.length, b.length);
  let firstDifference: number | null = null;
  let differenceCount = 0;
  for (let index = 0; index < overlap; index += 1) {
    if (a[index] !== b[index]) {
      if (firstDifference === null) firstDifference = index;
      differenceCount += 1;
    }
  }
  if (a.length !== b.length) {
    differenceCount += Math.abs(a.length - b.length);
    if (firstDifference === null) firstDifference = overlap;
  }
  return {
    equal: a.length === b.length && differenceCount === 0,
    lengthA: a.length,
    lengthB: b.length,
    comparedBytes: overlap,
    firstDifference,
    differenceCount,
    checksumA: checksumBytes(a, "sha256"),
    checksumB: checksumBytes(b, "sha256"),
  };
}

export type EntropyBin = { byte: number; count: number; probability: number };

export type EntropyReport = {
  entropy: number;
  maxEntropy: number;
  normalized: number;
  size: number;
  distinctBytes: number;
  mostCommon: EntropyBin[];
};

/** Shannon entropy over the byte distribution (bits per byte, 0–8). */
export function shannonEntropy(bytes: Uint8Array): EntropyReport {
  const counts = new Uint32Array(256);
  for (const byte of bytes) counts[byte] = (counts[byte] ?? 0) + 1;
  const size = bytes.length;
  let entropy = 0;
  let distinctBytes = 0;
  const distribution: EntropyBin[] = [];
  for (let byte = 0; byte < 256; byte += 1) {
    const count = counts[byte] ?? 0;
    if (count === 0) continue;
    distinctBytes += 1;
    const probability = count / size;
    entropy -= probability * Math.log2(probability);
    distribution.push({ byte, count, probability });
  }
  distribution.sort((a, b) => b.count - a.count);
  return {
    entropy: size === 0 ? 0 : Math.round(entropy * 10000) / 10000,
    maxEntropy: 8,
    normalized: size === 0 ? 0 : Math.round((entropy / 8) * 10000) / 10000,
    size,
    distinctBytes,
    mostCommon: distribution.slice(0, 16),
  };
}

export type SplitPart = {
  index: number;
  name: string;
  size: number;
  checksum: string;
  bytes: Uint8Array;
};

export type SplitManifest = {
  version: 1;
  originalName: string;
  originalSize: number;
  originalChecksum: string;
  partCount: number;
  parts: { index: number; name: string; size: number; checksum: string }[];
};

export type SplitOptions = {
  chunkSize?: number;
  parts?: number;
  baseName?: string;
  maxParts?: number;
};

/** Split bytes into ordered parts without duplicating the whole buffer. */
export function splitBytes(
  bytes: Uint8Array,
  options: SplitOptions = {},
): { parts: SplitPart[]; manifest: SplitManifest } {
  const maxParts = Math.min(1000, Math.max(1, options.maxParts ?? 100));
  let chunkSize = options.chunkSize ?? 0;
  if (options.parts) {
    if (options.parts < 1 || options.parts > maxParts)
      throw new Error(`Part count must be between 1 and ${maxParts}.`);
    chunkSize = Math.ceil(bytes.length / options.parts);
  }
  if (!chunkSize || chunkSize < 1)
    chunkSize = Math.max(1, Math.ceil(bytes.length / 2));
  if (chunkSize > MAX_ENCODED_FILE_BYTES)
    throw new Error("Chunk size exceeds the supported limit.");
  const count = Math.max(1, Math.ceil(bytes.length / chunkSize));
  if (count > maxParts)
    throw new Error(`This split would create more than ${maxParts} parts.`);
  const baseName = (options.baseName ?? "part").replace(/[^\w.-]+/g, "-");
  const width = String(count).length;
  const parts: SplitPart[] = [];
  for (let index = 0; index < count; index += 1) {
    const slice = bytes.subarray(
      index * chunkSize,
      Math.min(bytes.length, (index + 1) * chunkSize),
    );
    parts.push({
      index,
      name: `${baseName}.${String(index + 1).padStart(width, "0")}`,
      size: slice.length,
      checksum: checksumBytes(slice, "sha256"),
      bytes: slice,
    });
  }
  return {
    parts,
    manifest: {
      version: 1,
      originalName: options.baseName ?? "file",
      originalSize: bytes.length,
      originalChecksum: checksumBytes(bytes, "sha256"),
      partCount: parts.length,
      parts: parts.map(({ index, name, size, checksum }) => ({
        index,
        name,
        size,
        checksum,
      })),
    },
  };
}

export type JoinPart = {
  index?: number;
  name?: string;
  bytes: Uint8Array;
};

export type JoinResult = {
  bytes: Uint8Array;
  size: number;
  checksum: string;
  partCount: number;
  warnings: string[];
};

/** Join ordered parts, validating duplicates, gaps and an optional manifest. */
export function joinBytes(
  parts: JoinPart[],
  manifest?: SplitManifest,
): JoinResult {
  if (parts.length === 0) throw new Error("Add at least one part to join.");
  const warnings: string[] = [];
  const indexed = parts.map((part, position) => ({
    ...part,
    index: part.index ?? position,
  }));
  const seen = new Set<number>();
  for (const part of indexed) {
    if (seen.has(part.index))
      throw new Error(`Duplicate part index ${part.index}.`);
    seen.add(part.index);
  }
  indexed.sort((a, b) => a.index - b.index);
  for (let expected = 0; expected < indexed.length; expected += 1) {
    if (!seen.has(expected))
      throw new Error(`Missing part ${expected + 1} of ${indexed.length}.`);
  }
  if (manifest) {
    if (manifest.partCount !== indexed.length)
      throw new Error(
        `Manifest expects ${manifest.partCount} parts but ${indexed.length} were provided.`,
      );
    for (const part of indexed) {
      const expected = manifest.parts.find((item) => item.index === part.index);
      if (!expected)
        throw new Error(`Part ${part.index + 1} is not in the manifest.`);
      if (expected.size !== part.bytes.length)
        throw new Error(`Part ${part.index + 1} has the wrong size.`);
      if (checksumBytes(part.bytes, "sha256") !== expected.checksum)
        throw new Error(`Part ${part.index + 1} failed checksum validation.`);
    }
  }
  const size = indexed.reduce((sum, part) => sum + part.bytes.length, 0);
  if (size > MAX_ENCODED_FILE_BYTES)
    throw new Error("Joined file exceeds the 16 MB limit.");
  const output = new Uint8Array(size);
  let offset = 0;
  for (const part of indexed) {
    output.set(part.bytes, offset);
    offset += part.bytes.length;
  }
  const checksum = checksumBytes(output, "sha256");
  if (manifest) {
    if (manifest.originalSize !== size)
      throw new Error("Joined size does not match the manifest.");
    if (manifest.originalChecksum !== checksum)
      throw new Error("Joined file does not match the original checksum.");
  } else if (indexed.length > 1) {
    warnings.push(
      "No manifest supplied; part order is assumed from filenames or selection order.",
    );
  }
  return { bytes: output, size, checksum, partCount: indexed.length, warnings };
}
