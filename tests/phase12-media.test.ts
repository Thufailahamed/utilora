import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  MEDIA_TOOL_IDS,
  createMediaTools,
} from "../packages/tool-registry/media-tools/index.ts";
import {
  registry,
  getTool,
  getToolByRoute,
} from "../packages/tool-registry/index.ts";
import { execute } from "../packages/tool-runtime/index.ts";
import {
  applyGain,
  aspectFit,
  batchPlan,
  changePitch,
  changeSpeed,
  concatAudio,
  cueStats,
  cutPlan,
  decodeGif,
  decodeWav,
  encodeGif,
  encodeWav,
  equalizer,
  estimateSize,
  fadeAudio,
  formatTimecode,
  frameRatePlan,
  generateTone,
  gifFrameToRgba,
  gifSummary,
  inspectMedia,
  mergePlan,
  noiseReduction,
  normalizePeak,
  parseSrt,
  parseTimecode,
  parseVtt,
  peakDb,
  quantizeFrame,
  recommendBitrate,
  removeSilence,
  resample,
  reverseAudio,
  serializeSrt,
  serializeVtt,
  spectrum,
  splitPlan,
  targetBitrate,
  thumbnailTimes,
  trimAudio,
  trimPlan,
  validateCues,
  waveformPeaks,
} from "../packages/media-engine/index.ts";
import { exampleMp4Bytes } from "../packages/tool-registry/media-tools/sample-media.ts";

const options = { environment: "node" as const, randomUUID };

function tone(frequency = 440, seconds = 0.3) {
  return generateTone({
    frequency,
    seconds,
    waveform: "sine",
    amplitudeDb: -6,
  });
}

/** Counts rising zero crossings in the middle of the sound. */
function pitchOf(audio: { sampleRate: number; channels: Float32Array[] }) {
  const data = audio.channels[0]!;
  const from = Math.floor(data.length * 0.2);
  const to = Math.floor(data.length * 0.8);
  let count = 0;
  for (let i = from + 1; i < to; i += 1)
    if (data[i - 1]! < 0 && data[i]! >= 0) count += 1;
  return (count * audio.sampleRate) / (to - from);
}

