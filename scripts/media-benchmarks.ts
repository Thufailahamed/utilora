/**
 * Media engine benchmark: real DSP, GIF and subtitle operations.
 * Usage: node --experimental-strip-types scripts/media-benchmarks.ts
 */
import {
  decodeGif,
  decodeWav,
  encodeGif,
  encodeWav,
  equalizer,
  generateTone,
  noiseReduction,
  normalizePeak,
  parseSrt,
  quantizeFrame,
  resample,
  serializeSrt,
  spectrum,
  waveformPeaks,
} from "../packages/media-engine/index.ts";

function measure(label: string, runs: number, work: () => void): number {
  for (let index = 0; index < 2; index += 1) work();
  const start = performance.now();
  for (let index = 0; index < runs; index += 1) work();
  const ms = (performance.now() - start) / runs;
  console.log(`${label.padEnd(48)} ${ms.toFixed(2).padStart(9)} ms`);
  return ms;
}

const tone = generateTone({ frequency: 440, seconds: 5, amplitudeDb: -6 });
console.log(
  `Source: 5 s mono tone at ${tone.sampleRate} Hz (${tone.length} samples)\n`,
);

const wav = encodeWav(tone);
measure("WAV encode (5 s)", 20, () => encodeWav(tone));
measure("WAV decode (5 s)", 20, () => decodeWav(wav));
measure("Resample 44.1 kHz → 22.05 kHz", 10, () => resample(tone, 22050));
measure("Peak normalize", 20, () => normalizePeak(tone, -1));
measure("3-band EQ", 5, () =>
  equalizer(tone, [
    { type: "low-shelf", frequency: 150, gainDb: 3 },
    { type: "peaking", frequency: 800, gainDb: -2, q: 1 },
    { type: "high-shelf", frequency: 2500, gainDb: 1 },
  ]),
);
measure("Spectral noise reduction (5 s)", 2, () =>
  noiseReduction(tone, { strength: 1.5 }),
);
measure("Waveform peaks (400 buckets)", 50, () => waveformPeaks(tone, 400));
measure("FFT spectrum (1024)", 100, () => spectrum(tone, { fftSize: 1024 }));

const width = 320;
const height = 180;
const rgba = new Uint8Array(width * height * 4);
for (let pixel = 0; pixel < width * height; pixel += 1) {
  rgba[pixel * 4] = (pixel * 7) % 256;
  rgba[pixel * 4 + 1] = (pixel * 3) % 256;
  rgba[pixel * 4 + 2] = 128;
  rgba[pixel * 4 + 3] = 255;
}
const quantized = quantizeFrame(rgba, width, height, 128);
const gif = encodeGif({
  width,
  height,
  frames: [
    { ...quantized, delayMs: 100, disposal: 1 },
    { ...quantized, delayMs: 100, disposal: 1 },
  ],
});
measure("GIF quantize (320×180)", 10, () =>
  quantizeFrame(rgba, width, height, 128),
);
measure("GIF encode (2 frames)", 10, () =>
  encodeGif({
    width,
    height,
    frames: [
      { ...quantized, delayMs: 100, disposal: 1 },
      { ...quantized, delayMs: 100, disposal: 1 },
    ],
  }),
);
measure("GIF decode (2 frames)", 10, () => decodeGif(gif));

const cues = Array.from({ length: 500 }, (_, index) => {
  const startSec = index * 3;
  const endSec = startSec + 2;
  const stamp = (total: number) =>
    `00:${String(Math.floor(total / 60)).padStart(2, "0")}:${String(total % 60).padStart(2, "0")},000`;
  return `${index + 1}\n${stamp(startSec)} --> ${stamp(endSec)}\nLine ${index + 1}\n`;
}).join("\n");
measure("Subtitle parse + serialize (500 cues)", 20, () =>
  serializeSrt(parseSrt(cues)),
);
