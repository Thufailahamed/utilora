import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const API = process.env.UTILORA_DEALS_API ?? "http://localhost:8797";
const TOKEN = process.env.UTILORA_DEALS_ADMIN_TOKEN;
const PAGES = [
  "/deals",
  "/deals/browse",
  "/deals/browse?coupon=1",
  "/deals/free",
  "/deals/search?q=notion",
  "/deals/category/software",
  "/deals/stores",
  "/deals/store/steam",
  "/deals/collections",
  "/deals/collection/student-starter-kit",
  "/deals/countries",
  "/deals/country/us",
  "/deals/how-it-works",
  "/deals/guides",
  "/deals/newsletter",
  "/deals/submit",
];
const admin = (path: string, data?: unknown) =>
  fetch(`${API}/api/v1/admin/deals/${path}`, {
    method: data ? "POST" : "GET",
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      "Content-Type": "application/json",
    },
    body: data ? JSON.stringify(data) : undefined,
  }).then((r) => r.json());
async function join(page: Page, name: string) {
  await page.goto("/deals/submit");
  await page.getByRole("button", { name: "Make a profile or sign in" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByLabel("Name shown with your comments").fill(name);
  await dialog.locator("button.button-primary").click();
  await dialog.getByRole("button", { name: "I saved it" }).click();
  await expect(page.locator("input[name=url]")).toBeVisible();
}

test("public pages are accessible, fit the screen and have no errors", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(`${page.url()} ${e.message}`));
  page.on(
    "console",
    (m) => m.type() === "error" && errors.push(`${page.url()} ${m.text()}`),
  );
  const titles = new Set<string>();
  for (const path of PAGES) {
    const response = await page.goto(path);
    expect(response!.status(), path).toBe(200);
    await expect(page.locator("h1")).toHaveCount(1);
    titles.add(await page.title());
    const over = await page.evaluate(
      () => document.documentElement.scrollWidth - innerWidth,
    );
    expect(over, `${path} is too wide`).toBeLessThanOrEqual(0);
    const { violations } = await new AxeBuilder({ page }).analyze();
    expect(
      violations.map((v) => `${path} ${v.id} ${v.nodes[0]?.target}`),
    ).toEqual([]);
  }
  expect(titles.size).toBeGreaterThanOrEqual(PAGES.length - 1);
  expect(errors).toEqual([]);
});

test("unknown addresses answer 404", async ({ request }) => {
  for (const path of [
    "nope-nope",
    "category/nope",
    "store/nope",
    "collection/nope",
    "country/zz",
    "product/nope",
    "guides/nope",
  ])
    expect((await request.get(`/deals/${path}`)).status(), path).toBe(404);
});

test("search, country and filters change the list", async ({ page }) => {
  await page.goto("/deals");
  const box = page.getByRole("combobox", { name: "Search offers" });
  await box.fill("notion");
  await box.press("Enter");
  await expect(page).toHaveURL(/\/deals\/search\?q=notion/);
  await expect(page.locator(".dl-card").first()).toContainText("Notion");
  await page.goto("/deals/browse?free=1");
  await expect(page.locator(".dl-results .dl-card").first()).toBeVisible();
  const prices = await page
    .locator(".dl-results .dl-card")
    .evaluateAll((cards) => cards.map((c) => c.textContent ?? ""));
  expect(prices.length).toBeGreaterThan(10);
  expect(prices.filter((t) => /trial/i.test(t))).toEqual([]);
  await page
    .getByRole("combobox", { name: "Show offers for" })
    .selectOption("GB");
  await expect(page).toHaveURL(/country=GB/);
});

