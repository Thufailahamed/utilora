import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const SECTIONS = [
  "favorites",
  "recent",
  "saved",
  "collections",
  "files",
  "projects",
  "workflows",
  "downloads",
  "settings",
];
const PATHS = ["/workspace", ...SECTIONS.map((name) => `/workspace/${name}`)];

/** Local data for every section that reads localStorage. */
async function fill(page: Page) {
  await page.addInitScript(() => {
    const at = Date.UTC(2026, 0, 5);
    const dates = { createdAt: at, updatedAt: at };
    const data = {
      recent: ["percentage_calculator", "json_formatter", "word_counter"],
      favorites: ["percentage_calculator", "json_formatter"],
      collections: [
        {
          id: "c",
          name: "Client proposals",
          toolIds: ["json_formatter"],
          ...dates,
        },
      ],
      projects: [
        {
          id: "p",
          name: "Website launch",
          description: "Everything for the new site.",
          toolIds: ["percentage_calculator"],
          ...dates,
        },
      ],
      downloads: [
        {
          id: "d",
          toolId: "percentage_calculator",
          toolName: "Percentage calculator",
          filename: "utilora-percentage-result-with-a-long-name.txt",
          createdAt: at,
        },
      ],
    };
    for (const [key, value] of Object.entries(data))
      localStorage.setItem(`utilora.${key}`, JSON.stringify(value));
  });
}

test("workspace overview shows and links to what is stored here", async ({
  page,
}) => {
  await fill(page);
  await page.goto("/workspace");
  const board = page.getByRole("region", { name: "Workspace summary" });
  await expect(board.getByRole("link", { name: "Favorites 2" })).toBeVisible();
  await expect(board.getByText("Client proposals")).toBeVisible();
  await expect(board.getByText("Website launch")).toBeVisible();
  await expect(
    board.getByRole("link", { name: "Word and character counter" }),
  ).toHaveAttribute("href", "/text/word-counter");

  await board.getByRole("link", { name: "Collections 1" }).click();
  await expect(page).toHaveURL(/\/workspace\/collections$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Collections" }),
  ).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Workspace sections" });
  await expect(nav.locator("[aria-current=page]")).toHaveText("Collections");
  await expect(nav.locator("[aria-current=page]")).toBeInViewport();
});

for (const theme of ["light", "dark"])
  test(`workspace pages pass accessibility checks in ${theme}`, async ({
    page,
  }) => {
    await fill(page);
    await page.addInitScript(
      (value) => localStorage.setItem("utilora.theme", value),
      theme,
    );
    await page.emulateMedia({ reducedMotion: "reduce" });
    for (const path of PATHS) {
      await page.goto(path);
      await expect(page.locator("h1")).toBeVisible();
      const { violations } = await new AxeBuilder({ page })
        .include(".wk")
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
        .analyze();
      expect(
        violations.map(({ id, nodes }) => [id, nodes[0]?.html]),
        path,
      ).toEqual([]);
    }
  });

test("workspace pages fit a 320px screen without clipped controls", async ({
  page,
}) => {
  await fill(page);
  await page.setViewportSize({ width: 320, height: 720 });
  for (const path of PATHS) {
    await page.goto(path);
    if (path === "/workspace/projects")
      await expect(page.getByText("Website launch").first()).toBeVisible();
    const clipped = await page.evaluate(() => {
      const wide = [
        ...document.querySelectorAll<HTMLElement>(
          ".wk :is(a, button, select, input, h1, h2, h3, p)",
        ),
      ].filter((el) => {
        if (el.closest(".wk-nav, .table-wrap, .sr-only")) return false;
        const box = el.getBoundingClientRect();
        return box.width > 1 && (box.right > innerWidth + 1 || box.left < -1);
      });
      return [
        document.documentElement.scrollWidth - innerWidth,
        wide.map((el) => el.outerHTML.slice(0, 120)),
      ];
    });
    expect(clipped, path).toEqual([0, []]);
  }
});

test("a dropped file is kept, and project tools can be searched", async ({
  page,
}) => {
  await page.goto("/workspace/files");
  await expect(page.getByText("No files saved locally")).toBeVisible();
  await page.evaluate(() => {
    const data = new DataTransfer();
    data.items.add(new File(["hello"], "dropped.txt", { type: "text/plain" }));
    window.dispatchEvent(new DragEvent("drop", { dataTransfer: data }));
  });
  await expect(page.locator(".workspace-item-title strong")).toHaveText(
    "dropped.txt",
  );

  await page.goto("/workspace/projects");
  await page.getByRole("button", { name: "New project" }).click();
  const dialog = page.getByRole("dialog", { name: "New project" });
  await dialog.getByLabel("Find a tool to pin").fill("percentage calc");
  const tool = dialog.getByRole("button", {
    name: "Percentage calculator",
    exact: true,
  });
  await tool.click();
  await dialog.getByLabel("Find a tool to pin").fill("json formatter");
  await expect(tool).toHaveAttribute("aria-pressed", "true");
});
