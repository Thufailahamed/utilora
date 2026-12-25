# Media Test Report

**Phase 12 · final verification**

## Results

| Check                                                | Result                                    |
| ---------------------------------------------------- | ----------------------------------------- |
| `pnpm test`                                          | **1,453 passed** in 31 files              |
| Phase 12 media suite (`tests/phase12-media.test.ts`) | **36 passed**                             |
| `pnpm typecheck`                                     | Passed (25 tasks)                         |
| `pnpm lint`                                          | Passed                                    |
| `pnpm format:check`                                  | Passed                                    |
| `pnpm check:boundaries`                              | 26 packages, no leakage or cycles         |
| Web production build                                 | **3,032 static pages**                    |
| Admin production build                               | Passed                                    |
| `pnpm verify:workers`                                | Passed (local D1 API + remote MCP Worker) |
| Phase 12 Playwright, Chrome desktop                  | **7 passed**                              |
| Phase 12 Playwright, Chrome mobile emulation         | **7 passed**                              |
| Phase 12 Playwright, Firefox + WebKit                | **14 passed**                             |
| Phase 10 + 11 regression Playwright, Chrome desktop  | **15 passed**                             |
| All-tool desktop sweep                               | **920 / 920 pages** at 1366 and 940 px    |
| All-tool mobile sweep                                | **920 / 920 pages** at 390 and 320 px     |

## What the Phase 12 suite covers

- **Audio codec:** WAV encode/decode round trip, malformed input rejection, resampling, trimming, concatenation, reversal, normalization, fades, flat EQ, speed, pitch, silence removal, spectrum peak detection, waveform bounds and gain.
- **GIF codec:** animated encode/decode, delays, RGBA expansion, invalid input rejection.
- **Subtitles:** SRT parse/serialize round trip, SRT↔VTT conversion, reading statistics, overlap rejection.
- **Video planning:** timecode parsing/formatting, trim validation against real durations, equal splits, cut ranges with overlap rejection, merge offsets, aspect crop/pad math, reachable and unreachable target sizes, frame-rate and thumbnail plans, batch plans.
- **Real MP4 fixture:** `inspectMedia` reads a genuine 10 KB Chrome-recorded MP4 (320×180, 1.19 s).
- **Registry:** every declared media tool id is published, routed, categorized and executes its example through the runtime in Node; malformed media fails with a readable error; outputs validate against their schemas.

## Browser coverage

The Playwright scenarios use real generated files (a 1 s WAV, the Chrome-recorded MP4, an SRT file and an animated GIF):

- Video and Audio hubs list their tools, with axe checks and 320 px overflow checks.
- The audio trimmer workbench processes a WAV and downloads the result.
- The media workspace previews the MP4, reads its metadata, sets a clip range and **records a real clip download**.
- The audio workspace decodes a WAV, draws a waveform and **exports a WAV selection**.
- The subtitle workspace reads SRT, reports cue counts and **exports WebVTT**.
- The GIF workspace shows decoded frame thumbnails.

Firefox and WebKit run the same seven scenarios through `playwright.compat.config.ts`.

## Independent media validation

- The MP4 fixture is a real MediaRecorder file, read back by the engine's ISO BMFF parser.
- WAV outputs are re-decoded by the engine and checked for sample rate, channel count and peak level.
- GIF outputs are decoded by the engine's GIF decoder.
- Exported WAV files from the browser are verified by the download event and extension; deeper byte checks happen in the engine tests.

## Performance (measured on this machine)

`node --experimental-strip-types scripts/media-benchmarks.ts`, 5 s mono tone at 44.1 kHz:

| Operation                             | Average ms |
| ------------------------------------- | ---------: |
| WAV encode                            |       2.01 |
| WAV decode                            |       1.78 |
| Resample 44.1 → 22.05 kHz             |      58.16 |
| Peak normalize                        |       4.34 |
| 3-band EQ                             |       6.28 |
| Spectral noise reduction              |     173.75 |
| Waveform peaks (400)                  |       1.14 |
| FFT spectrum (1024)                   |       0.57 |
| GIF quantize (320×180)                |      25.13 |
| GIF encode (2 frames)                 |      25.49 |
| GIF decode (2 frames)                 |       4.06 |
| Subtitle parse + serialize (500 cues) |       0.80 |

Noise reduction is the heaviest operation; it stays well below the 10-second tool timeout for a 5 s clip. Memory was not instrumented with a profiler in this session; decoded PCM is the dominant allocation and is bounded by the one-hour cap and 16 MB file cap.

## Honest boundaries

- 32 of the 75 requested capabilities are blocked (see the checklist); 15 video capabilities are planners and 2 are partial.
- Codec compatibility depends on the browser; only Chrome, Firefox and WebKit subsets listed above were tested.
- Physical mobile devices, a manual screen-reader audit and staging deployment were not verified.
- Large files near the 16 MB cap and long durations near one hour were not exercised in this session.
