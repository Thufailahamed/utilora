/**
 * Imports openly licensed community templates: Typst Universe, draw.io,
 * HTML5 UP and Start Bootstrap. Every template keeps its author, license and
 * original location. Nothing is authored here.
 *
 * Run: node scripts/template-acquisition/import-community.mjs
 * Downloads are cached in the OS temp directory, so a rerun is quick.
 */
import { existsSync, mkdirSync, readdirSync, rmSync, statSync } from "node:fs";
import { readFile, rename, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../..");
const OUT = join(ROOT, "apps/web/public/templates-previews/community");
const DATA = join(ROOT, "packages/tool-registry/community-templates.json");
const CACHE = join(tmpdir(), "utilora-community-templates");
const DRAWIO_COMMIT = "cdf72adce764bcc945fab900b1213df3013418ec";
mkdirSync(OUT, { recursive: true });
mkdirSync(CACHE, { recursive: true });

const store = join(ROOT, "node_modules/.pnpm");
const sharpDir = readdirSync(store).find((name) => name.startsWith("sharp@"));
const sharp = createRequire(join(store, sharpDir, "node_modules/sharp/"))(
  join(store, sharpDir, "node_modules/sharp"),
);

/** Licenses that allow commercial redistribution without copyleft terms. */
const PERMISSIVE = new Set([
  "MIT",
  "MIT-0",
  "Unlicense",
  "Apache-2.0",
  "0BSD",
  "ISC",
  "BSD-2-Clause",
  "BSD-3-Clause",
  "CC-BY-4.0",
  "CC0-1.0",
  "BSL-1.0",
]);
const permissive = (expression) =>
  expression
    .split(" AND ")
    .every((part) =>
      part
        .split(" OR ")
        .some((id) => PERMISSIVE.has(id.replace(/[()\s]/g, ""))),
    );

async function cached(name, url) {
  const file = join(CACHE, name.replaceAll("/", "__"));
  if (existsSync(file) && statSync(file).size) return readFile(file);
  for (let attempt = 0; ; attempt++) {
    try {
      const response = await fetch(url, {
        signal: AbortSignal.timeout(45_000),
      });
      if (!response.ok) throw Error(`HTTP ${response.status}`);
      const bytes = Buffer.from(await response.arrayBuffer());
      await writeFile(file + ".part", bytes);
      await rename(file + ".part", file);
      return bytes;
    } catch (error) {
      if (attempt === 2) throw Error(`${url}: ${error.message}`);
    }
  }
}
async function pool(items, size, work) {
  const queue = [...items];
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (queue.length) await work(queue.shift());
    }),
  );
}

const ACRONYMS =
  /^(cv|ieee|acm|ams|apa|mla|iso|din|uml|aws|gcp|ibm|er|erd|bpmn|phd|msc|bsc|nlp|ai|ui|pdf|llncs|lncs|icml|iclr|neurips|cvpr|usenix|a4|a5|a0|usa|eth|epfl|tu|mit|kth|hust|nju|sjtu|ustc|swot|html)$/i;
const titleCase = (slug) =>
  slug
    .split(/[-_\s]+/)
    .filter(Boolean)
    .map((word) =>
      ACRONYMS.test(word)
        ? word.toUpperCase()
        : word[0].toUpperCase() + word.slice(1),
    )
    .join(" ");
const clip = (text, max = 220) => {
  const clean = String(text ?? "")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length > max ? clean.slice(0, max - 1).trimEnd() + "…" : clean;
};

/** Author names only: contact addresses and handles in <...> are dropped. */
const authorNames = (authors) => {
  const names = authors
    .map((author) => author.replace(/<[^>]*>/g, "").trim())
    .filter((name) => name && !name.includes("@"));
  return names.length > 3
    ? `${names.slice(0, 3).join(", ")} and others`
    : names.join(", ");
};

function typstCategory(entry) {
  const words = [entry.name, entry.description, ...(entry.keywords ?? [])]
    .join(" ")
    .toLowerCase();
  const has = (name) => entry.categories?.includes(name);
  if (has("cv") || /\b(resume|cover letter|curriculum vitae)\b/.test(words))
    return "Resumes";
  if (/\b(invoice|receipt|quotation|timesheet)\b/.test(words))
    return "Letters & invoices";
  if (has("presentation")) return "Presentations";
  if (has("poster") || has("flyer")) return "Posters & flyers";
  if (has("thesis")) return "Theses";
  if (has("book")) return "Books";
  if (has("office") || /\bletter\b/.test(words)) return "Letters & invoices";
  if (has("paper")) return "Papers";
  return "Reports & notes";
}

