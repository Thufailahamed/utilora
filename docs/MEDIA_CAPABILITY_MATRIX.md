# Media Capability Matrix

The authoritative per-capability status list is [PHASE_12_IMPLEMENTATION_CHECKLIST.md](PHASE_12_IMPLEMENTATION_CHECKLIST.md), regenerated from `scripts/generate-media-docs.mjs`. This page summarizes it.

## Requested 75 capabilities

| Group      | Requested | Published / real contract | Partial | Planner | Workspace-only | Reused | Blocked |
| ---------- | --------: | ------------------------: | ------: | ------: | -------------: | -----: | ------: |
| Video (40) |        40 |                         0 |       2 |      15 |              0 |      1 |      22 |
| Audio (35) |        35 |                        23 |       1 |       0 |              1 |      0 |      10 |
| **Total**  |    **75** |                    **23** |   **3** |  **15** |          **1** |  **1** |  **32** |

"Planner" means a validated planning/estimate contract with the transformation performed by the browser workspace where supported; it is never presented as a completed remote conversion. "Partial" means a real tool with a documented missing capability.

## Published registry tools

| Division  |                        Tools | Examples                                                                |
| --------- | ---------------------------: | ----------------------------------------------------------------------- |
| Video     |                           19 | Trim planner, GIF optimizer, subtitle editor, aspect ratio, target size |
| Audio     |                           25 | Trimmer, merger, EQ, denoiser, waveform, spectrum, tone generator       |
| **Total** | **44** (43 new + 1 existing) |                                                                         |

## Platform exposure

All media tools are pure JavaScript and worker compatible, so they are exposed on web, API, remote MCP, local MCP, CLI and SDK. Tools that need browser-only APIs (waveform playback, clip recording) keep those features in the workspace, not in the remote contract.

## Environments

| Environment   | Supported                                                     |
| ------------- | ------------------------------------------------------------- |
| Browser       | Yes for every tool; the workspace adds previews and recording |
| Node          | Yes for every published example (WAV/GIF/SRT/timeline)        |
| Worker        | Yes (pure JavaScript)                                         |
| Native mobile | Not developed in this phase                                   |

## Formats

See [MEDIA_CODEC_COMPATIBILITY.md](MEDIA_CODEC_COMPATIBILITY.md) for the exact read/write matrix.
