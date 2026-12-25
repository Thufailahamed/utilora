# Processing Benchmarks

All values below are measured outputs from the repository benchmark scripts, not estimates. Raw evidence lives in `docs/benchmarks/processing-benchmarks.json` and `docs/benchmarks/browser-benchmarks.json`.

## Environment

- **Measured (Node engines):** 2026-12-21T13:29:41.149Z UTC
- **Machine:** Apple M5, 10 logical cores, 16 GB RAM, macOS darwin 25.5.0 (arm64)
- **Runtime:** Node v24.16.0, TypeScript stripped via `node --experimental-strip-types`
- **Iterations:** warm-up run + 5 measured runs per operation; median/min/max/mean recorded
- **Note:** Node.js engine benchmarks exclude browser DOM/Canvas/Web Worker overhead and network transfer.

**Browser benchmark environment:** headless Google Chrome 159.0.8154.113, macOS arm64, 10 logical cores, 16 GB RAM, viewport 1280×900, crossOriginIsolated=False, measured 2026-12-22T03:57:47.181Z against the local production build (next start).

## Engine and runtime benchmarks (Node)

| Category          | Operation                                           | Input                                                 | Result                          | Median (ms) | Min (ms) | Max (ms) | Mean (ms) |
| ----------------- | --------------------------------------------------- | ----------------------------------------------------- | ------------------------------- | ----------: | -------: | -------: | --------: |
| execution-runtime | Runtime: word counter 200 KB text                   | 200,000-character repeated UTF-8 text                 | state=completed, duration=2ms   |        2.12 |     1.80 |     4.14 |      2.54 |
| execution-runtime | Runtime: batch format JSON (10 items)               | 10 JSON documents formatted via execute()             | 10 executions completed         |        0.07 |     0.07 |     0.09 |      0.08 |
| pdf-engine        | PDF: inspect 10-page document                       | 10-page generated PDF, 595×842 pt                     | 10 pages, 2873 bytes            |        0.49 |     0.42 |     1.28 |      0.63 |
| pdf-engine        | PDF: extract pages 1-5                              | 10-page generated PDF                                 | 5 pages, 1836 bytes             |        0.62 |     0.56 |     0.84 |      0.67 |
| pdf-engine        | PDF: rotate all pages 90°                           | 10-page generated PDF                                 | 10 pages rotated, 2877 bytes    |        0.48 |     0.44 |     1.49 |      0.68 |
| image-engine      | Image: decode 1024×768 PNG                          | 1024×768 gradient PNG (1046631 bytes)                 | 1024×768 RGBA decoded           |       25.03 |    24.58 |    33.80 |     27.14 |
| image-engine      | Image: resize 1024×768 → 512×384                    | 1024×768 RGBA gradient in memory                      | 512×384 RGBA result             |        2.94 |     2.87 |     4.87 |      3.31 |
| image-engine      | Image: encode 1024×768 PNG                          | 1024×768 RGBA gradient                                | 1046631 bytes PNG               |       34.09 |    33.67 |    37.71 |     34.72 |
| image-engine      | Image: encode 1024×768 JPEG quality 80              | 1024×768 RGBA gradient                                | 74063 bytes JPEG                |       17.40 |    13.99 |    31.09 |     19.20 |
| image-engine      | Image: inspect JPEG headers                         | 25557-byte JPEG                                       | jpeg 512×384                    |        0.01 |     0.01 |     0.01 |      0.01 |
| archive-engine    | Archive: create ZIP with 20 text files              | 20 files × ~6.5 KB text (~130 KB total)               | 20 entries, 4042 bytes          |        1.21 |     1.12 |     1.36 |      1.22 |
| archive-engine    | Archive: inspect ZIP central directory              | 4042-byte ZIP with 20 entries                         | 20 entries, valid=true          |        0.04 |     0.03 |     0.04 |      0.04 |
| archive-engine    | Archive: extract ZIP with 20 text files             | 4042-byte ZIP with 20 entries                         | 20 files, 140231 bytes          |        1.78 |     1.71 |     5.62 |      2.52 |
| archive-engine    | Archive: GZIP compress 1 MB deterministic bytes     | 1,048,576 random bytes (seeded)                       | 1048809 bytes GZIP              |       11.97 |    11.85 |    12.20 |     12.00 |
| archive-engine    | Archive: GZIP decompress 1 MB compressed result     | 1048809-byte GZIP                                     | 1048576 bytes restored          |        0.37 |     0.34 |     0.41 |      0.37 |
| data-engine       | Data: parse 5,000-row CSV to JSON records           | 79188-byte CSV with 3 columns, 5,000 rows             | 5000 rows, 3 columns            |        1.98 |     1.86 |     2.45 |      2.05 |
| data-engine       | Data: sort, summarize 5,000 rows                    | 5,000 parsed row objects                              | 5000 rows, max=999              |        3.52 |     3.16 |     4.37 |      3.73 |
| text-engine       | Text: count 200 KB Unicode text                     | 264000-byte UTF-8 text with emoji/CJK                 | 40000 words, 200000 code points |       22.29 |    20.43 |    23.25 |     22.03 |
| text-engine       | Text: convert UTF-8 → UTF-16LE                      | 264000-byte UTF-8 text                                | 416002 bytes UTF-16LE           |        0.73 |     0.73 |     0.76 |      0.74 |
| calculator-engine | Calculator: 1,000 restricted expression evaluations | (sqrt(16) + abs(-3) * 2 - 4 / 2) repeated 1,000 times | sum=8000                        |        1.38 |     1.16 |     2.29 |      1.52 |
| calculator-engine | Calculator: statistics over 10,000 values           | 10,000 deterministic float values                     | mean=499.50, median=499.5       |        1.99 |     1.90 |     2.11 |      1.99 |
| media-engine      | Media: inspect 10-second 8 kHz WAV                  | 160044-byte PCM WAV (80,000 samples)                  | 8000 Hz, 10.00 s                |        0.01 |     0.01 |     0.01 |      0.01 |
| media-engine      | Media: trim WAV to 2 seconds                        | 160044-byte PCM WAV                                   | 32044 bytes, 2.00 s             |        0.01 |     0.00 |     0.01 |      0.01 |
| batch-engine      | Batch: 12 image resizes (concurrency 2)             | 12 × 512×384 gradient images rendered to 256×192      | 12 completed in 47 ms           |       45.34 |    44.76 |    47.33 |     45.77 |

