// Shared import helpers: resumable downloads, bounded concurrency, images and
// the source registry. Nothing downloaded is executed.
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  renameSync,
  rmdirSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import type {
  DesignCategory,
  DesignSource,
  ListedCategory,
  ListedResource,
} from "../../packages/tool-registry/design/index.ts";

export const root = new URL("../..", import.meta.url).pathname;
export const cache = join(root, "node_modules/.cache/design");
export const publicDir = join(root, "apps/web/public/design");
export const AGENT = "utilora-design-importer/1.0 (resource library import)";

export const readJson = <T>(path: string, fallback?: T): T => {
  if (!existsSync(path) && fallback !== undefined) return fallback;
  return JSON.parse(readFileSync(path, "utf8")) as T;
};
export function save(path: string, data: string | Uint8Array) {
  mkdirSync(dirname(path), { recursive: true });
  // Rename so an interrupted run never leaves half a file.
  writeFileSync(`${path}.part`, data);
  renameSync(`${path}.part`, path);
}
export const sha = (data: string | Uint8Array) =>
  createHash("sha256").update(data).digest("hex");
export const slug = (value: string) =>
  value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80)
    .replace(/-$/, "") || "item";

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));
/** Download once, keep in the cache, retry politely on 429 and 5xx. */
export async function download(
  url: string,
  options: {
    max?: number;
    range?: number;
    fresh?: boolean;
    /** False for images, which are kept only as previews. */
    keep?: boolean;
  } = {},
): Promise<Buffer> {
  const file = join(cache, "http", sha(`${url}|${options.range ?? ""}`));
  if (!options.fresh && existsSync(file)) return readFileSync(file);
  for (let attempt = 1; ; attempt++) {
    let failure: string;
    let pause = 1500 * attempt;
    try {
      const response = await fetch(url, {
        headers: {
          "user-agent": AGENT,
          ...(options.range && { range: `bytes=0-${options.range - 1}` }),
        },
        signal: AbortSignal.timeout(180_000),
      });
      if (response.ok) {
        const max = options.max ?? 30_000_000;
        if (Number(response.headers.get("content-length") ?? 0) > max)
          throw Object.assign(Error(`Too large: ${url}`), { final: true });
        const data = Buffer.from(await response.arrayBuffer());
        if (data.length > max)
          throw Object.assign(Error(`Too large: ${url}`), { final: true });
        if (options.keep !== false) save(file, data);
        return data;
      }
      failure = String(response.status);
      if (response.status === 429)
        pause = Math.min(
          60_000,
          Number(response.headers.get("retry-after") ?? 0) * 1000 ||
            10_000 * attempt,
        );
      else if (response.status < 500)
        throw Object.assign(Error(`${failure} ${url}`), { final: true });
    } catch (error) {
      if ((error as { final?: boolean }).final) throw error;
      failure = String(error);
    }
    // A rate limit clears with time, so it gets more patience than an error.
    if (attempt === (failure === "429" ? 14 : 5))
      throw Error(`${failure} ${url}`);
    await wait(pause);
  }
}
export const json = async <T>(url: string, fresh = false) =>
  JSON.parse((await download(url, { fresh })).toString("utf8")) as T;

export async function pool<T>(
  items: T[],
  size: number,
  run: (item: T, index: number) => Promise<void>,
) {
  let next = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let i = next++; i < items.length; i = next++)
        await run(items[i]!, i);
    }),
  );
}

const require = createRequire(join(root, "packages/image-engine/package.json"));
type Raster = {
  data: Uint8ClampedArray;
  width: number;
  height: number;
  webp: Buffer;
};
export async function preview(
  bytes: Buffer,
  long: number,
  quality = 76,
): Promise<Raster> {
  const { loadImage, createCanvas } = require("@napi-rs/canvas");
  const image = await loadImage(bytes);
  if (!image.width || image.width * image.height > 60_000_000)
    throw Error("Unsupported dimensions");
  const scale = Math.min(1, long / Math.max(image.width, image.height));
  const canvas = createCanvas(
    Math.max(1, Math.round(image.width * scale)),
    Math.max(1, Math.round(image.height * scale)),
  );
  canvas.getContext("2d").drawImage(image, 0, 0, canvas.width, canvas.height);
  const small = createCanvas(64, 64);
  small.getContext("2d").drawImage(canvas, 0, 0, 64, 64);
  return {
    data: small.getContext("2d").getImageData(0, 0, 64, 64).data,
    width: image.width,
    height: image.height,
    webp: await canvas.encode("webp", quality),
  };
}
function perceptualHash(data: Uint8ClampedArray): bigint {
  const cell = (cx: number, cy: number) => {
    let sum = 0;
    for (let y = 0; y < 8; y++)
      for (let x = 0; x < 7; x++) {
        const at = ((cy * 8 + y) * 64 + cx * 7 + x) * 4;
        sum += data[at]! * 3 + data[at + 1]! * 6 + data[at + 2]!;
      }
    return sum;
  };
  let hash = 0n;
  for (let y = 0; y < 8; y++)
    for (let x = 0; x < 8; x++)
      hash = (hash << 1n) | (cell(x, y) > cell(x + 1, y) ? 1n : 0n);
  return hash;
}

