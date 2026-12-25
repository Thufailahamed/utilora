# Phase 12 Report

**Project:** Utilora
**Phase:** 12, Video and Audio Toolkit
**Status:** Implemented and verified as far as the codec constraints allow
**Scope:** Website-first; native mobile development remains deferred

## Outcome

Phase 12 adds Utilora Media: a shared pure media engine, **43 new media tools** (25 audio, 18 video), a browser media workspace with real previews and exports, the Video and Audio division hubs, three connected media workflows, and MCP/API/SDK/CLI exposure through the canonical registry.

The existing theme, runtime, registry and every previous phase are preserved.

## Capability totals

| Measure                                                  |                               Result |
| -------------------------------------------------------- | -----------------------------------: |
| Requested capabilities                                   |          **75** (40 video, 35 audio) |
| Capabilities with at least a real contract               |             **43** (75 − 32 blocked) |
| Published dedicated tools                                |                               **23** |
| Reused existing tool                                     |                                **1** |
| Planner contracts (real math, transformation in browser) |                               **15** |
| Partial (real tool plus documented gap)                  |                                **3** |
| Workspace-only (browser)                                 |                                **1** |
| Blocked capabilities (documented reasons)                |                               **32** |
| **New media tools published**                            |                               **43** |
| **Total media tools in the registry**                    | **44** (43 new + metadata inspector) |
| Video tools                                              |                                   19 |
| Audio tools                                              |                                   25 |
| Connected media workflows                                |                                    3 |

The 75-item breakdown with a status and reason for every capability is in [PHASE_12_IMPLEMENTATION_CHECKLIST.md](PHASE_12_IMPLEMENTATION_CHECKLIST.md).

## Published video and audio pages

- `/video` hub and `/audio` hub, both indexable with populated subcategory routes.
- 19 video pages and 25 audio pages under `/video/<slug>` and `/audio/<slug>`.
- 8 populated media subcategory routes (4 new video topics, 4 audio topics).

## Supported formats and codecs

| Category         | Read                                                                        | Write                                                      |
| ---------------- | --------------------------------------------------------------------------- | ---------------------------------------------------------- |
| Audio            | WAV PCM everywhere; MP3, M4A/AAC, OGG, FLAC, OPUS in browsers via Web Audio | WAV (16/24/32-bit, float 32)                               |
| Video containers | MP4/M4A/MOV, WebM, OGG, FLAC, WAV, MP3, GIF (probe)                         | GIF (pure JS), SRT/VTT                                     |
| Subtitles        | SRT, WebVTT                                                                 | SRT, WebVTT                                                |
| Browser video    | Any `<video>`-playable codec for preview                                    | MediaRecorder container (MP4 or WebM depending on browser) |

Full details: [MEDIA_CODEC_COMPATIBILITY.md](MEDIA_CODEC_COMPATIBILITY.md).

## Browser and device compatibility

- **Tested:** Chrome desktop and mobile emulation, Firefox and WebKit through Playwright. All 7 Phase 12 scenarios pass in each, with axe checks.
- **Capability-based, not name-based:** the workspace uses `detectMediaCapabilities()` and disables or explains unsupported actions.
- **Not verified:** physical iOS/Android devices, Safari on iOS, and a manual screen-reader audit.
- The layout sweep covers 920 pages at 1366/940 px and 390/320 px.

## Local and remote processing

- **Local (default):** everything in the browser workspace. Audio decode, waveform, WAV export, video preview and MediaRecorder clip export, GIF frames, subtitle editing.
- **Remote (opt-in):** the 43 pure-JavaScript tools are exposed through the authenticated REST API and remote MCP. They process the stateless media contracts (WAV/GIF/SRT/timeline), not browser-only recording.
- **No automatic upload:** if local processing fails, the file is never sent anywhere.

## Maximum tested sizes and durations

| Tested           | Value                                           |
| ---------------- | ----------------------------------------------- |
| Video fixture    | 10,381-byte MP4, 320×180, 1.19 s                |
| Audio fixture    | 1 s WAV at 8 kHz; 5 s at 44.1 kHz in benchmarks |
| Subtitle fixture | 2-cue SRT                                       |
| GIF fixture      | 8×8, 2 frames                                   |

The enforced limits are higher (16 MB files, one hour of decoded audio), but **files near those limits were not exercised in this session** and the report does not claim they were.

## Performance and memory

Measured with `scripts/media-benchmarks.ts` (5 s mono tone at 44.1 kHz):

