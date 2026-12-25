// Starts the API on this computer for development and browser tests.
// ADMIN_ACCESS_TOKEN=... node scripts/deals/local-api.mjs --port=8797 --state=<dir> [--fresh]
// The website reaches the API over plain HTTP here, so all page views come from
// one address. The request limits are left out of this local copy for that reason.
import { spawn, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
const arg = (n, d) =>
  process.argv.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) ?? d;
const port = arg("port", "8797");
const state = resolve(
  arg("state", join(root, "apps/api/.wrangler/deals-local")),
);
const wrangler = join(root, "apps/api/node_modules/wrangler/bin/wrangler.js");
mkdirSync(state, { recursive: true });
const config = join(state, "wrangler.toml");
const text = readFileSync(join(root, "apps/api/wrangler.toml"), "utf8")
  .split(/\n(?=\[)/)
  .filter((part) => !/^\[+(env\.|ratelimits)/.test(part))
  .join("\n")
  .replace(
    'main = "index.ts"',
    `main = ${JSON.stringify(join(root, "apps/api/index.ts"))}`,
  )
  .replace(
    'migrations_dir = "migrations"',
    `migrations_dir = ${JSON.stringify(join(root, "apps/api/migrations"))}`,
  );
writeFileSync(config, text);
const base = ["-c", config, "--local", "--persist-to", state];
if (process.argv.includes("--fresh"))
  for (const step of [
    ["d1", "migrations", "apply", "utilora"],
    [
      "d1",
      "execute",
      "utilora",
      "--file",
      join(root, "infrastructure/d1/deals-offers.sql"),
    ],
  ]) {
    const r = spawnSync(process.execPath, [wrangler, ...step, ...base], {
      encoding: "utf8",
    });
    if (r.status) {
      console.error(r.stdout.slice(-1500), r.stderr.slice(-1500));
      process.exit(1);
    }
  }
const token = process.env.ADMIN_ACCESS_TOKEN;
const child = spawn(
  process.execPath,
  [
    wrangler,
    "dev",
    ...base,
    "--port",
    port,
    "--inspector-port",
    String(Number(port) + 1000),
    "--var",
    `WEB_ORIGIN:${arg("site", "http://localhost:3000")}`,
    ...(token ? ["--var", `ADMIN_ACCESS_TOKEN:${token}`] : []),
  ],
  { stdio: "inherit" },
);
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => child.kill(signal));
child.on("exit", (code) => process.exit(code ?? 0));
