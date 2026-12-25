/**
 * Video tools (Phase 12).
 *
 * Container inspection, subtitle editing and GIF processing run everywhere.
 * Timeline tools validate and plan edits that the browser workspace executes;
 * their outputs state exactly what they are. No tool claims to re-encode video
 * where no cross-platform codec is available.
 */
import { z } from "../zod-setup.ts";
import type { MediaHelpers } from "./helpers.ts";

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

const encoder = new TextEncoder();

function jsonFile(value: unknown, filename: string) {
  return {
    bytes: encoder.encode(JSON.stringify(value, null, 2)),
    format: "json",
    filename,
  };
}

function readDuration(
  bytes: Uint8Array,
  engine: typeof import("@utilora/media-engine"),
  override: number,
): number {
  if (override > 0) return override;
  const info = engine.inspectMedia(bytes);
  if (!info.durationSec || info.durationSec <= 0)
    throw new Error(
      "This file's duration could not be read. Enter the duration in seconds instead.",
    );
  return info.durationSec;
}

export function createVideoTools(helpers: MediaHelpers) {
  const tools = [
    helpers.defineMedia({
      id: "video_trim_planner",
      exampleFile: "exampleMp4Bytes",
      name: "Video Trim Planner",
      slug: "video-trim-planner",
      category: "video",
      topics: ["edit"],
      description:
        "Validate a trim range against a real media duration and produce the exact frame-accurate edit plan the browser trimmer executes.",
      config: [
        {
          kind: "number",
          key: "startSec",
          label: "Start (s)",
          default: 0.2,
          min: 0,
          step: 0.01,
        },
        {
          kind: "number",
          key: "endSec",
          label: "End (s)",
          default: 0.9,
          min: 0,
          step: 0.01,
        },
        {
          kind: "number",
          key: "durationOverride",
          label: "Duration override (0 = read file)",
          default: 0,
          min: 0,
          step: 0.1,
        },
      ],
      outputShape: {
        outputDurationSec: z.number(),
        removedSec: z.number(),
        percentKept: z.number(),
        startFrameAt30: z.number(),
        endFrameAt30: z.number(),
      },
      run: ({ bytes, input, engine }) => {
        const duration = readDuration(
          bytes,
          engine,
          num(input, "durationOverride"),
        );
        const plan = engine.trimPlan(duration, {
          startSec: num(input, "startSec"),
          endSec: num(input, "endSec"),
        });
        return {
          ...jsonFile(plan, "trim-plan"),
          extra: {
            outputDurationSec: plan.outputDurationSec,
            removedSec: plan.removedSec,
            percentKept: plan.percentKept,
            startFrameAt30: plan.startFrameAt30,
            endFrameAt30: plan.endFrameAt30,
          },
        };
      },
    }),
    helpers.defineMedia({
      id: "video_splitter_planner",
      exampleFile: "exampleMp4Bytes",
      name: "Video Splitter Planner",
      slug: "video-splitter-planner",
      category: "video",
      topics: ["edit"],
      description:
        "Split a clip into equal parts with validated in/out points for each segment.",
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
        {
          kind: "number",
          key: "durationOverride",
          label: "Duration override (0 = read file)",
          default: 0,
          min: 0,
          step: 0.1,
        },
      ],
      outputShape: { parts: z.number() },
      run: ({ bytes, input, engine }) => {
        const duration = readDuration(
          bytes,
          engine,
          num(input, "durationOverride"),
        );
        const plan = engine.splitPlan(duration, num(input, "parts"));
        return {
          ...jsonFile(
            plan.map((range, index) => ({ part: index + 1, ...range })),
            "split-plan",
          ),
          extra: { parts: plan.length },
        };
      },
    }),
    helpers.defineMedia({
      id: "video_cutter_planner",
      exampleFile: "exampleMp4Bytes",
      name: "Video Cutter Planner",
      slug: "video-cutter-planner",
      category: "video",
      topics: ["edit"],
      description:
        "List the ranges to cut and get the kept ranges back, validated against the real duration.",
      config: [
        {
          kind: "text",
          key: "cuts",
          label: "Cut ranges",
          default: "0.3-0.5",
          rows: 2,
          hint: "One per line: start-end in seconds.",
        },
        {
          kind: "number",
          key: "durationOverride",
          label: "Duration override (0 = read file)",
          default: 0,
          min: 0,
          step: 0.1,
        },
      ],
      outputShape: { keptRanges: z.number(), keptDurationSec: z.number() },
      run: ({ bytes, input, engine }) => {
        const duration = readDuration(
          bytes,
          engine,
          num(input, "durationOverride"),
        );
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
        return {
          ...jsonFile(kept, "cut-plan"),
          extra: {
            keptRanges: kept.length,
            keptDurationSec:
              Math.round(
                kept.reduce(
                  (sum, range) => sum + range.endSec - range.startSec,
                  0,
                ) * 1000,
              ) / 1000,
          },
        };
      },
    }),
    helpers.defineMedia({
      id: "video_merger_planner",
      noFile: true,
      name: "Video Merger Planner",
      slug: "video-merger-planner",
      category: "video",
      topics: ["edit"],
      description:
        "Enter clip durations (seconds or timecodes) and get concatenation offsets and the merged length.",
      config: [
        {
          kind: "text",
          key: "durations",
          label: "Clip durations",
          default: "5, 8, 3.5",
          rows: 1,
          hint: "Comma separated seconds or timecodes.",
        },
      ],
      outputShape: { clips: z.number(), totalSec: z.number() },
      run: ({ input, engine }) => {
        const durations = str(input, "durations")
          .split(/[\n,;]+/)
          .map((part) => part.trim())
          .filter(Boolean)
          .map((part) => engine.parseTimecode(part));
        const plan = engine.mergePlan(durations);
        return {
          ...jsonFile(plan, "merge-plan"),
          extra: { clips: plan.offsets.length, totalSec: plan.totalSec },
        };
      },
    }),
    helpers.defineMedia({
      id: "video_speed_planner",
      exampleFile: "exampleMp4Bytes",
      name: "Video Speed Planner",
      slug: "video-speed-planner",
      category: "video",
      topics: ["edit"],
      description:
        "Change playback speed from 0.25× to 4× and get the exact output length.",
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
        {
          kind: "number",
          key: "durationOverride",
          label: "Duration override (0 = read file)",
          default: 0,
          min: 0,
          step: 0.1,
        },
      ],
      outputShape: { outputSec: z.number(), speed: z.number() },
      run: ({ bytes, input, engine }) => {
        const duration = readDuration(
          bytes,
          engine,
          num(input, "durationOverride"),
        );
        const plan = engine.retimePlan(duration, num(input, "speed"));
        return {
          ...jsonFile(plan, "speed-plan"),
          extra: { outputSec: plan.outputSec, speed: plan.speed },
        };
      },
    }),
    helpers.defineMedia({
      id: "video_loop_planner",
      exampleFile: "exampleMp4Bytes",
      name: "Video Loop Planner",
      slug: "video-loop-planner",
      category: "video",
      topics: ["edit"],
      description: "Repeat a clip up to 20 times and get the final length.",
      config: [
        {
          kind: "number",
          key: "times",
          label: "Repeats",
          default: 3,
          min: 2,
          max: 20,
          step: 1,
        },
        {
          kind: "number",
          key: "durationOverride",
          label: "Duration override (0 = read file)",
          default: 0,
          min: 0,
          step: 0.1,
        },
      ],
      outputShape: { outputSec: z.number(), times: z.number() },
      run: ({ bytes, input, engine }) => {
        const duration = readDuration(
          bytes,
          engine,
          num(input, "durationOverride"),
        );
        const plan = engine.loopPlan(duration, num(input, "times"));
        return {
          ...jsonFile(plan, "loop-plan"),
          extra: { outputSec: plan.outputSec, times: plan.times },
        };
      },
    }),
    helpers.defineMedia({
      id: "video_aspect_ratio_changer",
      exampleFile: "exampleMp4Bytes",
      name: "Video Aspect Ratio Changer",
      slug: "video-aspect-ratio-changer",
      category: "video",
      topics: ["edit"],
      description:
        "Fit any video into a platform preset by cropping or padding, with exact scale, crop and pad values.",
      config: [
        {
          kind: "select",
          key: "preset",
          label: "Preset",
          default: "youtube-shorts",
          options: [
            "youtube",
            "youtube-shorts",
            "instagram-reels",
            "instagram-post",
            "instagram-portrait",
            "tiktok",
            "facebook",
            "website",
            "square",
            "vertical",
            "hd-720",
          ],
        },
        {
          kind: "select",
          key: "mode",
          label: "Fit",
          default: "crop",
          options: ["crop", "pad"],
        },
      ],
      outputShape: {
        outputWidth: z.number(),
        outputHeight: z.number(),
        scale: z.number(),
        fillPercent: z.number(),
      },
      run: ({ bytes, input, engine }) => {
        const info = engine.inspectMedia(bytes);
        const width = info.video?.width ?? 0;
        const height = info.video?.height ?? 0;
        if (!width || !height)
          throw new Error(
            "This file has no readable video dimensions; try a video file.",
          );
        const preset = engine.presetById(
          str(input, "preset", "youtube-shorts"),
        );
        const fit = engine.aspectFit({
          width,
          height,
          targetWidth: preset.width,
          targetHeight: preset.height,
          mode: str(input, "mode", "crop") as "crop" | "pad",
        });
        return {
          ...jsonFile({ preset, ...fit }, "aspect-plan"),
          extra: {
            outputWidth: fit.outputWidth,
            outputHeight: fit.outputHeight,
            scale: fit.scale,
            fillPercent: fit.fillPercent,
          },
        };
      },
    }),
    helpers.defineMedia({
      id: "video_resolution_changer",
      exampleFile: "exampleMp4Bytes",
      name: "Video Resolution Changer",
      slug: "video-resolution-changer",
      category: "video",
      topics: ["compress"],
      description:
        "Plan a resolution change by percent or target width, keeping the aspect ratio and even dimensions.",
      config: [
        {
          kind: "number",
          key: "percent",
          label: "Scale (%)",
          default: 50,
          min: 5,
          max: 400,
          step: 5,
        },
      ],
      outputShape: {
        width: z.number(),
        height: z.number(),
        evenWidth: z.number(),
        evenHeight: z.number(),
      },
      run: ({ bytes, input, engine }) => {
        const info = engine.inspectMedia(bytes);
        const width = info.video?.width ?? 0;
        const height = info.video?.height ?? 0;
        if (!width || !height)
          throw new Error("This file has no readable video dimensions.");
        const scaled = engine.scaleResolution({
          width,
          height,
          percent: num(input, "percent"),
        });
        return {
          ...jsonFile(scaled, "resolution-plan"),
          extra: {
            width: scaled.width,
            height: scaled.height,
            evenWidth: scaled.even[0],
            evenHeight: scaled.even[1],
          },
        };
      },
    }),
    helpers.defineMedia({
      id: "video_bitrate_changer",
      noFile: true,
      name: "Video Bitrate Changer",
      slug: "video-bitrate-changer",
      category: "video",
      topics: ["compress"],
      description:
        "Get a starting bitrate for your resolution, frame rate and quality, plus the projected file size.",
      config: [
        {
          kind: "number",
          key: "width",
          label: "Width",
          default: 1920,
          min: 16,
          max: 7680,
          step: 2,
        },
        {
          kind: "number",
          key: "height",
          label: "Height",
          default: 1080,
          min: 16,
          max: 4320,
          step: 2,
        },
        {
          kind: "number",
          key: "fps",
          label: "Frame rate",
          default: 30,
          min: 1,
          max: 120,
          step: 1,
        },
        {
          kind: "select",
          key: "quality",
          label: "Quality",
          default: "medium",
          options: ["low", "medium", "high"],
        },
        {
          kind: "number",
          key: "durationSec",
          label: "Duration (s)",
          default: 60,
          min: 1,
          max: 36000,
          step: 1,
        },
      ],
      outputShape: {
        videoKbps: z.number(),
        audioKbps: z.number(),
        projectedMb: z.number(),
      },
      run: ({ input, engine }) => {
        const bitrate = engine.recommendBitrate({
          width: num(input, "width"),
          height: num(input, "height"),
          fps: num(input, "fps"),
          quality: str(input, "quality", "medium") as "low" | "medium" | "high",
        });
        const size = engine.estimateSize({
          videoKbps: bitrate.videoKbps,
          audioKbps: bitrate.audioKbps,
          durationSec: num(input, "durationSec"),
        });
        return {
          ...jsonFile({ ...bitrate, size }, "bitrate-plan"),
          extra: {
            videoKbps: bitrate.videoKbps,
            audioKbps: bitrate.audioKbps,
            projectedMb: size.megabytes,
          },
        };
      },
    }),
    helpers.defineMedia({
      id: "video_frame_rate_changer",
      noFile: true,
      name: "Video Frame Rate Changer",
      slug: "video-frame-rate-changer",
      category: "video",
      topics: ["compress"],
      description:
        "Compare source and target frame rates: frames kept or duplicated and what that does to motion.",
      config: [
        {
          kind: "number",
          key: "sourceFps",
          label: "Source fps",
          default: 30,
          min: 1,
          max: 120,
          step: 0.01,
        },
        {
          kind: "number",
          key: "targetFps",
          label: "Target fps",
          default: 24,
          min: 1,
          max: 120,
          step: 0.01,
        },
        {
          kind: "number",
          key: "durationSec",
          label: "Duration (s)",
          default: 60,
          min: 0.1,
          max: 36000,
          step: 0.1,
        },
      ],
      outputShape: {
        sourceFrames: z.number(),
        targetFrames: z.number(),
        change: z.string(),
      },
      run: ({ input, engine }) => {
        const plan = engine.frameRatePlan({
          sourceFps: num(input, "sourceFps"),
          targetFps: num(input, "targetFps"),
          durationSec: num(input, "durationSec"),
        });
        return {
          ...jsonFile(plan, "frame-rate-plan"),
          extra: {
            sourceFrames: plan.sourceFrames,
            targetFrames: plan.targetFrames,
            change: plan.change,
          },
        };
      },
    }),
    helpers.defineMedia({
      id: "video_compressor",
      noFile: true,
      name: "Video Compressor",
      slug: "video-compressor",
      category: "video",
      topics: ["compress"],
      description:
        "Estimate a compressed video from a bitrate and duration, and see the ratio against your original size.",
      config: [
        {
          kind: "number",
          key: "videoKbps",
          label: "Target video bitrate (kbps)",
          default: 2500,
          min: 100,
          max: 200000,
          step: 100,
        },
        {
          kind: "number",
          key: "audioKbps",
          label: "Audio bitrate (kbps)",
          default: 128,
          min: 32,
          max: 320,
          step: 32,
        },
        {
          kind: "number",
          key: "durationSec",
          label: "Duration (s)",
          default: 60,
          min: 0.1,
          max: 36000,
          step: 0.1,
        },
        {
          kind: "number",
          key: "originalMb",
          label: "Original size (MB)",
          default: 25,
          min: 0.01,
          max: 100000,
          step: 0.01,
        },
      ],
      outputShape: { projectedMb: z.number(), savedPct: z.number() },
      run: ({ input, engine }) => {
        const size = engine.estimateSize({
          videoKbps: num(input, "videoKbps"),
          audioKbps: num(input, "audioKbps"),
          durationSec: num(input, "durationSec"),
        });
        const original = num(input, "originalMb");
        const savedPct =
          Math.round((1 - size.megabytes / original) * 1000) / 10;
        return {
          ...jsonFile(
            { ...size, originalMb: original, savedPct },
            "compression-estimate",
          ),
          extra: { projectedMb: size.megabytes, savedPct },
        };
      },
    }),
    helpers.defineMedia({
      id: "compress_video_to_target_size",
      noFile: true,
      name: "Compress Video to Target File Size",
      slug: "compress-video-to-target-size",
      category: "video",
      topics: ["compress"],
      description:
        "Find the bitrate for a target size. When the target is unreachable within the quality floor, it says so and returns the closest honest result.",
      config: [
        {
          kind: "number",
          key: "targetMb",
          label: "Target size (MB)",
          default: 10,
          min: 0.01,
          max: 10000,
          step: 0.1,
        },
        {
          kind: "number",
          key: "durationSec",
          label: "Duration (s)",
          default: 60,
          min: 0.1,
          max: 36000,
          step: 0.1,
        },
        {
          kind: "number",
          key: "audioKbps",
          label: "Audio bitrate (kbps)",
          default: 128,
          min: 32,
          max: 320,
          step: 32,
        },
        {
          kind: "number",
          key: "minVideoKbps",
          label: "Quality floor (kbps)",
          default: 150,
          min: 50,
          max: 5000,
          step: 50,
        },
      ],
      outputShape: {
        videoKbps: z.number(),
        targetMet: z.boolean(),
        estimatedMb: z.number(),
        note: z.string(),
      },
      run: ({ input, engine }) => {
        const result = engine.targetBitrate({
          targetMb: num(input, "targetMb"),
          durationSec: num(input, "durationSec"),
          audioKbps: num(input, "audioKbps"),
          minVideoKbps: num(input, "minVideoKbps"),
        });
        return {
          ...jsonFile(result, "target-size-plan"),
          extra: { ...result },
        };
      },
    }),
    helpers.defineMedia({
      id: "bulk_video_compressor",
      name: "Bulk Video Compressor",
      slug: "bulk-video-compressor",
      category: "video",
      topics: ["compress"],
      description:
        "Plan a batch compression from the real sizes of several files, with per-file projections and total savings.",
      multi: {
        exampleFiles: ["exampleMp4Bytes", "exampleMp4Bytes"],
        maxFiles: 20,
      },
      config: [
        {
          kind: "number",
          key: "targetRatio",
          label: "Projected ratio",
          default: 0.5,
          min: 0.01,
          max: 0.95,
          step: 0.05,
        },
      ],
      outputShape: {
        files: z.number(),
        totalBytes: z.number(),
        savedBytes: z.number(),
      },
      runMulti: ({ files, input, engine }) => {
        const plan = engine.batchPlan(
          files.map((file, index) => ({
            name: file.name || `clip-${index + 1}`,
            sizeBytes: file.bytes.length,
          })),
          num(input, "targetRatio"),
        );
        return {
          ...jsonFile(plan, "batch-compression-plan"),
          extra: {
            files: plan.files,
            totalBytes: plan.totalBytes,
            savedBytes: plan.savedBytes,
          },
        };
      },
    }),
    helpers.defineMedia({
      id: "video_thumbnail_generator",
      exampleFile: "exampleMp4Bytes",
      name: "Video Thumbnail Generator",
      slug: "video-thumbnail-generator",
      category: "video",
      topics: ["utilities"],
      description:
        "Choose evenly spaced thumbnail timestamps from a video's duration, including start, middle and end.",
      config: [
        {
          kind: "number",
          key: "count",
          label: "Thumbnails",
          default: 3,
          min: 1,
          max: 12,
          step: 1,
        },
        {
          kind: "number",
          key: "durationOverride",
          label: "Duration override (0 = read file)",
          default: 0,
          min: 0,
          step: 0.1,
        },
      ],
      outputShape: { count: z.number(), times: z.array(z.number()) },
      run: ({ bytes, input, engine }) => {
        const duration = readDuration(
          bytes,
          engine,
          num(input, "durationOverride"),
        );
        const times = engine.thumbnailTimes(duration, num(input, "count"));
        return {
          ...jsonFile(
            times.map((sec) => ({
              sec,
              timecode: engine.formatTimecode(sec, { millis: true }),
            })),
            "thumbnail-times",
          ),
          extra: { count: times.length, times },
        };
      },
    }),
    helpers.defineMedia({
      id: "video_to_gif_planner",
      exampleFile: "exampleMp4Bytes",
      name: "Video to GIF Planner",
      slug: "video-to-gif-planner",
      category: "video",
      topics: ["convert"],
      description:
        "Plan a GIF from a video: frame count at your fps, the capped effective rate and the frame delay.",
      config: [
        {
          kind: "number",
          key: "fps",
          label: "GIF frames per second",
          default: 12,
          min: 0.1,
          max: 30,
          step: 0.5,
        },
        {
          kind: "number",
          key: "maxFrames",
          label: "Maximum frames",
          default: 150,
          min: 1,
          max: 500,
          step: 1,
        },
        {
          kind: "number",
          key: "durationOverride",
          label: "Duration override (0 = read file)",
          default: 0,
          min: 0,
          step: 0.1,
        },
      ],
      outputShape: {
        frames: z.number(),
        effectiveFps: z.number(),
        delayMs: z.number(),
        note: z.string(),
      },
      run: ({ bytes, input, engine }) => {
        const duration = readDuration(
          bytes,
          engine,
          num(input, "durationOverride"),
        );
        const plan = engine.gifFramePlan({
          durationSec: duration,
          fps: num(input, "fps"),
          maxFrames: Math.round(num(input, "maxFrames")),
        });
        return { ...jsonFile(plan, "gif-plan"), extra: { ...plan } };
      },
    }),
    helpers.defineMedia({
      id: "video_subtitle_editor",
      exampleFile: "exampleSrtBytes",
      name: "Video Subtitle Editor",
      slug: "video-subtitle-editor",
      category: "video",
      topics: ["utilities"],
      description:
        "Import SRT or WebVTT, shift or scale the timing, review practical issues, and export both formats.",
      config: [
        {
          kind: "number",
          key: "shiftSec",
          label: "Shift by (s)",
          default: 0,
          min: -600,
          max: 600,
          step: 0.1,
        },
        {
          kind: "number",
          key: "scale",
          label: "Scale timing (×)",
          default: 1,
          min: 0.1,
          max: 10,
          step: 0.05,
        },
      ],
      outputShape: {
        cues: z.number(),
        words: z.number(),
        wordsPerMinute: z.number(),
        issues: z.number(),
        durationSec: z.number(),
      },
      run: ({ bytes, input, engine }) => {
        const text = new TextDecoder().decode(bytes);
        const isVtt = /^\uFEFF?WEBVTT/.test(text);
        let cues = isVtt ? engine.parseVtt(text) : engine.parseSrt(text);
        const scale = num(input, "scale");
        if (scale !== 1) cues = engine.scaleCues(cues, scale);
        const shift = num(input, "shiftSec");
        if (shift !== 0) cues = engine.shiftCues(cues, shift * 1000);
        const stats = engine.cueStats(cues);
        const issues = engine.validateCues(cues);
        const payload = {
          stats,
          issues,
          srt: engine.serializeSrt(cues),
          vtt: engine.serializeVtt(cues),
        };
        return {
          ...jsonFile(payload, "subtitles"),
          extra: {
            cues: stats.cues,
            words: stats.words,
            wordsPerMinute: stats.wordsPerMinute,
            issues: issues.length,
            durationSec: stats.durationSec,
          },
        };
      },
    }),
    helpers.defineMedia({
      id: "gif_inspector",
      name: "GIF Inspector",
      slug: "gif-inspector",
      category: "video",
      topics: ["inspect"],
      description:
        "Read a GIF's dimensions, frame count, loop setting, per-frame delays and average palette size.",
      exampleFile: "exampleGifBytes",
      outputShape: {
        width: z.number(),
        height: z.number(),
        frames: z.number(),
        durationSec: z.number(),
        loop: z.number(),
      },
      run: ({ bytes, engine }) => {
        const image = engine.decodeGif(bytes);
        const summary = engine.gifSummary(image);
        return {
          ...jsonFile(
            {
              width: image.width,
              height: image.height,
              version: image.version,
              ...summary,
              delaysMs: image.frames.map((frame) => frame.delayMs),
            },
            "gif-info",
          ),
          extra: { width: image.width, height: image.height, ...summary },
        };
      },
    }),
    helpers.defineMedia({
      id: "gif_optimizer",
      name: "GIF Optimizer",
      slug: "gif-optimizer",
      category: "video",
      topics: ["compress"],
      description:
        "Shrink a GIF by dropping frames, limiting colors, scaling down and stretching delays, then compare real sizes.",
      exampleFile: "exampleGifBytes",
      config: [
        {
          kind: "number",
          key: "keepEvery",
          label: "Keep every Nth frame",
          default: 1,
          min: 1,
          max: 10,
          step: 1,
        },
        {
          kind: "number",
          key: "maxColors",
          label: "Max colors",
          default: 128,
          min: 2,
          max: 256,
          step: 2,
        },
        {
          kind: "number",
          key: "scalePct",
          label: "Scale (%)",
          default: 100,
          min: 10,
          max: 100,
          step: 10,
        },
        {
          kind: "number",
          key: "delayMultiplier",
          label: "Delay multiplier",
          default: 1,
          min: 0.5,
          max: 10,
          step: 0.5,
        },
      ],
      outputShape: {
        frames: z.number(),
        originalSize: z.number(),
        outputSize: z.number(),
        savedPct: z.number(),
      },
      run: ({ bytes, input, engine }) => {
        const image = engine.decodeGif(bytes);
        const keepEvery = Math.round(num(input, "keepEvery"));
        const maxColors = Math.round(num(input, "maxColors"));
        const scalePct = num(input, "scalePct");
        const width = Math.max(1, Math.round((image.width * scalePct) / 100));
        const height = Math.max(1, Math.round((image.height * scalePct) / 100));
        const kept = image.frames.filter((_, index) => index % keepEvery === 0);
        const frames = kept.map((frame) => {
          const rgba = engine.gifFrameToRgba(frame, image.width, image.height);
          const scaled = scaleRgbaNearest(
            rgba,
            image.width,
            image.height,
            width,
            height,
          );
          const quantized = engine.quantizeFrame(
            scaled,
            width,
            height,
            maxColors,
          );
          return {
            ...quantized,
            delayMs: Math.max(
              20,
              Math.round(frame.delayMs * num(input, "delayMultiplier")),
            ),
            disposal: frame.disposal,
          };
        });
        const output = engine.encodeGif({
          width,
          height,
          frames,
          loop: image.loop,
        });
        const savedPct =
          Math.round((1 - output.length / bytes.length) * 1000) / 10;
        return {
          bytes: output,
          format: "gif",
          filename: "optimized",
          extra: {
            frames: frames.length,
            originalSize: bytes.length,
            outputSize: output.length,
            savedPct,
          },
        };
      },
      complexity: "medium",
    }),
  ];
  return tools;
}

/** Nearest-neighbour RGBA scaling (keeps GIF palettes intact). */
function scaleRgbaNearest(
  rgba: Uint8Array,
  width: number,
  height: number,
  targetWidth: number,
  targetHeight: number,
): Uint8Array {
  const out = new Uint8Array(targetWidth * targetHeight * 4);
  for (let y = 0; y < targetHeight; y += 1) {
    const sourceY = Math.min(
      height - 1,
      Math.floor((y * height) / targetHeight),
    );
    for (let x = 0; x < targetWidth; x += 1) {
      const sourceX = Math.min(
        width - 1,
        Math.floor((x * width) / targetWidth),
      );
      const from = (sourceY * width + sourceX) * 4;
      const to = (y * targetWidth + x) * 4;
      out[to] = rgba[from]!;
      out[to + 1] = rgba[from + 1]!;
      out[to + 2] = rgba[from + 2]!;
      out[to + 3] = rgba[from + 3]!;
    }
  }
  return out;
}
