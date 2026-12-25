/**
 * PCM audio codec and digital signal processing.
 *
 * Everything here is pure and works in Node and the browser. WAV is the
 * canonical intermediate: browsers decode other formats with Web Audio and
 * hand the PCM to these functions; Node reads WAV directly.
 *
 * No function claims AI enhancement. Noise reduction is a documented spectral
 * gate, not a restoration miracle.
 */

import { changeTempo } from "./sound.ts";

export type PcmAudio = {
  sampleRate: number;
  /** One Float32Array per channel, samples in −1…1. */
  channels: Float32Array[];
  length: number;
};

export type WavInfo = {
  format: "wav";
  sampleRate: number;
  channelCount: number;
  bitsPerSample: number;
  float: boolean;
  frames: number;
  durationSec: number;
};

const MAX_SECONDS = 60 * 60; // one hour of decoded audio per operation

function clampSample(value: number): number {
  return value > 1 ? 1 : value < -1 ? -1 : value;
}

function assertAudio(audio: PcmAudio): void {
  if (!(audio.sampleRate > 0) || audio.channels.length === 0)
    throw new Error("Audio has no samples.");
  if (audio.channels.length > 8)
    throw new Error("At most 8 channels are supported.");
  for (const channel of audio.channels)
    if (channel.length !== audio.length)
      throw new Error("Every channel must have the same length.");
  if (audio.length / audio.sampleRate > MAX_SECONDS)
    throw new Error(
      "Audio longer than one hour is not supported by this operation.",
    );
}

function makeAudio(sampleRate: number, channels: Float32Array[]): PcmAudio {
  return {
    sampleRate,
    channels,
    length: channels[0]?.length ?? 0,
  };
}

/* --------------------------------- WAV codec -------------------------------- */

export function decodeWav(input: Uint8Array): PcmAudio & WavInfo {
  const bytes = input;
  if (bytes.length < 44)
    throw new Error("This file is too short to be a WAV file.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tag = (offset: number) =>
    String.fromCharCode(
      bytes[offset]!,
      bytes[offset + 1]!,
      bytes[offset + 2]!,
      bytes[offset + 3]!,
    );
  if (tag(0) !== "RIFF" || tag(8) !== "WAVE")
    throw new Error("This is not a WAV file (missing RIFF/WAVE header).");
  let offset = 12;
  let fmt: {
    audioFormat: number;
    channels: number;
    sampleRate: number;
    bits: number;
  } | null = null;
  let dataOffset = -1;
  let dataSize = 0;
  while (offset + 8 <= bytes.length) {
    const id = tag(offset);
    const size = view.getUint32(offset + 4, true);
    const body = offset + 8;
    if (id === "fmt ") {
      if (size < 16) throw new Error("The WAV format chunk is incomplete.");
      fmt = {
        audioFormat: view.getUint16(body, true),
        channels: view.getUint16(body + 2, true),
        sampleRate: view.getUint32(body + 4, true),
        bits: view.getUint16(body + 14, true),
      };
      if (fmt.audioFormat === 0xfffe && size >= 26) {
        // WAVE_FORMAT_EXTENSIBLE: the real format is the first two bytes of the GUID.
        fmt.audioFormat = view.getUint16(body + 24, true);
      }
    } else if (id === "data") {
      dataOffset = body;
      dataSize = Math.min(size, bytes.length - body);
      break;
    }
    offset = body + size + (size % 2);
  }
  if (!fmt || dataOffset < 0)
    throw new Error("The WAV file is missing its format or data chunk.");
  const { audioFormat, channels, sampleRate, bits } = fmt;
  if (!(channels >= 1 && channels <= 8))
    throw new Error("Unsupported WAV channel count.");
  if (!(sampleRate >= 1000 && sampleRate <= 384_000))
    throw new Error("Unsupported WAV sample rate.");
  const float = audioFormat === 3;
  if (!float && audioFormat !== 1)
    throw new Error("Only PCM or 32-bit float WAV files are supported.");
  if (![8, 16, 24, 32].includes(bits))
    throw new Error("Unsupported WAV bit depth.");
  const bytesPerSample = bits / 8;
  const blockAlign = bytesPerSample * channels;
  const frames = Math.floor(dataSize / blockAlign);
  const out: Float32Array[] = Array.from(
    { length: channels },
    () => new Float32Array(frames),
  );
  for (let frame = 0; frame < frames; frame += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const at = dataOffset + frame * blockAlign + channel * bytesPerSample;
      let value: number;
      if (float) value = view.getFloat32(at, true);
      else if (bits === 8) value = (view.getUint8(at) - 128) / 128;
      else if (bits === 16) value = view.getInt16(at, true) / 32768;
      else if (bits === 24) {
        const raw =
          view.getUint8(at) |
          (view.getUint8(at + 1) << 8) |
          (view.getUint8(at + 2) << 16);
        value = (raw & 0x800000 ? raw - 0x1000000 : raw) / 8388608;
      } else value = view.getInt32(at, true) / 2147483648;
      out[channel]![frame] = value;
    }
  }
  const durationSec = frames / sampleRate;
  if (durationSec > MAX_SECONDS)
    throw new Error("Audio longer than one hour is not supported.");
  return {
    ...makeAudio(sampleRate, out),
    format: "wav",
    channelCount: channels,
    bitsPerSample: bits,
    float,
    frames,
    durationSec,
  };
}

