// Home importer helpers. Downloads, previews, palettes and hashes come from the
// design importer so both libraries follow the same rules.
import { existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import {
  cache,
  distance,
  download,
  imageHash,
  palette,
  pool,
  preview,
  readJson,
  root,
  save,
  slug,
  type Hash,
} from "../design/lib.ts";
import type {
  HomeResource,
  HomeSource,
} from "../../packages/tool-registry/home/index.ts";

export const publicHome = join(root, "apps/web/public/home-library");
/** Pictures and models. Uploaded to R2, so they are not static assets. */
export const mediaHome = join(root, "apps/web/home-media");
export const dataHome = join(root, "scripts/home/data");
export const review = readJson<{ rejected: Record<string, string> }>(
  join(root, "scripts/home/review.json"),
);
export type Draft = Omit<HomeResource, "id" | "colors" | "source"> & {
  key: string;
  /** Picture to preview. Empty when an existing preview is reused. */
  image: string;
  colors?: string[];
};
export type Batch = {
  id: string;
  name: string;
  url: string;
  method: string;
  license: string;
  evidence: string;
  drafts: Draft[];
  rejected: Record<string, number>;
};
export type Stored = { source: HomeSource; items: HomeResource[] };

const LONG = 720;
const rgb = (hex = "#000000") =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

/** Saves previews, drops duplicates and writes one file per source+category. */
export async function publish(batch: Batch, parallel = 4) {
  for (const category of new Set(batch.drafts.map((d) => d.category))) {
    const drafts = batch.drafts.filter((d) => d.category === category);
    const rejected = { ...batch.rejected };
    const no = (why: string) => (rejected[why] = (rejected[why] ?? 0) + 1);
    type Done = { item: HomeResource; hash?: Hash };
    const done: (Done | undefined)[] = new Array(drafts.length);
    let n = 0;
    await pool(drafts, parallel, async (d, i) => {
      const { key, image, ...rest } = d;
      const id =
        category === "materials"
          ? slug(key)
          : `${slug(d.name).slice(0, 56).replace(/-$/, "")}-${slug(key)}`;
      if (review.rejected[`${category}/${id}`]) return void no("Manual review");
      const base = { ...rest, id, source: batch.id, colors: d.colors ?? [] };
      if (!image) return void (done[i] = { item: base });
      const state = join(cache, "home", category, `${id}.json`);
      const file = join(mediaHome, category, `${id}.webp`);
      type State = { hash: Hash; colors: string[]; w: number; h: number };
      let s = readJson<State | null>(state, null);
      if (!s || !existsSync(file)) {
        try {
          const raster = await preview(
            await download(image, { max: 30_000_000, keep: false }),
            LONG,
            70,
          );
          save(file, raster.webp);
          s = {
            hash: imageHash(raster.data),
            colors: palette(raster.data),
            w: raster.width,
            h: raster.height,
          };
          save(state, JSON.stringify(s));
        } catch (error) {
          return void no(
            /^\d{3}|Error/.test(String((error as Error).message))
              ? "Download failed"
              : "Unreadable picture",
          );
        }
      }
      done[i] = {
        hash: s.hash,
        item: {
          ...base,
          colors: s.colors,
          width: d.width ?? s.w,
          height: d.height ?? s.h,
        },
      };
      if (++n % 100 === 0) console.log(batch.id, category, n, drafts.length);
    });
    const kept: Done[] = [];
    let duplicates = 0;
    for (const d of done) {
      if (!d) continue;
      const c = rgb(d.item.colors[0]);
      const twin =
        d.hash &&
        kept.some(
          (k) =>
            k.hash &&
            distance(k.hash, d.hash!) <= 5 &&
            Math.hypot(...rgb(k.item.colors[0]).map((v, i) => v - c[i]!)) < 20,
        );
      if (twin) {
        duplicates++;
        rmSync(join(mediaHome, category, `${d.item.id}.webp`), {
          force: true,
        });
      } else kept.push(d);
    }
    const stored: Stored = {
      source: {
        id: batch.id,
        name: batch.name,
        category,
        url: batch.url,
        method: batch.method,
        license: batch.license,
        evidence: batch.evidence,
        found:
          drafts.length +
          Object.values(batch.rejected).reduce((a, b) => a + b, 0),
        published: kept.length,
        duplicates,
        rejected,
        importedAt: new Date().toISOString(),
      },
      items: kept.map((k) => k.item),
    };
    save(
      join(dataHome, `${category}.${batch.id}.json`),
      JSON.stringify(stored),
    );
    console.log(
      batch.id,
      category,
      "published",
      kept.length,
      "dup",
      duplicates,
      JSON.stringify(rejected),
    );
  }
}
