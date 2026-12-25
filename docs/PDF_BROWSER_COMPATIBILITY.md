# PDF Browser Compatibility and Responsive Testing (Phase 3)

## Verified environments

| Browser / mode                                                   | Version                         | Scope                                                                                                                            | Result                                                           |
| ---------------------------------------------------------------- | ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------- |
| Google Chrome (system) desktop 1280–1360px                       | 159.0.8154.108                  | Full Playwright default suite incl. Phase 3 E2E flows, axe, responsive                                                           | **97 passed, 7 skipped (mobile-skipped visual flows), 0 failed** |
| Chrome mobile emulation (iPhone 13 viewport/UA, Chromium engine) | 159                             | Full default suite; Phase 3 mobile homepage, responsive/axe pages; visual flows intentionally skipped on mobile to bound runtime | Included in 97 passed / 7 skipped                                |
| Playwright Firefox                                               | bundled (Phase 2 compat config) | `e2e/phase2.spec.ts` (10 tests)                                                                                                  | **10/10 passed**                                                 |
| Playwright WebKit                                                | bundled (Phase 2 compat config) | `e2e/phase2.spec.ts` (10 tests)                                                                                                  | **10/10 passed**                                                 |

Screenshots (desktop + mobile): `docs/screenshots/phase3/` (25 PNGs): `pdf-home.png`, `pdf-home-mobile.png`, `pdf-merge.png`, `pdf-merge-result.png`, `pdf-organizer.png`, `pdf-organizer-result.png`, `pdf-organize-mobile.png`, `pdf-split.png`, `pdf-compress.png`, `pdf-compress-result.png`, `pdf-image-to-pdf.png`, `pdf-to-image.png`, `pdf-to-image-result.png`, `pdf-editor.png`, `pdf-editor-result.png`, `pdf-sign.png`, `pdf-sign-result.png`, `pdf-ocr.png`, `pdf-ocr-result.png`, `pdf-redact.png`, `pdf-redact-result.png`, `pdf-compare.png`, `pdf-compare-result.png`, `pdf-fill-forms.png`, `pdf-fill-forms-result.png` (25 files; includes mobile shots).

## Phase 3 browser-dependent features exercised in Chrome

- PDF.js worker `/pdfjs/pdf.worker.min.mjs` with same-origin CMaps/standard fonts; rendering thumbnails, organizer, editor/annotate/sign/redact/comparison canvases.
- pdf-lib document creation/editing/protection/forms in browser; AES-256 Web Crypto.
- Tesseract.js OCR in browser with lazy `/ocr/` worker/WASM/eng model; CSP `'wasm-unsafe-eval'` required and verified with zero console errors.
- Client-side download of PDF/JPG/ZIP outputs, local temporary file refs, transfer target suggestions.
- Axe scans (`@axe-core/playwright`) with **0 violations** on `/pdf`, `/pdf/merge`, `/pdf/organize`, `/pdf/compress`, `/pdf/sign`, `/pdf/compare`, result states, and existing audited pages.
- Horizontal overflow check (`scrollWidth - clientWidth <= 1`) at desktop and mobile viewport on PDF homepage and representative PDF tool pages; existing responsive suite (15 paths × 9 widths × 2 projects) still passes.

## Fixes found during browser verification

- Zod JIT: creating module-level PDF schemas before `z.config({ jitless: true })` cached JIT-enabled evaluation and caused a Firefox CSP eval block. Fixed by `packages/tool-registry/zod-setup.ts` imported before any schema construction; compat suite returned to 20/20.
- PDF.js worker/CMaps/fonts and Tesseract worker/WASM/models must be same-origin static assets; CSP extended with `'wasm-unsafe-eval'` (no `'unsafe-eval'` in production).
- Pointer-drag drafts in editor/annotate/redact needed synchronous refs so fast pointer sequences commit shapes; organizer/editor E2E verifies.
- PptxGenJS ESM imports Node built-ins behind runtime checks; Next client builds stub `node:` requests to `fs/https/...` via fallback + resolver plugin (web and admin configs).
- Organizer thumbnails were switched to fixed-height frames after WebKit E2E exposed a real layout-shift issue: asynchronously loaded thumbnails changed card heights and moved the Download button mid-click. Fixed/threshold layout eliminated the flake (WebKit 3/3 immediate downloads, compat 20/20).

## Not verified / limitations

- Microsoft Edge, Safari macOS app manual run, physical Android Chrome, physical iPhone/iPad Safari: **unverified** (WebKit engine proxy and Chrome mobile emulation only).
- Phase 3 visual PDF flows were not added to the Firefox/WebKit compat suite; only Phase 2 suite runs there. PDF.js version and Canvas implementations may differ.
- Screen reader (VoiceOver/TalkBack/NVDA), 400% browser zoom manual audits and keyboard-only full visual canvas flows: **unverified** (axe + keyboard-operable buttons/labels implemented).
- iOS Safari HEIC native decoding path not tested; HEIC→PDF is unpublished.
- Memory profiling for very large documents not instrumented; pixel caps are enforced by code.
- Browser-native PDF previews differ by browser; result previews are not pixel-fidelity guarantees.