| Operation                      |                   ms |
| ------------------------------ | -------------------: |
| WAV encode / decode            |          2.01 / 1.78 |
| Resample                       |                58.16 |
| 3-band EQ                      |                 6.28 |
| Spectral noise reduction       |               173.75 |
| Waveform peaks                 |                 1.14 |
| FFT spectrum                   |                 0.57 |
| GIF quantize / encode / decode | 25.13 / 25.49 / 4.06 |
| Subtitle 500 cues              |                 0.80 |

Memory was not profiled with an external profiler. Decoded PCM is the dominant allocation and is bounded by the 16 MB input and one-hour caps; video is streamed through the `<video>` element instead of being buffered as frames.

## Infrastructure cost implications

- No server-side media compute is provisioned or used: encoding happens on the user's device.
- Cloudflare Workers handle only the existing API/MCP orchestration for the pure tools; no video encoding runs there.
- No R2 media storage was provisioned; structured file references work only when a deployment configures storage.
- No paid codec, AI or speech service is used.
- The 43 tools add static pages and API routes, not media compute cost.

## MCP and API compatibility

- 920 registry tools, **833 REST API tools**, **923 local MCP entries**, **836 remote MCP entries**.
- Canonical typed schemas, file sources (`bytes` or authorized `fileId`), quality settings, documented limits and structured errors.
- Real video transcoding and transcription are deliberately **not** advertised.
- Details: [MEDIA_MCP_INTEGRATION.md](MEDIA_MCP_INTEGRATION.md).

## Security and privacy verification

- Local-first processing with object URL cleanup, bounded parsers, magic-byte validation and readable errors.
- No filename, media byte, transcript or private metadata is logged.
- No DRM circumvention or platform downloading exists.
- Browser permissions are requested only from a click.
- Details: [MEDIA_SECURITY_PRIVACY.md](MEDIA_SECURITY_PRIVACY.md).

## Marketing demonstration readiness

`docs/media-marketing.json` contains 44 entries for the published media tools with the question, example configuration, verified output, video hook, tutorial title, social caption, canonical URL, sample-media provenance and disclosure. The deterministic Playwright scenarios double as recording scripts for the workspace demos. Videos are not recorded. Ad components are reused and remain inert without approval.

## Test and build results

| Check                                  | Result                                       |
| -------------------------------------- | -------------------------------------------- |
| `pnpm test`                            | **1,453 passed** in 31 files                 |
| Phase 12 suite                         | **36 passed**                                |
| Typecheck / lint / format / boundaries | Passed                                       |
| Web build                              | **3,032 static pages**                       |
| Admin build                            | Passed                                       |
| `pnpm verify:workers`                  | Passed                                       |
| Phase 12 E2E                           | **7 desktop, 7 mobile, 14 Firefox + WebKit** |
| Phase 10 + 11 regression E2E           | **15 passed**                                |
| Layout sweep                           | **920/920 desktop**, **920/920 mobile**      |

Full evidence: [MEDIA_TEST_REPORT.md](MEDIA_TEST_REPORT.md).

## Update, 2026-12-24: video studio

`/video` now opens with a browser editor: upload first, then choose the edits. It adds `mediabunny` (MPL-2.0) to `apps/web` and fixes invalid LZW output in the shared GIF encoder. The codec blocker below still applies to registry tools, the API and MCP. Details, evidence and unverified items: [VIDEO_STUDIO.md](VIDEO_STUDIO.md).

## Update, 2026-12-24: audio studio

`/audio` now opens with a browser sound editor: upload first, then choose the edits. The work also corrected three published tools (audio speed changer, pitch changer and noise reduction), whose output was measurably wrong. Details, evidence and unverified items: [AUDIO_STUDIO.md](AUDIO_STUDIO.md).

## Remaining blockers and deferred functionality

- **Codec stack.** 22 video capabilities and 10 audio conversions need a commercially licensed cross-platform codec build (or a decision to publish browser-only tools). FFmpeg.wasm's common build is GPL and was rejected.
- **Transcription.** No local speech model is installed; kept unpublished.
- **Voice recorder.** Not built.
- **Advanced studios.** Crop overlays, effects previews, burn-in subtitles and batch ZIP queues are future work.
- **Untested limits.** Large files and long durations were not exercised; physical devices and staging were not verified.

Next steps: [PHASE_13_HANDOFF.md](PHASE_13_HANDOFF.md).
