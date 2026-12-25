import { readFile } from "node:fs/promises";
import { unzipSync } from "fflate";
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test.setTimeout(45_000);
const noOverflow = () =>
  document.documentElement.scrollWidth <= window.innerWidth + 1;

test("gallery filters, searches, saves and plays previews", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.goto("/design/effects", { waitUntil: "networkidle" });
  await expect(page.locator(".fx-card")).toHaveCount(24);
  // The wall of posters fills the first screen; previews start in the grid.
  await page.locator(".fx-card").first().scrollIntoViewIfNeeded();
  await expect(page.locator(".fx-view iframe").first()).toHaveClass(
    /is-ready/,
    { timeout: 15_000 },
  );
  expect(await page.locator(".fx-view iframe").count()).toBeLessThanOrEqual(4);
  await page.getByRole("button", { name: "Pause previews" }).click();
  await expect(page.locator(".fx-view iframe")).toHaveCount(0);
  await page.getByRole("button", { name: /^Drag/ }).click();
  await expect(page).toHaveURL(/on=drag/);
  await expect(page.getByRole("status").first()).toContainText("effects");
  await page.getByRole("searchbox").fill("picture planet");
  await expect(page.locator(".fx-card")).toHaveCount(1);
  await page.getByRole("button", { name: "Save Picture planet" }).click();
  await page.getByRole("searchbox").fill("");
  await page.getByRole("button", { name: "Saved effects only" }).click();
  await expect(page.locator(".fx-card")).toHaveCount(1);
  await page.goto("/design/favorites", { waitUntil: "networkidle" });
  await expect(
    page.getByRole("link", { name: "Picture planet" }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test("the poster wall drifts, spins when dragged and rests on pause", async ({
  page,
}) => {
  await page.goto("/design/effects", { waitUntil: "networkidle" });
  const spin = () =>
    page
      .locator(".fx-ring")
      .evaluate((el: HTMLElement) =>
        parseFloat(el.style.getPropertyValue("--spin") || "0"),
      );
  const start = await spin();
  await expect.poll(spin).toBeGreaterThan(start);
  await page.getByRole("button", { name: "Pause previews" }).click();
  await page.waitForTimeout(200);
  const rest = await spin();
  await page.waitForTimeout(400);
  expect(await spin()).toBe(rest);
  const box = (await page.locator(".fx-wall").boundingBox())!;
  const y = box.y + box.height / 2;
  await page.mouse.move(box.width * 0.7, y);
  await page.mouse.down();
  await page.mouse.move(box.width * 0.3, y, { steps: 8 });
  await page.mouse.up();
  expect(await spin()).toBeGreaterThan(rest + 3);
  // A drag is not a click.
  await expect(page).toHaveURL(/\/design\/effects$/);
});

test("show more extends the list", async ({ page }) => {
  await page.goto("/design/effects?kind=transitions", {
    waitUntil: "networkidle",
  });
  await page.getByRole("button", { name: "Show more" }).click();
  await expect(page.locator(".fx-card")).toHaveCount(48);
});

test("an original runs, copies and downloads", async ({ page }) => {
  await page.goto("/design/effects/thrown-cards", {
    waitUntil: "networkidle",
  });
  const frame = page.frameLocator(".fx-stage iframe");
  await expect(frame.locator(".card")).toHaveCount(6);
  // Pictures must load although the frame has no origin of its own.
  await expect
    .poll(() =>
      frame
        .locator("img")
        .first()
        .evaluate((i: HTMLImageElement) => i.naturalWidth),
    )
    .toBeGreaterThan(100);
  await page.getByRole("button", { name: "CSS", exact: true }).click();
  await expect(page.locator(".fx-code pre")).toContainText(".card");
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download HTML" }).click(),
  ]);
  const html = await readFile(await file.path(), "utf8");
  expect(file.suggestedFilename()).toBe("thrown-cards.html");
  expect(html).toMatch(/^<!doctype html>/);
  expect(html).toMatch(/"http:\/\/127\.0\.0\.1:\d+\/design\/effects\/img\//);
});

test("a shader effect draws its pictures in the sandbox", async ({ page }) => {
  await page.goto("/design/effects/water-glass", { waitUntil: "networkidle" });
  const canvas = page.frameLocator(".fx-stage iframe").locator("canvas");
  await expect
    .poll(
      () =>
        canvas.evaluate((el: HTMLCanvasElement) => {
          const c = document.createElement("canvas");
          c.width = c.height = 8;
          return new Promise<number>((done) =>
            requestAnimationFrame(() => {
              const x = c.getContext("2d")!;
              x.drawImage(el, 0, 0, 8, 8);
              done(x.getImageData(4, 4, 1, 1).data[0]!);
            }),
          );
        }),
      { timeout: 15_000 },
    )
    .toBeGreaterThan(60);
});

test("transition settings reach the demo and the copy", async ({ page }) => {
  await page.goto("/design/effects/cube-transition", {
    waitUntil: "networkidle",
  });
  const canvas = page.frameLocator(".fx-stage iframe").locator("canvas");
  await expect(canvas).toBeVisible();
  const slider = page.getByRole("slider", { name: /^Persp/ });
  await slider.fill(await slider.evaluate((e: HTMLInputElement) => e.max));
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download HTML" }).click(),
  ]);
  const html = await readFile(await file.path(), "utf8");
  const max = await slider.evaluate((e: HTMLInputElement) => +e.max);
  expect(html).toContain(`persp: ["1f", ${max}]`);
  expect(html).toContain("gl-transitions");
});

