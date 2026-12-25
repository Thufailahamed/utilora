# PDF Performance Benchmarks (Phase 3)

All numbers are real measurements from this repository, not estimates. Raw JSON: `docs/benchmarks/pdf-benchmarks.json` and `docs/benchmarks/browser-benchmarks.json`. Re-run:

```bash
node --experimental-strip-types scripts/pdf-benchmarks.ts
# Browser (start production server first):
UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" node scripts/browser-benchmarks.mjs
```

## Environment

- macOS 25.5.0 arm64 (Apple M5, 10 logical cores, 16 GB RAM)
- Node v24.16.0; PDF benchmark repeats = 3 (warm-up + 3 measured runs, median reported)
- Generated inputs: 1/10/50/100-page text PDFs with mixed orientations (595×842 / 842×595 pt), 10 PNG images (64×64), a 2-page image-heavy PDF (2,388,241 bytes from two 640×480 JPEG q100 images), 2.4 MB image PDF compression target.
- Realistic limits: benchmark files are small (≤2.4 MB, ≤100 pages); the 16 MB / 500-page caps are enforced but not stress-benchmarked.

## Node engine measurements (median ms)

| Operation                      | Input                              | Median ms | Result                                                   |
| ------------------------------ | ---------------------------------- | --------- | -------------------------------------------------------- |
| Inspect (metadata + pages)     | 10-page mixed text PDF             | 0.81      | 10 pages, 2 sizes                                        |
| Structural inspect (100 pages) | 100-page text PDF                  | 7.84      | 100 pages, 48,395 bytes                                  |
| Extract pages                  | 50-page PDF, pages 5–25            | 3.99      | 21 pages, 10,850 bytes                                   |
| Rotate pages                   | 50-page PDF, 10 pages 90°          | 6.98      | 24,579 bytes                                             |
| Merge PDFs                     | 2 × 50-page PDFs                   | 16.02     | 100 pages, 49,739 bytes                                  |
| Page plan reverse              | 50-page PDF reversed               | 7.59      | 50 pages, 25,144 bytes                                   |
| Split individual               | 10-page PDF → 10 files             | 1.17      | 11,827 bytes total                                       |
| Extract text                   | 50-page text PDF                   | 7.02      | 4,141 chars                                              |
| Extract text                   | 100-page text PDF                  | 10.48     | 8,292 chars                                              |
| Render to PNG                  | 1 page @150 DPI                    | 37.40     | 1240×1755 px, 29,977 bytes                               |
| Render to JPG                  | 10 pages @96 DPI                   | 28.58     | 129,668 bytes total                                      |
| Images to PDF                  | 10 PNGs 64×64                      | 6.86      | 10 pages, 126,839 bytes                                  |
| Compress (image recompression) | 2-page 2.39 MB image-heavy PDF     | 197.24    | 700,468 bytes (**70.7% saved**), 2 images optimized      |
| Compress to target size        | target 45% of 2.39 MB              | 169.31    | targetMet=true, 1 attempt, 788,116 bytes                 |
| Redact (secure reconstruction) | 2 pages @120 DPI                   | 164.12    | 2 pages, 26,205 bytes, image-only                        |
| Compare (text + visual)        | two 10-page PDFs @72 DPI           | 510.40    | 10 pages compared                                        |
| Protect + unlock (AES-256)     | 10-page PDF                        | 8.57      | protected 6,853 bytes, unlocked 5,807 bytes              |
| Repair (truncated)             | 10-page PDF minus 25 bytes         | 1.1       | 10 pages recovered, 2 repair steps                       |
| OCR (1 page, English)          | 1-page generated text PDF @200 DPI | 749.7     | 13 words, avg confidence 95%, 27,133-byte searchable PDF |

(Exact values including min/max/mean are in the JSON.)

## Browser bundle and interaction measurements (Chrome 159, production build)

- Initial same-origin JS in server HTML:
  - `/` 1,251,600 raw / 353,737 gzip-9 bytes
  - `/tools` 1,249,743 / 352,269
  - `/pdf` 1,239,119 / 348,314
  - Tool pages (incl. `/pdf/extract-pages`, `/pdf/organize`, `/image/image-resizer`, `/calculators/percentage`, `/text/word-counter`) 1,603,328 raw / 452,118 gzip-9 bytes.
- **Bundle growth vs Phase 2 (1.03 MB raw / 322 KB gzip on tool pages):** +~570 KB raw / +~130 KB gzip. Causes: PDF tool schemas/UI copy, registry fixtures/examples, PDF.js/browser helper and visual workspace components in the initial client bundle; lazy engine chunks (pdf-lib, pdfjs-dist, Tesseract, docx/xlsx/pptxgenjs) are fetched only on execution and are **not** included in these initial numbers. This is recorded as technical debt; splitting tool UI configs/visual components and lazy-loading the visual workspace are recommended.
- Observed click→result incl. Playwright overhead (single-run): Word counter via Web Worker 184 ms; CSV→JSON 111 ms; image resizer 121 ms; PDF page extractor 112 ms.
- Navigation goto (observed): `/pdf` 50 ms, `/pdf/extract-pages` 43 ms, `/pdf/organize` 38 ms (local production server, synthetic single run).
- Lazy assets: PDF.js worker/CMaps/fonts (3.6 MB static) fetched on first render/preview; OCR worker/WASM/English model (8.4 MB static) fetched only on OCR execution. No remote latency/cost measured; no memory profiling per-process instrumented.

## Interpretation and limits

- Phase 3 engine operations are fast on generated small documents; performance on 16 MB/500-page scanned PDFs is not claimed.
- Browser bundle growth is real and should be addressed before Core Web Vitals sign-off; current measurements are raw server HTML initial JS, not Lighthouse field data.
- OCR time depends on cold worker/model load (~1–3 s first run) vs warm cached model; Node benchmark benefits from on-disk cached decompressed model.
