# File Comparison

## Binary comparison

`compareBytes(a, b)` in `file-core/binary.ts` returns:

- equal flag, both lengths and compared bytes;
- first differing offset (or the overlap boundary when one file is a prefix);
- difference count across the overlap plus the length difference;
- SHA-256 of each file.

The scan is linear and runs on the bytes supplied by the runtime, capped at
16 MB per file. It compares bytes, not documents or images: two files that look
identical in a viewer can still differ, and a PDF with different bytes can
render identically.

## Duplicate detection

`duplicate_file_finder` groups files in two stages:

1. Group by exact byte length.
2. Within each size group, compute SHA-256 and group matching digests.

The report shows each duplicate group (size, digest, filenames, count), the
number of redundant files and potential savings = size × (count − 1). Every
file's size and digest are listed.

Boundaries:

- Exact byte duplicates only. Similar images, re-encoded media or edited
  documents are not matched.
- Filenames are never used as evidence.
- Nothing is deleted; the tool only reports.
- A SHA-256 match is treated as identical without a second byte-by-byte pass
  (a collision is computationally infeasible). The report says "verified by
  size + SHA-256".

## Practical limits

Up to 20 files per run, 16 MB each in the registry tool. Hashing is incremental
per file.
