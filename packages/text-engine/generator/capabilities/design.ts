/** Group C: design and visual asset generators. */
import {
  assertColor,
  color,
  number,
  ok,
  optionalNumber,
  optionalString,
  parseList,
  seededRandom,
  select,
  text,
} from "../core.ts";
import {
  contrastRatio,
  gradientCss,
  gradientSvg,
  hslToHex,
  hexToHsl,
  meshGradientSvg,
  paletteCss,
  paletteFor,
  readableInk,
  shiftLightness,
  swatchSvg,
  PALETTE_SCHEMES,
  type PaletteScheme,
} from "../colors.ts";
import {
  abstractBackgroundSvg,
  avatarSvg,
  backgroundPatternSvg,
  blobSvg,
  ensureColors,
  geometricPatternSvg,
  ICON_NAMES,
  iconSvg,
  initialsLogoSvg,
  waveSvg,
} from "../graphics.ts";
import type { GeneratorInput } from "../types.ts";
import {
  jsonArtifact,
  svgArtifact,
  textArtifact,
  type CapabilityDraft,
} from "./shared.ts";

function visual(
  svg: string,
  name: string,
  details: Record<string, string | number | boolean | null>,
  extras: {
    css?: string;
    json?: unknown;
    table?: { columns: string[]; rows: (string | number)[][] };
    warnings?: string[];
    assumptions?: string[];
  } = {},
) {
  return ok(svg, "svg", details, {
    preview: { kind: "svg", value: svg },
    artifacts: [
      svgArtifact(name, svg),
      ...(extras.css
        ? [textArtifact(`${name}-styles`, extras.css, "css", "text/css")]
        : []),
      ...(extras.json !== undefined
        ? [jsonArtifact(`${name}-data`, extras.json)]
        : []),
    ],
    ...(extras.table ? { table: extras.table } : {}),
    warnings: extras.warnings ?? [],
    assumptions: extras.assumptions ?? [],
  });
}

const palette: CapabilityDraft = {
  id: "palette",
  label: "Color Palette Generator",
  description:
    "Build harmonious colour palettes from a base colour using colour-theory schemes.",
  keywords: ["color", "palette", "design", "brand", "css"],
  fields: [
    color("baseColor", "Base colour", "#3b6f5a"),
    select("scheme", "Scheme", "analogous", PALETTE_SCHEMES),
    number("count", "Colours", 5, 2, 8),
    text("seed", "Seed", "utilora"),
  ],
  example: { baseColor: "#3b6f5a", scheme: "analogous", count: 5 },
  assumptions: [
    "Palettes are generated with colour-theory hue rotations; check contrast before using them for text.",
  ],
  formats: ["CSS", "JSON", "SVG"],
  handler: (input) => {
    const base = assertColor(
      optionalString(input, "baseColor", "#3b6f5a"),
      "Base colour",
    );
    const scheme = (optionalString(input, "scheme", "analogous") ||
      "analogous") as PaletteScheme;
    if (!PALETTE_SCHEMES.includes(scheme))
      throw new Error("Unknown palette scheme.");
    const count = optionalNumber(input, "count", 5, 2, 8);
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const colors = paletteFor(base, scheme, count, random);
    const css = paletteCss(colors);
    return visual(
      swatchSvg(colors),
      "palette",
      {
        colors: colors.length,
        scheme,
        base,
      },
      {
        css,
        json: { base, scheme, colors },
        table: {
          columns: ["#", "Hex", "HSL", "Contrast with ink"],
          rows: colors.map((value, index) => {
            const hsl = hexToHsl(value);
            return [
              index + 1,
              value,
              `${Math.round(hsl.h)}° ${Math.round(hsl.s)}% ${Math.round(hsl.l)}%`,
              `${contrastRatio(value, readableInk(value)).toFixed(2)}:1`,
            ];
          }),
        },
      },
    );
  },
};