export function encodeWav(
  audio: PcmAudio,
  options: { bitsPerSample?: 16 | 24 | 32; float?: boolean } = {},
): Uint8Array {
  assertAudio(audio);
  const bits = options.bitsPerSample ?? 16;
  const float = options.float ?? false;
  if (![16, 24, 32].includes(bits))
    throw new Error("WAV output supports 16, 24 or 32-bit.");
  if (float && bits !== 32) throw new Error("Float WAV output must be 32-bit.");
  const channels = audio.channels.length;
  const bytesPerSample = bits / 8;
  const dataSize = audio.length * channels * bytesPerSample;
  const output = new Uint8Array(44 + dataSize);
  const view = new DataView(output.buffer);
  const tag = (offset: number, text: string) => {
    for (let index = 0; index < 4; index += 1)
      output[offset + index] = text.charCodeAt(index);
  };
  tag(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  tag(8, "WAVE");
  tag(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, float ? 3 : 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, audio.sampleRate, true);
  view.setUint32(28, audio.sampleRate * channels * bytesPerSample, true);
  view.setUint16(32, channels * bytesPerSample, true);
  view.setUint16(34, bits, true);
  tag(36, "data");
  view.setUint32(40, dataSize, true);
  let offset = 44;
  for (let frame = 0; frame < audio.length; frame += 1) {
    for (let channel = 0; channel < channels; channel += 1) {
      const sample = clampSample(audio.channels[channel]![frame]!);
      if (float) view.setFloat32(offset, sample, true);
      else if (bits === 16)
        view.setInt16(offset, Math.round(sample * 32767), true);
      else if (bits === 24) {
        const value = Math.round(sample * 8388607);
        view.setUint8(offset, value & 0xff);
        view.setUint8(offset + 1, (value >> 8) & 0xff);
        view.setUint8(offset + 2, (value >> 16) & 0xff);
      } else view.setInt32(offset, Math.round(sample * 2147483647), true);
      offset += bytesPerSample;
    }
  }
  return output;
}

/* ---------------------------------- basics ---------------------------------- */

export function trimAudio(
  audio: PcmAudio,
  startSec: number,
  endSec?: number,
): PcmAudio {
  assertAudio(audio);
  const duration = audio.length / audio.sampleRate;
  const start = Math.max(0, startSec);
  const end = Math.min(duration, endSec ?? duration);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start)
    throw new Error("Choose a valid range inside the audio.");
  const from = Math.floor(start * audio.sampleRate);
  const to = Math.min(audio.length, Math.floor(end * audio.sampleRate));
  return makeAudio(
    audio.sampleRate,
    audio.channels.map((channel) => channel.slice(from, to)),
  );
}

export function concatAudio(
  list: readonly PcmAudio[],
  crossfadeSec = 0,
): PcmAudio {
  if (list.length === 0) throw new Error("Add at least one audio file.");
  const sampleRate = list[0]!.sampleRate;
  for (const audio of list) {
    assertAudio(audio);
    if (audio.sampleRate !== sampleRate)
      throw new Error("All audio must share one sample rate.");
    if (audio.channels.length !== list[0]!.channels.length)
      throw new Error("All audio must share the same channel count.");
  }
  const channels = list[0]!.channels.length;
  const fade = Math.max(0, Math.min(crossfadeSec, 10)) * sampleRate;
  const total =
    list.reduce((sum, audio) => sum + audio.length, 0) -
    fade * (list.length - 1);
  const out = Array.from(
    { length: channels },
    () => new Float32Array(Math.max(0, Math.round(total))),
  );
  let cursor = 0;
  list.forEach((audio, index) => {
    const start = index === 0 ? 0 : Math.round(cursor - fade);
    for (let channel = 0; channel < channels; channel += 1) {
      const source = audio.channels[channel]!;
      const target = out[channel]!;
      for (let frame = 0; frame < source.length; frame += 1) {
        const at = start + frame;
        if (at < 0 || at >= target.length) continue;
        let gain = 1;
        if (fade > 0 && index > 0 && frame < fade) gain = frame / fade;
        if (
          fade > 0 &&
          index < list.length - 1 &&
          frame >= source.length - fade
        )
          gain = Math.min(gain, (source.length - frame) / fade);
        target[at] = clampSample(target[at]! + source[frame]! * gain);
      }
    }
    cursor += audio.length - fade;
  });
  return makeAudio(sampleRate, out);
}

