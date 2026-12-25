# PDF OCR (Phase 3)

## Capabilities

`pdf_ocr` / `ocrPdf` uses `pdfjs-dist` page rendering + `tesseract.js` 7.0.0 (Apache-2.0) WASM OCR in browsers and Node.

- **Installed and tested languages:** English (`eng`) only. A single canonical tool page covers all languages; languages are exposed only after model installation and testing.
- **Models:** `tessdata_fast` `eng.traineddata.gz` (~2 MB compressed, 4.1 MB raw) self-hosted at `apps/web/public/ocr/eng.traineddata.gz` and loaded lazily only when OCR runs. Node caches decompressed traineddata in `TMPDIR/utilora-ocr-cache`.
- **Assets:** browser Tesseract worker `/ocr/worker.min.js`, WASM core `/ocr/tesseract-core-simd-lstm.wasm.js` + `.wasm`; `workerBlobURL: false` so CSP `worker-src 'self'` is satisfied; CSP adds `'wasm-unsafe-eval'` for WASM.
- **Inputs:** pages (`all`, ranges; max 50 pages/run), language (`eng`), output (`searchable-pdf` default or `text`), DPI 120–300 (default 200), preprocessing (`grayscale`, `high-contrast`, `none`).
- **Rendering:** pages rendered to PNG at requested DPI by PDF.js (Canvas browser / @napi-rs/canvas Node), with progress split render 25% → OCR 65% → searchable PDF build 10%.
- **Preprocessing:** `grayscale` (Rec. 601 luminance) or `high-contrast` (contrast stretch 1.9× + threshold 150) applied to the recognition image; the original rendered page is used as searchable PDF background to preserve appearance.
- **Recognition:** Tesseract TSV word boxes parsed (level 5), words grouped by line key and sorted by x; text fallback if TSV empty; confidence per page.
- **Searchable PDF output:** fresh PDF with each rendered page as a lossless PNG image plus invisible (`opacity: 0`) Helvetica text positioned from word bboxes fitted to word width/height. No original metadata/annotations/forms are carried into the searchable output; original page appears as image.
- **Text output:** always returns extracted text with page markers; text-only mode skips PDF creation.
- **Progress/cancellation:** progress events from worker logger and between pages; abort signal checked between pages and worker terminated in `finally`.
- **Result:** `{text, pages:[{page,text,confidence,wordCount}], pageCount, processedPages, language, averageConfidence, wordCount, searchable, pdfBytes?, warnings}`. Registry emits `ocr-searchable.pdf` when PDF output enabled and keeps text preview.
- **Platforms:** local `web`, `local-mcp`, `cli`, `sdk`; environments `browser`, `node`. Not exposed to REST API/remote MCP/Workers (WASM/worker assets and heavy rendering are unsuitable for the lightweight Worker job path).

## Module boundaries and adding languages

- `OCR_LANGUAGES` in `packages/pdf-engine/ocr.ts` lists installed/tested models with `code`, `name`, `installed`, `tested`, `modelFile`.
- To add a language: place `tessdata_fast` `<code>.traineddata.gz` in `apps/web/public/ocr/`, verify license/model, add an entry with `installed: true, tested: true` only after adding a real recognition test, and extend the `pdf_ocr` Zod enum and tool-ui option labels.
- Languages mentioned in the Phase 3 brief (Spanish, French, German, Arabic, Hindi, Tamil, Sinhala) are **not yet installed/tested** and are intentionally not selectable. The pipeline supports them once models are validated; searchable PDF text layers for non-Latin scripts need an embedded Unicode font pipeline (currently standard Helvetica/WinAnsi).

## UI (`/pdf/ocr`)

Scanned PDF file picker, pages, language select (English only with "(installed and tested)"), output select (searchable PDF + text / text only), DPI, preprocessing. Local privacy note. Result shows file summary, PDF preview, text preview, page/character/confidence/word metrics, OCR confidence, page count, warnings, download/copy, transfer targets.

## Tests and benchmarks

- Engine test: generates a 600×200 PNG with "HELLO OCR WORLD", embeds into a PDF (image-only) and asserts `likelyScanned=true`; runs OCR with local assets; text contains HELLO/OCR/WORLD, searchable=true, confidence>30; PDF.js extracts text from output searchable PDF; unknown language rejected.
- Benchmark (`docs/benchmarks/pdf-benchmarks.json`): 1-page PDF OCR at 200 DPI, 13 words, average confidence 95%, 27,133-byte searchable PDF, median ~750 ms on Apple M5 Node 24.
- E2E: `/pdf/ocr` example run completes in browser (Chrome) in ~0.4–3 s, shows OCR confidence 96% and extracted "Page one" text, PDF preview, download; screenshots `pdf-ocr.png` / `pdf-ocr-result.png`.
- Core registry test executes `pdf_ocr` example in Node.

## Limitations

- English only; no OSD rotation/skew correction; no automatic language detection.
- Accuracy depends on scan quality/resolution/layout; tables, handwriting and unusual fonts unreliable; users are warned to review text.
- Searchable PDF keeps page images (file size similar/grows) and uses invisible Latin text; non-Latin extracted text is preserved in TXT but not fully searchable in the PDF text layer.
- OCR input pages are rasterized outputs; original interactive elements/annotations are not carried into searchable PDF.
- Cloudflare Workers cannot run this toolchain; remote isolated OCR service is a future boundary, not implemented.
