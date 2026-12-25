import { expect, test, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

async function expectNoAxeViolations(page: Page, label = "page") {
  const axe = await new AxeBuilder({ page }).analyze();
  if (axe.violations.length)
    console.log(
      label,
      JSON.stringify(
        axe.violations.map((violation) => ({
          id: violation.id,
          impact: violation.impact,
          nodes: violation.nodes.slice(0, 6).map((node) => ({
            html: node.html.slice(0, 220),
            summary: node.failureSummary,
          })),
        })),
        null,
        2,
      ),
    );
  expect(axe.violations, label).toEqual([]);
}

async function addCollectionItem(
  page: Page,
  toolId: string,
  values: Record<string, string>,
  button: RegExp | string,
) {
  for (const [field, value] of Object.entries(values)) {
    const control = page.locator(`#add-${toolId}-${field}`);
    const tag = await control.evaluate((element) => element.tagName);
    if (tag === "SELECT") await control.selectOption(value);
    else await control.fill(value);
  }
  await page.getByRole("button", { name: button }).click();
}

test("Daily hub lists every utility and filters by search and group", async ({
  page,
}) => {
  await page.goto("/daily", { waitUntil: "networkidle" });
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Daily");
  await expect(page.getByText("100 everyday utilities")).toBeVisible();
  await page
    .getByPlaceholder("Search timers, planners, lists, calculators…")
    .fill("pomodoro");
  await expect(
    page.locator('a[href="/daily/pomodoro-timer"]').first(),
  ).toBeVisible();
  await page
    .getByPlaceholder("Search timers, planners, lists, calculators…")
    .fill("");
  await page.getByRole("button", { name: /^Time and clocks/ }).click();
  await expect(
    page.locator('a[href="/daily/online-stopwatch"]').first(),
  ).toBeVisible();
  await expectNoOverflow(page);
  await expectNoAxeViolations(page, "/daily");
});

test("Stopwatch runs, records laps and resets", async ({ page }) => {
  await page.goto("/daily/online-stopwatch", { waitUntil: "networkidle" });
  const panel = page.locator(".daily-timer").first();
  await expect(panel).toBeVisible();
  await panel.getByRole("button", { name: "Start" }).click();
  await page.waitForTimeout(1200);
  await panel.getByRole("button", { name: "Lap" }).click();
  await expect(panel.locator(".daily-laps li")).toHaveCount(1);
  await panel.getByRole("button", { name: "Pause" }).click();
  await panel.getByRole("button", { name: "Reset" }).click();
  await expect(panel.locator(".daily-laps li")).toHaveCount(0);
  await expectNoAxeViolations(page, "stopwatch");
});

test("Countdown timer starts, pauses and keeps its timestamp", async ({
  page,
}) => {
  await page.goto("/daily/countdown-timer", { waitUntil: "networkidle" });
  const panel = page.locator(".daily-timer").first();
  await panel.getByRole("button", { name: "5m 00s", exact: true }).click();
  await panel.getByRole("button", { name: "Start" }).click();
  await expect(panel.getByText("Counting down")).toBeVisible();
  const initial = await panel.locator(".daily-timer-value").innerText();
  await page.waitForTimeout(1600);
  const later = await panel.locator(".daily-timer-value").innerText();
  expect(later).not.toBe(initial);
  await panel.getByRole("button", { name: "Pause" }).click();
  await panel.getByRole("button", { name: "Resume" }).click();
  await panel.getByRole("button", { name: "Pause" }).click();
  await panel.getByRole("button", { name: "Reset" }).click();
  await expect(panel.getByText("Set your timer")).toBeVisible();
});

test("To-do list persists locally and exports CSV", async ({ page }) => {
  await page.goto("/daily/to-do-list", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    for (const key of Object.keys(window.localStorage))
      if (key.startsWith("utilora.daily.todo_list"))
        window.localStorage.removeItem(key);
  });
  await page.reload({ waitUntil: "networkidle" });
  await addCollectionItem(
    page,
    "todo_list",
    { title: "Buy stamps", priority: "High" },
    /Add task/,
  );
  const row = page.locator(".daily-item", { hasText: "Buy stamps" }).first();
  await expect(row).toBeVisible();
  await row.getByRole("checkbox").check();
  await expect(row).toHaveClass(/is-done/);
  await expect(
    page.locator(".daily-metric", { hasText: "Done" }),
  ).toContainText("1");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV" }).click();
  expect((await download).suggestedFilename()).toBe("todo_list.csv");
  await page.reload({ waitUntil: "networkidle" });
  await expect(
    page.locator(".daily-item", { hasText: "Buy stamps" }).first(),
  ).toBeVisible();
  page.once("dialog", (dialog) => void dialog.accept());
  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(page.locator(".daily-empty")).toBeVisible();
});

