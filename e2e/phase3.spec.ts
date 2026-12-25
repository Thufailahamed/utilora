import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdir, readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const SHOTS = "docs/screenshots/phase3";

async function shot(page: Page, name: string) {
  await mkdir(SHOTS, { recursive: true });
  await page.screenshot({ path: `${SHOTS}/${name}.png`, fullPage: false });
}

async function expectNoOverflow(page: Page) {
  const overflow = await page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(1);
}

const { PDFDocument, StandardFonts } = createRequire(
  `${process.cwd()}/packages/pdf-engine/package.json`,
)("pdf-lib") as typeof import("pdf-lib");

type Upload = { name: string; mimeType: string; buffer: Buffer };

/** A plain blue 40 × 30 PNG. */
const PICTURE =
  "iVBORw0KGgoAAAANSUhEUgAAACgAAAAeCAIAAADRv8uKAAAAK0lEQVR4nO3NMQ0AAAgDsElBMtKQhAw4mvRvqudExGKxWCwWi8VisVj8N1545Qhq37q4oQAAAABJRU5ErkJggg==";

async function makePdf(
  name: string,
  pages: number,
  picture = false,
): Promise<Upload> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (let i = 0; i < pages; i++)
    doc
      .addPage([595, 842])
      .drawText(`${name} ${i + 1}`, { x: 60, y: 740, size: 32, font });
  if (picture)
    doc.getPage(0).drawImage(await doc.embedPng(PICTURE), {
      x: 60,
      y: 500,
      width: 160,
      height: 120,
    });
  return {
    name: `${name}.pdf`,
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save()),
  };
}

async function makeForm(): Promise<Upload> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([595, 842]);
  const form = doc.getForm();
  form
    .createTextField("full_name")
    .addToPage(page, { x: 60, y: 700, width: 220, height: 26 });
  form
    .createCheckBox("agree")
    .addToPage(page, { x: 60, y: 650, width: 18, height: 18 });
  const plan = form.createDropdown("plan");
  plan.addOptions(["Free", "Pro"]);
  plan.addToPage(page, { x: 60, y: 600, width: 160, height: 24 });
  return {
    name: "form.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await doc.save()),
  };
}

/** Opens a tool with nothing in it and gives it files the way a person would. */
async function open(page: Page, slug: string, files?: Upload | Upload[]) {
  await page.goto(`/pdf/${slug}`);
  await expect(page.locator("html")).toHaveAttribute(
    "data-tool-warmed",
    "true",
    { timeout: 30000 },
  );
  if (files)
    await page.locator('.pt > input[type="file"]').setInputFiles(files);
}

/** Tools that also take many PDFs at once. */
const MANY = [
  "compress",
  "compress-to-size",
  "to-jpg",
  "to-png",
  "to-webp",
  "to-text",
  "to-word",
  "to-excel",
  "to-powerpoint",
  "extract-images",
  "add-page-numbers",
  "resize",
  "crop",
  "reverse-pages",
  "flatten",
  "repair",
];

const run = (page: Page) => page.locator(".pt-run").click();
const done = (page: Page) =>
  expect(page.locator(".pt-done")).toBeVisible({ timeout: 60000 });

/** Presses Download and returns the saved file. */
async function save(page: Page) {
  const wait = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download", exact: true }).click();
  const download = await wait;
  return {
    name: download.suggestedFilename(),
    bytes: await readFile(await download.path()),
  };
}

async function dragOnSheet(
  page: Page,
  from: [number, number],
  to: [number, number],
) {
  await expect(page.locator(".pt-sheet canvas[data-drawn]")).toBeVisible({
    timeout: 15000,
  });
  const box = (await page.locator(".pt-sheet").boundingBox())!;
  const at = ([x, y]: [number, number]) =>
    [box.x + x * box.width, box.y + y * box.height] as const;
  await page.mouse.move(...at(from));
  await page.mouse.down();
  await page.mouse.move(...at(to), { steps: 6 });
  await page.mouse.up();
}

function watch(page: Page) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return errors;
}

