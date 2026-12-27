import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const PAGES = [
  "/tech",
  "/tech/gpus",
  "/tech/smartphones?view=table",
  "/tech/products/canon-eos-r6",
  "/tech/products/amd-ryzen-7-9800x3d",
  "/tech/compare",
  "/tech/compare/amd-ryzen-7-9800x3d-vs-intel-core-ultra-9-285k",
  "/tech/benchmarks",
  "/tech/benchmarks/gpu",
  "/tech/rankings",
  "/tech/rankings/cpus",
  "/tech/finder",
  "/tech/pc-builder",
  "/tech/pc-builder/local-ai",
  "/tech/compatibility",
  "/tech/ai-hardware",
  "/tech/ai-models",
  "/tech/games",
  "/tech/games/cyberpunk-2077",
  "/tech/tools",
  "/tech/tools/pixel-density",
  "/tech/tools/llm-vram-calculator",
  "/tech/tools/ai-cost-calculator",
  "/tech/tools/device-size-comparison",
  "/tech/tools/sensor-size-comparison",
  "/tech/tools/gpu-comparison",
  "/tech/tools/pc-upgrade",
  "/tech/guides",
  "/tech/guides/gpu-for-blender",
  "/tech/glossary",
  "/tech/brands",
  "/tech/brands/nvidia",
  "/tech/deals",
  "/tech/saved",
  "/tech/search?q=4k+monitor+144hz",
  "/tech/about/data-sources",
  "/tech/about/privacy",
];
/** The page itself must not fail. A stopped API only removes prices and accounts. */
const watch = (page: Page) => {
  const bad: string[] = [];
  page.on("pageerror", (e) => bad.push(e.message));
  return bad;
};
const open = async (page: Page, path: string) => {
  const r = await page.goto(path);
  expect(r?.status(), path).toBe(200);
  await page.waitForLoadState("load");
};

test.describe("every kind of page", () => {
  for (const path of PAGES)
    test(path, async ({ page }, info) => {
      const bad = watch(page);
      if (info.project.name === "mobile")
        await page.emulateMedia({
          colorScheme: "dark",
          reducedMotion: "reduce",
        });
      await open(page, path);
      await expect(page.locator("h1")).toHaveCount(1);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        ),
        "sideways overflow",
      ).toBeLessThanOrEqual(0);
      const { violations } = await new AxeBuilder({ page })
        .include("main")
        .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
        .analyze();
      expect(
        violations.map(
          (v) =>
            `${v.id}: ${v.nodes[0]?.target} ${v.nodes[0]?.failureSummary?.slice(0, 160)}`,
        ),
      ).toEqual([]);
      expect(bad).toEqual([]);
    });
});

