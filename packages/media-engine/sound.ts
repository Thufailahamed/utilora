/**
 * The sound studio's engine: one recipe, one ordered pass over PCM.
 *
 * Pure and platform-neutral. The browser runs it in a worker; tests run it in
 * Node. Samples are Float32 in −1…1, one array per channel.
 */

import { createTimeStretcher } from "./edit.ts";

export type Sound = { sampleRate: number; channels: Float32Array[] };

export const SOUND_TONES = [
  "none",
  "voice",
  "bass",
  "bright",
  "warm",
  "phone",
  "door",
] as const;
export type SoundTone = (typeof SOUND_TONES)[number];
export type SoundSides = "keep" | "mono" | "left" | "right" | "center";
export type SoundFormat = "m4a" | "ogg" | "wav";

export type SoundRecipe = {
  /** The selection, in seconds of the original. */
  start: number;
  end: number;
  /** True removes the selection and keeps the rest. */
  cut: boolean;
  /** Longest pause to leave, in seconds. 0 leaves silence alone. */
  pause: number;
  /** Loudness target in LUFS. 0 leaves the level to `gain`. */
  loudness: number;
  gain: number;
  /** Noise reduction: 0 off, 1 light, 2 medium, 3 strong. */
  clean: number;
  tone: SoundTone;
  speed: number;
  semitones: number;
  fadeIn: number;
  fadeOut: number;
  sides: SoundSides;
  reverse: boolean;
  repeat: number;
  format: SoundFormat;
  /** Bitrate for M4A and Ogg. */
  kbps: number;
};

export const defaultSoundRecipe = (durationSec: number): SoundRecipe => ({
  start: 0,
  end: durationSec,
  cut: false,
  pause: 0,
  loudness: 0,
  gain: 0,
  clean: 0,
  tone: "none",
  speed: 1,
  semitones: 0,
  fadeIn: 0,
  fadeOut: 0,
  sides: "keep",
  reverse: false,
  repeat: 1,
  format: "m4a",
  kbps: 192,
});

/** Kept parts of the original, in seconds and in order. */
export type Segment = readonly [from: number, to: number];

export type SoundResult = {
  sound: Sound;
  segments: Segment[];
  /** Integrated loudness of the result, or −Infinity for silence. */
  loudness: number;
  peakDb: number;
};

/** Most samples one result may hold, over all channels. */
export const MAX_SOUND_SAMPLES = 120_000_000;

const db = (value: number) => 10 ** (value / 20);
export const soundLength = (sound: Sound) => sound.channels[0]?.length ?? 0;
export const soundSeconds = (sound: Sound) =>
  soundLength(sound) / sound.sampleRate;

/* --------------------------------- filters -------------------------------- */

type Biquad = [b0: number, b1: number, b2: number, a1: number, a2: number];
type FilterKind = "low" | "high" | "peak" | "low-shelf" | "high-shelf";

/** Audio EQ Cookbook filters, already divided by a0. */
function biquad(
  kind: FilterKind,
  rate: number,
  hz: number,
  gain = 0,
  q = Math.SQRT1_2,
): Biquad {
  const w = (2 * Math.PI * Math.min(hz, rate * 0.45)) / rate;
  const cos = Math.cos(w);
  const alpha = Math.sin(w) / (2 * q);
  const a = 10 ** (gain / 40);
  const root = 2 * Math.sqrt(a) * alpha;
  let raw: number[];
  if (kind === "low")
    raw = [
      (1 - cos) / 2,
      1 - cos,
      (1 - cos) / 2,
      1 + alpha,
      -2 * cos,
      1 - alpha,
    ];
  else if (kind === "high")
    raw = [
      (1 + cos) / 2,
      -1 - cos,
      (1 + cos) / 2,
      1 + alpha,
      -2 * cos,
      1 - alpha,
    ];
  else if (kind === "peak")
    raw = [
      1 + alpha * a,
      -2 * cos,
      1 - alpha * a,
      1 + alpha / a,
      -2 * cos,
      1 - alpha / a,
    ];
  else {
    const s = kind === "low-shelf" ? 1 : -1;
    raw = [
      a * (a + 1 - s * (a - 1) * cos + root),
      s * 2 * a * (a - 1 - s * (a + 1) * cos),
      a * (a + 1 - s * (a - 1) * cos - root),
      a + 1 + s * (a - 1) * cos + root,
      s * -2 * (a - 1 + s * (a + 1) * cos),
      a + 1 + s * (a - 1) * cos - root,
    ];
  }
  const a0 = raw[3]!;
  return [raw[0]! / a0, raw[1]! / a0, raw[2]! / a0, raw[4]! / a0, raw[5]! / a0];
}