async function desktopOnly(isMobile: boolean | undefined) {
  test.skip(
    Boolean(isMobile),
    "Desktop interaction flow; mobile coverage is in the responsive test.",
  );
}

// Contrast is only meaningful at rest, not halfway through a fade.
test.beforeEach(({ page }) => page.emulateMedia({ reducedMotion: "reduce" }));

test("PDF category homepage exposes the real catalog, search, structured data and passes axe", async ({
  page,
  isMobile,
}) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/pdf");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Drop a PDF",
  );
  await expect(page.locator(".pd-group")).toHaveCount(7);
  await expect(page.locator(".pd-tool")).toHaveCount(47);
  // Every tool has its own drawing, not a shared fallback glyph.
  await expect(page.locator(".pd-tool svg[viewBox='0 0 48 48']")).toHaveCount(
    47,
  );
  await expect(page.getByText("HEIC to PDF").first()).toBeVisible();
  const search = page.getByRole("searchbox", { name: "Search PDF tools" });
  await search.fill("compress to");
  await expect(page.locator(".pd-catalog")).toContainText(
    "Compress PDF to target size",
  );
  await search.fill("ocr");
  await expect(page.locator(".pd-catalog")).toContainText("OCR PDF");
  await search.fill("not-a-real-pdf-tool");
  await expect(page.locator(".pd-catalog")).toContainText(
    "No published PDF tool matches",
  );
  await search.fill("");
  const jsonLd = await page
    .locator('script[type="application/ld+json"]')
    .allTextContents();
  expect(jsonLd.join(" ")).toContain("CollectionPage");
  expect(jsonLd.join(" ")).toContain("FAQPage");
  await expectNoOverflow(page);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
  await shot(page, isMobile ? "pdf-home-mobile" : "pdf-home");
  expect(errors).toEqual([]);
});

test("PDF page takes files first, then hands them to the chosen tool", async ({
  page,
}) => {
  await page.goto("/pdf");
  const input = page.locator('.pd-studio input[type="file"]');
  await input.setInputFiles({
    name: "notes.docx",
    mimeType: "application/octet-stream",
    buffer: Buffer.from("not a pdf"),
  });
  await expect(page.locator(".pd-problems")).toBeVisible();
  await expect(page.locator(".pd-board")).toHaveCount(0);

  await input.setInputFiles(await makePdf("alpha", 3));
  await expect(page.locator(".pd-tray li")).toContainText("3 pages");
  await expect(page.locator(".pd-sheet canvas[data-drawn]")).toHaveCount(3);
  await expect(page.locator(".pd-big")).toContainText("Organize PDF");
  await expectNoOverflow(page);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);

  // One-file tool: the file is already there.
  await page
    .locator(".pd-jobs")
    .getByRole("button", { name: "Rotate PDF" })
    .click();
  await expect(page).toHaveURL(/\/pdf\/rotate$/);
  await expect(page.locator(".pt-files")).toContainText("alpha.pdf");
  await expect(page.locator(".pt-grid > li")).toHaveCount(3);

  // Back again with the file kept, then two files into one tool.
  await page
    .getByRole("navigation", { name: /breadcrumb/i })
    .getByRole("link", { name: "PDF", exact: true })
    .click();
  await expect(page.locator(".pd-tray li")).toHaveCount(1);
  await input.setInputFiles(await makePdf("beta", 1));
  await page
    .locator(".pd-big")
    .getByRole("button", { name: /Merge PDF/ })
    .click();
  await expect(page).toHaveURL(/\/pdf\/merge$/);
  await expect(page.locator(".pt-grid > li")).toHaveCount(4);
  await run(page);
  await done(page);
});

test("merge keeps the chosen page order, downloads a real PDF and hands it on", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  const errors = watch(page);
  await open(page, "merge", [await makePdf("a", 2), await makePdf("b", 1)]);
  const pages = page.locator(".pt-draft .pt-grid > li");
  await expect(pages).toHaveCount(3);
  await pages.first().locator(".pt-card").focus();
  await page.keyboard.press("Alt+ArrowRight");
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Redo" }).click();
  await shot(page, "pdf-merge");
  await run(page);
  await done(page);
  await shot(page, "pdf-merge-result");
  const file = await save(page);
  expect(file.name).toMatch(/\.pdf$/);
  expect((await PDFDocument.load(file.bytes)).getPageCount()).toBe(3);

  // The arrangement survives going back.
  await page.getByRole("button", { name: "Change something" }).click();
  await expect(pages).toHaveCount(3);
  expect(errors).toEqual([]);
});

