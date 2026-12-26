/**
 * Browser video work: open, preview and export. Decoding and encoding use the
 * browser's own codecs (WebCodecs) through Mediabunny, which loads on demand.
 * Everything runs on this device; nothing here touches the network.
 */
import {
  changesPicture,
  createTimeStretcher,
  editedDuration,
  lookMatrix,
  planEncode,
  planFrame,
  type FramePlan,
  type VideoRecipe,
  type VideoSource,
} from "@utilora/media-engine/edit";

export const MAX_VIDEO_BYTES = 500 * 1024 * 1024;
const MAX_GIF_FRAMES = 240;

const library = () => import("mediabunny");
type Library = Awaited<ReturnType<typeof library>>;

export type OpenedVideo = VideoSource & {
  codec: string;
  container: string;
};

type Input = import("mediabunny").Input;

async function withInput<T>(
  file: Blob,
  work: (input: Input, lib: Library) => Promise<T>,
): Promise<T> {
  const lib = await library();
  const input = new lib.Input({
    source: new lib.BlobSource(file),
    formats: lib.ALL_FORMATS,
  });
  try {
    return await work(input, lib);
  } finally {
    input.dispose();
  }
}

export async function openVideo(file: File): Promise<OpenedVideo> {
  if (!file.size) throw new Error("This file is empty.");
  if (file.size > MAX_VIDEO_BYTES)
    throw new Error("This video is over 500 MB. Try a shorter or smaller one.");
  if (typeof VideoDecoder === "undefined")
    throw new Error(
      "This browser cannot edit video. A current Chrome, Edge, Firefox or Safari can.",
    );
  return withInput(file, (input) => probe(file, input));
}

async function probe(file: File, input: Input): Promise<OpenedVideo> {
  if (!(await input.canRead()))
    throw new Error("This is not a video ZappyKit can read. Try MP4 or WebM.");
  const video = await input.getPrimaryVideoTrack();
  if (!video)
    throw new Error(
      "This file has no picture, only sound. Try the audio tools.",
    );
  if (!(await video.canDecode()))
    throw new Error(
      `This browser cannot decode ${((await video.getCodec()) ?? "this").toUpperCase()} video.`,
    );
  const [width, height, durationSec, rate, codec, format, audio] =
    await Promise.all([
      video.getDisplayWidth(),
      video.getDisplayHeight(),
      input.computeDuration(),
      video.computeFrameRateMetrics().catch(() => null),
      video.getCodec(),
      input.getFormat(),
      input.getPrimaryAudioTrack(),
    ]);
  if (!(durationSec > 0.05))
    throw new Error("This video is too short to edit.");
  return {
    width,
    height,
    durationSec,
    fps: Math.round((rate?.bestGuessFrameRate || 30) * 100) / 100,
    sizeBytes: file.size,
    hasAudio: Boolean(audio),
    codec: codec ?? "",
    container: format.name,
  };
}

/** Draws evenly spaced frames side by side, for the timeline. */
export const drawStrip = (
  file: File,
  source: VideoSource,
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
) => withInput(file, (input, lib) => strip(input, lib, source, canvas, signal));

async function strip(
  input: Input,
  lib: Library,
  source: VideoSource,
  canvas: HTMLCanvasElement,
  signal: AbortSignal,
) {
  const track = await input.getPrimaryVideoTrack();
  const ctx = canvas.getContext("2d");
  if (!track || !ctx || signal.aborted) return;
  const height = 112;
  const cell = Math.max(
    48,
    Math.round((height * source.width) / source.height),
  );
  const count = Math.max(4, Math.min(24, Math.round(1800 / cell)));
  canvas.width = cell * count;
  canvas.height = height;
  const sink = new lib.CanvasSink(track, {
    width: cell,
    height,
    fit: "cover",
    poolSize: 2,
  });
  const times = Array.from(
    { length: count },
    (_, i) => ((i + 0.5) / count) * source.durationSec,
  );
  let i = 0;
  for await (const frame of sink.canvasesAtTimestamps(times)) {
    if (signal.aborted) return;
    if (frame) ctx.drawImage(frame.canvas, i * cell, 0);
    i += 1;
  }
}

