import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
test("open source discovery, comparison, guides and local workspace", async ({
  page,
}, info) => {
  await page.goto("/opensource");
  expect(
    await page
      .locator(".os-sections a")
      .evaluateAll(
        (links) =>
          links.length > 0 &&
          links.every((link) => link.scrollWidth <= link.clientWidth + 1),
      ),
  ).toBe(true);
  await page
    .getByRole("searchbox", { name: "Search repositories" })
    .fill("pallets/flask");
  await page.getByRole("button", { name: "Save pallets/flask" }).click();
  await expect(
    page.getByRole("button", { name: "Saved pallets/flask" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByRole("button", { name: "Compare", exact: true })
    .first()
    .click();
  await page.locator("article h3 a").first().click();
  await expect(
    page.getByText("pip install Flask", { exact: true }),
  ).toBeVisible();
  await page.getByLabel("Installed Python version").fill("3.8");
  await expect(page.getByText(/Below the required/)).toBeVisible();
  await page.getByRole("button", { name: "Follow", exact: true }).click();
  await page.getByPlaceholder("Collection name").fill("Learn");
  await page.getByRole("button", { name: "Add to list" }).click();
  await page.getByText("My library", { exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Learn", exact: true }),
  ).toBeVisible();
  await expect(page.locator("article h3")).toContainText("flask");
  await page.goto("/opensource/compare");
  await expect(page.locator(".os-scroll")).toContainText("pallets/flask");
  await page
    .getByRole("searchbox", { name: "Search repositories" })
    .fill("psf/requests");
  await page
    .getByRole("button", { name: "Compare", exact: true })
    .first()
    .click();
  await expect(page.locator(".os-scroll")).toContainText("psf/requests");
  for (const route of ["", "/repo/pallets/flask", "/trending", "/compare"]) {
    await page.goto("/opensource" + route);
    await expect(page.locator(".os h1")).toHaveCount(1);
    await expect(page.locator(".os h1")).toBeVisible();
    if (route === "/trending")
      await expect(page.getByText(/Insufficient snapshot/)).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    await page.screenshot({
      path:
        "/tmp/os-" + info.project.name + route.replaceAll("/", "-") + ".png",
    });
    const violations = (await new AxeBuilder({ page }).include(".os").analyze())
      .violations;
    expect.soft(violations.map((v) => [v.id, v.nodes[0]?.target])).toEqual([]);
  }
  expect((await page.goto("/opensource/repo/invalid/unknown"))?.status()).toBe(
    404,
  );
});
test("directory routes, universal matches and filters", async ({ page }) => {
  for (const slug of [
    "new",
    "categories",
    "languages",
    "ai",
    "self-hosted",
    "alternatives",
    "releases",
    "collections",
    "favorites",
    "explore",
  ]) {
    const response = await page.goto("/opensource/" + slug);
    expect(response?.status()).toBe(200);
    await expect(page.locator(".os h1")).toHaveCount(1);
    await expect(page.locator(".os h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
  }
  await page.goto("/search?q=pallets%2Fflask");
  const match = page.getByRole("region", { name: "Repository matches" });
  await expect(match.getByText("pallets/flask", { exact: true })).toBeVisible();
  await match.getByText("Search open source").click();
  await expect(
    page.getByRole("searchbox", { name: "Search repositories" }),
  ).toHaveValue("pallets/flask");
  await page.locator(".os summary").click();
  await page.locator(".os details select").first().selectOption("Python");
  await expect(page.locator(".os article h3")).toContainText("flask");
  await page.getByRole("button", { name: "Compact list" }).click();
  await expect(page.locator(".os-grid.compact")).toBeVisible();
});

test("versioned release guides expose setup, exact examples and evidence", async ({
  page,
}, info) => {
  const pageErrors: string[] = [];
  page.on("pageerror", (err) => pageErrors.push(err.name));
  for (const [name, command] of [
    ["Textualize/rich", "python -m rich"],
    ["optuna/optuna", "import optuna"],
    ["keras-team/keras", "import keras"],
  ]) {
    const response = await page.goto("/opensource/repo/" + name);
    expect(response?.status()).toBe(200);
    await expect(page.locator(".os-code code").first()).toContainText("==");
    await expect(page.locator(".os-code code").last()).toHaveText(command!);
    await expect(
      page.getByRole("link", { name: /View example at source/ }).first(),
    ).toHaveAttribute("href", /#L\d+$/);
    await expect(
      page.getByRole("link", { name: /Release details/ }),
    ).toHaveAttribute("href", /^https:\/\/pypi.org\/project\//);
    await expect(page.getByText(/No isolated test recorded/)).toBeVisible();
    await expect(page.getByText(/Guide version ·/)).toBeVisible();
    if (name === "optuna/optuna")
      await expect(
        page.getByText(/publisher’s release description/),
      ).toBeVisible();
    if (name === "keras-team/keras")
      await expect(page.getByText(/KERAS_BACKEND/)).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    const violations = (await new AxeBuilder({ page }).include(".os").analyze())
      .violations;
    expect(violations.map((v) => v.id)).toEqual([]);
    if (name === "Textualize/rich")
      await page.screenshot({
        path: "/tmp/os-" + info.project.name + "-rich.png",
        fullPage: true,
      });
  }
  expect(pageErrors).toEqual([]);
});

test("showcase leads to project pages with cited setup steps", async ({
  page,
}) => {
  await page.goto("/opensource");
  // Two rows of eight, each repeated once for the loop.
  await expect(page.locator(".os-board li")).toHaveCount(32);
  await expect(page.locator(".os-board li:not([aria-hidden])")).toHaveCount(16);
  await expect(page.locator(".os-rising li")).not.toHaveCount(0);
  await page.getByRole("button", { name: "ruff", exact: true }).click();
  await expect(
    page.locator(".os-term").getByText("pip install ruff"),
  ).toBeVisible();
  // A search replaces the showcase with results.
  await page
    .getByRole("searchbox", { name: "Search repositories" })
    .fill("react-native");
  await expect(page.locator(".os-rising")).toHaveCount(0);
  await page.goto("/opensource/languages?language=Rust");
  await expect(
    page.getByRole("button", { name: "Clear language filter" }),
  ).toBeVisible();
  for (const [name, command] of [
    ["tensorflow/tensorflow", "pip install tensorflow"],
    ["immich-app/immich", "git clone https://github.com/immich-app/immich.git"],
  ]) {
    await page.goto("/opensource/repo/" + name);
    await expect(page.getByText(command!, { exact: true })).toBeVisible();
    // The logo and cover are real files that load. TensorFlow has no cover, so
    // its poster holds the logo instead.
    await expect(page.locator(".os-top-words .os-logo")).toHaveCount(
      name === "tensorflow/tensorflow" ? 0 : 1,
    );
    for (const picture of [".os-top .os-logo", ".os-poster"])
      await expect
        .poll(() =>
          page
            .locator(picture)
            .first()
            .evaluate((el) => {
              const img = el.querySelector("img");
              return !!img && img.complete && img.naturalWidth > 0;
            }),
        )
        .toBe(true);
    await expect(page.getByText(/ZappyKit has not run them/)).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "License", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
    ).toBe(true);
    const violations = (await new AxeBuilder({ page }).include(".os").analyze())
      .violations;
    expect(violations.map((v) => [v.id, v.nodes[0]?.target])).toEqual([]);
  }
});
