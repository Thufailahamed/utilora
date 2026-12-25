# Media MCP and API Integration

The 43 new media tools are published through the canonical registry, so they appear on every surface that supports their declared platforms.

## Surfaces

| Surface    | Media tools                                                     |
| ---------- | --------------------------------------------------------------- |
| Website    | `/video` and `/audio` hubs, tool pages with the media workspace |
| REST API   | 43 new tools (all worker-compatible pure JavaScript)            |
| Remote MCP | Same contracts through the MCP server backed by the API         |
| Local MCP  | Full registry                                                   |
| SDK        | Typed clients over the REST API                                 |
| CLI        | `tools execute <id> --input input.json` locally or `--remote`   |
| Workflows  | Three media workflows                                           |

## Representative capabilities

- `inspect_video` → existing `media_metadata_inspector`
- `convert_audio` → `universal_audio_converter`
- `trim_audio` → `audio_trimmer`
- `merge_audio` → `audio_merger`
- `normalize_audio` → `audio_normalizer`
- `generate_waveform` → `audio_waveform_generator`
- `trim_video` → `video_trim_planner`
- `resize_video` → `video_resolution_changer`
- `compress_video` → `video_compressor`
- `extract_video_frame` → `video_thumbnail_generator` (timestamps)
- `generate_calendar_event` → not media; see Daily.

## Not advertised

- Real video transcoding over the API: no server codec stack exists, so no tool pretends to re-encode video remotely.
- `transcribe_audio`: no local speech model is installed.

## Contracts

Every tool declares typed Zod input/output schemas, file sources (`bytes` or authorized `fileId`), quality settings, processing limits (16 MB, 10-second tool timeout by default) and structured errors (`INVALID_INPUT`, `UNSUPPORTED_FORMAT`, `EXECUTION_FAILED`, `FILE_UNAVAILABLE`).

## Async execution

Long operations can use the existing jobs infrastructure where the API supports it; the media tools themselves are bounded to complete inside the tool timeout, and the browser workspace handles long recordings with cancellation instead.

## Privacy

Remote execution is opt-in and authenticated. Local MCP and the browser send nothing. Confidential media inputs are never logged.
