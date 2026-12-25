import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import featured from "../packages/tool-registry/design/featured.json" with { type: "json" };

const noOverflow = () =>
  document.documentElement.scrollWidth <= window.innerWidth + 1;
const download = async (page: Page, name: string | RegExp) => {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name }).click(),
  ]);
  return {
    name: file.suggestedFilename(),
    data: await readFile(await file.path()),
  };
};
const wallpaper = featured.wallpapers[0]!;
const texture = featured.textures.find((t) => t.seamless)!;
const pattern = featured.patterns.find((p) => "body" in p)!;

test("icon search, recolour, copy and download", async ({ page }) => {
  await page.goto("/design/icons?q=rocket", { waitUntil: "networkidle" });
  const cells = page.locator(".dsn-cell");
  await expect(cells.first()).toBeVisible();
  await page.getByRole("button", { name: /^rocket, Lucide/ }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText("ISC");
  const svg = await download(page, /^(Download )?SVG$/);
  expect(svg.data.toString()).toMatch(/^<svg /);
  const png = await download(page, "PNG 1024");
  expect(png.data.subarray(1, 4).toString()).toBe("PNG");
  expect(png.data.readUInt32BE(16)).toBe(1024);
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
});

test("font search, live text, comparison and detail", async ({ page }) => {
  await page.goto("/design/fonts", { waitUntil: "networkidle" });
  await page.getByRole("searchbox").fill("space grotesk");
  await expect(page.getByRole("status").first()).toContainText("1 result");
  await page.getByPlaceholder(/Type anything/).fill("Hamburg 123");
  await expect(page.locator(".dsn-font[data-ready]").first()).toHaveText(
    "Hamburg 123",
  );
  await page.getByRole("checkbox", { name: "Compare" }).check();
  await page.getByRole("searchbox").fill("work sans");
  await expect(page.locator(".dsn-grid > li").first()).toContainText(
    "Work Sans",
  );
  await page.getByRole("checkbox", { name: "Compare" }).first().check();
  await expect(
    page.getByRole("region", { name: "Font comparison" }),
  ).toBeVisible();
  await page.goto("/design/fonts/space-grotesk", { waitUntil: "networkidle" });
  await page.getByLabel("Weight").fill("700");
  await expect(page.locator(".dsn-specimen")).toHaveCSS(
    "font-variation-settings",
    /"wght" 700/,
  );
  await expect(page.getByText("SIL Open Font").first()).toBeVisible();
  await expect(page.locator(".dsn-files a").first()).toHaveAttribute(
    "href",
    /^https:\/\//,
  );
});

test("pattern recolours and exports", async ({ page }) => {
  await page.goto(`/design/patterns/${pattern.id}`, {
    waitUntil: "networkidle",
  });
  await page.getByLabel("Background").fill("#d3fa72");
  const svg = await download(page, "Download SVG");
  expect(svg.data.toString()).toContain('fill="#d3fa72"');
  const png = await download(page, "PNG tile");
  expect(png.data.subarray(1, 4).toString()).toBe("PNG");
});

test("texture and wallpaper previews link to the publisher", async ({
  page,
}) => {
  await page.goto(`/design/textures/${texture.id}`);
  await expect(page.locator(".dsn-repeat")).toBeVisible();
  await page.goto(`/design/wallpapers/${wallpaper.id}`, {
    waitUntil: "networkidle",
  });
  await page.getByRole("button", { name: "Phone" }).click();
  await expect(page.locator(".dsn-device.is-phone")).toBeVisible();
  await expect(
    page.getByRole("link", { name: /^Download/ }).first(),
  ).toHaveAttribute("href", /^https:\/\//);
  await expect(page.locator(".dsn-facts")).toContainText(wallpaper.author);
});

test("mockup keeps the inserted image local and exports it", async ({
  page,
}) => {
  const uploads: string[] = [];
  page.on("request", (r) => r.method() !== "GET" && uploads.push(r.url()));
  await page.goto("/design/mockups/pixel-10", { waitUntil: "networkidle" });
  const red = await page.evaluate(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 60;
    const x = c.getContext("2d")!;
    x.fillStyle = "#ff0000";
    x.fillRect(0, 0, 60, 60);
    return c.toDataURL("image/png").split(",")[1]!;
  });
  await page.getByLabel("Choose your screenshot").setInputFiles({
    name: "shot.png",
    mimeType: "image/png",
    buffer: Buffer.from(red, "base64"),
  });
  await expect(page.getByText(/Placed/)).toBeVisible();
  const at = (x: number, y: number) =>
    page.locator(".dsn-mockup canvas").evaluate(
      (node, [px, py]) => {
        const c = node as HTMLCanvasElement;
        return [
          ...c
            .getContext("2d")!
            .getImageData(c.width * px!, c.height * py!, 1, 1).data,
        ];
      },
      [x, y],
    );
  await expect.poll(() => at(0.5, 0.5)).toEqual([255, 0, 0, 255]);
  // The camera and the outside of the frame are not painted over.
  expect(await at(0.002, 0.002)).toEqual([0, 0, 0, 0]);
  const png = await download(page, "Download PNG");
  expect(png.data.subarray(1, 4).toString()).toBe("PNG");
  expect(uploads).toEqual([]);
});

test("landing motion can be paused and rests with reduced motion", async ({
  page,
}) => {
  await page.goto("/design", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Pause background motion" }).click();
  await expect(
    page.getByRole("button", { name: "Play background motion" }),
  ).toBeVisible();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(page.locator(".dsn-pause")).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});

test("global search, favorites and credits", async ({ page }) => {
  await page.goto("/design", { waitUntil: "networkidle" });
  await page.getByRole("searchbox").fill("flower");
  await page.locator(".grad-cta").first().click();
  await expect(page).toHaveURL(/\/design\/search\?q=flower/);
  await expect(page.locator(".dsn-count")).toContainText(/[\d,]+ results/, {
    timeout: 20_000,
  });
  await expect(
    page.getByRole("link", { name: /^See all/ }).first(),
  ).toBeVisible();
  await page.goto(`/design/wallpapers/${wallpaper.id}`, {
    waitUntil: "networkidle",
  });
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await page.goto("/design/favorites", { waitUntil: "networkidle" });
  await expect(page.locator(".dsn-grid > li")).toHaveCount(1);
  await expect(
    page.getByRole("button", { name: /Copy all credits/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: `Remove ${wallpaper.name}` }).click();
  await expect(page.getByText("Nothing saved yet")).toBeVisible();
});

test("template editor inserts an icon and a backdrop", async ({ page }) => {
  await page.goto("/design/icons?q=rocket", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^rocket, Lucide/ }).click();
  await page.getByRole("link", { name: /^Use in/ }).click();
  await page.waitForURL("**/templates");
  page.on("dialog", (d) => d.accept());
  await page.goto("/templates/typst-invoice-pro", { waitUntil: "networkidle" });
  await page
    .getByRole("button", { name: /edit|customize|use/i })
    .first()
    .click();
  await page.getByRole("button", { name: "Insert rocket" }).first().click();
  await expect(page.getByText("Added rocket.")).toBeVisible();
  await page.getByLabel(/^Type/).selectOption("patterns");
  await page
    .getByRole("button", { name: `Insert ${pattern.name}`, exact: true })
    .first()
    .click();
  await expect(page.getByText(`Added ${pattern.name}.`)).toBeVisible();
  await page.getByLabel(/^Type/).selectOption("wallpapers");
  await page.getByLabel("Search design library").fill(wallpaper.name);
  await page
    .getByRole("button", { name: `Insert ${wallpaper.name}`, exact: true })
    .first()
    .click();
  await expect(page.getByText(`Added ${wallpaper.name}.`)).toBeVisible();
});

test("routes, redirects, metadata and sitemaps", async ({ page, request }) => {
  const moved = await request.get("/design/gradients", { maxRedirects: 0 });
  expect(moved.status()).toBe(308);
  expect(moved.headers().location).toContain("/gradients");
  expect((await request.get("/design/nothing")).status()).toBe(404);
  expect((await request.get("/design/icons/nothing")).status()).toBe(404);
  await page.goto("/design/fonts/not-a-font");
  await expect(page.locator('meta[name="robots"]').first()).toHaveAttribute(
    "content",
    /noindex/,
  );
  for (const file of ["design", "design-fonts", "design-wallpapers"]) {
    const xml = await (await request.get(`/sitemaps/${file}.xml`)).text();
    expect(xml).toContain("<loc>");
  }
  await page.goto("/design/wallpapers");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/design\/wallpapers$/,
  );
});

for (const path of [
  "/design",
  "/design/icons",
  "/design/icons/lucide",
  "/design/fonts",
  "/design/fonts/inter",
  "/design/illustrations",
  "/design/textures",
  "/design/patterns",
  `/design/patterns/${pattern.id}`,
  "/design/mockups/pixel-10",
  `/design/wallpapers/${wallpaper.id}`,
  "/design/collections",
  "/design/search",
  "/design/sources",
])
  test(`accessible and responsive: ${path}`, async ({ page }) => {
    await page.goto(path, { waitUntil: "networkidle" });
    expect(await page.evaluate(noOverflow)).toBe(true);
    const { violations } = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      violations.map((v) => `${v.id}: ${v.nodes[0]?.html.slice(0, 160)}`),
    ).toEqual([]);
  });