function filterInPlace(data: Float32Array, [b0, b1, b2, a1, a2]: Biquad) {
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let i = 0; i < data.length; i += 1) {
    const x = data[i]!;
    const y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    data[i] = y;
  }
}

type Band = [kind: FilterKind, hz: number, gain?: number, q?: number];
const TONE_BANDS: Record<SoundTone, Band[]> = {
  none: [],
  voice: [
    ["high", 85],
    ["peak", 260, -3, 1],
    ["peak", 3200, 4, 0.9],
    ["high-shelf", 9000, 2],
  ],
  bass: [["low-shelf", 120, 8]],
  bright: [["high-shelf", 5500, 7]],
  warm: [
    ["low-shelf", 220, 3.5],
    ["high-shelf", 4500, -6],
  ],
  phone: [
    ["high", 420],
    ["high", 420],
    ["low", 3000],
    ["low", 3000],
    ["peak", 1700, 6, 1.2],
  ],
  door: [
    ["low", 330],
    ["low", 330],
    ["low-shelf", 110, 5],
  ],
};

/* -------------------------------- loudness -------------------------------- */

/** The K-weighting filters exactly as the standard derives them. */
function weighting(rate: number): [Biquad, Biquad] {
  const part = (hz: number, q: number) => {
    const k = Math.tan((Math.PI * hz) / rate);
    const a0 = 1 + k / q + k * k;
    return {
      k,
      a0,
      a1: (2 * (k * k - 1)) / a0,
      a2: (1 - k / q + k * k) / a0,
    };
  };
  const q = 0.7071752369554196;
  const { k, a0, a1, a2 } = part(1681.974450955533, q);
  const high = db(3.999843853973347);
  const band = high ** 0.4996667741545416;
  const low = part(38.13547087602444, 0.5003270373238773);
  return [
    [
      (high + (band * k) / q + k * k) / a0,
      (2 * (k * k - high)) / a0,
      (high - (band * k) / q + k * k) / a0,
      a1,
      a2,
    ],
    [1, -2, 1, low.a1, low.a2],
  ];
}

/** Integrated loudness after ITU-R BS.1770-4, for mono and stereo. */
export function measureLoudness(sound: Sound): number {
  const { sampleRate } = sound;
  const size = Math.round(sampleRate * 0.1);
  const length = soundLength(sound);
  const steps = Math.floor(length / size);
  if (!length) return -Infinity;
  const power = new Float64Array(Math.max(1, steps));
  const [shelf, cut] = weighting(sampleRate);
  let whole = 0;
  for (const channel of sound.channels) {
    const data = channel.slice();
    filterInPlace(data, shelf);
    filterInPlace(data, cut);
    for (let i = 0; i < length; i += 1) {
      const square = data[i]! * data[i]!;
      whole += square;
      const at = Math.floor(i / size);
      if (at < steps) power[at]! += square;
    }
  }
  const level = (mean: number) => -0.691 + 10 * Math.log10(mean);
  // Blocks are 400 ms long and start every 100 ms.
  const blocks: number[] = [];
  for (let i = 0; i + 4 <= steps; i += 1)
    blocks.push(
      (power[i]! + power[i + 1]! + power[i + 2]! + power[i + 3]!) / (4 * size),
    );
  if (!blocks.length) return whole > 0 ? level(whole / length) : -Infinity;
  const mean = (list: number[]) =>
    list.reduce((sum, value) => sum + value, 0) / list.length;
  const heard = blocks.filter((block) => block > 0 && level(block) > -70);
  if (!heard.length) return -Infinity;
  const gate = level(mean(heard)) - 10;
  return level(mean(heard.filter((block) => level(block) > gate)));
}

function peakOf(sound: Sound): number {
  let peak = 0;
  for (const channel of sound.channels)
    for (let i = 0; i < channel.length; i += 1) {
      const value = Math.abs(channel[i]!);
      if (value > peak) peak = value;
    }
  return peak;
}

