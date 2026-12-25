/**
 * Browser sound work: open, render, play and export. Decoding and encoding use
 * the browser's own codecs through Mediabunny, which loads on demand. Edits run
 * in a worker. Everything stays on this device.
 */
import type {
  Sound,
  SoundFormat,
  SoundRecipe,
  SoundResult,
} from "@utilora/media-engine/sound";
import type { SoundWork } from "@/workers/sound.worker";

export const MAX_SOUND_BYTES = 500 * 1024 * 1024;
/** Longer stereo is folded to mono; longer mono is refused. */
const STEREO_SECONDS = 20 * 60;
const MONO_SECONDS = 40 * 60;

const library = () => import("mediabunny");
type Library = Awaited<ReturnType<typeof library>>;

export type OpenedSound = {
  sound: Sound;
  seconds: number;
  sizeBytes: number;
  /** Container or codec name, for the title bar. */
  kind: string;
  /** Set when long stereo was folded to mono to save memory. */
  folded: boolean;
};

function assertLength(seconds: number) {
  if (!(seconds > 0.05)) throw new Error("This sound is too short to edit.");
  if (seconds > MONO_SECONDS)
    throw new Error(
      "This recording is over 40 minutes. Split it first, for example with the audio splitter.",
    );
}

/** Two channels at most, at 44.1 or 48 kHz, which every encoder accepts. */
async function settle(sound: Sound): Promise<Sound> {
  const { sampleRate, channels } = sound;
  const plain = sampleRate === 48_000 || sampleRate === 44_100;
  if (plain && channels.length <= 2) return sound;
  const rate = plain ? sampleRate : 48_000;
  const length = channels[0]!.length;
  const count = Math.min(2, channels.length);
  const context = new OfflineAudioContext(
    count,
    Math.max(1, Math.round((length * rate) / sampleRate)),
    rate,
  );
  const node = context.createBufferSource();
  node.buffer = toBuffer(sound);
  node.connect(context.destination);
  node.start();
  return fromBuffer(await context.startRendering());
}

export function toBuffer({ sampleRate, channels }: Sound): AudioBuffer {
  const buffer = new AudioBuffer({
    length: Math.max(1, channels[0]!.length),
    numberOfChannels: channels.length,
    sampleRate,
  });
  channels.forEach((channel, i) =>
    buffer.copyToChannel(channel as Float32Array<ArrayBuffer>, i),
  );
  return buffer;
}

const fromBuffer = (buffer: AudioBuffer): Sound => ({
  sampleRate: buffer.sampleRate,
  channels: Array.from({ length: buffer.numberOfChannels }, (_, i) =>
    buffer.getChannelData(i).slice(),
  ),
});

function fold(sound: Sound): Sound {
  if (sound.channels.length < 2) return sound;
  const [out, ...rest] = sound.channels.map((channel) => channel);
  for (let i = 0; i < out!.length; i += 1) {
    let sum = out![i]!;
    for (const channel of rest) sum += channel[i]!;
    out![i] = sum / sound.channels.length;
  }
  return { sampleRate: sound.sampleRate, channels: [out!] };
}

export async function openSound(
  file: File,
  signal: AbortSignal,
): Promise<OpenedSound> {
  if (!file.size) throw new Error("This file is empty.");
  if (file.size > MAX_SOUND_BYTES)
    throw new Error("This file is over 500 MB. Try a shorter or smaller one.");
  const lib = await library();
  const input = new lib.Input({
    source: new lib.BlobSource(file),
    formats: lib.ALL_FORMATS,
  });
  let kind = "";
  let sound: Sound | null = null;
  let folded = false;
  try {
    if (await input.canRead()) {
      const track = await input.getPrimaryAudioTrack();
      if (!track) throw new Error("This file has no sound in it.");
      kind = (await input.getFormat()).name;
      const seconds = await track.computeDuration();
      assertLength(seconds);
      if (typeof AudioDecoder !== "undefined" && (await track.canDecode())) {
        const read = await decode(lib, track, seconds, signal);
        sound = read.sound;
        folded = read.folded;
      }
    }
  } finally {
    input.dispose();
  }
  if (!sound) {
    // Older browsers without WebCodecs still decode whole files.
    const buffer = await new OfflineAudioContext(2, 1, 48_000)
      .decodeAudioData(await file.arrayBuffer())
      .catch(() => {
        throw new Error(
          "This is not a sound this browser can read. Try MP3, M4A or WAV.",
        );
      });
    assertLength(buffer.duration);
    sound = fromBuffer(buffer);
    folded = sound.channels.length > 1 && buffer.duration > STEREO_SECONDS;
    if (folded) sound = fold(sound);
  }
  signal.throwIfAborted();
  sound = await settle(sound);
  const seconds = sound.channels[0]!.length / sound.sampleRate;
  assertLength(seconds);
  return { sound, seconds, sizeBytes: file.size, kind, folded };
}

