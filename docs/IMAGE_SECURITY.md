# Image Toolkit Security

## 1. Threat model

Image processing parses untrusted binary files and SVG/text-like inputs in browser or Node contexts. The main risks are malformed files causing crashes/OOM, decompression/archive bombs, path traversal in ZIP outputs, active content in SVG, denial of service through huge dimensions or unbounded iterative compression, and accidental exposure of file bytes/metadata/credentials.

## 2. Controls implemented

| Risk                                 | Control                                                                                                                                                                                                                                                                                                        |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Spoofed formats                      | `@utilora/file-core` signature/magic-byte sniffing (`detectFileFormat`), header validation (`inspectImage`); never trust filename or browser MIME; direct conversion routes reject unexpected input formats with structured errors                                                                             |
| Oversized images / memory exhaustion | Decode, resize, canvas, compositing and output caps: **16,000,000 pixels** and **12,000 px per side**; header dimensions checked before full allocation where possible; file-size cap 16 MB (`maxFileBytes`), multi-file counts capped by tool schema                                                          |
| Unbounded CPU                        | Tool runtime timeouts (20–180 s per tool); target-size search bounded (default 18, hard max 40 attempts); inpainting/compression loops bounded; `AbortSignal` checked in decode/encode/resize/filters; cancellation supported                                                                                  |
| SVG active content                   | `sanitizeSvgForRaster` rejects scripts, event handler attributes, `foreignObject`, iframe/object/embed/audio/video, DOCTYPE/ENTITY, `javascript:` URLs, `@import`/CSS `url()` and external hrefs; allows internal `#id` and raster `data:image` URLs; sanitized SVG is rasterized only, never injected as HTML |
| ZIP handling                         | ZIP output created through `@utilora/archive-engine`/fflate with safe entry names; tests inspect central directory via `inspectZip`; output paths are generated names (no user path traversal)                                                                                                                 |
| Malicious metadata                   | EXIF/IFD reads are bounds-checked; thumbnail bytes are never rendered; PNG chunk length limits enforced by PNG parser                                                                                                                                                                                          |
| Dynamic code execution               | No `eval`/`new Function` in calculators/expressions; Zod uses `jitless` (`zod-setup.ts`); SVG/HTML-like content never evaluated as script; CSP production has `'wasm-unsafe-eval'` only (for WASM codecs/OCR), no `'unsafe-eval'`, `worker-src 'self'`, `object-src 'none'`                                    |
| Secrets/logging                      | Tool runtime/observer records state, timings, error codes and duration only—no payloads, filenames/metadata/OCR text/file bytes logged; docs/examples use synthetic fixtures; errors are bounded messages                                                                                                      |
| Temp files                           | Temp references are owner-scoped, expire (30 min in API), checked on read/write; client downloads use object URLs revoked after use; users can clear temp files in Settings                                                                                                                                    |
| Remote boundary                      | Local-only image tools removed from `api`/`remote-mcp`/`worker`; 7 Worker-feasible tools use pure PNG/JPEG paths in Workers; no silent upload on local failure; API limits: 4 MB inline, 16.5 MB files endpoint, 1 MB job JSON, auth scopes, atomic quotas                                                     |
| Dependencies                         | MIT/BSD/Apache-2.0 plus the explicitly approved LGPL-3.0 libheif/libde265 WASM (notices in `/heic/`); no telemetry from codecs; local ONNX models documented with licenses; no paid/cloud inference                                                                                                            |

## 3. Input validation specifics

- Crop rectangles must be finite integers within image bounds; out-of-bounds crops return `INVALID_CROP`.
- Region arrays (`regions` JSON) are parsed with size limits, finite numeric bounds and intersection with image dimensions; empty/invalid regions are rejected.
- Palette count clamped/validated 2–12; preset IDs validated against versioned registries; colors parsed with safe fallbacks; formats restricted to encoders that exist.
- JSON fields in UI are hidden behind shared workspace overlays where possible but remain schema-validated server-side/runtime-side.
- Output filenames are sanitized (path separators/control characters removed, extension enforced); CLI overwrite protection requires `--force`.

## 4. Security testing performed

- SVG sanitizer rejection tests (scripts, event handlers, external refs) and valid SVG rasterization.
- Malformed/truncated inputs, unsupported formats, out-of-bounds crop/region and limit errors in engine/tool tests.
- Output validation: ICO directory bounds via `inspectIco`; ZIP central directory validity via `inspectZip`; progressive JPEG SOF2 marker; real signature checks per codec.
- Cancellation test (`AbortSignal` already aborted rejects decoding).
- No-network check during local tool runs; API fake-R2 ownership/limit tests.
- E2E axe/accessibility and no payload logging indirectly via console-error assertions in browser flows (no unexpected console errors).

## 5. Not performed / limitations

- No dedicated fuzzing campaign (AFL/libFuzzer/Oss-Fuzz), third-party penetration test, SCA/SBOM automation or memory-profiling stress test with 16 MB/max-pixel adversarial files. These remain recommended hardening work.
- Native browser codecs run in the browser sandbox; a browser 0-day outside scope. Node CLI runs on trusted local files but still validates tool inputs.
- WASM codec memory allocation behavior is bounded by our dimension checks but was not exhaustively tested with adversarial bitstreams.
- This document is engineering documentation, not a compliance certification.