describe("audio codec and DSP", () => {
  it("round-trips WAV through encode and decode", () => {
    const audio = tone(440, 0.2);
    const bytes = encodeWav(audio);
    const decoded = decodeWav(bytes);
    expect(decoded.sampleRate).toBe(audio.sampleRate);
    expect(decoded.channelCount).toBe(1);
    expect(decoded.frames).toBe(audio.length);
    expect(Math.abs(peakDb(decoded) - -6)).toBeLessThan(0.1);
  });

  it("rejects files that are not WAV", () => {
    expect(() => decodeWav(new Uint8Array([1, 2, 3, 4, 5]))).toThrow(/WAV/);
  });

  it("resamples to exact durations", () => {
    const audio = tone(440, 0.25);
    const down = resample(audio, 22050);
    expect(down.sampleRate).toBe(22050);
    expect(Math.abs(down.length - audio.length / 2)).toBeLessThanOrEqual(1);
  });

  it("trims, concatenates and reverses losslessly", () => {
    const audio = tone(440, 0.4);
    const trimmed = trimAudio(audio, 0.1, 0.2);
    expect(trimmed.length).toBe(Math.round(0.1 * audio.sampleRate));
    expect(concatAudio([audio, audio]).length).toBe(audio.length * 2);
    const twice = reverseAudio(reverseAudio(audio));
    for (let index = 0; index < audio.length; index += 401)
      expect(twice.channels[0]![index]).toBeCloseTo(
        audio.channels[0]![index]!,
        5,
      );
  });

  it("rejects invalid trim ranges", () => {
    expect(() => trimAudio(tone(), 0.3, 0.1)).toThrow(/valid range/);
  });

  it("normalizes to a target peak", () => {
    const normalized = normalizePeak(tone(440, 0.2), -1);
    expect(peakDb(normalized)).toBeCloseTo(-1, 1);
  });

  it("fades the edges to zero", () => {
    const faded = fadeAudio(tone(440, 0.3), 0.05, 0.05);
    expect(Math.abs(faded.channels[0]![0]!)).toBeLessThan(0.01);
    expect(Math.abs(faded.channels[0]![faded.length - 1]!)).toBeLessThan(0.01);
  });

  it("keeps a flat EQ flat", () => {
    const audio = tone(440, 0.2);
    const flat = equalizer(audio, [
      { type: "peaking", frequency: 440, gainDb: 0, q: 1 },
    ]);
    expect(peakDb(flat)).toBeCloseTo(peakDb(audio), 1);
  });

  it("changes speed without changing the sample rate", () => {
    const changed = changeSpeed(tone(440, 0.4), 2);
    expect(changed.sampleRate).toBe(44100);
    expect(changed.length).toBe(44100 * 0.2);
    expect(pitchOf(changed) / 880).toBeCloseTo(1, 1);
  });

  it("pitch-shifts while keeping duration", () => {
    const audio = tone(440, 0.3);
    const shifted = changePitch(audio, 12);
    expect(shifted.length).toBe(audio.length);
    expect(shifted.sampleRate).toBe(audio.sampleRate);
    expect(pitchOf(shifted) / 880).toBeCloseTo(1, 1);
  });

  it("keeps a steady tone steady while reducing noise", () => {
    const cleaned = noiseReduction(tone(440, 0.5), { strength: 0.5 });
    const levels = Array.from({ length: 16 }, (_, i) =>
      Math.max(...cleaned.channels[0]!.slice(9000 + i * 128, 9128 + i * 128)),
    );
    expect(Math.max(...levels) / Math.min(...levels)).toBeLessThan(1.1);
  });

  it("removes silence between loud parts", () => {
    const loud = tone(440, 0.2);
    const silence = {
      sampleRate: loud.sampleRate,
      channels: [new Float32Array(Math.round(0.5 * loud.sampleRate))],
      length: Math.round(0.5 * loud.sampleRate),
    };
    const gapped = concatAudio([loud, silence, loud]);
    const result = removeSilence(gapped, {
      thresholdDb: -40,
      minSilenceSec: 0.2,
    });
    expect(result.removedSec).toBeGreaterThanOrEqual(0.29);
    expect(result.audio.length).toBeLessThan(gapped.length);
  });

  it("finds the peak of a pure tone in the spectrum", () => {
    const audio = generateTone({ frequency: 1000, seconds: 0.5 });
    const result = spectrum(audio, { fftSize: 1024 });
    let best = 0;
    result.magnitudesDb.forEach((value, index) => {
      if (value > result.magnitudesDb[best]!) best = index;
    });
    expect(Math.abs(result.frequencies[best]! - 1000)).toBeLessThan(50);
  });

  it("generates bounded waveform peaks", () => {
    expect(waveformPeaks(tone(440, 0.2), 64)).toHaveLength(64);
  });

  it("boosts gain predictably", () => {
    const audio = tone();
    const boosted = applyGain(audio, 6);
    expect(peakDb(boosted) - peakDb(audio)).toBeCloseTo(6, 0);
  });
});

describe("GIF codec", () => {
  function frame(width: number, height: number, offset: number) {
    const rgba = new Uint8Array(width * height * 4);
    for (let pixel = 0; pixel < width * height; pixel += 1) {
      rgba[pixel * 4] = (pixel * 5 + offset) % 256;
      rgba[pixel * 4 + 1] = (pixel * 3) % 256;
      rgba[pixel * 4 + 2] = 128;
      rgba[pixel * 4 + 3] = 255;
    }
    return quantizeFrame(rgba, width, height, 32);
  }

  it("encodes and decodes animated GIFs", () => {
    const bytes = encodeGif({
      width: 16,
      height: 12,
      frames: [
        { ...frame(16, 12, 0), delayMs: 100, disposal: 1 },
        { ...frame(16, 12, 50), delayMs: 200, disposal: 1 },
      ],
    });
    const image = decodeGif(bytes);
    expect(image.width).toBe(16);
    expect(image.height).toBe(12);
    expect(image.frames).toHaveLength(2);
    expect(image.frames[1]!.delayMs).toBe(200);
    const summary = gifSummary(image);
    expect(summary.durationSec).toBeCloseTo(0.3, 2);
  });

  it("expands frames to RGBA", () => {
    const bytes = encodeGif({
      width: 4,
      height: 4,
      frames: [{ ...frame(4, 4, 0), delayMs: 100, disposal: 1 }],
    });
    const image = decodeGif(bytes);
    expect(gifFrameToRgba(image.frames[0]!, 4, 4)).toHaveLength(64);
  });

  it("rejects non-GIF data", () => {
    expect(() => decodeGif(new Uint8Array([1, 2, 3, 4, 5, 6]))).toThrow(/GIF/);
  });
});