function gainInPlace(sound: Sound, factor: number) {
  for (const channel of sound.channels)
    for (let i = 0; i < channel.length; i += 1) channel[i]! *= factor;
}

/** Look-ahead limiter: turns peaks down smoothly instead of clipping them. */
function limitInPlace(sound: Sound, ceiling: number) {
  if (peakOf(sound) <= ceiling) return;
  const length = soundLength(sound);
  const reach = Math.max(8, Math.round(sound.sampleRate * 0.005));
  const need = new Float32Array(length).fill(1);
  for (const channel of sound.channels)
    for (let i = 0; i < length; i += 1) {
      const value = Math.abs(channel[i]!);
      if (value > ceiling) need[i] = Math.min(need[i]!, ceiling / value);
    }
  // The lowest gain needed within reach of each sample.
  const lowest = new Float32Array(length);
  const queue = new Int32Array(length);
  let head = 0;
  let tail = 0;
  for (let i = 0; i < length + reach; i += 1) {
    if (i < length) {
      while (tail > head && need[queue[tail - 1]!]! >= need[i]!) tail -= 1;
      queue[tail] = i;
      tail += 1;
    }
    const at = i - reach;
    if (at < 0) continue;
    while (queue[head]! < at - reach) head += 1;
    lowest[at] = need[queue[head]!]!;
  }
  // Its moving average never rises above what any sample needs.
  const span = 2 * reach + 1;
  let sum = 0;
  const value = (i: number) => (i >= 0 && i < length ? lowest[i]! : 1);
  for (let i = -reach; i <= reach; i += 1) sum += value(i);
  for (let i = 0; i < length; i += 1) {
    const gain = Math.min(sum / span, need[i]!);
    for (const channel of sound.channels) channel[i]! *= gain;
    sum += value(i + reach + 1) - value(i - reach);
  }
}

/* ------------------------------ noise reduction --------------------------- */

const CLEAN = [
  { over: 0, floor: 1 },
  { over: 1.6, floor: db(-10) },
  { over: 3.2, floor: db(-18) },
  { over: 5, floor: db(-30) },
];

function createFft(size: number) {
  const cos = new Float64Array(size / 2);
  const sin = new Float64Array(size / 2);
  for (let i = 0; i < size / 2; i += 1) {
    cos[i] = Math.cos((2 * Math.PI * i) / size);
    sin[i] = -Math.sin((2 * Math.PI * i) / size);
  }
  const swap = new Uint32Array(size);
  for (let i = 1; i < size; i += 1)
    swap[i] = (swap[i >> 1]! >> 1) | (i & 1 ? size >> 1 : 0);
  return (re: Float64Array, im: Float64Array) => {
    for (let i = 0; i < size; i += 1) {
      const j = swap[i]!;
      if (j <= i) continue;
      const r = re[i]!;
      const m = im[i]!;
      re[i] = re[j]!;
      im[i] = im[j]!;
      re[j] = r;
      im[j] = m;
    }
    for (let half = 1; half < size; half *= 2) {
      const step = size / (2 * half);
      for (let start = 0; start < size; start += 2 * half)
        for (let k = 0; k < half; k += 1) {
          const a = start + k;
          const b = a + half;
          const c = cos[k * step]!;
          const s = sin[k * step]!;
          const r = re[b]! * c - im[b]! * s;
          const m = re[b]! * s + im[b]! * c;
          re[b] = re[a]! - r;
          im[b] = im[a]! - m;
          re[a]! += r;
          im[a]! += m;
        }
    }
  };
}

/**
 * Spectral noise reduction. The noise is learned from the quietest moments,
 * then each frequency that does not rise above it is turned down.
 * Both channels get the same gains, so the stereo image stays put.
 */
