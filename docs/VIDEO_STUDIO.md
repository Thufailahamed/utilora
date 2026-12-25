# Video Studio (`/video`)

The Video hub opens with a working editor. A visitor drops a video, then chooses what to do with it. Edits stack in one recipe and export once from the original file.

## Structure

| Part                    | Location                                                       |
| ----------------------- | -------------------------------------------------------------- |
| Page, metadata, catalog | `apps/web/app/video/page.tsx`                                  |
| Studio and page UI      | `apps/web/components/video/`                                   |
| Browser adapter         | `apps/web/lib/video-browser.ts`                                |
| Pure planning           | `packages/media-engine/edit.ts` (`@utilora/media-engine/edit`) |
| Tests                   | `tests/video-edit.test.ts`, `e2e/video-studio.spec.ts`         |

The studio is a browser feature of the hub page, not a registry tool. The 19 published video tools keep their ids, routes and contracts, and the planners remain planners.

## Processing

- The preview and the export share one compositor.
- Decoding, encoding and muxing use WebCodecs through `mediabunny` 1.66.8 (MPL-2.0, unmodified). It is imported only when a visitor opens a video.
- Trim, mute and container changes copy the original stream when the format allows it. Other edits encode again.
- Speed changes keep the pitch.
- A target size gets up to three encodes. The result says so when the target was out of reach.
- GIFs reuse `@utilora/media-engine/gif` and stop at 240 frames.

## Limits and privacy

- Files up to 500 MB. Everything runs on the device and nothing is uploaded or logged.
- Exports are written without the source location, device and author tags.
- Codec support depends on the browser. Without an H.264 encoder an MP4 uses another codec and the result says so.

## GIF encoder fix

The LZW encoder in `packages/media-engine/gif.ts` produced invalid code streams for longer runs, which other decoders rejected. This also affected the published GIF Optimizer. The encoder now uses numeric prefix codes, and `tests/video-edit.test.ts` covers the round trip.

## Verification (2026-12-24)

Tested in desktop Chrome on macOS and in Chrome with an emulated 390 px touch screen. Exports were decoded with FFmpeg without errors: MP4, MOV, WebM, M4A, WAV, GIF and PNG. A 38 MB rotated 1080 × 1920 MOV reached 11.5 MB at a 30% target.

Automated checks on the same date: 1,495 unit tests passed, as did typecheck, lint, package boundaries, and the web and admin production builds. The video studio, Phase 12 and image studio E2E specs passed in Chrome at desktop and mobile sizes. The 920-page layout sweep and `pnpm verify:workers` were not run.

Not verified: Firefox, Safari, physical phones, HEVC and HDR sources, surround sound, files near 500 MB, and a manual screen-reader pass.