async function decode(
  lib: Library,
  track: import("mediabunny").InputAudioTrack,
  seconds: number,
  signal: AbortSignal,
) {
  const [rate, count] = await Promise.all([
    track.getSampleRate(),
    track.getNumberOfChannels(),
  ]);
  const folded = count > 1 && seconds > STEREO_SECONDS;
  const length = Math.ceil(seconds * rate) + rate;
  let channels = Array.from(
    { length: folded ? 1 : count },
    () => new Float32Array(length),
  );
  let end = 0;
  let first = -1;
  for await (const { buffer, timestamp } of new lib.AudioBufferSink(
    track,
  ).buffers()) {
    signal.throwIfAborted();
    if (first < 0) first = Math.max(0, timestamp);
    const at = Math.round((timestamp - first) * rate);
    const from = Math.max(0, -at);
    const size = Math.min(buffer.length - from, length - Math.max(0, at));
    if (size <= 0) continue;
    const parts = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
      buffer.getChannelData(i).subarray(from, from + size),
    );
    if (folded) {
      const out = channels[0]!;
      for (const part of parts)
        for (let i = 0; i < size; i += 1)
          out[Math.max(0, at) + i]! += part[i]! / parts.length;
    } else
      channels.forEach((channel, i) =>
        channel.set(parts[i] ?? parts[0]!, Math.max(0, at)),
      );
    end = Math.max(end, Math.max(0, at) + size);
  }
  if (!end) throw new Error("No sound could be read from this file.");
  channels = channels.map((channel) => channel.slice(0, end));
  return { sound: { sampleRate: rate, channels }, folded };
}

/** Puts recordings end to end, at the rate of the first. */
export async function joinSounds(sounds: readonly Sound[]): Promise<Sound> {
  if (sounds.length === 1) return sounds[0]!;
  const rate = sounds[0]!.sampleRate;
  const total = sounds.reduce(
    (sum, sound) => sum + sound.channels[0]!.length / sound.sampleRate,
    0,
  );
  const wide = Math.max(...sounds.map((sound) => sound.channels.length));
  const count = total > STEREO_SECONDS ? 1 : wide;
  assertLength(total);
  const context = new OfflineAudioContext(
    count,
    Math.max(1, Math.round(total * rate)),
    rate,
  );
  let at = 0;
  for (const sound of sounds) {
    const node = context.createBufferSource();
    node.buffer = toBuffer(sound);
    node.connect(context.destination);
    node.start(at);
    at += sound.channels[0]!.length / sound.sampleRate;
  }
  return fromBuffer(await context.startRendering());
}

/* --------------------------------- worker --------------------------------- */

export type RenderedSound = Omit<SoundResult, "sound"> & {
  buffer: AudioBuffer;
  peaks: Float32Array;
  recipe: SoundRecipe;
};

type Reply = { id: number; value?: unknown; error?: string };
type Task = SoundWork extends infer T
  ? T extends SoundWork
    ? Omit<T, "id">
    : never
  : never;