/** Loudness over time, 0 to 1. Long files are skipped to save memory. */
export async function readWave(
  file: File,
  source: VideoSource,
  buckets: number,
  signal: AbortSignal,
): Promise<number[]> {
  if (!source.hasAudio || source.durationSec > 600) return [];
  return withInput(file, (input, lib) =>
    wave(input, lib, source, buckets, signal),
  );
}

async function wave(
  input: Input,
  lib: Library,
  source: VideoSource,
  buckets: number,
  signal: AbortSignal,
): Promise<number[]> {
  const track = await input.getPrimaryAudioTrack();
  if (!track || !(await track.canDecode())) return [];
  const peaks = new Array<number>(buckets).fill(0);
  for await (const { buffer, timestamp } of new lib.AudioBufferSink(
    track,
  ).buffers()) {
    if (signal.aborted) return [];
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 16) {
      const at = Math.floor(
        ((timestamp + i / buffer.sampleRate) / source.durationSec) * buckets,
      );
      if (at >= 0 && at < buckets)
        peaks[at] = Math.max(peaks[at]!, Math.abs(data[i]!));
    }
  }
  const top = Math.max(0.05, ...peaks);
  return peaks.map((peak) => peak / top);
}

/* --------------------------------- drawing -------------------------------- */

type Context = CanvasRenderingContext2D;
/** Draws the upright source frame into the given box. */
type Paint = (ctx: Context, x: number, y: number, w: number, h: number) => void;

/** Applies a color matrix on the GPU. Canvas filters are missing in Safari. */
function createGrader() {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl", { premultipliedAlpha: false });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, code] of [
    [
      gl.VERTEX_SHADER,
      "attribute vec2 p;varying vec2 v;void main(){v=vec2(p.x*.5+.5,.5-p.y*.5);gl_Position=vec4(p,0.,1.);}",
    ],
    [
      gl.FRAGMENT_SHADER,
      "precision highp float;varying vec2 v;uniform sampler2D t;uniform vec4 m[3];void main(){vec4 c=vec4(texture2D(t,v).rgb,1.);gl_FragColor=vec4(dot(m[0],c),dot(m[1],c),dot(m[2],c),1.);}",
    ],
  ] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(
    gl.ARRAY_BUFFER,
    new Float32Array([-1, -1, 3, -1, -1, 3]),
    gl.STATIC_DRAW,
  );
  const at = gl.getAttribLocation(program, "p");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  for (const [key, value] of [
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
  ] as const)
    gl.texParameteri(gl.TEXTURE_2D, key, value);
  const uniform = gl.getUniformLocation(program, "m");
  return (from: HTMLCanvasElement, matrix: number[]) => {
    if (canvas.width !== from.width || canvas.height !== from.height) {
      canvas.width = from.width;
      canvas.height = from.height;
      gl.viewport(0, 0, from.width, from.height);
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, from);
    gl.uniform4fv(uniform, matrix);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return canvas;
  };
}

