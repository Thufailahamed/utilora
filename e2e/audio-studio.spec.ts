import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const SOUND = resolve("apps/web/public/audio-studio/sample.m4a");
const VIDEO = resolve("apps/web/public/video-studio/sample.mp4");

/** A 16-bit WAV: 440 Hz left, 880 Hz right, with silence from 1 to 3 s. */
function tones(seconds = 4, rate = 48_000) {
  const frames = seconds * rate;
  const file = Buffer.alloc(44 + frames * 4);
  file.write("RIFF", 0);
  file.writeUInt32LE(36 + frames * 4, 4);
  file.write("WAVEfmt ", 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20);
  file.writeUInt16LE(2, 22);
  file.writeUInt32LE(rate, 24);
  file.writeUInt32LE(rate * 4, 28);
  file.writeUInt16LE(4, 32);
  file.writeUInt16LE(16, 34);
  file.write("data", 36);
  file.writeUInt32LE(frames * 4, 40);
  for (let i = 0; i < frames; i += 1) {
    const t = i / rate;
    const level = t >= 1 && t < 3 ? 0 : 8_000;
    file.writeInt16LE(
      Math.round(level * Math.sin(2 * Math.PI * 440 * t)),
      44 + i * 4,
    );
    file.writeInt16LE(
      Math.round(level * Math.sin(2 * Math.PI * 880 * t)),
      46 + i * 4,
    );
  }
  return { name: "tones.wav", mimeType: "audio/wav", buffer: file };
}

function readWav(file: Buffer) {
  const at = file.indexOf("data") + 8;
  const channels = file.readUInt16LE(22);
  const rate = file.readUInt32LE(24);
  const frames = Math.floor((file.length - at) / (2 * channels));
  const channel = (c: number) =>
    Array.from({ length: frames }, (_, i) =>
      file.readInt16LE(at + (i * channels + c) * 2),
    );
  return { channels, rate, seconds: frames / rate, channel };
}

/** Upward zero crossings per second. */
function pitch(samples: number[], rate: number) {
  let count = 0;
  for (let i = 1; i < samples.length; i += 1)
    if (samples[i - 1]! < 0 && samples[i]! >= 0) count += 1;
  return (count * rate) / samples.length;
}

const panel = (page: Page) => page.locator(".im-panel");
const option = (page: Page, name: string) =>
  page
    .locator(".vd-options li > button:first-child")
    .filter({ has: page.getByText(name, { exact: true }) });
const pick = (page: Page, name: string) =>
  panel(page)
    .locator(".im-choices label")
    .filter({ has: page.getByText(name, { exact: true }) })
    .click();
const back = (page: Page) =>
  page.getByRole("button", { name: "All edits" }).click();

async function open(page: Page, files: Parameters<Page["setInputFiles"]>[1]) {
  await page.goto("/audio", { waitUntil: "load" });
  // The page answers the file input once its script has started.
  await expect(page.locator(".au-hero-wave")).toBeVisible();
  await page.waitForLoadState("networkidle").catch(() => {});
  await page
    .locator('.im-hero input[type="file"]')
    .first()
    .setInputFiles(files);
  await expect(
    page.getByRole("heading", { name: "What should we do?" }),
  ).toBeVisible({ timeout: 30_000 });
  await expect(page.locator(".vd-export")).toBeEnabled({ timeout: 30_000 });
}

async function save(page: Page) {
  const start = page.locator(".vd-export");
  await expect(start).toBeEnabled({ timeout: 30_000 });
  await start.click();
  const download = page.locator(".im-save:not(.vd-export)");
  await expect(download).toBeVisible({ timeout: 60_000 });
  const waiting = page.waitForEvent("download");
  await download.click();
  const file = await waiting;
  return {
    name: file.suggestedFilename(),
    data: readFileSync(await file.path()),
  };
}

