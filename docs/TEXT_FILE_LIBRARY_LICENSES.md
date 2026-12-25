# Text and File Library Licenses

Phase 5 added **no new dependency**. It reuses libraries already present in the
workspace and implements the rest in original TypeScript.

| Library         | Version | License      | Used for                                       | Commercial note                  |
| --------------- | ------- | ------------ | ---------------------------------------------- | -------------------------------- |
| `fflate`        | ^0.8.4  | MIT          | ZIP, GZIP, Deflate in archive-engine           | Permissive; attribution required |
| `@noble/hashes` | ^2.0.0  | MIT          | SHA-256/384/512, SHA-1, MD5 in file-core       | Permissive                       |
| `papaparse`     | ^5.5.3  | MIT          | CSV records in data-engine                     | Permissive                       |
| `diff`          | ^8.0.2  | BSD-3-Clause | Line diff in the existing text difference tool | Permissive; notice required      |
| `qrcode`        | ^1.5.4  | MIT          | Existing QR tool                               | Permissive                       |
| `zod`           | ^4.2.0  | MIT          | Registry schemas                               | Permissive                       |

Standard platform APIs (no bundled license): `Intl.Segmenter`,
`TextEncoder`/`TextDecoder`, `Blob`/`URL`, `SpeechSynthesis`,
`CompressionStream` (not used; fflate is used instead for consistent bytes).

## Original implementations

The following are original Utilora code, not ports of third-party tools:

- Case conversion and identifier tokenization.
- Cleaning, extraction, comparison metrics and diffs.
- Markdown → HTML and HTML → Markdown parsers.
- Morse code tables (ITU alphabet) and converters.
- USTAR writer/parser.
- OOXML spreadsheet and Word packaging/extraction (using fflate + the project XML parser).

No GPL/AGPL library was added. Existing PDF/image engine licenses are recorded
in `PDF_LIBRARY_LICENSES.md` and `IMAGE_LIBRARY_LICENSES.md` and are unaffected.
