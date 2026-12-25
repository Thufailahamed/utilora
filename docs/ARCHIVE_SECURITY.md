# Archive Security

Archive handling is a high-risk capability. Every archive is inspected before
any content is extracted.

## ZIP

`inspectZip` parses the central directory (never trusting local headers) and
checks:

- End-of-central-directory bounds, entry count (engine max 500) and central
  directory size.
- **ZIP Slip / path traversal:** absolute paths, drive letters, `..` segments,
  `.` segments, NUL bytes, overlong names. `sanitizeZipPath` produces a safe
  path and records every issue.
- **Decompression bombs:** per-entry uncompressed size (32 MB), total
  uncompressed size (128 MB), compression ratio (1000:1), input size (64 MB
  engine default; registry tools pass 16 MB). Entry and total caps are the hard
  bound; the ratio is a secondary heuristic because repetitive text can
  legitimately compress beyond 100:1.
- **Encrypted entries:** rejected (`flag & 1`), never brute-forced.
- Unsupported compression methods are rejected instead of guessed.
- Nested archives are detected by extension and skipped unless explicitly
  allowed.

`extractZip` refuses the whole archive if inspection reports a blocking error,
filters out unsafe entries, re-checks sizes while extracting and caps the number
of extracted files (200 in the registry tools).

## TAR / TAR.GZ

`inspectTar` validates each 512-byte header:

- Octal fields and the stored header checksum against the computed checksum.
- Entry data bounds against the archive length.
- Path safety through the same `sanitizeZipPath`.
- Entry count, per-entry and total size limits.

Symbolic links, hard links and special entries are never extracted. PAX
extension headers are not interpreted (they are skipped as unsupported
entries). TAR.GZ decompression uses the GZIP ceiling before TAR inspection.

## GZIP

`gunzipBytes` preflights the declared ISIZE (mod 2^32) and enforces a hard
streaming ceiling while inflating, so a lying header cannot exhaust memory.

## 7Z

Not supported. No maintained 7z decoder is installed, and a file renamed to
`.7z` is never treated as an archive. The `seven_zip_extractor` catalog entry is
unpublished until a verified decoder is added (see `PHASE_6_HANDOFF.md`).

## Operational rules

- Extraction happens in memory; nothing is written to a privileged location.
- No archive entry is executed.
- Existing files are never overwritten: outputs are downloads or uniquely
  named ZIP entries.
- Malformed headers produce a clear error, not a partial silent result.
