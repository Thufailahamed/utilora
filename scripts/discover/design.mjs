// Publish reviewed design measurements: node scripts/discover/design.mjs <inspect-dir>
// Writes design.json plus scrolled and phone views as WebP. Colors read from the
// page styles are kept only when the published thumbnail also shows them. The
// remaining swatches come from the thumbnail's own pixels.
import { createRequire } from "node:module";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const source = process.argv[2];
if (!source) throw new Error("Pass the inspection directory.");
const root = fileURLToPath(new URL("../../", import.meta.url));
const next = createRequire(join(root, "apps/web/package.json")).resolve(
  "next/package.json",
);
const sharp = createRequire(next)("sharp");
const registry = join(root, "packages/tool-registry/discover");
const captures = JSON.parse(
  readFileSync(join(registry, "captures.json"), "utf8"),
);
const target = join(root, "apps/web/public/discover/pages");
mkdirSync(target, { recursive: true });

// Views rejected in review: advertising, popups, repeated intro screens, inferred locations, near duplicates,
// unloaded media, and pages that serve their desktop layout to phones.
const rejected = new Set([
  "2027-design-report-1",
  "2027-design-report-2",
  "a-list-apart-phone",
  "adhoc-studio-1",
  "adhoc-studio-phone",
  "armada-1",
  "armada-2",
  "armada-phone",
  "artis-concept-1",
  "artis-concept-2",
  "atlas-of-uzbekistan-1",
  "atlas-of-uzbekistan-2",
  "awwwards-1",
  "babs-vakwerkhuis-2",
  "breakpoint-tennis-club-phone",
  "coolors-2",
  "daddy-yankee-1",
  "daddy-yankee-2",
  "deriva-1",
  "deriva-2",
  "design-house-phone",
  "dont-board-me-1",
  "dont-board-me-2",
  "doubletake-1",
  "first-chair-1",
  "first-chair-2",
  "fonts-ninja-1",
  "fonts-ninja-2",
  "four-forty-1",
  "four-forty-2",
  "fwa-top-100-wallpapers-phone",
  "google-earth-phone",
  "hotel-du-tasso-1",
  "hotel-du-tasso-2",
  "ikea-phone",
  "infinity-socks-2",
  "jaguar-tcs-racing-2",
  "keanis-2",
  "krita-2",
  "kurasou-wakasa-phone",
  "luna-black-tattoos-1",
  "luna-black-tattoos-2",
  "mana-yerba-mate-2",
  "matteo-munno-1",
  "matteo-munno-2",
  "mohit-sharma-1",
  "mohit-sharma-2",
  "monet-100-1",
  "monet-100-2",
  "monolith-1",
  "monolith-phone",
  "monument-1",
  "movie-advent-phone",
  "no-mercy-michel-phone",
  "noomo-phone",
  "onion-creative-studio-phone",
  "penpot-2",
  "pointer-pointer-phone",
  "privalia-2",
  "red-dot-tours-1",
  "red-dot-tours-2",
  "red-dot-tours-phone",
  "sidewaysss-phone",
  "stackblitz-2",
  "star-party-silverlake-2",
  "stay-veluwe-1",
  "stay-veluwe-2",
  "studio-finity-1",
  "switched-on-1",
  "trello-2",
  "ublock-origin-2",
  "wikipedia-2",
  "wikipedia-phone",
  "wikivoyage-phone",
  "windowswap-2",
]);
// These run inside a canvas or custom elements, so page styles say little.
const opaque = new Set(["google-earth", "radio-garden", "earth-nullschool"]);

const linear = (v) =>
  v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4;
function lab([r, g, b]) {
  [r, g, b] = [linear(r), linear(g), linear(b)];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
const rgb = (hex) =>
  [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16));
const toHex = (c) =>
  "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const distance = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
