# Media Processing Limits

Every limit is enforced by schema or engine validation, not by UI hints alone.

## File limits

| Limit                                      | Value                                |
| ------------------------------------------ | ------------------------------------ |
| Local media file                           | 16 MB (registry `maxLocalFileBytes`) |
| Inline byte array                          | 4 MB                                 |
| Structured file reference                  | Authorized file store only           |
| Import/export JSON (Daily-style envelopes) | 2 MB (not used by media tools)       |

## Audio limits

| Limit            | Value                                                     |
| ---------------- | --------------------------------------------------------- |
| Decoded audio    | 1 hour                                                    |
| Channels         | 8 input, mono/stereo output helpers                       |
| Sample rate      | 1,000–384,000 Hz                                          |
| WAV bit depth    | 8/16/24/32-bit integer, 32-bit float in; 16/24/32-bit out |
| Pitch shift      | ±12 semitones                                             |
| Speed            | 0.25×–4×                                                  |
| Loop             | 2–50 repeats                                              |
| EQ bands         | 8                                                         |
| Compressor ratio | 1–20, attack 0.1–500 ms, release 1–2,000 ms               |

## Video planning limits

| Limit       | Value     |
| ----------- | --------- |
| Split parts | 2–20      |
| Merge clips | 2–20      |
| Loop        | 2–20      |
| Speed       | 0.25×–4×  |
| Frame rate  | 1–120 fps |
| Thumbnails  | 1–12      |
| Batch files | 20        |
| GIF frames  | 500       |

## Browser workspace limits

| Limit           | Value                                    |
| --------------- | ---------------------------------------- |
| File            | 16 MB                                    |
| Clip recording  | Real time, bounded by the selected range |
| Waveform canvas | 720×120 display, 320 peak buckets        |
| GIF thumbnails  | First 8 frames                           |

## Text limits

Subtitle text: 40,000 characters, 2,000 cues. Timeline text fields: 20,000 characters, 200 rows.

## Errors

Invalid files, ranges, rates or codecs fail with a readable message (for example "End 200s is after the 120s duration" or "This browser has no Web Audio support"). No tool returns a partial or fabricated result.
