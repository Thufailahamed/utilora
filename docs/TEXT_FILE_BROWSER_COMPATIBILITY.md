# Text and File Browser Compatibility

## Verified

- **Chrome desktop** and **Chrome mobile emulation (iPhone 13)** via Playwright:
  the Phase 5 journeys in `e2e/phase5.spec.ts` pass (13 passed, 1 skipped for a
  desktop-only interaction). Covered: `/text` and `/files` homepages, word
  counter, duplicate-line cleaner, Markdown preview (including a script
  injection attempt), checksum with a real file upload, and mobile overflow.
- Axe checks pass on those pages in the same run.

## Not verified in this phase

- Firefox, WebKit/Safari, Edge and physical mobile devices for the new tools.
  The compat configuration (`playwright.compat.config.ts`) currently runs the
  Phase 2 and Phase 4 specs only.
- Clipboard write permissions on iOS Safari (the copy button falls back to
  selection when unavailable).
- Speech synthesis voice availability (varies by OS/browser; the UI detects
  the API and lists matching voices).

## APIs used and fallbacks

| API                                     | Fallback                                                                            |
| --------------------------------------- | ----------------------------------------------------------------------------------- |
| `Intl.Segmenter`                        | Unicode regex for words, punctuation split for sentences, code points for graphemes |
| `TextEncoder` / `TextDecoder`           | Required (all modern browsers)                                                      |
| Web Worker                              | Inline execution when workers are unavailable or offline                            |
| `File` / `Blob` / `URL.createObjectURL` | Required for file input/output                                                      |
| `SpeechSynthesis`                       | Feature-detected; the SSML plan is still returned                                   |
| `Intl.Collator`                         | Locale default sort                                                                 |

No WASM, SharedArrayBuffer or cross-origin isolation is required by any Phase 5
tool. Archive and OOXML work is pure JavaScript.

## Reproducing

```bash
PATH="/tmp/utilora-tools/node_modules/.bin:$PATH" \
UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" \
pnpm exec playwright test e2e/phase5.spec.ts
```

Firefox/WebKit verification remains an open item in `PHASE_6_HANDOFF.md`.
