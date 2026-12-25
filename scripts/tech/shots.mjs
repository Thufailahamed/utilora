// Screenshots of Tech pages for review by eye.
//   node scripts/tech/shots.mjs <out folder> <light|dark> <width> <path>...
import { createRequire } from "node:module";
import { join } from "node:path";
const { chromium } = createRequire(join(process.cwd(), "package.json"))(
  "@playwright/test",
);
const [out, theme, width, ...paths] = process.argv.slice(2);
const browser = await chromium.launch({
  executablePath:
    process.env.UTILORA_CHROME_PATH ??
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
});
const context = await browser.newContext({
  viewport: { width: Number(width), height: 900 },
  colorScheme: theme,
  reducedMotion: "reduce",
});
await context.addInitScript(
  (t) => localStorage.setItem("utilora-theme", t),
  theme,
);
await Promise.all(
  paths.map(async (p) => {
    const page = await context.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message.slice(0, 200)));
    page.on(
      "console",
      (m) => m.type() === "error" && errors.push(m.text().slice(0, 200)),
    );
    const r = await page.goto(
      `${process.env.BASE ?? "http://localhost:3040"}${p}`,
      { waitUntil: "load", timeout: 90000 },
    );
    await page.evaluate(
      (t) => (document.documentElement.dataset.theme = t),
      theme,
    );
    await page.waitForTimeout(1200);
    const wide = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    await page
      .screenshot({
        path: join(
          out,
          `${p.replace(/\W+/g, "_").slice(0, 60)}-${theme}-${width}.png`,
        ),
        fullPage: true,
        clip: {
          x: 0,
          y: 0,
          width: Number(width),
          height: Number(process.env.H ?? 2400),
        },
      })
      .catch(async () =>
        page.screenshot({
          path: join(
            out,
            `${p.replace(/\W+/g, "_").slice(0, 60)}-${theme}-${width}.png`,
          ),
        }),
      );
    console.log(
      r.status(),
      p,
      wide > 0 ? `OVERFLOW ${wide}` : "",
      errors.length ? errors : "",
    );
  }),
);
await browser.close();