export function mixdown(tracks: readonly PcmAudio[]): PcmAudio {
  return concatAudio(tracks);
}

/** Normalize to a common channel count by duplicating or averaging. */
export function matchChannels(audio: PcmAudio, channels: number): PcmAudio {
  assertAudio(audio);
  if (channels === audio.channels.length) return audio;
  if (channels === 1) return toMono(audio);
  if (channels === 2 && audio.channels.length === 1) return toStereo(audio);
  throw new Error("Only mono and stereo are supported.");
}

export function toMono(audio: PcmAudio): PcmAudio {
  assertAudio(audio);
  const out = new Float32Array(audio.length);
  for (const channel of audio.channels)
    for (let frame = 0; frame < audio.length; frame += 1)
      out[frame] = (out[frame] ?? 0) + channel[frame]! / audio.channels.length;
  return makeAudio(audio.sampleRate, [out]);
}

export function toStereo(audio: PcmAudio): PcmAudio {
  assertAudio(audio);
  if (audio.channels.length === 2) return audio;
  if (audio.channels.length > 2)
    throw new Error("Use channel splitting for more than two channels.");
  const source = audio.channels[0]!;
  return makeAudio(audio.sampleRate, [source.slice(), source.slice()]);
}

export function splitChannels(audio: PcmAudio): PcmAudio[] {
  assertAudio(audio);
  return audio.channels.map((channel) =>
    makeAudio(audio.sampleRate, [channel.slice()]),
  );
}

/* -------------------------------- resampling -------------------------------- */

/** Windowed-sinc resampler with a sinc kernel of `radius` lobes. */
export function resample(audio: PcmAudio, targetRate: number): PcmAudio {
  assertAudio(audio);
  if (!(targetRate >= 1000 && targetRate <= 384_000))
    throw new Error("Choose a sample rate between 1,000 and 384,000 Hz.");
  if (targetRate === audio.sampleRate) return audio;
  const ratio = targetRate / audio.sampleRate;
  const outLength = Math.max(1, Math.round(audio.length * ratio));
  const radius = 8;
  const cutoff = Math.min(1, ratio) * 0.95;
  const channels = audio.channels.map((source) => {
    const out = new Float32Array(outLength);
    for (let frame = 0; frame < outLength; frame += 1) {
      const position = frame / ratio;
      const center = Math.floor(position);
      let value = 0;
      let weight = 0;
      for (let tap = center - radius + 1; tap <= center + radius; tap += 1) {
        if (tap < 0 || tap >= source.length) continue;
        const x = (position - tap) * cutoff;
        const sinc = x === 0 ? 1 : Math.sin(Math.PI * x) / (Math.PI * x);
        const window =
          0.5 + 0.5 * Math.cos((Math.PI * (position - tap)) / radius);
        const coefficient = sinc * window;
        value += source[tap]! * coefficient;
        weight += coefficient;
      }
      out[frame] = weight !== 0 ? clampSample(value / weight) : 0;
    }
    return out;
  });
  return makeAudio(targetRate, channels);
}

/** Speed change by resampling: playback gets faster and the pitch rises. */
export function changeSpeed(audio: PcmAudio, factor: number): PcmAudio {
  if (!(factor >= 0.25 && factor <= 4))
    throw new Error("Speed must be 0.25×–4×.");
  // Fewer samples at the same rate: shorter and higher, as with tape.
  const squeezed = resample(audio, audio.sampleRate / factor);
  return makeAudio(audio.sampleRate, squeezed.channels);
}

/**
 * Pitch shift in semitones with duration preserved, using overlap-add grains.
 * A documented granular method, not a studio-grade phase vocoder.
 */
export function changePitch(audio: PcmAudio, semitones: number): PcmAudio {
  assertAudio(audio);
  if (!(semitones >= -12 && semitones <= 12))
    throw new Error("Pitch shift must be −12 to +12 semitones.");
  if (semitones === 0) return audio;
  const { sampleRate, channels } = changeTempo(audio, 1, semitones);
  return makeAudio(sampleRate, channels);
}

export function reverseAudio(audio: PcmAudio): PcmAudio {
  assertAudio(audio);
  return makeAudio(
    audio.sampleRate,
    audio.channels.map((channel) => channel.slice().reverse()),
  );
}

export function loopAudio(
  audio: PcmAudio,
  times: number,
  crossfadeSec = 0,
): PcmAudio {
  const count = Math.round(times);
  if (count < 2 || count > 50) throw new Error("Loop between 2 and 50 times.");
  return concatAudio(
    Array.from({ length: count }, () => audio),
    crossfadeSec,
  );
}

/* --------------------------------- dynamics --------------------------------- */

export function applyGain(audio: PcmAudio, db: number): PcmAudio {
  assertAudio(audio);
  if (!Number.isFinite(db)) throw new Error("Gain must be a number.");
  const factor = 10 ** (db / 20);
  return makeAudio(
    audio.sampleRate,
    audio.channels.map((channel) => {
      const out = new Float32Array(channel.length);
      for (let frame = 0; frame < channel.length; frame += 1)
        out[frame] = clampSample(channel[frame]! * factor);
      return out;
    }),
  );
}

