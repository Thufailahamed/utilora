// Colours, categories and thumbnail grid derived from a 64px render.
import { colorDistance } from "../../packages/tool-registry/gradients/index.ts";

export const SIZE = 64;
const hex = (v: number[]) =>
  "#" + v.map((c) => Math.round(c).toString(16).padStart(2, "0")).join("");

export function analyse(pixels: Uint8Array | Uint8ClampedArray) {
  const grid: number[] = [];
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++) {
      const sum = [0, 0, 0];
      for (let j = 0; j < 8; j++)
        for (let i = 0; i < 8; i++) {
          const at = ((y * 8 + j) * SIZE + x * 8 + i) * 4;
          for (let c = 0; c < 3; c++) sum[c]! += pixels[at + c]!;
        }
      grid.push(...sum.map((v) => v / 64));
    }
  const bins = new Map<number, number[]>();
  const mean = [0, 0, 0];
  for (let at = 0; at < pixels.length; at += 4) {
    const [r, g, b] = [pixels[at]!, pixels[at + 1]!, pixels[at + 2]!];
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const bin = bins.get(key) ?? [0, 0, 0, 0];
    bin[0]! += r;
    bin[1]! += g;
    bin[2]! += b;
    bin[3]! += 1;
    bins.set(key, bin);
    mean[0]! += r;
    mean[1]! += g;
    mean[2]! += b;
  }
  const count = pixels.length / 4;
  const colors: string[] = [];
  for (const [r, g, b, n] of [...bins.values()].sort((a, b) => b[3]! - a[3]!)) {
    const color = hex([r! / n!, g! / n!, b! / n!]);
    if (colors.every((c) => colorDistance(c, color) > 0.05)) colors.push(color);
    if (colors.length === 6) break;
  }
  let variance = 0;
  for (let at = 0; at < pixels.length; at += 4)
    for (let c = 0; c < 3; c++)
      variance += (pixels[at + c]! - mean[c]! / count) ** 2;
  return {
    colors,
    grid: grid.map((v) => Math.round(v).toString(16).padStart(2, "0")).join(""),
    deviation: Math.sqrt(variance / (count * 3)),
  };
}

function hsl(color: string) {
  const [r, g, b] = [1, 3, 5].map(
    (i) => parseInt(color.slice(i, i + 2), 16) / 255,
  ) as [number, number, number];
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  const d = max - min;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d
    ? 0
    : max === r
      ? ((g - b) / d + 6) % 6
      : max === g
        ? (b - r) / d + 2
        : (r - g) / d + 4;
  return { h: h * 60, s, l };
}

export function classify(
  g: { colors: string[]; grid: string; type: string },
  tags: string[],
) {
  const out = new Set<string>([g.type, ...tags]);
  const tones = g.colors.map(hsl);
  const luminance =
    g.grid.match(/../g)!.reduce((sum, v) => sum + parseInt(v, 16), 0) /
    192 /
    255;
  const saturated = tones.filter((t) => t.s > 0.25);
  if (luminance < 0.3) out.add("dark");
  if (luminance > 0.7) out.add("light");
  if (tones.every((t) => t.l > 0.65) && saturated.length) out.add("pastel");
  if (tones.filter((t) => t.s > 0.85 && t.l > 0.45 && t.l < 0.65).length >= 2)
    out.add("neon");
  const hues = saturated.map((t) => t.h);
  if (
    !saturated.length ||
    hues.every(
      (h) =>
        Math.min(Math.abs(h - hues[0]!), 360 - Math.abs(h - hues[0]!)) < 20,
    )
  )
    out.add("monochrome");
  if (g.colors.length >= 4 && !out.has("monochrome")) out.add("multicolor");
  if (g.colors.length === 2) out.add("duotone");
  const warm = hues.filter((h) => h < 60 || h > 300).length;
  if (hues.length >= 2 && warm / hues.length > 0.7 && luminance > 0.35)
    out.add("sunset");
  if (hues.length >= 2 && hues.every((h) => h >= 165 && h <= 245))
    out.add("ocean");
  return [...out].sort();
}