function relatedPalette(
  id: string,
  label: string,
  description: string,
  keywords: string[],
  rotate: (input: ReturnType<typeof fieldsToValues>) => string[],
  fields: CapabilityDraft["fields"],
  example: Record<string, string | number>,
): CapabilityDraft {
  return {
    id,
    label,
    description,
    keywords,
    fields,
    example,
    assumptions: [
      "Generated colours are a starting point; verify contrast for real interfaces.",
    ],
    formats: ["CSS", "JSON", "SVG"],
    handler: (input) => {
      const values = fieldsToValues(input);
      const colors = rotate(values);
      return visual(
        swatchSvg(colors),
        id,
        { colors: colors.length, base: values.base },
        {
          css: paletteCss(colors),
          json: { base: values.base, colors },
          table: {
            columns: ["#", "Hex"],
            rows: colors.map((value, index) => [index + 1, value]),
          },
        },
      );
    },
  };
}

function fieldsToValues(input: GeneratorInput): {
  base: string;
  count: number;
  angle: number;
} {
  return {
    base: assertColor(
      optionalString(input, "baseColor", "#3b6f5a"),
      "Base colour",
    ),
    count: optionalNumber(input, "count", 5, 2, 10),
    angle: optionalNumber(input, "angle", 30, 5, 120),
  };
}

const complementary = relatedPalette(
  "complementary_color",
  "Complementary Color Generator",
  "Find the opposite colour on the wheel plus supporting accents.",
  ["color", "complement", "contrast"],
  ({ base, count }) => {
    const hsl = hexToHsl(base);
    const primary = hslToHex({ ...hsl, h: hsl.h + 180 });
    return [
      base,
      primary,
      ...Array.from({ length: count - 2 }, (_, index) =>
        hslToHex({
          h: hsl.h + 180 + (index + 1) * 12,
          s: hsl.s,
          l: Math.min(92, Math.max(12, hsl.l + (index + 1) * 6)),
        }),
      ),
    ];
  },
  [
    color("baseColor", "Base colour", "#3b6f5a"),
    number("count", "Colours", 4, 2, 10),
  ],
  { baseColor: "#3b6f5a", count: 4 },
);

const analogous = relatedPalette(
  "analogous_color",
  "Analogous Color Generator",
  "Create neighbouring colours for calm, cohesive designs.",
  ["color", "analogous", "harmony"],
  ({ base, count, angle }) => {
    const hsl = hexToHsl(base);
    return Array.from({ length: count }, (_, index) =>
      hslToHex({ ...hsl, h: hsl.h + (index - (count - 1) / 2) * angle }),
    );
  },
  [
    color("baseColor", "Base colour", "#3b6f5a"),
    number("count", "Colours", 5, 2, 10),
    number("angle", "Hue step", 30, 5, 120),
  ],
  { baseColor: "#3b6f5a", count: 5, angle: 30 },
);

const shades: CapabilityDraft = {
  id: "color_shades",
  label: "Color Shade Generator",
  description: "Darken a colour into a usable shade ramp.",
  keywords: ["color", "shade", "dark", "ramp"],
  fields: [
    color("baseColor", "Base colour", "#3b6f5a"),
    number("count", "Shades", 6, 2, 10),
    number("step", "Lightness step", 8, 2, 20),
  ],
  example: { baseColor: "#3b6f5a", count: 6 },
  assumptions: [
    "Shades reduce HSL lightness while keeping hue and saturation.",
  ],
  formats: ["CSS", "JSON", "SVG"],
  handler: (input) => {
    const base = assertColor(
      optionalString(input, "baseColor", "#3b6f5a"),
      "Base colour",
    );
    const count = optionalNumber(input, "count", 6, 2, 10);
    const step = optionalNumber(input, "step", 8, 2, 20);
    const colors = Array.from({ length: count }, (_, index) =>
      shiftLightness(base, -(index + 1) * step),
    );
    return visual(
      swatchSvg(colors),
      "shades",
      { colors: count, base },
      {
        css: paletteCss(colors),
        json: { base, colors },
      },
    );
  },
};

