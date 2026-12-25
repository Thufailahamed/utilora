// Copies the reviewed pictures and models to the private R2 bucket. Run
// finish.ts --prune first. Only new or changed files are sent.
// Run: node --experimental-strip-types scripts/home/upload.ts [--dry-run]
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { root } from "../design/lib.ts";
import { mediaHome } from "./lib.ts";

const BUCKET = "utilora-home-library";
const BATCH = 200;
const TYPES = { webp: "image/webp", glb: "model/gltf-binary" } as const;
// Hashes of what the bucket already holds.
const record = join(root, "scripts/home/uploaded.json");
const sent: Record<string, string> = existsSync(record)
  ? JSON.parse(readFileSync(record, "utf8"))
  : {};
const dir = mkdtempSync(join(tmpdir(), "home-upload-"));
const here = new Set<string>();
for (const [ext, type] of Object.entries(TYPES)) {
  const list = readdirSync(mediaHome, { recursive: true })
    .map(String)
    .filter((f) => f.endsWith(`.${ext}`))
    .map((key) => {
      here.add(key);
      const file = join(mediaHome, key);
      const hash = createHash("sha256")
        .update(readFileSync(file))
        .digest("hex")
        .slice(0, 24);
      return { key, file, hash };
    })
    .filter((f) => sent[f.key] !== f.hash);
  console.log(ext, "to upload:", list.length);
  if (!list.length || process.argv.includes("--dry-run")) continue;
  for (let at = 0; at < list.length; at += BATCH) {
    const part = list.slice(at, at + BATCH);
    const names = join(dir, `${ext}-${at}.json`);
    writeFileSync(
      names,
      JSON.stringify(part.map(({ key, file }) => ({ key, file }))),
    );
    // One failed request ends a whole batch, so try it again.
    for (let attempt = 1; ; attempt++)
      try {
        execFileSync(
          "npx",
          // prettier-ignore
          ["wrangler", "r2", "bulk", "put", BUCKET, "--filename", names, "--content-type", type, "--concurrency", "10", "--remote", "--force"],
          { cwd: join(root, "apps/web"), stdio: "pipe" },
        );
        break;
      } catch (error) {
        if (attempt === 4) throw error;
        console.log("Retrying batch", at, "attempt", attempt + 1);
      }
    for (const f of part) sent[f.key] = f.hash;
    writeFileSync(record, `${JSON.stringify(sent, null, 1)}\n`);
    console.log(ext, Math.min(at + BATCH, list.length), "of", list.length);
  }
}
const old = Object.keys(sent).filter((k) => !here.has(k));
if (old.length)
  console.log("In the bucket but no longer published:", old.length);
