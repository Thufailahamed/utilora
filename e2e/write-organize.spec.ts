import { readFile } from "node:fs/promises";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/** Every request that could carry somebody's content away. */
function watch(page: Page) {
  const sent: string[] = [];
  const errors: string[] = [];
  page.on("request", (request) => {
    if (!["GET", "HEAD"].includes(request.method()))
      sent.push(`${request.method()} ${request.url()}`);
  });
  page.on("pageerror", (error) => errors.push(error.message));
  return { sent, errors };
}

async function clean(page: Page) {
  // Let hover fades finish, so a colour is not measured half way.
  await page.mouse.move(0, 0);
  await page.waitForTimeout(400);
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(
    violations.map(({ id, nodes }) => ({
      id,
      targets: nodes.slice(0, 3).map((node) => node.target),
    })),
  ).toEqual([]);
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(1);
}

/** Counts appear once the page has taken over from the server. */
async function openDesk(page: Page) {
  await page.goto("/text");
  await expect(page.locator(".tx-stats dd").first()).not.toHaveText("–");
}

const upload = (name: string, body: string | Buffer) => ({
  name,
  mimeType: "",
  buffer: Buffer.from(body),
});

async function saved(page: Page, press: () => Promise<void>) {
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    press(),
  ]);
  return {
    name: download.suggestedFilename(),
    bytes: await readFile(await download.path()),
  };
}

for (const path of ["/text", "/files", "/generators", "/developer"])
  for (const theme of ["light", "dark"])
    test(`${path} is accessible and fits in ${theme}`, async ({ page }) => {
      const seen = watch(page);
      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.addInitScript(
        (value) => localStorage.setItem("utilora:theme", value),
        theme,
      );
      await page.goto(path);
      await page.evaluate(
        (value) => document.documentElement.setAttribute("data-theme", value),
        theme,
      );
      await expect(page.locator("h1")).toHaveCount(1);
      await page.waitForTimeout(700);
      await clean(page);
      expect(seen.errors).toEqual([]);
      expect(seen.sent).toEqual([]);
    });

test("each index filters and links to real pages", async ({
  page,
  request,
}) => {
  for (const [path, noun, word, label] of [
    ["/text", "text tools", "duplicate", "Remove duplicate lines"],
    ["/files", "file tools", "checksum", "checksum"],
    ["/generators", "generators", "crossword", "Crossword"],
    ["/developer", "developer tools", "subnet", "IPv4 Subnet Calculator"],
  ] as const) {
    await page.goto(path);
    const links = page.locator(".hb-index .im-tool");
    const all = await links.count();
    await page.getByLabel(`Filter ${noun}`).fill(word);
    await expect(
      links.filter({ hasText: new RegExp(label, "i") }).first(),
    ).toBeVisible();
    expect(await links.count()).toBeLessThan(all);
    const href = await links.first().getAttribute("href");
    expect((await request.get(href!)).status()).toBe(200);
    await page.getByLabel(`Filter ${noun}`).fill("zzzz");
    await expect(page.getByText("Nothing here matches that.")).toBeVisible();
    await page.getByRole("button", { name: "Clear filter" }).click();
    await expect(links).toHaveCount(all);
  }
});

/* ------------------------------- /text -------------------------------- */

test("the desk finds, fixes, undoes and copies", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  const seen = watch(page);
  await openDesk(page);
  const sheet = page.getByLabel("Your text", { exact: true });
  await sheet.fill("<b>One</b>  two \nsame\nsame\n\n\n\nthe the end 3 < 5");
  await expect(page.locator(".tx-score")).toContainText("things to fix");
  await page.getByRole("button", { name: /^Fix all/ }).click();
  await expect(sheet).toHaveValue("One two\nsame\n\nthe the end 3 < 5");
  await expect(page.locator(".tx-score")).toContainText("Clean");
  await page.getByRole("button", { name: "Fix words typed twice" }).click();
  await expect(sheet).toHaveValue("One two\nsame\n\nthe end 3 < 5");
  await page.getByRole("button", { name: "UPPERCASE" }).click();
  await expect(sheet).toHaveValue("ONE TWO\nSAME\n\nTHE END 3 < 5");
  await page.getByRole("button", { name: "Copy text" }).click();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(
    "ONE TWO\nSAME\n\nTHE END 3 < 5",
  );
  for (let i = 0; i < 3; i++)
    await page.getByRole("button", { name: "Undo" }).click();
  await expect(sheet).toHaveValue(
    "<b>One</b>  two \nsame\nsame\n\n\n\nthe the end 3 < 5",
  );
  await page.getByRole("button", { name: "Redo" }).click();
  await expect(sheet).toHaveValue("One two\nsame\n\nthe the end 3 < 5");
  expect(seen.sent).toEqual([]);
  expect(seen.errors).toEqual([]);
});

