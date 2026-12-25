/**
 * Video timeline and planning math.
 *
 * Container/codec inspection lives in the media engine's `inspectMedia`.
 * Frame decoding and encoding happen in the browser workspace (WebCodecs,
 * canvas and MediaRecorder); these pure functions produce and validate the
 * plans those tools execute, and run in Node for API/MCP use.
 */

export type Range = { startSec: number; endSec: number };

const TIME =
  /^(?:(\d{1,3}):)?(\d{1,2}):(\d{1,2}(?:\.\d{1,3})?)$|^(\d{1,7}(?:\.\d{1,3})?)$/;

/** Parse `90`, `1:30`, `01:30.5` or `00:01:30.250` into seconds. */
export function parseTimecode(text: string): number {
  const raw = text.trim();
  if (raw === "") throw new Error("A time is required.");
  const match = TIME.exec(raw);
  if (!match)
    throw new Error(
      `“${text}” is not a time (use seconds, mm:ss or hh:mm:ss).`,
    );
  if (match[4] !== undefined) return Number(match[4]);
  const hours = Number(match[1] ?? 0);
  const minutes = Number(match[2]);
  const seconds = Number(match[3]);
  if (minutes > 59 || seconds >= 60)
    throw new Error(`“${text}” is not a valid time.`);
  return hours * 3600 + minutes * 60 + seconds;
}

export function formatTimecode(
  seconds: number,
  options: { millis?: boolean } = {},
): string {
  if (!Number.isFinite(seconds) || seconds < 0)
    throw new Error("Time must not be negative.");
  const total = options.millis
    ? Math.round(seconds * 1000) / 1000
    : Math.round(seconds * 100) / 100;
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = total % 60;
  const pad = (value: number) => String(value).padStart(2, "0");
  const secondsText = options.millis
    ? `${String(Math.floor(rest)).padStart(2, "0")}.${String(Math.round((rest % 1) * 1000)).padStart(3, "0")}`
    : rest.toFixed(2).padStart(5, "0");
  return `${pad(hours)}:${pad(minutes)}:${secondsText}`;
}

export function validateRange(range: Range, durationSec: number): Range {
  if (!(durationSec > 0))
    throw new Error("The media duration must be positive.");
  const start = range.startSec;
  const end = range.endSec;
  if (!Number.isFinite(start) || !Number.isFinite(end))
    throw new Error("Start and end must be numbers.");
  if (start < 0) throw new Error("Start must not be negative.");
  if (end > durationSec + 0.001)
    throw new Error(`End ${end}s is after the ${durationSec}s duration.`);
  if (end - start < 0.05)
    throw new Error("Choose a range of at least 0.05 seconds.");
  return { startSec: start, endSec: end };
}

export function trimPlan(
  durationSec: number,
  range: Range,
): {
  startSec: number;
  endSec: number;
  outputDurationSec: number;
  removedSec: number;
  percentKept: number;
  startFrameAt30: number;
  endFrameAt30: number;
} {
  const valid = validateRange(range, durationSec);
  const output = valid.endSec - valid.startSec;
  return {
    startSec: valid.startSec,
    endSec: valid.endSec,
    outputDurationSec: Math.round(output * 1000) / 1000,
    removedSec: Math.round((durationSec - output) * 1000) / 1000,
    percentKept: Math.round((output / durationSec) * 1000) / 10,
    startFrameAt30: Math.round(valid.startSec * 30),
    endFrameAt30: Math.round(valid.endSec * 30),
  };
}

/** Split a video into equal parts (the Splitter). */
export function splitPlan(durationSec: number, parts: number): Range[] {
  if (!(durationSec > 0))
    throw new Error("The media duration must be positive.");
  const count = Math.round(parts);
  if (count < 2 || count > 20) throw new Error("Split into 2–20 parts.");
  const size = durationSec / count;
  return Array.from({ length: count }, (_, index) => ({
    startSec: Math.round(index * size * 1000) / 1000,
    endSec:
      Math.round(
        (index === count - 1 ? durationSec : (index + 1) * size) * 1000,
      ) / 1000,
  }));
}

