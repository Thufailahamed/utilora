#!/usr/bin/env node
// Standalone D1 SQL export helper for Utilora production recovery drills.
// Usage: node scripts/backup-d1.mjs [--env production|staging|local] [--database name] [--out dir] [--local] [--dry-run]
//
// - Reads apps/api/wrangler.toml to resolve the configured database name and
//   refuses to run a remote export against an all-zero placeholder database ID.
// - Uses the locally installed Wrangler binary (no pnpm requirement).
// - Never prints credentials or environment variables. The exported .sql file
//   contains full database contents (API key digests, feedback, analytics
//   rows) and must be stored securely outside version control.
import {
  chmodSync,
  existsSync,
  mkdirSync,
  readFileSync,
  statSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const apiDir = join(root, "apps/api");
const configPath = join(apiDir, "wrangler.toml");
const localWrangler = join(apiDir, "node_modules/.bin/wrangler");
// Placeholder IDs in this repo are 00000000-0000-0000-0000-000000000000/001...
const placeholderId = /^0{8}-0{4}-0{4}-0{4}-0{11}[0-9a-f]$/i;

function help() {
  console.log(
    [
      "Usage: node scripts/backup-d1.mjs [options]",
      "",
      "Exports a D1 database to a timestamped SQL file using `wrangler d1 export`.",
      "",
      "Options:",
      "  --env <name>       production (default), staging, or local",
      "  --database <name>  Override the database name resolved from wrangler.toml",
      "  --out <dir>        Output directory (default: backups/d1)",
      "  --local            Export the local wrangler dev D1 database (database defaults to utilora)",
      "  --dry-run          Print the resolved command; do not export",
      "  --help             Show this message",
      "",
      "Remote exports require Cloudflare credentials with D1 read access",
      "(for example CLOUDFLARE_API_TOKEN or a prior `wrangler login`).",
      "Backups contain sensitive data: store them encrypted and outside the repo.",
    ].join("\n"),
  );
}

function parseArgs(argv) {
  const options = {
    env: "production",
    database: null,
    out: join(root, "backups/d1"),
    local: false,
    dryRun: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") options.help = true;
    else if (arg === "--local") options.local = true;
    else if (arg === "--dry-run") options.dryRun = true;
    else if (arg === "--env") options.env = argv[++i] ?? "";
    else if (arg.startsWith("--env=")) options.env = arg.slice(6);
    else if (arg === "--database") options.database = argv[++i] || null;
    else if (arg.startsWith("--database="))
      options.database = arg.slice(11) || null;
    else if (arg === "--out") options.out = argv[++i] ?? "";
    else if (arg.startsWith("--out=")) options.out = arg.slice(6);
    else throw new Error(`Unknown option: ${arg}`);
  }
  if (options.local) options.env = "local";
  if (!["production", "staging", "local"].includes(options.env))
    throw new Error("--env must be production, staging, or local");
  if (!options.out) throw new Error("--out requires a directory");
  return options;
}

// Minimal parser for the shape used by apps/api/wrangler.toml:
// top-level [[d1_databases]] and [env.<name>] + [[env.<name>.d1_databases]].
function parseConfig(configText, env) {
  const tables = { top: [], env: {} };
  let current = null;
  for (const raw of configText.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const arrayTable = /^\[\[\s*(.+?)\s*\]\]$/.exec(line);
    if (arrayTable) {
      const name = arrayTable[1];
      if (name === "d1_databases") {
        current = {};
        tables.top.push(current);
      } else {
        const match = /^env\.([^.]+)\.d1_databases$/.exec(name);
        if (match) {
          current = {};
          (tables.env[match[1]] ??= []).push(current);
        } else {
          current = null;
        }
      }
      continue;
    }
    if (/^\[.+\]$/.test(line)) {
      current = null;
      continue;
    }
    const keyValue = /^([A-Za-z0-9_]+)\s*=\s*"(.*)"\s*$/.exec(line);
    if (keyValue && current) current[keyValue[1]] = keyValue[2];
  }
  if (env === "local") {
    const top = tables.top[0] ?? {};
    return {
      name: top.database_name ?? "utilora",
      id: top.database_id ?? "",
      placeholder: !top.database_id || placeholderId.test(top.database_id),
      local: true,
    };
  }
  const entry = tables.env[env]?.[0];
  if (!entry)
    throw new Error(
      `No [[env.${env}.d1_databases]] entry in apps/api/wrangler.toml`,
    );
  const id = entry.database_id ?? "";
  return {
    name: entry.database_name ?? "",
    id,
    placeholder: !id || placeholderId.test(id),
    local: false,
  };
}

function utcStamp() {
  return new Date()
    .toISOString()
    .replace(/[-:]/g, "")
    .replace(/\.\d+Z$/, "Z");
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  if (options.help) {
    help();
    return;
  }
  if (!existsSync(configPath))
    throw new Error(`Missing Wrangler config: ${configPath}`);
  const db = parseConfig(readFileSync(configPath, "utf8"), options.env);
  const database = options.database || db.name;
  if (!database) throw new Error("Could not resolve a database name");
  if (!options.local && db.placeholder) {
    throw new Error(
      `${options.env} D1 database ID in apps/api/wrangler.toml is a placeholder. Provision the database and replace the ID before exporting.`,
    );
  }
  const wrangler = existsSync(localWrangler) ? localWrangler : "wrangler";
  const outDir = resolve(process.cwd(), options.out);
  const file = join(outDir, `${database}-${options.env}-${utcStamp()}.sql`);
  const args = ["d1", "export", database, "--output", file];
  if (options.local) args.push("--local");
  else args.push("--env", options.env, "--remote", "--skip-confirmation");
  console.log(
    JSON.stringify(
      {
        action: options.dryRun ? "dry-run" : "export",
        environment: options.env,
        database,
        databaseId: db.id || null,
        output: file,
        command: [wrangler, ...args].join(" "),
      },
      null,
      2,
    ),
  );
  if (options.dryRun) return;
  mkdirSync(outDir, { recursive: true });
  const result = spawnSync(wrangler, args, {
    cwd: apiDir,
    stdio: "inherit",
    env: process.env,
  });
  if (result.error) {
    console.error(
      `Failed to run Wrangler (${wrangler}): ${result.error.message}. Run dependency install or place wrangler on PATH.`,
    );
    process.exit(1);
  }
  if (result.status !== 0) {
    console.error(`Wrangler d1 export failed with exit code ${result.status}.`);
    process.exit(result.status ?? 1);
  }
  if (!existsSync(file)) {
    console.error("Wrangler exited 0 but no export file was found.");
    process.exit(1);
  }
  try {
    chmodSync(file, 0o600);
  } catch {}
  console.log(
    `Exported ${database} to ${file} (${statSync(file).size} bytes). This file contains full database contents; store it encrypted and outside version control.`,
  );
}

try {
  main();
} catch (error) {
  console.error(`Error: ${error.message}`);
  process.exit(1);
}
