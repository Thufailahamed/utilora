/**
 * IndexNow helper & manifest-diffing release script for ZappyKit.
 *
 * Default mode is a dry run: prints the key file location, diff/URL payload
 * and endpoint, and makes NO network request.
 *
 * Usage:
 *   INDEXNOW_KEY=<8-128 [a-zA-Z0-9-]> SITE_URL=https://zappykit.com \
 *     node scripts/indexnow-submit.mjs --write-key --dry-run
 *   INDEXNOW_KEY=... INDEXNOW_ENABLED=true SITE_URL=https://zappykit.com \
 *     node scripts/indexnow-submit.mjs --manifest dist/urls.json --prev-manifest dist/prev-urls.json --submit
 *   INDEXNOW_KEY=... SITE_URL=https://zappykit.com \
 *     node scripts/indexnow-submit.mjs --url /image/jpg-to-png --url /image/heic-to-jpg --submit
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const MAX_BATCH = 500;
const ENDPOINT = "https://api.indexnow.org/indexnow";

export function isEligiblePublicUrl(url, siteOrigin) {
  try {
    const parsed = new URL(url);
    const origin = new URL(siteOrigin).origin;
    if (parsed.origin !== origin || parsed.protocol !== "https:") return false;
    if (parsed.search || parsed.hash) return false;
    if (
      /^\/(?:api|tech-api|deals-api|workspace|settings|account|login|register|search|favorites|recent|developers\/(?:playground|dashboard|api-keys|usage|executions|settings))(\/|$)/.test(
        parsed.pathname,
      )
    )
      return false;
    return true;
  } catch {
    return false;
  }
}

export function diffManifest(
  prevEntries,
  nextEntries,
  siteOrigin,
  force = false,
) {
  const prevMap = new Map(
    prevEntries
      .filter((e) => isEligiblePublicUrl(e.url, siteOrigin))
      .map((e) => [e.url, e.rev ?? ""]),
  );
  const nextMap = new Map(
    nextEntries
      .filter((e) => isEligiblePublicUrl(e.url, siteOrigin))
      .map((e) => [e.url, e.rev ?? ""]),
  );

  if (prevMap.size > 0 && nextMap.size < prevMap.size * 0.7 && !force) {
    throw new Error(
      `Refusing bulk diff: inventory shrank from ${prevMap.size} to ${nextMap.size} (>30%). Pass --force to override.`,
    );
  }

  const changed = [];
  for (const [url, rev] of nextMap) {
    if (!prevMap.has(url) || prevMap.get(url) !== rev) changed.push(url);
  }
  const removed = [];
  for (const url of prevMap.keys()) {
    if (!nextMap.has(url)) removed.push(url);
  }
  return { changed, removed, all: [...new Set([...changed, ...removed])] };
}

export async function submitBatch(payload, fetchImpl = fetch) {
  let delay = 500;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const response = await fetchImpl(ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(10_000),
    });
    if (response.status === 200 || response.status === 202) {
      return { ok: true, status: response.status };
    }
    if (response.status === 429 || response.status >= 500) {
      await new Promise((r) => setTimeout(r, delay));
      delay *= 2;
      continue;
    }
    return { ok: false, status: response.status };
  }
  return { ok: false, status: 503 };
}

async function runCli() {
  const args = process.argv.slice(2);
  const flag = (name) => args.includes(name);
  const opt = (name) => {
    const idx = args.indexOf(name);
    return idx >= 0 ? args[idx + 1] : undefined;
  };
  const list = (name) => {
    const values = [];
    for (let index = 0; index < args.length; index += 1)
      if (args[index] === name && args[index + 1]) values.push(args[index + 1]);
    return values;
  };

  const key = (process.env.INDEXNOW_KEY ?? "").trim();
  const enabled = process.env.INDEXNOW_ENABLED === "true";
  const siteUrl = (process.env.SITE_URL ?? "https://zappykit.com").replace(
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
      `Wrote apps/web/public/<key>.txt (serve at ${siteUrl}/<key>.txt).`,
    );
  }

  const manifestPath = opt("--manifest");
  const prevPath = opt("--prev-manifest");
  let urls = [];
  let baselineCreated = false;

  if (manifestPath) {
    const nextEntries = JSON.parse(readFileSync(manifestPath, "utf8"));
    if (!prevPath || !existsSync(prevPath)) {
      if (prevPath)
        writeFileSync(prevPath, JSON.stringify(nextEntries, null, 2));
      baselineCreated = true;
    } else {
      const prevEntries = JSON.parse(readFileSync(prevPath, "utf8"));
      urls = diffManifest(
        prevEntries,
        nextEntries,
        siteUrl,
        flag("--force"),
      ).all;
    }
  } else {
    const paths = list("--url");
    urls = paths
      .map((value) =>
        value.startsWith("http")
          ? value
          : `${siteUrl}${value.startsWith("/") ? "" : "/"}${value}`,
      )
      .filter((u) => isEligiblePublicUrl(u, siteUrl));
    if (flag("--sitemap")) urls.push(`${siteUrl}/sitemap.xml`);
  }

  const shouldSubmit =
    flag("--submit") && enabled && !baselineCreated && urls.length > 0;
  console.log(
    JSON.stringify(
      {
        mode: shouldSubmit ? "submit" : "dry-run (no request sent)",
        baselineCreated,
        endpoint: ENDPOINT,
        host: new URL(siteUrl).host,
        urlCount: urls.length,
        sampleUrls: urls.slice(0, 10),
      },
      null,
      2,
    ),
  );

  if (shouldSubmit) {
    const failed = [];
    for (let i = 0; i < urls.length; i += MAX_BATCH) {
      const batch = urls.slice(i, i + MAX_BATCH);
      const res = await submitBatch({
        host: new URL(siteUrl).host,
        key,
        keyLocation: `${siteUrl}/${key}.txt`,
        urlList: batch,
      });
      console.log(`Batch ${i / MAX_BATCH + 1}: HTTP ${res.status}`);
      if (!res.ok) failed.push(...batch);
    }
    if (failed.length > 0) {
      const failedOut = opt("--failed-out");
      if (failedOut) writeFileSync(failedOut, JSON.stringify(failed, null, 2));
      process.exitCode = 1;
    }
  }
}

if (import.meta.url === `file://${process.argv[1]?.replace(/\\/g, "/")}`) {
  runCli().catch((err) => {
    console.error(err);
    process.exitCode = 1;
  });
}