test("a wrong file is refused with a plain, visible reason", async ({
  page,
}) => {
  await open(page, "merge", {
    name: "holiday.jpg",
    mimeType: "image/jpeg",
    buffer: Buffer.from("not a pdf"),
  });
  await expect(page.locator(".pt")).toContainText("is not a PDF");
  await expect(page.locator(".pt-grid > li")).toHaveCount(0);
});

test("organize turns, copies and removes pages with undo and redo", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  await open(page, "organize", await makePdf("doc", 3));
  const pages = page.locator(".pt-draft .pt-grid > li");
  await expect(pages).toHaveCount(3);
  await pages.first().locator(".pt-card").click();
  await page.getByRole("button", { name: "Turn selected right" }).click();
  await page.getByRole("button", { name: "Copy selected" }).click();
  await expect(pages).toHaveCount(4);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(pages).toHaveCount(3);
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(pages).toHaveCount(4);
  await shot(page, "pdf-organizer");
  await run(page);
  await done(page);
  const out = await PDFDocument.load((await save(page)).bytes);
  expect(out.getPageCount()).toBe(4);
  expect(out.getPage(0).getRotation().angle).toBe(90);
  const axe = await new AxeBuilder({ page }).analyze();
  expect(axe.violations).toEqual([]);
});

test("split cuts between pages and returns every part", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  await open(page, "split", await makePdf("doc", 4));
  await expect(page.locator(".pt-run")).toBeDisabled();
  await page.getByRole("button", { name: "Cut after page 1" }).click();
  await shot(page, "pdf-split");
  await run(page);
  await done(page);
  await expect(page.getByLabel("Files in the result")).toBeVisible();
  const file = await save(page);
  expect(file.name).toMatch(/\.zip$/);
  expect(file.bytes.subarray(0, 2).toString()).toBe("PK");
});

test("compression reports real sizes and never claims a saving it did not make", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  const tiny = await makePdf("tiny", 1);
  await open(page, "compress", tiny);
  await run(page);
  await done(page);
  const file = await save(page);
  expect(file.bytes.length).toBeLessThanOrEqual(tiny.buffer.length);
  // Going round again works; old results do not pile up in storage.
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "Change something" }).click();
    await run(page);
    await done(page);
  }
  await shot(page, "pdf-compress-result");
});

test("many PDFs run at once, a broken one does not stop the rest", async ({
  page,
}) => {
  test.setTimeout(120000);
  const errors = watch(page);
  await open(page, "compress");
  const many = page.locator(".pt-many");
  const broken = {
    name: "broken.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from("%PDF-1.7\nnothing useful\n%%EOF"),
  };
  await many
    .locator('input[type="file"]')
    .setInputFiles([await makePdf("one", 2), broken, await makePdf("two", 3)]);
  await expect(many.locator("li")).toHaveCount(3);
  await many.locator("label", { hasText: "Strong" }).click();
  await many.getByRole("button", { name: "Run 3 files" }).click();
  await expect(many.locator('li[data-state="done"]')).toHaveCount(2, {
    timeout: 60000,
  });
  await expect(many.locator('li[data-state="failed"]')).toContainText(
    "The file is damaged.",
  );
  await expectNoOverflow(page);
  const axe = await new AxeBuilder({ page }).include(".pt-many").analyze();
  expect(axe.violations).toEqual([]);
  await shot(page, `many-files-${page.viewportSize()!.width}`);

  await many.getByRole("button", { name: "Remove broken.pdf" }).click();
  const wait = page.waitForEvent("download");
  await many.getByRole("button", { name: "Download all as ZIP" }).click();
  const download = await wait;
  expect(download.suggestedFilename()).toMatch(/-2-files\.zip$/);
  const zip = await readFile(await download.path());
  expect(zip.includes("one-")).toBe(true);
  expect(zip.includes("two-")).toBe(true);
  expect(errors).toEqual([]);
});

