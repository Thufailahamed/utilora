# Archive and Compression Engine

`@utilora/archive-engine` uses **fflate 0.8.4 (MIT)** for pure JS ZIP/GZIP operations with explicit safety limits; works in browser, Node, Worker and Cloudflare Worker.

## Safety model

`DEFAULT_ARCHIVE_LIMITS`: max input 64 MB, max entries 500, max entry uncompressed 32 MB, max total uncompressed 128 MB, max compression ratio 1000:1 (secondary heuristic; entry and total size caps are the hard bound), max nesting 1, `allowNestedArchives: false`. `inspectZip` parses the central directory manually with bounds checks before any decompression, rejects encrypted entries, unsupported methods, absolute/drive/NUL paths, `..` traversal, dot segments, long paths and entries exceeding limits; compressed size/ratio and total uncompressed size are validated. `extractZip` refuses invalid archives, blocks nested archives by default (skips and reports them) and re-checks actual decompressed sizes/total after inflation. `sanitizeZipPath` sanitizes display paths and marks unsafe inputs. `createZip` rejects unsafe names, enforces entry count (max 500), total input bytes (64 MB default), creates unique safe entry names (`name-2.ext`) and verifies the resulting archive with `inspectZip`.

## Capabilities

- `createZip(files, {level, maxTotalBytes})` → `{bytes, size, entryCount, originalSize, entries}` (deflate level default 6, store via 0).
- `inspectZip(bytes, limits)` → `{valid, entryCount, totalUncompressed, totalCompressed, entries[{name,safeName,safePath,directory,size,compressedSize,ratio,encrypted,nestedArchive,method,crc32,unsafe,issues}], errors, warnings}`.
- `extractZip(bytes, limits)` → `{files[{name,safeName,format,mime,bytes,size,checksum}], skipped, inspection}` with per-file SHA-256.
- `gzipBytes(bytes, level)` and `gunzipBytes(bytes, {maxBytes})`: GZIP with declared ISIZE precheck and streaming `Gunzip` hard output ceiling (64 MB default), prevents decompression bombs.
- `crc32` (now owned by file-core and re-exported), `hexChecksum` (SHA-256 via file-core), `inspectArchiveBytes` (ZIP/GZIP dispatch).
- **TAR (`tar.ts`):** `createTar(files, {maxTotalBytes})` writes USTAR headers (prefix/name split, octal fields, checksum), pads to 512-byte blocks and appends the two-block terminator; `inspectTar(bytes, limits)` validates header checksums, bounds, path safety, entry count and sizes; `extractTar(bytes, {selected, maxExtractedFiles})` extracts only validated regular files with per-file SHA-256; `createTarGz` / `extractTarGz` wrap the same TAR with GZIP. Symlinks, hard links and special entries are never extracted. TAR is uncompressed by nature.

## Reference tools

- `archive_zip_creator`: multi-file input (`bytes` or structured `fileId` per entry), compression deflate/store, safe naming (rename in UI), outputs `archive.zip` with real entry count/original size/reduction/entries; batch-capable hint; real per-file progress in the tool execute loop.
- `archive_zip_inspector`: read-only central-directory inspection without decompression; result UI flags unsafe/encrypted/nested entries and lists size/ratio/flags with warnings.
- Existing `sha256_checksum` serves as the file checksum generator (text, inline bytes or structured `fileId`), now with file resolver support.
- Phase 5 additions: `archive_zip_extractor`, `gzip_compressor`, `gzip_decompressor`, `tar_creator`, `tar_extractor`, `targz_creator`, `targz_extractor` (see `FILE_TOOL_CATALOG.md`).

## Limitations / deferred

- ZIP, GZIP, TAR and TAR.GZ are implemented; 7z/RAR/BZIP2/XZ are detected by file-core but not processed (no decoder installed). ZIP64 is not implemented (entries/offsets >4 GB unsupported); encrypted ZIPs are rejected rather than attacked/decrypted. PAX TAR headers are not interpreted.
- Store-level metadata (timestamps, permissions) is minimal; nested archive extraction is deferred by default.
- Tests cover valid round-trip, duplicate name suffix, path traversal (raw malicious ZIP), compression bomb ratio, GZIP round-trip/limit and workflow archive creation.
