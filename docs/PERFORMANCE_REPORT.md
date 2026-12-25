# Performance Report — Phase 14

**Date:** 2026-12-24  
**Scope:** Local production web build (`UTILORA_NEXT_DIST_DIR=.next-p14`) run on `http://127.0.0.1:5490` on macOS arm64; Google Chrome via Playwright; advertising disabled by default (no live publisher/units configured).  
**Method:** `scripts/phase14-browser-audit.mjs` uses `PerformanceObserver` for Largest Contentful Paint (LCP), layout-shift CLS, long tasks and resource sizes across 32 representative pages; responsive overflow sweep across 14 pages × 8 widths (112 checks); axe scans in 9 templates × light/dark (18 scans). Playwright automation overhead is included in the click-to-result measurement; this is not a field INP measurement. Lighthouse was not installed/run, so Lighthouse scores are **not claimed**.

## Measured lab results (ads disabled, local production build)

| Metric                                                                                                                 |                                                                                               Measured |                                    Target | Status                                                                  |
| ---------------------------------------------------------------------------------------------------------------------- | -----------------------------------------------------------------------------------------------------: | ----------------------------------------: | ----------------------------------------------------------------------- |
| Pages returning HTTP 200                                                                                               |                                                                                                32 / 32 |                                   32 / 32 | Pass                                                                    |
| LCP average                                                                                                            |                                            86 ms (final run; 147–266 ms in earlier runs on same build) |                                         — | —                                                                       |
| LCP maximum                                                                                                            |                                           716 ms (final run; 764–864 ms in earlier runs on same build) |                                ≤ 2,500 ms | Pass (all 32 pages)                                                     |
| Pages within LCP target                                                                                                |                                                                                                32 / 32 |                                       all | Pass                                                                    |
| CLS maximum                                                                                                            |                                                       0.0036 (final run; earlier ≤ 0.0833 after fixes) |                                     ≤ 0.1 | Pass (all 32 pages)                                                     |
| Horizontal overflow failures                                                                                           |                                                                           0 / 112 checks (320–1920 px) |                                         0 | Pass                                                                    |
| axe violations                                                                                                         |                                                                                      0 across 18 scans |                                         0 | Pass                                                                    |
| Long tasks (>50 ms)                                                                                                    |                                                                           4 across 32 pages; max 79 ms |                              observe only | Recorded; not a field INP claim                                         |
| First-click calculator (cold, full audit including Playwright click overhead + worker/chunk load)                      | 848.9 ms cold; separate warm-run script measured 332.2 ms first click and 2.0–3.0 ms subsequent clicks | ≤ 200 ms INP target (field, not measured) | Warm-up added; cold-start and automation overhead remain; not field INP |
| Local production static page generation                                                                                |                                       4,196 / 4,196 pages prerendered; build EXIT 0 (`web-build6.log`) |                                         — | Build succeeded                                                         |
| Exact per-page values are in `docs/performance-results.json`; exact scan results in `docs/accessibility-results.json`. |

### Highest-LCP pages observed (final run)

- `/wifi-qr-code-generator`: 716 ms (also heaviest JS/transfer among these samples: ~1,327 KB transfer / ~1,185 KB JS including dynamically warmed tool chunks in the 900 ms observation window) — driven by QR encoder and interactive workspace chunks.
- `/generators`: 192 ms; `/calculators`: 124 ms; `/tools`: 112 ms; `/text`: 96 ms; homepage: 88 ms.
- The 32-page lab sample had median transfer 1,337 KB / median JS 1,139 KB (min 448 KB / 293 KB, max 3,359 KB / 1,276 KB); highest totals were `/developers` (3,359 KB, static docs/chunks) and `/video` (2,691 KB). These totals include chunks dynamically imported/warmed after load and are localhost observations without CDN compression simulation; reducing client-warmed code on tool pages is a follow-up performance opportunity.
- All LCP values are well below the 2.5 s LCP target on localhost; network latency/CDN effects were not simulated. Field LCP/INP/CLS is unknown.

### Performance work performed in Phase 14

- Removed automatic homepage headline scramble on load to eliminate non-interactive layout shifts (CLS 0.1435 → ≤ 0.0833; typically 0.0036 on tool/landing templates).
- Made `.site-main` viewport-aware to prevent footer shift on short/streaming pages (fixed `/finance` 0.1901 CLS under service-worker repeat navigation in earlier run).
- Fixed landing page CTA wrapping at 320 px (overflow failures 3 → 0).
- Added result-renderer chunk prefetch on first tool form pointer/focus and background worker warm-up on worker-eligible tool pages, so the first tool run does not pay cold worker/script download latency after the visitor starts interacting.
- Kept existing lazy boundaries: heavy image/PDF/media workspaces, PDF visual tools, `FinanceInsights`, `ToolResultView`, OCR/WASM/model assets and third-party codecs are dynamically imported; `@utilora/tool-registry` full schemas/executors remain server/dynamic-import only while browser search uses the lightweight catalog snapshot.
- Fonts are local Geist WOFF2 with `display: swap`; no external font requests.
- Service worker caches visited public routes and static assets for offline use; heavy model/WASM assets remain lazy.

## Build and bundle observations

- Web production build uses Next.js 16.5.3 webpack build with static generation for tools, categories, subcategories, collections, agent/developer contracts, blog/help, landing pages, templates and gradient library.
- Build warnings (pre-existing architecture observations, not failures): webpack reported a circular chunk dependency involving `utilora-processing` and a dynamic worker request from `@jsquash/avif` worker module. These did not break the build or runtime tests; they remain candidates for future worker/codec isolation.
- Page JS/resource sizes vary by template (from `docs/performance-results.json`): lightweight tool/landing pages typically transfer in the tens to low hundreds of KB, while tools loading editors/visualizers pull their workspace chunk on demand. Generated file/model assets are only fetched when used.
- No Google Analytics or other third-party analytics script is loaded by default. Cloudflare Web Analytics and AdSense scripts remain gated by explicit configuration and consent.

## Advertising-enabled performance status

- No approved AdSense publisher/units exist, so live ad payload latency/CLS/INP was **not** measured. Phase 13 local placeholder experiments reported local LCP 40–208 ms and CLS 0–0.048 on tested ad-enabled pages (with placeholder ads), but live network ads may change results and must be measured on deployed staging before launch.
- Verify on deployed staging: live ad LCP/CLS/INP, layout stability with reserved slots, mobile anchor dismissal, and consent banner impact.

## Limitations / not measured

- No real-user field monitoring (CrUX/RUM) was connected; field LCP/INP/CLS values are unknown.
- No throttled 3G/4G network or low-end physical mobile device profiling; localhost timings are optimistic.
- Lighthouse scores were not generated and are not claimed.
- Memory usage under extreme files (near 16 MB/16 MP/500 PDF pages) was not instrumented; individual engine benchmarks are in existing docs (`PDF_BENCHMARKS.md`, `IMAGE_BENCHMARKS.md`, `MEDIA_TEST_REPORT.md`).
- Production CDN/Cloudflare caching, compression and Worker cold-start timings were not measured.
