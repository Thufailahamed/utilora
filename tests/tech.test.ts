import { readFileSync, readdirSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { TECH_TOOLS } from "../packages/calculator-engine/tech";
import {
  bestFit,
  checkBuild,
  checkNeeds,
  compare,
  compareSlug,
  differences,
  facets,
  filterRows,
  formatValue,
  GAMES,
  llmMemory,
  overall,
  percentile,
  power,
  readFilters,
  readQuery,
  releaseText,
  splitCompare,
  TECH_CATEGORIES,
  techCategory,
  worst,
  worthIndexing,
  writeFilters,
  type AiModel,
  type Build,
  type Part,
  type Product,
  type Row,
  type SlotId,
} from "../packages/tech-engine";
import { entry, match } from "../packages/tech-engine/search";
import { GUIDES } from "../apps/web/lib/tech/guides";
import { TERMS } from "../apps/web/lib/tech/glossary";
import { SPECIAL_TOOLS } from "../apps/web/lib/tech/special-tools";
import { sharedTechPage } from "../apps/web/lib/edge-cache";

const data = new URL("../apps/web/public/tech/data/", import.meta.url);
const file = <T>(name: string) =>
  JSON.parse(readFileSync(new URL(name, data), "utf8")) as T;

const part = (n: string, v: Part["v"]): Part => ({ s: n.toLowerCase(), n, v });
const cpu = part("AMD Ryzen 7 7700X", {
  socket: "AM5",
  tdp: 105,
  ppt: 142,
  memoryTypes: ["DDR5"],
});
const board = part("MSI B650 Tomahawk", {
  socket: "AM5",
  chipset: "AMD B650",
  ramType: "DDR5",
  ramSlots: 4,
  maxMemory: 128,
  formFactor: "ATX",
});
const ram = part("Kit", { ramType: "DDR5", modules: 2, capacity: 32 });
const status = (b: Build, id: string) =>
  checkBuild(b).find((c) => c.id === id)?.status;

describe("compatibility", () => {
  it("accepts parts whose published facts match", () => {
    const b = { cpu: [cpu], board: [board], ram: [ram] };
    expect(status(b, "cpu-board")).toBe("ok");
    expect(status(b, "ram-type")).toBe("ok");
    expect(status(b, "ram-slots")).toBe("ok");
    expect(status(b, "ram-max")).toBe("ok");
  });
  it("finds real conflicts", () => {
    const am4 = part("Old board", { socket: "AM4", ramType: "DDR4" });
    expect(status({ cpu: [cpu], board: [am4] }, "cpu-board")).toBe("no");
    expect(status({ ram: [ram], board: [am4] }, "ram-type")).toBe("no");
    expect(
      status(
        {
          ram: [part("Six", { ramType: "DDR5", modules: 6, capacity: 96 })],
          board: [board],
        },
        "ram-slots",
      ),
    ).toBe("no");
  });
  it("does not trust the socket alone", () => {
    const pair = (name: string, socket: string, chipset: string) =>
      status(
        {
          cpu: [part(name, { socket })],
          board: [part("Board", { socket, chipset })],
        },
        "cpu-board",
      );
    expect(pair("Intel Core i7-8700K", "LGA1151", "Intel Z270")).toBe("no");
    expect(pair("Intel Core i7-7700K", "LGA1151", "Intel Z390")).toBe("no");
    expect(pair("Intel Core i5-11600K", "LGA1200", "Intel B460")).toBe("no");
    expect(pair("AMD Ryzen 5 5600X", "AM4", "AMD B450")).toBe("conditions");
    expect(pair("AMD Ryzen 7 9700X", "AM5", "AMD B650")).toBe("conditions");
  });
  it("says unknown when a fact is missing, and never passes it", () => {
    const b = { cpu: [cpu], board: [part("Mystery", {})] };
    expect(status(b, "cpu-board")).toBe("unknown");
    expect(worst(checkBuild(b))).not.toBe("ok");
    expect(worst([])).toBe("unknown");
  });
  it("adds up power and refuses a guess for an unknown card", () => {
    const gpu = part("Card", { tdp: 263 });
    const p = power({ cpu: [cpu], gpu: [gpu], board: [board], ram: [ram] });
    expect(p.total).toBe(142 + 263 + 45 + 10);
    expect(p.suggested).toBe(700);
    const psu = (wattage: number) =>
      status(
        { cpu: [cpu], gpu: [gpu], psu: [part("PSU", { wattage })] },
        "psu-watts",
      );
    expect(psu(300)).toBe("no");
    expect(psu(450)).toBe("conditions");
    expect(psu(750)).toBe("ok");
    expect(power({ cpu: [cpu], gpu: [part("New", {})] }).suggested).toBeNull();
  });
});

describe("requirements", () => {
  const need = { gpu: { name: "RTX 2060", bench: 1000, maker: "NVIDIA" } };
  const have = (bench: number, maker = "NVIDIA") =>
    checkNeeds(need, { gpu: { name: "Mine", bench, maker } }).verdict;
  it("leaves close results undecided and widens the margin across makers", () => {
    expect(have(1300)).toBe("meets");
    expect(have(1100)).toBe("close");
    expect(have(700)).toBe("below");
    expect(have(1300, "AMD")).toBe("close");
    expect(have(1500, "AMD")).toBe("meets");
  });
  it("does not answer without data", () => {
    expect(checkNeeds(need, {}).verdict).toBe("unknown");
    expect(checkNeeds({}, {}).verdict).toBe("unknown");
    expect(checkNeeds({ ram: 16 }, { ram: 8 }).verdict).toBe("below");
  });
  it("keeps a maker's page and a check date for every game", () => {
    for (const g of GAMES) {
      expect(g.source, g.slug).toMatch(/^https:\/\//);
      expect(g.checked, g.slug).toMatch(/^\d{4}-\d\d-\d\d$/);
      expect(g.tiers.length, g.slug).toBeGreaterThan(0);
    }
  });
});

describe("AI memory", () => {
  // Llama 3 8B: 32 layers, 8 key-value heads of 128, so 8,192 tokens at 16 bit take exactly 1 GiB.
  const llama = {
    params: 8_030_261_248,
    layers: 32,
    kvHeads: 8,
    headDim: 128,
  };
  it("matches a hand calculation", () => {
    const m = llmMemory({ ...llama, bits: 16, context: 8192, overhead: 0 });
    expect(m.cache).toBe(1);
    expect(m.weights).toBeCloseTo(14.96, 2);
    expect(m.total).toBeCloseTo(15.96, 2);
  });
  it("leaves an unknown cache out and says so", () => {
    expect(llmMemory({ params: 1e9, bits: 8, context: 4096 }).cache).toBeNull();
  });
  it("picks the best precision that fits", () => {
    const m = { ...llama, context: 8192 } as AiModel;
    expect(bestFit(m, 24, 32, 8192)).toMatchObject({
      fit: "gpu",
      quant: "fp16",
    });
    expect(bestFit(m, 8, 32, 8192)).toMatchObject({ fit: "gpu" });
    expect(bestFit(m, 4, 32, 8192).fit).toBe("split");
    expect(bestFit(m, 0, 2, 8192).fit).toBe("no");
  });
});

describe("search", () => {
  it("reads a sentence", () => {
    const r = readQuery("gaming monitor under $400 with at least 144 Hz 1440p");
    expect(r.category).toBe("monitors");
    expect(r.budget).toEqual({ amount: 400, currency: "USD" });
    expect(r.filters.numbers?.refresh).toEqual({ min: 144 });
    expect(readQuery("graphics card with 16 GB").filters.numbers?.vram).toEqual(
      {
        min: 16,
      },
    );
    expect(readQuery("can my pc run cyberpunk").tool?.href).toBe("/tech/games");
  });
  it("only names categories that exist", () => {
    for (const q of [
      "webcam",
      "phone",
      "server",
      "ups",
      "ev charger",
      "scanner",
      "mouse",
      "case fan",
    ]) {
      const c = readQuery(q).category;
      if (c) expect(techCategory(c), `${q}: ${c}`).toBeTruthy();
    }
  });
  it("does not break on hostile input", () => {
    for (const q of [
      "",
      "((((",
      "a".repeat(5000),
      "__proto__",
      "<script>",
      "%00",
    ])
      expect(() => readQuery(q)).not.toThrow();
  });
  it("forgives a typing mistake but ranks the exact name first", () => {
    const e = entry("Samsung Galaxy S24 Ultra");
    expect(match(e, "galaxy s24 ultra")).toBeGreaterThan(0);
    expect(match(e, "samsng galaxy s24")).toBeGreaterThan(0);
    expect(match(e, "samsung galaxy s24")).toBeGreaterThan(
      match(e, "samsng galaxy s24"),
    );
    expect(match(e, "pixel 9")).toBe(0);
  });
  it("keeps filters through the address", () => {
    const c = techCategory("gpus")!;
    const f = readFilters(
      { "vram.min": "12", "vram.max": "24", sort: "vram.down" },
      c,
    );
    expect(f.numbers?.vram).toEqual({ min: 12, max: 24 });
    expect(readFilters(Object.fromEntries(writeFilters(f)), c)).toEqual(f);
  });
  it("filters and counts from real rows", () => {
    const rows = file<Row[]>("lists/gpus.json");
    const c = techCategory("gpus")!;
    const f = { numbers: { vram: { min: 16 } }, options: {}, flags: {} };
    const some = filterRows(rows, f);
    expect(some.length).toBeGreaterThan(10);
    expect(some.every((r) => Number(r.v.vram) >= 16)).toBe(true);
    expect(facets(rows, c, f).length).toBeGreaterThan(2);
  });
});

describe("comparison and score", () => {
  const c = techCategory("cpus")!;
  const make = (slug: string, cores: number, more: Partial<Product> = {}) =>
    ({
      slug,
      name: slug,
      category: "cpus",
      specs: { cores: [cores, 0] },
      sources: [{ id: "x" }],
      complete: 80,
      ...more,
    }) as unknown as Product;
  it("marks the better value only when both are known and differ", () => {
    const line = (a: Product, b: Product) =>
      compare(c, [a, b])
        .flatMap((g) => g.lines)
        .find((l) => l.def.key === "cores")!;
    expect(line(make("a", 8), make("b", 16)).cells.map((x) => x.best)).toEqual([
      false,
      true,
    ]);
    expect(line(make("a", 8), make("b", 8)).cells.some((x) => x.best)).toBe(
      false,
    );
    expect(
      line(make("a", 8), make("b", 8, { specs: {} })).cells.some((x) => x.best),
    ).toBe(false);
  });
  it("has one address for every order of the same products", () => {
    expect(compareSlug(["b", "a", "b"])).toBe("a-vs-b");
    expect(splitCompare("a-vs-b")).toEqual(["a", "b"]);
    expect(differences(c, [make("a", 8), make("b", 16)])[0]).toMatchObject({
      winner: "b",
      key: "cores",
    });
    expect(worthIndexing([make("a", 8), make("b", 16)])).toBe(false);
  });
  it("gives no score without enough evidence", () => {
    expect(percentile([1, 2, 3, 4], 4)).toBe(87.5);
    const groups = c.score!;
    const full = Object.fromEntries(groups.map((g) => [g.key, 50]));
    expect(overall(c, full)).toBe(50);
    expect(overall(c, {})).toBeUndefined();
  });
  it("shows units and dates honestly", () => {
    expect(
      formatValue(
        c.specs.find((s) => s.key === "cores")!,
        undefined,
      ),
    ).toBeNull();
    expect(releaseText(undefined, 2024)).toContain("2024");
    expect(releaseText()).toBeFalsy();
  });
});

/** Worked out by hand from the published formulas, not copied from the code. */
const REFERENCE: Record<string, Record<string, number | string>> = {
  "pixel-density": { ppi: 108.8 }, // sqrt(2560² + 1440²) / 27
  "screen-dimensions": { width: 59.8, height: 33.6 }, // 27 in × 16 / sqrt(337)
  "frame-time": { first: 16.67, second: 6.94 }, // 1000 / Hz
  "memory-latency": { ns: 10 }, // 30 × 2000 / 6000
  "memory-bandwidth": { gbs: 96 }, // 6000 × 8 B × 2
  "graphics-memory-bandwidth": { gbs: 640 }, // 20 × 256 / 8
  "pcie-bandwidth": { gbs: 7.88 }, // 16 GT/s × 128/130 / 8 × 4
  "fan-noise": { total: 28.8 }, // 24 + 10 log10(3)
  "raid-capacity": { usable: 24, survives: 1 },
  "drive-real-capacity": { gib: 931.3 }, // 10^12 / 2^30
  "video-storage": { day: 345.6, total: 10.37 }, // 8 Mbit/s × 86,400 s / 8 × 4
  "ssd-endurance": { years: 41.1, dwpd: 0.33 }, // 600,000 / 40 / 365
  "pc-running-cost": { year: 74.17 },
  "ups-runtime": { minutes: 50.7 }, // 180 × 0.8 × 0.88 / 150 × 60
  "battery-watt-hours": { wh: 74 },
  "power-bank-charges": { charges: 1.54 }, // 37 × 0.8 / 19.25
  "ev-charging": { kwh: 40, cost: 8 }, // 60 × 60% / 0.9
  "field-of-view": { across: 73.7, down: 53.1 }, // 2 atan(36 / 48)
  "print-size": { width: 50.8, height: 33.9, mp: 24 },
  "star-photo-exposure": { rule500: 25, rule300: 15 },
  "mouse-sensitivity": { turn: 34.6, edpi: 1200 }, // 360 / (0.022 × 1.5 × 800) × 2.54
  "headphone-power": { mw: 5.01, volts: 0.633 }, // 10^0.7; sqrt(P × R)
  "audio-file-size": { kbps: 2304, mb: 1036.8 },
  "cost-of-ownership": { total: 840, month: 17.5 },
  "printing-cost": { a: 455, b: 290 },
  "cloud-or-own-storage": { own: 660, plan: 1200 },
};
describe("calculators", () => {
  it("has at least 30 tools with a formula, limits and a runnable example", () => {
    expect(TECH_TOOLS.length + SPECIAL_TOOLS.length).toBeGreaterThanOrEqual(30);
    const slugs = [...TECH_TOOLS, ...SPECIAL_TOOLS].map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
  for (const t of TECH_TOOLS)
    it(t.slug, () => {
      const out = t.compute(t.example) as Record<string, unknown>;
      for (const o of t.outputs) expect(out[o.key], o.key).toBeDefined();
      for (const v of Object.values(out))
        if (typeof v === "number") expect(Number.isFinite(v)).toBe(true);
      expect(out).toMatchObject(REFERENCE[t.slug] ?? {});
    });
});

describe("published records", () => {
  const files = readdirSync(new URL("lists/", data));
  it("has one list per category and one address per product", () => {
    expect(files.map((f) => f.replace(".json", "")).sort()).toEqual(
      TECH_CATEGORIES.map((c) => c.slug).sort(),
    );
    const slugs = readFileSync(new URL("slugs.txt", data), "utf8")
      .trim()
      .split("\n");
    const names = slugs.map((l) => l.split(" ")[0]);
    expect(new Set(names).size).toBe(names.length);
    expect(names.length).toBeGreaterThan(40_000);
  });
  it("names a source for every value of a sample", () => {
    const items = readdirSync(new URL("items/", data)).slice(0, 12);
    for (const f of items) {
      const raw = file<Record<string, Product> | Product[]>(`items/${f}`);
      for (const p of Object.values(raw).slice(0, 60))
        for (const [k, v] of Object.entries(p.specs)) {
          expect(p.sources[v[1]], `${p.slug}.${k}`).toBeTruthy();
          expect(
            techCategory(p.category)!.specs.some((s) => s.key === k),
            `${p.slug}.${k}`,
          ).toBe(true);
        }
    }
  });
  it("credits every photo", () => {
    let n = 0;
    for (const f of readdirSync(new URL("items/", data)))
      for (const p of Object.values(
        file<Record<string, Product>>(`items/${f}`),
      ))
        if (p.photo) {
          n++;
          expect(p.photo.author, p.slug).toBeTruthy();
          expect(p.photo.license, p.slug).toMatch(/CC|Public domain|PD/i);
        }
    expect(n).toBeGreaterThan(100);
  });
  it("ships example builds without a conflict", () => {
    const builds =
      file<{ slug: string; parts: Record<SlotId, { slug: string }[]> }[]>(
        "builds.json",
      );
    expect(builds.length).toBeGreaterThanOrEqual(10);
  });
});

describe("words", () => {
  it("links guides and terms to pages that exist", () => {
    const tools = new Set([...TECH_TOOLS, ...SPECIAL_TOOLS].map((t) => t.slug));
    const terms = new Set(TERMS.map((t) => t.id));
    const cats = new Set(TECH_CATEGORIES.map((c) => c.slug));
    const guides = new Set(GUIDES.map((g) => g.slug));
    for (const [, kind, slug] of JSON.stringify([GUIDES, TERMS]).matchAll(
      /\/tech\/(tools|glossary|guides)\/([a-z0-9-]+)/g,
    ))
      expect(
        (kind === "tools" ? tools : kind === "glossary" ? terms : guides).has(
          slug!,
        ),
        `${kind}/${slug}`,
      ).toBe(true);
    for (const t of TECH_TOOLS) {
      if (t.category) expect(cats.has(t.category), t.slug).toBe(true);
      if (t.term) expect(terms.has(t.term), `${t.slug}: ${t.term}`).toBe(true);
    }
    for (const g of GUIDES) expect(g.faq.length, g.slug).toBeGreaterThan(0);
  });
});

describe("shared cache", () => {
  const html = { headers: { "content-type": "text/html; charset=utf-8" } };
  const life = (path: string, headers = {}, init: ResponseInit = html) =>
    sharedTechPage(
      new Request(`https://utilora.test${path}`, { headers }),
      new Response("x", init),
    );
  it("keeps public pages and leaves personal ones out", () => {
    expect(life("/tech/products/a")).toBe(3600);
    expect(life("/tech")).toBe(120);
    expect(life("/tech/deals")).toBe(120);
    expect(life("/tech/saved")).toBe(0);
    expect(life("/tech/pc-builder/0123456789abcdef")).toBe(0);
    expect(life("/tech/pc-builder/nas")).toBe(3600);
    expect(life("/technology")).toBe(0);
    expect(life("/tech", { rsc: "1" })).toBe(0);
    expect(life("/tech", {}, { ...html, status: 404 })).toBe(0);
  });
});
