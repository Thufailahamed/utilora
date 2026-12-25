# File Security

All user files are treated as potentially sensitive and potentially malicious.

## Inputs

- Format detection uses magic bytes and structure, never the filename alone.
- Validation policies check the detected format, declared MIME and size before
  processing.
- Nothing is uploaded automatically. Files stay in the browser (or the local
  process); they reach the API/MCP only when the user calls those interfaces.
- Structured `fileId` references are resolved only through the runtime's
  authorized file store, which is owner-scoped and expiring.

## Archives

See `ARCHIVE_SECURITY.md`: path traversal, absolute paths, symlinks,
decompression bombs, entry counts, compression ratios, encrypted entries,
unsupported methods and nested archives are all bounded or rejected before
extraction. 7Z is not supported and is never faked.

## Binary and encoded data

- Base64/hex helpers validate characters, lengths and output limits instead of
  silently discarding invalid input.
- The hex editor is bounds-checked and writes a copy; the original is never
  overwritten.
- Inspected binaries are never executed.

## Documents and spreadsheets

- OOXML containers are parsed as ZIP + strict XML; macros and external links
  are ignored, never executed or fetched.
- Formula cells are exported as cached values or formula text, never
  evaluated.
- XLSX creation writes literal strings, preventing formula injection.
- CSV/TSV exports neutralize formulas by default with an explicit opt-out.
- Password-protected and legacy Office formats are rejected.

## Outputs

- Output files are downloads or uniquely named archive entries; existing files
  are not overwritten by the tool.
- Size and entry limits bound memory use.
- Temporary files expire and can be cleared from Settings.

## Privacy

No file contents, filenames, checksums or extracted metadata are logged or sent
to analytics. No user content is used for marketing or model training.

## Not claimed

File-type detection is not malware scanning. Entropy alone cannot identify
encryption or malware. Checksum matches prove byte equality with an expected
value, not trustworthiness.
