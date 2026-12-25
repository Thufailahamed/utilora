/** Colour theory, palettes and gradient generation. */
import { assertColor, parseColor, rgbToHex } from "./core.ts";

export type Hsl = { h: number; s: number; l: number };

export function hexToHsl(hex: string): Hsl {
  const { r, g, b } = parseColor(hex, { r: 0, g: 0, b: 0 });
  const red = r / 255;
  const green = g / 255;
  const blue = b / 255;
  const max = Math.max(red, green, blue);
  const min = Math.min(red, green, blue);
  const delta = max - min;
  let h = 0;
  if (delta) {
    if (max === red) h = ((green - blue) / delta) % 6;
    else if (max === green) h = (blue - red) / delta + 2;
    else h = (red - green) / delta + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const l = (max + min) / 2;
  const s = delta === 0 ? 0 : delta / (1 - Math.abs(2 * l - 1));
  return { h, s: s * 100, l: l * 100 };
}

export function hslToHex({ h, s, l }: Hsl): string {
  const hue = ((h % 360) + 360) % 360;
  const sat = Math.max(0, Math.min(100, s)) / 100;
  const light = Math.max(0, Math.min(100, l)) / 100;
  const c = (1 - Math.abs(2 * light - 1)) * sat;
  const x = c * (1 - Math.abs(((hue / 60) % 2) - 1));
  const m = light - c / 2;
  const [r, g, b] =
    hue < 60
      ? [c, x, 0]
      : hue < 120
        ? [x, c, 0]
        : hue < 180
          ? [0, c, x]
          : hue < 240
            ? [0, x, c]
            : hue < 300
              ? [x, 0, c]
              : [c, 0, x];
  return rgbToHex({
    r: (r + m) * 255,
    g: (g + m) * 255,
    b: (b + m) * 255,
  });
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = parseColor(hex, { r: 0, g: 0, b: 0 });
  const channel = (value: number) => {
    const scaled = value / 255;
    return scaled <= 0.03928
      ? scaled / 12.92
      : ((scaled + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

export function contrastRatio(first: string, second: string): number {
  const a = relativeLuminance(first);
  const b = relativeLuminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function readableInk(background: string): string {
  return contrastRatio(background, "#111111") >=
    contrastRatio(background, "#ffffff")
    ? "#111111"
    : "#ffffff";
}

export function shiftLightness(hex: string, amount: number): string {
  const hsl = hexToHsl(hex);
  return hslToHex({ ...hsl, l: Math.max(4, Math.min(96, hsl.l + amount)) });
}

export function rotateHue(hex: string, degrees: number): string {
  const hsl = hexToHsl(hex);
  return hslToHex({ ...hsl, h: hsl.h + degrees });
}

export function mixColors(first: string, second: string, weight = 0.5): string {
  const a = parseColor(first, { r: 0, g: 0, b: 0 });
  const b = parseColor(second, { r: 255, g: 255, b: 255 });
  const ratio = Math.max(0, Math.min(1, weight));
  return rgbToHex({
    r: a.r + (b.r - a.r) * ratio,
    g: a.g + (b.g - a.g) * ratio,
    b: a.b + (b.b - a.b) * ratio,
  });
}

export const PALETTE_SCHEMES = [
  "analogous",
  "complementary",
  "split-complementary",
  "triadic",
  "tetradic",
  "monochromatic",
  "random",
] as const;
export type PaletteScheme = (typeof PALETTE_SCHEMES)[number];

const schemeOffsets: Record<Exclude<PaletteScheme, "random">, number[]> = {
  analogous: [0, 30, -30, 60, -60, 90, -90],
  complementary: [0, 180, 15, 195, -15, 165, 30],
  "split-complementary": [0, 150, 210, 30, 180, 120, 240],
  triadic: [0, 120, 240, 60, 180, 300, 30],
  tetradic: [0, 90, 180, 270, 45, 135, 225],
  monochromatic: [0, 0, 0, 0, 0, 0, 0],
};

export function paletteFor(
  base: string,
  scheme: PaletteScheme,
  count: number,
  random: () => number,
): string[] {
  const color = assertColor(base, "Base colour");
  const hsl = hexToHsl(color);
  const offsets =
    scheme === "random"
      ? Array.from({ length: count }, () => random() * 360)
      : schemeOffsets[scheme];
  const colors = [color];
  for (let index = 1; index < count; index++) {
    const offset = offsets[index % offsets.length] as number;
    const lightShift =
      scheme === "monochromatic"
        ? index * (60 / Math.max(1, count))
        : (random() - 0.5) * 18;
    colors.push(
      hslToHex({
        h: hsl.h + offset,
        s: Math.max(18, Math.min(96, hsl.s + (random() - 0.5) * 16)),
        l: Math.max(12, Math.min(92, hsl.l + lightShift)),
      }),
    );
  }
  return colors;
}

export function swatchSvg(colors: readonly string[], width = 720): string {
  const count = colors.length || 1;
  const cell = Math.round((width - 24) / count);
  const height = 160;
  const rects = colors
    .map(
      (color, index) =>
        `<rect x="${12 + index * cell}" y="12" width="${cell - 6}" height="${height - 46}" rx="14" fill="${color}"/><text x="${12 + index * cell + (cell - 6) / 2}" y="${height - 16}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="12" fill="#555">${color}</text>`,
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Colour palette"><rect width="${width}" height="${height}" rx="18" fill="#ffffff"/>${rects}</svg>`;
}

export function paletteCss(colors: readonly string[]): string {
  return [
    ":root {",
    ...colors.map((color, index) => `  --palette-${index + 1}: ${color};`),
    "}",
  ].join("\n");
}

export function gradientCss(
  colors: readonly string[],
  angle: number,
  type: "linear" | "radial",
): string {
  const stops = colors.join(", ");
  return type === "linear"
    ? `linear-gradient(${angle}deg, ${stops})`
    : `radial-gradient(circle at 50% 50%, ${stops})`;
}

export function gradientSvg(
  colors: readonly string[],
  angle: number,
  type: "linear" | "radial",
  width = 720,
  height = 360,
): string {
  const radians = ((angle - 90) * Math.PI) / 180;
  const x1 = 50 - Math.cos(radians) * 50;
  const y1 = 50 - Math.sin(radians) * 50;
  const x2 = 50 + Math.cos(radians) * 50;
  const y2 = 50 + Math.sin(radians) * 50;
  const stops = colors
    .map(
      (color, index) =>
        `<stop offset="${((index / Math.max(1, colors.length - 1)) * 100).toFixed(1)}%" stop-color="${color}"/>`,
    )
    .join("");
  const definition =
    type === "linear"
      ? `<linearGradient id="g" x1="${x1}%" y1="${y1}%" x2="${x2}%" y2="${y2}%">${stops}</linearGradient>`
      : `<radialGradient id="g" cx="50%" cy="50%" r="70%">${stops}</radialGradient>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Gradient preview"><defs>${definition}</defs><rect width="${width}" height="${height}" rx="18" fill="url(#g)"/></svg>`;
}

export function meshGradientSvg(
  colors: readonly string[],
  count: number,
  seed: string,
  width = 720,
  height = 420,
  random: () => number,
): string {
  const blobs = Array.from({ length: count }, (_, index) => {
    const color = colors[index % colors.length] as string;
    const cx = 10 + random() * (width - 20);
    const cy = 10 + random() * (height - 20);
    const radius = 60 + random() * 160;
    return `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${radius.toFixed(1)}" fill="${color}" opacity="0.85"/>`;
  }).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Mesh gradient ${seed}"><defs><filter id="blur"><feGaussianBlur stdDeviation="70"/></filter></defs><rect width="${width}" height="${height}" fill="${colors[0] ?? "#111"}"/><g filter="url(#blur)">${blobs}</g></svg>`;
}