/** Hand-picked opening of the gallery. Everything else follows by visual weight. */
const LEAD =
  `tu-ledger-rail h5-ethereal tu-metronic tu-innovative-skoltech-slides
dio-maps-living-beings-mind-map tu-twilight-book h5-paradigm-shift tu-lavandula
tu-touying-greyc-ambrosia sb-stylish-portfolio tu-min-book dio-other-infographic-2
tu-craken-slides h5-massively tu-calligraphics tu-peace-of-posters
tu-swec-slides sb-new-age tu-grotesk-cv dio-business-timeline-4
tu-shiyin-reader tu-touying-unistra-pristine h5-hyperspace tu-fireside
dio-venn-venn-1 tu-ilkman tu-toy-cv sb-business-casual`
    .split(/\s+/)
    .filter(Boolean);
/** Previews that show third-party characters the template license cannot cover. */
const EXCLUDED = new Set(["mrbogo-cv"]);

const items = [];
const dropped = [];
const hashOf = (bytes) => createHash("sha256").update(bytes).digest("hex");

/** Encodes one preview. Results are cached by source bytes for quick reruns. */
async function encode(bytes) {
  const file = join(CACHE, `encoded-${hashOf(bytes)}.webp`);
  if (existsSync(file)) return readFile(file);
  const image = sharp(bytes, { limitInputPixels: 6e8 }).flatten({
    background: "#ffffff",
  });
  const { channels } = await image.clone().stats();
  if (Math.max(...channels.map((channel) => channel.stdev)) < 6)
    throw Error("blank preview");
  const { width, height } = await image.clone().metadata();
  const data = await image
    .resize({
      width: width > height ? 880 : 640,
      height: 960,
      fit: "inside",
      withoutEnlargement: true,
    })
    .webp({ quality: 74, effort: 4 })
    .toBuffer();
  await writeFile(file, data);
  return data;
}

async function add(item, bytes) {
  try {
    const data = await encode(bytes);
    const { width, height } = await sharp(data).metadata();
    const pixels = await sharp(data)
      .resize(48, 48, { fit: "fill" })
      .raw()
      .toBuffer();
    let weight = 0;
    for (let i = 0; i < pixels.length; i += 3) {
      const [r, g, b] = [pixels[i], pixels[i + 1], pixels[i + 2]];
      weight += Math.max(r, g, b) - Math.min(r, g, b);
      weight += (255 - (r + g + b) / 3) * 0.35;
    }
    await writeFile(join(OUT, item.id + ".webp"), data);
    items.push({ ...item, width, height, weight, hash: hashOf(data) });
  } catch (error) {
    dropped.push(`${item.id}: ${error.message}`);
  }
}

const { chromium } = createRequire(join(ROOT, "package.json"))(
  "@playwright/test",
);
const browser = await chromium.launch({
  executablePath:
    process.env.UTILORA_CHROME_PATH ??
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});

/**
 * draw.io SVG labels are HTML, which only a browser draws. The SVG loads as an
 * image, so its scripts and external links stay inactive.
 */
async function renderSvg(id, svg) {
  const file = join(CACHE, id + ".png");
  if (existsSync(file)) return readFile(file);
  const page = await browser.newPage({ viewport: { width: 960, height: 960 } });
  try {
    await page.setContent(
      `<body style="margin:0;background:#fff"><img style="display:block;width:100vw;height:100vh;object-fit:contain" src="data:image/svg+xml;base64,${svg.toString("base64")}">`,
    );
    const size = await page.locator("img").evaluate(async (img) => {
      await img.decode();
      return { width: img.naturalWidth, height: img.naturalHeight };
    });
    const scale = Math.min(940 / size.width, 940 / size.height);
    await page.setViewportSize({
      width: Math.max(1, Math.round(size.width * scale)),
      height: Math.max(1, Math.round(size.height * scale)),
    });
    await page.screenshot({ path: file });
  } finally {
    await page.close();
  }
  return readFile(file);
}

