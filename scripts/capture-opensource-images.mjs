// Saves small local copies of each project's logo and best picture from GitHub.
// Sources: the owner's social preview, README images, then the owner avatar.
// Usage: node scripts/capture-opensource-images.mjs /private/cache /private/setup-cache [--offline] [--limit=N]
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

const OUT = "apps/web/public/opensource/";
const BASE = "packages/tool-registry/opensource/";
const NOISE =
  /badge|shield|sponsor|partner|backer|contribut|donat|coffee|paypal|patreon|alipay|wechat|weixin|qr[-_]?code|qrcode|star[-_]?history|trendshift|producthunt|download[-_]on|google[-_]?play|app[-_]?store|get[-_]it|deploy|button|discord|telegram|slack|twitter|social[-_]icon|spacer|divider|visitor|codecov|license|affiliate|advert|promo|signature|certificate|commit/i;
const SHOT =
  /screen|shot|demo|preview|hero|banner|showcase|dashboard|overview|cover|header|teaser|example|ui\b|app\b|main|home|intro|splash|social|og[-_.]/i;

/** Only files GitHub hosts for this project: its own files or uploads in its README. */
export function resolveImage(src, repo, sha, readme) {
  if (!src || src.length > 500 || /^(data|javascript):/i.test(src)) return;
  let url;
  try {
    const root = "https://raw.githubusercontent.com/" + repo + "/" + sha + "/";
    url =
      src.startsWith("/") && !src.startsWith("//")
        ? new URL(src.slice(1), root)
        : new URL(src, root + readme);
  } catch {
    return;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return;
  url.protocol = "https:";
  const owner = repo.split("/")[0].toLowerCase();
  if (url.hostname === "raw.github.com")
    url.hostname = "raw.githubusercontent.com";
  if (url.hostname === "github.com") {
    if (/^\/user-attachments\/assets\/[\w-]+$/.test(url.pathname))
      return "https://github.com" + url.pathname;
    const m = url.pathname.match(/^\/([^/]+)\/([^/]+)\/(?:blob|raw)\/(.+)$/);
    if (m && m[1].toLowerCase() === owner)
      return (
        "https://raw.githubusercontent.com/" + m[1] + "/" + m[2] + "/" + m[3]
      );
    const old = url.pathname.match(/^\/([^/]+)\/([^/]+)\/assets\/\d+\/[\w-]+$/);
    return old && old[1].toLowerCase() === owner
      ? url.origin + url.pathname
      : undefined;
  }
  if (url.hostname === "raw.githubusercontent.com")
    return url.pathname.split("/")[1]?.toLowerCase() === owner
      ? url.origin + url.pathname
      : undefined;
  if (/^(user-images|cloud)\.githubusercontent\.com$/.test(url.hostname))
    return url.origin + url.pathname;
}

export function findImages(source, repo, sha, readme) {
  const name = repo
    .split("/")[1]
    .toLowerCase()
    .replace(/[^a-z\d]/g, "");
  const found = [];
  const lines = source.split(/\r?\n/);
  let noisy = false;
  lines.forEach((line, i) => {
    const heading = /^#{1,4}\s|<h[1-4]/i.test(line);
    if (heading) noisy = false;
    if (
      /sponsor|partner|backed by|supported by|powered by|used by|trusted by|contributors|community group|related projects|赞助/i.test(
        line,
      )
    )
      noisy = true;
    if (noisy) return;
    const hits = [
      ...[...line.matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)/g)].map((m) => [
        m[2],
        m[1],
      ]),
      ...[...line.matchAll(/<img\b[^>]*>/gi)].map((m) => [
        m[0].match(/\bsrc\s*=\s*["']([^"']+)/i)?.[1],
        m[0].match(/\balt\s*=\s*["']([^"']*)/i)?.[1] ?? "",
      ]),
      // README images often put attributes on their own lines.
      ...(/<img\b[^>]*$/i.test(line)
        ? [
            [
              lines
                .slice(i, i + 8)
                .join(" ")
                .match(/<img\b[^>]*?\bsrc\s*=\s*["']([^"']+)/i)?.[1],
              "",
            ],
          ]
        : []),
    ];
    for (const [src, alt] of hits) {
      if (!src || NOISE.test(src + " " + alt) || /gh-dark-mode-only/.test(src))
        continue;
      const url = resolveImage(src.replace(/&amp;/g, "&"), repo, sha, readme);
      if (!url || found.some((x) => x.url === url)) continue;
      const file = decodeURIComponentSafe(url.split("/").at(-1)).toLowerCase();
      const text = file + " " + alt.toLowerCase();
      const own =
        name.length > 2 && text.replace(/[^a-z\d]/g, "").includes(name);
      const mark = /logo|icon|mark|mascot|symbol/.test(text);
      found.push({
        url,
        line: i,
        logo:
          i < 60 &&
          ((mark && own) || /^(app|project|main)?[-_ ]?(logo|icon)/.test(file)),
        mark,
        shot: SHOT.test(text),
      });
    }
  });
  return found;
}
function decodeURIComponentSafe(x) {
  try {
    return decodeURIComponent(x);
  } catch {
    return x;
  }
}

let dir;
const allowedEnd =
  /^https:\/\/((raw|user-images|avatars|cloud|repository-images|objects|private-user-images)\.githubusercontent\.com|github-production-user-asset-[\w-]+\.s3\.amazonaws\.com)\//;
/** Downloads once. An empty file records a source that is gone or unsuitable. */
async function download(url, limit = 12e6) {
  const file =
    dir + "/" + createHash("sha256").update(url).digest("hex").slice(0, 32);
  if (existsSync(file)) {
    const data = readFileSync(file);
    return data.length ? data : undefined;
  }
  if (process.argv.includes("--offline")) return;
  let data = Buffer.alloc(0);
  for (let i = 0; i < 4; i++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(25000) });
      if (res.ok) {
        const page =
          url.startsWith("https://github.com/") &&
          !/\/assets\//.test(url) &&
          !url.includes(".png");
        if (!page && !allowedEnd.test(res.url)) break;
        if (Number(res.headers.get("content-length")) > limit) break;
        data = Buffer.from(await res.arrayBuffer());
        if (data.length > limit) data = Buffer.alloc(0);
        break;
      }
      if (![403, 429, 500, 502, 503].includes(res.status)) break;
      await new Promise((r) =>
        setTimeout(
          r,
          Math.min(90, Number(res.headers.get("retry-after")) || 8 * 2 ** i) *
            1000,
        ),
      );
      if (i === 3) return;
    } catch {
      if (i === 3) return;
      await new Promise((r) => setTimeout(r, 2000 * 2 ** i));
    }
  }
  writeFileSync(file, data, { mode: 0o600 });
  return data.length ? data : undefined;
}

const sharp = createRequire(
  new URL(
    "../node_modules/.pnpm/" +
      readdirSync(new URL("../node_modules/.pnpm", import.meta.url)).find((x) =>
        x.startsWith("sharp@"),
      ) +
      "/node_modules/sharp/package.json",
    import.meta.url,
  ),
)("./");
async function open(data) {
  const svg = /^\s*(<\?xml|<!--|<!doctype svg|<svg)/i.test(
    data.subarray(0, 300).toString(),
  );
  // Scripted or HTML-based SVG does not rasterize faithfully.
  if (
    svg &&
    (data.length > 2e6 ||
      /<foreignObject|<script|<!ENTITY/i.test(data.toString()))
  )
    return;
  const options = { limitInputPixels: 80e6, failOn: "error" };
  let meta = await sharp(data, options).metadata();
  if (svg)
    options.density = Math.min(
      600,
      Math.max(72, (72 * 960) / Math.max(meta.width, 1)),
    );
  else if (meta.pages > 2) options.page = Math.floor(meta.pages / 3);
  const image = await sharp(data, options)
    .rotate()
    .resize({
      width: 1200,
      height: 1200,
      fit: "inside",
      withoutEnlargement: true,
    })
    .ensureAlpha()
    .png()
    .toBuffer({ resolveWithObject: true });
  meta = {
    ...meta,
    ...(svg ? {} : { height: meta.pageHeight ?? meta.height }),
  };
  return {
    png: image.data,
    width: image.info.width,
    height: image.info.height,
    natural: svg ? 960 : meta.width,
    svg,
  };
}
/** Average colour, brightness and vivid accent of the visible pixels. */
async function look(png) {
  const { data } = await sharp(png)
    .resize(48, 48, { fit: "inside" })
    .raw()
    .toBuffer({ resolveWithObject: true });
  let n = 0,
    light = 0,
    clear = 0,
    sq = 0;
  const hues = new Map();
  for (let i = 0; i < data.length; i += 4) {
    const [r, g, b, a] = data.subarray(i, i + 4);
    if (a < 100) {
      clear++;
      continue;
    }
    const l = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
    n++;
    light += l;
    sq += l * l;
    const max = Math.max(r, g, b),
      min = Math.min(r, g, b);
    if (max - min < 45 || max < 60) continue;
    const key = [r, g, b].map((x) => x >> 5).join();
    const e = hues.get(key) ?? [0, 0, 0, 0];
    e[0]++;
    e[1] += r;
    e[2] += g;
    e[3] += b;
    hues.set(key, e);
  }
  const top = [...hues.values()].sort((a, b) => b[0] - a[0])[0];
  const mean = n ? light / n : 1;
  return {
    clear: clear / (clear + n),
    light: mean,
    spread: n ? Math.sqrt(Math.max(0, sq / n - mean * mean)) : 0,
    color:
      top && top[0] / n > 0.03
        ? "#" +
          top
            .slice(1)
            .map((x) =>
              Math.round(x / top[0])
                .toString(16)
                .padStart(2, "0"),
            )
            .join("")
        : undefined,
  };
}

/** GitHub's default avatar: one colour in a 5 by 5 grid on #f0f0f0. */
async function isIdenticon(png) {
  const { data, info } = await sharp(png)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const colors = new Map();
  for (let i = 0; i < data.length; i += info.channels * 7) {
    const key = data[i] + "," + data[i + 1] + "," + data[i + 2];
    colors.set(key, (colors.get(key) ?? 0) + 1);
  }
  const total = Math.ceil(data.length / (info.channels * 7));
  const top = [...colors].sort((a, b) => b[1] - a[1]).slice(0, 2);
  return (
    top.some(([key]) => key === "240,240,240") &&
    top.reduce((sum, [, n]) => sum + n, 0) / total > 0.97
  );
}
/** Room around wide wordmarks, in their own background colour. */
async function frame(png) {
  const { data, info } = await sharp(png)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width: w, height: h, channels: c } = info;
  if (w / h <= 2.05) return png;
  const at = (x, y) => [...data.subarray((y * w + x) * c, (y * w + x) * c + 3)];
  const edge = [];
  for (let i = 0; i < 24; i++) {
    const x = Math.floor(((w - 1) * i) / 23);
    edge.push(at(x, 1), at(x, h - 2));
  }
  const base = edge[0];
  if (edge.some((p) => p.some((v, i) => Math.abs(v - base[i]) > 14)))
    return png;
  const side = Math.round(w * 0.06);
  const pad = Math.round(((w + side * 2) / 2 - h) / 2);
  return sharp(png)
    .extend({
      left: side,
      right: side,
      top: pad,
      bottom: pad,
      background: { r: base[0], g: base[1], b: base[2] },
    })
    .png()
    .toBuffer();
}

async function capture(repo, setup) {
  const readme = setup?.readme
    ? findImages(setup.readme[1], repo.name, setup.sha, setup.readme[0])
    : [];
  const result = {};
  const load = async (url) => {
    try {
      const data = await download(url);
      const image = data && (await open(data));
      return image && { ...image, look: await look(image.png), url };
    } catch {
      return;
    }
  };
  // Logo: a square project mark, else the owner's avatar.
  let logo;
  for (const c of readme.filter((x) => x.logo).slice(0, 3)) {
    const image = await load(c.url);
    const ratio = image && image.width / image.height;
    if (
      image &&
      ratio > 0.78 &&
      ratio < 1.28 &&
      image.natural >= 64 &&
      image.look.clear < 0.93
    ) {
      logo = image;
      break;
    }
  }
  logo ??= await load(
    "https://github.com/" + repo.name.split("/")[0] + ".png?size=200",
  );
  if (
    logo &&
    logo.url.startsWith("https://github.com/") &&
    (await isIdenticon(logo.png))
  )
    logo = undefined;
  // A single flat colour is not a mark.
  if (logo && logo.look.clear < 0.08 && logo.look.spread < 0.012)
    logo = undefined;
  // Cover: the custom social preview, else the best README picture.
  const html = await download("https://github.com/" + repo.name);
  const social = html
    ?.toString()
    .match(
      /<meta property="og:image" content="(https:\/\/repository-images\.githubusercontent\.com\/[\w/-]+)"/,
    )?.[1];
  let cover = social && (await load(social));
  if (cover && (cover.natural < 500 || cover.look.spread < 0.015))
    cover = undefined;
  const kind = cover ? "social" : "readme";
  if (!cover) {
    const ranked = readme
      .filter((x) => !(x.mark && !x.shot))
      .map((x) => ({
        ...x,
        rank:
          (x.shot ? 40 : 0) -
          Math.min(30, x.line / 8) -
          (/\.svg$/i.test(x.url) ? 25 : 0),
      }))
      .sort((a, b) => b.rank - a.rank)
      .slice(0, 5);
    for (const c of ranked) {
      const image = await load(c.url);
      if (!image) continue;
      const ratio = image.width / image.height;
      if (
        image.natural < 560 ||
        ratio < 1.25 ||
        ratio > 2.7 ||
        image.look.spread < 0.04 ||
        image.look.clear > 0.6
      )
        continue;
      cover = image;
      break;
    }
  }
  if (logo) {
    const white = logo.look.clear > 0.08 && logo.look.light > 0.72;
    // Solid backgrounds are part of the mark, so only clear edges are trimmed.
    const png =
      logo.look.clear > 0.08
        ? await sharp(logo.png)
            .trim({ background: { r: 0, g: 0, b: 0, alpha: 0 }, threshold: 8 })
            .toBuffer()
            .catch(() => logo.png)
        : logo.png;
    await sharp(png)
      .resize(192, 192, {
        fit: "contain",
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .webp({ quality: 84 })
      .toFile(OUT + "logo/" + repo.id + ".webp");
    result.logo = {
      url: logo.url,
      clear: logo.look.clear > 0.08,
      white,
      color: logo.look.color,
    };
  }
  if (cover) {
    const flat = await sharp(cover.png)
      .flatten({
        background:
          cover.look.light > 0.6 && cover.look.clear > 0.05
            ? "#171716"
            : "#ffffff",
      })
      .png()
      .toBuffer();
    const info = await sharp(await frame(flat))
      .resize({
        width: 960,
        height: 960,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 74 })
      .toFile(OUT + "cover/" + repo.id + ".webp");
    result.cover = {
      url: cover.url,
      kind,
      width: info.width,
      height: info.height,
      color: cover.look.color,
    };
  }
  return result;
}

async function main() {
  const setups = process.argv[3];
  dir = process.argv[2];
  if (!dir || !setups || setups.startsWith("--"))
    throw Error("Pass an image cache and the setup cache");
  mkdirSync(dir, { recursive: true, mode: 0o700 });
  const limit =
    Number(process.argv.find((a) => a.startsWith("--limit="))?.slice(8)) ||
    Infinity;
  const repos = JSON.parse(readFileSync(BASE + "catalog.json", "utf8")).slice(
    0,
    limit,
  );
  for (const kind of ["logo", "cover"]) {
    rmSync(OUT + kind, { recursive: true, force: true });
    mkdirSync(OUT + kind, { recursive: true });
  }
  const found = {};
  const queue = [...repos];
  let done = 0;
  await Promise.all(
    Array.from({ length: 8 }, async () => {
      for (let repo; (repo = queue.shift());) {
        const file = setups + "/" + repo.id + ".json";
        try {
          found[repo.id] = await capture(
            repo,
            existsSync(file)
              ? JSON.parse(readFileSync(file, "utf8"))
              : undefined,
          );
        } catch (error) {
          console.error(repo.name, error.message);
        }
        if (++done % 200 === 0) console.log(done);
      }
    }),
  );
  // Compact client manifest: [logo plate, colour, cover width, cover height, crop from top].
  const manifest = {},
    sources = {};
  for (const r of repos) {
    const x = found[r.id];
    if (!x?.logo && !x?.cover) continue;
    manifest[r.id] = [
      x.logo ? (x.logo.white ? 3 : x.logo.clear ? 2 : 1) : 0,
      x.logo?.color ?? x.cover?.color ?? "",
      ...(x.cover
        ? [
            x.cover.width,
            x.cover.height,
            // Tall screenshots read best from their top edge.
            ...(x.cover.kind === "readme" &&
            x.cover.width / x.cover.height < 1.55
              ? [1]
              : []),
          ]
        : []),
    ];
    sources[r.name] = { logo: x.logo?.url, cover: x.cover?.url };
  }
  writeFileSync(BASE + "images.json", JSON.stringify(manifest) + "\n");
  writeFileSync(
    "docs/opensource-image-sources.json",
    JSON.stringify(sources, null, 1) + "\n",
  );
  const all = Object.values(found);
  console.log(
    all.filter((x) => x.logo).length,
    "logos,",
    all.filter((x) => x.logo && !x.logo.url.startsWith("https://github.com/"))
      .length,
    "from READMEs,",
    all.filter((x) => x.cover?.kind === "social").length,
    "social covers,",
    all.filter((x) => x.cover?.kind === "readme").length,
    "README covers",
  );
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