/** One worker with one recording. Only the newest render request is answered. */
export function createSoundEngine() {
  const worker = new Worker(
    new URL("../workers/sound.worker.ts", import.meta.url),
    { type: "module", name: "utilora-sound" },
  );
  const open = new Map<
    number,
    { done: (value: unknown) => void; fail: (cause: Error) => void }
  >();
  let next = 0;
  let busy = false;
  let queued: { recipe: SoundRecipe; settle: Settle } | null = null;
  type Settle = {
    done: (value: RenderedSound | null) => void;
    fail: (cause: Error) => void;
  };

  worker.onmessage = ({ data }: MessageEvent<Reply>) => {
    const task = open.get(data.id);
    open.delete(data.id);
    if (data.error) task?.fail(new Error(data.error));
    else task?.done(data.value);
  };
  worker.onerror = () => {
    for (const task of open.values())
      task.fail(new Error("The sound engine stopped. Reload the page."));
    open.clear();
  };

  const ask = <T>(task: Task, transfer: Transferable[] = []) =>
    new Promise<T>((done, fail) => {
      const id = ++next;
      open.set(id, { done: done as (value: unknown) => void, fail });
      worker.postMessage({ id, ...task }, transfer);
    });

  async function run(recipe: SoundRecipe, { done, fail }: Settle) {
    busy = true;
    try {
      const { sound, ...rest } = await ask<
        SoundResult & { peaks: Float32Array }
      >({ type: "render", recipe });
      done({ ...rest, buffer: toBuffer(sound), recipe });
    } catch (cause) {
      fail(cause as Error);
    }
    busy = false;
    const waiting = queued;
    queued = null;
    if (waiting) void run(waiting.recipe, waiting.settle);
  }

  return {
    /** Hands the recording over; the arrays cannot be used here afterwards. */
    load: (sound: Sound) =>
      ask<Float32Array>(
        { type: "load", sound },
        sound.channels.map((channel) => channel.buffer),
      ),
    /** Resolves to null when a newer request took its place. */
    render: (recipe: SoundRecipe) =>
      new Promise<RenderedSound | null>((done, fail) => {
        if (!busy) return void run(recipe, { done, fail });
        queued?.settle.done(null);
        queued = { recipe, settle: { done, fail } };
      }),
    original: async () => toBuffer(await ask<Sound>({ type: "original" })),
    dispose: () => worker.terminate(),
  };
}
export type SoundEngine = ReturnType<typeof createSoundEngine>;

/* --------------------------------- player --------------------------------- */

/** Stops whoever plays now, so two parts of the page never sound at once. */
let yieldPlayback: (() => void) | null = null;

/** Loops one buffer and can swap it for another without a click. */
export function createSoundPlayer(onYield: () => void) {
  const stand = () => {
    offset = position();
    halt();
    onYield();
  };
  let context: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let bins = new Float32Array(1024);
  let node: { source: AudioBufferSourceNode; gain: GainNode } | null = null;
  let buffer: AudioBuffer | null = null;
  let offset = 0;
  let since = 0;

  function halt() {
    if (!node || !context) return;
    const { source, gain } = node;
    node = null;
    gain.gain.setTargetAtTime(0, context.currentTime, 0.006);
    source.stop(context.currentTime + 0.04);
  }

  const position = () => {
    if (!buffer) return 0;
    if (!node || !context) return offset;
    return (
      (offset + Math.max(0, context.currentTime - since)) % buffer.duration
    );
  };

  return {
    position,
    playing: () => node !== null,
    /** Starts, or carries on at another place or in another version. */
    play(next: AudioBuffer, at: number) {
      if (yieldPlayback !== stand) yieldPlayback?.();
      yieldPlayback = stand;
      if (!context) {
        // Play even when an iPhone is switched to silent, as music apps do.
        const session = (
          navigator as Navigator & { audioSession?: { type: string } }
        ).audioSession;
        if (session) session.type = "playback";
        context = new AudioContext();
        analyser = context.createAnalyser();
        analyser.fftSize = 1024;
        bins = new Float32Array(1024);
        analyser.connect(context.destination);
      }
      void context.resume();
      halt();
      buffer = next;
      offset = Math.min(Math.max(0, at), Math.max(0, next.duration - 0.01));
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = next;
      source.loop = true;
      gain.gain.setValueAtTime(0, context.currentTime);
      gain.gain.linearRampToValueAtTime(1, context.currentTime + 0.012);
      source.connect(gain).connect(analyser!);
      since = context.currentTime;
      source.start(since, offset);
      node = { source, gain };
    },
    pause() {
      offset = position();
      halt();
    },
    /** Moves without starting. */
    cue(next: AudioBuffer, at: number) {
      halt();
      buffer = next;
      offset = Math.min(Math.max(0, at), Math.max(0, next.duration - 0.01));
    },
    /** Level right now, 0 to 1. */
    level() {
      if (!node || !analyser) return 0;
      analyser.getFloatTimeDomainData(bins);
      let peak = 0;
      for (const value of bins) peak = Math.max(peak, Math.abs(value));
      return Math.min(1, peak);
    },
    dispose() {
      halt();
      if (yieldPlayback === stand) yieldPlayback = null;
      void context?.close();
      context = null;
    },
  };
}
export type SoundPlayer = ReturnType<typeof createSoundPlayer>;

