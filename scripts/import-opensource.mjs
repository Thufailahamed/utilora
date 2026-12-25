// Public GitHub REST only. Resume inside a private cache directory, use a fresh one for a new observation.
import {
  readFileSync,
  existsSync,
  writeFileSync,
  mkdirSync,
  statSync,
} from "node:fs";
import {
  normalize,
  sources,
  slug,
} from "../packages/tool-registry/opensource/model.ts";
import { setTimeout as wait } from "node:timers/promises";
const dir = process.argv[2];
if (!dir) throw Error("Pass a private cache directory");
mkdirSync(dir, { recursive: true, mode: 0o700 });
const path = (key) => dir + "/" + key;
const read = (key) => JSON.parse(readFileSync(path(key), "utf8"));
const catalog = "packages/tool-registry/opensource/catalog.json";
const rows = new Map(),
  requests = [];
async function download(key, url) {
  if (existsSync(path(key))) return read(key);
  if (process.argv.includes("--offline")) return;
  for (let i = 0; i < 5; i++) {
    const res = await fetch(url, {
      headers: { "User-Agent": "Utilora-discovery" },
      redirect: "error",
      signal: AbortSignal.timeout(30000),
    });
    if (res.ok) {
      const data = await res.json();
      const value = key.endsWith(".json")
        ? { url, time: Math.floor(Date.now() / 1000), items: data.items }
        : data;
      writeFileSync(path(key), JSON.stringify(value), { mode: 0o600 });
      await wait(key.endsWith(".json") ? 7500 : 1200);
      return value;
    }
    if (![403, 429, 502, 503, 504].includes(res.status))
      throw Error("GitHub HTTP " + res.status);
    await wait(
      Math.max(
        2000 * 2 ** i,
        Number(res.headers.get("retry-after")) * 1000,
        Number(res.headers.get("x-ratelimit-reset")) * 1000 - Date.now() + 1000,
      ),
    );
  }
  throw Error("Retry later with the same cache directory");
}
function merge(row) {
  if (!row) return;
  const prev = rows.get(row.id);
  if (prev) {
    const categories = [...new Set([...prev.categories, ...row.categories])];
    row = {
      ...(prev.history[0].at > row.history[0].at ? prev : row),
      categories,
      details: row.details ?? prev.details,
      subscribers: row.subscribers ?? prev.subscribers,
    };
  }
  rows.set(row.id, row);
}
for (const [i, topic] of sources.entries()) {
  const query =
    "topic:" +
    topic +
    " archived:false is:public" +
    (i % 5 === 1 ? " stars:10..1000" : "");
  const batch = await download(
    i + ".json",
    "https://api.github.com/search/repositories?sort=stars&per_page=100&q=" +
      encodeURIComponent(query),
  );
  if (!batch) continue;
  requests.push({ url: batch.url, at: batch.time, rows: batch.items.length });
  for (const item of batch.items)
    merge(normalize(item, topic, batch.time * 1000));
}
for (const p of [
  "psf/requests",
  "pallets/flask",
  "fastapi/fastapi",
  "ollama/ollama",
  "astral-sh/ruff",
  "encode/httpx",
  "pallets/click",
]) {
  if (!slug.test(p)) throw Error("Invalid name");
  const key = p.split("/")[1] + ".",
    api = "https://api.github.com/repos/" + p;
  const meta = await download(key + "meta", api);
  if (!meta) continue;
  const row = normalize(
    meta,
    "",
    Math.floor(statSync(path(key + "meta")).mtimeMs),
  );
  if (!row) continue;
  const data = {};
  for (const [name, suffix] of Object.entries({
    sha: "commits?per_page=1",
    languages: "languages",
    tags: "tags?per_page=6",
    contributors: "contributors?per_page=5",
    releases: "releases?per_page=6",
    tree: "contents",
  }))
    data[name] = await download(key + name, api + "/" + suffix);
  if (!Object.values(data).every(Boolean)) continue;
  const head = data.sha[0];
  const files = data.tree
    .map((x) => x.name)
    .filter((x) => /^[\w.-]+$/.test(x) && !x.startsWith("."));
  const readme = files.find((f) => /^readme\.(md|rst)$/i.test(f));
  if (!readme) continue;
  const dependencies = [];
  if (files.includes("pyproject.toml")) {
    const file = key + "pyproject.toml";
    if (!existsSync(path(file)) && !process.argv.includes("--offline")) {
      const res = await fetch(
        "https://raw.githubusercontent.com/" +
          p +
          "/" +
          head.sha +
          "/pyproject.toml",
        { redirect: "error" },
      );
      if (res.ok) writeFileSync(path(file), await res.text());
    }
    if (existsSync(path(file))) {
      const block =
        readFileSync(path(file), "utf8").match(
          /^dependencies\s*=\s*\[([^\]]{1,3000})\]/m,
        )?.[1] ?? "";
      for (const match of block.matchAll(/["']([\w.,<>=!-]{1,100})["']/g))
        dependencies.push(match[1]);
    }
  }
  row.details = {
    sha: head.sha,
    commit: head.commit.committer.date,
    languages: data.languages,
    tags: data.tags.map((t) => t.name),
    contributors: data.contributors.map((c) => c.login),
    files,
    readme,
    dependencies,
    releases: data.releases
      .filter(
        (r) =>
          r.published_at &&
          r.html_url.startsWith("https://github.com/" + p + "/releases/"),
      )
      .map((r) => ({ tag: r.tag_name, date: r.published_at, url: r.html_url })),
  };
  merge(row);
}
// Search rotation must not strip versioned guide metadata. Recheck identity
// for projects missing from the search sample. Never carry forward a stale row.
const pins = readFile("docs/opensource-release-refs.json");
const editorial = readFile(
  "packages/tool-registry/opensource/python-guides.json",
);
for (const [name, pin] of Object.entries(pins)) {
  if (!slug.test(name) || !editorial[name] || pin.sha !== editorial[name].sha)
    throw Error("Invalid release pin");
  let r = [...rows.values()].find((item) => item.name === name);
  if (!r) {
    const key = "release-" + name.replace("/", "_") + ".meta";
    const raw = await download(key, "https://api.github.com/repos/" + name);
    if (!raw)
      throw Error("Missing guide metadata in offline cache for " + name);
    r = normalize(raw, "", Math.floor(statSync(path(key)).mtimeMs));
    if (!r || r.name !== name || r.archived)
      throw Error("Review project identity for " + name);
    merge(r);
  }
  r.details = {
    sha: pin.sha,
    readme: pin.readme,
    files: [pin.readme],
    languages: {},
    tags: [],
    contributors: [],
    releases: [],
    dependencies: editorial[name].release.dependencies,
  };
}
if (!rows.size) throw Error("No eligible data");
if (existsSync(catalog))
  for (const old of readFile(catalog)) {
    const r = rows.get(old.id);
    if (r)
      r.history = [
        ...old.history.filter(
          (p) =>
            p.at < r.history[0].at && p.at > r.history[0].at - 400 * 86400000,
        ),
        ...r.history,
      ];
  }
function readFile(file) {
  return JSON.parse(readFileSync(file, "utf8"));
}
writeFileSync(
  catalog,
  JSON.stringify([...rows.values()].sort((a, b) => b.stars - a.stars)) + "\n",
);
writeFileSync(
  "docs/opensource-sources.json",
  JSON.stringify(requests, null, 2) + "\n",
);
console.log(
  rows.size,
  "eligible unique repositories",
  requests.length,
  "search pages",
);
