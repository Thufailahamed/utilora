import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("homepage leads to every section and its links open", async ({
  page,
  request,
}) => {
  test.setTimeout(180_000);
  await page.goto("/");
  const index = page.locator("#everything");
  for (const name of [
    "Tools",
    "Play",
    "Tech",
    "Deals",
    "Design",
    "Home",
    "Templates",
    "Discover",
    "Developers",
    "Agents",
  ])
    await expect(
      index.getByRole("heading", { name, exact: true }),
    ).toBeVisible();
  const paths = await page
    .locator(".ut a[href^='/']")
    .evaluateAll((links) => [
      ...new Set(links.map((link) => link.getAttribute("href")!)),
    ]);
  const broken: string[] = [];
  const next = async () => {
    for (let path = paths.pop(); path; path = paths.pop())
      if (!(await request.get(path)).ok()) broken.push(path);
  };
  await Promise.all([next(), next(), next(), next()]);
  expect(broken).toEqual([]);
});

test("homepage sections answer to the visitor", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");

  const play = page.locator(".pt");
  await expect(play.locator(".pt-hand li")).toHaveCount(7);
  await play.getByRole("button", { name: "Card", exact: true }).click();
  await expect(
    play.locator(".pt-hand small").filter({ hasText: "Card," }),
  ).toHaveCount(7);

  const design = page.locator(".dg");
  await design.getByRole("button", { name: "Jade Silk" }).click();
  await expect(
    design.getByRole("heading", { name: "Jade Silk" }),
  ).toBeVisible();
  await design.getByLabel("Your word").fill("Hello");
  await expect(design.locator(".dg-word")).toHaveText("Hello");

  await page.getByLabel("Second phone").selectOption("sony-xperia-1-iv");
  await expect(
    page.getByRole("link", { name: "Full comparison" }),
  ).toHaveAttribute(
    "href",
    "/tech/compare/samsung-galaxy-s23-ultra-vs-sony-xperia-1-iv",
  );

  const room = page.locator(".rm");
  await room.getByRole("button", { name: "Terrazzo" }).click();
  await expect(room.locator(".rm-floor")).toHaveCSS(
    "background-image",
    /terrazzo/,
  );
  await room.getByRole("button", { name: "Lamp off" }).click();
  await expect(room.getByRole("button", { name: "Lamp on" })).toBeVisible();
});

for (const width of [390, 820, 1440])
  test(`homepage is accessible and fits at ${width}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(results.violations).toEqual([]);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      ),
    ).toBeLessThanOrEqual(0);
  });
