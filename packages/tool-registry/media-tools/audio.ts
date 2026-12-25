/**
 * Audio tools (Phase 12). Every tool is pure JavaScript over PCM audio.
 *
 * WAV is the universal intermediate in Node. In the browser the workspace
 * decodes MP3, M4A, OGG, FLAC and more with Web Audio before handing PCM to
 * the same engine functions.
 */
import { z } from "../zod-setup.ts";
import type { MediaHelpers } from "./helpers.ts";
import type { PcmAudio } from "@utilora/media-engine";

function num(input: Record<string, unknown>, key: string): number {
  const value = input[key];
  if (typeof value !== "number" || !Number.isFinite(value))
    throw new Error(`“${key}” must be a number.`);
  return value;
}

function str(
  input: Record<string, unknown>,
  key: string,
  fallback = "",
): string {
  const value = input[key];
  return typeof value === "string" ? value : fallback;
}

const wavExtras = {
  durationSec: z.number(),
  sampleRate: z.number(),
  channels: z.number(),
  originalSize: z.number(),
  outputSize: z.number(),
};

export function createAudioTools(helpers: MediaHelpers) {
  type ProcessResult =
    PcmAudio | { audio: PcmAudio; extra: Record<string, unknown> };

  function wavTool(spec: {
    id: string;
    name: string;
    slug: string;
    topic: string;
    description: string;
    config?: Parameters<MediaHelpers["defineMedia"]>[0]["config"];
    exampleConfig?: Record<string, unknown>;
    exampleFile?: "exampleWavBytes" | "exampleWavAltBytes";
    outputShape?: z.ZodRawShape;
    process: (
      audio: PcmAudio,
      input: Record<string, unknown>,
      engine: typeof import("@utilora/media-engine"),
    ) => ProcessResult;
    encodeOptions?: (input: Record<string, unknown>) => {
      bitsPerSample?: 16 | 24 | 32;
      float?: boolean;
    };
    notes?: string[];
    complexity?: "light" | "medium" | "heavy";
  }) {
    return helpers.defineMedia({
      id: spec.id,
      name: spec.name,
      slug: spec.slug,
      category: "audio",
      topics: [spec.topic],
      description: spec.description,
      config: spec.config,
      exampleConfig: spec.exampleConfig,
      exampleFile: spec.exampleFile,
      outputShape: { ...wavExtras, ...(spec.outputShape ?? {}) },
      complexity: spec.complexity,
      notes: spec.notes,
      run: ({ bytes, input, engine }) => {
        const decoded = engine.decodeWav(bytes);
        const audio: PcmAudio = {
          sampleRate: decoded.sampleRate,
          channels: decoded.channels,
          length: decoded.length,
        };
        const processed = spec.process(audio, input, engine);
        const isWrapped =
          typeof processed === "object" &&
          processed !== null &&
          "audio" in processed &&
          "extra" in processed;
        const result = isWrapped
          ? (processed as { audio: PcmAudio; extra: Record<string, unknown> })
          : { audio: processed as PcmAudio, extra: {} };
        const output = engine.encodeWav(
          result.audio,
          spec.encodeOptions?.(input) ?? {},
        );
        return {
          bytes: output,
          format: "wav",
          filename: spec.slug,
          extra: {
            durationSec:
              Math.round(
                (result.audio.length / result.audio.sampleRate) * 1000,
              ) / 1000,
            sampleRate: result.audio.sampleRate,
            channels: result.audio.channels.length,
            originalSize: bytes.length,
            outputSize: output.length,
            ...result.extra,
          },
        };
      },
    });
  }

  const tools = [
    wavTool({
      id: "audio_trimmer",
      name: "Audio Trimmer",
      slug: "audio-trimmer",
      topic: "edit",
      description:
        "Trim an audio clip to a precise start and end time, with the exact output duration reported.",
      config: [
        {
          kind: "number",
          key: "startSec",
          label: "Start (seconds)",
          default: 0.05,
          min: 0,
          step: 0.05,
        },
        {
          kind: "number",
          key: "endSec",
          label: "End (seconds)",
          default: 0.15,
          min: 0,
          step: 0.05,
        },
      ],
      process: (audio, input, engine) => {
        const trimmed = engine.trimAudio(
          audio,
          num(input, "startSec"),
          num(input, "endSec"),
        );
        return {
          audio: trimmed,
          extra: {
            removedSec:
              Math.round(
                ((audio.length - trimmed.length) / audio.sampleRate) * 1000,
              ) / 1000,
          },
        };
      },
    }),
    wavTool({
      id: "audio_cutter",
      name: "Audio Cutter",
      slug: "audio-cutter",
      topic: "edit",
      description:
        "Keep several ranges and remove the rest, or cut specific ranges out, then join what remains.",
      config: [
        {
          kind: "text",
          key: "cuts",
          label: "Cut ranges",
          default: "0.05-0.1",
          rows: 2,
          hint: "One per line: start-end in seconds.",
        },
      ],
      process: (audio, input, engine) => {
        const duration = audio.length / audio.sampleRate;
        const cuts = str(input, "cuts")
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean)
          .map((line) => {
            const [start, end] = line
              .split("-")
              .map((part) => Number(part.trim()));
            if (
              start === undefined ||
              end === undefined ||
              !Number.isFinite(start) ||
              !Number.isFinite(end)
            )
              throw new Error("Each cut needs “start-end”.");
            return { startSec: start, endSec: end };
          });
        const kept = engine.cutPlan(duration, cuts);
        const joined = engine.concatAudio(
          kept.map((range) =>
            engine.trimAudio(audio, range.startSec, range.endSec),
          ),
        );
        return {
          audio: joined,
          extra: {
            keptRanges: kept
              .map((range) => `${range.startSec}-${range.endSec}`)
              .join(", "),
          },
        };
      },
    }),
    helpers.defineMedia({
      id: "audio_splitter",
      name: "Audio Splitter",
      slug: "audio-splitter",
      category: "audio",
      topics: ["edit"],
      description:
        "Split one audio file into equal parts and download every part in a ZIP.",
      config: [
        {
          kind: "number",
          key: "parts",
          label: "Parts",
          default: 3,
          min: 2,
          max: 20,
          step: 1,
        },
      ],
      outputShape: { parts: z.number(), durations: z.array(z.number()) },
      run: async ({ bytes, input, engine }) => {
        const decoded = engine.decodeWav(bytes);
        const parts = Math.round(num(input, "parts"));
        const plan = engine.splitPlan(decoded.durationSec, parts);
        const files = plan.map((range, index) => ({
          name: `part-${index + 1}.wav`,
          bytes: engine.encodeWav(
            engine.trimAudio(decoded, range.startSec, range.endSec),
          ),
        }));
        const zip = await helpers.zipBytes(files);
        return {
          bytes: zip,
          format: "zip",
          filename: "audio-parts",
          extra: {
            parts: files.length,
            durations: plan.map(
              (range) =>
                Math.round((range.endSec - range.startSec) * 1000) / 1000,
            ),
          },
        };
      },
    }),
    helpers.defineMedia({
      id: "audio_merger",
      name: "Audio Merger",
      slug: "audio-merger",
      category: "audio",
      topics: ["edit"],
      description:
        "Join several audio files in order, with an optional crossfade, into one WAV.",
      multi: {
        exampleFiles: ["exampleWavBytes", "exampleWavAltBytes"],
        maxFiles: 12,
      },
      config: [
        {
          kind: "number",
          key: "crossfadeSec",
          label: "Crossfade (seconds)",
          default: 0,
          min: 0,
          max: 10,
          step: 0.1,
        },
      ],
      outputShape: { clips: z.number(), durationSec: z.number() },
      runMulti: ({ files, input, engine }) => {
        const decoded = files.map((file) => engine.decodeWav(file.bytes));
        const sampleRate = decoded[0]!.sampleRate;
        const channels = Math.max(
          ...decoded.map((item) => item.channels.length),
        );
        const normalized = decoded.map((item) => {
          const resampled =
            item.sampleRate === sampleRate
              ? item
              : engine.resample(item, sampleRate);
          const matched = engine.matchChannels(
            resampled,
            Math.min(2, channels),
          );
          return matched;
        });
        const merged = engine.concatAudio(
          normalized,
          num(input, "crossfadeSec"),
        );
        return {
          bytes: engine.encodeWav(merged),
          format: "wav",
          filename: "merged-audio",
          extra: {
            clips: files.length,
            durationSec:
              Math.round((merged.length / merged.sampleRate) * 1000) / 1000,
          },
        };
      },
    }),
    wavTool({
      id: "audio_speed_changer",
      name: "Audio Speed Changer",
      slug: "audio-speed-changer",
      topic: "edit",
      description:
        "Change playback speed from 0.25× to 4×. Pitch rises or falls with speed, as with tape.",
      config: [
        {
          kind: "number",
          key: "speed",
          label: "Speed (×)",
          default: 1.5,
          min: 0.25,
          max: 4,
          step: 0.05,
        },
      ],
      process: (audio, input, engine) => {
        const speed = num(input, "speed");
        const changed = engine.changeSpeed(audio, speed);
        return {
          audio: changed,
          extra: {
            speed,
            outputDurationSec:
              Math.round((changed.length / changed.sampleRate) * 1000) / 1000,
          },
        };
      },
      outputShape: { speed: z.number(), outputDurationSec: z.number() },
    }),
    wavTool({
      id: "audio_pitch_changer",
      name: "Audio Pitch Changer",
      slug: "audio-pitch-changer",
      topic: "edit",
      description:
        "Shift pitch by up to ±12 semitones while keeping the duration, using a documented granular method.",
      config: [
        {
          kind: "number",
          key: "semitones",
          label: "Semitones",
          default: 2,
          min: -12,
          max: 12,
          step: 1,
        },
      ],
      process: (audio, input, engine) =>
        engine.changePitch(audio, num(input, "semitones")),
    }),
    wavTool({
      id: "reverse_audio",
      name: "Reverse Audio",
      slug: "reverse-audio",
      topic: "edit",
      description: "Play an audio clip backwards.",
      process: (audio, _input, engine) => engine.reverseAudio(audio),
    }),
    wavTool({
      id: "audio_loop_maker",
      name: "Audio Loop Maker",
      slug: "audio-loop-maker",
      topic: "edit",
      description:
        "Repeat a clip up to 50 times with an optional crossfade between repeats.",
      config: [
        {
          kind: "number",
          key: "times",
          label: "Repeats",
          default: 3,
          min: 2,
          max: 50,
          step: 1,
        },
        {
          kind: "number",
          key: "crossfadeSec",
          label: "Crossfade (s)",
          default: 0.02,
          min: 0,
          max: 5,
          step: 0.01,
        },
      ],
      process: (audio, input, engine) =>
        engine.loopAudio(
          audio,
          num(input, "times"),
          num(input, "crossfadeSec"),
        ),
    }),
    wavTool({
      id: "audio_fade",
      name: "Audio Fade In and Out",
      slug: "audio-fade",
      topic: "edit",
      description: "Apply a precise fade in and fade out.",
      config: [
        {
          kind: "number",
          key: "fadeInSec",
          label: "Fade in (s)",
          default: 0.05,
          min: 0,
          step: 0.01,
        },
        {
          kind: "number",
          key: "fadeOutSec",
          label: "Fade out (s)",
          default: 0.05,
          min: 0,
          step: 0.01,
        },
      ],
      process: (audio, input, engine) =>
        engine.fadeAudio(
          audio,
          num(input, "fadeInSec"),
          num(input, "fadeOutSec"),
        ),
    }),
    wavTool({
      id: "silence_remover",
      name: "Silence Remover",
      slug: "silence-remover",
      topic: "edit",
      description:
        "Remove quiet gaps with a threshold, minimum silence length and padding around kept audio.",
      config: [
        {
          kind: "number",
          key: "thresholdDb",
          label: "Silence threshold (dB)",
          default: -45,
          min: -80,
          max: 0,
          step: 1,
        },
        {
          kind: "number",
          key: "minSilenceSec",
          label: "Minimum silence (s)",
          default: 0.3,
          min: 0.05,
          max: 10,
          step: 0.05,
        },
        {
          kind: "number",
          key: "paddingSec",
          label: "Padding (s)",
          default: 0.1,
          min: 0,
          max: 2,
          step: 0.05,
        },
      ],
      outputShape: { removedSec: z.number() },
      process: (audio, input, engine) => {
        const result = engine.removeSilence(audio, {
          thresholdDb: num(input, "thresholdDb"),
          minSilenceSec: num(input, "minSilenceSec"),
          paddingSec: num(input, "paddingSec"),
        });
        return {
          audio: result.audio,
          extra: { removedSec: result.removedSec },
        };
      },
    }),
    wavTool({
      id: "audio_volume_booster",
      name: "Audio Volume Booster",
      slug: "audio-volume-booster",
      topic: "enhance",
      description:
        "Raise or lower volume by decibels with hard clipping protection at the output.",
      config: [
        {
          kind: "number",
          key: "gainDb",
          label: "Gain (dB)",
          default: 6,
          min: -40,
          max: 40,
          step: 0.5,
        },
      ],
      outputShape: { peakDbBefore: z.number(), peakDbAfter: z.number() },
      process: (audio, input, engine) => {
        const before = engine.peakDb(audio);
        const boosted = engine.applyGain(audio, num(input, "gainDb"));
        return {
          audio: boosted,
          extra: {
            peakDbBefore: Math.round(before * 100) / 100,
            peakDbAfter: Math.round(engine.peakDb(boosted) * 100) / 100,
          },
        };
      },
    }),
    wavTool({
      id: "audio_normalizer",
      name: "Audio Volume Normalizer",
      slug: "audio-normalizer",
      topic: "enhance",
      description: "Normalize to a target level by peak or RMS, in decibels.",
      config: [
        {
          kind: "select",
          key: "mode",
          label: "Measure",
          default: "peak",
          options: ["peak", "rms"],
        },
        {
          kind: "number",
          key: "targetDb",
          label: "Target (dB)",
          default: -1,
          min: -60,
          max: 0,
          step: 0.5,
        },
      ],
      outputShape: { peakDbAfter: z.number(), rmsDbAfter: z.number() },
      process: (audio, input, engine) => {
        const target = num(input, "targetDb");
        const normalized =
          str(input, "mode", "peak") === "rms"
            ? engine.normalizeRms(audio, target)
            : engine.normalizePeak(audio, target);
        return {
          audio: normalized,
          extra: {
            peakDbAfter: Math.round(engine.peakDb(normalized) * 100) / 100,
            rmsDbAfter: Math.round(engine.rmsDb(normalized) * 100) / 100,
          },
        };
      },
    }),
    wavTool({
      id: "audio_equalizer",
      name: "Audio Equalizer",
      slug: "audio-equalizer",
      topic: "enhance",
      description:
        "Three-band EQ: low shelf, mid peaking and high shelf with real biquad filters.",
      config: [
        {
          kind: "number",
          key: "lowDb",
          label: "Low gain (dB)",
          default: 3,
          min: -24,
          max: 24,
          step: 0.5,
        },
        {
          kind: "number",
          key: "midDb",
          label: "Mid gain (dB)",
          default: 0,
          min: -24,
          max: 24,
          step: 0.5,
        },
        {
          kind: "number",
          key: "highDb",
          label: "High gain (dB)",
          default: -2,
          min: -24,
          max: 24,
          step: 0.5,
        },
      ],
      process: (audio, input, engine) =>
        engine.equalizer(audio, [
          { type: "low-shelf", frequency: 150, gainDb: num(input, "lowDb") },
          {
            type: "peaking",
            frequency: 800,
            gainDb: num(input, "midDb"),
            q: 1,
          },
          { type: "high-shelf", frequency: 2500, gainDb: num(input, "highDb") },
        ]),
    }),
    wavTool({
      id: "audio_noise_reduction",
      name: "Audio Noise Reduction",
      slug: "audio-noise-reduction",
      topic: "enhance",
      description:
        "Reduce steady background noise with a spectral gate estimated from quiet sections. It cannot restore damaged recordings.",
      config: [
        {
          kind: "number",
          key: "strength",
          label: "Strength",
          default: 1.5,
          min: 0.5,
          max: 4,
          step: 0.1,
        },
        {
          kind: "number",
          key: "floorDb",
          label: "Residual floor (dB)",
          default: -18,
          min: -60,
          max: -6,
          step: 1,
        },
      ],
      notes: [
        "Spectral gating reduces steady noise; artifacts are possible on speech and music.",
      ],
      process: (audio, input, engine) =>
        engine.noiseReduction(audio, {
          strength: num(input, "strength"),
          floorDb: num(input, "floorDb"),
        }),
      complexity: "medium",
    }),
    wavTool({
      id: "audio_compressor_limiter",
      name: "Audio Compressor and Limiter",
      slug: "audio-compressor-limiter",
      topic: "enhance",
      description:
        "Even out loud and quiet parts with a feed-forward compressor, then limit the peak ceiling.",
      config: [
        {
          kind: "number",
          key: "thresholdDb",
          label: "Threshold (dB)",
          default: -18,
          min: -60,
          max: 0,
          step: 1,
        },
        {
          kind: "number",
          key: "ratio",
          label: "Ratio",
          default: 4,
          min: 1,
          max: 20,
          step: 0.5,
        },
        {
          kind: "number",
          key: "attackMs",
          label: "Attack (ms)",
          default: 10,
          min: 0.1,
          max: 500,
          step: 0.5,
        },
        {
          kind: "number",
          key: "releaseMs",
          label: "Release (ms)",
          default: 150,
          min: 1,
          max: 2000,
          step: 5,
        },
        {
          kind: "number",
          key: "makeupDb",
          label: "Makeup (dB)",
          default: 3,
          min: 0,
          max: 24,
          step: 0.5,
        },
        {
          kind: "number",
          key: "ceilingDb",
          label: "Limiter ceiling (dB)",
          default: -1,
          min: -12,
          max: 0,
          step: 0.5,
        },
      ],
      outputShape: { peakDbAfter: z.number() },
      process: (audio, input, engine) => {
        const compressed = engine.compressor(audio, {
          thresholdDb: num(input, "thresholdDb"),
          ratio: num(input, "ratio"),
          attackMs: num(input, "attackMs"),
          releaseMs: num(input, "releaseMs"),
          makeupDb: num(input, "makeupDb"),
        });
        const limited = engine.limiter(compressed, num(input, "ceilingDb"));
        return {
          audio: limited,
          extra: {
            peakDbAfter: Math.round(engine.peakDb(limited) * 100) / 100,
          },
        };
      },
    }),
    wavTool({
      id: "stereo_to_mono",
      name: "Stereo to Mono Converter",
      slug: "stereo-to-mono",
      topic: "enhance",
      description: "Average all channels into one mono channel.",
      process: (audio, _input, engine) => engine.toMono(audio),
    }),
    wavTool({
      id: "mono_to_stereo",
      name: "Mono to Stereo Converter",
      slug: "mono-to-stereo",
      topic: "enhance",
      description: "Duplicate a mono channel into left and right stereo.",
      process: (audio, _input, engine) => engine.toStereo(audio),
    }),
    helpers.defineMedia({
      id: "audio_channel_splitter",
      name: "Audio Channel Splitter",
      slug: "audio-channel-splitter",
      category: "audio",
      topics: ["enhance"],
      description:
        "Split a multi-channel file into separate mono WAV files in a ZIP.",
      outputShape: { channels: z.number() },
      run: async ({ bytes, engine }) => {
        const decoded = engine.decodeWav(bytes);
        const parts = engine.splitChannels(decoded);
        const files = parts.map((channel, index) => ({
          name: `channel-${index + 1}.wav`,
          bytes: engine.encodeWav(channel),
        }));
        const zip = await helpers.zipBytes(files);
        return {
          bytes: zip,
          format: "zip",
          filename: "audio-channels",
          extra: { channels: files.length },
        };
      },
    }),
    wavTool({
      id: "audio_file_size_compressor",
      name: "Audio File Size Compressor",
      slug: "audio-file-size-compressor",
      topic: "analyze",
      description:
        "Shrink audio by resampling and reducing bit depth, with before/after sizes and the saving percentage.",
      config: [
        {
          kind: "number",
          key: "sampleRate",
          label: "Target sample rate",
          default: 22050,
          min: 1000,
          max: 192000,
          step: 500,
        },
        {
          kind: "select",
          key: "bitDepth",
          label: "Bit depth",
          default: "16",
          options: ["16", "24"],
        },
      ],
      outputShape: { savedPct: z.number() },
      process: (audio, input, engine) => {
        const resampled = engine.resample(audio, num(input, "sampleRate"));
        const encoded = engine.encodeWav(resampled, {
          bitsPerSample: Number(str(input, "bitDepth", "16")) === 24 ? 24 : 16,
        });
        const original = engine.encodeWav(audio);
        return {
          audio: resampled,
          extra: {
            savedPct:
              Math.round((1 - encoded.length / original.length) * 1000) / 10,
          },
        };
      },
    }),
    wavTool({
      id: "universal_audio_converter",
      name: "Universal Audio Converter",
      slug: "universal-audio-converter",
      topic: "convert",
      description:
        "Convert audio to WAV with a chosen sample rate, channel layout and bit depth. In the browser, Web Audio first decodes MP3, M4A, OGG, FLAC and more.",
      config: [
        {
          kind: "number",
          key: "sampleRate",
          label: "Sample rate",
          default: 44100,
          min: 1000,
          max: 192000,
          step: 100,
        },
        {
          kind: "select",
          key: "channels",
          label: "Channels",
          default: "keep",
          options: ["keep", "mono", "stereo"],
        },
        {
          kind: "select",
          key: "bitDepth",
          label: "Bit depth",
          default: "16",
          options: ["16", "24", "32"],
        },
      ],
      process: (audio, input, engine) => {
        const resampled = engine.resample(audio, num(input, "sampleRate"));
        const channelMode = str(input, "channels", "keep");
        const channels =
          channelMode === "mono"
            ? engine.toMono(resampled)
            : channelMode === "stereo"
              ? engine.toStereo(resampled)
              : resampled;
        return channels;
      },
      encodeOptions: (input) => ({
        bitsPerSample: Number(str(input, "bitDepth", "16")) as 16 | 24 | 32,
      }),
    }),
    helpers.defineMedia({
      id: "audio_metadata_inspector",
      name: "Audio Metadata Inspector",
      slug: "audio-metadata-inspector",
      category: "audio",
      topics: ["analyze"],
      description:
        "Read audio container metadata: format, duration, sample rate, channels, bit depth and tags for WAV, MP3, OGG and FLAC.",
      outputShape: {
        format: z.string(),
        kind: z.string(),
        durationSec: z.number(),
        sampleRate: z.number(),
        channels: z.number(),
        bitDepth: z.number(),
        bitrate: z.number(),
      },
      run: ({ bytes, engine }) => {
        const info = engine.inspectMedia(bytes);
        const text = JSON.stringify(info, null, 2);
        return {
          bytes: new TextEncoder().encode(text),
          format: "json",
          filename: "audio-metadata",
          extra: {
            format: info.format,
            kind: info.kind,
            durationSec: info.durationSec ?? 0,
            sampleRate: info.audio?.sampleRate ?? 0,
            channels: info.audio?.channels ?? 0,
            bitDepth: info.audio?.bitDepth ?? 0,
            bitrate: info.bitrate ?? 0,
          },
        };
      },
    }),
    helpers.defineMedia({
      id: "audio_waveform_generator",
      name: "Audio Waveform Generator",
      slug: "audio-waveform-generator",
      category: "audio",
      topics: ["analyze"],
      description:
        "Generate waveform peak data (CSV or JSON) for drawing an audio waveform, with a configurable bucket count.",
      config: [
        {
          kind: "number",
          key: "buckets",
          label: "Buckets",
          default: 200,
          min: 10,
          max: 2000,
          step: 10,
        },
        {
          kind: "select",
          key: "format",
          label: "Output",
          default: "json",
          options: ["json", "csv"],
        },
      ],
      outputShape: { peaks: z.number(), bucketCount: z.number() },
      run: ({ bytes, input, engine }) => {
        const decoded = engine.decodeWav(bytes);
        const peaks = engine.waveformPeaks(decoded, num(input, "buckets"));
        const asCsv = str(input, "format", "json") === "csv";
        const text = asCsv
          ? `bucket,peak\n${peaks.map((peak, index) => `${index},${peak}`).join("\n")}`
          : JSON.stringify(
              {
                durationSec: decoded.durationSec,
                sampleRate: decoded.sampleRate,
                peaks,
              },
              null,
              2,
            );
        return {
          bytes: new TextEncoder().encode(text),
          format: asCsv ? "csv" : "json",
          filename: "waveform",
          extra: { peaks: peaks.length, bucketCount: peaks.length },
        };
      },
    }),
    helpers.defineMedia({
      id: "audio_spectrum_analyzer",
      name: "Audio Spectrum Analyzer",
      slug: "audio-spectrum-analyzer",
      category: "audio",
      topics: ["analyze"],
      description:
        "Compute a Hann-windowed FFT magnitude spectrum and report the dominant frequency and peak level.",
      config: [
        {
          kind: "number",
          key: "fftSize",
          label: "FFT size",
          default: 1024,
          min: 64,
          max: 16384,
          step: 1,
        },
        {
          kind: "number",
          key: "atSec",
          label: "At time (s)",
          default: 0.1,
          min: 0,
          step: 0.01,
        },
      ],
      outputShape: {
        dominantHz: z.number(),
        peakDb: z.number(),
        bins: z.number(),
      },
      run: ({ bytes, input, engine }) => {
        const decoded = engine.decodeWav(bytes);
        const result = engine.spectrum(decoded, {
          fftSize: Math.round(num(input, "fftSize")),
          atSec: num(input, "atSec"),
        });
        let best = 0;
        result.magnitudesDb.forEach((value, index) => {
          if (value > result.magnitudesDb[best]!) best = index;
        });
        return {
          bytes: new TextEncoder().encode(JSON.stringify(result)),
          format: "json",
          filename: "spectrum",
          extra: {
            dominantHz: Math.round(result.frequencies[best]! * 10) / 10,
            peakDb: result.magnitudesDb[best]!,
            bins: result.magnitudesDb.length,
          },
        };
      },
    }),
    helpers.defineMedia({
      id: "audio_tone_generator",
      name: "Audio Tone Generator",
      slug: "audio-tone-generator",
      category: "audio",
      topics: ["analyze"],
      description:
        "Generate a pure sine, square, triangle or sawtooth tone at a chosen frequency, length and level.",
      noFile: true,
      config: [
        {
          kind: "number",
          key: "frequency",
          label: "Frequency (Hz)",
          default: 440,
          min: 20,
          max: 20000,
          step: 1,
        },
        {
          kind: "number",
          key: "seconds",
          label: "Seconds",
          default: 1,
          min: 0.1,
          max: 60,
          step: 0.1,
        },
        {
          kind: "select",
          key: "waveform",
          label: "Waveform",
          default: "sine",
          options: ["sine", "square", "triangle", "sawtooth"],
        },
        {
          kind: "number",
          key: "amplitudeDb",
          label: "Level (dB)",
          default: -6,
          min: -60,
          max: 0,
          step: 1,
        },
      ],
      outputShape: { durationSec: z.number(), frequency: z.number() },
      run: ({ input, engine }) => {
        const tone = engine.generateTone({
          frequency: num(input, "frequency"),
          seconds: num(input, "seconds"),
          waveform: str(input, "waveform", "sine") as
            "sine" | "square" | "triangle" | "sawtooth",
          amplitudeDb: num(input, "amplitudeDb"),
        });
        const bytes = engine.encodeWav(tone);
        return {
          bytes,
          format: "wav",
          filename: "tone",
          extra: {
            durationSec:
              Math.round((tone.length / tone.sampleRate) * 1000) / 1000,
            frequency: num(input, "frequency"),
          },
        };
      },
    }),
    helpers.defineMedia({
      id: "audio_stats_analyzer",
      name: "Audio Level Analyzer",
      slug: "audio-level-analyzer",
      category: "audio",
      topics: ["analyze"],
      description:
        "Measure peak, RMS, DC offset, clipped samples, estimated SNR and duration from a WAV file.",
      outputShape: {
        peakDb: z.number(),
        rmsDb: z.number(),
        dcOffset: z.number(),
        clippedSamples: z.number(),
        estimatedSnrDb: z.number(),
      },
      run: ({ bytes, engine }) => {
        const decoded = engine.decodeWav(bytes);
        const stats = engine.audioStats(decoded);
        return {
          bytes: new TextEncoder().encode(
            JSON.stringify({ ...stats, format: decoded.format }, null, 2),
          ),
          format: "json",
          filename: "audio-levels",
          extra: {
            peakDb: stats.peakDb,
            rmsDb: stats.rmsDb,
            dcOffset: stats.dcOffset,
            clippedSamples: stats.clippedSamples,
            estimatedSnrDb: stats.estimatedSnrDb,
          },
        };
      },
    }),
  ];

  return tools;
}