async function expectSound(page: Page) {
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

test("a dropped recording takes stacked edits and exports once on /audio", async ({
  page,
}) => {
  const sent: string[] = [];
  page.on("request", (request) => {
    if (request.method() !== "GET") sent.push(request.url());
  });
  await open(page, tones());
  await expect(page.locator(".im-bar")).toContainText("Stereo");
  await expectSound(page);

  await option(page, "Cut the silence").click();
  await expect(
    page.getByRole("heading", { name: "Cut the silence" }),
  ).toBeFocused();
  await pick(page, "0.3 s");
  await expect(panel(page).locator(".vd-length")).toContainText(/1\.[67] s/);
  await back(page);
  await option(page, "Left and right").click();
  await pick(page, "Only right");
  await back(page);
  await option(page, "Change pitch").click();
  await panel(page).locator('input[type="range"]').fill("-12");
  await expectSound(page);
  await back(page);
  await expect(page.locator(".vd-options li[data-on]")).toHaveCount(3);

  const { name, data } = await save(page);
  expect(name).toBe("tones-utilora.wav");
  const wav = readWav(data);
  expect(wav.channels).toBe(1);
  expect(wav.seconds).toBeGreaterThan(2.2);
  expect(wav.seconds).toBeLessThan(2.45);
  // The right side was 880 Hz; an octave down is 440.
  const first = wav.channel(0).slice(4_800, 38_400);
  expect(Math.abs(pitch(first, wav.rate) - 440)).toBeLessThan(8);
  await expectSound(page);
  expect(sent).toEqual([]);
});

test("trim handles work by keyboard and can take the middle out", async ({
  page,
}) => {
  await open(page, tones());
  const start = page.getByRole("slider", { name: "Start" }).first();
  await start.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await expect(start).toHaveAttribute("aria-valuenow", "1");
  const end = page.getByRole("slider", { name: "End" }).first();
  await end.focus();
  await page.keyboard.press("Shift+ArrowLeft");
  await expect(end).toHaveAttribute("aria-valuenow", "3");

  await option(page, "Trim or cut").click();
  await expect(panel(page).locator(".vd-length strong")).toHaveText(/0:02/);
  await pick(page, "Take it out");
  await back(page);
  await expect(option(page, "Trim or cut")).toContainText("Without");
  const wav = readWav((await save(page)).data);
  expect(wav.seconds).toBeCloseTo(2, 1);
  // Both loud ends are left, so there is no silence in the middle.
  const middle = wav.channel(0).slice(47_000, 49_500);
  expect(Math.max(...middle)).toBeGreaterThan(5_000);

  await page.getByRole("button", { name: "Change something" }).click();
  await page.getByRole("button", { name: "Remove: Trim or cut" }).click();
  await expect(start).toHaveAttribute("aria-valuenow", "0");
});

test("sound plays, and the original can be compared", async ({ page }) => {
  await open(page, SOUND);
  await page.getByRole("button", { name: "Play", exact: true }).click();
  const time = page.locator(".vd-deck p span").first();
  await expect(time).not.toHaveText("0:00.0");
  const compare = page.getByRole("button", { name: "Original" });
  await compare.click();
  await expect(compare).toHaveAttribute("aria-pressed", "true");
  // A new format changes nothing to hear, so the original keeps playing.
  await option(page, "Convert").click();
  await pick(page, "WAV");
  await expect(compare).toHaveAttribute("aria-pressed", "true");
  await back(page);
  await option(page, "Change speed").click();
  await panel(page).locator('input[type="range"]').fill("2");
  await expect(compare).toHaveAttribute("aria-pressed", "false");
  await expect(page.locator(".vd-deck p")).toContainText("of 0:06.8");
  await expect(
    page.getByRole("button", { name: "Pause", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Pause", exact: true }).click();
});

test("files join in the chosen order", async ({ page }) => {
  await open(page, [tones(), tones()]);
  await expect(page.locator(".im-bar")).toContainText("0:08");
  await option(page, "Join files").click();
  await expect(panel(page).locator(".au-files li")).toHaveCount(2);
  await panel(page).locator('input[type="file"]').setInputFiles(SOUND);
  await expect(panel(page).locator(".au-files li")).toHaveCount(3);
  await page.getByRole("button", { name: "Move sample.m4a up" }).click();
  await expect(panel(page).locator(".au-files li").nth(1)).toContainText(
    "sample.m4a",
  );
  await expectSound(page);
  const last = page.getByRole("button", { name: "Remove tones.wav" }).last();
  await last.click();
  await expect(panel(page).locator(".au-files li")).toHaveCount(2);
  await expect(page.locator(".im-bar")).toContainText("0:17.6");
});

test("a video gives up its sound, in a smaller file", async ({ page }) => {
  await open(page, VIDEO);
  await option(page, "Make it smaller").click();
  await pick(page, "Speech");
  const { name, data } = await save(page);
  expect(name).toMatch(/^sample-utilora\.(m4a|ogg)$/);
  expect(data.length).toBeGreaterThan(5_000);
});

test("files that are not sound explain themselves", async ({ page }) => {
  await page.goto("/audio", { waitUntil: "networkidle" });
  const input = page.locator('.im-hero input[type="file"]').first();
  await input.setInputFiles({
    name: "broken.mp3",
    mimeType: "audio/mpeg",
    buffer: Buffer.from("this is not a sound"),
  });
  const alert = page.locator(".au-hero .im-problem");
  await expect(alert).toContainText("not a sound");
  await input.setInputFiles({
    name: "empty.wav",
    mimeType: "audio/wav",
    buffer: Buffer.alloc(0),
  });
  await expect(alert).toContainText("empty");
});

test("demos, pads and jobs lead into the studio", async ({ page }) => {
  await page.goto("/audio", { waitUntil: "networkidle" });
  await expectSound(page);
  const pad = page.getByRole("button", { name: /^Deep/ });
  await pad.click();
  await expect(pad).toHaveAttribute("aria-pressed", "true", {
    timeout: 30_000,
  });
  await page.getByRole("button", { name: /Open “Deep”/ }).click();
  await expect(page.getByRole("heading", { name: "Change pitch" })).toBeVisible(
    { timeout: 30_000 },
  );
  await back(page);
  await page.getByRole("button", { name: "Close recording" }).click();
  await expect(page.locator(".au-tape")).toBeFocused();
  await page.getByRole("button", { name: /^Lose the hiss/ }).click();
  await expect(page.getByRole("heading", { name: "Reduce noise" })).toBeVisible(
    { timeout: 30_000 },
  );

  // A job uses the open recording; without one it asks for a file.
  await back(page);
  await page.getByRole("button", { name: "Close recording" }).click();
  const chooser = page.waitForEvent("filechooser");
  await page.getByRole("button", { name: /^Make a ringtone/ }).click();
  await (await chooser).setFiles(SOUND);
  await expect(page.getByRole("heading", { name: "Trim or cut" })).toBeVisible({
    timeout: 30_000,
  });
  await back(page);
  await expect(option(page, "Fade in and out")).toContainText("0.3 s in");

  // Back from a tool page finds the recording and its edits again.
  const start = page.getByRole("slider", { name: "Start" }).first();
  await start.focus();
  await page.keyboard.press("Shift+ArrowRight");
  await page.locator('.im-tool[href="/audio/audio-trimmer"]').click();
  await page.waitForURL("**/audio/audio-trimmer");
  await page.goBack();
  await expect(option(page, "Fade in and out")).toContainText("0.3 s in", {
    timeout: 30_000,
  });
  await expect(start).toHaveAttribute("aria-valuenow", "1");
});

test("every audio tool is listed on /audio", async ({ page }) => {
  await page.goto("/audio");
  await expect(page.locator(".im-tool")).toHaveCount(25);
  await expect(page.locator(".im-tool .pd-icon rect").first()).toBeVisible();
  await expect(page.locator(".im-tool .pd-icon.lucide")).toHaveCount(0);
});
