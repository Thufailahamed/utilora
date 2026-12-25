// Capture homepage thumbnails for reviewed Discover listings with local Chrome.
// Usage: node scripts/discover/capture.mjs <output-directory> [slug ...]
// Review every image, then run thumbnails.mjs.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { catalog, each, launch, open } from "./browser.mjs";

const [out, ...only] = process.argv.slice(2);
if (!out) throw new Error("Pass an output directory.");
mkdirSync(out, { recursive: true });
const browser = await launch();
const results = [];
await each(
  catalog.filter((s) => !only.length || only.includes(s.slug)),
  6,
  async (site) => {
    const result = { slug: site.slug, url: site.url };
    try {
      const { page, context, title } = await open(browser, site);
      result.title = title;
      await page.screenshot({
        path: join(out, site.slug + ".png"),
        timeout: 45000,
      });
      result.captured = new Date().toISOString();
      await context.close();
    } catch (error) {
      result.error = String(error.message).split("\n")[0];
    }
    results.push(result);
    console.log(result.slug, result.error ?? "ok", result.title ?? "");
  },
);
writeFileSync(join(out, "results.json"), JSON.stringify(results, null, 2));
// A stuck page can also block a clean close.
process.exit();
