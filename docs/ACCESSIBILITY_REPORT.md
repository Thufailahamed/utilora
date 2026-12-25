# Accessibility Report — Phase 14

**Date:** 2026-12-24  
**Target:** WCAG 2.2 AA where technically achievable for a client-side utility platform  
**Method:** axe-core automated scans through Playwright (tags `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, `wcag22aa`) in Chrome, Firefox and WebKit; responsive overflow sweep 320–1920 px; existing keyboard/focus E2E checks; source review against the design system. No manual screen-reader session or physical-device review was available in this environment.

## Measured results

| Check                                                                     | Result                                                                                                                                                                          | Evidence                                                               |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------- |
| axe-core representative scan matrix (9 templates × light/dark = 18 scans) | **0 violations**, 0 violating nodes                                                                                                                                             | `docs/accessibility-results.json`, `scripts/phase14-browser-audit.mjs` |
| Templates scanned                                                         | `/`, `/tools`, `/calculators/percentage`, `/pdf/compress-to-size`, `/compress-pdf-to-200kb`, `/wifi-qr-code-generator`, `/monthly-loan-payment-calculator`, `/image`, `/search` | Same                                                                   |
| Landing page axe E2E (light + dark, 3 landing pages)                      | Passed in Chrome desktop, Chrome mobile emulation, Firefox and WebKit                                                                                                           | `e2e/phase14.spec.ts`                                                  |
| Homepage axe E2E (light + dark) and `web.spec` homepage axe               | Passed                                                                                                                                                                          | `e2e/home.spec.ts`, `e2e/web.spec.ts`                                  |
| Phase 4 cross-browser image/HEIC/OCR/AVIF axe checks                      | Passed in Firefox and WebKit                                                                                                                                                    | `e2e/phase4-compat.spec.ts` (6/6 passed)                               |
| Horizontal overflow sweep                                                 | **0 failures across 112 path×width checks** (320, 360, 390, 768, 1024, 1280, 1440, 1920 px)                                                                                     | `docs/performance-results.json`                                        |
| Heading structure on crawled pages                                        | Exactly one `<h1>` on all 3,477 crawled URLs                                                                                                                                    | `docs/seo-audit-results.json`                                          |
| HTML language attribute                                                   | `lang="en"` on all crawled pages                                                                                                                                                | `docs/seo-audit-results.json`                                          |

## Implemented accessibility controls (verified in code and tests)

- **Semantics & landmarks:** skip link to `#main-content`, `header`/`nav`/`main`/`footer` landmarks, labeled navigation regions, breadcrumbs, logical heading hierarchy, page `<title>` on every route.
- **Keyboard & focus:** visible `:focus-visible` styles, command palette (`Ctrl/Cmd+K`) with combobox/listbox semantics and arrow/Enter/Escape handling, dialog focus trapping and focus restoration in shared `Dialog`, skip link, all form controls reachable by keyboard. E2E: `e2e/web.spec.ts` command palette & menu focus return tests.
- **Accessible forms & errors:** every field has a label; hints and errors wired through `aria-describedby`/`aria-invalid`; error alerts use `role="alert"`; busy states use `role="status"` and visible processing progress; example/reset/copy/download controls are real buttons with text or accessible names.
- **Accessible names:** fixed homepage poster card links (label-content-name mismatch) by removing conflicting `aria-label` and adding visually hidden titles; icon-only controls have `aria-label`s; decorative icons/images are `aria-hidden` or have appropriate alt text.
- **Reduced motion:** `motionOff()`/`prefers-reduced-motion` disables scramble, cursor, tour autoplay animations and applies CSS reduced-motion rules; `e2e/home.spec.ts` verifies reduced-motion static content; motion setting is also persisted in Settings.
- **Touch targets & responsive text:** shared buttons/inputs use minimum 44px targets where applicable; landing page CTA wrapping fixed at 320px; layout reflows across 320–1920px with zero overflow failures.
- **Tables & charts:** data tables wrapped in focusable scroll regions with `tabIndex=0`, `role="region"` and `aria-label`; finance/calculator results include text summaries and accessible output values alongside visual charts.
- **Live updates:** result panels use `aria-live="polite"`; toasts/status messages expose text status; copy button announces “Copied” visually and through toast.
- **Color/theme:** light and dark themes keep neutral-ink surfaces with lime accent; axe color-contrast checks pass on scanned templates in both themes. Contrast was fixed for previously noted homepage/footer elements as verified by the homepage axe tests.
- **PWA/offline:** offline fallback preserves functional HTML semantics; visited tool remains operable offline.

## Residual / manual accessibility tasks before launch

Automated tools cannot certify WCAG 2.2 AA. The following remain **manual/unverified** and are tracked in `docs/launch-findings.json` (`LAUNCH-05`):

1. Manual screen-reader walkthrough (VoiceOver + Safari, NVDA + Chrome/Firefox) on representative journeys.
2. 200% and 400% browser zoom / reflow and text-only zoom checks.
3. Windows High Contrast / forced-colors mode check.
4. Physical touch-target and device rotation check on iOS Safari and Android Chrome.
5. Full manual color-contrast and cognitive-load review of long-tail tool pages, calculator charts, autoplay tour films and generated documents.
6. Any user-provided document/image/video output accessibility is content-dependent and cannot be guaranteed by Utilora.

These are recorded honestly rather than claimed as completed.
