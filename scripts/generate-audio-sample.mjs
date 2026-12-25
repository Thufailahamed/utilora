/**
 * Composes the sample recording for /audio from scratch, so nothing in it
 * belongs to anyone else: two short phrases with a pause, played quietly over
 * some tape hiss. That gives every edit something to do.
 *
 *   node scripts/generate-audio-sample.mjs out.wav
 */
import { writeFileSync } from "node:fs";

const RATE = 48_000;
const BEAT = 60 / 92;
const PAUSE = 1.7;
const PHRASE = BEAT * 8;
const TOTAL = 0.35 + PHRASE + PAUSE + PHRASE + 1.1;
const length = Math.round(TOTAL * RATE);
const left = new Float32Array(length);
const right = new Float32Array(length);
const hz = (note) => 440 * 2 ** ((note - 69) / 12);
let seed = 20_26;
const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

function add(at, seconds, wave, l = 1, r = l) {
  const from = Math.round(at * RATE);
  for (let i = 0; i < seconds * RATE && from + i < length; i++) {
    const t = i / RATE;
    left[from + i] += wave(t, 0) * l;
    right[from + i] += wave(t, 1) * r;
  }
}

/** Electric piano chord, wide: the two sides are tuned a hair apart. */
const chord = (at, notes, seconds) =>
  notes.forEach((note, n) =>
    add(at + n * 0.012, seconds, (t, side) => {
      const f = hz(note) * (side ? 1.0022 : 0.9978);
      const phase = side ? 2.1 : 0;
      const body = Math.sin(
        2 * Math.PI * f * t +
          phase +
          1.1 * Math.exp(-t * 5) * Math.sin(4 * Math.PI * f * t),
      );
      return (
        body *
        0.13 *
        Math.exp(-t * 1.5) *
        Math.min(1, t / 0.006) *
        Math.min(1, (seconds - t) / 0.08)
      );
    }),
  );
const bass = (at, note, seconds) =>
  add(at, seconds, (t) => {
    const w = 2 * Math.PI * hz(note) * t;
    return (
      Math.tanh(1.6 * Math.sin(w) + 0.3 * Math.sin(2 * w)) *
      0.24 *
      Math.exp(-t * 1.2) *
      Math.min(1, t / 0.005) *
      Math.min(1, (seconds - t) / 0.04)
    );
  });
const lead = (at, note, seconds) =>
  add(at, seconds, (t) => {
    const w = 2 * Math.PI * hz(note) * t;
    return (
      (Math.sin(w + 2 * Math.exp(-t * 9) * Math.sin(3 * w)) +
        0.25 * Math.sin(2 * w)) *
      0.2 *
      Math.exp(-t * 3.2) *
      Math.min(1, t / 0.003) *
      Math.min(1, (seconds - t) / 0.05)
    );
  });
const kick = (at) =>
  add(
    at,
    0.28,
    (t) =>
      Math.sin(2 * Math.PI * (46 * t + 5.5 * (1 - Math.exp(-t * 34)))) *
      0.62 *
      Math.exp(-t * 13),
  );
const snare = (at) => {
  let last = 0;
  add(at, 0.2, (t, side) => {
    if (!side) last = random() * 2 - 1;
    return (
      last * 0.24 * Math.exp(-t * 21) +
      Math.sin(2 * Math.PI * 188 * t) * 0.2 * Math.exp(-t * 28)
    );
  });
};
const hat = (at, level) => {
  let before = 0;
  let last = 0;
  add(
    at,
    0.06,
    (t, side) => {
      if (!side) {
        const now = random() * 2 - 1;
        last = now - before;
        before = now;
      }
      return last * level * Math.exp(-t * 85);
    },
    0.75,
    1,
  );
};

function phrase(from, chords, tune) {
  chords.forEach(([root, notes], bar) => {
    const at = from + bar * BEAT * 4;
    chord(at, notes, BEAT * 2.4);
    chord(at + BEAT * 2.5, notes, BEAT * 1.4);
    bass(at, root, BEAT * 1.4);
    bass(at + BEAT * 1.5, root, BEAT * 0.45);
    bass(at + BEAT * 2.5, root + 7, BEAT * 1.3);
    kick(at);
    kick(at + BEAT * 2.5);
    snare(at + BEAT);
    snare(at + BEAT * 3);
    for (let i = 0; i < 8; i++)
      hat(at + (i * BEAT) / 2 + (i % 2 ? 0.022 : 0), i % 2 ? 0.05 : 0.08);
  });
  for (const [beat, note, beats] of tune)
    lead(from + beat * BEAT, note, beats * BEAT);
}

phrase(
  0.35,
  [
    [41, [60, 64, 67, 69]],
    [40, [59, 62, 67, 71]],
  ],
  [
    [0, 76, 1],
    [1, 79, 0.5],
    [1.5, 81, 1],
    [3, 79, 0.9],
    [4, 74, 1],
    [5, 76, 0.5],
    [5.5, 71, 2],
  ],
);
phrase(
  0.35 + PHRASE + PAUSE,
  [
    [38, [60, 65, 69, 72]],
    [36, [59, 64, 67, 71]],
  ],
  [
    [0, 77, 0.5],
    [0.5, 76, 0.5],
    [1, 74, 1],
    [2.5, 72, 0.5],
    [3, 74, 0.9],
    [4, 71, 0.5],
    [4.5, 72, 0.5],
    [5, 67, 2.6],
  ],
);

let peak = 0;
for (let i = 0; i < length; i++)
  peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
const out = Buffer.alloc(44 + length * 4);
out.write("RIFF", 0);
out.writeUInt32LE(36 + length * 4, 4);
out.write("WAVEfmt ", 8);
out.writeUInt32LE(16, 16);
out.writeUInt16LE(1, 20);
out.writeUInt16LE(2, 22);
out.writeUInt32LE(RATE, 24);
out.writeUInt32LE(RATE * 4, 28);
out.writeUInt16LE(4, 32);
out.writeUInt16LE(16, 34);
out.write("data", 36);
out.writeUInt32LE(length * 4, 40);
// Recorded too quietly, on purpose.
const level = 0.2 / peak;
for (let i = 0; i < length; i++)
  [left, right].forEach((side, c) => {
    const hiss = (random() + random() - 1) * 0.0034;
    out.writeInt16LE(
      Math.round((side[i] * level + hiss) * 32767),
      44 + i * 4 + c * 2,
    );
  });
writeFileSync(process.argv[2] ?? "sample.wav", out);