/** Remove the cut ranges and keep everything else (the Cutter). */
export function cutPlan(durationSec: number, cuts: readonly Range[]): Range[] {
  if (!(durationSec > 0))
    throw new Error("The media duration must be positive.");
  if (cuts.length === 0) throw new Error("Add at least one cut range.");
  const sorted = cuts
    .map((cut) => validateRange(cut, durationSec))
    .sort((a, b) => a.startSec - b.startSec);
  for (let index = 1; index < sorted.length; index += 1)
    if (sorted[index]!.startSec < sorted[index - 1]!.endSec)
      throw new Error("Cut ranges must not overlap.");
  const kept: Range[] = [];
  let cursor = 0;
  for (const cut of sorted) {
    if (cut.startSec > cursor)
      kept.push({ startSec: cursor, endSec: cut.startSec });
    cursor = cut.endSec;
  }
  if (cursor < durationSec)
    kept.push({ startSec: cursor, endSec: durationSec });
  if (kept.length === 0)
    throw new Error("Every part of the video is cut; keep at least one range.");
  return kept.map((range) => ({
    startSec: Math.round(range.startSec * 1000) / 1000,
    endSec: Math.round(range.endSec * 1000) / 1000,
  }));
}

/** Concatenation offsets for merging clips (the Merger). */
export function mergePlan(durations: readonly number[]): {
  totalSec: number;
  offsets: { index: number; startSec: number; endSec: number }[];
} {
  if (durations.length < 2) throw new Error("Add at least two clips to merge.");
  if (durations.length > 20) throw new Error("At most 20 clips can be merged.");
  let cursor = 0;
  const offsets = durations.map((duration, index) => {
    if (!(duration > 0)) throw new Error(`Clip ${index + 1} has no duration.`);
    const entry = {
      index: index + 1,
      startSec: Math.round(cursor * 1000) / 1000,
      endSec: Math.round((cursor + duration) * 1000) / 1000,
    };
    cursor += duration;
    return entry;
  });
  return { totalSec: Math.round(cursor * 1000) / 1000, offsets };
}

export function retimePlan(
  durationSec: number,
  speed: number,
): {
  outputSec: number;
  speed: number;
  note: string;
} {
  if (!(durationSec > 0))
    throw new Error("The media duration must be positive.");
  if (!(speed >= 0.25 && speed <= 4))
    throw new Error("Speed must be 0.25×–4×.");
  return {
    outputSec: Math.round((durationSec / speed) * 1000) / 1000,
    speed,
    note:
      speed > 1
        ? "Video speeds up and audio pitch rises unless the workspace keeps pitch."
        : speed < 1
          ? "Video slows down and audio pitch drops unless the workspace keeps pitch."
          : "No change.",
  };
}

export function loopPlan(
  durationSec: number,
  times: number,
): {
  outputSec: number;
  times: number;
} {
  const count = Math.round(times);
  if (count < 2 || count > 20) throw new Error("Loop 2–20 times.");
  return {
    outputSec: Math.round(durationSec * count * 1000) / 1000,
    times: count,
  };
}

/* ---------------------------- resolution presets ---------------------------- */

export type AspectPreset = {
  id: string;
  label: string;
  width: number;
  height: number;
  use: string;
};

/**
 * Common recommended upload dimensions. Platforms change their specs, so
 * these are labelled as common guidance, never "official".
 */
