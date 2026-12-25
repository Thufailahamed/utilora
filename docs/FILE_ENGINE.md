# File Engine

`@utilora/file-core` is the shared file foundation. Phase 5 extended it with
checksums and binary utilities; `@utilora/archive-engine` gained TAR support.

## `file-core/index.ts` (pre-existing)

- `UniversalFileReference` and `createFileReference`.
- `detectFileFormat({ bytes, name, mime })` using magic bytes, structure and
  declared hints; reports `confidence` and `declaredMismatch`.
- `FILE_POLICIES` + `validateFile` for format sniffing, MIME and size checks.
- `sanitizeFilename`, `fileExtension`, `ensureExtension`.
- Byte helpers (`toUint8Array`, `decodeUtf8`) and SHA-256.

## `file-core/checksums.ts` (new)

`ChecksumAlgorithm`: `sha256`, `sha384`, `sha512`, `sha1`, `md5`, `crc32`.

- `createChecksum(algorithm)` returns an incremental `{ update, digest }`
  object, so large files are hashed in chunks without another full copy.
- `checksumBytes`, `crc32`, `crc32Hex`, `normalizeChecksum`,
  `guessChecksumAlgorithm`, `verifyChecksum`.
- `LEGACY_CHECKSUM_ALGORITHMS` marks SHA-1, MD5 and CRC32 as unsuitable for
  modern security.

## `file-core/binary.ts` (new)

- `bytesToBase64` / `base64ToBytes` (pure JS, data-URL aware, validated).
- `bytesToHex` / `hexToBytes` (separators, grouping, case).
- `compareBytes` (lengths, first difference, difference count, SHA-256 each).
- `shannonEntropy` (bits per byte, normalized, most common bytes).
- `splitBytes` / `joinBytes` with per-part checksums, a versioned manifest,
  duplicate/missing-part detection and checksum verification.
- `MAX_ENCODED_FILE_BYTES` = 16 MB.

## `archive-engine`

- ZIP: `createZip`, `inspectZip`, `extractZip` (fflate + central-directory
  preflight).
- GZIP: `gzipBytes`, `gunzipBytes` (streaming decompression ceiling).
- TAR: `createTar`, `inspectTar`, `extractTar`, `createTarGz`, `extractTarGz`
  (USTAR writer/parser with header checksum, bounds and path validation).
- `crc32` is re-exported from file-core.

## `data-engine`

`parseTabular`, `csvToJson`, `jsonToCsv`, filtering, sorting, dedupe,
aggregation and chunked row processing. CSV/TSV and XLSX adapters in the
registry reuse it where applicable.

## Limits

| Limit                          | Value                                                      |
| ------------------------------ | ---------------------------------------------------------- |
| File per tool (default)        | 16 MB                                                      |
| Inline byte array              | 4 MB                                                       |
| Base64/hex encoding input      | 8 MB                                                       |
| Archive input (registry tools) | 16 MB                                                      |
| Archive entries                | 500 (engine), 200 extracted files                          |
| Archive entry                  | 32 MB (engine)                                             |
| Archive total uncompressed     | 128 MB (engine); registry extractors cap output at 16 MB   |
| Compression ratio              | 1000:1 (secondary heuristic; size caps are the hard bound) |
| Split parts                    | 100                                                        |
| Text tool input                | 250,000 characters                                         |