test("the marker sits exactly under the words", async ({ page }) => {
  await openDesk(page);
  const box = await page.evaluate(() => {
    const paint = document.querySelector(".tx-paint")!;
    const area =
      document.querySelector<HTMLTextAreaElement>(".tx-page textarea")!;
    const a = getComputedStyle(paint);
    const b = getComputedStyle(area);
    return {
      same: [
        "fontSize",
        "fontFamily",
        "lineHeight",
        "letterSpacing",
        "paddingLeft",
        "width",
      ].every((key) => a[key as "width"] === b[key as "width"]),
      heights: [paint.scrollHeight, area.scrollHeight],
      mark: getComputedStyle(paint.querySelector("mark")!).paddingLeft,
    };
  });
  expect(box.same).toBe(true);
  expect(box.mark).toBe("0px");
  expect(Math.abs(box.heights[0]! - box.heights[1]!)).toBeLessThan(45);
});

test("every move works on odd text and none throws", async ({ page }) => {
  const seen = watch(page);
  await openDesk(page);
  const sheet = page.getByLabel("Your text", { exact: true });
  const moves = page.locator(".tx-moves button");
  for (const value of ["é 👩‍👩‍👧 ß\n\n12.5 a@b.co", "一二三", "."]) {
    for (let i = 0; i < (await moves.count()); i++) {
      await sheet.fill(value);
      await moves.nth(i).click();
      await expect(page.locator(".tx-side [role=alert]")).toHaveCount(0);
    }
  }
  expect(seen.errors).toEqual([]);
});

test("the desk opens text files and refuses others", async ({ page }) => {
  await openDesk(page);
  const picker = page.getByLabel("Open a text file");
  await picker.setInputFiles(upload("notes.md", "# Hello\r\nworld"));
  const sheet = page.getByLabel("Your text", { exact: true });
  await expect(sheet).toHaveValue("# Hello\nworld");
  await picker.setInputFiles(upload("x.bin", Buffer.from([1, 0, 2, 0])));
  await expect(page.locator(".tx-side [role=alert]")).toContainText(
    "not a plain text file",
  );
  await expect(sheet).toHaveValue("# Hello\nworld");
  await page.getByLabel("After").fill("Same");
  await page.getByLabel("Before").fill("Same");
  await expect(page.getByText("No difference")).toBeVisible();
});

/* ------------------------------- /files ------------------------------- */

