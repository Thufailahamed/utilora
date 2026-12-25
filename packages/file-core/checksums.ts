/**
 * Checksums for file and text verification.
 *
 * SHA-256/384/512 are suitable for integrity and security use. MD5, SHA-1 and
 * CRC32 are kept for legacy compatibility and error detection only.
 */
import { sha256, sha384, sha512 } from "@noble/hashes/sha2.js";
import { md5, sha1 } from "@noble/hashes/legacy.js";
import { bytesToHex } from "@noble/hashes/utils.js";

export type ChecksumAlgorithm =
  "sha256" | "sha384" | "sha512" | "sha1" | "md5" | "crc32";

export const CHECKSUM_ALGORITHMS: ChecksumAlgorithm[] = [
  "sha256",
  "sha384",
  "sha512",
  "sha1",
  "md5",
  "crc32",
];

export const LEGACY_CHECKSUM_ALGORITHMS: ChecksumAlgorithm[] = [
  "sha1",
  "md5",
  "crc32",
];

let crcTableCache: Uint32Array | null = null;

function crcTable(): Uint32Array {
  if (crcTableCache) return crcTableCache;
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n += 1) {
    let value = n;
    for (let bit = 0; bit < 8; bit += 1)
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    table[n] = value >>> 0;
  }
  crcTableCache = table;
  return table;
}

/** Continue a CRC32 (IEEE) state. Start with 0xffffffff, xor the result. */
export function crc32Update(state: number, bytes: Uint8Array): number {
  const table = crcTable();
  let crc = state >>> 0;
  for (let index = 0; index < bytes.length; index += 1)
    crc = (table[(crc ^ (bytes[index] ?? 0)) & 0xff] ?? 0) ^ (crc >>> 8);
  return crc >>> 0;
}

/** CRC32 (IEEE) as an unsigned number. */
export function crc32(bytes: Uint8Array): number {
  return (crc32Update(0xffffffff, bytes) ^ 0xffffffff) >>> 0;
}

export function crc32Hex(bytes: Uint8Array): string {
  return crc32(bytes).toString(16).padStart(8, "0");
}

type Hasher = { update(data: Uint8Array): unknown; digest(): Uint8Array };

function createHasher(algorithm: Exclude<ChecksumAlgorithm, "crc32">): Hasher {
  switch (algorithm) {
    case "sha256":
      return sha256.create();
    case "sha384":
      return sha384.create();
    case "sha512":
      return sha512.create();
    case "sha1":
      return sha1.create();
    case "md5":
      return md5.create();
  }
}

export type IncrementalChecksum = {
  algorithm: ChecksumAlgorithm;
  update(bytes: Uint8Array): void;
  digest(): string;
};

/** Incremental hashing so large files never need one giant copy. */
export function createChecksum(
  algorithm: ChecksumAlgorithm = "sha256",
): IncrementalChecksum {
  if (algorithm === "crc32") {
    let state = 0xffffffff;
    return {
      algorithm,
      update(bytes) {
        state = crc32Update(state, bytes);
      },
      digest() {
        return ((state ^ 0xffffffff) >>> 0).toString(16).padStart(8, "0");
      },
    };
  }
  const hasher = createHasher(algorithm);
  return {
    algorithm,
    update(bytes) {
      hasher.update(bytes);
    },
    digest() {
      return bytesToHex(hasher.digest());
    },
  };
}

export function checksumBytes(
  bytes: Uint8Array,
  algorithm: ChecksumAlgorithm = "sha256",
): string {
  const checksum = createChecksum(algorithm);
  checksum.update(bytes);
  return checksum.digest();
}

const HEX_LENGTHS: Record<number, ChecksumAlgorithm> = {
  8: "crc32",
  32: "md5",
  40: "sha1",
  64: "sha256",
  96: "sha384",
  128: "sha512",
};

/** Normalize an expected checksum: strip labels, whitespace and 0x prefixes. */
export function normalizeChecksum(expected: string): string {
  const value = expected.includes("=")
    ? expected.slice(expected.lastIndexOf("=") + 1)
    : expected.replace(/^[a-zA-Z0-9-]+:\s*/, "");
  return value
    .replace(/0x/gi, "")
    .replace(/[^0-9a-fA-F]/g, "")
    .toLowerCase();
}

export function guessChecksumAlgorithm(
  expected: string,
): ChecksumAlgorithm | null {
  const normalized = normalizeChecksum(expected);
  return HEX_LENGTHS[normalized.length] ?? null;
}

export type ChecksumVerification = {
  match: boolean;
  algorithm: ChecksumAlgorithm | null;
  expected: string;
  actual: string | null;
  reason?: string;
};

export function verifyChecksum(
  bytes: Uint8Array,
  expected: string,
  algorithm?: ChecksumAlgorithm,
): ChecksumVerification {
  const normalized = normalizeChecksum(expected);
  const resolved = algorithm ?? guessChecksumAlgorithm(expected);
  if (!resolved)
    return {
      match: false,
      algorithm: null,
      expected: normalized,
      actual: null,
      reason:
        "Could not recognize the checksum length. Supported: CRC32, MD5, SHA-1, SHA-256, SHA-384, SHA-512.",
    };
  const actual = checksumBytes(bytes, resolved);
  return {
    match: normalized === actual,
    algorithm: resolved,
    expected: normalized,
    actual,
  };
}