const tints: CapabilityDraft = {
  id: "color_tints",
  label: "Color Tint Generator",
  description: "Lighten a colour into a tint ramp.",
  keywords: ["color", "tint", "light", "ramp"],
  fields: [
    color("baseColor", "Base colour", "#3b6f5a"),
    number("count", "Tints", 6, 2, 10),
    number("step", "Lightness step", 8, 2, 20),
  ],
  example: { baseColor: "#3b6f5a", count: 6 },
  assumptions: ["Tints raise HSL lightness while keeping hue and saturation."],
  formats: ["CSS", "JSON", "SVG"],
  handler: (input) => {
    const base = assertColor(
      optionalString(input, "baseColor", "#3b6f5a"),
      "Base colour",
    );
    const count = optionalNumber(input, "count", 6, 2, 10);
    const step = optionalNumber(input, "step", 8, 2, 20);
    const colors = Array.from({ length: count }, (_, index) =>
      shiftLightness(base, (index + 1) * step),
    );
    return visual(
      swatchSvg(colors),
      "tints",
      { colors: count, base },
      {
        css: paletteCss(colors),
        json: { base, colors },
      },
    );
  },
};

const gradient: CapabilityDraft = {
  id: "gradient",
  label: "Gradient Generator",
  description: "Design a linear or radial gradient and export CSS or SVG.",
  keywords: ["gradient", "css", "color", "background"],
  fields: [
    color("color1", "First colour", "#d3fa72"),
    color("color2", "Second colour", "#0eac81"),
    color("color3", "Third colour", "#8656f5"),
    number("angle", "Angle", 135, 0, 360),
    select("gradientType", "Type", "linear", ["linear", "radial"]),
    number("stops", "Colours used", 2, 2, 3),
  ],
  example: { color1: "#d3fa72", color2: "#0eac81", angle: 135 },
  assumptions: [
    "CSS gradients render differently across browsers at hard colour stops.",
  ],
  formats: ["CSS", "SVG"],
  handler: (input) => {
    const colors = [
      assertColor(optionalString(input, "color1", "#d3fa72"), "First colour"),
      assertColor(optionalString(input, "color2", "#0eac81"), "Second colour"),
      assertColor(optionalString(input, "color3", "#8656f5"), "Third colour"),
    ].slice(0, optionalNumber(input, "stops", 2, 2, 3));
    const angle = optionalNumber(input, "angle", 135, 0, 360);
    const type =
      optionalString(input, "gradientType", "linear") === "radial"
        ? "radial"
        : "linear";
    const css = `background: ${gradientCss(colors, angle, type)};`;
    const svg = gradientSvg(colors, angle, type);
    return visual(
      svg,
      "gradient",
      { colors: colors.length, angle, type },
      {
        css,
        json: { colors, angle, type },
      },
    );
  },
};

const mesh: CapabilityDraft = {
  id: "mesh_gradient",
  label: "Mesh Gradient Generator",
  description: "Create a soft multi-colour mesh gradient as an SVG.",
  keywords: ["mesh", "gradient", "background", "svg"],
  fields: [
    text(
      "colors",
      "Colours (comma separated)",
      "#d3fa72, #0eac81, #8656f5, #f59e0b",
    ),
    number("blobs", "Blobs", 6, 3, 12),
    text("seed", "Seed", "utilora"),
    number("width", "Width", 720, 160, 2048),
    number("height", "Height", 420, 160, 2048),
  ],
  example: { colors: "#d3fa72, #0eac81, #8656f5", blobs: 6 },
  assumptions: [
    "The SVG uses a Gaussian blur filter; raster export happens in the browser.",
  ],
  formats: ["SVG", "CSS"],
  handler: (input) => {
    const colors = ensureColors(
      parseList(
        optionalString(input, "colors", "#d3fa72, #0eac81, #8656f5"),
        8,
      ),
      "#d3fa72",
    );
    const blobs = optionalNumber(input, "blobs", 6, 3, 12);
    const seed = optionalString(input, "seed", "utilora", 100);
    const width = optionalNumber(input, "width", 720, 160, 2048);
    const height = optionalNumber(input, "height", 420, 160, 2048);
    const random = seededRandom(seed);
    const svg = meshGradientSvg(colors, blobs, seed, width, height, random);
    return visual(
      svg,
      "mesh-gradient",
      { colors: colors.length, blobs, seed },
      {
        css: `background: ${colors[0]}; background-image: ${gradientCss(colors, 120, "linear")};`,
        json: { colors, blobs, seed },
      },
    );
  },
};