describe("subtitle processing", () => {
  const srt =
    "1\n00:00:01,000 --> 00:00:03,000\nHello world\n\n2\n00:00:04,000 --> 00:00:06,000\nSecond cue\n";

  it("parses and re-serializes SRT", () => {
    const cues = parseSrt(srt);
    expect(cues).toHaveLength(2);
    expect(parseSrt(serializeSrt(cues))).toEqual(cues);
  });

  it("converts between SRT and WebVTT", () => {
    const cues = parseSrt(srt);
    const vtt = serializeVtt(cues);
    expect(vtt.startsWith("WEBVTT")).toBe(true);
    expect(parseVtt(vtt)).toEqual(cues);
  });

  it("computes reading statistics and validates timing", () => {
    const stats = cueStats(parseSrt(srt));
    expect(stats.cues).toBe(2);
    expect(stats.words).toBe(4);
    expect(stats.wordsPerMinute).toBeGreaterThan(0);
    expect(validateCues(parseSrt(srt))).toEqual([]);
  });

  it("rejects overlapping and malformed cues", () => {
    expect(() =>
      parseSrt(
        "1\n00:00:01,000 --> 00:00:05,000\nA\n\n2\n00:00:04,000 --> 00:00:06,000\nB\n",
      ),
    ).toThrow(/overlaps/);
    expect(() => parseSrt("not a subtitle")).toThrow();
  });
});

describe("video timeline planning", () => {
  it("parses and formats timecodes", () => {
    expect(parseTimecode("01:30.5")).toBe(90.5);
    expect(parseTimecode("00:01:30.250")).toBe(90.25);
    expect(parseTimecode("42")).toBe(42);
    expect(formatTimecode(90.5, { millis: true })).toBe("00:01:30.500");
    expect(() => parseTimecode("1:99")).toThrow();
  });

  it("validates a trim against the real duration", () => {
    const plan = trimPlan(120, { startSec: 10, endSec: 40 });
    expect(plan.outputDurationSec).toBe(30);
    expect(plan.percentKept).toBe(25);
    expect(() => trimPlan(120, { startSec: 10, endSec: 200 })).toThrow(
      /duration/,
    );
    expect(() => trimPlan(120, { startSec: 30, endSec: 30 })).toThrow(
      /at least/,
    );
  });

  it("splits into equal parts that cover the whole clip", () => {
    const parts = splitPlan(90, 3);
    expect(parts).toHaveLength(3);
    expect(parts[0]!.startSec).toBe(0);
    expect(parts[2]!.endSec).toBe(90);
    expect(parts[1]!.endSec).toBe(parts[2]!.startSec);
  });

  it("cuts ranges out and keeps the rest", () => {
    const kept = cutPlan(100, [
      { startSec: 10, endSec: 20 },
      { startSec: 50, endSec: 60 },
    ]);
    expect(kept).toEqual([
      { startSec: 0, endSec: 10 },
      { startSec: 20, endSec: 50 },
      { startSec: 60, endSec: 100 },
    ]);
    expect(() =>
      cutPlan(100, [
        { startSec: 10, endSec: 30 },
        { startSec: 20, endSec: 40 },
      ]),
    ).toThrow(/overlap/);
  });

  it("plans a merge with cumulative offsets", () => {
    const plan = mergePlan([5, 8, 3.5]);
    expect(plan.totalSec).toBe(16.5);
    expect(plan.offsets[2]).toEqual({ index: 3, startSec: 13, endSec: 16.5 });
  });

  it("fits a landscape video into a vertical frame", () => {
    const fit = aspectFit({
      width: 1920,
      height: 1080,
      targetWidth: 1080,
      targetHeight: 1920,
      mode: "crop",
    });
    expect(fit.outputWidth).toBe(1080);
    expect(fit.outputHeight).toBe(1920);
    expect(fit.crop).not.toBeNull();
    expect(fit.fillPercent).toBe(100);
    const padded = aspectFit({
      width: 1920,
      height: 1080,
      targetWidth: 1080,
      targetHeight: 1080,
      mode: "pad",
    });
    expect(padded.pad).not.toBeNull();
    expect(padded.fillPercent).toBeCloseTo(56.3, 1);
  });

  it("reports when a target size cannot be reached", () => {
    const reachable = targetBitrate({ targetMb: 10, durationSec: 60 });
    expect(reachable.targetMet).toBe(true);
    const blocked = targetBitrate({ targetMb: 0.2, durationSec: 600 });
    expect(blocked.targetMet).toBe(false);
    expect(blocked.note).toMatch(/floor/);
  });

  it("plans frame rate changes and thumbnails", () => {
    expect(
      frameRatePlan({ sourceFps: 30, targetFps: 24, durationSec: 10 })
        .targetFrames,
    ).toBe(240);
    expect(thumbnailTimes(60, 3)).toEqual([0, 29.975, 59.95]);
    const bitrate = recommendBitrate({
      width: 1920,
      height: 1080,
      fps: 30,
      quality: "medium",
    });
    expect(
      estimateSize({ videoKbps: bitrate.videoKbps, durationSec: 60 }).megabytes,
    ).toBeGreaterThan(0);
  });

  it("plans a bounded batch", () => {
    const plan = batchPlan(
      [
        { name: "a.mp4", sizeBytes: 1_000_000 },
        { name: "b.mp4", sizeBytes: 2_000_000 },
      ],
      0.5,
    );
    expect(plan.savedBytes).toBe(1_500_000);
    expect(() => batchPlan([], 0.5)).toThrow();
  });

  it("inspects the real MP4 fixture", () => {
    const info = inspectMedia(exampleMp4Bytes);
    expect(info.format).toBe("mp4");
    expect(info.kind).toBe("video");
    expect(info.durationSec).toBeGreaterThan(1);
    expect(info.video?.width).toBe(320);
    expect(info.video?.height).toBe(180);
  });
});

