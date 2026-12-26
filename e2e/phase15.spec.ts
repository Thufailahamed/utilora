import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { designs as allDesigns } from "../packages/tool-registry/templates";
// Representative imports; phase15-1.spec.ts sweeps every detail page.
const SAMPLE = [
  "typst-invoice-pro",
  "typst-minimal-cv",
  "typst-dudi-colorful-slides",
  "lo-gantt-chart",
];
const designs = allDesigns.filter((design) => SAMPLE.includes(design.id));
import { readFile } from "node:fs/promises";
test("library, saved templates and accessible filters", async ({ page }) => {
  await page.goto("/templates", { waitUntil: "networkidle" });
  await page.getByLabel("Opens in").selectOption("ZappyKit");
  await expect(page.locator(".tg-bar p[role='status']")).toHaveText(
    `${allDesigns.length} templates`,
  );
  await page
    .getByRole("searchbox", { name: "Search templates" })
    .fill("invoice");
  const card = page.locator('[data-id="typst-invoice-pro"]');
  await card.hover();
  await card.getByRole("button", { name: /^Save/ }).click();
  await page.getByRole("button", { name: /^Saved/ }).click();
  await expect(page.locator(".tg-grid article")).toHaveCount(1);
  expect(
    (await new AxeBuilder({ page }).include(".tg").analyze()).violations,
  ).toEqual([]);
});
for (const d of designs)
  test(d.id, async ({ page }, info) => {
    page.on("dialog", (dialog) => dialog.accept());
    await page.goto("/templates/" + d.id, { waitUntil: "networkidle" });
    await expect(page.locator(".tpl-proof")).toHaveCount(d.pages.length);
    const clipped = await page
      .locator(".tpl-proof svg text")
      .evaluateAll((nodes) =>
        nodes
          .filter((n) => {
            const el = n as SVGTextElement,
              root = el.ownerSVGElement!,
              r = el.getBoundingClientRect(),
              b = root.getBoundingClientRect();
            return (
              r.width &&
              (r.right > b.right + 1 ||
                r.bottom > b.bottom + 1 ||
                r.left < b.left - 1)
            );
          })
          .map((n) => n.textContent),
      );
    expect.soft(clipped).toEqual([]);
    await page
      .locator(".tpl-proof")
      .first()
      .screenshot({ path: info.outputPath(d.id + "-preview.png") });
    await page.getByRole("button", { name: "Edit template" }).click();
    const editor = page.getByRole("dialog");
    await expect(editor).toBeVisible();
    const field = editor.locator("textarea").first();
    const before = await field.inputValue();
    const sheet = editor.locator(".tpl-sheet");
    // Rasterize at the intrinsic page size, independent of mobile viewport scrolling and subpixel positioning.
    const pixels = () =>
      sheet.locator("svg").evaluate(async (svg) => {
        const copy = svg.cloneNode(true) as SVGSVGElement;
        copy.removeAttribute("style");
        const url = URL.createObjectURL(
          new Blob([new XMLSerializer().serializeToString(copy)], {
            type: "image/svg+xml",
          }),
        );
        try {
          const img = new Image();
          img.src = url;
          await img.decode();
          const c = document.createElement("canvas");
          c.width = img.naturalWidth;
          c.height = img.naturalHeight;
          c.getContext("2d")!.drawImage(img, 0, 0);
          return c.toDataURL();
        } finally {
          URL.revokeObjectURL(url);
        }
      });
    const baseline = await pixels();
    await field.fill("New");
    await editor.getByText("Undo", { exact: true }).click();
    await expect(field).toHaveValue(before);
    const restored = await pixels();
    expect(
      restored === baseline,
      "Undo should restore original canvas pixels",
    ).toBe(true);
    expect
      .soft(await editor.evaluate((e) => e.scrollWidth - e.clientWidth))
      .toBeLessThanOrEqual(1);
    if (info.project.name === "desktop" || d === designs[0])
      expect
        .soft(
          (await new AxeBuilder({ page }).include(".tpl-editor").analyze())
            .violations,
        )
        .toEqual([]);
    for (const format of info.project.name === "desktop"
      ? d.formats
      : ["PNG"]) {
      const event = page.waitForEvent("download", { timeout: 15000 });
      await editor.getByRole("button", { name: format, exact: true }).click();
      const file = await event;
      const path = info.outputPath(file.suggestedFilename());
      await file.saveAs(path);
      const bytes = await readFile(path);
      expect(bytes.length).toBeGreaterThan(100);
      if (format === "PDF")
        expect(bytes.subarray(0, 4).toString()).toBe("%PDF");
      if (format === "JSON")
        expect(JSON.parse(bytes.toString()).pages).toEqual(d.pages);
      if (format === "SVG") expect(bytes.toString()).toContain("<svg");
    }
    if (info.project.name === "desktop") {
      const input = editor.locator('input[accept="image/png,image/jpeg"]');
      await input.setInputFiles(info.outputPath(d.id + ".png"));
      await expect(editor.locator(".tpl-sheet image")).toHaveCount(1, {
        timeout: 15000,
      });
      const first = await editor
        .locator(".tpl-sheet image")
        .getAttribute("href");
      await input.setInputFiles(info.outputPath(d.id + ".jpeg"));
      await expect
        .poll(() => editor.locator(".tpl-sheet image").getAttribute("href"))
        .not.toEqual(first);
      await editor.getByText("Undo", { exact: true }).click();
      await editor.getByText("Undo", { exact: true }).click();
      await expect(editor.locator(".tpl-sheet image")).toHaveCount(0);
    }
    await editor.getByText("Enable autosave").click();
    await field.fill("Local");
    await page.reload({ waitUntil: "networkidle" });
    await page.getByRole("button", { name: "Edit template" }).click();
    await editor.getByText("Recover draft").click();
    await expect(field).toHaveValue("Local");
  });
