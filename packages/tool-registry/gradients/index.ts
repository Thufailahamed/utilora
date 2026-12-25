// Platform-neutral gradient library contract: types, safe CSS checks, rendering
// markup, colour maths, search and similarity. Data lives in catalog.json and is
// written only by scripts/gradients/import.ts (openly licensed sources) and
// scripts/gradients/studio.ts (Utilora originals, drawn by studio.ts).

export type Layer = {
  image: string;
  size?: string;
  position?: string;
  repeat?: string;
  blend?: string;
  blur?: number;
  opacity?: number;
};

export type Gradient = {
  id: string;
  name: string;
  source: string;
  creator: string;
  sourceUrl: string;
  license: string;
  /** Source-specific provenance or restriction note shown to users. */
  note?: string;
  type: "linear" | "radial" | "conic" | "layered" | "raster";
  css?: { base: string; layers: Layer[]; grain?: boolean };
  file?: {
    path: string;
    preview: string;
    width: number;
    height: number;
    bytes: number;
    sha256: string;
  };
  colors: string[];
  categories: string[];
  /** 8x8 RGB thumbnail of the rendered design, hex encoded. */
  grid: string;
  /** False for plain two or three stop linear fades. */
  rich: boolean;
  /** Other approved sources publishing a visually identical design. */
  alsoIn?: string[];
};

export type GradientSummary = Gradient;

/** Width in CSS pixels at which layer blur radii were authored. */
export const BLUR_REFERENCE_WIDTH = 400;

const FUNCTIONS = new Set([
  "linear-gradient",
  "radial-gradient",
  "conic-gradient",
  "repeating-linear-gradient",
  "repeating-radial-gradient",
  "repeating-conic-gradient",
  "rgb",
  "rgba",
  "hsl",
  "hsla",
  "oklch",
  "oklab",
  "calc",
]);

