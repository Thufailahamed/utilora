# Browser Media Processing

Media processing is browser-first. The server never encodes video or audio in this phase.

## Capability detection

The workspace and engine detect, never guess:

- `detectMediaCapabilities()` checks Web Audio, MediaRecorder, WebCodecs and which formats the current browser can play (`canPlayType`).
- Unsupported actions are disabled or explained in plain words.
- The actual codec list belongs to the browser; no browser name is hard-coded.

## What runs where

| Operation                          | Browser API                              | Notes                                                                                                |
| ---------------------------------- | ---------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| Audio decode (MP3, M4A, OGG, FLAC) | Web Audio `decodeAudioData`              | PCM is then processed by the engine                                                                  |
| Waveform and editing               | Canvas + engine peaks                    | Selection exported as WAV                                                                            |
| Video preview                      | `<video>`                                | Codec support is the browser's                                                                       |
| Clip export                        | Canvas `captureStream` + `MediaRecorder` | Real-time recording; format depends on browser (MP4 in Chrome/Safari when supported, otherwise WebM) |
| GIF preview and optimization       | Engine + canvas                          | Pure JS                                                                                              |
| Subtitle editing                   | Textarea + engine                        | SRT/VTT only                                                                                         |
| Spectrum and levels                | Engine FFT                               | Pure JS                                                                                              |

## Memory strategy

- Object URLs are revoked when a file is replaced or the workspace unmounts.
- Files are capped at 16 MB and audio at one hour of decoded PCM.
- Audio is decoded once and cached as Float32 channels; video is streamed by the `<video>` element and never held in memory as frames.
- Recording draws one frame at a time to a canvas instead of buffering the whole video.

## Known browser boundaries

- `MediaRecorder` output is real-time: a 30 s clip takes about 30 s.
- Background throttling can stall recording; the workspace warns to keep the tab visible.
- Safari may produce MP4/H.264; Chrome may produce WebM or MP4 depending on version.
- iOS suspends recording when the screen locks; nothing is uploaded to compensate.
- WebCodecs is detected but not required; no tool depends on it.

## Privacy

Processing happens on the device. The browser workspace never posts file bytes to Utilora. Remote API/MCP use is an explicit, authenticated action on the stateless contracts and never the automatic fallback.