test("Shopping list totals quantities and prices", async ({ page }) => {
  await page.goto("/daily/shopping-list", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    for (const key of Object.keys(window.localStorage))
      if (key.startsWith("utilora.daily.shopping_list"))
        window.localStorage.removeItem(key);
  });
  await page.reload({ waitUntil: "networkidle" });
  await addCollectionItem(
    page,
    "shopping_list",
    { item: "Coffee", quantity: "2", price: "7.5", category: "Pantry" },
    /Add item/,
  );
  await addCollectionItem(
    page,
    "shopping_list",
    { item: "Bread", quantity: "1", price: "3.2", category: "Bakery" },
    /Add item/,
  );
  await expect(
    page.locator(".daily-metric", { hasText: "Total" }),
  ).toContainText("18.2");
});

test("Interactive calendar adds an event and exports ICS", async ({ page }) => {
  await page.goto("/daily/interactive-calendar", { waitUntil: "networkidle" });
  await page.evaluate(() => {
    for (const key of Object.keys(window.localStorage))
      if (key.startsWith("utilora.daily.interactive_calendar"))
        window.localStorage.removeItem(key);
  });
  await page.reload({ waitUntil: "networkidle" });
  const panel = page.locator(".daily-panel").first();
  await panel.getByLabel("Title").fill("Dentist");
  await panel.getByRole("button", { name: /Add event/ }).click();
  await expect(panel.locator(".daily-items .daily-item")).toHaveCount(1);
  await expect(panel.locator(".daily-calendar-event").first()).toHaveText(
    "Dentist",
  );
  const download = page.waitForEvent("download");
  await panel.getByRole("button", { name: "ICS" }).click();
  expect((await download).suggestedFilename()).toMatch(/\.ics$/);
});

test("Weighted decision matrix ranks options live", async ({ page }) => {
  await page.goto("/daily/weighted-decision-matrix", {
    waitUntil: "networkidle",
  });
  await page.evaluate(() => window.localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  const criteria = page
    .locator(".daily-insight-card")
    .filter({ has: page.getByRole("heading", { name: "Criteria" }) });
  const criteriaAdd = criteria.locator(".daily-add-form");
  await criteriaAdd.locator("input").nth(0).fill("Price");
  await criteriaAdd.locator("input").nth(1).fill("3");
  await criteriaAdd.getByRole("button", { name: /Add/ }).click();
  await criteriaAdd.locator("input").nth(0).fill("Quality");
  await criteriaAdd.locator("input").nth(1).fill("5");
  await criteriaAdd.getByRole("button", { name: /Add/ }).click();
  const options = page
    .locator(".daily-insight-card")
    .filter({ has: page.getByRole("heading", { name: "Options" }) });
  const optionsAdd = options.locator(".daily-add-form");
  await optionsAdd.locator("input").nth(0).fill("Option A");
  await optionsAdd.locator("input").nth(1).fill("8,6");
  await optionsAdd.getByRole("button", { name: /Add/ }).click();
  await optionsAdd.locator("input").nth(0).fill("Option B");
  await optionsAdd.locator("input").nth(1).fill("5,9");
  await optionsAdd.getByRole("button", { name: /Add/ }).click();
  await expect(page.locator(".daily-winner")).toHaveText("Option B");
  await expectNoAxeViolations(page, "decision matrix");
});

test("Dashboard customizes widgets and persists the layout", async ({
  page,
}) => {
  await page.goto("/daily/dashboard", { waitUntil: "networkidle" });
  await page.evaluate(() => window.localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  const initial = await page.locator(".daily-widget").count();
  expect(initial).toBeGreaterThanOrEqual(8);
  await page.getByRole("button", { name: "Customize" }).click();
  await page.getByRole("checkbox", { name: /Quick notes/ }).uncheck();
  await expect(
    page.locator(".daily-widget", { hasText: "Quick notes" }),
  ).toHaveCount(0);
  await page.reload({ waitUntil: "networkidle" });
  await expect(
    page.locator(".daily-widget", { hasText: "Quick notes" }),
  ).toHaveCount(0);
  await expectNoAxeViolations(page, "dashboard");
});

test("Daily pages do not overflow at 320 px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const path of [
    "/daily",
    "/daily/pomodoro-timer",
    "/daily/weekly-meal-planner",
    "/daily/interactive-calendar",
    "/daily/dashboard",
  ]) {
    await page.goto(path, { waitUntil: "networkidle" });
    await expectNoOverflow(page);
  }
});