const wave: CapabilityDraft = {
  id: "svg_wave",
  label: "SVG Wave Generator",
  description: "Generate layered smooth wave shapes for headers and dividers.",
  keywords: ["svg", "wave", "divider", "header"],
  fields: [
    number("width", "Width", 720, 160, 2048),
    number("height", "Height", 320, 80, 1200),
    number("amplitude", "Amplitude", 42, 4, 160),
    number("frequency", "Frequency", 1.4, 0.2, 4),
    number("layers", "Layers", 4, 1, 8),
    text("colors", "Colours", "#d3fa72, #a7e85a, #7ac943, #4fa83a"),
    text("seed", "Seed", "utilora"),
  ],
  example: { width: 720, height: 320, layers: 4 },
  assumptions: ["Waves are procedural, original geometry."],
  formats: ["SVG"],
  handler: (input) => {
    const colors = ensureColors(
      parseList(
        optionalString(input, "colors", "#d3fa72, #a7e85a, #7ac943, #4fa83a"),
        8,
      ),
      "#d3fa72",
    );
    const seedText = optionalString(input, "seed", "utilora", 100);
    const svg = waveSvg({
      width: optionalNumber(input, "width", 720, 160, 2048),
      height: optionalNumber(input, "height", 320, 80, 1200),
      amplitude: optionalNumber(input, "amplitude", 42, 4, 160),
      frequency: optionalNumber(input, "frequency", 1.4, 0.2, 4),
      layers: optionalNumber(input, "layers", 4, 1, 8),
      colors,
      seed: seededRandom(seedText)() * 10,
    });
    return visual(svg, "wave", {
      layers: optionalNumber(input, "layers", 4, 1, 8),
    });
  },
};

const blob: CapabilityDraft = {
  id: "svg_blob",
  label: "SVG Blob Generator",
  description: "Create organic blob shapes for illustrations and backgrounds.",
  keywords: ["svg", "blob", "shape", "organic"],
  fields: [
    number("size", "Size", 480, 80, 1200),
    number("points", "Points", 7, 3, 12),
    number("variance", "Variance", 0.45, 0, 1),
    color("fill", "Blob colour", "#d3fa72"),
    color("background", "Background", "#ffffff"),
    text("seed", "Seed", "utilora"),
  ],
  example: { size: 480, points: 7, seed: "utilora" },
  assumptions: ["Blobs are procedural and deterministic for the same seed."],
  formats: ["SVG"],
  handler: (input) => {
    const seed = optionalString(input, "seed", "utilora", 100);
    const svg = blobSvg({
      size: optionalNumber(input, "size", 480, 80, 1200),
      points: optionalNumber(input, "points", 7, 3, 12),
      variance: optionalNumber(input, "variance", 0.45, 0, 1),
      color: assertColor(
        optionalString(input, "fill", "#d3fa72"),
        "Blob colour",
      ),
      background: assertColor(
        optionalString(input, "background", "#ffffff"),
        "Background",
      ),
      seed: seededRandom(seed)() * 20,
    });
    return visual(svg, "blob", {
      points: optionalNumber(input, "points", 7, 3, 12),
      seed,
    });
  },
};

const geometric: CapabilityDraft = {
  id: "geometric_pattern",
  label: "Geometric Pattern Generator",
  description: "Produce a tiling geometric SVG pattern.",
  keywords: ["svg", "pattern", "geometric", "background"],
  fields: [
    select("pattern", "Pattern", "triangles", [
      "triangles",
      "hexagons",
      "dots",
      "grid",
      "diamonds",
    ]),
    number("size", "Size", 640, 120, 1600),
    number("spacing", "Tile spacing", 48, 12, 160),
    number("strokeWidth", "Stroke width", 1.5, 0.5, 8),
    color("foreground", "Foreground", "#1c2b1d"),
    color("background", "Background", "#d3fa72"),
  ],
  example: { pattern: "triangles", spacing: 48 },
  assumptions: ["Patterns are original procedural geometry."],
  formats: ["SVG"],
  handler: (input) => {
    const pattern = optionalString(input, "pattern", "triangles") as
      "triangles" | "hexagons" | "dots" | "grid" | "diamonds";
    if (
      !["triangles", "hexagons", "dots", "grid", "diamonds"].includes(pattern)
    )
      throw new Error("Unknown geometric pattern.");
    const svg = geometricPatternSvg({
      pattern,
      size: optionalNumber(input, "size", 640, 120, 1600),
      spacing: optionalNumber(input, "spacing", 48, 12, 160),
      strokeWidth: optionalNumber(input, "strokeWidth", 1.5, 0.5, 8),
      foreground: assertColor(
        optionalString(input, "foreground", "#1c2b1d"),
        "Foreground",
      ),
      background: assertColor(
        optionalString(input, "background", "#d3fa72"),
        "Background",
      ),
    });
    return visual(svg, `${pattern}-pattern`, { pattern });
  },
};

