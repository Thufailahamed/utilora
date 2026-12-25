import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const noOverflow = () =>
  document.documentElement.scrollWidth <= window.innerWidth + 1;
const pages = [
  "/home",
  "/home/furniture",
  "/home/materials",
  "/home/renovation",
  "/home/collections",
  "/home/calculators",
  "/home/sources",
  "/home/projects",
  "/home/compare",
  "/home/planner",
];
const saved = async (page: Page, click: () => Promise<void>) => {
  const [file] = await Promise.all([page.waitForEvent("download"), click()]);
  return {
    name: file.suggestedFilename(),
    data: await readFile(await file.path()),
  };
};
const exportAs = (page: Page, name: string) =>
  saved(page, async () => {
    const menu = page.locator(".pln-menu");
    if ((await menu.getAttribute("open")) === null)
      await menu.locator("summary").click();
    await menu.getByRole("button", { name }).click();
  });

for (const path of pages)
  test(`${path} is accessible and fits a phone`, async ({ page }) => {
    await page.goto(path, { waitUntil: "networkidle" });
    const found = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      found.violations.map((v) => [v.id, v.nodes[0]?.html.slice(0, 160)]),
    ).toEqual([]);
    await page.setViewportSize({ width: 375, height: 800 });
    expect(await page.evaluate(noOverflow)).toBe(true);
  });

test("library search, filters, save and detail", async ({ page }) => {
  await page.goto("/home/furniture", { waitUntil: "networkidle" });
  await page.getByRole("searchbox").first().fill("chair");
  const tiles = page.locator(".hom-tile, .grad-grid > li, .hom-masonry > li");
  await expect(tiles.first()).toBeVisible();
  await tiles.first().getByRole("link").first().click();
  await expect(page).toHaveURL(/\/home\/furniture\/[a-z0-9-]+$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.getByText(/CC0|Creative Commons/).first()).toBeVisible();
});

test("unknown addresses return 404", async ({ request }) => {
  for (const path of ["/home/nothing", "/home/houses/not-a-house"])
    expect((await request.get(path)).status()).toBe(404);
});

test("planner: draw, edit, undo, reload and export", async ({ page }) => {
  await page.goto("/home/planner", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Draw a room" }).click();
  const canvas = page.locator(".pln-canvas");
  const box = (await canvas.boundingBox())!;
  await page.mouse.move(box.x + 120, box.y + 100);
  await page.mouse.down();
  await page.mouse.move(box.x + 420, box.y + 330, { steps: 6 });
  await page.mouse.up();
  await expect(page.locator(".pln-wall")).toHaveCount(4);
  await expect(page.locator(".pln-room")).toHaveCount(1);

  // A second room by typed size.
  await page.getByRole("button", { name: "Add", exact: true }).click();
  await page.getByRole("textbox", { name: "Name", exact: true }).fill("Study");
  await page.getByRole("textbox", { name: /^Width/ }).fill("3,2");
  await page.getByRole("button", { name: "Add room" }).click();
  await expect(page.locator(".pln-room")).toHaveCount(2);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".pln-room")).toHaveCount(1);
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(page.locator(".pln-room")).toHaveCount(2);

  await page.getByRole("button", { name: "Double bed" }).click();
  await expect(page.locator(".pln-item")).toHaveCount(1);
  const width = page.getByRole("textbox", { name: /^Width/ });
  await width.fill("180 cm");
  await width.press("Enter");
  await expect(width).toHaveValue("1.80");
  await width.fill("wide");
  await width.press("Enter");
  await expect(page.getByRole("alert").first()).toBeVisible();

  await expect(page.getByText("Saved in this browser")).toBeVisible();
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.locator(".pln-room")).toHaveCount(2);
  await expect(page.locator(".pln-item")).toHaveCount(1);

  expect((await exportAs(page, "SVG drawing")).data.toString()).toMatch(
    /^<svg/,
  );
  const png = await exportAs(page, "PNG picture");
  expect(png.data.subarray(1, 4).toString()).toBe("PNG");
  const pdf = await exportAs(page, "PDF, all floors");
  expect(pdf.data.subarray(0, 5).toString()).toBe("%PDF-");
  const json = await exportAs(page, "Project file");
  expect(JSON.parse(json.data.toString()).floors).toHaveLength(1);

  await page.getByRole("button", { name: "Plans" }).click();
  await page.locator('input[type="file"]').setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("not a plan"),
  });
  await expect(page.getByText("This is not a plan file.")).toBeVisible();
});

test("planner: 3D view, walk mode and picture", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/home/planner", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Open the example" }).click();
  await page.locator(".pln-models button").first().click();
  await page.getByRole("button", { name: "3D", exact: true }).click();
  await expect(page.locator(".pln-scene canvas")).toBeVisible();
  await page.waitForLoadState("networkidle");
  const png = await exportAs(page, "3D view as PNG");
  expect(png.data.subarray(1, 4).toString()).toBe("PNG");
  // A blank picture compresses to almost nothing.
  expect(png.data.length).toBeGreaterThan(20_000);
  await page.getByRole("button", { name: "Walk", exact: true }).click();
  await expect(page.locator(".pln-pad")).toBeVisible();
  await page.getByRole("button", { name: "Lamps" }).click();
  await page.getByRole("button", { name: "2D", exact: true }).click();
  await expect(page.locator(".pln-canvas")).toBeVisible();
  expect(errors).toEqual([]);
});

test("project: board, budget, tasks and report", async ({ page }) => {
  await page.goto("/home/projects", { waitUntil: "networkidle" });
  await page.getByLabel("New project").fill("Kitchen");
  await page.getByRole("button", { name: "Create project" }).click();
  await page.getByLabel("Total budget").fill("5000");
  await page.getByLabel("Item").fill("Worktop");
  await page.getByLabel("Estimate").fill("1200");
  await page.getByRole("button", { name: "Add cost" }).click();
  await expect(page.getByText("$3,800")).toBeVisible();
  await page.getByRole("textbox", { name: "Task" }).fill("Get quotes");
  await page.getByRole("button", { name: "Add task" }).click();
  await page.getByRole("checkbox", { name: "Get quotes" }).check();
  await expect(page.getByText("1 of 1 done")).toBeVisible();
  await page.reload({ waitUntil: "networkidle" });
  await expect(page.getByText("1 of 1 done")).toBeVisible();
  const report = await saved(page, () =>
    page.getByRole("button", { name: "Download report" }).click(),
  );
  expect(report.data.subarray(0, 5).toString()).toBe("%PDF-");
  await page
    .getByRole("button", { name: "Delete", exact: true })
    .first()
    .click();
  await expect(page.getByRole("dialog")).toContainText("cannot be undone");
});

test("library files are served, and nothing outside the library is", async ({
  page,
  request,
}) => {
  const model = await request.get("/home-library/models/sofa-sofa-02.glb");
  expect(model.status()).toBe(200);
  expect(model.headers()["content-type"]).toBe("model/gltf-binary");
  expect((await model.body()).subarray(0, 4).toString()).toBe("glTF");
  for (const path of [
    "/home-library/models/no-such-model.glb",
    "/home-library/models/sofa-sofa-02.txt",
    "/home-library/houses/..%2F..%2Fpackage.json",
    "/home-library/houses/..%2Fmodels%2Fsofa-sofa-02.glb",
  ])
    expect((await request.get(path)).status(), path).toBe(404);
  await page.goto("/home/houses");
  const picture = page.locator('img[src^="/home-library/houses/"]').first();
  await expect
    .poll(() => picture.evaluate((i: HTMLImageElement) => i.naturalWidth))
    .toBeGreaterThan(0);
});