export function reduceNoise(sound: Sound, strength: number): Sound {
  const setting = CLEAN[Math.min(3, Math.max(0, Math.round(strength)))]!;
  if (!setting.over) return sound;
  const { over, floor } = setting;
  const size = sound.sampleRate >= 32_000 ? 2048 : 1024;
  const hop = size / 4;
  const half = size / 2;
  const length = soundLength(sound);
  const left = sound.channels[0]!;
  const right = sound.channels[1] ?? null;
  const frames = Math.ceil(length / hop) + 3;
  const window = Float64Array.from(
    { length: size },
    (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / size),
  );
  const fft = createFft(size);
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  // A stereo pair travels through one transform as its two halves.
  const analyse = (frame: number) => {
    const from = (frame - 3) * hop;
    for (let i = 0; i < size; i += 1) {
      const at = from + i;
      const inside = at >= 0 && at < length;
      re[i] = inside ? left[at]! * window[i]! : 0;
      im[i] = inside && right ? right[at]! * window[i]! : 0;
    }
    fft(re, im);
  };
  const power = (bin: number) => {
    const mirror = (size - bin) % size;
    return (
      re[bin]! * re[bin]! +
      im[bin]! * im[bin]! +
      re[mirror]! * re[mirror]! +
      im[mirror]! * im[mirror]!
    );
  };

  const energy: [number, number][] = [];
  for (let frame = 3; (frame - 3) * hop + size <= length; frame += 1) {
    let sum = 0;
    const from = (frame - 3) * hop;
    for (let i = 0; i < size; i += 4)
      sum += left[from + i]! ** 2 + (right ? right[from + i]! ** 2 : 0);
    // Digital silence says nothing about the room.
    if (sum > 1e-9) energy.push([sum, frame]);
  }
  if (energy.length < 4) return sound;
  energy.sort((a, b) => a[0] - b[0]);
  const quiet = energy.slice(
    0,
    Math.min(240, Math.max(3, Math.floor(energy.length * 0.08))),
  );
  const noise = new Float64Array(half + 1);
  for (const [, frame] of quiet) {
    analyse(frame);
    for (let bin = 0; bin <= half; bin += 1)
      noise[bin]! += power(bin) / quiet.length;
  }

  const channels = sound.channels.map(() => new Float32Array(length));
  const held = new Float64Array(half + 1).fill(floor);
  const wanted = new Float64Array(half + 1);
  // Four squared Hann windows overlap to 1.5; the inverse transform adds size.
  const scale = 1 / (1.5 * size);
  for (let frame = 0; frame < frames; frame += 1) {
    analyse(frame);
    for (let bin = 0; bin <= half; bin += 1) {
      const kept = 1 - (over * noise[bin]!) / (power(bin) + 1e-20);
      wanted[bin] = Math.max(floor, Math.sqrt(Math.max(0, kept)));
    }
    for (let bin = 0; bin <= half; bin += 1) {
      const near =
        (wanted[Math.max(0, bin - 1)]! +
          2 * wanted[bin]! +
          wanted[Math.min(half, bin + 1)]!) /
        4;
      // Open at once, close slowly: that hides most of the chirping.
      held[bin] = near > held[bin]! ? near : held[bin]! * 0.7 + near * 0.3;
      re[bin]! *= held[bin]!;
      im[bin]! *= held[bin]!;
      if (bin > 0 && bin < half) {
        re[size - bin]! *= held[bin]!;
        im[size - bin]! *= held[bin]!;
      }
    }
    // Swapping the parts turns the forward transform into the inverse.
    fft(im, re);
    const from = (frame - 3) * hop;
    for (let i = 0; i < size; i += 1) {
      const at = from + i;
      if (at < 0 || at >= length) continue;
      channels[0]![at]! += re[i]! * window[i]! * scale;
      if (right) channels[1]![at]! += im[i]! * window[i]! * scale;
    }
  }
  return { sampleRate: sound.sampleRate, channels };
}

/* ----------------------------- cuts and silence --------------------------- */

