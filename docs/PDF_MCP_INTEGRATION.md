# PDF MCP Integration (Phase 3)

## Generated from the universal registry

All 47 published PDF tools are registered automatically in MCP from `packages/tool-registry`; no separate MCP PDF definitions exist.

### Local MCP (`apps/mcp-server/index.ts`, stdio)

- Registers all 69 registry tools + 3 discovery tools = **72 tools** (`apps/mcp-server/mcp.test.ts` asserts 72 and executes registry engines).
- Each PDF tool exposes stable id (e.g. `pdf_merge`, `pdf_split`, `pdf_extract_pages` is `pdf_page_extractor` legacy ID — see catalog), description, Zod input schema converted to JSON schema, output schema and examples via registry metadata.
- **Local execution** happens in Node: structured `fileId` inputs are not automatically backed by a file store in the stdio server; agents can pass inline bytes (≤4 MB) or small inputs. For larger files, use CLI/REST with authorized uploads or embed bytes within schema limits. Tools that require local Canvas (`@napi-rs/canvas`) run in Node because it is installed as a pdf-engine dependency; OCR uses self-hosted `apps/web/public/ocr` assets relative to repo cwd or `UTILORA_OCR_ASSETS`.
- No network access is needed for local MCP PDF execution except Tesseract default caching (local).

### Remote MCP (`apps/mcp-server/remote.ts`, Streamable HTTP)

- Registers only registry tools whose `platforms` include `remote-mcp` (56 total incl. 34 PDF tools + 3 discovery = **59 tools**), preventing browser/Canvas/OCR/Office-only functions from being advertised remotely.
- Delegates execution to the existing authenticated Utilora REST API with bearer token; same auth/quotas/feature flag enforcement as REST.
- Remote PDF tools supported by API platform: page ops, merge, split, metadata, text/HTML creation, image-to-PDF (except WebP/mixed), PDF→text, overlays, editor, annotate, sign, forms, flatten, metadata edit, compress (image optimization; rasterization fails without Canvas), protect/unlock, repair, inspector. Excluded remote tools: `pdf_webp_to_pdf`, `pdf_images_to_pdf`, `pdf_to_jpg`, `pdf_to_png`, `pdf_to_webp`, `pdf_to_word`, `pdf_to_excel`, `pdf_to_powerpoint`, `pdf_extract_images`, `pdf_redact`, `pdf_compress_to_size`, `pdf_ocr`, `pdf_compare`.
- Tests in `apps/mcp-server/remote.test.ts` assert 59 tools and mocked authorized delegation; real external MCP clients and production OAuth/PKCE flow remain unverified/unconfigured (Phase 2 boundary carried forward).

## Structured file references and payload constraints

- Registry file tools accept `bytes` (Uint8Array/byte array ≤4 MB inline in JSON) or `fileId` (validated pattern) resolved through runtime `ExecutionFiles.readFile`; outputs emit `fileId` references when `preferReferences` + file store exist, otherwise inline bytes.
- Remote MCP body size limit is 4 MB (`remote.ts` returns 413 above), matching existing API inline limits; large documents should use REST upload/job endpoints with scoped keys + R2 (not available/provisioned in this build for production).
- Agents cannot access arbitrary local directories or remote documents: no path/URL inputs in PDF tools; only explicit bytes/fileId from the calling protocol; browser previews never upload.
- Destructive/authorization-sensitive operations:
  - `pdf_redact` requires explicit regions JSON; confirmation is a UI gate; MCP callers are assumed authorized for the input. Output is image-only.
  - `pdf_unlock`/`pdf_protect` require passwords in input; never logged; agents should avoid echoing them.
  - `pdf_sign` is visual only and warns non-cryptographic.
  - Feature flags `tool_<id>` can disable remote API/MCP execution via admin.

## Tool definition checklist (all PDF tools)

Every registered PDF tool includes: stable machine id, clear name/description/aliases, Zod input & output schemas, example input (executed in tests), example output (schema-valid), fields, topics, supported platforms/environments, required permissions metadata (`tools:execute` for API-listed tools via `metadata()`), processing limits (`maxFileBytes`, processing hints), output formats (file reference metadata: filename/MIME/format/size), structured error codes (`PdfEngineError.code` / runtime error codes), credits (`credits: 1`), and example requests/responses via `scripts/generate-pdf-sdk-types.ts` (TS/Python generated schemas). SDK TypeScript typed calls derive `ToolId`, `ToolInput`, `ToolOutput` automatically.

## Agent-oriented PDF tool identifiers

The registry preserves legacy stable IDs for two Phase 2 tools: `pdf_page_extractor` (route `/pdf/extract-pages`, alias `extract pdf pages`) and `pdf_page_rotator` (route `/pdf/rotate`). Agent-facing names in the original brief such as `pdf_extract_pages`/`pdf_rotate` are aliases in search/description; machine IDs remain stable. All other tools use the brief's ids (`pdf_merge`, `pdf_split`, `pdf_to_text`, `pdf_add_page_numbers`, `pdf_add_watermark`, `pdf_compress`, `pdf_compress_to_size`, `pdf_inspector` for `pdf_get_info`, `pdf_edit_metadata`, `pdf_compare`, etc.).

## Example MCP request (local/remote)

```json
{
  "name": "pdf_compress_to_size",
  "arguments": {
    "fileId": "tmp_file_...",
    "targetSize": 500,
    "allowRasterize": "no",
    "stripMetadata": "yes"
  }
}
```

Response content is JSON text of the tool output with file reference metadata (`fileId`, `filename`, `mime`, `format`, `size`) and measured fields (`originalSize`, `resultSize`, `targetMet`, `attempts`, `warnings`).

## Tests

- `apps/mcp-server/mcp.test.ts`: local stdio lists 72 tools and executes `percentage_calculator` and `csv_to_json`; all registry tools count includes PDF.
- `apps/mcp-server/remote.test.ts`: remote lists 59 tools and delegates authorized execution.
- `tests/core.test.ts`: every PDF tool example executes locally in Node through `execute()` (same registry used by MCP).
- `tests/phase3-tooling.test.ts`: generated TS/Python schema manifests match registry 47 PDF tools and remote-platform exclusion list.