/* --------------------------------- export --------------------------------- */

export class SoundExportCancelled extends Error {}

const CODECS = { m4a: "aac", ogg: "opus", wav: "pcm-s16" } as const;
const TYPES = { m4a: "audio/mp4", ogg: "audio/ogg", wav: "audio/wav" };

/** Formats this browser can write. WAV always works. */
export async function writableFormats(): Promise<SoundFormat[]> {
  const lib = await library();
  const can = (codec: "aac" | "opus") =>
    lib
      .canEncodeAudio(codec, {
        numberOfChannels: 2,
        sampleRate: 48_000,
        quality: new lib.Quality({ bitrate: 128_000 }),
      })
      .catch(() => false);
  const [aac, opus] = await Promise.all([can("aac"), can("opus")]);
  return [
    ...(aac ? (["m4a"] as const) : []),
    ...(opus ? (["ogg"] as const) : []),
    "wav",
  ];
}

export async function exportSound(
  buffer: AudioBuffer,
  { format, kbps }: Pick<SoundRecipe, "format" | "kbps">,
  job: { signal: AbortSignal; onProgress: (value: number) => void },
): Promise<Blob> {
  const lib = await library();
  const { numberOfChannels, sampleRate, length } = buffer;
  const target = new lib.BufferTarget();
  const output = new lib.Output({
    target,
    format:
      format === "m4a"
        ? new lib.Mp4OutputFormat({ fastStart: "in-memory" })
        : format === "ogg"
          ? new lib.OggOutputFormat()
          : new lib.WavOutputFormat(),
  });
  // One channel needs, and AAC allows, only half of what two do.
  const bitrate = kbps * (numberOfChannels === 1 ? 500 : 1000);
  const source = new lib.AudioSampleSource({
    codec: CODECS[format],
    ...(format !== "wav" && { quality: new lib.Quality({ bitrate }) }),
  });
  output.addAudioTrack(source);
  try {
    await output.start();
    const size = sampleRate;
    for (let at = 0; at < length; at += size) {
      if (job.signal.aborted) throw new SoundExportCancelled();
      const count = Math.min(size, length - at);
      const data = new Float32Array(count * numberOfChannels);
      for (let i = 0; i < numberOfChannels; i += 1)
        data.set(buffer.getChannelData(i).subarray(at, at + count), i * count);
      const sample = new lib.AudioSample({
        data,
        format: "f32-planar",
        numberOfChannels,
        sampleRate,
        timestamp: at / sampleRate,
      });
      await source.add(sample);
      sample.close();
      job.onProgress(Math.min(0.98, (at + count) / length));
      // Lets the page breathe and a cancel get through.
      if ((at / size) % 20 === 19) await new Promise((go) => setTimeout(go));
    }
    await output.finalize();
  } catch (cause) {
    await output.cancel().catch(() => {});
    throw cause;
  }
  if (job.signal.aborted) throw new SoundExportCancelled();
  return new Blob([target.buffer!], { type: TYPES[format] });
}
