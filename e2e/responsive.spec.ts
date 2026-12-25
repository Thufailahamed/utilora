import { test, expect } from "@playwright/test";

const widths = [320, 375, 390, 430, 768, 1024, 1280, 1440, 1920];
const paths = [
  "/",
  "/tools",
  "/calculators",
  "/calculators/percentage",
  "/search?q=percent",
  "/developers",
  "/agents",
  "/pricing",
  "/explore",
  "/topics/calculators/everyday",
  "/roadmap",
  "/image/resize",
  "/pdf/pdf-page-extractor",
  "/files/zip-creator",
  "/video/media-metadata-inspector",
];

test("representative pages have no horizontal overflow across viewport widths", async ({
  page,
}) => {
  test.setTimeout(300_000);
  const failures: string[] = [];
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 });
    for (const path of paths) {
      await page.goto(path, { waitUntil: "domcontentloaded" });
      await page.waitForTimeout(80);
      const result = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth > window.innerWidth + 1,
        scrollWidth: document.documentElement.scrollWidth,
        innerWidth: window.innerWidth,
      }));
      if (result.overflow)
        failures.push(
          `${path} @ ${width}px: ${result.scrollWidth} > ${result.innerWidth}`,
        );
    }
  }
  expect(failures).toEqual([]);
});