/** Finds pauses in the kept parts and leaves at most `pause` seconds of each. */
export function trimPauses(
  sound: Sound,
  segments: readonly Segment[],
  pause: number,
): Segment[] {
  const { sampleRate, channels } = sound;
  const block = Math.max(1, Math.round(sampleRate * 0.01));
  const levels: number[] = [];
  const spans: { from: number; to: number; level: number }[][] = segments.map(
    ([from, to]) => {
      const list = [];
      const last = Math.min(soundLength(sound), Math.round(to * sampleRate));
      for (let at = Math.round(from * sampleRate); at < last; at += block) {
        const stop = Math.min(last, at + block);
        let sum = 0;
        for (const channel of channels)
          for (let i = at; i < stop; i += 1) sum += channel[i]! ** 2;
        const level = Math.sqrt(sum / ((stop - at) * channels.length));
        levels.push(level);
        list.push({ from: at, to: stop, level });
      }
      return list;
    },
  );
  if (!levels.length) return [...segments];
  levels.sort((a, b) => a - b);
  const rank = (part: number) => levels[Math.floor(levels.length * part)]!;
  const loud = rank(0.95);
  // Quiet is relative: 32 dB under the loud parts, and never above −30 dB.
  let limit = Math.min(db(-30), Math.max(db(-75), loud * db(-32)));
  // Pauses with room noise in them are louder than that, but they are steady:
  // the quietest blocks all sit at one level. That level is the noise.
  const floor = rank(0.05);
  if (rank(0.1) < rank(0.02) * db(1.5) && floor < loud * db(-18))
    limit = Math.max(limit, Math.min(floor * db(5), loud * db(-18)));
  const room = (pause * sampleRate) / 2;
  const kept: Segment[] = [];
  spans.forEach((list) => {
    if (!list.length) return;
    const first = list[0]!.from;
    const last = list[list.length - 1]!.to;
    let from = first;
    let i = 0;
    while (i < list.length) {
      if (list[i]!.level >= limit) {
        i += 1;
        continue;
      }
      const gapStart = i;
      while (i < list.length && list[i]!.level < limit) i += 1;
      const start = list[gapStart]!.from;
      const end = list[i - 1]!.to;
      const opens = gapStart === 0;
      const closes = i === list.length;
      if (end - start <= room * 2) continue;
      const stop = opens ? start : start + room;
      if (stop > from) kept.push([from / sampleRate, stop / sampleRate]);
      from = closes ? last : end - room;
    }
    if (last > from) kept.push([from / sampleRate, last / sampleRate]);
  });
  return kept;
}

/** Copies the kept parts into one piece, with a short crossfade at each join. */
function gather(sound: Sound, segments: readonly Segment[]): Sound {
  const { sampleRate } = sound;
  const length = soundLength(sound);
  const spans = segments.map(([from, to]) => [
    Math.max(0, Math.round(from * sampleRate)),
    Math.min(length, Math.round(to * sampleRate)),
  ]) as [number, number][];
  const total = spans.reduce((sum, [from, to]) => sum + to - from, 0);
  const soft = Math.round(sampleRate * 0.004);
  return {
    sampleRate,
    channels: sound.channels.map((channel) => {
      const out = new Float32Array(total);
      let at = 0;
      spans.forEach(([from, to], index) => {
        out.set(channel.subarray(from, to), at);
        const ramp = Math.min(soft, (to - from) >> 1);
        for (let i = 0; i < ramp; i += 1) {
          const gain = i / ramp;
          if (index > 0) out[at + i]! *= gain;
          if (index < spans.length - 1) out[at + to - from - 1 - i]! *= gain;
        }
        at += to - from;
      });
      return out;
    }),
  };
}

/* ----------------------------- speed and pitch ---------------------------- */

const TAPS = 16;
const PHASES = 512;

/** Reads a channel `step` input samples per output sample, band limited. */
function resampleChannel(
  input: Float32Array,
  step: number,
  length: number,
): Float32Array {
  const cutoff = Math.min(1, 1 / step) * 0.94;
  const table = new Float32Array((PHASES + 1) * TAPS);
  for (let phase = 0; phase <= PHASES; phase += 1) {
    let sum = 0;
    for (let tap = 0; tap < TAPS; tap += 1) {
      const x = tap - TAPS / 2 + 1 - phase / PHASES;
      const angle = Math.PI * x * cutoff;
      const value =
        (angle === 0 ? 1 : Math.sin(angle) / angle) *
        (0.5 + 0.5 * Math.cos((2 * Math.PI * x) / (TAPS + 1)));
      table[phase * TAPS + tap] = value;
      sum += value;
    }
    for (let tap = 0; tap < TAPS; tap += 1) table[phase * TAPS + tap]! /= sum;
  }
  const out = new Float32Array(length);
  for (let i = 0; i < length; i += 1) {
    const at = i * step;
    const base = Math.floor(at);
    const row = Math.round((at - base) * PHASES) * TAPS;
    let value = 0;
    for (let tap = 0; tap < TAPS; tap += 1) {
      const from = base + tap - TAPS / 2 + 1;
      if (from >= 0 && from < input.length)
        value += input[from]! * table[row + tap]!;
    }
    out[i] = value;
  }
  return out;
}