describe("published media tools", () => {
  it("publishes every declared media tool id", () => {
    for (const id of MEDIA_TOOL_IDS) expect(getTool(id), id).toBeDefined();
    expect(MEDIA_TOOL_IDS.length).toBe(new Set(MEDIA_TOOL_IDS).size);
    expect(createMediaTools).toBeTypeOf("function");
  });

  it("registers media tools in the video and audio categories", () => {
    for (const id of MEDIA_TOOL_IDS) {
      const tool = getTool(id)!;
      expect(["video", "audio"]).toContain(tool.category);
      expect(getToolByRoute(tool.category, tool.slug)?.id).toBe(id);
    }
    expect(
      registry.filter((tool) => tool.category === "audio").length,
    ).toBeGreaterThanOrEqual(25);
    expect(
      registry.filter((tool) => tool.category === "video").length,
    ).toBeGreaterThanOrEqual(19);
  });

  it("executes every media tool example through the runtime", async () => {
    for (const id of MEDIA_TOOL_IDS) {
      const tool = getTool(id)!;
      const result = await execute(id, tool.example, options);
      expect(result.state, id).toBe("completed");
    }
  }, 120_000);

  it("rejects malformed media with a readable error", async () => {
    const tool = getTool("audio_trimmer")!;
    const result = await execute(
      "audio_trimmer",
      { ...(tool.example as Record<string, unknown>), bytes: [1, 2, 3, 4] },
      options,
    );
    expect(result.state).toBe("failed");
    if (result.state === "failed")
      expect(result.error.message).toMatch(/WAV|short/i);
  });

  it("never returns an undeclared output for a media tool", async () => {
    for (const id of [
      "audio_normalizer",
      "video_trim_planner",
      "gif_optimizer",
    ] as const) {
      const tool = getTool(id)!;
      const result = await execute(id, tool.example, options);
      expect(result.state).toBe("completed");
      if (result.state === "completed")
        expect(tool.output.safeParse(result.output).success, id).toBe(true);
    }
  });
});