const backgroundPattern: CapabilityDraft = {
  id: "background_pattern",
  label: "Background Pattern Generator",
  description: "Generate CSS-ready tiling background patterns.",
  keywords: ["background", "pattern", "css", "svg"],
  fields: [
    select("pattern", "Pattern", "diagonal", [
      "stripes",
      "checker",
      "diagonal",
      "crosshatch",
      "scales",
    ]),
    number("size", "Size", 640, 120, 1600),
    number("tile", "Tile", 24, 6, 120),
    color("foreground", "Foreground", "#1c2b1d"),
    color("background", "Background", "#f7f7f7"),
  ],
  example: { pattern: "diagonal", tile: 24 },
  assumptions: ["The SVG can be used directly or as a CSS background image."],
  formats: ["SVG", "CSS"],
  handler: (input) => {
    const pattern = optionalString(input, "pattern", "diagonal") as
      "stripes" | "checker" | "diagonal" | "crosshatch" | "scales";
    if (
      !["stripes", "checker", "diagonal", "crosshatch", "scales"].includes(
        pattern,
      )
    )
      throw new Error("Unknown background pattern.");
    const foreground = assertColor(
      optionalString(input, "foreground", "#1c2b1d"),
      "Foreground",
    );
    const background = assertColor(
      optionalString(input, "background", "#f7f7f7"),
      "Background",
    );
    const tile = optionalNumber(input, "tile", 24, 6, 120);
    const svg = backgroundPatternSvg({
      pattern,
      size: optionalNumber(input, "size", 640, 120, 1600),
      tile,
      foreground,
      background,
    });
    const css = `background-color: ${background}; background-image: url("data:image/svg+xml,${encodeURIComponent(svg)}"); background-size: ${tile}px ${tile}px;`;
    return visual(svg, `${pattern}-background`, { pattern, tile }, { css });
  },
};

const abstractBackground: CapabilityDraft = {
  id: "abstract_background",
  label: "Abstract Background Generator",
  description: "Compose an abstract background from seeded shapes.",
  keywords: ["abstract", "background", "svg", "hero"],
  fields: [
    select("style", "Style", "blobs", ["blobs", "rings", "grid", "waves"]),
    number("width", "Width", 960, 200, 2048),
    number("height", "Height", 540, 200, 2048),
    text("colors", "Colours", "#0f172a, #d3fa72, #0eac81, #8656f5"),
    text("seed", "Seed", "utilora"),
  ],
  example: { style: "blobs", seed: "utilora" },
  assumptions: ["Compositions are procedural and deterministic for a seed."],
  formats: ["SVG"],
  handler: (input) => {
    const style = optionalString(input, "style", "blobs") as
      "blobs" | "rings" | "grid" | "waves";
    if (!["blobs", "rings", "grid", "waves"].includes(style))
      throw new Error("Unknown abstract style.");
    const seedText = optionalString(input, "seed", "utilora", 100);
    const svg = abstractBackgroundSvg({
      style,
      width: optionalNumber(input, "width", 960, 200, 2048),
      height: optionalNumber(input, "height", 540, 200, 2048),
      colors: ensureColors(
        parseList(
          optionalString(input, "colors", "#0f172a, #d3fa72, #0eac81, #8656f5"),
          8,
        ),
        "#0f172a",
      ),
      seed: Math.floor(seededRandom(seedText)() * 10_000),
    });
    return visual(svg, "abstract-background", { style, seed: seedText });
  },
};