function stretch(sound: Sound, speed: number): Sound {
  if (Math.abs(speed - 1) < 1e-6) return sound;
  if (speed < 0.25 || speed > 4) {
    const half = Math.sqrt(speed);
    return stretch(stretch(sound, half), speed / half);
  }
  const { sampleRate, channels } = sound;
  const length = soundLength(sound);
  const wanted = Math.max(1, Math.round(length / speed));
  const out = channels.map(() => new Float32Array(wanted));
  const push = createTimeStretcher({
    channels: channels.length,
    sampleRate,
    speed,
  });
  const chunk = sampleRate;
  // Silence after the end flushes what the stretcher still holds.
  const tail = Math.ceil(sampleRate * 0.1 * Math.max(1, speed));
  let written = 0;
  for (let at = 0; at < length + tail && written < wanted; at += chunk) {
    const ready = push(
      channels.map((channel) => {
        const piece = new Float32Array(Math.min(chunk, length + tail - at));
        if (at < length) piece.set(channel.subarray(at, at + piece.length));
        return piece;
      }),
    );
    const size = Math.min(ready[0]!.length, wanted - written);
    ready.forEach((piece, i) => out[i]!.set(piece.subarray(0, size), written));
    written += size;
  }
  return { sampleRate, channels: out };
}

/** Changes length and pitch independently. */
export function changeTempo(
  sound: Sound,
  speed: number,
  semitones: number,
): Sound {
  const ratio = 2 ** (semitones / 12);
  const wanted = Math.max(1, Math.round(soundLength(sound) / speed));
  const stretched = stretch(sound, speed / ratio);
  if (semitones === 0) return stretched;
  return {
    sampleRate: sound.sampleRate,
    channels: stretched.channels.map((channel) =>
      resampleChannel(channel, ratio, wanted),
    ),
  };
}

/* --------------------------------- the pass ------------------------------- */

function pickSides({ sampleRate, channels }: Sound, sides: SoundSides): Sound {
  const [left, right] = channels;
  if (!right || sides === "keep") return { sampleRate, channels };
  if (sides === "left") return { sampleRate, channels: [left!] };
  if (sides === "right") return { sampleRate, channels: [right] };
  const sign = sides === "center" ? -1 : 1;
  const out = new Float32Array(left!.length);
  for (let i = 0; i < out.length; i += 1)
    out[i] = (left![i]! + sign * right[i]!) / 2;
  return { sampleRate, channels: [out] };
}

/** The parts the selection keeps, before any pause is shortened. */
export function selectedParts(
  recipe: Pick<SoundRecipe, "start" | "end" | "cut">,
  durationSec: number,
): Segment[] {
  const start = Math.max(0, Math.min(recipe.start, durationSec));
  const end = Math.max(start, Math.min(recipe.end, durationSec));
  const parts: Segment[] = recipe.cut
    ? [
        [0, start],
        [end, durationSec],
      ]
    : [[start, end]];
  return parts.filter(([from, to]) => to - from > 0.001);
}

