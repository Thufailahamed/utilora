import { test, expect } from "@playwright/test";

type JsonLdNode = { "@type"?: string; [key: string]: unknown };

async function readJsonLd(page: import("@playwright/test").Page) {
  const scripts = await page
    .locator('script[type="application/ld+json"]')
    .allTextContents();
  const nodes: JsonLdNode[] = [];
  for (const script of scripts) {
    const parsed: unknown = JSON.parse(script);
    if (Array.isArray(parsed)) nodes.push(...(parsed as JsonLdNode[]));
    else nodes.push(parsed as JsonLdNode);
  }
  return nodes;
}

const subcategoryPaths = [
  "/topics/calculators/everyday",
  "/topics/calculators/finance",
  "/topics/converters/length",
  "/topics/converters/mass",
  "/topics/converters/temperature",
  "/topics/text/count",
  "/topics/text/compare",
  "/topics/files/inspect",
  "/topics/developer/format",
  "/topics/developer/validate",
  "/topics/developer/encode",
  "/topics/developer/decode",
  "/topics/developer/hash",
  "/topics/generators/visual",
  "/topics/generators/identifiers",
  "/topics/image/analyze",
];

test("subcategory pages resolve, are canonical and link real tools", async ({
  page,
  request,
}) => {
  test.setTimeout(120_000);
  for (const path of subcategoryPaths) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const html = await response.text();
    expect(html, path).toMatch(
      new RegExp(`<link rel="canonical" href="[^"]*${path}"`),
    );
  }
  expect((await request.get("/topics/calculators/not-real")).status()).toBe(
    404,
  );
  expect((await request.get("/topics/pdf/convert")).status()).toBe(200);
  for (const topic of [
    "organize",
    "edit",
    "compress",
    "extract",
    "protect",
    "inspect",
  ]) {
    const pdfTopic = await request.get(`/topics/pdf/${topic}`);
    expect(pdfTopic.status(), topic).toBe(200);
    expect(await pdfTopic.text(), topic).toMatch(
      new RegExp(`<link rel="canonical" href="[^"]*/topics/pdf/${topic}"`),
    );
  }
  expect((await request.get("/topics/audio/inspect")).status()).toBe(404);
  expect((await request.get("/topics/video/inspect")).status()).toBe(200);

  await page.goto("/topics/calculators/everyday");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Everyday");
  await expect(
    page.getByRole("link", { name: /Percentage calculator/ }),
  ).toBeVisible();
  await expect(page.locator(".breadcrumbs")).toContainText("Calculators");
  await expect(
    page.locator(".breadcrumbs a[href='/calculators']"),
  ).toBeVisible();

  const sitemapIndex = await (await request.get("/sitemap.xml")).text();
  expect(sitemapIndex).toContain("/sitemaps/core.xml");
  expect(sitemapIndex).toContain("/sitemaps/tools-calculators.xml");
  const sitemap = await (await request.get("/sitemaps/core.xml")).text();
  expect(sitemap).toContain("/topics/calculators/everyday");
  expect(sitemap).toContain("/topics/image/analyze");
  const calculatorTools = await (
    await request.get("/sitemaps/tools-calculators.xml")
  ).text();
  expect(calculatorTools).toContain("/calculators/percentage");
});

