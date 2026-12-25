import type { GeneratorWorkflowUi } from "./generator-workflow-ui";

/** Media workflow UI metadata (Phase 12). */
export const MEDIA_WORKFLOW_UI: Record<string, GeneratorWorkflowUi> = {
  "media-tone-analysis": {
    title: "Tone → waveform → spectrum",
    description:
      "Generate a tone, extract its waveform peaks and measure its dominant frequency.",
    runLabel: "Analyze the tone",
    inputs: [
      {
        key: "frequency",
        label: "Frequency (Hz)",
        kind: "number",
        defaultValue: 440,
      },
      { key: "seconds", label: "Seconds", kind: "number", defaultValue: 1 },
      {
        key: "buckets",
        label: "Waveform buckets",
        kind: "number",
        defaultValue: 120,
      },
    ],
    outputs: [
      { key: "durationSec", label: "Duration", kind: "text" },
      { key: "waveformPeaks", label: "Waveform buckets", kind: "text" },
      { key: "dominantHz", label: "Dominant frequency", kind: "text" },
      { key: "peakDb", label: "Peak level", kind: "text" },
    ],
  },
  "media-tone-cleanup": {
    title: "Tone → EQ → compress → normalize",
    description:
      "Shape a tone with EQ, limit its peaks and normalize the final level, passing file outputs between tools.",
    runLabel: "Clean up the tone",
    inputs: [
      {
        key: "frequency",
        label: "Frequency (Hz)",
        kind: "number",
        defaultValue: 440,
      },
      { key: "lowDb", label: "Low EQ (dB)", kind: "number", defaultValue: 2 },
      { key: "midDb", label: "Mid EQ (dB)", kind: "number", defaultValue: -1 },
      { key: "highDb", label: "High EQ (dB)", kind: "number", defaultValue: 1 },
      {
        key: "targetDb",
        label: "Normalize to (dB)",
        kind: "number",
        defaultValue: -1,
      },
    ],
    outputs: [
      { key: "eqDuration", label: "EQ output duration", kind: "text" },
      { key: "compressedPeak", label: "Compressed peak", kind: "text" },
      { key: "finalPeak", label: "Final peak", kind: "text" },
    ],
  },
  "media-video-compression-plan": {
    title: "Bitrate plan → compression estimate",
    description:
      "Get a starting bitrate for your resolution and frame rate, then estimate the compressed size.",
    runLabel: "Estimate the compression",
    inputs: [
      { key: "width", label: "Width", kind: "number", defaultValue: 1920 },
      { key: "height", label: "Height", kind: "number", defaultValue: 1080 },
      { key: "fps", label: "Frame rate", kind: "number", defaultValue: 30 },
      {
        key: "durationSec",
        label: "Duration (s)",
        kind: "number",
        defaultValue: 60,
      },
      {
        key: "originalMb",
        label: "Original size (MB)",
        kind: "number",
        defaultValue: 25,
      },
    ],
    outputs: [
      { key: "videoKbps", label: "Video bitrate", kind: "text" },
      { key: "projectedMb", label: "Projected size", kind: "text" },
      { key: "savedPct", label: "Saved %", kind: "text" },
    ],
  },
};