export const ASPECT_PRESETS: readonly AspectPreset[] = [
  {
    id: "youtube",
    label: "YouTube video (16:9)",
    width: 1920,
    height: 1080,
    use: "Standard landscape upload",
  },
  {
    id: "youtube-shorts",
    label: "YouTube Shorts (9:16)",
    width: 1080,
    height: 1920,
    use: "Vertical short video",
  },
  {
    id: "instagram-reels",
    label: "Instagram Reels (9:16)",
    width: 1080,
    height: 1920,
    use: "Vertical short video",
  },
  {
    id: "instagram-post",
    label: "Instagram post (1:1)",
    width: 1080,
    height: 1080,
    use: "Square feed post",
  },
  {
    id: "instagram-portrait",
    label: "Instagram portrait (4:5)",
    width: 1080,
    height: 1350,
    use: "Tall feed post",
  },
  {
    id: "tiktok",
    label: "TikTok (9:16)",
    width: 1080,
    height: 1920,
    use: "Vertical short video",
  },
  {
    id: "facebook",
    label: "Facebook (16:9)",
    width: 1920,
    height: 1080,
    use: "Landscape feed video",
  },
  {
    id: "website",
    label: "Website hero (16:9)",
    width: 1920,
    height: 1080,
    use: "General web video",
  },
  {
    id: "square",
    label: "Square (1:1)",
    width: 1080,
    height: 1080,
    use: "Universal square",
  },
  {
    id: "vertical",
    label: "Vertical (9:16)",
    width: 1080,
    height: 1920,
    use: "Universal vertical",
  },
  {
    id: "hd-720",
    label: "HD 720p (16:9)",
    width: 1280,
    height: 720,
    use: "Smaller landscape file",
  },
];

export function presetById(id: string): AspectPreset {
  const preset = ASPECT_PRESETS.find((item) => item.id === id);
  if (!preset) throw new Error(`Unknown preset “${id}”.`);
  return preset;
}

export function aspectFit(options: {
  width: number;
  height: number;
  targetWidth: number;
  targetHeight: number;
  mode: "crop" | "pad";
}): {
  scale: number;
  outputWidth: number;
  outputHeight: number;
  scaledWidth: number;
  scaledHeight: number;
  crop: { x: number; y: number; width: number; height: number } | null;
  pad: { x: number; y: number } | null;
  fillPercent: number;
} {
  const { width, height, targetWidth, targetHeight, mode } = options;
  if (!(width > 0 && height > 0 && targetWidth > 0 && targetHeight > 0))
    throw new Error("Dimensions must be positive.");
  const scale =
    mode === "crop"
      ? Math.max(targetWidth / width, targetHeight / height)
      : Math.min(targetWidth / width, targetHeight / height);
  const scaledWidth = Math.round(width * scale);
  const scaledHeight = Math.round(height * scale);
  return {
    scale: Math.round(scale * 1000) / 1000,
    outputWidth: targetWidth,
    outputHeight: targetHeight,
    scaledWidth,
    scaledHeight,
    crop:
      mode === "crop"
        ? {
            x: Math.max(0, Math.round((scaledWidth - targetWidth) / 2)),
            y: Math.max(0, Math.round((scaledHeight - targetHeight) / 2)),
            width: Math.min(scaledWidth, targetWidth),
            height: Math.min(scaledHeight, targetHeight),
          }
        : null,
    pad:
      mode === "pad"
        ? {
            x: Math.round((targetWidth - scaledWidth) / 2),
            y: Math.round((targetHeight - scaledHeight) / 2),
          }
        : null,
    // Share of the target frame that actually shows content (100 for crop).
    fillPercent:
      Math.round(
        ((Math.min(scaledWidth, targetWidth) *
          Math.min(scaledHeight, targetHeight)) /
          (targetWidth * targetHeight)) *
          1000,
      ) / 10,
  };
}