export function peakDb(audio: PcmAudio): number {
  let peak = 0;
  for (const channel of audio.channels)
    for (const sample of channel) peak = Math.max(peak, Math.abs(sample));
  return peak > 0 ? 20 * Math.log10(peak) : -Infinity;
}

export function rmsDb(audio: PcmAudio): number {
  let sum = 0;
  let count = 0;
  for (const channel of audio.channels)
    for (const sample of channel) {
      sum += sample * sample;
      count += 1;
    }
  const rms = count > 0 ? Math.sqrt(sum / count) : 0;
  return rms > 0 ? 20 * Math.log10(rms) : -Infinity;
}

export function normalizePeak(audio: PcmAudio, targetDb = -1): PcmAudio {
  if (!(targetDb <= 0 && targetDb >= -60))
    throw new Error("Target peak must be −60 to 0 dB.");
  const current = peakDb(audio);
  if (!Number.isFinite(current)) return audio;
  return applyGain(audio, targetDb - current);
}

export function normalizeRms(audio: PcmAudio, targetDb = -18): PcmAudio {
  if (!(targetDb <= 0 && targetDb >= -60))
    throw new Error("Target level must be −60 to 0 dB.");
  const current = rmsDb(audio);
  if (!Number.isFinite(current)) return audio;
  return applyGain(audio, targetDb - current);
}

export function limiter(audio: PcmAudio, ceilingDb = -1): PcmAudio {
  assertAudio(audio);
  const ceiling = 10 ** (ceilingDb / 20);
  if (!(ceiling > 0 && ceiling <= 1))
    throw new Error("Limiter ceiling must be −60 to 0 dB.");
  return makeAudio(
    audio.sampleRate,
    audio.channels.map((channel) => {
      const out = new Float32Array(channel.length);
      for (let frame = 0; frame < channel.length; frame += 1) {
        const sample = channel[frame]!;
        out[frame] =
          Math.abs(sample) <= ceiling
            ? sample
            : Math.tanh(sample / ceiling) * ceiling;
      }
      return out;
    }),
  );
}

export type CompressorOptions = {
  thresholdDb: number;
  ratio: number;
  attackMs: number;
  releaseMs: number;
  makeupDb?: number;
};

/**
 * Feed-forward compressor with an envelope follower.
 * Gain above the threshold is reduced by `ratio`.
 */
export function compressor(
  audio: PcmAudio,
  options: CompressorOptions,
): PcmAudio {
  assertAudio(audio);
  const { thresholdDb, ratio, attackMs, releaseMs } = options;
  if (!(ratio >= 1 && ratio <= 20)) throw new Error("Ratio must be 1–20.");
  if (!(attackMs >= 0.1 && attackMs <= 500))
    throw new Error("Attack must be 0.1–500 ms.");
  if (!(releaseMs >= 1 && releaseMs <= 2000))
    throw new Error("Release must be 1–2,000 ms.");
  const makeup = options.makeupDb ?? 0;
  const threshold = 10 ** (thresholdDb / 20);
  const attack = Math.exp(-1 / ((audio.sampleRate * attackMs) / 1000));
  const release = Math.exp(-1 / ((audio.sampleRate * releaseMs) / 1000));
  const channels = audio.channels.map((channel) => {
    const out = new Float32Array(channel.length);
    let envelope = 0;
    for (let frame = 0; frame < channel.length; frame += 1) {
      const level = Math.abs(channel[frame]!);
      envelope =
        level > envelope
          ? attack * envelope + (1 - attack) * level
          : release * envelope + (1 - release) * level;
      let gain = 1;
      if (envelope > threshold) {
        const overDb = 20 * Math.log10(envelope / threshold);
        const reducedDb = overDb - overDb / ratio;
        gain = 10 ** (-reducedDb / 20);
      }
      out[frame] = clampSample(channel[frame]! * gain * 10 ** (makeup / 20));
    }
    return out;
  });
  return makeAudio(audio.sampleRate, channels);
}

/* ---------------------------------- EQ ------------------------------------- */

type Biquad = { b0: number; b1: number; b2: number; a1: number; a2: number };

