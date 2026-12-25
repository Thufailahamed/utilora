// Publish reviewed captures: node scripts/discover/thumbnails.mjs <captures-dir>
// Writes 960x720 WebP files and merges each capture date and mat color into
// captures.json. The mat color is the screenshot's leading hue at a fixed
// lightness, so every card has the same visual weight and dark text stays legible.
import { createRequire } from "node:module";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const source = process.argv[2];
if (!source) throw new Error("Pass the captures directory.");
const root = fileURLToPath(new URL("../../", import.meta.url));
// sharp ships with Next.js in the web application.
const next = createRequire(join(root, "apps/web/package.json")).resolve(
  "next/package.json",
);
const sharp = createRequire(next)("sharp");
const target = join(root, "apps/web/public/discover/sites");
const manifest = join(root, "packages/tool-registry/discover/captures.json");
const known = new Set(
  JSON.parse(
    readFileSync(
      join(root, "packages/tool-registry/discover/catalog.json"),
      "utf8",
    ),
  ).map((s) => s.slug),
);
const linear = (v) =>
  v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4;
function oklab(r, g, b) {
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
async function mat(file) {
  const { data, info } = await sharp(file)
    .removeAlpha()
    .resize(80, 60, { fit: "fill" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  const bins = Array.from({ length: 24 }, () => ({ weight: 0, x: 0, y: 0 }));
  let light = 0;
  for (let i = 0; i < data.length; i += info.channels) {
    const [l, a, b] = oklab(data[i], data[i + 1], data[i + 2]);
    light += l;
    const chroma = Math.hypot(a, b);
    if (chroma < 0.035) continue;
    const angle = (Math.atan2(b, a) / Math.PI + 2) % 2;
    const bin = bins[Math.floor(angle * 12) % 24];
    bin.weight += chroma;
    bin.x += a;
    bin.y += b;
  }
  light /= info.width * info.height;
  const best = bins.reduce((x, y) => (y.weight > x.weight ? y : x));
  // Mostly monochrome pages get a neutral mat that contrasts with the page.
  if (best.weight < 6)
    return light > 0.6 ? "oklch(0.8 0.006 110)" : "oklch(0.86 0.006 110)";
  const hue = Math.round((Math.atan2(best.y, best.x) * 180) / Math.PI + 360);
  const strength = Math.min(0.075, 0.03 + best.weight / 3000);
  return `oklch(0.82 ${strength.toFixed(3)} ${hue % 360})`;
}
mkdirSync(target, { recursive: true });
const captures = existsSync(manifest)
  ? JSON.parse(readFileSync(manifest, "utf8"))
  : {};
const files = readdirSync(source).filter((f) => f.endsWith(".png"));
await Promise.all(
  files.map(async (file) => {
    const slug = file.slice(0, -4);
    if (!known.has(slug)) throw new Error("Unknown listing: " + slug);
    await sharp(join(source, file))
      .resize(960, 720, { fit: "cover", position: "top" })
      .webp({ quality: 78 })
      .toFile(join(target, slug + ".webp"));
    captures[slug] = {
      date: statSync(join(source, file)).mtime.toISOString().slice(0, 10),
      mat: await mat(join(source, file)),
    };
  }),
);
writeFileSync(
  manifest,
  JSON.stringify(Object.fromEntries(Object.entries(captures).sort()), null, 2) +
    "\n",
);
console.log(files.length + " thumbnails");
