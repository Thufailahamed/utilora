# Audio Studio (`/audio`)

The Audio hub opens with a working editor. A visitor drops a recording, then chooses what to do with it. Every edit is heard and seen at once. Edits stack in one recipe, always start from the original, and export once.

## Structure

| Part                      | Location                                                               |
| ------------------------- | ---------------------------------------------------------------------- |
| Page, metadata, catalog   | `apps/web/app/audio/page.tsx`                                          |
| Studio and page UI        | `apps/web/components/audio/`                                           |
| Open, play, export        | `apps/web/lib/audio-browser.ts`                                        |
| Render worker             | `apps/web/workers/sound.worker.ts`                                     |
| Sound processing (pure)   | `packages/media-engine/sound.ts` (`@utilora/media-engine/sound`)       |
| Shared with the video hub | `components/video/trim-rail.tsx`, `components/ui/use-file-drop.ts`     |
| Sample and its drawings   | `scripts/generate-audio-sample.mjs`, `scripts/generate-audio-waves.ts` |
| Tests                     | `tests/sound-studio.test.ts`, `e2e/audio-studio.spec.ts`               |

The studio is a browser feature of the hub page, not a registry tool. The 25 published audio tools keep their ids, routes and contracts.

## Processing

- Order: noise reduction, channels, cuts, pauses, tone, speed and pitch, reverse, loudness and limiter, fades, repeats.
- Loudness follows ITU-R BS.1770. The result matched the FFmpeg `ebur128` meter within 0.1 LU on the sample.
- Speed keeps the pitch, and pitch keeps the length.
- Pauses are found relative to the loud parts. Steady room noise raises the limit, so pauses with hiss are found too.
- Decoding and encoding use the browser's codecs through `mediabunny` (MPL-2.0), imported when a visitor opens a file. Exports are M4A (AAC), Ogg (Opus) or WAV (16-bit).
- **MP3 export is not offered.** Browsers have no MP3 encoder, and shipping one needs a license review.
- The sample recording is composed by the script above and contains no third-party material.

## Limits and privacy

- Files up to 500 MB and 40 minutes. Stereo over 20 minutes is opened in mono. Sound is resampled to 48 kHz unless it is 44.1 or 48 kHz.
- Everything runs on the device. Nothing is uploaded, logged or stored. The open recording stays in memory until the tab is closed or reloaded.
- Source tags are not copied to the export.

## Tool corrections

Measured before and after, and covered by `tests/phase12-media.test.ts`:

- **Audio speed changer**: 2× returned the same length and pitch. It now halves the length and raises the pitch, like tape.
- **Audio pitch changer**: +12 semitones left a 440 Hz tone at 440 Hz and ended in silence. It now shifts the pitch and keeps the length.
- **Audio noise reduction**: added a tremolo to steady tones. The analysis windows now sum evenly.

## Verification (2026-12-24)

Tested in desktop Chrome on macOS and in Chrome with an emulated phone. MP3, M4A, WAV, FLAC, Ogg and MP4 files were opened, and M4A, Ogg and WAV exports were read back with FFprobe and FFmpeg. Loudness targets of −14 and −16 LUFS measured −14.1 and −16.0. A 36-minute MP3 opened in 5 s, had its noise reduced in 15 s and exported in 15 s. Broken, empty and silent-video files give a readable message. No request other than GET was sent.

Automated checks: 1,510 unit tests, lint and package boundaries passed. The audio studio, video studio and Phase 12 E2E specs passed (34 tests, desktop and mobile sizes), including axe and overflow checks.

The web build and those E2E specs ran in a copy of the repository in which type checking was switched off for `packages/tool-registry/search.ts`. That file had three type errors from unrelated work in progress, which also stop the web build in the repository itself.

Not verified: Firefox, Safari, physical phones, files near 500 MB, surround sound, a manual screen-reader pass, the full layout sweep and `pnpm verify:workers`.