test("a wrong name is caught and corrected", async ({ page }) => {
  const seen = watch(page);
  await page.goto("/files");
  await page
    .getByRole("button", { name: "A photo with the wrong name" })
    .click();
  await expect(page.getByRole("heading", { name: "PNG image" })).toBeVisible();
  const file = await saved(page, () =>
    page.getByRole("button", { name: "Save as holiday.png" }).click(),
  );
  expect(file.name).toBe("holiday.png");
  expect([...file.bytes.subarray(0, 4)]).toEqual([137, 80, 78, 71]);
  await page.getByRole("button", { name: "Fingerprint" }).click();
  await expect(
    page.getByRole("img", { name: /Fingerprint of holiday/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Bytes" }).click();
  await expect(page.locator(".fl-hex")).toContainText("89 50 4e 47");
  await clean(page);
  expect(seen.sent).toEqual([]);
  expect(seen.errors).toEqual([]);
});

test("a table becomes Excel, JSON and back", async ({ page }) => {
  await page.goto("/files");
  await page
    .getByLabel("Choose files")
    .setInputFiles(upload("team.csv", "name,age\nAda,36\nLin,41\n"));
  await expect(page.getByRole("cell", { name: "Lin" })).toBeVisible();
  const json = await saved(page, () =>
    page.getByRole("button", { name: /Turn into JSON/ }).click(),
  );
  expect(JSON.parse(json.bytes.toString())).toEqual([
    { name: "Ada", age: 36 },
    { name: "Lin", age: 41 },
  ]);
  const excel = await saved(page, () =>
    page.getByRole("button", { name: /Make an Excel file/ }).click(),
  );
  expect(excel.name).toBe("team.xlsx");
  await page
    .getByLabel("Choose files")
    .setInputFiles(upload(excel.name, excel.bytes));
  await expect(
    page.getByRole("heading", { name: "Excel workbook" }),
  ).toBeVisible();
  const back = await saved(page, () =>
    page.getByRole("button", { name: /Take out the first sheet/ }).click(),
  );
  expect(back.bytes.toString().trim().split(/\r?\n/)).toEqual([
    "name,age",
    "Ada,36",
    "Lin,41",
  ]);
});

test("archives are listed, unpacked and packed again", async ({ page }) => {
  await page.goto("/files");
  await page.getByRole("button", { name: "A ZIP" }).click();
  await expect(page.getByText("lists/guests.csv")).toBeVisible();
  const one = await saved(page, () =>
    page.getByRole("button", { name: "Save readme.txt" }).click(),
  );
  expect(one.bytes.toString()).toContain("Doors open at seven.");
  await page.getByRole("button", { name: /Take everything out/ }).click();
  const all = await saved(page, () =>
    page.getByRole("button", { name: "Save all 3 as a ZIP" }).click(),
  );
  expect(all.bytes.subarray(0, 2).toString()).toBe("PK");
  await page
    .getByLabel("Choose files")
    .setInputFiles(
      upload(
        "bad.zip",
        Buffer.concat([Buffer.from("PK\u0003\u0004"), Buffer.alloc(60, 7)]),
      ),
    );
  await page.getByRole("button", { name: /Take everything out/ }).click();
  await expect(page.locator(".fl-panel [role=alert]")).toBeVisible();
});

test("several files show twins, new names and joint jobs", async ({ page }) => {
  await page.goto("/files");
  await page
    .getByLabel("Choose files")
    .setInputFiles([
      upload("a.txt", "same"),
      upload("b.txt", "same"),
      upload("c.txt", "other"),
      upload("empty.txt", ""),
    ]);
  await expect(page.getByText("Same bytes as b.txt")).toBeVisible();
  await page.getByLabel("Name them all").fill("Trip");
  await expect(page.locator(".fl-rename li b").nth(2)).toHaveText("Trip 3.txt");
  const zip = await saved(page, () =>
    page.getByRole("button", { name: "Save renamed copies" }).click(),
  );
  expect(zip.bytes.toString("latin1")).toContain("Trip 4.txt");
  const sums = await saved(page, () =>
    page.getByRole("button", { name: /List every checksum/ }).click(),
  );
  expect(sums.bytes.toString()).toContain(
    "0967115f2813a3541eaef77de9d9d5773f1c0c04314b0bbfe4ff3b3b1c55b5d5  a.txt",
  );
  await clean(page);
  for (const name of ["a.txt", "b.txt", "c.txt", "empty.txt"])
    await page.getByRole("button", { name: `Close ${name}` }).click();
  await expect(page.getByText("Drop files here")).toBeVisible();
});

/* ----------------------------- /generators ---------------------------- */

test("every slot delivers, and again means different", async ({ page }) => {
  const seen = watch(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/generators");
  const slots = page
    .getByRole("group", { name: "What to make" })
    .getByRole("button");
  const tray = page.locator(".gn-tray");
  const look = () =>
    tray.evaluate((node) =>
      [
        node.textContent,
        ...[...node.querySelectorAll("img, iframe")].map(
          (el) => el.getAttribute("src") ?? el.getAttribute("srcdoc"),
        ),
      ].join(),
    );
  for (let i = 0; i < (await slots.count()); i++) {
    await slots.nth(i).click();
    await expect(tray.locator("img, iframe, ul, pre, .gn-big")).toBeVisible();
    const again = page.getByRole("button", { name: "Another one" });
    if (!(await again.count())) continue;
    const before = await look();
    await again.click();
    await expect.poll(look).not.toBe(before);
  }
  await clean(page);
  expect(seen.sent).toEqual([]);
  expect(seen.errors).toEqual([]);
});

test("settings change the result and files download", async ({ page }) => {
  await page.goto("/generators");
  const code = page.getByAltText("Generated qr code");
  await expect(code).toBeVisible();
  const before = await code.getAttribute("src");
  await page.getByLabel("Website URL").fill("https://example.com/menu");
  await expect.poll(() => code.getAttribute("src")).not.toBe(before);
  const png = await saved(page, () =>
    page.getByRole("button", { name: /^Download PNG/ }).click(),
  );
  expect(png.bytes.subarray(1, 4).toString()).toBe("PNG");
  await page.getByRole("button", { name: "Password" }).click();
  await page.getByLabel("Length").fill("32");
  await expect
    .poll(async () => (await page.locator(".gn-big").textContent())?.length)
    .toBe(32);
  await page.getByRole("button", { name: "Invoice" }).click();
  await page.getByLabel("Client name").fill("<img src=x onerror=alert(1)>");
  const frame = page.frameLocator('iframe[title="Generated invoice"]');
  await expect(frame.getByText("<img src=x").first()).toBeVisible();
});

test("index links open the chosen generator and developer tool", async ({
  page,
}) => {
  await page.goto("/generators");
  await page.getByLabel("Filter generators").fill("receipt");
  await page
    .locator(".hb-index .im-tool", { hasText: "Receipt" })
    .first()
    .click();
  await expect(page).toHaveURL(/\/generators\/documents#receipt$/);
  await expect(page.getByLabel("Capability")).toHaveValue("receipt");
  await page.goto("/developer/api#ipv4_subnet");
  await expect(page.getByLabel("Capability")).toHaveValue("ipv4_subnet");
});

/* ----------------------------- /developer ----------------------------- */

test("the decoder names what was pasted", async ({ page }) => {
  const seen = watch(page);
  await page.goto("/developer");
  const field = page.getByLabel("Your snippet");
  const name = page.locator(".dv-name strong");
  const result = page.getByLabel("Result", { exact: true });
  await expect(name).toHaveText("JSON Web Token");
  await expect(result).toContainText('"role": "editor"');
  await expect(page.getByText(/Decoding is not verification/)).toBeVisible();
  for (const [text, label, part] of [
    ['{"a":[1,2]}', "JSON", '"a": ['],
    ['[{"id":1}]', "JSON", '"id": 1'],
    ['{"a":1,}', "Broken JSON", "Invalid JSON"],
    [
      "curl https://api.example.com/v1 \\\n -H 'A: b'",
      "cURL command",
      '"https://api.example.com/v1"',
    ],
    ["0 9 * * 1", "Cron schedule", "Mon"],
    ["#0af", "Color", "rgb"],
    ["10.0.4.0/22", "IPv4 network", "1022"],
    ["2001:db8::1", "IPv6 address", "IPv6"],
    ["404", "HTTP status", "Not Found"],
    ["https://example.com/a?b=1", "URL", '"b": "1"'],
    ["SGVsbG8gd29ybGQh", "Base64", "Hello world!"],
    ["48 65 6c 6c 6f", "Hexadecimal", "Hello"],
    ["select a from b where c = 1", "SQL", "FROM b"],
    [
      "DB=postgres://u:hunter2@db/x\nTOKEN=abc",
      "Environment file",
      "***REDACTED***@db/x",
    ],
    ["a: 1\nb:\n  - c", "YAML", '"b": ['],
    ["<note><to>Ada</to></note>", "XML", "<to>"],
    ["id,name\n1,Ada\n2,Lin", "CSV", "INSERT INTO"],
    ["caf%C3%A9", "URL-encoded text", "café"],
    ["/^\\d+$/", "Regular expression", "digit"],
    ["HTTP/1.1 200 OK\nContent-Type: text/html", "HTTP headers", "text/html"],
    ["just some words", "Plain text", ""],
  ] as const) {
    await field.fill(text);
    await expect(name, text).toHaveText(label);
    if (part) await expect(result, text).toContainText(part);
    await expect(page.locator(".dv-out [role=alert]"), text).toHaveCount(0);
  }
  await field.fill("d41d8cd98f00b204e9800998ecf8427e");
  await expect(name).toHaveText("MD5 hash");
  await expect(result).toHaveCount(0);
  await field.fill("");
  await expect(name).toHaveText("your snippet");
  expect(seen.sent).toEqual([]);
  expect(seen.errors).toEqual([]);
});

test("every example and every button gives a result", async ({ page }) => {
  await page.goto("/developer");
  const samples = page
    .getByRole("group", { name: "Examples" })
    .getByRole("button");
  for (let i = 0; i < (await samples.count()); i++) {
    await samples.nth(i).click();
    const moves = page.locator(".dv-moves button");
    for (let j = 0; j < Math.max(1, await moves.count()); j++) {
      if (await moves.count()) await moves.nth(j).click();
      await expect(page.getByLabel("Result", { exact: true })).not.toBeEmpty();
      await expect(page.locator(".dv-out [role=alert]")).toHaveCount(0);
    }
  }
  await expect(page.locator(".dv-clock")).toBeVisible();
});
