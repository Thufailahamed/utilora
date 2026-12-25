/**
 * Deterministic media fixtures for registry examples and tests.
 * All are synthetic and license-free.
 */
import { createTestWav, encodeGif, quantizeFrame } from "@utilora/media-engine";
import { exampleMp4Bytes } from "./sample-media.ts";

function toneWav(
  frequency: number,
  seconds = 0.2,
  sampleRate = 8000,
): Uint8Array {
  const samples: number[] = [];
  for (let index = 0; index < Math.round(seconds * sampleRate); index += 1)
    samples.push(
      Math.round(
        Math.sin((2 * Math.PI * frequency * index) / sampleRate) * 8000,
      ),
    );
  return createTestWav(samples, sampleRate);
}

function tinyGif(): Uint8Array {
  const width = 8;
  const height = 8;
  const frames = [0, 1].map((offset) => {
    const rgba = new Uint8Array(width * height * 4);
    for (let pixel = 0; pixel < width * height; pixel += 1) {
      rgba[pixel * 4] = (pixel * 4 + offset * 40) % 256;
      rgba[pixel * 4 + 1] = (pixel * 8) % 256;
      rgba[pixel * 4 + 2] = 128;
      rgba[pixel * 4 + 3] = 255;
    }
    const quantized = quantizeFrame(rgba, width, height, 16);
    return { ...quantized, delayMs: 100, disposal: 1 };
  });
  return encodeGif({ width, height, frames });
}

const encoder = new TextEncoder();

export const exampleWavBytes = toneWav(440);
export const exampleWavAltBytes = toneWav(660);
export const exampleGifBytes = tinyGif();
export const exampleSrtBytes = encoder.encode(
  "1\n00:00:00,500 --> 00:00:02,000\nWelcome to Utilora\n\n2\n00:00:02,500 --> 00:00:04,000\nEveryday tools that stay local\n",
);
export const exampleVttBytes = encoder.encode(
  "WEBVTT\n\n00:00:00.500 --> 00:00:02.000\nWelcome to Utilora\n\n00:00:02.500 --> 00:00:04.000\nEveryday tools that stay local\n",
);

// Plain number arrays so examples survive JSON serialization to the browser.
export const mediaFixtures = {
  exampleMp4Bytes: Array.from(exampleMp4Bytes),
  exampleWavBytes: Array.from(exampleWavBytes),
  exampleWavAltBytes: Array.from(exampleWavAltBytes),
  exampleGifBytes: Array.from(exampleGifBytes),
  exampleSrtBytes: Array.from(exampleSrtBytes),
  exampleVttBytes: Array.from(exampleVttBytes),
};