function drawCaption(ctx: Context, recipe: VideoRecipe) {
  const text = recipe.caption.trim();
  if (!text) return;
  const { width, height } = ctx.canvas;
  const size = Math.max(12, Math.min(width, height) * 0.075);
  ctx.font = `640 ${size}px ${getComputedStyle(document.body).fontFamily}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const lines: string[] = [];
  for (const word of text.split(/\s+/)) {
    const last = lines[lines.length - 1];
    if (
      last !== undefined &&
      ctx.measureText(`${last} ${word}`).width < width * 0.82
    )
      lines[lines.length - 1] = `${last} ${word}`;
    else lines.push(word);
  }
  const row = size * 1.42;
  const block = row * lines.length;
  const top =
    recipe.captionAt === "top"
      ? height * 0.07
      : recipe.captionAt === "middle"
        ? (height - block) / 2
        : height * 0.93 - block;
  lines.forEach((line, i) => {
    const box = ctx.measureText(line).width + size * 0.9;
    const y = top + i * row;
    ctx.fillStyle = "#171716";
    ctx.beginPath();
    ctx.roundRect((width - box) / 2, y, box, row * 1.01, size * 0.32);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.fillText(line, width / 2, y + row * 0.52);
  });
}

/** One drawing path for the live preview and for every export. */
export function createCompositor(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d", { alpha: false })!;
  const tiny = document.createElement("canvas");
  const soft = tiny.getContext("2d", { alpha: false })!;
  let grade: ReturnType<typeof createGrader> | undefined;

  const turned = (to: Context, paint: Paint, recipe: VideoRecipe) => {
    return (x: number, y: number, w: number, h: number) => {
      const side = recipe.rotate % 180 !== 0;
      const [pw, ph] = side ? [h, w] : [w, h];
      to.save();
      to.translate(x + w / 2, y + h / 2);
      if (recipe.flip) to.scale(-1, 1);
      to.rotate((recipe.rotate * Math.PI) / 180);
      paint(to, -pw / 2, -ph / 2, pw, ph);
      to.restore();
    };
  };

  return (paint: Paint, recipe: VideoRecipe, plan: FramePlan) => {
    const { width, height, x, y, w, h } = plan;
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    ctx.imageSmoothingQuality = "high";
    if (w < width - 1 || h < height - 1) {
      if (recipe.fit === "blur") {
        // Shrinking to a few pixels and back is a blur every browser can do.
        tiny.width = Math.max(
          8,
          Math.round((width / Math.max(width, height)) * 28),
        );
        tiny.height = Math.max(
          8,
          Math.round((height / Math.max(width, height)) * 28),
        );
        const cover = Math.max(tiny.width / w, tiny.height / h);
        soft.imageSmoothingQuality = "high";
        turned(soft, paint, recipe)(
          (tiny.width - w * cover) / 2,
          (tiny.height - h * cover) / 2,
          w * cover,
          h * cover,
        );
        ctx.drawImage(tiny, 0, 0, width, height);
        ctx.fillStyle = "rgb(0 0 0 / 0.28)";
      } else ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, width, height);
    }
    turned(ctx, paint, recipe)(x, y, w, h);
    if (recipe.look !== "none" && recipe.strength > 0) {
      if (grade === undefined) grade = createGrader();
      if (grade)
        ctx.drawImage(
          grade(canvas, lookMatrix(recipe.look, recipe.strength)),
          0,
          0,
        );
    }
    drawCaption(ctx, recipe);
  };
}

/* --------------------------------- export --------------------------------- */

export type VideoResult = {
  blob: Blob;
  extension: string;
  width: number;
  height: number;
  durationSec: number;
  notes: string[];
};

export class ExportCancelled extends Error {}

type Job = {
  signal: AbortSignal;
  onProgress: (value: number) => void;
  /** Source time of the still, for PNG exports. */
  at: number;
};

const pause = () => new Promise((resolve) => setTimeout(resolve, 0));

async function exportFrames(
  input: Input,
  lib: Library,
  source: VideoSource,
  recipe: VideoRecipe,
  job: Job,
): Promise<VideoResult> {
  const track = await input.getPrimaryVideoTrack();
  if (!track) throw new Error("This file has no picture.");
  const sink = new lib.VideoSampleSink(track);
  const canvas = document.createElement("canvas");
  const compose = createCompositor(canvas);
  const plan = planFrame(source, recipe);
  const durationSec = editedDuration(recipe);

  if (recipe.format === "png") {
    const sample = await sink.getSample(job.at);
    if (!sample) throw new Error("There is no frame at this moment.");
    compose((ctx, ...box) => sample.draw(ctx, ...box), recipe, plan);
    sample.close();
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) throw new Error("The frame could not be saved.");
    return { blob, extension: "png", ...plan, durationSec: 0, notes: [] };
  }

  const { encodeGif, quantizeFrame } =
    await import("@utilora/media-engine/gif");
  const wanted = Math.max(1, Math.round(durationSec * recipe.gifFps));
  const count = Math.min(MAX_GIF_FRAMES, wanted);
  const step = durationSec / count;
  const frames: Parameters<typeof encodeGif>[0]["frames"][number][] = [];
  const times = Array.from(
    { length: count },
    (_, i) => recipe.start + i * step * recipe.speed,
  );
  const ctx = canvas.getContext("2d")!;
  for await (const sample of sink.samplesAtTimestamps(times)) {
    if (job.signal.aborted) {
      sample?.close();
      throw new ExportCancelled();
    }
    if (!sample) continue;
    compose((to, ...box) => sample.draw(to, ...box), recipe, plan);
    sample.close();
    const { data } = ctx.getImageData(0, 0, plan.width, plan.height);
    // Five bits per channel is all a 256 color frame can show.
    for (let i = 0; i < data.length; i += 4) {
      data[i] = (data[i]! & 0xf8) | (data[i]! >> 5);
      data[i + 1] = (data[i + 1]! & 0xf8) | (data[i + 1]! >> 5);
      data[i + 2] = (data[i + 2]! & 0xf8) | (data[i + 2]! >> 5);
    }
    frames.push({
      ...quantizeFrame(
        new Uint8Array(data.buffer),
        plan.width,
        plan.height,
        256,
      ),
      // GIF delays are whole hundredths, so round the clock, not each frame.
      delayMs:
        (Math.round((frames.length + 1) * step * 100) -
          Math.round(frames.length * step * 100)) *
        10,
    });
    job.onProgress((frames.length / count) * 0.95);
    await pause();
  }
  if (!frames.length) throw new Error("No frames could be read in this range.");
  const bytes = encodeGif({ width: plan.width, height: plan.height, frames });
  return {
    blob: new Blob([bytes as BlobPart], { type: "image/gif" }),
    extension: "gif",
    ...plan,
    durationSec,
    notes:
      wanted > count
        ? [
            `GIFs stop at ${MAX_GIF_FRAMES} frames, so this one plays at ${(count / durationSec).toFixed(1)} frames a second. Trim it for smoother motion.`,
          ]
        : [],
  };
}

async function convertOnce(
  input: Input,
  lib: Library,
  source: VideoSource,
  recipe: VideoRecipe,
  job: Job,
  bitrateScale: number,
): Promise<VideoResult> {
  const soundOnly = recipe.format === "wav" || recipe.format === "m4a";
  const format =
    recipe.format === "webm"
      ? new lib.WebMOutputFormat()
      : recipe.format === "mov"
        ? new lib.MovOutputFormat({ fastStart: "in-memory" })
        : recipe.format === "wav"
          ? new lib.WavOutputFormat()
          : new lib.Mp4OutputFormat({ fastStart: "in-memory" });
  const target = new lib.BufferTarget();
  const output = new lib.Output({ format, target });
  const plan = planEncode(source, recipe);
  const { frame, fps } = plan;
  const redraw = !soundOnly && changesPicture(recipe);
  const notes: string[] = [];

  let video: import("mediabunny").ConversionVideoOptions = {};
  if (soundOnly) video = { discard: true };
  else if (redraw) {
    const quality = new lib.Quality({
      bitrate: Math.max(1000, Math.round(plan.videoKbps * 1000 * bitrateScale)),
    });
    const codec = await lib.getFirstEncodableVideoCodec(
      recipe.format === "webm" ? ["vp9", "vp8", "av1"] : ["avc", "hevc", "vp9"],
      { width: frame.width, height: frame.height, quality },
    );
    if (!codec)
      throw new Error(
        "This browser cannot encode this kind of video. Try the other format or a smaller size.",
      );
    if (recipe.format !== "webm" && codec !== "avc")
      notes.push(
        `This browser has no H.264 encoder, so the file uses ${codec.toUpperCase()}. Some players cannot open it.`,
      );
    const canvas = document.createElement("canvas");
    const compose = createCompositor(canvas);
    let last = -1;
    video = {
      codec,
      quality,
      forceTranscode: true,
      processedWidth: frame.width,
      processedHeight: frame.height,
      process: (sample) => {
        const timestamp = sample.timestamp / recipe.speed;
        if (last >= 0 && timestamp - last < 0.9 / fps) return null;
        last = timestamp;
        compose((ctx, ...box) => sample.draw(ctx, ...box), recipe, frame);
        return new lib.VideoSample(canvas, {
          timestamp,
          duration: Math.max(sample.duration / recipe.speed, 1 / fps),
        });
      },
    };
  }

  let audio: import("mediabunny").ConversionAudioOptions = {};
  if (recipe.mute && !soundOnly) audio = { discard: true };
  else {
    if (recipe.target > 0 && !soundOnly) {
      audio.quality = new lib.Quality({ bitrate: plan.audioKbps * 1000 });
      // Surround sound does not fit in these rates.
      const track = await input.getPrimaryAudioTrack();
      if (track && (await track.getNumberOfChannels()) > 2)
        audio.numberOfChannels = 2;
    }
    if (recipe.speed !== 1) {
      let push: ReturnType<typeof createTimeStretcher> | null = null;
      let written = 0;
      audio.forceTranscode = true;
      audio.process = (sample) => {
        const { numberOfChannels, numberOfFrames, sampleRate } = sample;
        push ??= createTimeStretcher({
          channels: numberOfChannels,
          sampleRate,
          speed: recipe.speed,
        });
        const planes = Array.from({ length: numberOfChannels }, (_, i) => {
          const plane = new Float32Array(numberOfFrames);
          sample.copyTo(plane, { planeIndex: i, format: "f32-planar" });
          return plane;
        });
        const ready = push(planes);
        const length = ready[0]!.length;
        if (!length) return null;
        const data = new Float32Array(length * numberOfChannels);
        ready.forEach((plane, i) => data.set(plane, i * length));
        const timestamp = written / sampleRate;
        written += length;
        return new lib.AudioSample({
          data,
          format: "f32-planar",
          numberOfChannels,
          sampleRate,
          timestamp,
        });
      };
    }
  }

  const conversion = await lib.Conversion.init({
    input,
    output,
    tracks: "primary",
    trim: { start: recipe.start, end: recipe.end },
    video,
    audio,
    // Leave location, device and author details behind.
    tags: {},
    showWarnings: false,
  });
  const lost = conversion.discardedTracks.filter(
    (entry) => entry.reason !== "discarded_by_user",
  );
  if (!conversion.isValid || lost.some((entry) => entry.track.type === "video"))
    throw new Error(
      soundOnly
        ? "This browser cannot save this sound. Try WAV."
        : "This browser cannot write this format. Try the other one.",
    );
  if (lost.some((entry) => entry.track.type === "audio"))
    notes.push("This browser could not convert the sound, so it was left out.");

  conversion.onProgress = (value) => job.onProgress(value);
  const stop = () => void conversion.cancel();
  job.signal.addEventListener("abort", stop, { once: true });
  try {
    if (job.signal.aborted) throw new ExportCancelled();
    await conversion.execute();
  } catch (cause) {
    if (job.signal.aborted || cause instanceof lib.ConversionCanceledError)
      throw new ExportCancelled();
    throw cause;
  } finally {
    job.signal.removeEventListener("abort", stop);
  }
  const type = {
    webm: "video/webm",
    mov: "video/quicktime",
    wav: "audio/wav",
    m4a: "audio/mp4",
  }[recipe.format as string];
  return {
    blob: new Blob([target.buffer!], { type: type ?? "video/mp4" }),
    extension: recipe.format,
    width: redraw ? frame.width : source.width,
    height: redraw ? frame.height : source.height,
    durationSec: plan.durationSec,
    notes,
  };
}

/** Renders the recipe from the original file in one pass. */
export async function exportVideo(
  file: File,
  source: VideoSource,
  recipe: VideoRecipe,
  job: Job,
): Promise<VideoResult> {
  if (!(recipe.end - recipe.start >= 0.05))
    throw new Error("Choose a longer part of the video.");
  if (recipe.format === "gif" || recipe.format === "png")
    return withInput(file, (input, lib) =>
      exportFrames(input, lib, source, recipe, job),
    );
  const convert = (settings: VideoRecipe, scale: number) =>
    withInput(file, (input, lib) =>
      convertOnce(input, lib, source, settings, job, scale),
    );
  if (recipe.format === "wav" || recipe.format === "m4a") {
    if (!source.hasAudio) throw new Error("This video has no sound to save.");
    return convert({ ...recipe, target: 0 }, 1);
  }
  let result = await convert(recipe, 1);
  if (recipe.target > 0) {
    // Encoders treat a bitrate as a wish. Two more tries, then be honest.
    let scale = 1;
    for (let i = 0; i < 2 && result.blob.size > recipe.target; i += 1) {
      scale *= (recipe.target / result.blob.size) * 0.93;
      const next = await convert(recipe, scale);
      if (next.blob.size < result.blob.size) result = next;
    }
    if (result.blob.size > recipe.target)
      result.notes.unshift(
        "The target was out of reach. This is the smallest result. Trim it to go lower.",
      );
  }
  return result;
}
