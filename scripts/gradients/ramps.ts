// Readers for published colour ramps: GMT .cpt, SVG, Photoshop/Paint Shop Pro
// gradients, ImageJ lookup tables and hex lists. Files are read as data only.
import { readFileSync } from "node:fs";

/** Position 0–1, colour and opacity. */
export type Stop = { at: number; rgb: [number, number, number]; a?: number };
export type Ramp = { stops: Stop[]; radial?: boolean };

const rgb = (hex: string): Stop["rgb"] => [
  parseInt(hex.slice(0, 2), 16),
  parseInt(hex.slice(2, 4), 16),
  parseInt(hex.slice(4, 6), 16),
];

/** SVG colour names used by the source files. */
const NAMES: Record<string, string> = {
  black: "000000",
  blue: "0000ff",
  brown: "a52a2a",
  cyan: "00ffff",
  green: "008000",
  indigo: "4b0082",
  lime: "00ff00",
  magenta: "ff00ff",
  maroon: "800000",
  navy: "000080",
  olive: "808000",
  orange: "ffa500",
  pink: "ffc0cb",
  plum: "dda0dd",
  purple: "800080",
  red: "ff0000",
  teal: "008080",
  violet: "ee82ee",
  white: "ffffff",
  yellow: "ffff00",
};

function even(colors: Stop["rgb"][]): Ramp {
  return {
    stops: colors.map((c, i) => ({ at: i / (colors.length - 1), rgb: c })),
  };
}

function cpt(text: string): Ramp {
  if (/COLOR_MODEL\s*=\s*\+?(HSV|CMYK|LAB)/i.test(text))
    throw Error("Colour model is not RGB");
  const rows = text
    .split("\n")
    .filter((l) => /^\s*[-+.\d]/.test(l))
    .map((l) =>
      l
        .trim()
        .split(/[\s/;]+/)
        .slice(0, 8)
        .map(Number),
    );
  if (!rows.length || rows.some((r) => r.length < 8 || r.some(Number.isNaN)))
    throw Error("Unreadable colour table");
  const low = rows[0]![0]!;
  const span = rows.at(-1)![4]! - low;
  if (!(span > 0)) throw Error("Unreadable colour table");
  return {
    stops: rows.flatMap((r) => [
      { at: (r[0]! - low) / span, rgb: [r[1]!, r[2]!, r[3]!] as Stop["rgb"] },
      { at: (r[4]! - low) / span, rgb: [r[5]!, r[6]!, r[7]!] as Stop["rgb"] },
    ]),
  };
}