test("page resize and private image consent", async ({ page }) => {
  page.on("dialog", (d) => d.accept());
  await page.goto("/templates/typst-minimal-cv", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Edit template" }).click();
  const editor = page.getByRole("dialog");
  await editor.getByText("Page size and brand").click();
  await editor.getByRole("button", { name: "US Letter" }).click();
  await expect(editor.locator(".tpl-sheet svg")).toHaveAttribute(
    "width",
    "612",
  );
  await editor.getByText("Enable autosave").click();
  const image = await editor.locator(".tpl-sheet").screenshot();
  await editor
    .locator('input[accept="image/png,image/jpeg"]')
    .setInputFiles({ name: "test.png", mimeType: "image/png", buffer: image });
  await expect(editor.getByText("Autosave paused for images")).toBeVisible({
    timeout: 15000,
  });
  expect(
    await page.evaluate(() =>
      localStorage.getItem("utilora.template-typst-minimal-cv-1"),
    ),
  ).not.toContain("data:image");
});
test("collections, data graphics and untrusted JSON", async ({
  page,
  isMobile,
}) => {
  page.on("dialog", (d) => d.accept("Study"));
  await page.goto("/templates", { waitUntil: "networkidle" });
  await page.getByLabel("Opens in").selectOption("ZappyKit");
  if (!isMobile) {
    const card = page.locator('[data-id="typst-minimal-cv"]');
    await page
      .getByRole("searchbox", { name: "Search templates" })
      .fill("minimal");
    await card.hover();
    await card.getByRole("button", { name: /to a collection$/ }).click();
    await page.getByRole("button", { name: /^Saved/ }).click();
    await page.getByLabel("Collection").selectOption("Study");
    await expect(page.locator(".tg-grid article")).toHaveCount(1);
  }
  await page.goto("/templates/typst-minimal-cv", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Edit template" }).click();
  const editor = page.getByRole("dialog");
  await editor.getByText("Insert table or bar chart").click();
  await editor.getByLabel("Rows", { exact: true }).fill("Mon|12\nTue|20");
  await editor.getByLabel("Data display").selectOption("bars");
  await editor.getByText("Insert layers").click();
  await expect(editor.locator(".tpl-sheet")).toContainText("Tue");
  await editor.locator('input[accept=".json"]').setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      '{"version":1,"pages":[],"html":"<script>bad</script>"}',
    ),
  });
  await expect(
    editor.getByText("Invalid project or wrong design."),
  ).toBeVisible();
  await expect(editor.locator(".tpl-sheet")).toContainText("Tue");
});
