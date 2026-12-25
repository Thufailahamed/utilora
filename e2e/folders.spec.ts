import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const noOverflow = () =>
  document.documentElement.scrollWidth <= window.innerWidth + 1;
async function clean(page: Page) {
  // Contrast is only meaningful once colour transitions have settled.
  await page.waitForFunction(() =>
    [...document.querySelectorAll(".fold")].every((root) =>
      root
        .getAnimations({ subtree: true })
        .every((animation) => animation.playState !== "running"),
    ),
  );
  expect(await page.evaluate(noOverflow)).toBe(true);
  expect(
    (await new AxeBuilder({ page }).include(".fold").analyze()).violations,
  ).toEqual([]);
}
async function save(page: Page, name: string | RegExp) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name }).click(),
  ]);
  return { name: file.suggestedFilename(), path: await file.path() };
}

test("gallery search, collections and ZIP pack", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/folders", { waitUntil: "networkidle" });
  const cards = page.locator("#folders .fold-card");
  const total = await cards.count();
  expect(total).toBeGreaterThan(150);
  await expect(page.getByRole("status").first()).toHaveText(/^\d{3} designs$/);
  await clean(page);
  await page.getByRole("button", { name: /See all \d+ in Food/ }).click();
  await expect(cards).toHaveCount(60);
  await expect(
    page.getByRole("heading", { name: "Food and drink" }),
  ).toBeFocused();
  await page.getByRole("button", { name: /Show \d+ more/ }).click();
  expect(await cards.count()).toBeGreaterThan(60);
  const names = await cards.locator("span").allTextContents();
  expect(new Set(names).size).toBe(names.length);
  await page.getByRole("button", { name: "All", exact: true }).click();
  await page.getByRole("searchbox").fill("neon mug");
  await expect(cards).toHaveCount(1);
  await expect(cards).toContainText("5 versions");
  await page.getByRole("searchbox").fill("nothing like this");
  await page.getByRole("button", { name: "Show all designs" }).click();
  await expect(cards).toHaveCount(total);
  await page.getByRole("searchbox").fill("koi pond");
  await expect(cards).toHaveCount(1);
  await cards.first().hover();
  await page.getByRole("button", { name: "Select Koi Pond" }).click();
  await page.getByRole("searchbox").fill("busy bee");
  await cards.first().hover();
  await page.getByRole("button", { name: "Select Busy Bee" }).click();
  await clean(page);
  await page.getByLabel("Format").selectOption("ico");
  const zip = await save(page, "Download ZIP");
  const list = execFileSync("unzip", ["-l", zip.path]).toString();
  expect(list).toContain("koi-pond.ico");
  expect(list).toContain("busy-bee.ico");
  expect(errors).toEqual([]);
});

test("the hero watches the mouse, shuffles and rests on pause", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/folders", { waitUntil: "networkidle" });
  const gaze = () =>
    page
      .locator(".fold-eye b")
      .nth(1)
      .evaluate((el: HTMLElement) => parseFloat(el.style.translate || "0"));
  await page.mouse.move(60, 500);
  await expect.poll(gaze).toBeLessThan(-12);
  await page.mouse.move(1220, 500);
  await expect.poll(gaze).toBeGreaterThan(12);
  await page.getByRole("button", { name: "Pause background motion" }).click();
  await page.waitForTimeout(200);
  const rest = await gaze();
  await page.mouse.move(60, 500);
  await page.waitForTimeout(400);
  expect(await gaze()).toBe(rest);
  const first = page.locator(".fold-fan a").first();
  const before = await first.getAttribute("href");
  await page.getByRole("button", { name: "Shuffle" }).click();
  await expect(first).not.toHaveAttribute("href", before!);
  await expect(page.locator(".fold-fan a")).toHaveCount(7);
});

test("studio recolours, stamps and exports real icon files", async ({
  page,
}) => {
  await page.goto("/folders/lime", { waitUntil: "networkidle" });
  const canvas = page.locator(".fold-stage > canvas");
  await expect(canvas).toHaveAttribute("data-ready", "");
  const pixel = () =>
    canvas.evaluate((c: HTMLCanvasElement) => [
      ...c.getContext("2d")!.getImageData(200, 700, 1, 1).data,
    ]);
  await expect.poll(async () => (await pixel())[3]).toBe(255);
  const before = await pixel();
  await page.getByRole("slider", { name: /Colour shift/ }).fill("120");
  await expect.poll(pixel).not.toEqual(before);
  await page.getByRole("button", { name: "Music", exact: true }).click();
  await expect(page.getByRole("slider", { name: /Symbol size/ })).toBeVisible();
  await page.getByRole("button", { name: "White", exact: true }).click();
  await page.getByPlaceholder("Or initials").fill("UTIL");
  await expect(page.getByPlaceholder("Or initials")).toHaveValue("UTI");
  await clean(page);

  const png = await save(page, /PNG/);
  expect(png.name).toBe("lime-custom.png");
  expect((await readFile(png.path)).readUInt32BE(16)).toBe(1024);
  const ico = await readFile((await save(page, /Windows/)).path);
  expect(ico.readUInt16LE(4)).toBe(7);
  const icns = await readFile((await save(page, /Mac/)).path);
  expect(icns.subarray(0, 4).toString()).toBe("icns");
  expect(icns.readUInt32BE(4)).toBe(icns.length);

  await page.getByRole("button", { name: "Start over" }).click();
  await expect.poll(pixel).toEqual(before);
});

test("fits a phone and unknown folders are 404", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const path of ["/folders", "/folders/busy-bee"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    await clean(page);
  }
  await page.goto("/folders/neon-cherries", { waitUntil: "networkidle" });
  await expect(
    page.getByRole("heading", { name: "Other versions" }),
  ).toBeVisible();
  await clean(page);
  expect((await page.goto("/folders/not-a-folder"))!.status()).toBe(404);
});