function peaking(
  freq: number,
  gainDb: number,
  q: number,
  sampleRate: number,
): Biquad {
  const A = 10 ** (gainDb / 40);
  const omega = (2 * Math.PI * freq) / sampleRate;
  const alpha = Math.sin(omega) / (2 * q);
  const b0 = 1 + alpha * A;
  const b1 = -2 * Math.cos(omega);
  const b2 = 1 - alpha * A;
  const a0 = 1 + alpha / A;
  const a1 = -2 * Math.cos(omega);
  const a2 = 1 - alpha / A;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

function lowShelf(freq: number, gainDb: number, sampleRate: number): Biquad {
  const A = 10 ** (gainDb / 40);
  const omega = (2 * Math.PI * freq) / sampleRate;
  const alpha = Math.sin(omega) / Math.SQRT2;
  const cos = Math.cos(omega);
  const twoSqrtAAlpha = 2 * Math.sqrt(A) * alpha;
  const b0 = A * (A + 1 - (A - 1) * cos + twoSqrtAAlpha);
  const b1 = 2 * A * (A - 1 - (A + 1) * cos);
  const b2 = A * (A + 1 - (A - 1) * cos - twoSqrtAAlpha);
  const a0 = A + 1 + (A - 1) * cos + twoSqrtAAlpha;
  const a1 = -2 * (A - 1 + (A + 1) * cos);
  const a2 = A + 1 + (A - 1) * cos - twoSqrtAAlpha;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

function highShelf(freq: number, gainDb: number, sampleRate: number): Biquad {
  const A = 10 ** (gainDb / 40);
  const omega = (2 * Math.PI * freq) / sampleRate;
  const alpha = Math.sin(omega) / Math.SQRT2;
  const cos = Math.cos(omega);
  const twoSqrtAAlpha = 2 * Math.sqrt(A) * alpha;
  const b0 = A * (A + 1 + (A - 1) * cos + twoSqrtAAlpha);
  const b1 = -2 * A * (A - 1 + (A + 1) * cos);
  const b2 = A * (A + 1 + (A - 1) * cos - twoSqrtAAlpha);
  const a0 = A + 1 - (A - 1) * cos + twoSqrtAAlpha;
  const a1 = 2 * (A - 1 - (A + 1) * cos);
  const a2 = A + 1 - (A - 1) * cos - twoSqrtAAlpha;
  return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
}

function applyBiquad(channel: Float32Array, filter: Biquad): Float32Array {
  const out = new Float32Array(channel.length);
  let x1 = 0;
  let x2 = 0;
  let y1 = 0;
  let y2 = 0;
  for (let frame = 0; frame < channel.length; frame += 1) {
    const x = channel[frame]!;
    const y =
      filter.b0 * x +
      filter.b1 * x1 +
      filter.b2 * x2 -
      filter.a1 * y1 -
      filter.a2 * y2;
    x2 = x1;
    x1 = x;
    y2 = y1;
    y1 = y;
    out[frame] = clampSample(y);
  }
  return out;
}

export type EqBand = {
  type: "low-shelf" | "high-shelf" | "peaking";
  frequency: number;
  gainDb: number;
  q?: number;
};

export function equalizer(audio: PcmAudio, bands: readonly EqBand[]): PcmAudio {
  assertAudio(audio);
  if (bands.length === 0) throw new Error("Add at least one EQ band.");
  if (bands.length > 8) throw new Error("At most 8 EQ bands are supported.");
  for (const band of bands) {
    if (!(band.frequency >= 20 && band.frequency <= audio.sampleRate / 2))
      throw new Error(`Band ${band.frequency} Hz is outside 20 Hz–Nyquist.`);
    if (!(band.gainDb >= -24 && band.gainDb <= 24))
      throw new Error("EQ gain must be −24 to +24 dB.");
  }
  const filters = bands.map((band) =>
    band.type === "peaking"
      ? peaking(band.frequency, band.gainDb, band.q ?? 1, audio.sampleRate)
      : band.type === "low-shelf"
        ? lowShelf(band.frequency, band.gainDb, audio.sampleRate)
        : highShelf(band.frequency, band.gainDb, audio.sampleRate),
  );
  return makeAudio(
    audio.sampleRate,
    audio.channels.map((channel) =>
      filters.reduce((data, filter) => applyBiquad(data, filter), channel),
    ),
  );
}

/* -------------------------------- fades ------------------------------------ */

export function fadeAudio(
  audio: PcmAudio,
  fadeInSec: number,
  fadeOutSec: number,
): PcmAudio {
  assertAudio(audio);
  if (fadeInSec < 0 || fadeOutSec < 0)
    throw new Error("Fades must not be negative.");
  const duration = audio.length / audio.sampleRate;
  if (fadeInSec + fadeOutSec > duration)
    throw new Error("The fades are longer than the audio.");
  const fadeIn = Math.round(fadeInSec * audio.sampleRate);
  const fadeOut = Math.round(fadeOutSec * audio.sampleRate);
  return makeAudio(
    audio.sampleRate,
    audio.channels.map((channel) => {
      const out = channel.slice();
      for (let frame = 0; frame < fadeIn; frame += 1)
        out[frame] = out[frame]! * (frame / fadeIn);
      for (let frame = 0; frame < fadeOut; frame += 1) {
        const index = channel.length - 1 - frame;
        if (index >= 0) out[index] = out[index]! * (frame / fadeOut);
      }
      return out;
    }),
  );
}

/* --------------------------------- noise ----------------------------------- */

/** Gate: samples below the threshold are attenuated, with smooth attack/release. */
export function noiseGate(
  audio: PcmAudio,
  options: {
    thresholdDb: number;
    attackMs?: number;
    releaseMs?: number;
    floorDb?: number;
  },
): PcmAudio {
  assertAudio(audio);
  const { thresholdDb } = options;
  if (!(thresholdDb >= -80 && thresholdDb <= 0))
    throw new Error("Gate threshold must be −80 to 0 dB.");
  const attack = Math.exp(
    -1 / ((audio.sampleRate * (options.attackMs ?? 5)) / 1000),
  );
  const release = Math.exp(
    -1 / ((audio.sampleRate * (options.releaseMs ?? 120)) / 1000),
  );
  const threshold = 10 ** (thresholdDb / 20);
  const floor = 10 ** ((options.floorDb ?? -60) / 20);
  return makeAudio(
    audio.sampleRate,
    audio.channels.map((channel) => {
      const out = new Float32Array(channel.length);
      let envelope = 0;
      for (let frame = 0; frame < channel.length; frame += 1) {
        const level = Math.abs(channel[frame]!);
        envelope =
          level > envelope
            ? attack * envelope + (1 - attack) * level
            : release * envelope + (1 - release) * level;
        const open = envelope >= threshold;
        const gain = open ? 1 : floor;
        out[frame] = clampSample(channel[frame]! * gain);
      }
      return out;
    }),
  );
}

/** In-place radix-2 FFT. Arrays must have a power-of-two length. */
export function fft(re: Float64Array, im: Float64Array): void {
  const n = re.length;
  if (n !== im.length || (n & (n - 1)) !== 0)
    throw new Error("FFT needs power-of-two arrays of equal length.");
  for (let i = 1, j = 0; i < n; i += 1) {
    let bit = n >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j]!, re[i]!];
      [im[i], im[j]] = [im[j]!, im[i]!];
    }
  }
  for (let size = 2; size <= n; size <<= 1) {
    const half = size >> 1;
    const angle = (-2 * Math.PI) / size;
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < half; k += 1) {
        const cos = Math.cos(angle * k);
        const sin = Math.sin(angle * k);
        const even = start + k;
        const odd = even + half;
        const tre = re[odd]! * cos - im[odd]! * sin;
        const tim = re[odd]! * sin + im[odd]! * cos;
        re[odd] = re[even]! - tre;
        im[odd] = im[even]! - tim;
        re[even] = re[even]! + tre;
        im[even] = im[even]! + tim;
      }
    }
  }
}

