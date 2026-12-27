/**
 * IndexNow helper for Utilora.
 *
 * Default mode is a dry run: prints the key file location, sitemap/URL payload
 * and endpoint, and makes NO network request.
 *
 * Usage:
 *   INDEXNOW_KEY=<8-128 [a-zA-Z0-9-]> SITE_URL=https://utilora.com \
 *     node scripts/indexnow-submit.mjs --write-key --dry-run
 *   INDEXNOW_KEY=... SITE_URL=https://utilora.com \
 *     node scripts/indexnow-submit.mjs --sitemap --submit
 *   INDEXNOW_KEY=... SITE_URL=https://utilora.com \
 *     node scripts/indexnow-submit.mjs --url /image/jpg-to-png --url /image/heic-to-jpg --submit
 *
 * --write-key writes apps/web/public/<key>.txt (required by IndexNow at
 * https://<host>/<key>.txt). Only use --submit after deploying the key file and
 * when explicitly authorized; no submission is made by default.
 */
import { mkdirSync, writeFileSync } from "node:fs";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const list = (name) => {
  const values = [];
  for (let index = 0; index < args.length; index += 1)
    if (args[index] === name && args[index + 1]) values.push(args[index + 1]);
  return values;
};

const key = (process.env.INDEXNOW_KEY ?? "").trim();
const siteUrl = (process.env.SITE_URL ?? "https://utilora.com").replace(
  /\/$/,
  "",
);
if (!/^[a-zA-Z0-9-]{8,128}$/.test(key)) {
  console.error(
    "Set INDEXNOW_KEY to an 8–128 character key containing only letters, numbers and hyphens.",
  );
  process.exit(1);
}
try {
  new URL(siteUrl);
} catch {
  console.error("SITE_URL must be an absolute http(s) origin.");
  process.exit(1);
}

if (flag("--write-key")) {
  mkdirSync("apps/web/public", { recursive: true });
  writeFileSync(`apps/web/public/${key}.txt`, key, "utf8");
  console.log(
    `Wrote apps/web/public/${key}.txt (serve at ${siteUrl}/${key}.txt).`,
  );
}

const paths = list("--url");
const urls = paths.map((value) =>
  value.startsWith("http")
    ? value
    : `${siteUrl}${value.startsWith("/") ? "" : "/"}${value}`,
);
if (flag("--sitemap")) urls.push(`${siteUrl}/sitemap.xml`);

const payload = {
  host: new URL(siteUrl).host,
  key,
  keyLocation: `${siteUrl}/${key}.txt`,
  urlList: urls.length > 0 ? urls : [`${siteUrl}/sitemap.xml`],
};
const endpoint = "https://api.indexnow.org/indexnow";

console.log(
  JSON.stringify(
    {
      mode: flag("--submit") ? "submit" : "dry-run (no request sent)",
      endpoint,
      keyFile: `apps/web/public/${key}.txt`,
      payload,
      note: "IndexNow submissions are optional; submit only deployed canonical URLs after explicit authorization.",
    },
    null,
    2,
  ),
);

if (flag("--submit")) {
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify(payload),
  });
  console.log(
    `IndexNow response: HTTP ${response.status} ${response.statusText}`,
  );
  if (!response.ok) process.exitCode = 1;
} else if (!flag("--write-key")) {
  console.log(
    "Dry run complete. Add --submit to send this payload (requires authorization).",
  );
}