test("search understands a sentence and links to products", async ({
  page,
}) => {
  await open(page, "/tech");
  const box = page.getByRole("combobox").first();
  await box.fill("rtx 4070");
  await expect(page.getByRole("option").first()).toBeVisible();
  await box.press("Enter");
  await expect(page).toHaveURL(/\/tech\/search\?q=rtx/);
  await expect(page.locator("main")).toContainText("RTX 4070");
});
test("filters change the address and survive a reload", async ({ page }) => {
  await open(page, "/tech/gpus?vram.min=16");
  const text = await page.locator("main").innerText();
  await page.reload();
  expect(await page.locator("main").innerText()).toBe(text);
  await open(page, "/tech/gpus?vram.min=9999");
  await expect(page.locator("main")).toContainText(/no |nothing/i);
});
test("two products go from the list to one comparison", async ({ page }) => {
  await open(page, "/tech/cpus");
  const add = page.getByRole("button", { name: /^add .+ to comparison/i });
  await add.first().click();
  await add.first().click();
  const go = page.getByRole("link", { name: /^compare/i }).last();
  await expect(go).toBeVisible();
  await go.click();
  await expect(page).toHaveURL(/\/tech\/compare\/.+-vs-.+/);
});
test("compare has one address for both orders", async ({ page }) => {
  await open(
    page,
    "/tech/compare/intel-core-ultra-9-285k-vs-amd-ryzen-7-9800x3d",
  );
  await expect(page).toHaveURL(
    /compare\/amd-ryzen-7-9800x3d-vs-intel-core-ultra-9-285k/,
  );
});
test("a calculator updates its result and keeps it in the address", async ({
  page,
}) => {
  await open(page, "/tech/tools/pixel-density");
  await expect(page.locator("main")).toContainText("108.8");
  await page
    .getByLabel(/diagonal/i)
    .first()
    .fill("32");
  await expect(page.locator("main")).toContainText("91.8");
  await expect(page).toHaveURL(/diagonal=32/);
  await page.reload();
  await expect(page.locator("main")).toContainText("91.8");
});
test("the PC builder opens an example and checks it", async ({ page }) => {
  await open(page, "/tech/pc-builder?from=nas");
  await expect(page.locator("main")).toContainText(/fits|check/i);
});
test("saving works without an account", async ({ page }) => {
  await open(page, "/tech/products/canon-eos-r6");
  await page.getByRole("button", { name: /save/i }).first().click();
  await open(page, "/tech/saved");
  await expect(page.locator("main")).toContainText("Canon EOS R6");
});
test("unknown addresses are real 404 answers", async ({ request }) => {
  for (const p of [
    "/tech/nope",
    "/tech/products/nope",
    "/tech/tools/nope",
    "/tech/guides/nope",
    "/tech/brands/nope",
    "/tech/games/nope",
    "/tech/compare/nope-vs-nada",
    "/sitemaps/tech/nope.xml",
  ])
    expect((await request.get(p)).status(), p).toBe(404);
});
test("search engines get canonical addresses, data and maps", async ({
  page,
  request,
}) => {
  await open(page, "/tech/products/canon-eos-r6");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/tech\/products\/canon-eos-r6$/,
  );
  const ld = (
    await page.locator('script[type="application/ld+json"]').allTextContents()
  ).join();
  expect(ld).toContain("BreadcrumbList");
  expect(ld).not.toMatch(/aggregateRating|"review"/i);
  for (const p of ["/tech/saved", "/tech/deals", "/tech/gpus?vram.min=16"]) {
    await open(page, p);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute(
      "content",
      /noindex/,
    );
  }
  expect(await (await request.get("/sitemap.xml")).text()).toContain(
    "/sitemaps/tech/cameras.xml",
  );
  const cameras = await (
    await request.get("/sitemaps/tech/cameras.xml")
  ).text();
  expect(cameras).toContain("<image:loc>");
  expect(cameras).toContain("/tech/products/canon-eos-r6<");
});
test("the embed has no script and names its source", async ({ request }) => {
  const r = await request.get("/tech/embed/amd-ryzen-7-9800x3d");
  expect(r.status()).toBe(200);
  expect(r.headers()["content-security-policy"]).toContain(
    "default-src 'none'",
  );
  const html = await r.text();
  expect(html).not.toContain("<script");
  expect(html).toContain("/tech/products/");
});
test("the sitemap leaves out categories with a handful of products", async ({
  request,
}) => {
  const index = await (await request.get("/sitemap.xml")).text();
  expect(index).toContain("/sitemaps/tech/cpus.xml");
  expect(index).not.toContain("/sitemaps/tech/smartwatches.xml");
});
test("the first text of Calculators is never hidden", async ({ page }) => {
  await page.goto("/calculators");
  const hidden = await page
    .locator(".fin-hero-text > p")
    .evaluate((text) =>
      text
        .getAnimations()
        .some((a) =>
          (a.effect as KeyframeEffect)
            .getKeyframes()
            .some((frame) => frame.opacity === "0"),
        ),
    );
  expect(hidden).toBe(false);
});
test("the comparison bar moves back down once the cookie notice is answered", async ({
  page,
}) => {
  await open(page, "/tech/cpus");
  await page
    .getByRole("button", { name: /^add .+ to comparison/i })
    .first()
    .click();
  const bar = page.getByRole("complementary", { name: "Comparison" });
  const notice = page.getByRole("region", { name: "Privacy consent" });
  await expect(bar).toBeInViewport({ ratio: 1 });
  if (await notice.isVisible()) {
    const [low, high] = [await bar.boundingBox(), await notice.boundingBox()];
    expect(low!.y + low!.height).toBeLessThan(high!.y);
    await page.getByRole("button", { name: "Reject non-essential" }).click();
    await expect(notice).toBeHidden();
  }
  const box = (await bar.boundingBox())!;
  expect(box.y).toBeGreaterThan(page.viewportSize()!.height / 2);
});