export function hannWindow(size: number): Float64Array {
  const window = new Float64Array(size);
  for (let index = 0; index < size; index += 1)
    window[index] = 0.5 - 0.5 * Math.cos((2 * Math.PI * index) / size);
  return window;
}

/** Magnitude spectrum (dB) of one window, for analysis displays. */
export function spectrum(
  audio: PcmAudio,
  options: { fftSize?: number; atSec?: number } = {},
): { frequencies: number[]; magnitudesDb: number[] } {
  assertAudio(audio);
  const size = options.fftSize ?? 1024;
  if ((size & (size - 1)) !== 0 || size < 64 || size > 16384)
    throw new Error("FFT size must be a power of two from 64 to 16,384.");
  const start = Math.max(
    0,
    Math.min(
      audio.length - size,
      Math.floor((options.atSec ?? 0) * audio.sampleRate),
    ),
  );
  const mono = toMono(audio).channels[0]!;
  const re = new Float64Array(size);
  const im = new Float64Array(size);
  const window = hannWindow(size);
  for (let index = 0; index < size; index += 1)
    re[index] = (mono[start + index] ?? 0) * window[index]!;
  fft(re, im);
  const half = size / 2;
  const frequencies: number[] = [];
  const magnitudesDb: number[] = [];
  for (let bin = 0; bin < half; bin += 1) {
    const magnitude = Math.hypot(re[bin]!, im[bin]!) / size;
    frequencies.push((bin * audio.sampleRate) / size);
    magnitudesDb.push(
      magnitude > 0 ? Math.round(20 * Math.log10(magnitude) * 100) / 100 : -120,
    );
  }
  return { frequencies, magnitudesDb };
}

/**
 * Spectral-gate noise reduction.
 * The noise floor is estimated from the quietest STFT frames, then subtracted
 * with over-subtraction and a floor. It reduces steady noise; it cannot restore
 * clipped or heavily damaged recordings.
 */
