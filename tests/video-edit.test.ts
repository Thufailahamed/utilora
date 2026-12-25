import { describe, expect, it } from "vitest";
import {
  changesPicture,
  createTimeStretcher,
  defaultRecipe,
  lookMatrix,
  planEncode,
  planFrame,
  VIDEO_LOOKS,
  type VideoSource,
} from "../packages/media-engine/edit.ts";

const source: VideoSource = {
  width: 1920,
  height: 1080,
  durationSec: 60,
  fps: 30,
  sizeBytes: 60_000_000,
  hasAudio: true,
};
const recipe = defaultRecipe(source.durationSec);

describe("video edit planning", () => {
  it("keeps the frame when nothing changes", () => {
    expect(planFrame(source, recipe)).toEqual({
      width: 1920,
      height: 1080,
      x: 0,
      y: 0,
      w: 1920,
      h: 1080,
    });
    expect(changesPicture(recipe)).toBe(false);
    expect(changesPicture({ ...recipe, start: 3, mute: true })).toBe(false);
  });

  it("crops to a shape around the chosen side", () => {
    const left = planFrame(source, { ...recipe, shape: "9:16", focus: 0 });
    const right = planFrame(source, { ...recipe, shape: "9:16", focus: 100 });
    expect([left.width, left.height]).toEqual([608, 1080]);
    expect(left.x).toBeCloseTo(0);
    expect(right.x).toBeCloseTo(608 - 1920);
  });

  it("fits the whole picture inside a filled shape", () => {
    const tall = planFrame(source, { ...recipe, shape: "9:16", fit: "blur" });
    expect([tall.width, tall.height]).toEqual([1080, 1920]);
    expect(tall.w).toBeCloseTo(1080);
    expect(tall.y).toBeCloseTo((1920 - tall.h) / 2);
  });

  it("turns, limits and never enlarges", () => {
    const turned = planFrame(source, { ...recipe, rotate: 90, short: 720 });
    expect([turned.width, turned.height]).toEqual([720, 1280]);
    expect(planFrame(source, { ...recipe, short: 4000 }).width).toBe(1920);
  });

  it("plans a target size with a smaller picture when bits run thin", () => {
    const plan = planEncode(source, { ...recipe, target: 5_000_000 });
    expect(plan.reachable).toBe(true);
    expect(plan.estimateBytes).toBeLessThanOrEqual(5_000_000);
    expect(plan.frame.height).toBeLessThan(1080);
    expect(planEncode(source, { ...recipe, target: 200_000 }).reachable).toBe(
      false,
    );
  });

  it("gives every look a neutral start", () => {
    for (const look of VIDEO_LOOKS)
      expect(lookMatrix(look, 0)).toEqual(lookMatrix("none"));
  });
});

describe("time stretch", () => {
  const rate = 48_000;
  const tone = Float32Array.from({ length: rate * 2 }, (_, i) =>
    Math.sin((2 * Math.PI * 440 * i) / rate),
  );
  const crossings = (wave: Float32Array) => {
    let count = 0;
    for (let i = 1; i < wave.length; i += 1)
      if (wave[i - 1]! < 0 && wave[i]! >= 0) count += 1;
    return (count * rate) / wave.length;
  };

  it.each([0.5, 1.5, 2])("keeps the pitch at %sx", (speed) => {
    const push = createTimeStretcher({ channels: 1, sampleRate: rate, speed });
    const parts: number[] = [];
    for (let i = 0; i < tone.length; i += 1024)
      parts.push(...push([tone.subarray(i, i + 1024)])[0]!);
    const out = Float32Array.from(parts);
    expect(out.length / rate).toBeCloseTo(2 / speed, 0);
    expect(Math.abs(out.length / rate - 2 / speed)).toBeLessThan(0.08);
    expect(Math.abs(crossings(out) - 440)).toBeLessThan(6);
    expect(Math.max(...out.slice(rate / 10, rate / 2))).toBeLessThan(1.01);
  });
});

describe("GIF encoding", () => {
  it("round-trips repeated runs and full code tables", async () => {
    const { decodeGif, encodeGif, gifFrameToRgba } =
      await import("../packages/media-engine/gif.ts");
    const [width, height] = [160, 90];
    const palette = Uint8Array.from({ length: 768 }, (_, i) =>
      i % 3 === 0 ? i / 3 : 0,
    );
    // Long runs first, then noise that overflows the 4096 entry table.
    let seed = 7;
    const indices = Uint8Array.from({ length: width * height }, (_, i) => {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      return i < 3000 ? (i >> 6) & 255 : (seed >> 12) & 255;
    });
    const image = decodeGif(
      encodeGif({ width, height, frames: [{ indices, palette }] }),
    );
    const rgba = gifFrameToRgba(image.frames[0]!, width, height);
    expect(indices.every((value, i) => rgba[i * 4] === value)).toBe(true);
  });
});