test("dropping several PDFs on a one-file tool fills the many-files panel", async ({
  page,
}) => {
  await open(page, "protect", await makePdf("secret", 1));
  await page.getByLabel("Password to open").fill("only-a-test");
  await run(page);
  await done(page);
  const locked = await save(page);

  await open(page, "to-text");
  const drop = await page.evaluateHandle(
    (files) => {
      const data = new DataTransfer();
      for (const { name, bytes } of files)
        data.items.add(
          new File([new Uint8Array(bytes)], name, { type: "application/pdf" }),
        );
      return data;
    },
    [
      { name: "locked.pdf", bytes: [...locked.bytes] },
      { name: "open.pdf", bytes: [...(await makePdf("open", 1)).buffer] },
    ],
  );
  await page.dispatchEvent(".pt-top", "drop", { dataTransfer: drop });
  const many = page.locator(".pt-many");
  await many.getByRole("button", { name: "Run 2 files" }).click();
  await expect(many.locator('li[data-state="done"]')).toContainText("open.pdf");
  await expect(many.locator('li[data-state="failed"]')).toContainText(
    "Has a password.",
  );
  await expect(page.locator(".pt-work")).toHaveCount(0);

  // The panel takes its own drops, without loading the tool above as well.
  await many.getByRole("button", { name: "Clear" }).click();
  await many.dispatchEvent("drop", { dataTransfer: drop });
  await expect(many.locator("li")).toHaveCount(2);
  await expect(page.locator(".pt-work")).toHaveCount(0);
});

test("every tool with a many-files panel makes a file from each PDF", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  test.setTimeout(400000);
  // Word conversion refuses PDFs with next to no text, so give it some.
  const files = [
    await makePdf("first quarterly report", 2, true),
    await makePdf("second quarterly report", 3, true),
  ];
  for (const slug of MANY) {
    await open(page, slug);
    const many = page.locator(".pt-many");
    await many.locator('input[type="file"]').setInputFiles(files);
    if (slug === "crop") await many.getByLabel("Top").fill("40");
    await many.getByRole("button", { name: "Run 2 files" }).click();
    await expect(
      many.getByRole("button", { name: "Download all as ZIP" }),
      slug,
    ).toBeVisible({ timeout: 20000 });
  }
  await open(page, "merge");
  await expect(page.locator(".pt-many")).toHaveCount(0);
});

test("images become a PDF and PDF pages become images", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  const errors = watch(page);
  await open(page, "to-jpg", await makePdf("doc", 1));
  await run(page);
  await done(page);
  const image = await save(page);
  expect(image.name).toMatch(/\.jpg$/);
  expect([...image.bytes.subarray(0, 2)]).toEqual([0xff, 0xd8]);

  await open(page, "jpg-to-pdf", {
    name: "photo.jpg",
    mimeType: "image/jpeg",
    buffer: image.bytes,
  });
  await run(page);
  await done(page);
  const pdf = await PDFDocument.load((await save(page)).bytes);
  expect(pdf.getPageCount()).toBe(1);
  expect(errors).toEqual([]);
});

test("the editor draws on the page and signing places a typed name", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  const errors = watch(page);
  await open(page, "edit", await makePdf("doc", 1));
  const bar = page.getByRole("toolbar", { name: "Tools" });
  await bar.getByRole("button", { name: "Rectangle", exact: true }).click();
  await dragOnSheet(page, [0.2, 0.35], [0.5, 0.5]);
  await expect(page.locator(".pt-mark")).toHaveCount(1);
  await bar.getByRole("button", { name: "Undo" }).click();
  await expect(page.locator(".pt-mark")).toHaveCount(0);
  await bar.getByRole("button", { name: "Redo" }).click();
  await expect(page.locator(".pt-mark")).toHaveCount(1);
  await shot(page, "pdf-editor");
  await run(page);
  await done(page);
  await PDFDocument.load((await save(page)).bytes);

  await open(page, "sign", await makePdf("doc", 1));
  await expect(page.locator(".pt")).toContainText(
    "not a certificate-based digital one",
  );
  await page.getByRole("radio", { name: "Type" }).check();
  await page.getByLabel("Your name").fill("Ada Lovelace");
  await page.getByRole("button", { name: "Place on page 1" }).click();
  await expect(page.locator(".pt-mark")).toHaveCount(1);
  await shot(page, "pdf-sign");
  await run(page);
  await done(page);
  await PDFDocument.load((await save(page)).bytes);
  expect(errors).toEqual([]);
});