function svg(text: string): Ramp {
  const gradient = text.match(
    /<(linear|radial)Gradient\b([^>]*)>([\s\S]*?)<\/\1Gradient>/,
  );
  if (!gradient) throw Error("No gradient in the file");
  if (/gradientTransform|(xlink:)?href|spreadMethod="re/.test(gradient[2]!))
    throw Error("Uses a transform, reference or repeat");
  const stops = [...gradient[3]!.matchAll(/<stop\b([^>]*)>/g)].map((m) => {
    const value = (name: string) =>
      m[1]!.match(new RegExp(`${name}\\s*[:=]\\s*"?\\s*([^;"]+)`))?.[1]?.trim();
    const offset = value("offset") ?? "0";
    const color = value("stop-color") ?? "";
    const hex =
      NAMES[color] ?? color.match(/^#([0-9a-f]{6}|[0-9a-f]{3})$/i)?.[1];
    const parts = color.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/);
    if (!hex && !parts) throw Error("Unreadable colour");
    return {
      at: parseFloat(offset) / (offset.endsWith("%") ? 100 : 1),
      rgb: parts
        ? ([+parts[1]!, +parts[2]!, +parts[3]!] as Stop["rgb"])
        : rgb(hex!.length === 3 ? hex!.replace(/./g, "$&$&") : hex!),
      a: Number(value("stop-opacity") ?? 1),
    };
  });
  return { stops, radial: gradient[1] === "radial" };
}

/** Version 3 "8BGR" files, which hold one gradient with midpoints. */
function grd(data: Buffer): Ramp {
  if (data.toString("latin1", 0, 4) !== "8BGR" || data.readUInt16BE(4) !== 3)
    throw Error("Unsupported gradient file version");
  let at = 8;
  at += 1 + data[at]!;
  const count = data.readUInt16BE(at);
  at += 2;
  if (count < 2 || count > 200) throw Error("Unreadable gradient file");
  const points = Array.from({ length: count }, () => {
    const point = {
      at: data.readUInt32BE(at) / 4096,
      mid: data.readUInt32BE(at + 4) / 100,
      model: data.readUInt16BE(at + 8),
      rgb: [10, 12, 14].map((o) =>
        Math.round(data.readUInt16BE(at + o) / 257),
      ) as Stop["rgb"],
      kind: data.readUInt16BE(at + 18),
    };
    at += 20;
    return point;
  });
  const clear = data.readUInt16BE(at);
  at += 2;
  for (let i = 0; i < clear; i++, at += 10)
    if (data.readUInt16BE(at + 8) < 255) throw Error("Uses transparency");
  if (points.some((p) => p.model !== 0 || p.kind !== 0))
    throw Error("Colour model is not RGB");
  return {
    stops: points.flatMap((p, i) => {
      const stop: Stop = { at: p.at, rgb: p.rgb };
      const next = points[i + 1];
      if (!next || Math.abs(p.mid - 0.5) < 0.01 || next.at <= p.at)
        return [stop];
      return [
        stop,
        {
          at: p.at + (next.at - p.at) * p.mid,
          rgb: p.rgb.map((v, c) =>
            Math.round((v + next.rgb[c]!) / 2),
          ) as Stop["rgb"],
        },
      ];
    }),
  };
}

function lut(data: Buffer): Ramp {
  const text = data.toString("latin1");
  if (/^[\s\d.eE+-]+$/.test(text)) {
    const rows = text
      .trim()
      .split("\n")
      .map((l) => l.trim().split(/\s+/).map(Number));
    if (rows.some((r) => r.length !== 3)) throw Error("Unreadable table");
    const scale = Math.max(...rows.flat()) > 1 ? 1 : 255;
    return even(
      rows.map((r) => r.map((v) => Math.round(v * scale)) as Stop["rgb"]),
    );
  }
  if (data.length !== 768) throw Error("Unreadable table");
  return even(
    Array.from({ length: 256 }, (_, i) => [
      data[i]!,
      data[i + 256]!,
      data[i + 512]!,
    ]),
  );
}

export function readRamp(path: string): Ramp {
  const data = readFileSync(path);
  const type = path.split(".").pop()!;
  const ramp =
    type === "cpt"
      ? cpt(data.toString("utf8"))
      : type === "svg"
        ? svg(data.toString("utf8"))
        : type === "PspGradient"
          ? grd(data)
          : type === "lut"
            ? lut(data)
            : even(
                data
                  .toString("utf8")
                  .trim()
                  .split(/\s+/)
                  .map((h) => rgb(h.replace("#", ""))),
              );
  if (
    ramp.stops.length < 2 ||
    ramp.stops.some(
      (s) =>
        !(s.at >= -0.001 && s.at <= 1.001) ||
        s.rgb.some((v) => !(v >= 0 && v <= 255)),
    )
  )
    throw Error("Unreadable colour table");
  return ramp;
}

const gap = (a: Stop, b: Stop) =>
  Math.max(...a.rgb.map((v, i) => Math.abs(v - b.rgb[i]!)));

/** True when hard edges, not blends, carry most of the colour change. */
export function isStepped({ stops }: Ramp): boolean {
  let hard = 0;
  let total = 0;
  for (let i = 1; i < stops.length; i++) {
    const [a, b] = [stops[i - 1]!, stops[i]!];
    const change = gap(a, b);
    total += change;
    if (change > 12 && b.at - a.at < 0.005) hard += change;
  }
  return total > 0 && hard / total > 0.25;
}

/** Drops stops that a straight blend already reproduces within 2 of 255. */
function simplify(stops: Stop[]): Stop[] {
  const keep = new Set([0, stops.length - 1]);
  const walk = (from: number, to: number) => {
    const [a, b] = [stops[from]!, stops[to]!];
    let worst = 2;
    let at = -1;
    for (let i = from + 1; i < to; i++) {
      const s = stops[i]!;
      const t = b.at === a.at ? 0 : (s.at - a.at) / (b.at - a.at);
      const off = Math.max(
        ...s.rgb.map((v, c) =>
          Math.abs(v - (a.rgb[c]! + (b.rgb[c]! - a.rgb[c]!) * t)),
        ),
        Math.abs((s.a ?? 1) - ((a.a ?? 1) + ((b.a ?? 1) - (a.a ?? 1)) * t)) *
          255,
      );
      if (off > worst) [worst, at] = [off, i];
    }
    if (at < 0) return;
    keep.add(at);
    walk(from, at);
    walk(at, to);
  };
  walk(0, stops.length - 1);
  return stops.filter((_, i) => keep.has(i));
}

export function rampCss({ stops, radial }: Ramp): string {
  const list = simplify(stops).map(({ at, rgb: c, a = 1 }) => {
    const color =
      a < 1
        ? `rgba(${c.map(Math.round).join(", ")}, ${a})`
        : `#${c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("")}`;
    return `${color} ${+(at * 100).toFixed(2)}%`;
  });
  return radial
    ? `radial-gradient(circle, ${list.join(", ")})`
    : `linear-gradient(to right, ${list.join(", ")})`;
}