Notes: image benchmarks use a generated 1024×768 gradient PNG/JPEG and raw RGBA buffers; PDF uses a generated 10-page 595×842 pt document; archive/ZIP uses 20 deterministic ~6.5 KB text files; GZIP uses 1 MB seeded random bytes (poorly compressible); data uses a 5,000-row/3-column CSV; text uses ~200 KB Unicode text with emoji/CJK; media uses a generated 10-second 8 kHz mono 16-bit PCM WAV; batch runs 12 synchronous image resizes at concurrency 2. Very small timings approach timer/GC noise. Measurements were captured while the host machine had other workloads running; re-run on an idle machine for comparisons.

## Browser production measurements (Chrome 159.0.8154.113, desktop 1280×900) — updated Phase 4

Measured 2026-12-22T03:57:47.181Z against the final production build (`next start`) with system Chrome 159.0.8154.113. Phase 4 image-engine Node timings and additional interaction measurements are in [IMAGE_BENCHMARKS.md](IMAGE_BENCHMARKS.md). The engine table above is the Phase 2/reference-engine benchmark; image-engine Phase 4 timings supersede its old image reference rows where they differ.

### Initial JavaScript in server HTML (same-origin script tags)

| Route                     | Script tags | Raw JS bytes | Gzip-9 JS bytes |
| ------------------------- | ----------: | -----------: | --------------: |
| `/`                       |          14 |      812,441 |         231,370 |
| `/tools`                  |          15 |      820,631 |         233,786 |
| `/calculators/percentage` |          18 |      971,027 |         282,238 |
| `/image`                  |          14 |      816,327 |         232,124 |
| `/image/resize`           |          18 |      971,027 |         282,238 |
| `/image/compress`         |          18 |      971,027 |         282,238 |
| `/image/convert`          |          18 |      971,027 |         282,238 |
| `/image/crop`             |          18 |      971,027 |         282,238 |
| `/image/ocr`              |          18 |      971,027 |         282,238 |
| `/pdf`                    |          14 |      816,235 |         232,087 |
| `/pdf/extract-pages`      |          18 |      971,027 |         282,238 |
| `/pdf/organize`           |          18 |      971,027 |         282,238 |
| `/text/word-counter`      |          18 |      971,027 |         282,238 |

These bundle figures include framework/runtime/shared chunks referenced by the route HTML. Tool pages split the full registry, UI configs and result/workspace components into lazy chunks loaded during execution (and warmed after hydration for offline support); dynamic engine chunks, WASM codecs, HEIC/OCR/ONNX assets and the Web Worker script remain lazy and are not included. Initial HTML script bytes dropped from ~1.92 MB raw / ~537 KB gzip to 971,027 raw / 282,238 gzip for tool pages, and `/image` to 816,327 raw / 232,124 gzip.