const luminance = (hex) => {
  const [r, g, b] = rgb(hex).map(linear);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m);
  return (x + 0.05) / (y + 0.05);
};
async function pixels(file) {
  const { data, info } = await sharp(file)
    .removeAlpha()
    .resize(480, 360, { kernel: "nearest" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const bins = new Map();
  for (let i = 0; i < data.length; i += info.channels) {
    const c = [data[i], data[i + 1], data[i + 2]];
    const key = c.map((v) => v >> 4).join();
    const bin = bins.get(key) ?? { n: 0, sum: [0, 0, 0] };
    bin.n += 1;
    c.forEach((v, j) => (bin.sum[j] += v));
    bins.set(key, bin);
  }
  const total = info.width * info.height;
  return [...bins.values()].map((bin) => {
    const c = bin.sum.map((v) => v / bin.n);
    return { hex: toHex(c), lab: lab(c), share: bin.n / total };
  });
}
function palette(design, bins, trusted) {
  const share = (hex) => {
    const point = lab(rgb(hex));
    return bins
      .filter(
        (b) =>
          distance(b.lab, point) < 0.05 || distance(rgb(b.hex), rgb(hex)) < 24,
      )
      .reduce((sum, b) => sum + b.share, 0);
  };
  const colors = [];
  const add = (hex, role, gap = 0.06) => {
    const point = lab(rgb(hex));
    if (
      colors.length < 6 &&
      colors.every((c) => distance(lab(rgb(c.hex)), point) > gap)
    )
      colors.push({ hex, role });
  };
  if (trusted) {
    const base = design.backgrounds.find(([hex]) => share(hex) > 0.12)?.[0];
    if (base) {
      add(base, "Background");
      const ink = design.text.find(
        ([hex, weight]) =>
          weight > 0.04 && share(hex) > 0.0005 && contrast(hex, base) >= 4.5,
      );
      if (ink) add(ink[0], "Text");
      if (design.button && share(design.button.background) > 0.001)
        add(design.button.background, "Button");
      for (const [hex, weight] of design.backgrounds)
        if (weight > 0.04 && share(hex) > 0.03) add(hex, "Surface", 0.03);
    }
  }
  // Favor areas that are large or colorful, then keep the picks distinct.
  const merged = [];
  for (const bin of [...bins].sort((a, b) => b.share - a.share)) {
    const near = merged.find((m) => distance(m.lab, bin.lab) < 0.09);
    if (near) near.share += bin.share;
    else merged.push({ ...bin });
  }
  for (const bin of merged
    .filter((b) =>
      // Small gray areas are mostly text edges.
      Math.hypot(b.lab[1], b.lab[2]) > 0.03 ? b.share > 0.006 : b.share > 0.03,
    )
    .sort((a, b) => {
      const score = (x) =>
        Math.sqrt(x.share) * (0.25 + Math.hypot(x.lab[1], x.lab[2]) * 6);
      return score(b) - score(a);
    }))
    add(bin.hex, "Imagery", 0.1);
  return colors;
}
const fontName = (font) => {
  if (!font) return undefined;
  if (/^\.(SF|Apple|Helvetica)/.test(font.name)) return "System font";
  if (
    !/^[A-Z][\w .&’'-]{2,}$/i.test(font.name) ||
    /copyright|web use|ots derived|foundry/i.test(font.name)
  )
    return undefined;
  return font.name
    .replace(/\s(VF|Variable|\d+pt)\b/g, "")
    .replace(
      /\s(Thin|ExtraLight|Light|Regular|Medium|SemiBold|Semibold|Bold|Black)$/,
      "",
    )
    .trim();
};
const result = {};
let files = 0;
for (const slug of Object.keys(captures)) {
  const file = join(source, "design-" + slug + ".json");
  if (!existsSync(file)) continue;
  const raw = JSON.parse(readFileSync(file, "utf8"));
  if (raw.error) throw new Error(slug + ": " + raw.error);
  const bins = await pixels(
    join(root, "apps/web/public/discover/sites", slug + ".webp"),
  );
  const trusted = !opaque.has(slug);
  const colors = palette(raw, bins, trusted);
  const light = bins.reduce((sum, b) => sum + b.lab[0] * b.share, 0);
  const vivid = bins
    .filter((b) => Math.hypot(b.lab[1], b.lab[2]) > 0.07)
    .reduce((sum, b) => sum + b.share, 0);
  const views = [];
  for (const name of ["1", "2", "phone"]) {
    const input = join(source, slug + "-" + name + ".png");
    if (!existsSync(input) || rejected.has(slug + "-" + name)) continue;
    const image = sharp(input);
    await (
      name === "phone"
        ? image.resize(520, 1125, { fit: "cover", position: "top" })
        : image.resize(1200, 900)
    )
      .webp({ quality: 74 })
      .toFile(join(target, slug + "-" + name + ".webp"));
    views.push(name);
    files += 1;
  }
  const type = (role) => {
    const name = fontName(raw.fonts?.[role]);
    return trusted && name && raw[role]
      ? { name, web: raw.fonts[role].web, ...raw[role] }
      : undefined;
  };
  const { button } = raw;
  result[slug] = {
    date: raw.date,
    theme: light > 0.72 ? "Light" : light < 0.45 ? "Dark" : "Mid-tone",
    mood: vivid > 0.35 ? "Vivid" : vivid > 0.05 ? "Accented" : "Neutral",
    colors,
    heading: type("heading"),
    body: type("body"),
    button:
      trusted &&
      button?.background &&
      button.color &&
      contrast(button.background, button.color) >= 2
        ? {
            background: button.background,
            color: button.color,
            radius: button.radius,
            height: button.height,
          }
        : undefined,
    pinned: (trusted && raw.pinned) || undefined,
    dark: (trusted && raw.followsDark) || undefined,
    phone: raw.fitsPhone,
    tech: raw.tech,
    screens: raw.screens,
    canvas: raw.media.canvas > 0 || undefined,
    video: raw.media.video > 0 || undefined,
    kilobytes: raw.kilobytes,
    requests: raw.requests,
    views,
  };
}
writeFileSync(
  join(registry, "design.json"),
  JSON.stringify(result, null, 2) + "\n",
);
console.log(Object.keys(result).length + " designs, " + files + " views");
