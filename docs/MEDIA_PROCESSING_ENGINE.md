# Media Processing Engine

`@utilora/media-engine` is the shared video/audio engine. It is pure TypeScript with no third-party media dependency.

## Modules

| Module        | Exports                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `index.ts`    | `inspectMedia`, `trimWav`, `createTestWav`, `detectMediaCapabilities`, `MEDIA_ENGINE_CAPABILITIES`                                                                                                                                                                                                                                                                                                       |
| `audio.ts`    | `decodeWav`, `encodeWav`, `resample`, `trimAudio`, `concatAudio`, `toMono`, `toStereo`, `splitChannels`, `changeSpeed`, `changePitch`, `reverseAudio`, `loopAudio`, `applyGain`, `peakDb`, `rmsDb`, `normalizePeak`, `normalizeRms`, `limiter`, `compressor`, `equalizer`, `fadeAudio`, `noiseGate`, `noiseReduction`, `removeSilence`, `fft`, `spectrum`, `waveformPeaks`, `audioStats`, `generateTone` |
| `subtitle.ts` | `parseSrt`, `parseVtt`, `serializeSrt`, `serializeVtt`, `shiftCues`, `scaleCues`, `cueStats`, `validateCues`, `retimeByRate`                                                                                                                                                                                                                                                                             |
| `gif.ts`      | `decodeGif`, `encodeGif`, `quantizeFrame`, `gifFrameToRgba`, `gifSummary`                                                                                                                                                                                                                                                                                                                                |
| `video.ts`    | `parseTimecode`, `formatTimecode`, `trimPlan`, `splitPlan`, `cutPlan`, `mergePlan`, `retimePlan`, `loopPlan`, `aspectFit`, `scaleResolution`, `recommendBitrate`, `estimateSize`, `targetBitrate`, `frameRatePlan`, `thumbnailTimes`, `gifFramePlan`, `batchPlan`, `ASPECT_PRESETS`                                                                                                                      |

## Audio codec

- Reads PCM WAV (8/16/24/32-bit integer and 32-bit float, extensible headers) up to 8 channels and one hour.
- Writes 16/24/32-bit PCM or 32-bit float WAV.
- Resampling is windowed-sinc with 8 lobes and a Nyquist-aware cutoff.
- Speed changes work like tape: the pitch moves with the speed. Pitch shifting stretches by waveform-similarity overlap-add and resamples, so the length stays the same; noise reduction is a spectral gate with an estimated noise floor. Both are documented as such, never as AI.

## Inverse FFT

`fft` is a radix-2 Cooley–Tukey transform. The inverse is the same transform with conjugated imaginary parts, normalized by the window size.

## GIF codec

- Median-cut quantization to at most 256 colors, with one transparent slot when needed.
- Standard LZW with clear/end codes, variable code width and dictionary resets.
- Decoder handles global/local color tables, graphic control extensions, Netscape looping and sub-block framing.

## Timeline planning

Plans validate ranges against real durations and return exact frame/time offsets. They never claim to have re-encoded anything: output fields are named plans and the browser workspace performs the recording.

## Determinism

No module reads the clock, network or storage. Randomness does not exist in the engine. Given the same bytes and options, every function returns the same result.