export function noiseReduction(
  audio: PcmAudio,
  options: { strength?: number; floorDb?: number } = {},
): PcmAudio {
  assertAudio(audio);
  const strength = options.strength ?? 1.5;
  if (!(strength >= 0.5 && strength <= 4))
    throw new Error("Strength must be 0.5–4.");
  const floor = 10 ** ((options.floorDb ?? -18) / 20);
  const size = 1024;
  const hop = size / 2;
  // Applied twice, so the square root: overlapping halves then add up to one.
  const window = hannWindow(size).map(Math.sqrt);
  return makeAudio(
    audio.sampleRate,
    audio.channels.map((channel) => {
      // 1. Estimate the noise magnitude per bin from the quietest frames.
      const frames = Math.max(1, Math.ceil(channel.length / hop));
      const magnitudes: Float64Array[] = [];
      for (let frame = 0; frame < frames; frame += 1) {
        const re = new Float64Array(size);
        const im = new Float64Array(size);
        for (let index = 0; index < size; index += 1)
          re[index] = (channel[frame * hop + index] ?? 0) * window[index]!;
        fft(re, im);
        const mag = new Float64Array(size / 2);
        for (let bin = 0; bin < size / 2; bin += 1)
          mag[bin] = Math.hypot(re[bin]!, im[bin]!);
        magnitudes.push(mag);
      }
      const energy = magnitudes.map((mag) =>
        mag.reduce((sum, value) => sum + value, 0),
      );
      const sorted = [...energy].sort((a, b) => a - b);
      const quietLimit =
        sorted[Math.max(0, Math.floor(sorted.length * 0.2) - 1)] ?? 0;
      const noise = new Float64Array(size / 2);
      let quietFrames = 0;
      magnitudes.forEach((mag, index) => {
        if (energy[index]! > quietLimit) return;
        quietFrames += 1;
        for (let bin = 0; bin < size / 2; bin += 1)
          noise[bin] = (noise[bin] ?? 0) + mag[bin]!;
      });
      for (let bin = 0; bin < size / 2; bin += 1)
        noise[bin] = quietFrames > 0 ? noise[bin]! / quietFrames : 0;

      // 2. Subtract the floor and resynthesize with overlap-add.
      const out = new Float32Array(channel.length);
      for (let frame = 0; frame < frames; frame += 1) {
        const re = new Float64Array(size);
        const im = new Float64Array(size);
        for (let index = 0; index < size; index += 1)
          re[index] = (channel[frame * hop + index] ?? 0) * window[index]!;
        fft(re, im);
        for (let bin = 0; bin < size / 2; bin += 1) {
          const mag = Math.hypot(re[bin]!, im[bin]!);
          const clean = Math.max(mag - noise[bin]! * strength, mag * floor);
          const scale = mag > 0 ? clean / mag : 0;
          re[bin]! *= scale;
          im[bin]! *= scale;
          if (bin > 0) {
            re[size - bin]! *= scale;
            im[size - bin]! *= scale;
          }
        }
        // Inverse FFT via conjugation.
        for (let index = 0; index < size; index += 1) im[index] = -im[index]!;
        fft(re, im);
        for (let index = 0; index < size; index += 1) {
          const at = frame * hop + index;
          if (at >= out.length) break;
          out[at] = clampSample(
            out[at]! + (re[index]! / size) * window[index]!,
          );
        }
      }
      return out;
    }),
  );
}

/** Remove quiet regions, keeping padding around the loud parts. */
export function removeSilence(
  audio: PcmAudio,
  options: {
    thresholdDb?: number;
    minSilenceSec?: number;
    paddingSec?: number;
  } = {},
): { audio: PcmAudio; removedSec: number } {
  assertAudio(audio);
  const threshold = 10 ** ((options.thresholdDb ?? -45) / 20);
  const minSilence = Math.max(0.05, options.minSilenceSec ?? 0.4);
  const padding = Math.max(0, options.paddingSec ?? 0.1);
  const mono = toMono(audio).channels[0]!;
  const block = Math.max(1, Math.round(audio.sampleRate * 0.02));
  const loudBlocks: boolean[] = [];
  for (let start = 0; start < mono.length; start += block) {
    let peak = 0;
    for (
      let index = start;
      index < Math.min(mono.length, start + block);
      index += 1
    )
      peak = Math.max(peak, Math.abs(mono[index]!));
    loudBlocks.push(peak >= threshold);
  }
  const keep: [number, number][] = [];
  let runStart = -1;
  for (let index = 0; index <= loudBlocks.length; index += 1) {
    const loud = index < loudBlocks.length && loudBlocks[index]!;
    if (loud && runStart < 0) runStart = index;
    if (!loud && runStart >= 0) {
      keep.push([runStart * block, index * block]);
      runStart = -1;
    }
  }
  const minimum = minSilence * audio.sampleRate;
  const merged: [number, number][] = [];
  for (const range of keep) {
    const padded: [number, number] = [
      Math.max(0, range[0] - padding * audio.sampleRate),
      Math.min(mono.length, range[1] + padding * audio.sampleRate),
    ];
    const previous = merged[merged.length - 1];
    if (previous && padded[0] - previous[1] < minimum) previous[1] = padded[1];
    else merged.push(padded);
  }
  if (merged.length === 0)
    throw new Error("Everything is below the silence threshold; lower it.");
  const channels = audio.channels.map((channel) => {
    const pieces = merged.map(([start, end]) => channel.slice(start, end));
    const total = pieces.reduce((sum, piece) => sum + piece.length, 0);
    const out = new Float32Array(total);
    let offset = 0;
    for (const piece of pieces) {
      out.set(piece, offset);
      offset += piece.length;
    }
    return out;
  });
  const result = makeAudio(audio.sampleRate, channels);
  return {
    audio: result,
    removedSec:
      Math.round(((audio.length - result.length) / audio.sampleRate) * 100) /
      100,
  };
}

