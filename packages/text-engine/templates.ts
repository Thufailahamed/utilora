import {
  computeTotals,
  parseLineItems,
  assertCurrency,
} from "./generator/documents.ts";
export const fonts = ["Arial", "Georgia", "Courier New"] as const;
export type Layer = {
  kind: "text" | "rect" | "ellipse" | "image" | "bill";
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
  angle: number;
  color: string;
  size: number;
  font: (typeof fonts)[number];
  bold: boolean;
  value: string;
};
export type Sheet = { background: string; layers: Layer[] };
export type Project = {
  version: 1;
  id: string;
  width: number;
  height: number;
  pages: Sheet[];
};
export const ink = "#181818",
  lime = "#d3fa72",
  paper = "#ffffff",
  mist = "#f1f1ef";
export function type(
  label: string,
  value: string,
  x: number,
  y: number,
  size = 16,
  bold = false,
  color = ink,
  font: Layer["font"] = "Arial",
): Layer {
  return {
    kind: "text",
    label,
    value,
    x,
    y,
    size,
    bold,
    color,
    font,
    angle: 0,
    w: 200,
    h: 80,
  };
}
export function shape(
  x: number,
  y: number,
  w: number,
  h: number,
  color = lime,
  oval = false,
): Layer {
  return {
    ...type(oval ? "Oval" : "Block", "", x, y),
    w,
    h,
    color,
    kind: oval ? "ellipse" : "rect",
  };
}
export function lines(l: Layer) {
  if (l.kind !== "bill") return l.value.split("\n");
  const [currency = "", discount = "", tax = "", ...rows] = l.value.split("\n");
  const code = assertCurrency(currency);
  if (
    ![discount, tax].every((s) => /^\d{1,3}(\.\d{1,2})?$/.test(s)) ||
    rows.length > 8 ||
    rows.some(
      (row) =>
        !/^([^|]{1,22})\|\d{1,6}(?:\.\d{1,3})?\|\d{1,8}(?:\.\d{1,2})?$/.test(
          row,
        ),
    )
  )
    throw Error(
      "Use percentages from 0 to 100 and up to eight description|quantity|price rows.",
    );
  const items = parseLineItems(rows.join("\n"));
  if (
    items.some(
      (i) =>
        i.amount > 1e9 ||
        i.description.length > 22 ||
        i.unitPrice > 1e7 ||
        !/^\d+(\.\d{1,2})?$/.test(String(i.unitPrice)),
    )
  )
    throw Error(
      "Use short descriptions (22 maximum), prices up to 10 million with two decimals and amounts up to one billion.",
    );
  const totals = computeTotals(items, {
    discountType: "percent",
    discountValue: +discount,
    taxRate: +tax,
  });
  const row = (title: string, value: number) =>
    title.padEnd(41) + value.toFixed(2).padStart(14);
  return [
    "ITEM".padEnd(23) +
      "QTY".padStart(6) +
      "PRICE".padStart(12) +
      code.padStart(14),
    "",
    ...items.map((i) =>
      row(
        i.description.padEnd(23) +
          String(i.quantity).padStart(6) +
          i.unitPrice.toFixed(2).padStart(12),
        i.amount,
      ),
    ),
    "",
    row("Subtotal", totals.subtotal),
    row("Discount (" + discount + "%)", -totals.discount),
    row("Tax (" + tax + "%)", totals.tax),
    "",
    row("TOTAL " + code, totals.total),
  ];
}
export function issue(p: Project) {
  try {
    for (const page of p.pages)
      for (const l of page.layers) if (l.kind === "bill") lines(l);
  } catch {
    return "Check currency, discount, tax and item rows before exporting.";
  }
  return "";
}
const hex = (s: unknown) => typeof s === "string" && /^#[a-f0-9]{6}$/i.test(s);
const num = (v: number, min: number, max: number) =>
  Number.isFinite(v) && v >= min && v <= max;
const keys = (v: object, k: string) =>
  Object.keys(v).every((key) => k.split(" ").includes(key));
export function parseProject(raw: string, id: string): Project {
  const fail = () => {
    throw Error("Invalid or unsupported project");
  };
  if (
    raw.length > 4000000 ||
    new TextEncoder().encode(raw).byteLength > 4000000
  )
    fail();
  const p: Project = JSON.parse(raw);
  if (
    !keys(p, "version id width height pages") ||
    p.version !== 1 ||
    p.id !== id ||
    !num(p.width, 100, 4096) ||
    !num(p.height, 100, 4096) ||
    !Array.isArray(p.pages) ||
    !num(p.pages.length, 1, 20)
  )
    fail();
  let pixels = 0;
  for (const page of p.pages) {
    if (
      !keys(page, "background layers") ||
      !(hex(page.background) || page.background === "transparent") ||
      !Array.isArray(page.layers) ||
      page.layers.length > 80
    )
      fail();
    for (const l of page.layers) {
      if (
        !keys(l, "kind label x y w h angle color size font bold value") ||
        !["rect", "ellipse", "text", "bill", "image"].includes(l.kind) ||
        typeof l.label !== "string" ||
        l.label.length > 80 ||
        !hex(l.color) ||
        !fonts.includes(l.font) ||
        typeof l.bold !== "boolean" ||
        !num(l.x, 0, p.width) ||
        !num(l.y, 0, p.height) ||
        !num(l.angle, -180, 180) ||
        !num(l.w, 1, 4096) ||
        !num(l.h, 1, 4096) ||
        !num(l.size, 6, 500) ||
        typeof l.value !== "string"
      )
        fail();
      if (l.kind === "image") {
        if (
          !/^data:image\/png;base64,iVBORw0KGgo[A-Za-z0-9+/]+=*$/.test(l.value)
        )
          fail();
        const header = atob(l.value.slice(22, 54));
        const dim = (n: number) =>
          [0, 1, 2, 3].reduce((a, i) => a * 256 + header.charCodeAt(n + i), 0);
        pixels += dim(16) * dim(20);
        if (pixels > 16000000) fail();
        if (!num(dim(16), 1, 1600) || !num(dim(20), 1, 1600)) fail();
      } else if (
        l.value.length > 1500 ||
        l.value.split("\n").length > 40 ||
        /[\u0000-\u0008\u000b-\u001f]/.test(l.value)
      )
        fail();
    }
  }
  return p;
}

