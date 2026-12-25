import { describe, expect, it } from "vitest";
import {
  defaultSoundRecipe,
  measureLoudness,
  processSound,
  reduceNoise,
  soundPeaks,
  soundSeconds,
  toResultTime,
  toSourceTime,
  type Sound,
  type SoundRecipe,
} from "../packages/media-engine/sound.ts";

const RATE = 48_000;

function sine(hz: number, seconds: number, level = 0.5): Float32Array {
  return Float32Array.from(
    { length: Math.round(RATE * seconds) },
    (_, i) => level * Math.sin((2 * Math.PI * hz * i) / RATE),
  );
}
function join(...parts: Float32Array[]): Float32Array {
  const out = new Float32Array(parts.reduce((n, part) => n + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}
const mono = (data: Float32Array): Sound => ({
  sampleRate: RATE,
  channels: [data],
});
const run = (sound: Sound, patch: Partial<SoundRecipe>) =>
  processSound(sound, { ...defaultSoundRecipe(soundSeconds(sound)), ...patch });

function pitch(data: Float32Array): number {
  const from = Math.floor(data.length * 0.2);
  const to = Math.floor(data.length * 0.8);
  let count = 0;
  for (let i = from + 1; i < to; i += 1)
    if (data[i - 1]! < 0 && data[i]! >= 0) count += 1;
  return (count * RATE) / (to - from);
}
const rms = (data: Float32Array) =>
  Math.sqrt(data.reduce((sum, value) => sum + value * value, 0) / data.length);

/** Repeatable noise. */
function hiss(seconds: number, level: number) {
  let seed = 7;
  return Float32Array.from({ length: Math.round(RATE * seconds) }, () => {
    seed = (seed * 16807) % 2147483647;
    return level * ((seed / 2147483647) * 2 - 1);
  });
}

describe("sound studio engine", () => {
  it("returns the original untouched when nothing is set", () => {
    const sound = mono(sine(440, 1));
    expect(run(sound, {}).sound.channels[0]).toEqual(sound.channels[0]);
  });

  it("measures loudness as BS.1770 defines it", () => {
    // A 997 Hz sine at −20 dBFS in both channels reads −20 LUFS.
    const data = sine(997, 5, 0.1);
    expect(
      measureLoudness({ sampleRate: RATE, channels: [data, data] }),
    ).toBeCloseTo(-20, 1);
    expect(measureLoudness(mono(new Float32Array(RATE)))).toBe(-Infinity);
  });

  it("reaches a loudness target without clipping", () => {
    const bursts = join(sine(300, 1, 0.02), sine(300, 0.02, 0.3));
    const result = run(mono(join(bursts, bursts, bursts, bursts)), {
      loudness: -16,
    });
    expect(result.loudness).toBeGreaterThan(-17);
    expect(result.loudness).toBeLessThan(-15);
    expect(result.peakDb).toBeLessThanOrEqual(-0.9);
  });

  it("limits a large boost instead of clipping it", () => {
    expect(run(mono(sine(440, 1)), { gain: 20 }).peakDb).toBeLessThan(-0.9);
  });

  it("changes speed without changing pitch", () => {
    for (const speed of [0.5, 1.5, 3]) {
      const { sound } = run(mono(sine(440, 2)), { speed });
      expect(soundSeconds(sound)).toBeCloseTo(2 / speed, 2);
      expect(pitch(sound.channels[0]!) / 440).toBeCloseTo(1, 1);
    }
  });

  it("changes pitch without changing length", () => {
    for (const semitones of [-12, -5, 7, 12]) {
      const { sound } = run(mono(sine(440, 2)), { semitones });
      expect(soundSeconds(sound)).toBeCloseTo(2, 3);
      const ratio = pitch(sound.channels[0]!) / 440;
      expect(ratio / 2 ** (semitones / 12)).toBeCloseTo(1, 1);
      expect(rms(sound.channels[0]!.slice(-9600))).toBeGreaterThan(0.2);
    }
  });

  it("handles the far ends of speed and pitch together", () => {
    const { sound } = run(mono(sine(440, 2)), { speed: 3, semitones: -12 });
    expect(soundSeconds(sound)).toBeCloseTo(2 / 3, 2);
    expect(pitch(sound.channels[0]!) / 220).toBeCloseTo(1, 1);
  });

  it("shortens pauses and maps the result back to the original", () => {
    const quiet = new Float32Array(RATE * 2);
    const sound = mono(join(quiet, sine(440, 1), quiet, sine(440, 1), quiet));
    const { sound: out, segments } = run(sound, { pause: 0.2 });
    expect(soundSeconds(out)).toBeCloseTo(2.4, 1);
    expect(segments).toHaveLength(2);
    const course = { speed: 1, reverse: false, repeat: 1 };
    expect(toSourceTime(1.7, segments, course)).toBeCloseTo(5.4, 1);
    expect(toResultTime(5.4, segments, course)).toBeCloseTo(1.7, 1);
  });

  it("finds pauses under steady room noise, and leaves a fade alone", () => {
    const quiet = new Float32Array(RATE * 2);
    const noise = hiss(4, 0.02);
    const noisy = join(sine(440, 1, 0.3), quiet, sine(440, 1, 0.3)).map(
      (value, i) => value + noise[i]!,
    );
    const { sound: out } = run(mono(noisy), { pause: 0.2 });
    expect(soundSeconds(out)).toBeCloseTo(2.2, 1);

    const fading = sine(440, 4).map(
      (value, i) => value * 10 ** (-i / RATE / 3),
    );
    const { sound: same } = run(mono(fading), { pause: 0.2 });
    expect(soundSeconds(same)).toBeCloseTo(4, 2);
  });

  it("keeps or removes the selection", () => {
    const sound = mono(sine(440, 4));
    expect(soundSeconds(run(sound, { start: 1, end: 2 }).sound)).toBeCloseTo(1);
    const cut = run(sound, { start: 1, end: 2, cut: true });
    expect(soundSeconds(cut.sound)).toBeCloseTo(3);
    expect(cut.segments).toEqual([
      [0, 1],
      [2, 4],
    ]);
    expect(() => run(sound, { start: 0, end: 4, cut: true })).toThrow(
      /Nothing is left/,
    );
  });

  it("maps time through speed, reverse and repeats", () => {
    const course = { speed: 2, reverse: true, repeat: 3 };
    expect(toSourceTime(0, [[0, 4]], course)).toBeCloseTo(4);
    expect(toSourceTime(2.5, [[0, 4]], course)).toBeCloseTo(3);
    expect(toResultTime(3, [[0, 4]], course)).toBeCloseTo(0.5);
  });

  it("turns noise down and leaves the signal", () => {
    const tone = join(new Float32Array(RATE), sine(440, 1, 0.3));
    const noise = hiss(2, 0.02);
    const noisy = mono(tone.map((value, i) => value + noise[i]!));
    const [out] = reduceNoise(noisy, 2).channels;
    const change = (from: number, to: number) =>
      20 *
      Math.log10(
        rms(out!.slice(from, to)) / rms(noisy.channels[0]!.slice(from, to)),
      );
    expect(change(9600, 38400)).toBeLessThan(-12);
    expect(Math.abs(change(57600, 86400))).toBeLessThan(0.5);
  });

  it("takes out what both sides share", () => {
    const shared = sine(440, 1);
    const wide = sine(660, 1, 0.2);
    const { sound } = run(
      {
        sampleRate: RATE,
        channels: [
          shared.map((value, i) => value + wide[i]!),
          shared.map((value, i) => value - wide[i]!),
        ],
      },
      { sides: "center" },
    );
    expect(sound.channels).toHaveLength(1);
    expect(pitch(sound.channels[0]!)).toBeCloseTo(660, -1);
    expect(rms(sound.channels[0]!)).toBeCloseTo(rms(wide), 2);
  });

  it("fades, reverses and repeats", () => {
    const ramp = Float32Array.from({ length: RATE }, (_, i) => i / RATE);
    const { sound } = run(mono(ramp), { reverse: true, repeat: 3 });
    expect(soundSeconds(sound)).toBeCloseTo(3);
    expect(sound.channels[0]![10]).toBeGreaterThan(0.99);
    const faded = run(mono(sine(440, 1)), { fadeIn: 0.5, fadeOut: 0.5 });
    const peaks = soundPeaks(faded.sound, 10);
    expect(peaks[0]).toBeLessThan(0.1);
    expect(peaks[9]).toBeLessThan(0.1);
    expect(peaks[5]).toBeGreaterThan(0.45);
  });
});
