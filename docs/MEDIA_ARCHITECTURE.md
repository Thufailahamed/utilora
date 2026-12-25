# Media Architecture

Utilora Media is the Phase 12 video and audio platform. This phase ships real media processing where an honest cross-platform implementation exists, and records exactly which capabilities are blocked rather than publishing placeholders.

## Layers

```
apps/web (video/audio hubs, media workspace, tool pages)
        │
packages/tool-registry  ── 43 new media tools + existing media_metadata_inspector
        │
packages/media-engine
  ├── index.ts      container inspection (WAV, MP3, MP4/M4A/MOV, OGG, FLAC), WAV trim, capabilities
  ├── audio.ts      WAV codec, resampling, edits, dynamics, EQ, noise, analysis, tone generation
  ├── subtitle.ts   SRT/WebVTT parsing, editing, validation, serialization
  ├── gif.ts        GIF LZW codec, quantization, frame decoding
  └── video.ts      timecodes, timeline plans, aspect presets, bitrate/size planning
        │
apps/web/components/media  ── previews, waveform, timeline selection, subtitle editor, local exports
```

- The engine is pure: no DOM, no network, no clock. The workspace owns browser APIs (Web Audio, MediaRecorder, canvas, object URLs).
- The registry contract is the same everywhere. The browser workspace adds features (decode any browser-supported format, record a clip) on top of the same engine functions.
- No heavy media library is in the initial bundle. Workspace code is a lazy chunk; the engine only loads on media routes.

## Divisions

| Division | Registry category | Published tools                               |
| -------- | ----------------- | --------------------------------------------- |
| Video    | `video`           | 19 (18 new + the existing metadata inspector) |
| Audio    | `audio`           | 25                                            |

## Processing model

1. A file arrives as bytes (`Uint8Array`) or an authorized file reference.
2. The tool validates it with the media engine (magic bytes, container parsing, bounds).
3. A pure engine function transforms or plans.
4. The runtime validates the output schema and returns a file reference or inline bytes.

The browser workspace additionally decodes audio with Web Audio and records video with canvas + MediaRecorder, then hands results to the same engine for encoding and export.

## Why not FFmpeg.wasm

FFmpeg.wasm was evaluated and is not used:

- The commonly distributed `@ffmpeg/core` build is GPL because it includes x264. A commercial product cannot ship it without GPL obligations.
- Multi-threaded builds need SharedArrayBuffer with COOP/COEP headers, which would affect authentication and advertising embeds.
- A ~30 MB wasm download is far beyond the lazy-loading budget for a first interaction, and it still would not run every tool's example in Node deterministically.

A commercially licensed, LGPL-only codec build remains the documented path for full conversion (see PHASE_13_HANDOFF.md).

## Related documents

- [MEDIA_PROCESSING_ENGINE.md](MEDIA_PROCESSING_ENGINE.md) · [MEDIA_CODEC_COMPATIBILITY.md](MEDIA_CODEC_COMPATIBILITY.md)
- [BROWSER_MEDIA_PROCESSING.md](BROWSER_MEDIA_PROCESSING.md) · [MEDIA_WORKSPACE.md](MEDIA_WORKSPACE.md)
- [MEDIA_PROCESSING_LIMITS.md](MEDIA_PROCESSING_LIMITS.md) · [MEDIA_SECURITY_PRIVACY.md](MEDIA_SECURITY_PRIVACY.md)
- [MEDIA_MCP_INTEGRATION.md](MEDIA_MCP_INTEGRATION.md) · [MEDIA_CAPABILITY_MATRIX.md](MEDIA_CAPABILITY_MATRIX.md)
- [PHASE_12_IMPLEMENTATION_CHECKLIST.md](PHASE_12_IMPLEMENTATION_CHECKLIST.md)
