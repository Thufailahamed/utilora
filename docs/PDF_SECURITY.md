# PDF Security (Phase 3)

Treat every PDF as potentially sensitive. This document lists concrete controls and honestly notes residual risks.

## Input validation and resource limits

- **Magic-byte/signature detection** through `@utilora/file-core` (`detectFileFormat`), never filename/MIME alone.
- **Size/page caps:** 16 MB per file; 500 pages engine cap; render max 24 MP per page, 10,000 px max dimension, ~288 MP total/run, 100 pages per render/image run, 50 OCR pages/run, 150 Office export pages, 100 comparison pages/side, 300 extracted images, 100 redaction regions, 200 editor elements, 150 annotations, 30 signature placements, 30 merge inputs, 100 images-to-PDF.
- **Structure checks:** `%PDF-` header, `%%EOF` tail, conservative `/Encrypt` marker rejection for content tools; encrypted inputs cannot be processed without the authorized password in Unlock PDF. Repair/unlock intentionally use a loose front-end policy and validate in engine.
- **Malformed input errors:** `INVALID_PDF`, `PASSWORD_PROTECTED`, `INVALID_PAGE_RANGE`, `INVALID_ORDER`, `INVALID_ROTATION`, `UNSUPPORTED_FORMAT`, `UNSAFE_SVG`, `UNSUPPORTED_XFA`, `REQUIRED_FIELD`, `REPAIR_FAILED`, `RENDER_TOO_LARGE`, etc.

## Untrusted content protections

- **No JavaScript execution:** PDF JavaScript markers are detected by the inspector (`hasJavaScript`) and never executed; PDF.js runs with `isEvalSupported` not enabled. Tesseract/PDF.js WASM is enabled by CSP `'wasm-unsafe-eval'` only (no JS `'unsafe-eval'` in production).
- **Attachment safety:** attachments are never opened or extracted into executable contexts; inspector reports names/sizes/MIME only.
- **SVG sanitizer:** blocks script elements, event handlers, foreignObject, iframe/object/embed/audio/video, DOCTYPE/ENTITY, `javascript:`, CSS `url()`/`@import`, expressions and external/unsupported `href`; only internal `#id` and base64 `data:image/png|jpeg|webp|gif` allowed. 2 MB limit.
- **HTML sanitizer:** strips script/style/iframe/object/embed/svg/math/template/head/noscript/frameset/frame blocks, comments and processing instructions; ignores attributes/hrefs; never fetches URLs; 200k char limit.
- **ZIP outputs** use `@utilora/archive-engine` safe ZIP creator with sanitized names; extracted split/image output names sanitized by engine (`splitFilename`, `safePdfFilename`).
- **Prototype pollution:** PDF tools consume JSON plan/elements/annotations/values fields; fields are validated into explicit typed structures; no dynamic property assignment from untrusted keys except form field lookup maps (Map), no `__proto__` merge.
- **Path traversal/SSRF:** browser tools never take URL inputs for HTML/SVG/resources; Office/HTML conversion does not fetch remote assets; Node file reads exist only in CLI with explicit user paths (16 MB cap) and existing file-core Node allowed-directory helpers for other tools.

## Encryption and passwords

- Protect uses `@cantoo/pdf-lib` AES-256 (default) or AES-128 standard security handler with Web Crypto randomness.
- Passwords limited to 128 chars; user/owner must differ; owner-only or user-only supported (random derived owner password if omitted), never logged/stored/included in URLs or analytics.
- Password UI fields are `type=password`, `autocomplete=new-password`, `spellCheck=false`; result saving strips binary and does not include inputs/passwords.
- Unlock requires non-empty authorized password and rejects wrong passwords; no cracking, brute force or bypass.
- Independent Poppler validation test confirms encrypted output and wrong-password rejection.

## Redaction and destructive actions

- Redaction is secure raster reconstruction (see `PDF_REDACTION.md`), gated by explicit confirmation checkbox; original never modified.
- Destructive compression (rasterize) and resizing warnings are explicit; compress returns original if not smaller.
- Cropping documents that hidden content remains; signed PDFs warn about invalidation of existing signature fields.

## Rendering and PDF.js

- PDF.js worker, CMaps and standard fonts served same-origin from `/pdfjs/`; `worker-src 'self'`; rendering runs through a concurrency limiter (2 tasks) and page/render cleanup.
- Page render limits avoid memory exhaustion; very high DPI or many pages fail with `RENDER_TOO_LARGE` before allocating.
- CSP: `default-src 'self'`, `object-src 'none'`, `frame-ancestors 'none'`, `base-uri 'self'`, `form-action 'self'`, `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'` (dev adds `'unsafe-eval'` only), `worker-src 'self'`, blob/data allowed only for local previews/images. No remote script allowed unless ads explicitly configured+consented.
- Node-only branches in PptxGenJS (`node:fs`/`node:https`) are stubbed in web/admin client bundles; never reachable in browsers.

## Remote processing boundaries

- Thirteen Canvas/OCR/Office toolchains are excluded from `api`/`remote-mcp` platforms: `pdf_webp_to_pdf`, `pdf_images_to_pdf`, `pdf_to_jpg`, `pdf_to_png`, `pdf_to_webp`, `pdf_to_word`, `pdf_to_excel`, `pdf_to_powerpoint`, `pdf_extract_images`, `pdf_redact`, `pdf_compress_to_size`, `pdf_ocr`, `pdf_compare`.
- Remote uploads/jobs (existing Phase 2 infrastructure) require scoped keys, owner isolation, private R2, expiring downloads and cleanup; no automatic upload on local failure. No production R2/paid infrastructure configured in this phase.
- Feature flags `tool_<id>` can disable remote API/MCP execution; admin monitoring lists PDF tool flag state.

## Dependency security and licensing

- Only MIT/Apache-2.0 libraries added (see `PDF_LIBRARY_LICENSES.md`); no AGPL/GPL native engines, no `eval`/`new Function` in project code, Zod JIT disabled for CSP.
- Known residual: transitive dependencies are not exhaustively audited with an SCA tool in this environment; pnpm lockfile should be scanned in CI before production release.
- PptxGenJS/SheetJS/docx packages add notable client/API Worker bundle weight; verify licenses/security updates before deployment.

## Residual risks / unverified

- No fuzzing campaign against PDF parser edge cases; malformed documents are handled with typed errors and tests cover truncated/xref/encrypted/invalid inputs, not exhaustive fuzzing.
- Remote API direct execution of `api`-listed PDF tools inside Cloudflare Workers was not benchmarked for every tool (e.g., PDF.js text extraction in Workers); treat remote PDF execution as unverified until staging tests are run.
- Permission flags in encrypted PDFs are advisory in some readers.
- Production staging deployment, secrets management, WAF/rate limits, consent/legal review pending explicit approval.
