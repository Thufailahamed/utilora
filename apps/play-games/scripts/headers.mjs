// Writes the games origin security headers from the environment.
import { writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Which sites may frame the games. This file is only used by the deployed
// Worker; serve-games.mjs sets its own localhost list. Keep every public
// address of the website here, or browsers block the games on it.
const app =
  process.env.PLAY_FRAME_ORIGINS ??
  "https://zappykit.com https://utilora-web-production.thufailahamed627.workers.dev";
const block = (lines) => `/*\n${lines.map((l) => `  ${l}`).join("\n")}\n`;

writeFileSync(
  join(root, "games/_headers"),
  block([
    `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'self' ${app}`,
    "X-Content-Type-Options: nosniff",
    "Referrer-Policy: no-referrer",
  ]),
);