test("an offer page states its facts and source", async ({ page }) => {
  await page.goto("/deals/browse?coupon=1");
  await page.locator(".dl-results .dl-card h3 a").first().click();
  await expect(
    page.getByRole("button", { name: "Copy code", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Where this comes from" }),
  ).toBeVisible();
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    "href",
    /\/deals\//,
  );
  const data = await page
    .locator('script[type="application/ld+json"]')
    .allTextContents();
  expect(data.join()).toContain('"Offer"');
});

test("the feed and the sitemap answer", async ({ request }) => {
  const feed = await request.get("/deals/feed.xml");
  expect(feed.status()).toBe(200);
  expect(await feed.text()).toContain("<rss");
  const map = await (await request.get("/sitemaps/deals.xml")).text();
  expect(map.match(/<loc>/g)!.length).toBeGreaterThan(500);
  expect(map).not.toMatch(/deals\/(desk|saved|alerts|profile)</);
});

test("a member saves, votes, comments and submits; staff publish", async ({
  page,
}, info) => {
  test.skip(!TOKEN, "UTILORA_DEALS_ADMIN_TOKEN is not set");
  const tag = `${info.project.name} ${Date.now().toString(36)}`;
  await join(page, `Tester ${tag}`.slice(0, 20));

  // A submission is not visible until staff publish it.
  await page
    .locator("input[name=url]")
    .fill(`https://www.audacityteam.org/download/?t=${Date.now()}`);
  const title = `Browser test offer ${tag}`;
  await page.locator("input[name=title]").fill(title);
  await page.locator("input[name=merchant]").fill("Audacity");
  await page.locator("select[name=type]").selectOption("free_product");
  await page.locator("select[name=category]").selectOption({ index: 5 });
  await page
    .locator("textarea[name=summary]")
    .fill("A record made by the automatic browser test.");
  await page.getByRole("button", { name: "Send for review" }).click();
  await expect(page.getByText("A moderator checks every offer")).toBeVisible();

  await page.goto("/deals/browse");
  await page
    .locator(".dl-results")
    .getByRole("button", { name: /^Save / })
    .first()
    .click();
  await page.goto("/deals/saved");
  await expect(page.locator(".dl-card").first()).toBeVisible();

  await page.goto("/deals/alerts");
  await page.locator("input[name=target]").fill("photo books");
  await page.getByRole("button", { name: "Add alert" }).click();
  await expect(page.getByText("photo books").first()).toBeVisible();

  // The desk is closed until an administrator gives a role.
  await page.goto("/deals/desk");
  await expect(page.getByText("This area is for staff")).toBeVisible();
  const members = (await admin(
    `members?q=${encodeURIComponent(tag.split(" ")[1]!.slice(0, 4))}`,
  )) as { id: string; nickname: string }[];
  const me = members.find((m) => `Tester ${tag}`.startsWith(m.nickname))!;
  await admin(`members/${me.id}`, { role: "moderator" });
  await page.reload();
  await page.getByRole("button", { name: "Queue" }).click();
  const card = page.locator(".dk-card", { hasText: title });
  await expect(card).toBeVisible();
  await expect(page.getByRole("button", { name: "Affiliate" })).toHaveCount(0);
  page.once("dialog", (d) => d.accept("Looked at the page."));
  await card.getByRole("button", { name: "Approve" }).click();
  await expect(page.getByText("This is your own offer")).toBeVisible();
  const { submissions } = (await admin("queue")) as {
    submissions: { id: string; payload: { title: string } }[];
  };
  const mine = submissions.find((s) => s.payload.title === title)!;
  await admin(`submissions/${mine.id}`, { approve: true });
  await page.goto(`/deals/search?q=${encodeURIComponent(title)}`);
  await expect(page.locator(".dl-card").first()).toContainText(title);
  await admin(`members/${me.id}`, { role: null });
});

test("a store owner starts a claim and needs a proof", async ({ page }) => {
  await join(page, `Owner ${Date.now().toString(36)}`);
  await page.goto("/deals/merchant");
  const alert = page.getByRole("alert").filter({ hasText: /\w/ });
  const start = async (url: string) => {
    await page.getByLabel("Store name").fill("Orbit Telescope Shop");
    await page.getByLabel("Website").fill(url);
    await page.getByRole("button", { name: "Start" }).click();
  };
  // Reserved addresses can never be a store.
  await start("https://orbit-telescopes.example");
  await expect(alert).toBeVisible();
  // Nobody owns this domain, so the proof cannot be found.
  const domain = "orbit-telescopes-not-registered-7341.com";
  await start(`https://${domain}`);
  await expect(page.getByText(`Prove that you run ${domain}`)).toBeVisible();
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(alert).toBeVisible({ timeout: 30_000 });
  await expect(page.getByText(`Prove that you run ${domain}`)).toBeVisible();
  await expect(page.getByText("Sponsored places")).toHaveCount(0);
});