/* ---------------------------------- analysis -------------------------------- */

export function waveformPeaks(audio: PcmAudio, buckets = 200): number[] {
  assertAudio(audio);
  const count = Math.max(10, Math.min(2000, Math.round(buckets)));
  const mono = toMono(audio).channels[0]!;
  const size = Math.max(1, Math.floor(mono.length / count));
  const peaks: number[] = [];
  for (let bucket = 0; bucket < count; bucket += 1) {
    let peak = 0;
    for (
      let index = bucket * size;
      index < Math.min(mono.length, (bucket + 1) * size);
      index += 1
    )
      peak = Math.max(peak, Math.abs(mono[index]!));
    peaks.push(Math.round(peak * 1000) / 1000);
  }
  return peaks;
}

export function audioStats(audio: PcmAudio): {
  peakDb: number;
  rmsDb: number;
  dcOffset: number;
  clippedSamples: number;
  durationSec: number;
  estimatedSnrDb: number;
} {
  assertAudio(audio);
  const mono = toMono(audio).channels[0]!;
  let sum = 0;
  let clipped = 0;
  let activeSum = 0;
  let activeCount = 0;
  let quietSum = 0;
  let quietCount = 0;
  let peak = 0;
  for (const sample of mono) peak = Math.max(peak, Math.abs(sample));
  const quietThreshold = Math.max(0.001, peak * 0.1);
  for (const sample of mono) {
    sum += sample;
    if (Math.abs(sample) >= 0.999) clipped += 1;
    if (Math.abs(sample) > quietThreshold) {
      activeSum += sample * sample;
      activeCount += 1;
    } else {
      quietSum += sample * sample;
      quietCount += 1;
    }
  }
  const activeRms = activeCount > 0 ? Math.sqrt(activeSum / activeCount) : 0;
  const quietRms = quietCount > 0 ? Math.sqrt(quietSum / quietCount) : 0;
  const snr =
    activeRms > 0 && quietRms > 0
      ? 20 * Math.log10(activeRms / quietRms)
      : activeRms > 0
        ? 60
        : 0;
  return {
    peakDb: Math.round(peakDb(audio) * 100) / 100,
    rmsDb: Math.round(rmsDb(audio) * 100) / 100,
    dcOffset: Math.round((sum / Math.max(1, mono.length)) * 10000) / 10000,
    clippedSamples: clipped,
    durationSec: Math.round((audio.length / audio.sampleRate) * 1000) / 1000,
    estimatedSnrDb: Math.round(snr * 100) / 100,
  };
}

/* --------------------------------- generators ------------------------------- */

export const TONE_WAVEFORMS = [
  "sine",
  "square",
  "triangle",
  "sawtooth",
] as const;

export function generateTone(options: {
  frequency: number;
  seconds: number;
  sampleRate?: number;
  waveform?: (typeof TONE_WAVEFORMS)[number];
  amplitudeDb?: number;
  fadeSec?: number;
}): PcmAudio {
  const { frequency, seconds } = options;
  const sampleRate = options.sampleRate ?? 44100;
  const waveform = options.waveform ?? "sine";
  const amplitude = 10 ** ((options.amplitudeDb ?? -6) / 20);
  if (!(frequency >= 20 && frequency <= 20_000))
    throw new Error("Frequency must be 20–20,000 Hz.");
  if (!(seconds > 0 && seconds <= 60))
    throw new Error("Tone length must be 0–60 seconds.");
  if (!(amplitude > 0 && amplitude <= 1))
    throw new Error("Amplitude must be −60 to 0 dB.");
  const length = Math.round(seconds * sampleRate);
  const channel = new Float32Array(length);
  const fade = Math.min(
    length / 2,
    Math.round((options.fadeSec ?? 0.01) * sampleRate),
  );
  for (let index = 0; index < length; index += 1) {
    const phase = (index * frequency) / sampleRate;
    const fraction = phase - Math.floor(phase);
    const value =
      waveform === "sine"
        ? Math.sin(2 * Math.PI * fraction)
        : waveform === "square"
          ? fraction < 0.5
            ? 1
            : -1
          : waveform === "triangle"
            ? 1 - 4 * Math.abs(fraction - 0.5)
            : 2 * fraction - 1;
    const envelope =
      fade > 0 ? Math.min(1, index / fade, (length - index) / fade) : 1;
    channel[index] = value * amplitude * envelope;
  }
  return makeAudio(sampleRate, [channel]);
}