/** Allow only gradient and colour syntax: no url(), var(), quotes or markup. */
export function isSafeGradientValue(value: string): boolean {
  if (!value || value.length > 6000) return false;
  if (!/^[a-zA-Z0-9#%(),.\s\-+/*]*$/.test(value)) return false;
  if (value.includes("/*")) return false;
  let depth = 0;
  for (const char of value) {
    if (char === "(") depth++;
    if (char === ")" && --depth < 0) return false;
  }
  if (depth !== 0) return false;
  for (const match of value.matchAll(/([a-zA-Z-]*)\(/g)) {
    if (!FUNCTIONS.has(match[1]!.toLowerCase())) return false;
  }
  return true;
}

export const BLEND_MODES = new Set([
  "normal",
  "multiply",
  "screen",
  "overlay",
  "darken",
  "lighten",
  "color-dodge",
  "color-burn",
  "hard-light",
  "soft-light",
  "difference",
  "exclusion",
  "hue",
  "saturation",
  "color",
  "luminosity",
  "plus-lighter",
]);

export function isSafeCss(css: NonNullable<Gradient["css"]>): boolean {
  const simple = /^[a-zA-Z0-9%.\s,-]*$/;
  return (
    isSafeGradientValue(css.base) &&
    css.layers.length <= 16 &&
    css.layers.every(
      (l) =>
        isSafeGradientValue(l.image) &&
        [l.size, l.position, l.repeat].every((v) => !v || simple.test(v)) &&
        (!l.blend ||
          l.blend.split(",").every((b) => BLEND_MODES.has(b.trim()))) &&
        (l.blur === undefined || (l.blur >= 0 && l.blur <= 200)) &&
        (l.opacity === undefined || (l.opacity >= 0 && l.opacity <= 1)),
    )
  );
}

const GRAIN = (w: number, h: number) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" style="position:absolute;inset:0;mix-blend-mode:overlay;opacity:.85"><filter id="g"><feTurbulence type="fractalNoise" baseFrequency="0.7" numOctaves="4" stitchTiles="stitch"/><feColorMatrix type="matrix" values="0.181 0.608 0.061 0 0.075 0.181 0.608 0.061 0 0.075 0.181 0.608 0.061 0 0.075 0 0 0 1 0"/></filter><rect width="100%" height="100%" filter="url(#g)"/></svg>`;

const layerStyle = (l: Layer, width: number) =>
  [
    "position:absolute",
    "inset:0",
    `background-image:${l.image}`,
    l.size && `background-size:${l.size}`,
    l.position && `background-position:${l.position}`,
    l.repeat && `background-repeat:${l.repeat}`,
    l.blend && `mix-blend-mode:${l.blend.split(",")[0]}`,
    l.blend?.includes(",") && `background-blend-mode:${l.blend}`,
    l.blur && `filter:blur(${(l.blur * width) / BLUR_REFERENCE_WIDTH}px)`,
    l.opacity !== undefined && l.opacity !== 1 && `opacity:${l.opacity}`,
  ]
    .filter(Boolean)
    .join(";");

/** XHTML for a definition at a pixel size. Callers must pass validated CSS. */
export function cssMarkup(
  css: NonNullable<Gradient["css"]>,
  width: number,
  height: number,
): string {
  // Authored at a 400px reference width and scaled, so grain and fixed pixel
  // sizes keep the same appearance at every export resolution.
  const scale = width / BLUR_REFERENCE_WIDTH;
  const w = BLUR_REFERENCE_WIDTH;
  const h = Math.round(height / scale);
  const layers = css.layers
    .map((l) => `<div style="${layerStyle(l, w)}"></div>`)
    .join("");
  return `<div xmlns="http://www.w3.org/1999/xhtml" style="width:${w}px;height:${h}px;transform:scale(${scale});transform-origin:0 0"><div style="position:relative;width:${w}px;height:${h}px;overflow:hidden;isolation:isolate;background:${css.base}">${layers}${css.grain ? GRAIN(w, h) : ""}</div></div>`;
}

/** Self-contained SVG that renders the original CSS through foreignObject. */
export function cssSvg(
  css: NonNullable<Gradient["css"]>,
  width: number,
  height: number,
): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><foreignObject width="100%" height="100%">${cssMarkup(css, width, height)}</foreignObject></svg>`;
}

/** Copyable CSS. Exact for one layer; layered designs list every layer. */
export function cssText(g: Gradient): string | null {
  const css = g.css;
  if (!css) return null;
  const extra = (l: Layer) =>
    [
      l.size && `  background-size: ${l.size};`,
      l.position && `  background-position: ${l.position};`,
      l.repeat && `  background-repeat: ${l.repeat};`,
      l.blend?.includes(",") && `  background-blend-mode: ${l.blend};`,
    ].filter(Boolean) as string[];
  const header = `/* ${g.name} by ${g.creator} (${g.license}) ${g.sourceUrl} */`;
  const [first] = css.layers;
  if (css.layers.length === 1 && first && !css.grain && !first.blur) {
    const lines = [
      `  background-color: ${css.base};`,
      `  background-image: ${first.image};`,
      ...extra(first),
    ];
    return `${header}\n.gradient {\n${lines.join("\n")}\n}\n`;
  }
  const blocks = css.layers.map((l, i) => {
    const lines = [
      `  position: absolute;`,
      `  inset: 0;`,
      `  background-image: ${l.image};`,
      ...extra(l),
      l.blend && !l.blend.includes(",") && `  mix-blend-mode: ${l.blend};`,
      l.blur && `  filter: blur(${l.blur}px); /* authored for 400px width */`,
      l.opacity !== undefined && l.opacity !== 1 && `  opacity: ${l.opacity};`,
    ].filter(Boolean);
    return `.gradient > .layer-${i + 1} {\n${lines.join("\n")}\n}`;
  });
  const html = css.layers.map((_, i) => `<i class="layer-${i + 1}"></i>`);
  return `${header}\n/* HTML: <div class="gradient">${html.join("")}</div> */\n.gradient {\n  position: relative;\n  overflow: hidden;\n  isolation: isolate;\n  background: ${css.base};\n}\n${blocks.join("\n")}\n${css.grain ? "/* The source also applies an SVG feTurbulence grain overlay; SVG and PNG downloads include it. */\n" : ""}`;
}

export function hexToRgb(hex: string): [number, number, number] {
  const v = hex.replace("#", "");
  const full = v.length === 3 ? [...v].map((c) => c + c).join("") : v;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16)) as [
    number,
    number,
    number,
  ];
}

export function oklab(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const v = c / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Perceptual distance in OKLab; about 0 (same) to 1 (black to white). */
export function colorDistance(a: string, b: string): number {
  const x = oklab(a);
  const y = oklab(b);
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
}

/** Mean channel difference between two rendered thumbnails, 0 to 1. */
export function gridDistance(a: string, b: string): number {
  if (a.length !== b.length || !a) return 1;
  let total = 0;
  for (let i = 0; i < a.length; i += 2) {
    total += Math.abs(
      parseInt(a.slice(i, i + 2), 16) - parseInt(b.slice(i, i + 2), 16),
    );
  }
  return total / (a.length / 2) / 255;
}

export function similar<T extends Gradient>(all: T[], to: T, limit = 8): T[] {
  return all
    .filter((g) => g.id !== to.id)
    .map((g) => [gridDistance(g.grid, to.grid), g] as const)
    .sort((a, b) => a[0] - b[0])
    .slice(0, limit)
    .map(([, g]) => g);
}

export type GradientQuery = {
  q?: string;
  /** Every listed colour must be near a palette colour. */
  colors?: string[];
  category?: string;
  type?: string;
  source?: string;
  license?: string;
  format?: string;
  /** Minimum long-edge pixels; CSS designs render at any size. */
  minSize?: number;
  /** Source aspect ratio; CSS designs fit any ratio. */
  aspect?: "square" | "landscape" | "portrait";
};

export const formatsOf = (g: Gradient) =>
  g.css ? ["css", "json", "svg", "png"] : ["png", "webp"];

export const isHex = (value: string) =>
  /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value);

export function searchGradients<T extends Gradient>(
  all: T[],
  query: GradientQuery,
): T[] {
  const terms = (query.q ?? "").toLowerCase().split(/\s+/).filter(Boolean);
  const wanted = [
    ...(query.colors ?? []),
    ...terms.filter((t) => t.startsWith("#")),
  ]
    .filter(isHex)
    .map((c) => (c.startsWith("#") ? c : `#${c}`));
  const words = terms.filter((t) => !t.startsWith("#"));
  return all.filter((g) => {
    const text =
      `${g.name} ${g.creator} ${g.source} ${g.type} ${g.categories.join(" ")}`.toLowerCase();
    return (
      words.every((w) => text.includes(w)) &&
      wanted.every((c) => g.colors.some((p) => colorDistance(c, p) < 0.12)) &&
      (!query.category || g.categories.includes(query.category)) &&
      (!query.type || g.type === query.type) &&
      (!query.source || g.source === query.source) &&
      (!query.license || g.license === query.license) &&
      (!query.format || formatsOf(g).includes(query.format)) &&
      // Studio designs are redrawn at the export size, like CSS ones.
      (!query.minSize ||
        !g.file ||
        g.source === "utilora" ||
        Math.max(g.file.width, g.file.height) >= query.minSize) &&
      (!query.aspect ||
        !g.file ||
        (query.aspect === "square"
          ? g.file.width === g.file.height
          : query.aspect === "landscape"
            ? g.file.width > g.file.height
            : g.file.width < g.file.height))
    );
  });
}

/** Utilora Studio families. Shaders and palettes live in studio.ts. */
export const STUDIO_FAMILIES = [
  {
    slug: "beams",
    title: "Light Beams",
    word: "Beams",
    blurb: "Soft columns of light rising out of the dark.",
    tags: ["soft"],
  },
  {
    slug: "silk",
    title: "Silk",
    word: "Silk",
    blurb: "Folded satin with long, slow highlights.",
    tags: ["fluid"],
  },
  {
    slug: "dither",
    title: "Dither",
    word: "Dither",
    blurb: "Smooth light broken into an ordered pixel grid.",
    tags: ["geometric"],
  },
  {
    slug: "liquid",
    title: "Liquid",
    word: "Liquid",
    blurb: "Colour folded into itself like ink in water.",
    tags: ["fluid"],
  },
  {
    slug: "horizon",
    title: "Horizon",
    word: "Horizon",
    blurb: "A thin atmosphere glowing over a dark planet.",
    tags: ["cosmic"],
  },
  {
    slug: "mist",
    title: "Mist",
    word: "Mist",
    blurb: "Airy mesh blends with a trace of film grain.",
    tags: ["mesh", "soft", "grainy"],
  },
  {
    slug: "ember",
    title: "Ember",
    word: "Ember",
    blurb: "Grainy diagonal light across near black.",
    tags: ["grainy"],
  },
  {
    slug: "reeded",
    title: "Reeded Glass",
    word: "Glass",
    blurb: "Colour seen through ribbed, bending glass.",
    tags: ["glass", "geometric"],
  },
  {
    slug: "bloom",
    title: "Bloom",
    word: "Bloom",
    blurb: "Petals of light opening from a bright core.",
    tags: ["soft"],
  },
  {
    slug: "borealis",
    title: "Borealis",
    word: "Borealis",
    blurb: "Night sky curtains with fine vertical rays.",
    tags: ["aurora", "cosmic"],
  },
  {
    slug: "halo",
    title: "Halo",
    word: "Halo",
    blurb: "An iridescent ring floating in space.",
    tags: ["cosmic"],
  },
  {
    slug: "foil",
    title: "Foil",
    word: "Foil",
    blurb: "Holographic film with tight spectral bands.",
    tags: ["fluid"],
  },
] as const;

export const COLLECTIONS: readonly {
  slug: string;
  title: string;
  category: string;
  and?: string;
  blurb?: string;
}[] = [
  ...STUDIO_FAMILIES.map(({ slug, title, blurb }) => ({
    slug,
    title: `${title} Gradients`,
    category: slug,
    blurb,
  })),
  { slug: "grainy", title: "Grainy Gradients", category: "grainy" },
  {
    slug: "dark-aurora",
    title: "Dark Aurora",
    category: "aurora",
    and: "dark",
  },
  { slug: "soft-mesh", title: "Soft Mesh", category: "mesh" },
  { slug: "pastel-dreams", title: "Pastel Dreams", category: "pastel" },
  { slug: "neon", title: "Neon Gradients", category: "neon" },
  { slug: "dark", title: "Dark Gradient Backgrounds", category: "dark" },
  { slug: "sunset", title: "Sunset Gradients", category: "sunset" },
  { slug: "ocean", title: "Ocean Gradients", category: "ocean" },
  { slug: "monochrome", title: "Monochrome Gradients", category: "monochrome" },
  { slug: "conic", title: "Conic Gradients", category: "conic" },
];

export function inCollection(g: Gradient, slug: string): boolean {
  const c = COLLECTIONS.find((x) => x.slug === slug);
  return (
    !!c &&
    g.categories.includes(c.category) &&
    (!c.and || g.categories.includes(c.and))
  );
}