const avatar: CapabilityDraft = {
  id: "avatar",
  label: "Avatar Generator",
  description: "Create deterministic identicon, initials or ring avatars.",
  keywords: ["avatar", "profile", "identicon", "initials"],
  fields: [
    text("seed", "Name or seed", "Avery Okafor"),
    select("style", "Style", "identicon", ["identicon", "initials", "rings"]),
    number("size", "Size", 240, 64, 1024),
    color("background", "Background", ""),
  ],
  example: { seed: "Avery Okafor", style: "identicon" },
  assumptions: [
    "Avatars are generated from a hash of the seed and are not biometric.",
  ],
  formats: ["SVG"],
  handler: (input) => {
    const seed = optionalString(input, "seed", "Utilora", 120);
    const style = optionalString(input, "style", "identicon") as
      "identicon" | "initials" | "rings";
    if (!["identicon", "initials", "rings"].includes(style))
      throw new Error("Unknown avatar style.");
    const background = optionalString(input, "background", "");
    const svg = avatarSvg({
      seed,
      style,
      size: optionalNumber(input, "size", 240, 64, 1024),
      background: background ? assertColor(background, "Background") : "",
    });
    return visual(svg, `avatar-${seed}`, { style, seed });
  },
};

const initialsLogo: CapabilityDraft = {
  id: "initials_logo",
  label: "Initials Logo Generator",
  description: "Turn initials into a clean monogram logo.",
  keywords: ["logo", "initials", "monogram", "brand"],
  fields: [
    text("initials", "Initials", "UL"),
    select("shape", "Shape", "rounded", ["circle", "rounded", "hexagon"]),
    color("foreground", "Text", "#1c2b1d"),
    color("background", "Background", "#d3fa72"),
    color("secondary", "Accent", "#0eac81"),
    number("size", "Size", 240, 64, 1024),
  ],
  example: { initials: "UL", shape: "rounded" },
  assumptions: [
    "A monogram is a starting point, not a trademark-clear brand identity.",
  ],
  formats: ["SVG"],
  handler: (input) => {
    const svg = initialsLogoSvg({
      initials: optionalString(input, "initials", "UL", 3),
      shape: optionalString(input, "shape", "rounded") as
        "circle" | "rounded" | "hexagon",
      foreground: assertColor(
        optionalString(input, "foreground", "#1c2b1d"),
        "Text",
      ),
      background: assertColor(
        optionalString(input, "background", "#d3fa72"),
        "Background",
      ),
      secondary: assertColor(
        optionalString(input, "secondary", "#0eac81"),
        "Accent",
      ),
      size: optionalNumber(input, "size", 240, 64, 1024),
    });
    return visual(svg, "initials-logo", {
      initials: optionalString(input, "initials", "UL", 3).toUpperCase(),
    });
  },
};

const icon: CapabilityDraft = {
  id: "icon",
  label: "Icon Generator",
  description:
    "Generate a simple app or feature icon from a built-in symbol set.",
  keywords: ["icon", "symbol", "app", "svg"],
  fields: [
    select("icon", "Symbol", "bolt", ICON_NAMES),
    number("size", "Size", 160, 32, 1024),
    color("stroke", "Stroke", "#1c2b1d"),
    color("background", "Background", "#d3fa72"),
    number("strokeWidth", "Stroke width", 5, 1, 12),
    select("corner", "Corner", "rounded", ["rounded", "square"]),
  ],
  example: { icon: "bolt" },
  assumptions: [
    "Icons are simple original line symbols, not a full icon library.",
  ],
  formats: ["SVG"],
  handler: (input) => {
    const name = optionalString(input, "icon", "bolt", 40);
    const svg = iconSvg({
      icon: name,
      size: optionalNumber(input, "size", 160, 32, 1024),
      stroke: assertColor(optionalString(input, "stroke", "#1c2b1d"), "Stroke"),
      background: assertColor(
        optionalString(input, "background", "#d3fa72"),
        "Background",
      ),
      strokeWidth: optionalNumber(input, "strokeWidth", 5, 1, 12),
      rounded: optionalString(input, "corner", "rounded") !== "square",
    });
    return visual(svg, `icon-${name}`, { icon: name });
  },
};

export const DESIGN_CAPABILITIES: CapabilityDraft[] = [
  palette,
  complementary,
  analogous,
  shades,
  tints,
  gradient,
  mesh,
  wave,
  blob,
  geometric,
  backgroundPattern,
  abstractBackground,
  avatar,
  initialsLogo,
  icon,
];
