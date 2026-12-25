// Writes the games origin security headers from the environment.
import { writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
// Which sites may frame the games.
const app =
  process.env.NEXT_PUBLIC_SITE_URL ??
  "http://localhost:3000 http://localhost:3040 http://localhost:3060";
const block = (lines) => `/*\n${lines.map((l) => `  ${l}`).join("\n")}\n`;

writeFileSync(
  join(root, "games/_headers"),
  block([
    `Content-Security-Policy: default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self' data:; media-src 'self' data: blob:; connect-src 'self'; frame-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'; frame-ancestors 'self' ${app}`,
    "X-Content-Type-Options: nosniff",
    "Referrer-Policy: no-referrer",
  ]),
);
