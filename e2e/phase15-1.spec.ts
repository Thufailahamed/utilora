import officialForms from "../packages/tool-registry/official-forms.json" with { type: "json" };
import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import {
  communityLinks,
  communityPreview,
  communityTemplates,
  licenseParts,
} from "../packages/tool-registry/community-templates.ts";
import { templateCatalog } from "../packages/tool-registry/templates-catalog.ts";
import { designs } from "../packages/tool-registry/templates.ts";

const SAMPLE_IMPORTED = [
  "lo-gantt-chart",
  "typst-charged-ieee",
  "typst-dudi-colorful-slides",
  "gh-billryan-resume",
  "gh-markdown-cv",
  "typst-exp-cover-letter",
];

const total = communityTemplates.length + templateCatalog.length;
const count = (value: number) => value.toLocaleString("en");
// innerWidth grows with an overflowing page on phones; the visual viewport does not.
const overflow = () =>
  document.documentElement.scrollWidth -
  visualViewport!.width * visualViewport!.scale;

test("template gallery, previews, filters and accessibility", async ({
  page,
  request,
}) => {
  test.skip(
    test.info().project.name === "mobile",
    "Full catalog sweep runs once on desktop; mobile library is covered below.",
  );
  await page.goto("/templates", { waitUntil: "networkidle" });
  const cards = page.locator(".tg-grid article");
  const status = page.locator(".tg-bar p[role='status']");
  await expect(cards).toHaveCount(48);
  await expect(status).toHaveText(`${count(total)} templates`);
  await page.getByRole("button", { name: "Show more" }).click();
  await expect(cards).toHaveCount(96);

  for (const summary of templateCatalog) {
    const response = await request.get(summary.previewPath);
    expect(response.status(), summary.id).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/svg+xml");
    const svg = await response.text();
    expect(svg).toContain("<svg");
    expect(svg).not.toMatch(/<script|foreignObject|onload=/i);
  }
  for (const template of communityTemplates.filter((_, i) => i % 20 === 0)) {
    const response = await request.get(communityPreview(template.id));
    expect(response.status(), template.id).toBe(200);
    expect(response.headers()["content-type"]).toContain("image/webp");
  }

  const search = page.getByRole("searchbox", { name: "Search templates" });
  await search.fill("gantt chart");
  await expect(
    page.locator('[data-id="lo-gantt-chart"] .tg-open'),
  ).toHaveAttribute("href", "/templates/lo-gantt-chart");
  await search.fill("zzzz-no-such-template");
  await expect(status).toHaveText("0 templates");
  await page.getByRole("button", { name: "Show all templates" }).click();
  await expect(status).toHaveText(`${count(total)} templates`);

  await page.getByRole("button", { name: /^Websites/ }).click();
  const sites = communityTemplates.filter((t) => t.category === "Websites");
  await expect(status).toHaveText(`${sites.length} templates`);
  await page.getByLabel("License").selectOption("CC-BY-3.0");
  await expect(status).toHaveText(
    `${sites.filter((t) => t.license === "CC-BY-3.0").length} templates`,
  );
  await page.getByLabel("License").selectOption("");
  await page.getByRole("button", { name: /^All/ }).click();
  await page.getByLabel("Opens in").selectOption("ZappyKit");
  await expect(status).toHaveText(`${templateCatalog.length} templates`);
  await page.getByLabel("Opens in").selectOption("");

  const image = page.locator(".tg-tile img").first();
  await expect
    .poll(() =>
      image.evaluate(
        (img: HTMLImageElement) => img.complete && img.naturalWidth > 0,
      ),
    )
    .toBe(true);
  const axe = await new AxeBuilder({ page }).include(".tg").analyze();
  expect(axe.violations).toEqual([]);
  expect(await page.evaluate(overflow)).toBeLessThanOrEqual(1);
});