test("redaction needs consent and leaves no text behind", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  await open(page, "redact", await makePdf("Secret", 1));
  await dragOnSheet(page, [0.05, 0.05], [0.6, 0.2]);
  await expect(page.locator(".pt-mark")).toHaveCount(1);
  await expect(page.locator(".pt-run")).toBeDisabled();
  await page.locator(".pt-check input").check();
  await run(page);
  await done(page);
  const file = await save(page);
  await shot(page, "pdf-redact-result");

  // Reading the saved file back finds nothing to read.
  await open(page, "to-text", {
    name: "redacted.pdf",
    mimeType: "application/pdf",
    buffer: file.bytes,
  });
  await run(page);
  await expect(page.locator(".pt-done, .pt-side-foot .pt-error")).toBeVisible({
    timeout: 60000,
  });
  await expect(page.locator(".pt")).not.toContainText("Secret 1");
});

test("form answers typed on the page are saved in the file", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  await open(page, "fill-forms", await makeForm());
  await expect(page.locator(".pt-sheet canvas[data-drawn]")).toBeVisible({
    timeout: 15000,
  });
  await page
    .locator('.pt-widget input:not([type="checkbox"])')
    .first()
    .fill("Grace Hopper");
  await page.locator('.pt-widget input[type="checkbox"]').check();
  await page.locator(".pt-widget select").selectOption("Pro");
  await shot(page, "pdf-fill-forms");
  await run(page);
  await done(page);
  const form = (await PDFDocument.load((await save(page)).bytes)).getForm();
  expect(form.getTextField("full_name").getText()).toBe("Grace Hopper");
  expect(form.getCheckBox("agree").isChecked()).toBe(true);
  expect(form.getDropdown("plan").getSelected()).toEqual(["Pro"]);
});

test("OCR reads a scanned page and compare finds the changed page", async ({
  page,
  isMobile,
}) => {
  await desktopOnly(isMobile);
  // Turning a page into an image and back makes a scan with no text layer.
  await open(page, "to-jpg", await makePdf("Invoice", 1));
  await run(page);
  await done(page);
  const picture = await save(page);
  const scan = await PDFDocument.create();
  scan.addPage([595, 842]).drawImage(await scan.embedJpg(picture.bytes), {
    x: 0,
    y: 0,
    width: 595,
    height: 842,
  });
  await open(page, "ocr", {
    name: "scan.pdf",
    mimeType: "application/pdf",
    buffer: Buffer.from(await scan.save()),
  });
  await run(page);
  await done(page);
  await expect(page.locator(".pt-side")).toContainText("OCR confidence");

  await open(page, "compare", [
    await makePdf("before", 1),
    await makePdf("after", 1),
  ]);
  await run(page);
  await done(page);
  await expect(page.locator(".pt-done")).toContainText("1 page differs");
  await shot(page, "pdf-compare-result");
});

test("PDF tool pages fit every screen and pass axe before and after a file", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const file = await makePdf("doc", 2);
  for (const slug of ["merge", "organize", "compress", "crop", "sign"]) {
    await open(page, slug);
    await expectNoOverflow(page);
    let axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations, slug).toEqual([]);
    await page.locator('.pt > input[type="file"]').setInputFiles(file);
    await expect(page.locator(".pt canvas[data-drawn]").first()).toBeVisible({
      timeout: 15000,
    });
    await expectNoOverflow(page);
    axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations, `${slug} with a file`).toEqual([]);
  }
});
