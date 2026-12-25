/** Original procedural SVG graphics for Phase 9. */
import { assertColor, escapeXml } from "./core.ts";

export function waveSvg(options: {
  width: number;
  height: number;
  amplitude: number;
  frequency: number;
  layers: number;
  colors: readonly string[];
  seed: number;
}): string {
  const { width, height } = options;
  const layers: string[] = [];
  for (let layer = 0; layer < options.layers; layer++) {
    const color = options.colors[layer % options.colors.length] as string;
    const baseline =
      height * (0.35 + (layer / Math.max(1, options.layers)) * 0.45);
    const amplitude = options.amplitude * (1 - layer * 0.08);
    const frequency = options.frequency + layer * 0.15;
    const points: string[] = [];
    const steps = 24;
    for (let step = 0; step <= steps; step++) {
      const x = (width / steps) * step;
      const y =
        baseline +
        Math.sin(
          (step / steps) * Math.PI * 2 * frequency + layer + options.seed,
        ) *
          amplitude;
      points.push(`${x.toFixed(1)},${y.toFixed(1)}`);
    }
    layers.push(
      `<polygon points="0,${height} ${points.join(" ")} ${width},${height}" fill="${color}" opacity="${(0.9 - layer * 0.07).toFixed(2)}"/>`,
    );
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Wave layers"><rect width="${width}" height="${height}" rx="16" fill="#ffffff"/>${layers.join("")}</svg>`;
}

export function blobSvg(options: {
  size: number;
  points: number;
  variance: number;
  color: string;
  background: string;
  seed: number;
}): string {
  const { size } = options;
  const center = size / 2;
  const radius = size * 0.36;
  const angles = Array.from({ length: options.points }, (_, index) => {
    const wave =
      Math.sin(index * 1.7 + options.seed) * 0.5 +
      Math.cos(index * 2.3 + options.seed * 0.7) * 0.5;
    return {
      angle: (index / options.points) * Math.PI * 2,
      radius: radius * (1 + wave * options.variance * 0.35),
    };
  });
  const points = angles.map(({ angle, radius: r }) => ({
    x: center + Math.cos(angle) * r,
    y: center + Math.sin(angle) * r,
  }));
  const path =
    points
      .map((point, index) => {
        const next = points[(index + 1) % points.length] as {
          x: number;
          y: number;
        };
        const control = {
          x: (point.x + next.x) / 2,
          y: (point.y + next.y) / 2,
        };
        return index === 0
          ? `M${point.x.toFixed(1)} ${point.y.toFixed(1)} Q${control.x.toFixed(1)} ${control.y.toFixed(1)}`
          : ` ${next.x.toFixed(1)} ${next.y.toFixed(1)} Q${control.x.toFixed(1)} ${control.y.toFixed(1)}`;
      })
      .join("") + " Z";
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Organic blob"><rect width="${size}" height="${size}" rx="20" fill="${options.background}"/><path d="${path}" fill="${options.color}"/></svg>`;
}

export function geometricPatternSvg(options: {
  pattern: "triangles" | "hexagons" | "dots" | "grid" | "diamonds";
  size: number;
  spacing: number;
  foreground: string;
  background: string;
  strokeWidth: number;
}): string {
  const { size, spacing } = options;
  const tile = spacing;
  const stroke = options.strokeWidth;
  const color = options.foreground;
  let tileMarkup = "";
  if (options.pattern === "dots")
    tileMarkup = `<circle cx="${tile / 2}" cy="${tile / 2}" r="${stroke * 1.4}" fill="${color}"/>`;
  else if (options.pattern === "grid")
    tileMarkup = `<path d="M0 0H${tile}V${tile}" fill="none" stroke="${color}" stroke-width="${stroke}"/>`;
  else if (options.pattern === "triangles")
    tileMarkup = `<path d="M0 ${tile}L${tile / 2} 0L${tile} ${tile}Z" fill="none" stroke="${color}" stroke-width="${stroke}"/>`;
  else if (options.pattern === "diamonds")
    tileMarkup = `<path d="M${tile / 2} 0L${tile} ${tile / 2}L${tile / 2} ${tile}L0 ${tile / 2}Z" fill="none" stroke="${color}" stroke-width="${stroke}"/>`;
  else
    tileMarkup = `<path d="M0 ${tile * 0.25}L${tile * 0.25} 0L${tile * 0.75} 0L${tile} ${tile * 0.25}L${tile} ${tile * 0.75}L${tile * 0.75} ${tile}L${tile * 0.25} ${tile}L0 ${tile * 0.75}Z" fill="none" stroke="${color}" stroke-width="${stroke}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Geometric pattern"><defs><pattern id="p" width="${tile}" height="${tile}" patternUnits="userSpaceOnUse">${tileMarkup}</pattern></defs><rect width="${size}" height="${size}" fill="${options.background}"/><rect width="${size}" height="${size}" fill="url(#p)"/></svg>`;
}

export function backgroundPatternSvg(options: {
  pattern: "stripes" | "checker" | "diagonal" | "crosshatch" | "scales";
  size: number;
  tile: number;
  foreground: string;
  background: string;
}): string {
  const { size, tile } = options;
  const color = options.foreground;
  let markup = "";
  if (options.pattern === "stripes")
    markup = `<rect width="${tile / 2}" height="${tile}" fill="${color}"/>`;
  else if (options.pattern === "checker")
    markup = `<rect width="${tile / 2}" height="${tile / 2}" fill="${color}"/><rect x="${tile / 2}" y="${tile / 2}" width="${tile / 2}" height="${tile / 2}" fill="${color}"/>`;
  else if (options.pattern === "diagonal")
    markup = `<path d="M0 ${tile}L${tile} 0" stroke="${color}" stroke-width="${Math.max(1, tile / 8)}"/>`;
  else if (options.pattern === "crosshatch")
    markup = `<path d="M0 ${tile}L${tile} 0M0 0L${tile} ${tile}" stroke="${color}" stroke-width="${Math.max(1, tile / 12)}"/>`;
  else
    markup = `<path d="M0 ${tile}A${tile / 2} ${tile / 2} 0 0 1 ${tile} ${tile}" fill="none" stroke="${color}" stroke-width="${Math.max(1, tile / 10)}"/><path d="M${tile} ${tile}A${tile / 2} ${tile / 2} 0 0 1 ${tile * 2} ${tile}" fill="none" stroke="${color}" stroke-width="${Math.max(1, tile / 10)}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" role="img" aria-label="Background pattern"><defs><pattern id="bg" width="${tile}" height="${tile}" patternUnits="userSpaceOnUse">${markup}</pattern></defs><rect width="${size}" height="${size}" fill="${options.background}"/><rect width="${size}" height="${size}" fill="url(#bg)"/></svg>`;
}

export function abstractBackgroundSvg(options: {
  width: number;
  height: number;
  colors: readonly string[];
  style: "blobs" | "rings" | "grid" | "waves";
  seed: number;
}): string {
  const { width, height, seed } = options;
  const random = (index: number) =>
    (((Math.sin(seed * 12.9898 + index * 78.233) * 43758.5453) % 1) + 1) % 1;
  const color = (index: number) =>
    options.colors[index % options.colors.length] as string;
  const shapes: string[] = [];
  const count = 9;
  for (let index = 0; index < count; index++) {
    const x = random(index * 3) * width;
    const y = random(index * 3 + 1) * height;
    const scale = 40 + random(index * 3 + 2) * Math.min(width, height) * 0.5;
    const fill = color(index);
    if (options.style === "blobs")
      shapes.push(
        `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${scale.toFixed(0)}" fill="${fill}" opacity="0.55"/>`,
      );
    else if (options.style === "rings")
      shapes.push(
        `<circle cx="${x.toFixed(0)}" cy="${y.toFixed(0)}" r="${scale.toFixed(0)}" fill="none" stroke="${fill}" stroke-width="${(2 + random(index) * 8).toFixed(1)}" opacity="0.7"/>`,
      );
    else if (options.style === "grid")
      shapes.push(
        `<rect x="${x.toFixed(0)}" y="${y.toFixed(0)}" width="${(scale * 0.5).toFixed(0)}" height="${(scale * 0.5).toFixed(0)}" rx="6" fill="${fill}" opacity="0.6"/>`,
      );
    else
      shapes.push(
        `<path d="M0 ${y.toFixed(0)} Q${(width / 2).toFixed(0)} ${(y - scale).toFixed(0)} ${width} ${y.toFixed(0)}" fill="none" stroke="${fill}" stroke-width="${(2 + random(index) * 6).toFixed(1)}" opacity="0.6"/>`,
      );
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Abstract background"><rect width="${width}" height="${height}" fill="${options.colors[0] ?? "#111"}"/><g>${shapes.join("")}</g></svg>`;
}

const AVATAR_PALETTES = [
  ["#d3fa72", "#1c2b1d", "#0f6b3d"],
  ["#ffd166", "#3a2a12", "#b45309"],
  ["#a5b4fc", "#1e1b4b", "#4338ca"],
  ["#fda4af", "#4c0519", "#be123c"],
  ["#67e8f9", "#083344", "#0e7490"],
  ["#fdba74", "#431407", "#c2410c"],
];

export function avatarSvg(options: {
  seed: string;
  style: "identicon" | "initials" | "rings";
  size: number;
  background: string;
}): string {
  const hash = [...options.seed].reduce(
    (sum, character) => (sum * 31 + character.charCodeAt(0)) >>> 0,
    7,
  );
  const palette = AVATAR_PALETTES[hash % AVATAR_PALETTES.length] as string[];
  const background = options.background || (palette[1] as string);
  const size = options.size;
  if (options.style === "initials") {
    const initials =
      options.seed
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((word) => word[0]?.toUpperCase() ?? "")
        .join("") || "U";
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="Initials avatar ${escapeXml(initials)}"><rect width="100" height="100" rx="24" fill="${background}"/><text x="50" y="62" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="700" font-size="38" fill="${palette[0]}">${escapeXml(initials)}</text></svg>`;
  }
  if (options.style === "rings") {
    const rings = Array.from({ length: 4 }, (_, index) => {
      const radius = 14 + index * 10;
      const color = palette[(hash + index) % palette.length] as string;
      return `<circle cx="50" cy="50" r="${radius}" fill="none" stroke="${color}" stroke-width="${3 + ((hash >> index) % 4)}" opacity="0.9"/>`;
    }).join("");
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="Ring avatar"><rect width="100" height="100" rx="24" fill="${background}"/>${rings}</svg>`;
  }
  const cells: string[] = [];
  for (let row = 0; row < 5; row++) {
    for (let col = 0; col < 3; col++) {
      const bit = (hash >> ((row * 3 + col) % 28)) & 1;
      if (!bit) continue;
      const color = palette[(row + col + hash) % palette.length] as string;
      cells.push(
        `<rect x="${14 + col * 15}" y="${14 + row * 15}" width="13" height="13" rx="3" fill="${color}"/>`,
      );
      if (col < 2)
        cells.push(
          `<rect x="${14 + (4 - col) * 15}" y="${14 + row * 15}" width="13" height="13" rx="3" fill="${color}"/>`,
        );
    }
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 100 100" role="img" aria-label="Identicon avatar"><rect width="100" height="100" rx="24" fill="${background}"/>${cells.join("")}</svg>`;
}

export function initialsLogoSvg(options: {
  initials: string;
  shape: "circle" | "rounded" | "hexagon";
  foreground: string;
  background: string;
  secondary: string;
  size: number;
}): string {
  const initials = options.initials.trim().slice(0, 3).toUpperCase();
  if (!initials) throw new Error("Enter 1–3 initials.");
  const shape =
    options.shape === "circle"
      ? `<circle cx="50" cy="50" r="48" fill="${options.background}"/>`
      : options.shape === "hexagon"
        ? `<path d="M50 2 95 26v48L50 98 5 74V26z" fill="${options.background}"/>`
        : `<rect width="100" height="100" rx="24" fill="${options.background}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${options.size}" height="${options.size}" viewBox="0 0 100 100" role="img" aria-label="Initials logo ${escapeXml(initials)}">${shape}<circle cx="72" cy="28" r="10" fill="${options.secondary}" opacity="0.9"/><text x="50" y="60" text-anchor="middle" font-family="system-ui, sans-serif" font-weight="800" font-size="${initials.length > 2 ? 30 : 38}" fill="${options.foreground}">${escapeXml(initials)}</text></svg>`;
}

const ICONS: Record<string, string> = {
  bolt: "M13 2 4 14h6l-1 8 9-12h-6z",
  star: "M12 2l2.9 6.3 6.9.8-5.1 4.7 1.4 6.8-6.1-3.4-6.1 3.4 1.4-6.8L2.2 9.1l6.9-.8z",
  heart:
    "M12 21s-7-4.6-9.4-9A5.4 5.4 0 0 1 12 6a5.4 5.4 0 0 1 9.4 6c-2.4 4.4-9.4 9-9.4 9z",
  check: "M4 12l5 5L20 6",
  arrow: "M7 17 17 7M8 7h9v9",
  plus: "M12 5v14M5 12h14",
  chat: "M4 5h16v11H9l-5 4z",
  location: "M12 22s7-6.1 7-12A7 7 0 0 0 5 10c0 5.9 7 12 7 12z",
  mail: "M3 6h18v12H3zM3 7l9 7 9-7",
  lock: "M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3",
  calendar: "M4 6h16v14H4zM4 10h16M8 3v5M16 3v5",
  leaf: "M5 19C5 9 13 5 20 4c-1 7-5 15-15 15zM5 19c3-6 7-9 11-11",
};

export const ICON_NAMES = Object.keys(ICONS);

export function iconSvg(options: {
  icon: string;
  size: number;
  stroke: string;
  background: string;
  strokeWidth: number;
  rounded: boolean;
}): string {
  const path = ICONS[options.icon];
  if (!path) throw new Error(`Unknown icon "${options.icon}".`);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${options.size}" height="${options.size}" viewBox="0 0 100 100" role="img" aria-label="${escapeXml(options.icon)} icon"><rect width="100" height="100" rx="${options.rounded ? 22 : 0}" fill="${options.background}"/><g transform="translate(22 22) scale(2.33)"><path d="${path}" fill="none" stroke="${options.stroke}" stroke-width="${options.strokeWidth}" stroke-linecap="round" stroke-linejoin="round"/></g></svg>`;
}

export function ensureColors(
  values: readonly string[],
  fallback: string,
): string[] {
  const colors = values
    .map((value) => value.trim())
    .filter(Boolean)
    .map((value) => assertColor(value, "Colour"));
  return colors.length ? colors : [fallback];
}

export function svgDataUri(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
