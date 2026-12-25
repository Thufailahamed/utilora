# Media Codec Compatibility

What Utilora can genuinely read and write, and what it cannot.

## Containers the engine can inspect

| Container       | Extensions             | Details read                                                     |
| --------------- | ---------------------- | ---------------------------------------------------------------- |
| WAV             | `.wav`                 | Sample rate, channels, bit depth, duration                       |
| MP3             | `.mp3`                 | Bitrate, sample rate, channels, duration, ID3 basics             |
| MP4 / M4A / MOV | `.mp4`, `.m4a`, `.mov` | Duration, codecs, dimensions for video tracks, audio sample data |
| OGG             | `.ogg`                 | Opus/Vorbis codec, rate, channels, duration                      |
| FLAC            | `.flac`                | Rate, channels, bit depth, duration                              |
| GIF             | `.gif`                 | Dimensions, frames, delays, loop, palettes (decoded)             |
| SRT / VTT       | `.srt`, `.vtt`         | Cues with timestamps                                             |

WebM/Matroska metadata falls back to the browser adapter when available; the Node path reports a warning instead of guessing.

## Decoding

| Format                        | Node           | Browser                                                          |
| ----------------------------- | -------------- | ---------------------------------------------------------------- |
| WAV PCM                       | Yes (engine)   | Yes (engine)                                                     |
| MP3, M4A/AAC, OGG, FLAC, OPUS | No             | Yes, via Web Audio `decodeAudioData` (support varies by browser) |
| MP4/MOV/WebM video            | Container only | Playback via `<video>` when the browser supports the codec       |
| GIF                           | Yes (engine)   | Yes (engine)                                                     |
| SRT/VTT                       | Yes (engine)   | Yes (engine)                                                     |

## Encoding

| Format                    | Node | Browser                                                                            |
| ------------------------- | ---- | ---------------------------------------------------------------------------------- |
| WAV PCM                   | Yes  | Yes                                                                                |
| GIF                       | Yes  | Yes                                                                                |
| SRT / VTT                 | Yes  | Yes                                                                                |
| MP3, OGG, FLAC, OPUS, AAC | No   | No encoder is bundled                                                              |
| MP4 / WebM video          | No   | Via MediaRecorder while recording the workspace canvas (format depends on browser) |

## Browser codec matrix (as reported by the browser, not by name)

`detectMediaCapabilities()` reports support for MP3, WAV, OGG, FLAC, AAC, WebM video and MP4 video using `canPlayType` and feature detection. Chrome, Firefox, Safari and Edge differ; the workspace shows the result for the current browser.

## Licensing notes

- No third-party media codec is bundled. WAV, GIF and subtitle codecs were implemented for Utilora.
- The browser's own decoders are used through standard APIs; they are provided by the browser, not redistributed by Utilora.
- FFmpeg.wasm is intentionally absent because the common build is GPL (x264). Any future integration must use a commercially reviewed, LGPL-only build with notices.

## Honest limits

A file whose container is recognized is not automatically decodable. The workspace reports a clear error when the browser cannot decode a file, and never uploads it as a fallback.