### Navigation timing (local production server, single observed run)

| Route                     | TTFB (ms) | FCP (ms) | Load event (ms) |
| ------------------------- | --------: | -------: | --------------: |
| `/`                       |         4 |        0 |             116 |
| `/tools`                  |        20 |        0 |              52 |
| `/calculators/percentage` |        11 |        0 |              48 |
| `/image`                  |        19 |        0 |              46 |
| `/image/resize`           |         5 |        0 |              19 |
| `/image/compress`         |         5 |        0 |              19 |
| `/image/convert`          |         6 |        0 |              19 |
| `/image/crop`             |         5 |        0 |              20 |
| `/image/ocr`              |        50 |        0 |             148 |
| `/pdf`                    |        10 |        0 |              50 |
| `/pdf/extract-pages`      |        21 |        0 |              44 |
| `/pdf/organize`           |         9 |        0 |              35 |
| `/text/word-counter`      |        12 |        0 |              30 |

FCP shows 0 where no paint entry was available in the run; do not treat 0 as a real paint time. Local loopback timings are not network/CDN or field data.

### Interaction observations (Playwright action → result visible; includes automation overhead)

| Interaction                                            | Route                      | Observed elapsed (ms) | Runtime-reported meta                                 |
| ------------------------------------------------------ | -------------------------- | --------------------: | ----------------------------------------------------- |
| Word counter via Web Worker                            | `/text/word-counter`       |                   902 | Completed in 1 msProcessed in a local Web Worker1.0.0 |
| CSV to JSON (worker-eligible text/data tool)           | `/files/csv-to-json`       |                   837 | Completed in 5 msProcessed in a local Web Worker1.0.0 |
| Image resizer (example PNG → default resize)           | `/image/resize`            |                   862 | Completed in 35 msProcessed in your browser1.0.0      |
| Image converter PNG → AVIF (lazy AVIF WASM)            | `/image/convert`           |                   841 | Completed in 107 msProcessed in your browser1.0.0     |
| Image background remover (default Auto: local U²-Netp) | `/image/remove-background` |                  1849 | Completed in 1214 msProcessed in your browser1.0.0    |
| PDF page extractor (example 2-page PDF)                | `/pdf/extract-pages`       |                   838 | Completed in 57 msProcessed in your browser1.0.0      |

Worker item timings reflect real runtime execution inside the local Web Worker; observed click-to-result includes Playwright waiting/rendering overhead. Local image tools run on the main thread with async engine calls and real progress; AVIF encoding lazily loads same-origin WASM on first use and the default background remover runs the local U²-Netp model on first use.

## Bundle and resource observations

- Tool pages reference **971,027 raw / 282,238 gzip-9** of initial same-origin scripts; `/image` is **816,327 raw / 232,124 gzip**; `/` is **812,441 raw / 231,370 gzip**. Heavy codecs/WASM/OCR/HEIC/ONNX/model assets are lazy; no PDF/image library is globally loaded. Tool pages warm lazy registry/result chunks after hydration for offline support (not counted in initial HTML bytes).
- Image WASM assets: 3,485,872 + 251,524 + 236,042 bytes in `apps/web/public/image-wasm/`; HEIC decoder ~610 KB; ONNX Runtime WASM ~14 MB + models ~40 MB; OCR assets ~33 MB. All lazy same-origin, not initial JS.
- API Worker dry-run bundle: **8,954.43 KiB raw / 1,876.16 KiB gzip** (under the 3 MiB gzip limit; no deploy).
- Mobile Expo export bundles (preserved foundation surface, no Phase 4 native UI): **4.2 MB** iOS Hermes and **4.2 MB** Android Hermes reported by `expo export --platform all`.
- No remote execution latency or cloud cost was measured because no Cloudflare R2/Queue/production deployment is configured. No paid compute was provisioned. Any cost estimate would be fabricated and is omitted.

## What these numbers do not show

- Memory usage was not instrumented with a precise profiler; peak heap/snapshots require a dedicated memory benchmark in a future phase (image-engine heap delta is illustrative only).
- WASM codec performance under real mobile/network conditions and cold-cache CDN transfer were not measured.
- Firefox, Safari/WebKit, Edge, real Android/iPhone devices and production CDN/edge latency are unverified in this benchmark (see `docs/BROWSER_COMPATIBILITY.md` and `docs/IMAGE_BROWSER_COMPATIBILITY.md`).
- Browser bundle figures vary with Next.js build/chunk IDs and should be re-measured after dependency changes.