export function scaleResolution(options: {
  width: number;
  height: number;
  percent?: number;
  targetWidth?: number;
  targetHeight?: number;
}): { width: number; height: number; even: [number, number]; scale: number } {
  const { width, height } = options;
  if (!(width > 0 && height > 0))
    throw new Error("Dimensions must be positive.");
  let scale = 1;
  if (options.percent !== undefined) {
    if (!(options.percent >= 5 && options.percent <= 400))
      throw new Error("Scale must be 5–400%.");
    scale = options.percent / 100;
  } else if (options.targetWidth !== undefined)
    scale = options.targetWidth / width;
  else if (options.targetHeight !== undefined)
    scale = options.targetHeight / height;
  const w = Math.max(2, Math.round(width * scale));
  const h = Math.max(2, Math.round(height * scale));
  return {
    width: w,
    height: h,
    even: [Math.max(2, w - (w % 2)), Math.max(2, h - (h % 2))],
    scale: Math.round(scale * 1000) / 1000,
  };
}

/* ----------------------------- encoder planning ----------------------------- */

export const QUALITY_LEVELS = ["low", "medium", "high"] as const;

/** A documented heuristic, not a platform guarantee. */
export function recommendBitrate(options: {
  width: number;
  height: number;
  fps: number;
  quality: (typeof QUALITY_LEVELS)[number];
}): { videoKbps: number; audioKbps: number; note: string } {
  const { width, height, fps, quality } = options;
  if (!(width > 0 && height > 0))
    throw new Error("Dimensions must be positive.");
  if (!(fps >= 1 && fps <= 120)) throw new Error("Frame rate must be 1–120.");
  const pixels = width * height;
  const bitsPerPixel =
    quality === "low" ? 0.05 : quality === "medium" ? 0.09 : 0.15;
  const videoKbps = Math.max(
    200,
    Math.round((pixels * fps * bitsPerPixel) / 1000),
  );
  return {
    videoKbps,
    audioKbps: 128,
    note: "A starting heuristic for H.264-class encoders. Check the result and adjust quality by eye.",
  };
}

export function estimateSize(options: {
  videoKbps: number;
  audioKbps?: number;
  durationSec: number;
}): {
  megabytes: number;
  megabits: number;
  totalKbps: number;
  perMinuteMb: number;
} {
  if (!(options.durationSec > 0)) throw new Error("Duration must be positive.");
  if (!(options.videoKbps > 0)) throw new Error("Bitrate must be positive.");
  const totalKbps = options.videoKbps + (options.audioKbps ?? 128);
  const megabits = (totalKbps * options.durationSec) / 1000;
  return {
    megabytes: Math.round((megabits / 8) * 100) / 100,
    megabits: Math.round(megabits * 100) / 100,
    totalKbps,
    perMinuteMb: Math.round(((totalKbps * 60) / 8 / 1000) * 100) / 100,
  };
}

/**
 * Choose a bitrate for a target size. Returns `targetMet: false` with the
 * closest achievable value when the target is below the quality floor.
 */
export function targetBitrate(options: {
  targetMb: number;
  durationSec: number;
  audioKbps?: number;
  minVideoKbps?: number;
}): {
  videoKbps: number;
  targetMet: boolean;
  note: string;
  estimatedMb: number;
} {
  if (!(options.targetMb > 0)) throw new Error("Target size must be positive.");
  if (!(options.durationSec > 0)) throw new Error("Duration must be positive.");
  const audio = options.audioKbps ?? 128;
  const floor = options.minVideoKbps ?? 150;
  const availableKbps = (options.targetMb * 8 * 1000) / options.durationSec;
  const videoKbps = Math.round(availableKbps - audio);
  if (videoKbps < floor)
    return {
      videoKbps: floor,
      targetMet: false,
      estimatedMb:
        Math.round((((floor + audio) * options.durationSec) / 8 / 1000) * 100) /
        100,
      note: `A ${options.targetMb} MB target needs ${Math.round(availableKbps)} kbps total, below the ${floor} kbps quality floor. The closest honest result is ${Math.round((((floor + audio) * options.durationSec) / 8 / 1000) * 100) / 100} MB.`,
    };
  return {
    videoKbps,
    targetMet: true,
    estimatedMb: options.targetMb,
    note: "Container overhead and encoder variance can add a few percent; check the actual output size.",
  };
}