export type Reviewed = { rejected: Record<string, string> };
/** Manual takedowns: "category/id" or "category/set/name" to a reason. */
export const review = readJson<Reviewed>(
  join(root, "scripts/design/review.json"),
);

const statePath = join(root, "scripts/design/sources.json");
/** Several importers may finish together; take turns on shared files. */
function locked(run: () => void) {
  const lock = join(cache, "write.lock");
  mkdirSync(cache, { recursive: true });
  for (let i = 0; ; i++) {
    try {
      mkdirSync(lock);
      break;
    } catch {
      if (i > 300) throw Error(`Remove the stale lock: ${lock}`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 100);
    }
  }
  try {
    run();
  } finally {
    rmdirSync(lock);
  }
}
/** Replace this category's records from the named sources, keep the rest. */
export const record = (sources: DesignSource[]) =>
  locked(() => writeSources(sources));
function writeSources(sources: DesignSource[]) {
  const old = readJson<DesignSource[]>(statePath, []);
  const key = (s: DesignSource) => `${s.category}/${s.id}`;
  const fresh = new Set(sources.map(key));
  const all = [...old.filter((s) => !fresh.has(key(s))), ...sources].sort(
    (a, b) => key(a).localeCompare(key(b)),
  );
  save(statePath, JSON.stringify(all, null, 1) + "\n");
}
export const tally = () => {
  const rejected: Record<string, number> = {};
  return {
    rejected,
    reject: (reason: string) => {
      rejected[reason] = (rejected[reason] ?? 0) + 1;
    },
  };
};
/** Small local copies of linked pictures, for contact sheets only. */
export const thumbPath = (category: string, id: string) =>
  join(cache, "thumbs", category, `${id}.webp`);
export const listPath = (category: DesignCategory) =>
  join(root, "scripts/design/data", `${category}.json`);
/** Merge one source's records into a category list. */
export const saveList = (
  category: ListedCategory,
  source: string,
  items: ListedResource[],
) => locked(() => writeList(category, source, items));
function writeList(
  category: ListedCategory,
  source: string,
  items: ListedResource[],
) {
  const kept = readJson<ListedResource[]>(listPath(category), []).filter(
    (r) => r.source !== source,
  );
  const ids = new Set(kept.map((r) => r.id));
  for (const item of items) {
    const base = item.id;
    for (let n = 2; ids.has(item.id); n++) item.id = `${base}-${n}`;
    ids.add(item.id);
  }
  save(listPath(category), JSON.stringify([...kept, ...items]));
}

export type Hash = [number, number];
/** Difference hash of a 64x64 thumbnail as two 32-bit halves. */
export function imageHash(data: Uint8ClampedArray): Hash {
  const value = perceptualHash(data);
  return [Number(value >> 32n), Number(value & 0xffffffffn)];
}
export const distance = (a: Hash, b: Hash) =>
  popcount(a[0] ^ b[0]) + popcount(a[1] ^ b[1]);
function popcount(n: number) {
  n -= (n >>> 1) & 0x55555555;
  n = (n & 0x33333333) + ((n >>> 2) & 0x33333333);
  return (((n + (n >>> 4)) & 0x0f0f0f0f) * 0x01010101) >>> 24;
}
/** Up to five dominant colours, most common first. */
export function palette(data: Uint8ClampedArray): string[] {
  const bins = new Map<number, number[]>();
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3]! < 128) continue;
    const [r, g, b] = [data[i]!, data[i + 1]!, data[i + 2]!];
    const key = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const bin = bins.get(key) ?? [0, 0, 0, 0];
    bin[0]! += r;
    bin[1]! += g;
    bin[2]! += b;
    bin[3]!++;
    bins.set(key, bin);
  }
  const out: number[][] = [];
  for (const [r, g, b, n] of [...bins.values()].sort((x, y) => y[3]! - x[3]!)) {
    const c = [r! / n!, g! / n!, b! / n!];
    if (out.every((o) => Math.hypot(...o.map((v, i) => v - c[i]!)) > 48))
      out.push(c);
    if (out.length === 5) break;
  }
  return out.map(
    (c) =>
      "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join(""),
  );
}
export const plain = (value: string) =>
  value
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;|&#160;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

/** Copy of an object without some keys. */
export function omit<T extends object, K extends string>(
  value: T,
  ...keys: K[]
) {
  return Object.fromEntries(
    Object.entries(value).filter(([k]) => !keys.includes(k as K)),
  ) as Omit<T, K>;
}

/** Count of everything the web app would upload as a static asset. */
export function listPublicFiles() {
  let files = 0;
  let size = 0;
  const walk = (dir: string) => {
    for (const e of readdirSync(dir, { withFileTypes: true })) {
      const path = join(dir, e.name);
      if (e.isDirectory()) walk(path);
      else {
        files++;
        size += statSync(path).size;
      }
    }
  };
  walk(join(publicDir, ".."));
  return { files, size };
}

export const canvasModule = (): typeof import("@napi-rs/canvas") =>
  require("@napi-rs/canvas");