async function typst() {
  const index = JSON.parse(
    await cached(
      "typst-index.json",
      "https://packages.typst.org/preview/index.json",
    ),
  );
  const latest = new Map();
  for (const entry of index) {
    if (!entry.template?.thumbnail) continue;
    const known = latest.get(entry.name);
    if (!known || (entry.updatedAt ?? 0) >= (known.updatedAt ?? 0))
      latest.set(entry.name, entry);
  }
  const manifest = JSON.parse(
    await readFile(
      join(ROOT, "packages/template-acquisition/data/collection-manifest.json"),
      "utf8",
    ),
  );
  // These already have an editable version in the library.
  const editable = new Set(
    manifest.candidates
      .filter((c) => c.lifecycle === "published" && c.designId)
      .map((c) => c.designId),
  );
  const chosen = [...latest.values()].filter((entry) => {
    const categories = entry.categories ?? [];
    return (
      permissive(entry.license) &&
      !EXCLUDED.has(entry.name) &&
      !editable.has("typst-" + entry.name) &&
      !(categories.includes("fun") && categories.length === 1) &&
      !/\b(game|tetris|sokoban|puzzle)\b/i.test(entry.description) &&
      authorNames(entry.authors)
    );
  });
  await pool(chosen, 10, async (entry) => {
    const file = `${entry.name}-${entry.version}.webp`;
    let bytes;
    try {
      bytes = await cached(
        "typst-" + file,
        `https://packages.typst.org/preview/thumbnails/${file}`,
      );
    } catch (error) {
      dropped.push(error.message);
      return;
    }
    await add(
      {
        id: "tu-" + entry.name,
        source: "typst",
        ref: entry.name,
        version: entry.version,
        title: titleCase(entry.name),
        description: clip(entry.description),
        author: authorNames(entry.authors),
        license: entry.license,
        category: typstCategory(entry),
        updated: new Date((entry.updatedAt ?? 0) * 1000)
          .toISOString()
          .slice(0, 10),
      },
      bytes,
    );
  });
}

async function drawio() {
  const tree = JSON.parse(
    await cached(
      "drawio-tree.json",
      `https://api.github.com/repos/jgraph/drawio/git/trees/${DRAWIO_COMMIT}?recursive=1`,
    ),
  );
  const base = "src/main/webapp/templates/";
  const paths = tree.tree
    .map((node) => node.path)
    .filter((path) => path.startsWith(base) && path.endsWith(".xml"))
    .map((path) => path.slice(base.length, -4))
    .filter((path) => path.includes("/") && !path.endsWith("/placeholder"));
  await pool(paths, 10, async (path) => {
    const raw = `https://raw.githubusercontent.com/jgraph/drawio/${DRAWIO_COMMIT}/${base}${path}`;
    const folder = path.split("/").at(-2);
    const name = path.split("/").at(-1);
    const topic = folder === "basic" ? "" : titleCase(folder).toLowerCase();
    const id = "dio-" + path.replace(/[/_]+/g, "-").toLowerCase();
    let bytes;
    try {
      bytes = await renderSvg(
        id,
        await cached("drawio-" + path + ".svg", raw + ".svg"),
      );
    } catch (error) {
      dropped.push(error.message);
      return;
    }
    await add(
      {
        id,
        source: "drawio",
        ref: path,
        title: titleCase(
          name
            .replace(/^(aws|azure)_(\w+)$/, "$1 architecture $2")
            .replace(
              /^(uml|venn|class|component|database|electrical|cisco|enterprise|sequence|spider|block|network|telecomm|activity)(_\d)?$/,
              "$1 diagram$2",
            ),
        ),
        description: `Editable ${topic ? topic + " " : ""}diagram for draw.io.`,
        author: "draw.io (JGraph)",
        license: "CC-BY-4.0",
        category: "Diagrams",
      },
      bytes,
    );
  });
}

