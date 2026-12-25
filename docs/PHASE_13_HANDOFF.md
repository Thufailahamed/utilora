# Phase 13 Handoff

Phase 12 (Utilora Media) is implemented and verified as far as the current codec constraints allow. This document records what exists, what is blocked and where the next phase should start.

## What exists

- Shared pure media engine: WAV codec, DSP, GIF codec, subtitles, timeline plans, metadata probing.
- 43 new media tools (25 audio, 18 video) plus the existing metadata inspector, published through the canonical registry on every surface.
- Browser media workspace with real previews, waveform, timeline selection, subtitle editing and local clip/audio exports.
- Video and Audio hubs, three connected media workflows, media documentation set, capability checklist and marketing metadata.

## What is blocked and why

1. **Video conversion and effects (22 capabilities).** Full transcoding needs a codec stack that runs in every declared environment. WebCodecs is browser-only; FFmpeg.wasm's common build is GPL due to x264 and would also require COOP/COEP headers. A commercially licensed LGPL build (libvpx, opus, vorbis, flac, lame) is the next step, or a decision to publish browser-only tools and change the registry's Node-example invariant.
2. **Audio format encoders (10 capabilities).** No MP3/OGG/FLAC/OPUS encoders are bundled. Adding them requires a license review and lazy wasm loading.
3. **Transcription.** No commercially permitted local speech model is installed. Keep it unpublished until a local Whisper-class model with clear licenses is available.
4. **Voice recorder.** Needs microphone permissions and a browser-only contract; not built.

## Recommended next steps

1. Decide the browser-only tool policy. If web-only tools may be published, a large part of the video list becomes implementable with WebCodecs + a muxer, with capability detection and clear errors.
2. Otherwise, obtain a commercially licensed LGPL FFmpeg build, add notices, lazy-load it in a worker, and re-run the capability matrix.
3. Add MP3/OGG/FLAC encoders after license review to close the audio conversion gap.
4. Extend the workspace: crop overlay, rotation, effects preview, batch queue with ZIP downloads, subtitle burn-in via canvas text.
5. Evaluate a local ONNX speech model for transcription.
6. Keep the permanent rules in AGENTS.md: engine first, canonical registry, honest boundaries, real verification.

## Environment notes

- Not a git repository; changes exist only on disk.
- `PATH="/tmp/utilora-tools/node_modules/.bin:$PATH"` for pnpm; `UTILORA_CHROME_PATH="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"` for Playwright.
- Regenerate after catalog changes: `scripts/generate-media-docs.mjs`, `scripts/generate-example-outputs.mjs` (+ Prettier), `scripts/generate-calculator-docs.mjs`, `scripts/generate-tool-catalog.mjs`, `node scripts/generate-page-inventory.mjs`.
- Count assertions live in `tests/core.test.ts`, `tests/phase1-domain.test.ts`, `tests/website-first.test.ts`, `apps/api/api.test.ts`, `apps/mcp-server/mcp.test.ts`, `apps/mcp-server/remote.test.ts` and `scripts/verify-workers.mjs`.
