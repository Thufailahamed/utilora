import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const CLIP = resolve("apps/web/public/video-studio/sample.mp4");

async function openClip(page: Page) {
  await page.goto("/video", { waitUntil: "networkidle" });
  await page.locator('.im-hero input[type="file"]').setInputFiles(CLIP);
  await expect(
    page.getByRole("heading", { name: "What should we do?" }),
  ).toBeVisible({ timeout: 30_000 });
}

const option = (page: Page, name: string) =>
  page
    .locator(".vd-options li > button:first-child")
    .filter({ has: page.getByText(name, { exact: true }) });

async function expectSound(page: Page) {
  // Section headings fade in with the scroll; measure them at rest.
  await page.emulateMedia({ reducedMotion: "reduce" });
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(({ id, nodes }) => [id, nodes.map((node) => node.html)]),
  ).toEqual([]);
}

async function save(page: Page) {
  await page.locator(".vd-export").click();
  // Export and cancel share the look of the download button.
  const download = page.locator(".im-save:not(.vd-export)");
  await expect(download).toBeVisible({ timeout: 60_000 });
  const waiting = page.waitForEvent("download");
  await download.click();
  return readFileSync(await (await waiting).path());
}

test("an uploaded video takes stacked edits and exports once on /video", async ({
  page,
}) => {
  test.setTimeout(120_000);
  const uploads: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") uploads.push(request.url());
  });
  await openClip(page);
  await expect(page.locator(".im-bar")).toContainText("960 × 540");
  await expectSound(page);

  await option(page, "Change the shape").click();
  await page.locator(".im-choices label").filter({ hasText: "1:1" }).click();
  await expect(page.getByRole("radio", { name: "1:1" })).toBeChecked();
  await expect(page.locator(".vd-export")).toContainText("540 × 540");
  await expectSound(page);
  await page.getByRole("button", { name: "All edits" }).click();
  await option(page, "Make it smaller").click();
  await page.locator('.im-field input[type="range"]').fill("60");

  const bytes = await save(page);
  expect(bytes.subarray(4, 8).toString()).toBe("ftyp");
  expect(bytes.length).toBeLessThan(readFileSync(CLIP).length * 0.6);
  expect(uploads).toEqual([]);
});

test("a job picks the settings before the file, and bad files are refused", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.goto("/video", { waitUntil: "networkidle" });
  await expectSound(page);
  await page.locator('.im-hero input[type="file"]').setInputFiles({
    name: "notes.mp4",
    mimeType: "video/mp4",
    buffer: Buffer.from("not a video"),
  });
  await expect(page.locator(".im-problem")).toBeVisible();

  const waiting = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /Loop it in a README/ }).click();
  await (await waiting).setFiles(CLIP);
  await expect(
    page.getByRole("heading", { name: "Turn into a GIF" }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".vd-export")).toContainText("640 × 360");
  const bytes = await save(page);
  expect(bytes.subarray(0, 6).toString()).toBe("GIF89a");
});