export function frameRatePlan(options: {
  sourceFps: number;
  targetFps: number;
  durationSec: number;
}): { sourceFrames: number; targetFrames: number; change: string } {
  const { sourceFps, targetFps, durationSec } = options;
  if (!(sourceFps > 0 && targetFps > 0 && durationSec > 0))
    throw new Error("Frame rate and duration must be positive.");
  if (!(targetFps >= 1 && targetFps <= 120))
    throw new Error("Target frame rate must be 1–120.");
  return {
    sourceFrames: Math.round(sourceFps * durationSec),
    targetFrames: Math.round(targetFps * durationSec),
    change:
      targetFps < sourceFps
        ? "Frames are dropped; motion gets choppier."
        : targetFps > sourceFps
          ? "Frames are duplicated; motion does not get smoother."
          : "No change.",
  };
}

/** Evenly spaced thumbnail times including start, middle and end. */
export function thumbnailTimes(durationSec: number, count: number): number[] {
  if (!(durationSec > 0)) throw new Error("Duration must be positive.");
  const frames = Math.round(count);
  if (frames < 1 || frames > 12) throw new Error("Generate 1–12 thumbnails.");
  if (frames === 1) return [Math.round(durationSec / 2)];
  return Array.from(
    { length: frames },
    (_, index) =>
      Math.round((((durationSec - 0.05) * index) / (frames - 1)) * 1000) / 1000,
  );
}

export function gifFramePlan(options: {
  durationSec: number;
  fps: number;
  maxFrames?: number;
}): { frames: number; effectiveFps: number; delayMs: number; note: string } {
  const { durationSec } = options;
  if (!(durationSec > 0)) throw new Error("Duration must be positive.");
  if (!(options.fps > 0 && options.fps <= 30))
    throw new Error("GIF frame rate must be 0.1–30.");
  const cap = options.maxFrames ?? 200;
  const wanted = Math.round(durationSec * options.fps);
  const frames = Math.max(1, Math.min(cap, wanted));
  const effectiveFps = frames / durationSec;
  return {
    frames,
    effectiveFps: Math.round(effectiveFps * 100) / 100,
    delayMs: Math.max(20, Math.round(1000 / effectiveFps)),
    note:
      wanted > cap
        ? `Capped at ${cap} frames to keep the GIF small; the effective rate is ${Math.round(effectiveFps * 100) / 100} fps.`
        : "GIF timing is limited to hundredths of a second.",
  };
}

/** Batch processing totals for the bulk compressor. */
export function batchPlan(
  items: readonly { name: string; sizeBytes: number }[],
  targetRatio: number,
): {
  files: number;
  totalBytes: number;
  projectedBytes: number;
  savedBytes: number;
  perFile: { name: string; originalBytes: number; projectedBytes: number }[];
} {
  if (items.length === 0) throw new Error("Add at least one file.");
  if (items.length > 20)
    throw new Error("Process at most 20 files in one batch.");
  if (!(targetRatio > 0 && targetRatio <= 0.95))
    throw new Error("Projected ratio must be 0.01–0.95.");
  const perFile = items.map((item) => {
    if (!(item.sizeBytes > 0)) throw new Error(`“${item.name}” is empty.`);
    return {
      name: item.name,
      originalBytes: item.sizeBytes,
      projectedBytes: Math.round(item.sizeBytes * targetRatio),
    };
  });
  const totalBytes = perFile.reduce((sum, item) => sum + item.originalBytes, 0);
  const projectedBytes = perFile.reduce(
    (sum, item) => sum + item.projectedBytes,
    0,
  );
  return {
    files: perFile.length,
    totalBytes,
    projectedBytes,
    savedBytes: totalBytes - projectedBytes,
    perFile,
  };
}