async function websites() {
  const home = String(await cached("html5up.html", "https://html5up.net/"));
  const slugs = [
    ...new Set(
      [...home.matchAll(/href="\/([a-z0-9-]+)"/g)].map((match) => match[1]),
    ),
  ].filter((slug) => slug !== "license");
  const repos = [];
  for (const page of [1, 2]) {
    const list = JSON.parse(
      await cached(
        `startbootstrap-${page}.json`,
        `https://api.github.com/users/StartBootstrap/repos?per_page=100&page=${page}`,
      ),
    );
    repos.push(...list);
  }
  const sites = [
    ...slugs.map((slug) => ({
      demo: `https://html5up.net/uploads/demos/${slug}/`,
      item: {
        id: "h5-" + slug,
        source: "html5up",
        ref: slug,
        title: titleCase(slug),
        description: "Responsive HTML5 and CSS3 website template.",
        author: "HTML5 UP",
        license: "CC-BY-3.0",
        category: "Websites",
      },
    })),
    ...repos
      .filter(
        (repo) =>
          repo.name.startsWith("startbootstrap-") &&
          !repo.archived &&
          !repo.name.includes("jekyll") &&
          repo.license?.spdx_id === "MIT",
      )
      .map((repo) => {
        const slug = repo.name.replace("startbootstrap-", "");
        return {
          demo: `https://startbootstrap.github.io/${repo.name}/`,
          item: {
            id: "sb-" + slug,
            source: "startbootstrap",
            ref: slug,
            title: titleCase(slug),
            description: clip(
              repo.description
                ?.replace(/\s*-?\s*created by Start Bootstrap/i, "")
                .replace(/\s*by Start Bootstrap/i, ""),
            ),
            author: "Start Bootstrap",
            license: "MIT",
            category: "Websites",
            updated: repo.pushed_at?.slice(0, 10),
          },
        };
      }),
  ];
  await pool(sites, 5, async ({ demo, item }) => {
    const file = join(CACHE, item.id + ".png");
    if (!existsSync(file)) {
      const page = await browser.newPage({
        viewport: { width: 1440, height: 1000 },
      });
      try {
        const response = await page.goto(demo, {
          waitUntil: "load",
          timeout: 30_000,
        });
        if (!response?.ok()) throw Error(`HTTP ${response?.status()}`);
        await page.waitForTimeout(2500);
        await page.screenshot({ path: file });
      } catch (error) {
        dropped.push(`${item.id}: ${error.message.split("\n")[0]}`);
        return;
      } finally {
        await page.close();
      }
    }
    await add(item, await readFile(file));
  });
}

await Promise.all([typst(), drawio(), websites()]);
await browser.close();

// The same artwork published twice is one template. Keep the first by id.
items.sort((a, b) => a.id.localeCompare(b.id, "en"));
const seen = new Map();
for (const item of items.splice(0)) {
  if (seen.has(item.hash))
    dropped.push(`${item.id}: same preview as ${seen.get(item.hash)}`);
  else {
    seen.set(item.hash, item.id);
    items.push(item);
  }
}

// Strongest previews first within a category, then deal one from each category
// in turn so the gallery opens with a mix. The stored order is the default order.
const lead = LEAD.map((id) => {
  const item = items.find((entry) => entry.id === id);
  if (!item) throw Error("Missing lead template " + id);
  return item;
});
const queues = new Map();
for (const item of items
  .filter((entry) => !LEAD.includes(entry.id))
  .sort((a, b) => b.weight - a.weight || a.id.localeCompare(b.id, "en")))
  queues.set(item.category, [...(queues.get(item.category) ?? []), item]);
const ordered = [...lead];
while (ordered.length < items.length)
  for (const queue of queues.values())
    if (queue.length) ordered.push(queue.shift());
items.splice(0, items.length, ...ordered);
for (const item of items) {
  delete item.weight;
  delete item.hash;
}

const live = new Set(items.map((item) => item.id + ".webp"));
for (const file of readdirSync(OUT))
  if (!live.has(file)) rmSync(join(OUT, file));
await writeFile(
  DATA,
  "[\n" +
    items.map((item) => "  " + JSON.stringify(item)).join(",\n") +
    "\n]\n",
);
const count = (key) =>
  items.reduce((all, item) => {
    all[item[key]] = (all[item[key]] ?? 0) + 1;
    return all;
  }, {});
console.log(items.length, count("source"), count("category"), count("license"));
console.log("dropped", dropped.length, dropped.join("\n"));
