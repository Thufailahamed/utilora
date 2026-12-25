// Headless Chrome page with the studio renderer loaded as window.studio.
import { readFileSync } from "node:fs";
import { createRequire, stripTypeScriptTypes } from "node:module";
import { join } from "node:path";

const root = new URL("../..", import.meta.url).pathname;
const require = createRequire(join(root, "package.json"));

export async function studioPage() {
  const { chromium } = require("@playwright/test");
  const browser = await chromium.launch({
    executablePath:
      process.env.UTILORA_CHROME_PATH ??
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    args: ["--use-angle=default", "--ignore-gpu-blocklist"],
  });
  const page = await browser.newPage();
  // Only the two local modules are served; every other request is refused.
  await page.route(
    "**/*",
    (route: {
      request(): { url(): string };
      fulfill(response: object): void;
      abort(): void;
    }) => {
      const { pathname } = new URL(route.request().url());
      if (pathname === "/")
        return route.fulfill({
          contentType: "text/html",
          body: `<script type="module">import * as s from "/studio.ts"; window.studio = s;</script>`,
        });
      if (!["/studio.ts", "/index.ts"].includes(pathname)) return route.abort();
      return route.fulfill({
        contentType: "text/javascript",
        body: stripTypeScriptTypes(
          readFileSync(
            join(root, "packages/tool-registry/gradients", pathname),
            "utf8",
          ),
        ),
      });
    },
  );
  await page.goto("http://studio.test/");
  await page.waitForFunction("window.studio");
  return { browser, page };
}