test("community templates open a credited preview and can be saved", async ({
  page,
}) => {
  await page.goto("/templates", { waitUntil: "networkidle" });
  const [first, second] = communityTemplates;
  const card = page.locator(`[data-id="${first!.id}"]`);
  await card.locator(".tg-open").click();
  const dialog = page.getByRole("dialog", { name: first!.title });
  await expect(dialog).toContainText(first!.author);
  const links = communityLinks(first!);
  await expect(
    dialog.getByRole("link", { name: links.openLabel }),
  ).toHaveAttribute("href", links.open);
  await expect(dialog.getByRole("link", { name: "Download" })).toHaveAttribute(
    "href",
    links.download,
  );
  for (const part of licenseParts(first!.license))
    await expect(
      dialog.getByRole("link", { name: part.id, exact: true }),
    ).toHaveAttribute("href", part.url);
  expect(
    (await new AxeBuilder({ page }).include(".tg-dialog").analyze()).violations,
  ).toEqual([]);
  expect(await page.evaluate(overflow)).toBeLessThanOrEqual(1);
  await dialog.getByRole("button", { name: "Save" }).click();
  await dialog.getByRole("button", { name: "Next" }).click();
  await expect(page.getByRole("dialog", { name: second!.title })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(card.locator(".tg-open")).toBeFocused();
  await page.getByRole("button", { name: /^Saved/ }).click();
  await expect(page.locator(".tg-grid article")).toHaveCount(1);
});

test("mobile template library and representative detail pages stay responsive", async ({
  page,
  isMobile,
}) => {
  test.skip(!isMobile, "Mobile-specific library check.");
  await page.goto("/templates", { waitUntil: "networkidle" });
  await expect(page.locator(".tg-grid article")).toHaveCount(48);
  expect(await page.evaluate(overflow)).toBeLessThanOrEqual(1);
  expect(
    (await new AxeBuilder({ page }).include(".tg").analyze()).violations,
  ).toEqual([]);
  const wide: string[] = [];
  for (const { id } of templateCatalog) {
    await page.goto("/templates/" + id, { waitUntil: "load" });
    if ((await page.evaluate(overflow)) > 1) wide.push(id);
  }
  expect(wide).toEqual([]);
  for (const id of SAMPLE_IMPORTED) {
    await page.goto("/templates/" + id, { waitUntil: "networkidle" });
    await expect(page.locator(".tpl-proof")).toHaveCount(
      designs.find((design) => design.id === id)!.pages.length,
    );
    expect(await page.evaluate(overflow)).toBeLessThanOrEqual(1);
  }
  const axe = await new AxeBuilder({ page }).include(".tpl-detail").analyze();
  expect(axe.violations).toEqual([]);
});

test("all published templates render without clipped text and show licensing metadata", async ({
  page,
}) => {
  test.skip(
    test.info().project.name === "mobile",
    "Full 129-page sweep runs on desktop; representative mobile pages are covered separately.",
  );
  test.setTimeout(360_000);
  const failures: string[] = [];
  for (const [index, summary] of templateCatalog.entries()) {
    const design = designs.find((item) => item.id === summary.id)!;
    const tab = await page.context().newPage();
    try {
      const response = await tab.goto("/templates/" + design.id, {
        waitUntil: "load",
      });
      if (!response || response.status() !== 200) {
        failures.push(`${design.id}: HTTP ${response?.status()}`);
        continue;
      }
      await tab
        .locator(".tpl-detail")
        .waitFor({ timeout: 5000 })
        .catch(() => undefined);
      let h1 = await tab.locator("h1").count();
      if (h1 !== 1) {
        await tab.waitForLoadState("networkidle").catch(() => undefined);
        h1 = await tab.locator("h1").count();
      }
      if (h1 !== 1) {
        failures.push(`${design.id}: expected one h1, got ${h1}`);
        continue;
      }
      const proofCount = await tab.locator(".tpl-proof").count();
      if (proofCount !== design.pages.length) {
        failures.push(
          `${design.id}: expected ${design.pages.length} pages, got ${proofCount}`,
        );
        continue;
      }
      const clipped = await tab
        .locator(".tpl-proof svg text")
        .evaluateAll((nodes) =>
          nodes
            .filter((node) => {
              const el = node as SVGTextElement;
              const root = el.ownerSVGElement!;
              const rect = el.getBoundingClientRect();
              const bounds = root.getBoundingClientRect();
              return (
                rect.width > 0 &&
                (rect.right > bounds.right + 1 ||
                  rect.bottom > bounds.bottom + 1 ||
                  rect.left < bounds.left - 1 ||
                  rect.top < bounds.top - 1)
              );
            })
            .map((node) => node.textContent ?? ""),
        );
      if (clipped.length)
        failures.push(
          `${design.id}: clipped text ${clipped.slice(0, 3).join(" | ").slice(0, 160)}`,
        );
      const canonical = await tab
        .locator('link[rel="canonical"]')
        .getAttribute("href");
      if (!canonical || !canonical.endsWith(`/templates/${design.id}`))
        failures.push(`${design.id}: canonical ${canonical}`);
      const jsonLdBlocks = await tab
        .locator('script[type="application/ld+json"]')
        .allInnerTexts();
      const parsed = jsonLdBlocks
        .map((value) => JSON.parse(value))
        .find((value) => value["@type"] === "CreativeWork");
      if (!parsed || parsed.name !== design.title)
        failures.push(`${design.id}: invalid CreativeWork schema`);
      if (design.sourceId && design.sourceId !== "utilora-original") {
        const text = await tab.locator(".tpl-detail").innerText();
        if (!text.includes(design.author ?? ""))
          failures.push(`${design.id}: author attribution missing`);
        if (!text.includes(design.license))
          failures.push(`${design.id}: license identifier missing`);
        if (!parsed?.license)
          failures.push(`${design.id}: schema license missing`);
        const sourceLink = tab.locator(".tpl-meta a[target='_blank']").first();
        await expect(sourceLink).toHaveAttribute("rel", /noopener/);
        const notes = tab.locator("details.tpl-limits");
        if ((await notes.count()) !== 1)
          failures.push(`${design.id}: conversion notes missing`);
      }
      if (index % 25 === 0)
        await tab.screenshot({
          path: test.info().outputPath(`sample-${design.id}.png`),
        });
    } finally {
      await tab.close();
    }
  }
  expect(failures).toEqual([]);
});

test("sitemap integration includes template category sitemap", async ({
  request,
}) => {
  const index = await (await request.get("/sitemap.xml")).text();
  expect(index).toContain("/sitemaps/templates.xml");
  const templates = await (await request.get("/sitemaps/templates.xml")).text();
  expect(templates).toContain("/templates");
  expect(templates).toContain("/templates/lo-gantt-chart");
  expect(templates).toContain("/templates/typst-exp-cover-letter");
  expect(templates).toContain("/templates/gh-billryan-resume");
  expect(templates).not.toContain("/templates/ledger-invoice");
  expect((await request.get("/templates/ledger-invoice")).status()).toBe(404);
  const core = await (await request.get("/sitemaps/core.xml")).text();
  expect(core).not.toContain("/templates/lo-gantt-chart");
});

test("imported and additional original templates can be edited and exported", async ({
  page,
}) => {
  test.skip(
    test.info().project.name === "mobile",
    "Full format export check runs on desktop; mobile rendering is covered in the responsive test.",
  );
  test.setTimeout(180_000);
  for (const id of SAMPLE_IMPORTED) {
    const design = designs.find((item) => item.id === id)!;
    await page.goto("/templates/" + id, { waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Edit template" }).click();
    const editor = page.getByRole("dialog");
    await expect(editor).toBeVisible();
    const field = editor.locator("textarea").first();
    const before = await field.inputValue();
    await field.fill("Verified edit");
    await editor.getByText("Undo", { exact: true }).click();
    await expect(field).toHaveValue(before);
    for (const format of design.formats) {
      const event = page.waitForEvent("download", { timeout: 20000 });
      await editor.getByRole("button", { name: format, exact: true }).click();
      const file = await event;
      const path = test.info().outputPath(`${id}.${format.toLowerCase()}`);
      await file.saveAs(path);
      const bytes = await readFile(path);
      expect(bytes.length, `${id} ${format}`).toBeGreaterThan(100);
      if (format === "PDF")
        expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
      if (format === "JSON")
        expect(JSON.parse(bytes.toString()).pages).toEqual(design.pages);
      if (format === "SVG") {
        const svg = bytes.toString();
        expect(svg).toContain("<svg");
        expect(svg).not.toMatch(/<script|foreignObject|onload=/i);
      }
      if (format === "PNG") {
        expect(bytes.subarray(1, 4).toString()).toBe("PNG");
        expect(bytes.readUInt32BE(16)).toBe(design.width);
        expect(bytes.readUInt32BE(20)).toBe(design.height);
      }
      if (format === "JPEG") expect(bytes.readUInt16BE(0)).toBe(0xffd8);
    }
    if (id === "typst-exp-cover-letter") {
      const axe = await new AxeBuilder({ page })
        .include(".tpl-editor")
        .analyze();
      expect(axe.violations).toEqual([]);
    }
    await editor
      .getByRole("button", { name: /Close|Cancel/i })
      .first()
      .click()
      .catch(async () => {
        await page.keyboard.press("Escape");
      });
  }
});

test("official forms are searchable, paginated and linked to their issuing agencies", async ({
  page,
}) => {
  await page.goto("/templates", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /^Official forms/ }).click();
  const status = page.locator(".tg-bar p[role='status']");
  await expect(status).toHaveText(`${count(officialForms.length)} forms`);
  const cards = page.locator(".tg-grid article");
  await expect(cards).toHaveCount(48);
  await page.getByRole("button", { name: "Show more" }).click();
  await expect(cards).toHaveCount(96);
  await page.getByRole("searchbox", { name: "Search templates" }).fill("f1040");
  await page.getByLabel("Form category").selectOption("Tax forms");
  const tax = cards.filter({ hasText: "2026 Form 1040" }).first();
  await expect(tax.locator("a")).toHaveAttribute(
    "href",
    "https://www.irs.gov/pub/irs-pdf/f1040.pdf",
  );
  await expect(tax.locator("img")).toBeVisible();
  await tax.getByRole("button", { name: /^Save/ }).click();
  await page.getByRole("button", { name: /^Saved/ }).click();
  await expect(cards).toHaveCount(1);
  expect(
    (await new AxeBuilder({ page }).include(".tg").analyze()).violations,
  ).toEqual([]);
  expect(await page.evaluate(overflow)).toBeLessThanOrEqual(1);
});
