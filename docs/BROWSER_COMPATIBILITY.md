# Browser Compatibility — Phase 14 Update

**Date:** 2026-12-24  
**Scope:** Current Phase 14 production build tested through Playwright on macOS arm64. Only configurations actually executed are claimed as tested.

## Phase 14 tested matrix

| Browser / engine                                | Configuration                                                     | Scope executed                                                                                                                                                                                                                                                                      | Result                                                               |
| ----------------------------------------------- | ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Google Chrome (desktop)                         | System Chrome 159, macOS arm64, Playwright Desktop Chrome profile | `e2e/phase14.spec.ts` (7 scenarios: natural-language search, PDF target landing + upload/download/reset, JPG→PNG upload/download, Wi-Fi QR generation, loan calculator calculate/copy/download/reset, percentage tool copy/download/reset/favorites/recent, landing axe light+dark) | **7/7 passed**                                                       |
| Chrome mobile emulation                         | Playwright iPhone 13 device profile running Chromium              | Same `phase14.spec.ts` 7 scenarios                                                                                                                                                                                                                                                  | **7/7 passed**                                                       |
| Google Chrome (desktop + mobile) regression run | System Chrome desktop + iPhone 13 profile                         | `e2e/phase14.spec.ts` (7), `website-first.spec.ts` (6), `web.spec.ts` (10), `home.spec.ts` (9), `header.spec.ts` (5), `responsive.spec.ts` (1) per project                                                                                                                          | **76 tests: 71 passed, 5 skipped, 0 failed (2.2 min)**               |
| Mozilla Firefox                                 | Playwright-bundled Firefox 162.0.1 (Desktop Firefox profile)      | `e2e/phase4-compat.spec.ts` (image/HEIC/OCR/background/compare/AVIF metadata)                                                                                                                                                                                                       | **3/3 passed**                                                       |
| WebKit (Safari engine)                          | Playwright WebKit 27.2 (Desktop Safari profile)                   | `e2e/phase4-compat.spec.ts`                                                                                                                                                                                                                                                         | **3/3 passed**                                                       |
| Mozilla Firefox                                 | Playwright-bundled Firefox 162.0.1                                | `e2e/phase14.spec.ts` (7 scenarios incl. uploads, downloads, copy, axe)                                                                                                                                                                                                             | **7/7 passed**                                                       |
| WebKit                                          | Playwright WebKit 27.2                                            | `e2e/phase14.spec.ts`                                                                                                                                                                                                                                                               | **7/7 passed**                                                       |
| Microsoft Edge                                  | Not installed in environment                                      | —                                                                                                                                                                                                                                                                                   | **Unverified** (Chromium-based engine; not claimed tested)           |
| Physical Android Chrome                         | No device/emulator available                                      | —                                                                                                                                                                                                                                                                                   | **Unverified** (mobile Chromium emulation covered only)              |
| Physical iPhone Safari                          | No physical device or iOS Simulator run                           | —                                                                                                                                                                                                                                                                                   | **Unverified** (Playwright WebKit desktop profile is not iOS Safari) |
| Safari macOS app                                | Not driven manually                                               | —                                                                                                                                                                                                                                                                                   | **Unverified**                                                       |

## Phase 14 browser fixes and compatibility notes

- **Landing pages and search:** tested functional uploads/downloads/reset and copy feedback in Chromium, Firefox and WebKit. Clipboard permission APIs differ by browser; the app uses an async clipboard API with a legacy `execCommand("copy")` fallback, and E2E only reads the clipboard directly in Chromium where Playwright supports clipboard permissions.
- **PDF target-size landing page:** real 2-page PDF generated in-test, processed locally in browser and downloaded `.pdf` in Chrome desktop/mobile, Firefox and WebKit; reset restores example file.
- **JPG→PNG landing page:** real JPEG converted locally and downloaded `.png` in all three engines.
- **Wi-Fi QR landing page:** capability preselect (`qr_wifi`) and generation verified in all three engines.
- **Financial calculators:** result calculation, copy feedback, download event and reset verified in all three engines.
- **Homepage/media/image heavy features:** Phase 4 compatibility suite (HEIC WASM decode, OCR, neural background removal, AVIF encoding, metadata removal) passed in Firefox and WebKit after dependency updates (`image-size` 2.4.0, internal XLSX writer).
- **Service worker/offline:** verified in Chrome (`e2e/web.spec.ts` offline tool reload). Not re-run in Firefox/WebKit in this session; treat offline compatibility outside Chromium as unverified.
- **WebKit transient:** the first combined Firefox+WebKit compat run (2026-12-24) hit one transient strict-mode violation on WebKit where the PDF target-size field locator resolved to two identical elements during hydration/navigation; the isolated test retry passed immediately and a full WebKit Phase 14 rerun passed 7/7. No code change was made; monitor as a potential WebKit hydration timing edge case.
- **Final snapshot note:** the final Chrome combined run was 71 passed / 5 skipped / 0 failed of 76; the 5 skips are conditional skips in existing specs, not failures.
- **Known engine-dependent behaviors:** WebP/AVIF/HEIC/GIF/OCR/WASM capabilities depend on browser APIs and lazy assets; the UI feature-detects or states unsupported boundaries. Browser-native PDF preview rendering differs by browser; clipboard image paste and File System Access API are Chromium-first with fallbacks.
- **Install-time environment note:** Playwright Firefox and WebKit were installed from bundled Playwright downloads on 2026-12-24; versions are recorded above for reproducibility (`./node_modules/.bin/playwright install firefox webkit`).

## Reproduce

```bash
# Chrome desktop + mobile
UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
  PHASE14_BASE_URL=http://127.0.0.1:5490 \
  PHASE14_SPECS=phase14.spec.ts,website-first.spec.ts,web.spec.ts,home.spec.ts,header.spec.ts,responsive.spec.ts \
  pnpm exec playwright test --config playwright.phase14.config.ts

# Firefox + WebKit compatibility subsets
PHASE14_BASE_URL=http://127.0.0.1:5490 PHASE14_SPECS=phase14.spec.ts,phase4-compat.spec.ts \
  pnpm exec playwright test --config playwright.phase14-compat.config.ts
```

## Historical context (earlier phases)

- Phase 2 (2026-12-21) ran a 43-test Chrome desktop/mobile E2E suite plus 10-test Firefox/WebKit suites covering file selection, PDF/image/archive/media foundations, transfers, batch and axe/responsive checks. Those historical runs were recorded before Phases 3–14 expanded the toolkit and are superseded in scope by the Phase 14 results above.
- Phase 4 cross-browser image/HEIC/OCR/AVIF checks remain part of the current `e2e/phase4-compat.spec.ts` suite and were rerun successfully on Firefox 162 and WebKit 27.2 for this report.
- Edge, physical Android Chrome, physical iPhone Safari and manual Safari app review were unverified then and remain unverified now.
