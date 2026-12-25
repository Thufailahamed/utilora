# File Splitting and Joining

## Splitter

`file_splitter` uses `splitBytes(bytes, { chunkSize | parts, baseName })`.

- Split by number of parts (2–100) or by chunk size in bytes.
- Part names are `<base>.<zero-padded index>`.
- Each part records its index, name, size and SHA-256.
- The manifest is versioned JSON:

```json
{
  "version": 1,
  "originalName": "demo",
  "originalSize": 30,
  "originalChecksum": "…",
  "partCount": 3,
  "parts": [{ "index": 0, "name": "demo.1", "size": 10, "checksum": "…" }]
}
```

Parts are views over the original buffer, so splitting does not duplicate the
whole file in memory.

## Joiner

`file_joiner` uses `joinBytes(parts, manifest?)`.

- Parts are ordered by their provided index (or selection order).
- Duplicate indices and gaps are rejected.
- With a manifest it checks part count, each part's size and checksum, the
  final size and the final checksum against the original.
- Without a manifest it warns that order is assumed.
- Output is capped at 16 MB for this build.

## What is verified

A split → join round trip reproduces the exact original bytes, including
Unicode text and arbitrary binary data; this is asserted in
`tests/phase5-file-tools.test.ts`.

## What this is not

Generic binary joining is not PDF merging, audio concatenation or video
editing. Use the format-specific tools (for example `pdf_merge`) for those.
