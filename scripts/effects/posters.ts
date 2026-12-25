// Opens effects in Chrome, reports script errors and writes a still picture of
// each. Run after build.ts:
//   node --experimental-strip-types scripts/effects/posters.ts [--all] [--fast] [id ...]
// --fast opens twelve pages at once instead of four.
// Without arguments it draws only posters that are missing or out of date.
import { createServer } from "node:http";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { globSync } from "node:fs";
import { extname, join } from "node:path";
import { chromium } from "@playwright/test";
import {
  effectDocument,
  effectFile,
  isCollectedPage,
  withAutoplay,
  type EffectBrief,
  type EffectCode,
} from "../../packages/tool-registry/effects/index.ts";
import {
  transitionCode,
  transitionHeader,
  transitionPictures,
} from "../../packages/tool-registry/effects/transition.ts";

const root = join(import.meta.dirname, "../..");
const pub = join(root, "apps/web/public");
const out = join(pub, "design/effects/posters");
const read = <T>(p: string) =>
  JSON.parse(readFileSync(join(root, p), "utf8")) as T;
const list = read<(EffectBrief & { v: string })[]>(
  "packages/tool-registry/effects/catalog.json",
);
const files = read<{ pictures: string[] }>(
  "packages/tool-registry/effects/files.json",
);
const shaders = read<Record<string, string>>(
  "scripts/effects/transitions.json",
);
const codes = read<Record<string, EffectCode>>("scripts/effects/codes.json");
const autoplay = readFileSync(join(import.meta.dirname, "autoplay.js"), "utf8");
// Seconds of autoplay before the picture is taken, where the usual moment is dull.
const moments = read<Record<string, number>>("scripts/effects/moments.json");
const stampPath = join(import.meta.dirname, "posters.json");
const stamps: Record<string, string> = existsSync(stampPath)
  ? JSON.parse(readFileSync(stampPath, "utf8"))
  : {};
const sharp = createRequire(import.meta.url)(
  join(
    root,
    globSync("node_modules/.pnpm/sharp@*/node_modules/sharp", {
      cwd: root,
    })[0]!,
  ),
);

const args = process.argv.slice(2);
const wanted = args.filter((a) => !a.startsWith("--"));
const stamp = (e: (typeof list)[number]) => `${e.v}-${moments[e.id] ?? ""}`;
const todo = list.filter((e) =>
  wanted.length
    ? wanted.includes(e.id)
    : args.includes("--all") ||
      stamps[e.id] !== stamp(e) ||
      !existsSync(join(out, `${e.id}.webp`)),
);

const pages = new Map<string, string>();
const types: Record<string, string> = {
  ".webp": "image/webp",
  ".html": "text/html",
  ".js": "text/javascript",
};
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url!, "http://x").pathname);
  const page = pages.get(path);
  if (page) return res.setHeader("content-type", "text/html").end(page);
  const file = join(pub, path);
  if (
    !path.startsWith("/design/effects/") ||
    path.includes("..") ||
    !existsSync(file)
  )
    return res.writeHead(404).end();
  res.setHeader(
    "content-type",
    types[extname(file)] ?? "application/octet-stream",
  );
  res.end(readFileSync(file));
}).listen(0, "127.0.0.1");
await new Promise((r) => server.once("listening", r));
const port = (server.address() as { port: number }).port;

mkdirSync(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.UTILORA_CHROME_PATH,
  args: ["--use-angle=metal", "--enable-gpu", "--ignore-gpu-blocklist"],
});
const problems: string[] = [];
let done = 0;
const queue = [...todo];
const worker = async () => {
  const page = await browser.newPage();
  let id = "";
  page.on("pageerror", (e) =>
    problems.push(`${id}: ${e.message.slice(0, 300)}`),
  );
  page.on(
    "console",
    (m) =>
      m.type() === "error" &&
      !/favicon|status of 404/.test(m.text()) &&
      problems.push(`${id}: ${m.text().slice(0, 300)}`),
  );
  for (let e = queue.shift(); e; e = queue.shift()) {
    id = e.id;
    const file = e.file;
    const collected = isCollectedPage(e);
    // Collected components are smaller than the scenes, so the frame is too.
    await page.setViewportSize(
      collected ? { width: 900, height: 562 } : { width: 1200, height: 750 },
    );
    if (file) {
      const code = transitionCode(
        shaders[file]!,
        transitionPictures(e.id, files.pictures),
      );
      pages.set(`/p/${id}`, effectDocument(e, code));
      await page.goto(`http://127.0.0.1:${port}/p/${id}`);
      const ok = await page
        .waitForFunction("slides.length > 0", undefined, { timeout: 8000 })
        .then(() =>
          page.evaluate(
            `progress = ${moments[id] ?? transitionHeader(shaders[file]!).preview}; draw()`,
          ),
        )
        .then(
          () => true,
          () => false,
        );
      if (!ok) problems.push(`${id}: did not start`);
    } else {
      const play = autoplay.replace("MODE", e.autoplay);
      pages.set(
        `/p/${id}`,
        collected
          ? withAutoplay(readFileSync(join(pub, effectFile(id)), "utf8"), play)
          : effectDocument(e, codes[id]!, { autoplay: play }),
      );
      const opened = await page
        .goto(`http://127.0.0.1:${port}/p/${id}`, {
          waitUntil: "load",
          timeout: 15_000,
        })
        .catch(() => null);
      if (!opened) {
        problems.push(`${id}: did not load`);
        continue;
      }
      await page.waitForTimeout(
        (moments[id] ??
          {
            scroll: 3.4,
            pointer: 2.6,
            hover: 1.7,
            drag: 1.3,
            click: 1.6,
            replay: 0.9,
            none: collected ? 1.6 : 2.4,
          }[e.autoplay]) * 1000,
      );
    }
    if (e.autoplay === "scroll") {
      // A real key press pauses the preview, so the scene is at rest.
      await page.keyboard.press("Shift");
      await page.waitForTimeout(300);
    }
    const png = await page.screenshot();
    await sharp(png)
      .resize(720)
      .webp({ quality: 62 })
      .toFile(join(out, `${id}.webp`));
    stamps[id] = stamp(e);
    done++;
  }
  await page.close();
};
await Promise.all(
  Array.from({ length: args.includes("--fast") ? 12 : 4 }, worker),
);
await browser.close();
server.close();
for (const f of readdirSync(out))
  if (!list.some((e) => `${e.id}.webp` === f)) rmSync(join(out, f));
writeFileSync(
  stampPath,
  `${JSON.stringify(Object.fromEntries(Object.entries(stamps).filter(([id]) => list.some((e) => e.id === id))), null, 1)}\n`,
);
console.log(done, "posters", problems.length, "problems");
console.log([...new Set(problems)].slice(0, 60).join("\n"));
