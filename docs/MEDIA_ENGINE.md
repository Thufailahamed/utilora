# Audio and Video Engine Foundation

`@utilora/media-engine` is a metadata-first foundation; **no FFmpeg.wasm, WebCodecs-dependent pipeline or heavy media codec is bundled or globally loaded.** It works in browser, Node, Workers and API.

## Capabilities

- **Container metadata parsers:** WAV (RIFF fmt/data: PCM/float, channels, sample rate, byte rate, bit depth, duration), MP3 (ID3v2 title/artist/album/track tags, frame header version/layer/bitrate/sample rate/channels, CBR duration estimate warning), FLAC (STREAMINFO sample rate/channels/bit depth/total samples), OGG (Opus/Vorbis headers, last-page granule duration at 48 kHz/Opus or header sample rate), MP4/M4A/MOV (box parser: mvhd duration, tkhd dimensions, mdhd track duration, hdlr audio/video handlers, stsd codec fourcc, audio channels/sample rate). WebM is detected but metadata parsing is not implemented; a warning tells callers to use browser media element fallback.
- `inspectMedia(bytes, hints)` returns format, MIME, kind, size, durationSec, bitrate, audio/video track info, metadata, warnings. Malformed inputs throw clear errors.
- **Lightweight reference operation:** `trimWav(bytes, {startSec, endSec})` slices uncompressed PCM 8/16/24-bit WAV frames by time range, clamps validation, returns a new WAV with updated headers/real duration. This is the single reference media operation in Phase 2.
- `createTestWav(...)` fixture helper for tests/examples (52-byte example WAV used by registry example).
- `detectMediaCapabilities(scope)` uses `canPlayType`/feature checks for audio MP3/WAV/Ogg/FLAC/AAC and video WebM/MP4, plus WebAudio, MediaRecorder and WebCodecs flags — no browser-name sniffing.

## Reference tool

`media_metadata_inspector` (video/inspect, handles audio and video files) reads WAV/MP3/OGG/FLAC/MP4/M4A/MOV headers and reports metrics + previews audio/video via temporary blob URL in browser where supported. It does not transcode.

## FFmpeg.wasm / WebCodecs evaluation and limitations

- FFmpeg.wasm: large bundles (tens of MB), memory/cross-origin-isolation needs, codec licensing depends on build (LGPL/GPL), slow startup; not suitable for global loading or Cloudflare Worker limits. Deferred for later media phases behind a lazy worker-hosted adapter with explicit user consent if remote fallback is ever considered.
- WebCodecs: hardware-accelerated encode/decode available in Chromium and increasingly elsewhere, but container muxing/demuxing is not provided by WebCodecs; capability detection exists but no pipeline is built yet.
- Web Audio API/MediaRecorder: real-time browser recording/analysis boundaries; no editor tools in Phase 2.
- MP3 duration is CBR-estimated; MP4 frame rate/bit depth not parsed; WebM parsing; ID3v2.4 UTF-16 edge cases; HE-AAC; trimming non-PCM formats are deferred.
- Codec availability varies by browser/device; use capability detection rather than assuming support. No media library dependency is bundled; `media-engine` package has no third-party runtime dependencies.

## Tests

Unit tests create a 1-second 8 kHz mono 16-bit WAV, verify metadata/bitrate, trim to 0.5s, verify trimmed metadata and reject invalid ranges/invalid media. Media tool example execution is part of registry tests.