test("reduced motion starts nothing", async ({ browser }) => {
  const context = await browser.newContext({ reducedMotion: "reduce" });
  const page = await context.newPage();
  await page.goto("/design/effects", { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await expect(page.locator(".fx-view iframe")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Play previews" }),
  ).toBeVisible();
  await context.close();
});

for (const path of [
  "/design/effects",
  "/design/effects/mercury-drops",
  "/design/effects/settling-cards",
  "/design/effects/cube-transition",
  "/design/effects/uiverse-ancient-lizard-57",
  "/design/effects/smoothui-accordion",
  "/design/sources",
])
  test(`accessible and responsive: ${path}`, async ({ page }) => {
    await page.goto(path, { waitUntil: "networkidle" });
    for (const width of [320, 768, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(await page.evaluate(noOverflow), `${width}px`).toBe(true);
    }
    for (const theme of ["light", "dark"]) {
      await page.evaluate(
        (t) => (document.documentElement.dataset.theme = t),
        theme,
      );
      await page.waitForTimeout(400);
      // Demos are pictures of motion; the frame title describes them.
      const { violations } = await new AxeBuilder({ page })
        .exclude("iframe")
        .analyze();
      expect(
        violations.map((v) => `${v.id}: ${v.nodes[0]!.html.slice(0, 120)}`),
        theme,
      ).toEqual([]);
    }
  });

test("unknown effects are 404 and pages are in the sitemap", async ({
  request,
}) => {
  expect((await request.get("/design/effects/nope")).status()).toBe(404);
  const map = await (await request.get("/sitemaps/design-effects.xml")).text();
  expect(map).toContain("/design/effects/mercury-drops<");
});

test("UI components are listed and reachable from the design hub", async ({
  page,
}) => {
  await page.goto("/design", { waitUntil: "networkidle" });
  await page
    .getByRole("main")
    .getByRole("link", { name: /UI components/ })
    .click();
  await expect(page).toHaveURL(/kind=components/);
  await expect(page.locator(".fx-card")).toHaveCount(24);
  const all = (await (
    await page.request.get("/design/effects/catalog.json")
  ).json()) as { subject: string }[];
  await expect(page.getByRole("status").first()).toHaveText(
    `${all.filter((e) => e.subject === "components").length} effects`,
  );
});

test("a collected CSS effect runs, shows its code and names its author", async ({
  page,
}) => {
  await page.goto("/design/effects/uiverse-ancient-lizard-57", {
    waitUntil: "networkidle",
  });
  const frame = page.frameLocator(".fx-stage iframe");
  await expect(frame.locator(".loader .dot").first()).toBeVisible();
  await expect(page.locator(".fx-code pre")).toContainText("loaderViewPort");
  await page.getByRole("button", { name: "CSS", exact: true }).click();
  await expect(page.locator(".fx-code pre")).toContainText("perspective");
  await expect(page.locator(".dsn-facts")).toContainText("Subaashbala");
  await expect(
    page.getByRole("link", { name: "original file" }),
  ).toHaveAttribute("href", /uiverse-io\/galaxy\/blob\/[0-9a-f]{40}\//);
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download HTML" }).click(),
  ]);
  const html = await readFile(await file.path(), "utf8");
  expect(html).toContain("Permission is hereby granted");
  expect(html).toContain("Subaashbala");
});

test("a React effect runs in the sandbox and downloads twice", async ({
  page,
  context,
}) => {
  await page.goto("/design/effects/smoothui-accordion", {
    waitUntil: "networkidle",
  });
  const frame = page.frameLocator(".fx-stage iframe");
  await expect(frame.locator("#root button").first()).toBeVisible();
  await expect(page.locator(".fx-install")).toContainText("npm install react");
  await expect(page.locator(".fx-code pre")).toContainText("import");
  const [zip] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download React source" }).click(),
  ]);
  expect(zip.suggestedFilename()).toBe("smoothui-accordion.zip");
  const names = Object.keys(unzipSync(await readFile(await zip.path())));
  expect(names).toEqual(
    expect.arrayContaining([
      "README.md",
      "LICENSE.txt",
      "theme.css",
      "preview.html",
    ]),
  );
  expect(names.some((n) => /^source\/.+\.tsx$/.test(n))).toBe(true);
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Download HTML" }).click(),
  ]);
  // The copy must work where this site does not exist.
  const html = await readFile(await file.path(), "utf8");
  const away = await context.newPage();
  await away.route("**/*", (route) =>
    route.request().url() === "http://elsewhere.test/"
      ? route.fulfill({ contentType: "text/html", body: html })
      : route.abort(),
  );
  await away.goto("http://elsewhere.test/");
  await expect(away.locator("#root button").first()).toBeVisible();
});