/** Scale uniformly and center the existing composition in the new page. */
export function fitProject(
  doc: Project,
  width: number,
  height: number,
): Project {
  const k = Math.min(width / doc.width, height / doc.height);
  const dx = (width - doc.width * k) / 2,
    dy = (height - doc.height * k) / 2;
  return {
    ...doc,
    width,
    height,
    pages: doc.pages.map((p) => ({
      ...p,
      layers: p.layers.map((l) => ({
        ...l,
        x: dx + l.x * k,
        y: dy + l.y * k,
        w: Math.max(1, Math.min(4096, l.w * k)),
        h: Math.max(1, Math.min(4096, l.h * k)),
        size: Math.max(6, Math.min(500, l.size * k)),
      })),
    })),
  };
}
export function personalize(page: Sheet, names: string): Sheet[] {
  const list = names
    .split(/\r?\n/)
    .map((n) => n.trim())
    .filter(Boolean);
  if (
    !page.layers.some((l) => l.label === "Recipient" && l.kind === "text") ||
    !list.length ||
    list.length > 20 ||
    list.some((n) => n.length > 80)
  )
    throw Error("Use the award layout and 1–20 short names.");
  return list.map((name) => ({
    ...page,
    layers: page.layers.map((l) =>
      l.kind === "text" && l.label === "Recipient"
        ? {
            ...l,
            value: name,
            size: Math.min(l.size, 620 / Math.max(1, Array.from(name).length)),
          }
        : l,
    ),
  }));
}

/** Convert a small table into independent, editable project layers. */
export function dataLayers(
  raw: string,
  chart: boolean,
  width: number,
  height: number,
): Layer[] {
  if (!raw.trim() || raw.length > 800 || width < 360 || height < 240)
    throw Error("Use a page of at least 360 × 240 and enter data.");
  const rows = raw
    .trim()
    .split(/\r?\n/)
    .map((row) => row.split("|").map((cell) => cell.trim()));
  const columns = rows[0]!.length;
  if (
    rows.length > 8 ||
    columns < 2 ||
    columns > 4 ||
    rows.some(
      (row) =>
        row.length !== columns || row.some((cell) => !cell || cell.length > 20),
    )
  )
    throw Error("Use 2–4 columns of short cells and up to eight rows.");
  const w = width - 48,
    h = Math.min(46, (height - 48) / rows.length),
    result: Layer[] = [];
  if (chart) {
    if (
      columns !== 2 ||
      rows.some((row) => !/^\d{1,7}(?:\.\d{1,2})?$/.test(row[1]!))
    )
      throw Error("Use label|value rows with non-negative numbers.");
    const max = Math.max(...rows.map((row) => Number(row[1])));
    if (!max) throw Error("At least one value must be positive.");
    rows.forEach(([name, value], i) => {
      const y = 24 + i * h;
      result.push(shape(24, y, w, h, mist));
      if (+value! > 0)
        result.push(
          shape(
            24 + w * 0.45,
            y + h * 0.22,
            Math.max(1, (w * 0.32 * Number(value)) / max),
            h * 0.56,
            lime,
          ),
        );
      result.push(
        type(
          "Series",
          name!,
          30,
          y + h * 0.15,
          Math.min(16, h * 0.5, (w * 0.4) / name!.length),
          true,
        ),
        type(
          "Value",
          value!,
          24 + w * 0.8,
          y + h * 0.15,
          Math.min(16, h * 0.5, (w * 0.18) / value!.length),
        ),
      );
    });
  } else {
    const cw = w / columns;
    rows.forEach((row, i) => {
      const y = 24 + i * h;
      result.push(shape(24, y, w, h, i === 0 ? ink : i % 2 ? mist : paper));
      row.forEach((cell, j) =>
        result.push(
          type(
            "Cell " + (i + 1) + "." + (j + 1),
            cell,
            30 + j * cw,
            y + h * 0.15,
            Math.min(16, h * 0.5, (cw - 12) / cell.length),
            i === 0,
            i === 0 ? paper : ink,
          ),
        ),
      );
    });
  }
  if (result.some((a) => a.size < 6))
    throw Error("Shorten cells or enlarge the page.");
  return result;
}
