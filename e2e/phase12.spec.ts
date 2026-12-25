import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  createTestWav,
  encodeGif,
  quantizeFrame,
} from "../packages/media-engine/index.ts";

const FIXTURES = join("test-results", "media-fixtures");

test.beforeAll(() => {
  mkdirSync(FIXTURES, { recursive: true });
  const samples: number[] = [];
  for (let index = 0; index < 8000; index += 1)
    samples.push(
      Math.round(Math.sin((2 * Math.PI * 440 * index) / 8000) * 9000),
    );
  writeFileSync(join(FIXTURES, "sample.wav"), createTestWav(samples, 8000));
  writeFileSync(
    join(FIXTURES, "sample.mp4"),
    readFileSync(
      join(
        "packages",
        "tool-registry",
        "media-tools",
        "fixtures",
        "sample.mp4",
      ),
    ),
  );
  writeFileSync(
    join(FIXTURES, "sample.srt"),
    "1\n00:00:00,500 --> 00:00:02,000\nWelcome to Utilora\n\n2\n00:00:02,500 --> 00:00:04,000\nEveryday tools that stay local\n",
  );
  const width = 8;
  const height = 8;
  const rgba = new Uint8Array(width * height * 4);
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    rgba[pixel * 4] = (pixel * 7) % 256;
    rgba[pixel * 4 + 1] = (pixel * 3) % 256;
    rgba[pixel * 4 + 2] = 128;
    rgba[pixel * 4 + 3] = 255;
  }
  const frame = quantizeFrame(rgba, width, height, 16);
  writeFileSync(
    join(FIXTURES, "sample.gif"),
    encodeGif({
      width,
      height,
      frames: [
        { ...frame, delayMs: 100, disposal: 1 },
        { ...frame, delayMs: 100, disposal: 1 },
      ],
    }),
  );
});

async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

async function expectNoAxeViolations(page: Page, label = "page") {
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations, label).toEqual([]);
}

async function runWorkbench(page: Page) {
  await page.locator(".tool-run-row button[type=submit]").click();
  await expect(
    page.getByRole("button", { name: "Download" }).first(),
  ).toBeVisible({
    timeout: 30_000,
  });
}

test("Video and Audio hubs list their media tools", async ({ page }) => {
  await page.goto("/video", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText(/video/i);
  await expect(
    page.locator('a[href="/video/gif-inspector"]').first(),
  ).toBeVisible();
  await expect(
    page.locator('a[href="/video/video-trim-planner"]').first(),
  ).toBeVisible();
  await page.goto("/audio", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    /drop a sound/i,
  );
  await expect(
    page.locator('a[href="/audio/audio-trimmer"]').first(),
  ).toBeVisible();
  await expectNoOverflow(page);
  await expectNoAxeViolations(page, "/audio");
});

test("Audio trimmer processes a WAV file and offers a download", async ({
  page,
}) => {
  await page.goto("/audio/audio-trimmer", { waitUntil: "networkidle" });
  await page
    .locator('.tool-workbench input[type="file"]')
    .first()
    .setInputFiles(join(FIXTURES, "sample.wav"));
  await runWorkbench(page);
  await expect(page.getByText("audio-trimmer.wav").first()).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download" }).first().click();
  expect((await downloadPromise).suggestedFilename()).toMatch(/\.wav$/);
});

test("Media workspace previews a real MP4 and records a clip", async ({
  page,
}) => {
  await page.goto("/video/video-trim-planner", { waitUntil: "networkidle" });
  const panel = page.locator(".media-panel");
  await panel
    .locator('input[type="file"]')
    .setInputFiles(join(FIXTURES, "sample.mp4"));
  await expect(panel.locator(".media-preview video")).toBeVisible({
    timeout: 20_000,
  });
  await expect(panel.locator(".media-meta-grid")).toContainText("MP4");
  await expect(panel.locator(".media-meta-grid")).toContainText("320×180");
  await panel.getByLabel(/End/).fill("0.8");
  const downloadPromise = page.waitForEvent("download", { timeout: 90_000 });
  await panel.getByRole("button", { name: "Export clip" }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/\.(webm|mp4)$/);
});

test("Audio workspace decodes audio, draws a waveform and exports a selection", async ({
  page,
}) => {
  await page.goto("/audio/audio-trimmer", { waitUntil: "networkidle" });
  const panel = page.locator(".media-panel");
  await panel
    .locator('input[type="file"]')
    .setInputFiles(join(FIXTURES, "sample.wav"));
  await panel.getByRole("button", { name: /Decode and draw waveform/ }).click();
  await expect(panel.getByText(/channel\(s\).*Hz.*decoded/)).toBeVisible({
    timeout: 20_000,
  });
  await expect(
    panel.getByRole("button", { name: /Export selection as WAV/ }),
  ).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await panel.getByRole("button", { name: /Export selection as WAV/ }).click();
  expect((await downloadPromise).suggestedFilename()).toMatch(/\.wav$/);
});

test("Subtitle workspace reads SRT and exports WebVTT", async ({ page }) => {
  await page.goto("/video/video-subtitle-editor", { waitUntil: "networkidle" });
  const panel = page.locator(".media-panel");
  await panel
    .locator('input[type="file"]')
    .setInputFiles(join(FIXTURES, "sample.srt"));
  await expect(panel.getByLabel("Subtitle text")).toContainText(
    "Welcome to Utilora",
  );
  await expect(panel.getByText(/2 cues/)).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await panel.getByRole("button", { name: "Export VTT" }).click();
  expect((await downloadPromise).suggestedFilename()).toMatch(/\.vtt$/);
});

test("GIF workspace shows frame thumbnails", async ({ page }) => {
  await page.goto("/video/gif-inspector", { waitUntil: "networkidle" });
  const panel = page.locator(".media-panel");
  await panel
    .locator('input[type="file"]')
    .setInputFiles(join(FIXTURES, "sample.gif"));
  await expect(panel.locator(".media-gif-strip img").first()).toBeVisible();
  await expect(panel.getByText(/2 frames/)).toBeVisible();
});

test("Media pages do not overflow at 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const path of [
    "/video",
    "/audio",
    "/video/video-trim-planner",
    "/audio/audio-trimmer",
  ]) {
    await page.goto(path, { waitUntil: "networkidle" });
    await expectNoOverflow(page);
  }
});
