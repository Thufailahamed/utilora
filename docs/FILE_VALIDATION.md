# File Validation

`@utilora/file-core` validates content by magic bytes and lightweight structure checks, never trusting the filename or browser-reported MIME type alone. `detectFileFormat({bytes, name?, mime?})` sniffs signatures and marks `declaredMismatch` when declared MIME disagrees with content.

## Format detection (Phase 2)

Signature/structure detection covers: PDF (`%PDF-`), PNG (signature + IHDR), JPEG (`FF D8 FF` + SOF scan + EXIF orientation), GIF, WebP (RIFF/WEBP VP8/VP8L/VP8X), BMP, TIFF, ICO, AVIF/HEIC (ISO BMFF ftyp brands + ispe box), MP4/MOV/M4A (ftyp brands), WAV, AVI, AIFF, MP3 (ID3/frame sync), OGG, FLAC, WebM/Matroska, ZIP (PK signatures; DOCX/XLSX/PPTX detected via `[Content_Types].xml` + folder names), GZIP, 7z, RAR, BZIP2, OLE compound storage, WASM, XML/SVG/HTML, JSON, CSV/TSV heuristic, plain text heuristic, unknown binary fallback. Weak signatures are labelled with confidence (`signature`, `structure`, `heuristic`, `declared`).

## Policies

`FILE_POLICIES` provides `any`, `pdf`, `image`, `image-raster` (png/jpeg/webp), `data` (csv/tsv/json/xml), `text`, `archive`, `media` and `office`. Policies define allowed formats/categories/MIME types, max/min bytes, allow-empty, max files, mismatch rejection and structural checks. The web `getToolFilePolicy(toolId)` maps each tool to its policy (PDF tools 16 MB, image tools 16 MB, ZIP inspector zip-only, ZIP creator accepts arbitrary validated entries up to 16 MB/20 files, media, text encoding, legacy 1 MB tools).

## Checks implemented

- **Sizes/counts:** empty files, min size, max bytes, max files (enforced in UI selection and API), duplicate detection by name+size+format (browser selection).
- **PDF:** `%PDF-` header, `%%EOF` tail, `/Encrypt` marker rejection (password-protected PDFs are refused, not bypassed). pdf-lib load validates structure.
- **Images:** PNG IHDR presence/dimensions, JPEG signature, GIF/WebP minimum lengths; image engine additionally bounds dimension/pixel limits (12,000 px side, 16 MP) and validates PNG chunks/IHDR/CRCs implicitly during decode.
- **JSON:** strict UTF-8 + `JSON.parse`; prototype-related keys (`__proto__`, `constructor`, `prototype`) are rejected by `parseJsonSafe` or prefixed safely in tabular CSV headers.
- **XML/SVG:** rejects `<!DOCTYPE`, `<!ENTITY`, unknown entity references; safe XML parser bounds depth (64) and nodes (50,000); SVG validation rejects `<script>`, `on*=` event attributes, `javascript:` / `data:text/html` URLs and DOCTYPE/ENTITY. SVG previews render through `<img>` (not inline HTML), preventing script execution.
- **Archives:** path traversal (`..`), absolute/drive-letter paths, NUL, long paths, encrypted entries, unsupported methods, nested archives (not extracted by default), entry/limit counts, encrypted flag, compression ratio > 100:1, declared sizes and total extracted size caps (ZIP preflight before decompression; GZIP streaming limit + declared size precheck).
- **Text encoding:** UTF-8 validation for text policy; encoding converter detects BOM/invalid sequences and reports replacement characters.

## Malicious-file boundaries

Tests cover signature mismatch, empty files, SVG script/event injection, XML DTD/ENTITY, prototype keys, archive traversal, compression bombs, GZIP output limits, PDF encryption marker rejection and invalid images. Format recognition is not processing support: see `formatCapabilities` and per-tool limitations. Office (DOCX/XLSX/PPTX) detection exists but Office parsing/editing is deferred.