test("category and tool pages navigate through subcategory routes", async ({
  page,
}) => {
  await page.goto("/calculators");
  const everydayLink = page.locator('a[href="/topics/calculators/everyday"]');
  await expect(everydayLink.first()).toBeVisible();
  await everydayLink.first().click();
  await expect(page).toHaveURL(/\/topics\/calculators\/everyday$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Everyday");

  // Categories without task groups expose populated subcategory links too.
  await page.goto("/converters");
  const lengthTopic = page.locator('a[href="/topics/converters/length"]');
  await expect(lengthTopic.first()).toBeVisible();
  await lengthTopic.first().click();
  await expect(page).toHaveURL(/\/topics\/converters\/length$/);
  await expect(
    page.getByRole("link", { name: /Unit converter/ }),
  ).toBeVisible();

  await page.goto("/calculators/percentage");
  const topic = page.locator(".tool-topics a.chip");
  await expect(topic.first()).toHaveAttribute(
    "href",
    "/topics/calculators/everyday",
  );
  await topic.first().click();
  await expect(page).toHaveURL(/\/topics\/calculators\/everyday$/);
});

test("indexable pages emit valid JSON-LD structured data", async ({ page }) => {
  await page.goto("/");
  let nodes = await readJsonLd(page);
  const website = nodes.find((node) => node["@type"] === "WebSite");
  expect(website).toBeTruthy();
  expect(JSON.stringify(website)).toContain("SearchAction");

  await page.goto("/calculators/percentage");
  nodes = await readJsonLd(page);
  const types = nodes.map((node) => node["@type"]);
  expect(types).toContain("WebApplication");
  expect(types).toContain("FAQPage");
  expect(types).toContain("BreadcrumbList");
  const faq = nodes.find((node) => node["@type"] === "FAQPage") as {
    mainEntity: { name: string }[];
  };
  expect(faq.mainEntity.length).toBeGreaterThan(0);
  const firstQuestion = faq.mainEntity[0]!.name;
  await expect(
    page.locator("details summary").filter({ hasText: firstQuestion }),
  ).toHaveCount(1);

  await page.goto("/calculators");
  nodes = await readJsonLd(page);
  expect(nodes.map((node) => node["@type"])).toContain("CollectionPage");
  expect(nodes.map((node) => node["@type"])).toContain("BreadcrumbList");

  await page.goto("/topics/calculators/everyday");
  nodes = await readJsonLd(page);
  expect(nodes.map((node) => node["@type"])).toContain("CollectionPage");
  const collectionPage = nodes.find(
    (node) => node["@type"] === "CollectionPage",
  ) as { mainEntity: { itemListElement: { url: string }[] } };
  expect(collectionPage.mainEntity.itemListElement[0]?.url).toContain(
    "/calculators/percentage",
  );

  await page.goto("/collections/developer-toolkit");
  nodes = await readJsonLd(page);
  expect(nodes.map((node) => node["@type"])).toContain("CollectionPage");

  await page.goto("/blog/phase-1-product-foundation");
  nodes = await readJsonLd(page);
  expect(nodes.map((node) => node["@type"])).toContain("Article");
  expect(nodes.map((node) => node["@type"])).toContain("BreadcrumbList");
});

test("PWA manifest, service worker and offline subcategory work", async ({
  page,
  context,
  request,
}) => {
  const manifestResponse = await request.get("/manifest.webmanifest");
  expect(manifestResponse.status()).toBe(200);
  const manifest = (await manifestResponse.json()) as {
    start_url: string;
    display: string;
    icons: { sizes: string; src: string }[];
    shortcuts: { url: string }[];
  };
  expect(manifest.start_url).toBe("/");
  expect(manifest.display).toBe("standalone");
  expect(manifest.icons.map((icon) => icon.sizes)).toEqual(
    expect.arrayContaining(["192x192", "512x512", "1024x1024"]),
  );
  expect(manifest.shortcuts.map((shortcut) => shortcut.url)).toEqual(
    expect.arrayContaining(["/tools", "/workspace", "/developers"]),
  );
  const iconResponse = await request.get("/icon-192.png");
  expect(iconResponse.status()).toBe(200);

  const sw = await (await request.get("/sw.js")).text();
  expect(sw).toContain("utilora-public-v3");
  expect(sw).toContain("/topics/calculators/everyday");
  expect(sw).toContain("/topics/generators/identifiers");

  await page.goto("/");
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.goto("/topics/calculators/everyday");
  await page.reload();
  await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
  await context.setOffline(true);
  try {
    await page.reload();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(
      "Everyday",
    );
    await expect(
      page.getByRole("link", { name: /Percentage calculator/ }),
    ).toBeVisible();
  } finally {
    await context.setOffline(false);
  }
});

test("advertising is inactive by default with no ad requests or layout slots", async ({
  page,
  request,
}) => {
  const home = await request.get("/");
  expect(home.headers()["content-security-policy"]).not.toContain(
    "pagead2.googlesyndication.com",
  );
  expect((await request.get("/ads.txt")).status()).toBe(404);

  await page.goto("/");
  await expect(page.locator(".ad-slot")).toHaveCount(0);
  await expect(page.locator("script[data-utilora-adsense]")).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Advertising consent" }),
  ).toHaveCount(0);

  await page.goto("/calculators/percentage");
  await expect(page.locator(".ad-slot")).toHaveCount(0);

  await page.goto("/settings#settings-advertising");
  await expect(
    page.getByText("No advertising provider is configured in this build."),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "Allow ads" })).toHaveCount(0);
});

test("roadmap and mobile pages communicate the website-first strategy", async ({
  page,
}) => {
  await page.goto("/roadmap");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Website-first",
  );
  await expect(
    page.getByRole("heading", {
      name: "Native mobile development is deferred",
    }),
  ).toBeVisible();
  await expect(
    page
      .getByText(
        "Native iOS and Android development is deferred until explicitly authorized.",
      )
      .first(),
  ).toBeVisible();
  await expect(page.getByRole("link", { name: /Mobile status/ })).toBeVisible();

  await page.goto("/mobile");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "responsive website",
  );
  await expect(
    page.getByText(
      "Native iOS and Android development is deferred until explicitly authorized.",
    ),
  ).toBeVisible();
  await expect(
    page.getByText("Native development deferred").first(),
  ).toBeVisible();
});