/** Applies a recipe. `cleaned` skips noise reduction that is already done. */
export function processSound(
  source: Sound,
  recipe: SoundRecipe,
  cleaned?: Sound,
): SoundResult {
  let sound = pickSides(
    cleaned ?? reduceNoise(source, recipe.clean),
    recipe.sides,
  );
  let segments = selectedParts(recipe, soundSeconds(source));
  if (recipe.pause > 0) segments = trimPauses(sound, segments, recipe.pause);
  const kept = segments.reduce((sum, [from, to]) => sum + to - from, 0);
  if (kept < 0.02)
    throw new Error("Nothing is left to play. Keep a longer part.");
  const repeat = Math.max(1, Math.round(recipe.repeat));
  const samples =
    (kept / recipe.speed) * repeat * sound.sampleRate * sound.channels.length;
  if (samples > MAX_SOUND_SAMPLES)
    throw new Error("The result would be too long. Repeat it fewer times.");

  // From here on the arrays are our own, so later steps edit them in place.
  sound = gather(sound, segments);
  for (const [kind, hz, gain, q] of TONE_BANDS[recipe.tone]) {
    const filter = biquad(kind, sound.sampleRate, hz, gain, q);
    for (const channel of sound.channels) filterInPlace(channel, filter);
  }
  if (recipe.speed !== 1 || recipe.semitones !== 0)
    sound = changeTempo(sound, recipe.speed, recipe.semitones);
  if (recipe.reverse) for (const channel of sound.channels) channel.reverse();

  const ceiling = db(-1);
  if (recipe.loudness < 0) {
    // Limiting lowers loudness a little, so aim again.
    for (let round = 0; round < 4; round += 1) {
      const now = measureLoudness(sound);
      if (!Number.isFinite(now)) break;
      const step = recipe.loudness - now;
      if (round > 0 && step < 0.3) break;
      gainInPlace(sound, db(Math.min(round ? 4 : 40, step)));
      limitInPlace(sound, ceiling);
    }
  } else if (recipe.gain !== 0) gainInPlace(sound, db(recipe.gain));
  // Filters and gain can push peaks past full scale.
  if (peakOf(sound) > 1) limitInPlace(sound, ceiling);

  const length = soundLength(sound);
  const seconds = length / sound.sampleRate;
  const fadeIn = Math.min(recipe.fadeIn, seconds) * sound.sampleRate;
  const fadeOut = Math.min(recipe.fadeOut, seconds) * sound.sampleRate;
  for (const channel of sound.channels) {
    for (let i = 0; i < fadeIn; i += 1)
      channel[i]! *= Math.sin((i / fadeIn) * (Math.PI / 2)) ** 2;
    for (let i = 0; i < fadeOut; i += 1)
      channel[length - 1 - i]! *= Math.sin((i / fadeOut) * (Math.PI / 2)) ** 2;
  }
  const loudness = measureLoudness(sound);
  if (repeat > 1)
    sound = {
      sampleRate: sound.sampleRate,
      channels: sound.channels.map((channel) => {
        const out = new Float32Array(length * repeat);
        for (let i = 0; i < repeat; i += 1) out.set(channel, i * length);
        return out;
      }),
    };
  return { sound, segments, loudness, peakDb: 20 * Math.log10(peakOf(sound)) };
}

/* -------------------------------- positions ------------------------------- */

type Course = Pick<SoundRecipe, "speed" | "reverse" | "repeat">;

const keptSeconds = (segments: readonly Segment[]) =>
  segments.reduce((sum, [from, to]) => sum + to - from, 0);

/** Where in the original a moment of the result comes from. */
export function toSourceTime(
  seconds: number,
  segments: readonly Segment[],
  recipe: Course,
): number {
  const kept = keptSeconds(segments);
  const once = kept / recipe.speed;
  if (!segments.length || once <= 0) return 0;
  let at = Math.max(0, seconds);
  at = at >= once * recipe.repeat ? once : at % once;
  if (recipe.reverse) at = once - at;
  at *= recipe.speed;
  for (const [from, to] of segments) {
    if (at <= to - from) return from + at;
    at -= to - from;
  }
  return segments[segments.length - 1]![1];
}

/** The first moment of the result that plays this part of the original. */
export function toResultTime(
  seconds: number,
  segments: readonly Segment[],
  recipe: Course,
): number {
  let at = 0;
  for (const [from, to] of segments) {
    if (seconds < from) break;
    at += Math.min(seconds, to) - from;
    if (seconds <= to) break;
  }
  const once = keptSeconds(segments) / recipe.speed;
  const place = at / recipe.speed;
  return recipe.reverse ? once - place : place;
}

/** Highest level in each slice of the sound, 0 to 1. */
export function soundPeaks(sound: Sound, buckets: number): Float32Array {
  const peaks = new Float32Array(buckets);
  const length = soundLength(sound);
  for (const channel of sound.channels)
    for (let bucket = 0; bucket < buckets; bucket += 1) {
      const to = Math.floor(((bucket + 1) * length) / buckets);
      for (let i = Math.floor((bucket * length) / buckets); i < to; i += 1) {
        const value = Math.abs(channel[i]!);
        if (value > peaks[bucket]!) peaks[bucket] = value;
      }
    }
  return peaks;
}
