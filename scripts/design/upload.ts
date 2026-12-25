// Copies apps/web/public/design to the private R2 bucket. Object keys are the
// paths below that folder. Only new or changed files are sent, and nothing is
// ever deleted from the bucket.
// Run: node --experimental-strip-types scripts/design/upload.ts [--check]
// --check sends nothing and fails when the bucket is behind. The website reads
// only the bucket, so run this before every deployment that follows an import.
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { extname, join } from "node:path";
import { promisify } from "node:util";
import { root } from "./lib.ts";

const run = promisify(execFile);
const BUCKET = "utilora-design-library";
const BATCH = 200;
// Cloudflare accepts 1,200 API requests in 5 minutes for the whole account and
// then refuses all of them for 5 minutes. One file is one request, so a batch a
// minute stays below that.
const BATCH_MS = 60_000;
const BLOCK_MS = 310_000;
const pause = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
const TYPES: Record<string, string> = {
  ".webp": "image/webp",
  ".json": "application/json",
  ".html": "text/html; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
};
const source = join(root, "apps/web/public/design");
// Hashes of what the bucket already holds.
const record = join(root, "scripts/design/uploaded.json");
const sent: Record<string, string> = existsSync(record)
  ? JSON.parse(readFileSync(record, "utf8"))
  : {};
const files = readdirSync(source, { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => {
    const file = join(entry.parentPath, entry.name);
    const key = file.slice(source.length + 1);
    const type = TYPES[extname(file)];
    if (!type) throw new Error(`Unknown file type: ${key}`);
    const hash = createHash("sha256")
      .update(readFileSync(file))
      .digest("hex")
      .slice(0, 24);
    return { key, file, type, hash };
  });
const todo = files.filter((f) => sent[f.key] !== f.hash);
console.log("Files:", files.length, "to upload:", todo.length);

if (process.argv.includes("--check")) {
  if (todo.length) process.exitCode = 1;
} else if (todo.length) {
  const dir = mkdtempSync(join(tmpdir(), "design-upload-"));
  // One batch has one content type.
  const batches = Object.values(TYPES).flatMap((type) => {
    const list = todo.filter((f) => f.type === type);
    return Array.from({ length: Math.ceil(list.length / BATCH) }, (_, i) =>
      list.slice(i * BATCH, (i + 1) * BATCH),
    );
  });
  let done = 0;
  for (const [index, part] of batches.entries()) {
    const names = join(dir, `${index}.json`);
    writeFileSync(
      names,
      JSON.stringify(part.map(({ key, file }) => ({ key, file }))),
    );
    let started = 0;
    // One failed request ends a whole batch, so try it again.
    for (let attempt = 1; ; attempt++)
      try {
        started = Date.now();
        await run(
          "npx",
          // prettier-ignore
          ["wrangler", "r2", "bulk", "put", BUCKET, "--filename", names, "--content-type", part[0].type, "--concurrency", "10", "--remote", "--force"],
          { cwd: join(root, "apps/web"), maxBuffer: 1e8 },
        );
        break;
      } catch (error) {
        if (attempt === 4) throw error;
        const limited = String((error as { stderr?: string }).stderr).includes(
          "429",
        );
        console.log("Retrying batch", index, limited ? "(rate limit)" : "");
        await pause(limited ? BLOCK_MS : 20_000);
      }
    for (const f of part) sent[f.key] = f.hash;
    writeFileSync(record, `${JSON.stringify(sent, null, 1)}\n`);
    done += part.length;
    console.log(done, "of", todo.length);
    if (done < todo.length)
      await pause(Math.max(0, started + BATCH_MS - Date.now()));
  }
}
const here = new Set(files.map((f) => f.key));
const old = Object.keys(sent).filter((key) => !here.has(key));
if (old.length)
  console.log("In the bucket but no longer published:", old.length);