test("collected code never runs with access to the site", async ({
  page,
  request,
}) => {
  const path = "/design/effects/pages/smoothui-accordion.html";
  const policy = (await request.get(path)).headers()["content-security-policy"];
  expect(policy).toContain("sandbox allow-scripts");
  expect(policy).not.toContain("allow-same-origin");
  await page.goto(path);
  await expect(page.locator("#root button").first()).toBeVisible();
  expect(await page.evaluate(() => self.origin)).toBe("null");
});

test("the gallery filters by the kind of code", async ({ page }) => {
  await page.goto("/design/effects", { waitUntil: "networkidle" });
  await page.getByLabel("Code", { exact: true }).selectOption("react");
  await expect(page).toHaveURL(/code=react/);
  await page.getByLabel("Kind", { exact: true }).selectOption("charts");
  await expect(page.locator(".fx-card").first()).toBeVisible();
  await expect(page.getByRole("status").first()).toContainText("effects");
});

const component = (id: string) => `/design/effects/pages/${id}.html`;

test("UI components work with the keyboard", async ({ page }) => {
  const expanded = (name: string) =>
    page.getByRole("button", { name }).getAttribute("aria-expanded");

  await page.goto(component("open-question"));
  await page.getByRole("button", { name: "Does it need" }).focus();
  await page.keyboard.press("Enter");
  expect(await expanded("Does it need")).toBe("true");
  expect(await expanded("Can the keyboard")).toBe("false");

  await page.goto(component("sliding-tabs"));
  await page.getByRole("tab", { name: "Desert" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Railway" })).toBeFocused();
  await expect(page.getByRole("tabpanel", { name: "Railway" })).toBeVisible();

  await page.goto(component("island-navbar"));
  await page.getByRole("button", { name: "Menu" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: "Kitchen" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Menu" })).toBeFocused();
  expect(await expanded("Menu")).toBe("false");

  await page.goto(component("travelling-menu"));
  await page.getByRole("button", { name: "Collection" }).focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: "Prints" })).toBeVisible();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("link", { name: "Prints" })).toBeHidden();
});

test("UI components keep real state", async ({ page }) => {
  await page.goto(component("floating-toolbar"));
  await page.getByRole("checkbox", { name: /Water the plants/ }).check();
  await page.getByRole("checkbox", { name: /Order coffee/ }).check();
  await expect(page.getByLabel("2 selected")).toBeVisible();
  await page.getByRole("button", { name: "Mark done" }).click();
  await expect(page.locator("li.done")).toHaveCount(2);
  await expect(page.getByRole("toolbar")).toBeHidden();

  await page.goto(component("pin-to-top"));
  await page.getByRole("button", { name: "Pin Reading notes" }).click();
  await expect(page.locator("#pinned li")).toHaveText(["Reading notes"]);
  await page.getByRole("button", { name: "Pin Reading notes" }).click();
  await expect(page.locator("#rest li")).toHaveText([
    "Travel plan",
    "Shopping list",
    "Reading notes",
    "Garden ideas",
  ]);

  await page.goto(component("one-question"));
  for (const answer of ["Still asleep", "Tea", "At home"])
    await page.getByRole("button", { name: answer }).click();
  await expect(page.getByRole("heading", { name: "Thank you" })).toBeFocused();
  await expect(page.getByRole("definition")).toHaveText([
    "Still asleep",
    "Tea",
    "At home",
  ]);

  await page.goto(component("chat-composer"));
  // Typed markup must stay text.
  await page.getByLabel("Message", { exact: true }).fill("<img src=x>");
  await page.keyboard.press("Enter");
  await expect(page.locator(".me")).toHaveText("<img src=x>");
  await expect(page.locator(".them").last()).toContainText("only a demo");
});

test("UI components pass axe and fit a small phone", async ({ page }) => {
  const all = (await (
    await page.request.get("/design/effects/catalog.json")
  ).json()) as { id: string; subject: string; source: string }[];
  // Reduced motion shows every component at rest.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 640 });
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(`${page.url()}: ${e.message}`));
  for (const { id } of all.filter(
    (e) => e.subject === "components" && e.source === "utilora",
  )) {
    await page.goto(component(id));
    if (!(await page.evaluate(noOverflow))) problems.push(`${id}: too wide`);
    // A component is not a page, so it needs no main heading.
    const { violations } = await new AxeBuilder({ page })
      .disableRules("page-has-heading-one")
      .analyze();
    for (const v of violations)
      problems.push(`${id}: ${v.id}: ${v.nodes[0]!.html.slice(0, 140)}`);
  }
  expect(problems).toEqual([]);
});
