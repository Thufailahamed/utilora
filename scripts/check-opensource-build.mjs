// Inspect rendered production files, independent of the catalog's search UI.
import { readFileSync, readdirSync } from "node:fs";
import { strict as assert } from "node:assert";
import {
  repos,
  guide,
  pathFor,
} from "../packages/tool-registry/opensource/index.ts";
const root =
  "apps/web/" + (process.env.UTILORA_NEXT_DIST_DIR ?? ".next") + "/server/app";
const maps = readdirSync(root + "/sitemaps", { recursive: true })
  .filter((x) => x.endsWith(".body"))
  .map((x) => readFileSync(root + "/sitemaps/" + x, "utf8"))
  .join("");
assert(maps.includes("<urlset"), "No rendered sitemap shards found");
const titles = new Set();
let anchors = 0;
for (const r of repos) {
  const g = guide(r);
  const path = pathFor(r);
  assert.equal(
    maps.includes(path + "</loc>"),
    !!g,
    "Sitemap mismatch " + r.name,
  );
  if (!g) continue;
  const html = readFileSync(root + path + ".html", "utf8").split("</body>")[0];
  const title = html.match(/<title>(.*?)<\/title>/)?.[1];
  assert(title && !titles.has(title), "Missing or duplicate title " + r.name);
  titles.add(title);
  assert(html.includes('rel="canonical"') && html.includes(path + '"'), r.name);
  assert(!html.includes('content="noindex'), r.name);
  assert(
    html.includes('"@type":"TechArticle"') && html.includes("Troubleshooting"),
    r.name,
  );
  for (const link of g.examples.filter(Boolean)) {
    assert(html.includes('href="' + link + '"'), "Missing example " + r.name);
    anchors++;
  }
}
assert(titles.size >= 100);
console.log(
  repos.length,
  "sitemap inclusion decisions,",
  titles.size,
  "guide pages,",
  anchors,
  "example links",
);
