# Universal File Abstraction

`@utilora/file-core` defines `UniversalFileReference`, the shared file model used across browser, Node, Workers, API, MCP, CLI, R2 and future native adapters. The legacy `@utilora/platform-adapters` contract remains for existing modules; new file-processing tools must use `@utilora/file-core`.

## Model fields

`UniversalFileReference` includes: `id`, original `name`, `safeName`, declared MIME (`declaredMime`), detected MIME (`mime`), `format` (e.g. `pdf`, `png`, `jpeg`, `zip`, `docx`), `extension`, `category`, `size`, `lastModified?`, `source` (`browser`/`node`/`remote`/`r2`/`native`/`memory`), `storage` (`memory`/`indexeddb`/`opfs`/`node-temp`/`r2`/`remote`/`local-filesystem`), `storageKey?`, `ownerId?`, `temporary`, `expiresAt?`, `checksum?` (SHA-256 when requested), `metadata?` and optional `bytes?: Uint8Array`.

## Representation support

- Browser `File`/`Blob` → `fileToReference()` / workbench `FileSelection` reads into a `Uint8Array` (bounded by policy size). Thumbnails/previews create temporary object URLs that are revoked on unmount/change.
- `ArrayBuffer` / `Uint8Array` → `toUint8Array()` without copying when already a `Uint8Array`.
- Browser streams / Node streams → Node `streamAllowedFile()` returns a read stream inside an allowed root; future large-file streaming adapters can build on the same contract.
- Node files → `readAllowedFile(root, relativePath)` canonicalizes root/path with `realpath`, rejects traversal/symlinks (`O_NOFOLLOW`), enforces size and computes SHA-256.
- Remote/R2 → `storageKey`/`storage: "r2"`; API returns structured `fileId` references, never public URLs.
- Future native URIs → `source: "native"` + `storageKey` reserved.

## Avoid unnecessary copies / Base64

- Tool runtime passes `Uint8Array` in-process for browser tools and `fileId` structured references across API/MCP/jobs; binary files are never Base64-encoded in JSON for processing.
- API inline `bytes` arrays are a bounded compatibility fallback (4 MB request cap); larger files use authorized uploads (`POST /api/v1/files`) and `fileId` references.
- Legacy `sha256_checksum` and `image_inspector` still accept byte arrays (1 MB cap) and now SHA-256 also accepts `fileId`.
- `createActiveFileStore`/`webFiles` keep bytes in memory by default; optional browser `createBrowserTempStore` stores metadata in IndexedDB and bytes in OPFS when available (falling back to IndexedDB bytes).

## Naming and checksums

`sanitizeFilename()` normalizes Unicode (NFKC), strips control characters, replaces path separators/Windows-invalid characters, trims leading dots/trailing dots/spaces, handles reserved Windows device names (`CON`, `PRN`, …), bounds length while preserving extension and falls back to a safe name. `ensureExtension` avoids duplicate extensions. `checksumSha256()` uses `@noble/hashes` and returns lowercase hex.

## Format capabilities

`formatCapabilities(format)` distinguishes **detected**, **readable**, **editable** and **convertible** support. For example PDF is detected/readable/editable (structural operations) but not currently marked convertible; PNG/JPEG/WebP are readable/editable/convertible (WebP encode is browser-only); GIF is detected/readable but not edited; DOCX/XLSX/PPTX are detected but not currently read. The registry's `processing` hints and tool docs must stay aligned with this table instead of implying unsupported operations.
