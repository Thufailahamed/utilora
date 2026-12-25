// Builds the Utilora Tech catalogue from the files that collect.mjs downloaded.
//   node --experimental-strip-types scripts/tech/build.mjs <cache folder>
// Nothing is invented here: a field is copied, converted, read from the
// product's own name, or left out.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { parse } from "yaml";
import {
  TECH_CATEGORIES,
  TECH_SHARDS,
  techShard,
  scales,
  groupScores,
  overall,
  SCORE_VERSION,
} from "../../packages/tech-engine/build.ts";
import {
  clean,
  colourless,
  colourNames,
  cpuKey,
  day,
  gpuKey,
  key,
  none,
  num,
  slugify,
  text,
  title,
  words,
  yes,
} from "./lib.mjs";

const CACHE = process.argv[2];
if (!CACHE) throw Error("Give the cache folder that collect.mjs filled.");
const OUT = "apps/web/public/tech/data";
const TODAY =
  process.env.TECH_BUILD_DATE ?? new Date().toISOString().slice(0, 10);
const json = (f) => JSON.parse(readFileSync(join(CACHE, f), "utf8"));
const maybe = (f) => (existsSync(join(CACHE, f)) ? json(f) : []);
const categories = new Map(TECH_CATEGORIES.map((c) => [c.slug, c]));
const report = {
  built: TODAY,
  scoreVersion: SCORE_VERSION,
  read: {},
  held: {},
  merged: {},
  published: {},
  sources: {},
  notes: [],
};
const bump = (o, k, n = 1) => (o[k] = (o[k] ?? 0) + n);

/* ---------- Brands ---------- */
const BRAND = {
  "hewlett packard": "HP",
  "hp inc": "HP",
  "hewlett packard enterprise": "HPE",
  asus: "ASUS",
  asustek: "ASUS",
  "asus rog": "ASUS",
  msi: "MSI",
  nzxt: "NZXT",
  evga: "EVGA",
  lg: "LG",
  "lg electronics": "LG",
  "g.skill": "G.Skill",
  gskill: "G.Skill",
  "western digital": "Western Digital",
  wd: "Western Digital",
  benq: "BenQ",
  viewsonic: "ViewSonic",
  aoc: "AOC",
  nec: "NEC",
  dell: "Dell",
  acer: "Acer",
  lenovo: "Lenovo",
  samsung: "Samsung",
  "samsung electronics": "Samsung",
  sony: "Sony",
  "sony interactive entertainment": "Sony",
  "sony mobile": "Sony",
  "sony ericsson": "Sony Ericsson",
  philips: "Philips",
  "apple inc": "Apple",
  apple: "Apple",
  huawei: "Huawei",
  "huawei technologies": "Huawei",
  xiaomi: "Xiaomi",
  "xiaomi technology": "Xiaomi",
  "motorola mobility": "Motorola",
  motorola: "Motorola",
  google: "Google",
  nokia: "Nokia",
  "nokia corporation": "Nokia",
  "hmd global": "Nokia",
  oneplus: "OnePlus",
  htc: "HTC",
  zte: "ZTE",
  oppo: "OPPO",
  vivo: "vivo",
  bbk: "vivo",
  realme: "realme",
  "sony mobile communications": "Sony",
  "samsung group": "Samsung",
  "lg group": "LG",
  "nokia mobile phones": "Nokia",
  "asustek computer": "ASUS",
  "motorola inc": "Motorola",
  "lenovo group": "Lenovo",
  "htc corporation": "HTC",
  "htc global": "HTC",
  hyperx: "HyperX",
  steelseries: "SteelSeries",
  corsair: "Corsair",
  "cooler master": "Cooler Master",
  thermaltake: "Thermaltake",
  "be quiet": "be quiet!",
  "be quiet!": "be quiet!",
  noctua: "Noctua",
  "lian li": "Lian Li",
  "fractal design": "Fractal Design",
  intel: "Intel",
  amd: "AMD",
  canon: "Canon",
  nikon: "Nikon",
  "nikon corporation": "Nikon",
  fujifilm: "Fujifilm",
  olympus: "Olympus",
  panasonic: "Panasonic",
  pentax: "Pentax",
  leica: "Leica",
  "leica camera": "Leica",
  kodak: "Kodak",
  "eastman kodak": "Kodak",
  brother: "Brother",
  epson: "Epson",
  "seiko epson": "Epson",
  "seiko epson corporation": "Epson",
  "apc by schneider electric": "APC",
  apc: "APC",
  toshiba: "Toshiba",
  blackberry: "BlackBerry",
  "blackberry limited": "BlackBerry",
  tcl: "TCL",
  "microsoft corporation": "Microsoft",
  microsoft: "Microsoft",
  nintendo: "Nintendo",
  "pny technologies": "PNY",
  pny: "PNY",
  xfx: "XFX",
  zotac: "ZOTAC",
  asrock: "ASRock",
  gigabyte: "Gigabyte",
  "gigabyte technology": "Gigabyte",
  teamgroup: "TEAMGROUP",
  "team group": "TEAMGROUP",
  adata: "ADATA",
  nvidia: "NVIDIA",
  jbl: "JBL",
  akg: "AKG",
  roccat: "ROCCAT",
  razer: "Razer",
  hpe: "HPE",
};
const seenBrands = new Map();
function brand(raw) {
  const b = clean(raw)
    .split(/[|;]|, (?=[A-Z])/)[0]
    .replace(
      /,? (inc|co|ltd|llc|corp|corporation|gmbh|limited|company|technologies|technology co)\b.*$/i,
      "",
    )
    .replace(/[.,]+$/, "")
    .trim();
  if (!b || none(b)) return undefined;
  const k = b.toLowerCase().replace(/[.,]+$/, "");
  if (BRAND[k]) return BRAND[k];
  const id = key(b);
  if (id.length < 2) return undefined;
  if (!seenBrands.has(id))
    seenBrands.set(id, b.length > 4 && b === b.toUpperCase() ? title(b) : b);
  return seenBrands.get(id);
}
const named = (b, name) => {
  let n = clean(name)
    .replace(/\s*\([^)]*[*#]=[^)]*\)/g, "")
    .replace(/(Ryzen|Core|Radeon)"/g, "$1")
    .replace(/[-_*#\s]*\*+[-_*#\s]*$/, "")
    .replace(/^The (?=Fairphone)/, "");
  // Shop titles run on into a list of features. The product name is what comes first.
  if (n.length > 80) {
    const cut = n.split(/,\s|:\s|\s[–—-]\s| \| /)[0];
    n =
      cut.split(" ").length >= 3
        ? cut
        : `${n.slice(0, 90).replace(/\s+\S*$/, "")}`;
  }
  const first = key(b);
  if (key(n).startsWith(first)) {
    const w = n.split(" ");
    let i = 1;
    while (i < w.length && key(w.slice(0, i).join(" ")).length < first.length)
      i++;
    if (key(w.slice(0, i).join(" ")) === first)
      n = `${b} ${w.slice(i).join(" ")}`;
    return clean(n);
  }
  return clean(`${b} ${n}`);
};

/* ---------- Records ---------- */
const all = [];
/** Adds one record. `facts` values are plain, or `{ v, from, was }` when the source differs. */
function add(category, source, url, b, name, facts, more = {}) {
  bump(report.read, category);
  const maker = brand(b);
  if (!maker || !clean(name))
    return (
      bump((report.held[category] ??= {}), "no brand or name"),
      undefined
    );
  const def = categories.get(category);
  const sources = [{ id: source, ...(url && { url }) }];
  const specs = {};
  for (const [k, raw] of Object.entries(facts)) {
    if (!def.specs.some((s) => s.key === k))
      throw Error(`${category} has no field ${k}`);
    const f =
      raw && typeof raw === "object" && !Array.isArray(raw) ? raw : { v: raw };
    if (
      f.v === undefined ||
      f.v === "" ||
      f.v === null ||
      (Array.isArray(f.v) && !f.v.length)
    )
      continue;
    let at = 0;
    if (f.from) {
      at = sources.findIndex((s) => s.id === f.from);
      if (at < 0) at = sources.push({ id: f.from }) - 1;
    }
    specs[k] =
      f.was !== undefined && String(f.was) !== String(f.v)
        ? [f.v, at, clean(f.was)]
        : [f.v, at];
  }
  const p = {
    category,
    name: named(maker, name).slice(0, 150),
    brand: maker,
    specs,
    sources,
    ...more,
  };
  all.push(p);
  return p;
}
const fromName = (v) => (v === undefined ? undefined : { v, from: "name" });
const calc = (v) => (v === undefined ? undefined : { v, from: "derived" });
/** Copies the fields that `to` does not know yet, with their source. */
function absorb(to, from) {
  const at = from.sources.map((s) => {
    const i = to.sources.findIndex((x) => x.id === s.id && x.url === s.url);
    return i >= 0 ? i : to.sources.push(s) - 1;
  });
  for (const [k, f] of Object.entries(from.specs))
    if (!to.specs[k]) to.specs[k] = [f[0], at[f[1]], ...f.slice(2)];
  for (const k of [
    "year",
    "released",
    "official",
    "image",
    "wd",
    "before",
    "after",
    "series",
  ])
    if (to[k] === undefined && from[k] !== undefined) to[k] = from[k];
  bump(report.merged, to.category);
}
const ppi = (w, h, inches) =>
  w && h && inches ? num(Math.hypot(w, h) / inches, 20, 1200, 0) : undefined;
const res = (w, h) =>
  w && h ? `${Math.max(w, h)} × ${Math.min(w, h)}` : undefined;

/* ---------- BuildCores OpenDB, ODC-By release ---------- */
const DB = join(CACHE, "odc/open-db");
/** Thousands of small files are slow to open, so each category is bundled once. */
const bundle = (c) => {
  const file = join(CACHE, `opendb-${c}.json`);
  if (!existsSync(file))
    writeFileSync(
      file,
      JSON.stringify(
        readdirSync(join(DB, c))
          .filter((f) => f.endsWith(".json"))
          .sort()
          .map((f) => [f, JSON.parse(readFileSync(join(DB, c, f), "utf8"))]),
      ),
    );
  return JSON.parse(readFileSync(file, "utf8"));
};
const parts = (c) =>
  bundle(c).map(([f, d]) => {
    const m = d.metadata ?? {};
    const link = d.general_product_information?.manufacturer_url;
    let official;
    try {
      const u = new URL(link);
      if (
        u.protocol === "https:" &&
        !/amazon|newegg|ebay|walmart|bestbuy/.test(u.host)
      )
        official = `${u.origin}${u.pathname}`;
    } catch {
      /* no link */
    }
    return {
      d,
      url: `https://github.com/buildcores/buildcores-open-db/blob/2ec94628fa91bcd175742da900b89d56ddcb810d/open-db/${c}/${f}`,
      b: m.manufacturer,
      name: clean(m.name),
      more: {
        year: num(m.releaseYear, 1995, 2027),
        series: text(m.series),
        mpn: (m.part_numbers ?? [])
          .map(clean)
          .filter((x) => x && x.length < 40)
          .slice(0, 6),
        official,
      },
    };
  });
const ddr = (v) => /DDR\d/i.exec(clean(v))?.[0].toUpperCase();
const sock = (v) => {
  const s = clean(v)
    .replace(/^Socket /i, "")
    .replace(/^LGA ?(\d)/i, "LGA $1");
  return none(s) ? undefined : s;
};
for (const { d, url, b, name, more } of parts("CPU")) {
  const s = d.specifications ?? {};
  const c = d.clocks ?? {};
  const igpu = text(s.integratedGraphics?.model);
  const shown = clean(
    name
      .replace(/\s+\d+(\.\d+)? GHz.*$/i, "")
      .replace(/\s+\d+-Core.*$/i, "")
      .replace(/\(?OEM\/?Tray\)?|\bTray\b|\bBoxed\b/gi, ""),
  );
  add(
    "cpus",
    "opendb",
    url,
    b,
    shown,
    {
      architecture: text(d.microarchitecture),
      codename: text(d.coreFamily),
      socket: sock(d.socket),
      cores: num(d.cores?.total, 1, 256),
      threads: num(d.cores?.threads, 1, 512),
      pCores: num(d.cores?.performance, 1, 256),
      eCores: num(d.cores?.efficiency, 1, 256),
      baseClock: num(c.performance?.base, 0.4, 7),
      boostClock: num(c.performance?.boost, 0.4, 7),
      eBoost: num(c.efficiency?.boost, 0.4, 7),
      l1: text(d.cache?.l1),
      l2: num(d.cache?.l2, 0.1, 400),
      l3: num(d.cache?.l3, 0.5, 2000),
      tdp: num(s.tdp, 3, 600),
      ppt: num(s.ppt, 3, 1200),
      process: text(s.lithography),
      memoryTypes: words(s.memory?.types),
      maxMemory: num(s.memory?.maxSupport, 1, 16384),
      channels: num(s.memory?.channels, 1, 16),
      ecc: s.eccSupport === true ? true : undefined,
      igpu,
      hasIgpu: igpu
        ? true
        : s.integratedGraphics &&
            clean(s.integratedGraphics.model).toLowerCase() === "none"
          ? false
          : undefined,
      cooler:
        typeof s.includesCooler === "boolean" ? s.includesCooler : undefined,
    },
    more,
  );
}
const PLUG = {
  pcie_6_pin: "6-pin",
  pcie_8_pin: "8-pin",
  pcie_12VHPWR: "12VHPWR",
  pcie_12V_2x6: "12V-2x6",
};
const OUTS = {
  hdmi_2_1: "HDMI 2.1",
  hdmi_2_1a: "HDMI 2.1a",
  hdmi_2_1b: "HDMI 2.1b",
  hdmi_2_0: "HDMI 2.0",
  displayport_2_1: "DisplayPort 2.1",
  displayport_2_1a: "DisplayPort 2.1a",
  displayport_2_1_b: "DisplayPort 2.1b",
  displayport_1_4a: "DisplayPort 1.4a",
  dvi_d: "DVI-D",
  vga: "VGA",
};
const counted = (o, names) => {
  const l = Object.entries(names)
    .filter(([k]) => o?.[k] > 0)
    .map(([k, n]) => `${o[k]} × ${n}`);
  return l.length ? l : undefined;
};
for (const { d, url, b, name, more } of parts("GPU")) {
  const chip = clean(d.chipset).replace(/\s+\d+ ?GB$/i, "");
  add(
    "gpus",
    "opendb",
    url,
    b,
    name,
    {
      chip: text(chip),
      maker: text(d.chipset_manufacturer),
      shaders: num(d.core_count, 8, 40000),
      baseClock: num(d.core_base_clock, 100, 4000),
      boostClock: num(d.core_boost_clock, 100, 4500),
      vram: num(d.memory, 0.1, 200),
      vramType: text(d.memory_type),
      bus: num(d.memory_bus, 32, 8192),
      tdp: num(d.tdp, 5, 1000),
      length: num(d.length, 60, 500),
      slots: num(d.total_slot_width, 0.8, 5),
      cooling: text(d.cooling),
      interface: text(d.interface),
      powerPlugs: counted(d.power_connectors, PLUG),
      outputs: counted(d.video_outputs, OUTS),
      colors: colourNames(d.color),
    },
    { ...more, kind: "card" },
  );
}
const FORM = {
  ATX: "ATX",
  "Micro ATX": "Micro ATX",
  "Mini ITX": "Mini-ITX",
  "Mini-ITX": "Mini-ITX",
  EATX: "E-ATX",
  "Extended ATX": "E-ATX",
};
const form = (v) => (text(v) ? (FORM[clean(v)] ?? clean(v)) : undefined);
for (const { d, url, b, name, more } of parts("Motherboard")) {
  const m2 = (d.m2_slots ?? []).map((x) =>
    [text(x.size), text(x.interface), text(x.key) && `key ${x.key}`]
      .filter(Boolean)
      .join(", "),
  );
  const eth = (d.onboard_ethernet ?? [])
    .map((e) => text(e.speed))
    .filter(Boolean);
  const h = d.usb_headers ?? {};
  add(
    "motherboards",
    "opendb",
    url,
    b,
    name,
    {
      socket: sock(d.socket),
      chipset: text(d.chipset),
      formFactor: form(d.form_factor),
      ramType: ddr(d.memory?.ram_type),
      ramSlots: num(d.memory?.slots, 1, 32),
      maxMemory: num(d.memory?.max, 1, 16384),
      ecc: d.ecc_support === true ? true : undefined,
      pcie: words(
        (d.pcie_slots ?? []).map(
          (s) => `${s.quantity || 1} × PCIe ${s.gen} x${s.lanes}`,
        ),
      ),
      m2: m2.length ? m2 : undefined,
      m2Count: num(m2.length, 1, 12),
      sata: num(
        (d.storage_devices?.sata_6_gb_s ?? 0) +
          (d.storage_devices?.sata_3_gb_s ?? 0),
        1,
        30,
      ),
      raid: d.raid_support === true ? true : undefined,
      lan: eth.length ? eth.join(" + ") : undefined,
      wireless: text(d.wireless_networking),
      audio:
        [
          text(d.audio?.chipset),
          text(d.audio?.channels) && `${d.audio.channels} channels`,
        ]
          .filter(Boolean)
          .join(", ") || undefined,
      rear: words(d.back_panel_ports),
      usbC: num(h.usb_3_2_gen_2x2, 1, 9) ?? num(h.usb_3_2_gen_2, 1, 9),
      usb3: num(h.usb_3_2_gen_1, 1, 9),
      usb2: num(h.usb_2_0, 1, 9),
      fans: num(d.fan_headers?.case_fan, 1, 20),
      cpuPower: words(d.power_connectors?.cpu_power),
      flashback: d.bios_features?.flashback === true ? true : undefined,
      colors: colourNames(d.color),
    },
    more,
  );
}
for (const { d, url, b, name, more } of parts("RAM")) {
  const speed = num(d.speed, 200, 12000);
  const cas = num(d.cas_latency, 2, 100);
  add(
    "ram",
    "opendb",
    url,
    b,
    name,
    {
      ramType: ddr(d.ram_type),
      capacity: num(d.capacity, 0.2, 4096),
      modules: num(d.modules?.quantity, 1, 16),
      perModule: num(d.modules?.capacity_gb, 0.2, 512),
      speed,
      cas,
      latency:
        speed && cas ? calc(num((cas * 2000) / speed, 3, 40, 1)) : undefined,
      timings: text(d.timings),
      voltage: num(d.voltage, 0.8, 3),
      profiles: words(d.profile_support),
      formFactor: text(d.form_factor),
      ecc: text(d.ecc),
      registered: text(d.registered),
      height: num(d.height, 15, 80),
      heatspreader:
        typeof d.heat_spreader === "boolean" ? d.heat_spreader : undefined,
      rgb: d.rgb === true ? true : undefined,
      colors: colourNames(d.color),
    },
    more,
  );
}
for (const { d, url, b, name, more } of parts("Storage")) {
  const hdd = /hdd|hard|rpm/i.test(clean(d.storage_type));
  const rpm = /(\d{4,5}) ?RPM/i.exec(name)?.[1];
  add(
    "storage",
    "opendb",
    url,
    b,
    name,
    {
      type: d.storage_type
        ? /hybrid|sshd/i.test(d.storage_type)
          ? "Hybrid"
          : hdd
            ? "HDD"
            : "SSD"
        : undefined,
      capacity: num(d.capacity, 4, 200000),
      formFactor: text(d.form_factor),
      interface: text(d.interface),
      nvme: d.nvme === true ? true : undefined,
      rpm: rpm ? fromName(num(rpm, 3000, 16000)) : undefined,
      cache: num(d.cache, 1, 20000),
    },
    more,
  );
}
for (const { d, url, b, name, more } of parts("PSU")) {
  const c = d.connectors ?? {};
  add(
    "power-supplies",
    "opendb",
    url,
    b,
    name,
    {
      wattage: num(d.wattage, 80, 3500),
      efficiency: text(d.efficiency_rating),
      cybenetics: text(d.cybernetics_efficiency_rating)?.replace(
        /^Cybenetics /,
        "",
      ),
      noiseRating: text(d.cybernetics_noise_rating)?.replace(
        /^Cybenetics /,
        "",
      ),
      formFactor: text(d.form_factor),
      modular:
        d.modular === false || /^(no|none|false)$/i.test(d.modular)
          ? "Fixed"
          : d.modular === "Semi"
            ? "Semi-modular"
            : text(d.modular),
      length: num(d.length, 60, 400),
      fanless: d.fanless === true ? true : undefined,
      eps: num(c.eps_8_pin, 1, 9),
      pcie8: num(c.pcie_6_plus_2_pin, 1, 16),
      hpwr: num((c.pcie_12vhpwr ?? 0) + (c.pcie_12v_2x6 ?? 0), 1, 4),
      sata: num(c.sata, 1, 40),
      molex: num(c.molex_4_pin, 1, 30),
      colors: colourNames(d.color),
    },
    more,
  );
}
const mm = (d) => {
  const o = d.dimensions_mm;
  if (num(o?.width) && num(o?.height) && num(o?.depth))
    return [num(o.depth), num(o.width), num(o.height)];
  // The text form is depth x width x height, checked against the records that carry both.
  const t = /^([\d.]+) x ([\d.]+) x ([\d.]+)$/.exec(clean(d.dimensions));
  return t ? t.slice(1).map((v) => num(v, 40, 1200)) : [];
};
for (const { d, url, b, name, more } of parts("PCCase")) {
  const [depth, width, height] = mm(d);
  add(
    "cases",
    "opendb",
    url,
    b,
    name,
    {
      formFactor: text(d.form_factor),
      boards: words(d.supported_motherboard_form_factors?.map(form)),
      maxGpu: num(d.max_video_card_length, 90, 700),
      maxCooler: num(d.max_cpu_cooler_height, 20, 300),
      maxPsu: num(d.max_psu_length, 80, 500),
      psuForms: words(d.supported_power_supply_form_factors),
      slots: num(d.expansion_slots, 1, 20),
      bays35: num(d.internal_3_5_bays, 1, 40),
      bays25: num(d.internal_2_5_bays, 1, 40),
      frontUsb: words(
        d.front_usb_ports?.length
          ? d.front_usb_ports
          : String(d.front_panel_usb ?? "").split(/\s{3,}|\n/),
      ),
      side: text(d.side_panel),
      height,
      width,
      depth,
      volume: num(d.volume, 1, 400, 1),
      weight: num(d.weight, 0.4, 60),
      psuIncluded: text(d.power_supply),
      colors: colourNames(d.color),
    },
    more,
  );
}
for (const { d, url, b, name, more } of parts("CPUCooler")) {
  const sockets = words(d.cpu_sockets?.map(sock));
  add(
    "cpu-coolers",
    "opendb",
    url,
    b,
    name,
    {
      type:
        d.water_cooled === true
          ? "Liquid"
          : d.water_cooled === false
            ? "Air"
            : undefined,
      sockets,
      height: d.water_cooled ? undefined : num(d.height, 15, 220),
      radiator: num(d.radiator_size, 80, 560),
      rpmMin: num(d.min_fan_rpm, 100, 9000),
      rpmMax: num(d.max_fan_rpm, 200, 9000),
      noiseMin: num(d.min_noise_level, 3, 80),
      noiseMax: num(d.max_noise_level, 5, 90),
      fanSize: num(d.fan_size, 30, 250),
      fanCount: num(d.fan_quantity, 1, 6),
      fanless: d.fanless === true ? true : undefined,
      colors: colourNames(d.color),
    },
    more,
  );
}
for (const { d, url, b, name, more } of parts("CaseFan"))
  add(
    "case-fans",
    "opendb",
    url,
    b,
    name,
    {
      fanSize: num(d.size, 25, 400),
      quantity: num(d.quantity, 1, 12),
      airflow: num(d.max_airflow, 1, 400) ?? num(d.min_airflow, 1, 400),
      pressure: num(d.static_pressure, 0.05, 30),
      noise: num(d.max_noise_level, 2, 80) ?? num(d.min_noise_level, 2, 80),
      pwm: typeof d.pwm === "boolean" ? d.pwm : undefined,
      connector: text(d.connector),
      flow: text(d.flow_direction),
      led: text(d.led) ?? undefined,
      colors: colourNames(d.color),
    },
    more,
  );
for (const { d, url, b, name, more } of parts("Monitor")) {
  const w = num(d.resolution?.horizontalRes, 600, 16000);
  const h = num(d.resolution?.verticalRes, 400, 9000);
  const screen = num(d.screen_size, 5, 110);
  add(
    "monitors",
    "opendb",
    url,
    b,
    name,
    {
      screen,
      resolution: res(w, h),
      ppi: calc(ppi(w, h, screen)),
      aspect: text(d.aspect_ratio),
      panel: text(d.panel_type),
      refresh: num(d.refresh_rate, 24, 1100),
      response: num(d.response_time, 0.01, 60),
      sync: text(d.adaptive_sync),
      brightness: num(d.max_brightness, 50, 5000),
      hdr: text(d.hdr),
      angle: text(d.viewing_angle),
      ports: words(
        (
          String(d.connectors ?? "").match(/\d+ x .+?(?=\s*\d+ x |$)/g) ?? []
        ).map((x) => x.replace(" x ", " × ")),
      ),
      colors: colourNames(d.color),
    },
    more,
  );
}
const wire = (n, list = []) => {
  const s = `${n} ${list.join(" ")}`;
  const air = /wireless|bluetooth|2\.4 ?g(hz)?|tri-?mode|lightspeed/i.test(s);
  const cable = /\bwired\b|tri-?mode/i.test(s);
  const links = [
    /bluetooth|\bBT ?\d|tri-?mode/i.test(s) && "Bluetooth",
    /2\.4 ?g(hz)?|lightspeed|tri-?mode/i.test(s) && "2.4 GHz receiver",
    cable && "Cable",
  ].filter(Boolean);
  return {
    connection:
      air && cable
        ? "Wired and wireless"
        : air
          ? "Wireless"
          : cable
            ? "Wired"
            : undefined,
    links: links.length ? links : undefined,
  };
};
for (const { d, url, b, name, more } of parts("Headphones")) {
  const c = wire(name, d.connection_types);
  const lower = (v) =>
    v?.replace(/([- ])([A-Z])/g, (_, a, b) => a + b.toLowerCase());
  const style =
    lower(text(d.ear_cup_type)) ??
    (/in-ear|earbuds?|ear ?buds|\bbuds\b|\bIEM\b/i.test(name)
      ? "In-ear"
      : /over-ear|circumaural|around-ear|closed|open[- ]back/i.test(name)
        ? "Over-ear"
        : /on-ear|supra-aural/i.test(name)
          ? "On-ear"
          : undefined);
  const back =
    lower(text(d.headphone_type)) ??
    (/semi-?open/i.test(name)
      ? "Semi-open"
      : /open(-back)?\b/i.test(name)
        ? "Open"
        : /closed/i.test(name)
          ? "Closed"
          : undefined);
  // "Closed" and "Open" describe the cup, not whether it sits on or over the ear.
  const sure =
    d.ear_cup_type ||
    /in-ear|earbud|ear ?buds|\bbuds\b|\bIEM\b|over-ear|around-ear|circumaural|on-ear|supra/i.test(
      name,
    );
  add(
    "headphones",
    "opendb",
    url,
    b,
    name,
    {
      style: d.ear_cup_type
        ? style
        : fromName(sure ? style : back ? "Headband" : undefined),
      back: d.headphone_type ? back.replace(/-back/i, "") : fromName(back),
      connection: fromName(c.connection),
      links: fromName(c.links),
      anc: /noise[- ]cancel+ing(?! mic)|\bANC\b/i.test(name)
        ? fromName(true)
        : undefined,
      mic:
        d.has_microphone === true
          ? true
          : /headset|with (built-in )?mic/i.test(name)
            ? fromName(true)
            : undefined,
      surround: fromName(/\b([57]\.1)\b/.exec(name)?.[1]),
      impedance: num(d.impedance, 4, 1000),
      driver: num(d.driver_size, 4, 110),
      batteryHours: num(d.battery_life, 1, 500),
      weight: num(d.weight, 3, 900),
      colors: colourNames(d.color),
    },
    more,
  );
}
for (const { d, url, b, name, more } of parts("Keyboard")) {
  const c = wire(name, d.connectivity);
  const type =
    text(d.switch_type) ??
    (/mechanical|cherry ?mx|gateron|kailh|\bGX (red|blue|brown)/i.test(name)
      ? "Mechanical"
      : /membrane|rubber dome/i.test(name)
        ? "Membrane"
        : /scissor/i.test(name)
          ? "Scissor"
          : /hall effect|magnetic switch/i.test(name)
            ? "Hall effect"
            : /optical switch/i.test(name)
              ? "Optical"
              : undefined);
  const size =
    text(d.size) ??
    /\b(60|65|68|75|80|96|98)%/.exec(name)?.[0] ??
    (/tenkeyless|\bTKL\b/i.test(name)
      ? "Tenkeyless"
      : /\bmini\b/i.test(name)
        ? "Mini"
        : /full[- ]size/i.test(name)
          ? "Full Size"
          : /numeric keypad|numpad/i.test(name)
            ? "Number pad"
            : undefined);
  add(
    "keyboards",
    "opendb",
    url,
    b,
    name,
    {
      type: d.switch_type ? type : fromName(type),
      switch:
        text(d.switch) ??
        fromName(
          /\b(Cherry MX [A-Z][a-z]+( [A-Z][a-z]+)?|Gateron [A-Z][a-z]+|Kailh [A-Z][a-z]+( [A-Z][a-z]+)?)/.exec(
            name,
          )?.[1],
        ),
      size: d.size ? size : fromName(size),
      layout: text(d.layout),
      hotswap:
        typeof d.hot_swappable === "boolean"
          ? d.hot_swappable
          : /hot[- ]?swap/i.test(name)
            ? fromName(true)
            : undefined,
      connection: d.connectivity?.length
        ? c.connection
        : fromName(c.connection),
      links: d.connectivity?.length ? c.links : fromName(c.links),
      backlight: text(d.backlighting)
        ? !/none/i.test(d.backlighting)
        : /backlit|\bA?RGB\b|illuminated/i.test(name)
          ? fromName(true)
          : undefined,
      ergonomic: /ergonomic|split/i.test(name) ? fromName(true) : undefined,
      colors: colourNames(d.color),
    },
    more,
  );
}
for (const { d, url, b, name, more } of parts("Mouse")) {
  const c = wire(name, d.connectivity);
  const dpi = [
    ...name.matchAll(/(\d{1,2}[,.]?\d{3}|\d{3}|\d{1,2}K) ?(?:DPI|CPI)/gi),
  ].map((x) =>
    /k$/i.test(x[1])
      ? parseInt(x[1]) * 1000
      : Number(x[1].replace(/[,.]/g, "")),
  );
  add(
    "mice",
    "opendb",
    url,
    b,
    name,
    {
      connection: d.connectivity?.length
        ? c.connection
        : fromName(c.connection),
      links: d.connectivity?.length ? c.links : fromName(c.links),
      dpi: dpi.length
        ? fromName(num(Math.max(...dpi), 200, 60000))
        : num(d.max_dpi, 200, 60000),
      sensor: fromName(
        /trackball/i.test(name)
          ? "Trackball"
          : /laser/i.test(name)
            ? "Laser"
            : /optical/i.test(name)
              ? "Optical"
              : undefined,
      ),
      buttons: fromName(
        num(
          /(\d{1,2})[- ](?:programmable |macro )?buttons?/i.exec(name)?.[1],
          1,
          24,
        ),
      ),
      polling: fromName(
        /8K(Hz)?|8000 ?Hz/i.test(name)
          ? 8000
          : /4K(Hz)|4000 ?Hz/i.test(name)
            ? 4000
            : undefined,
      ),
      ergonomic: /ergonomic|vertical/i.test(name) ? fromName(true) : undefined,
      gaming: /gaming|esports/i.test(name) ? fromName(true) : undefined,
      weight: num(d.weight, 15, 400),
      colors: colourNames(d.color),
    },
    more,
  );
}

/* ---------- ENERGY STAR ---------- */
const ES = (id) => `https://data.energystar.gov/d/${id}`;
const market = (x) => words(x.markets);
const model = (x) => {
  const m = text(x.model_name);
  const n = clean(x.model_number).split(/[,;]/)[0].replace(/[*#]+/g, "").trim();
  const plain =
    !m ||
    /^(lcd |led )?(monitor|display|tv|television|notebook|computer|desktop|printer|flat panel|interactive flat panel|dc electric vehicle supply equipment)s?$/i.test(
      m,
    );
  return clean(
    (plain ? n : m)
      .replace(/\(?ENERGY STAR\)?/gi, "")
      .replace(/[*#]{2,}/g, "")
      .replace(/[™®]/g, ""),
  );
};
const certified = (x) => ({
  released: day(x.date_available_on_market),
  year: num(String(x.date_available_on_market ?? "").slice(0, 4), 2000, 2027),
  mpn: words(x.model_number)
    ?.map((m) => m.replace(/[*#]+/g, ""))
    .filter((m) => m.length > 2 && m.length < 40)
    .slice(0, 4),
  es: true,
});
const cpuName = (x) => {
  const maker = text(x.processor_brand);
  const n = text(x.processor_name)
    ?.replace(/[™®]|\((r|tm)\)/gi, "")
    .replace(/^(Intel|AMD|Qualcomm|Apple|MediaTek) /i, "");
  return maker && n ? clean(`${maker} ${n}`) : (n ?? undefined);
};
for (const x of json("es_comp.json")) {
  const portable = /notebook|slate|mobile/i.test(x.type);
  const tablet = /slate/i.test(x.type);
  const c = tablet && !cpuName(x) ? null : portable ? "laptops" : "desktops";
  if (!c) {
    bump((report.held.laptops ??= {}), "no processor");
    continue;
  }
  const diag = num(x.integrated_display_diagonal_screen_size_in, 5, 60);
  add(
    c,
    "energystar",
    ES("rxdj-2c88"),
    x.brand_name,
    model(x),
    {
      type:
        {
          Notebook: "Laptop",
          "Slate/Tablet": "Tablet PC",
          "Two-In-One Notebook": "2-in-1",
          "Integrated Desktop": "All-in-one",
          "Ruggedized Notebook": "Rugged laptop",
          "Integrated Thin Client": "Thin client",
        }[x.type] ??
        clean(x.type)
          .replace("Mobile Workstation", "Mobile workstation")
          .replace("Thin Client", "Thin client"),
      processor: cpuName(x),
      processorBrand: text(x.processor_brand),
      cores: num(x.physical_cpu_cores_count, 1, 256),
      baseClock: num(x.cpu_base_clock_speed_ghz, 0.3, 7),
      boostClock: num(x.cpu_maximum_clock_speed_ghz, 0.5, 7),
      npu: yes(x.installed_npu),
      ram: num(x.system_memory_ram_gb, 1, 4096),
      drive: text(x.storage_technology),
      graphics: undefined,
      workstation: yes(x.product_marketed_as_a_workstation),
      screen: diag,
      idle: num(x.short_idle_watts, 0.1, 500),
      sleep: num(x.sleep_mode_watts, 0.01, 50),
      annual: num(x.tec_of_model_kwh, 1, 2000),
      os: text(x.operating_system_name),
      markets: market(x),
      ...(c === "laptops" && {
        megapixels: num(x.integrated_display_resolution_megapixels, 0.5, 20),
        touch: yes(x.touch_screen),
        batteryWh: num(x.total_battery_capacity_watt_hours, 10, 200),
        charger: num(x.external_power_supply_rated_power_w, 10, 500),
        ethernet: text(x.ethernet_capability),
      }),
    },
    certified(x),
  );
}
const PORT = { Display: "DisplayPort", RJ45: "Ethernet", Other: undefined };
const pixels = (v) => {
  const m = /(\d{3,5}) ?x ?(\d{3,5})/i.exec(clean(v));
  return m ? [Number(m[1]), Number(m[2])] : [];
};
for (const x of json("es_disp.json")) {
  const [w, h] = pixels(x.native_resolution_pixels);
  const screen = num(x.screen_size_inches, 5, 200);
  add(
    x.display_type === "Monitor" ? "monitors" : "commercial-displays",
    "energystar",
    ES("qbg3-d468"),
    x.brand_name,
    model(x),
    {
      screen,
      resolution: res(w, h),
      ppi: calc(ppi(w, h, screen)),
      panel: text(x.panel_type)
        ?.replace(/^IPS LCD$/, "IPS")
        .replace("-", " "),
      brightness: num(x.maximum_luminance_candelas, 50, 8000),
      contrast: num(x.display_contrast_ratio_at, 100, 5e6),
      hdr: /^(none|no)$/i.test(clean(x.high_dynamic_range_hdr))
        ? undefined
        : text(x.high_dynamic_range_hdr),
      gamut: words(x.color_spaces_supported),
      ports: words(x.signal_or_data_interfaces)
        ?.map((p) => (p in PORT ? PORT[p] : p))
        .filter(Boolean),
      usbcPower: yes(x.usb_c_with_power_delivery),
      power: num(x.on_mode_power_watts, 1, 3000, 1),
      sleep: num(x.sleep_mode_power_watts, 0.01, 60),
    },
    certified(x),
  );
}
for (const x of json("es_tv.json")) {
  const w = num(x.native_horizontal_resolution_pixels, 400, 16000);
  const h = num(x.native_vertical_resolution_pixels, 400, 16000);
  const screen = num(x.diagonal_viewable_screen_size_inches, 10, 200, 1);
  add(
    "televisions",
    "energystar",
    ES("pd96-rr3d"),
    x.brand_name,
    model(x),
    {
      screen,
      resolution: res(w, h),
      panel: text(x.display_type),
      backlight: text(x.backlight_technology_type),
      ppi: calc(ppi(w, h, screen)),
      ports: words(x.physical_data_ports_available)?.map((p) =>
        p.replace("Universal Serial Bus (USB)", "USB"),
      ),
      wireless: words(x.low_power_wireless_technologies_supported),
      features: words(x.features),
      power: num(x.power_consumption_in_on_mode_watts, 1, 2000, 1),
      annual: num(x.reported_annual_energy_consumption_kwh, 1, 4000, 0),
      sleep: num(
        x.power_consumption_in_standby_mode_when_network_connected_watts,
        0.01,
        30,
      ),
      markets: market(x),
    },
    certified(x),
  );
}
for (const x of json("es_img.json")) {
  const scan = /scanner/i.test(x.product_type);
  if (!scan && !/printer|multifunction/i.test(x.product_type)) {
    bump((report.held.printers ??= {}), "other machine");
    continue;
  }
  add(
    scan ? "scanners" : "printers",
    "energystar",
    ES("t2v6-g4nf"),
    x.brand_name,
    model(x),
    {
      type: scan
        ? "Scanner"
        : /multi/i.test(x.product_type)
          ? "All-in-one"
          : "Printer",
      technology: scan
        ? undefined
        : text(x.marking_technology)
            ?.replace(/ \([A-Z]+\)$/, "")
            .replace("Electro-photographic", "Laser or LED")
            .replace("Ink Jet", "Inkjet"),
      colour: /color/i.test(x.color_capability)
        ? "Colour"
        : /mono/i.test(x.color_capability)
          ? "Black only"
          : undefined,
      speed: num(x.monochrome_product_speed_ipm_or_mppm, 1, 1000),
      paper: text(x.size_format),
      duplex: yes(x.automatic_duplex_output_capable),
      professional: yes(x.professional_imaging_product),
      sleep: num(x.power_in_sleep_w, 0.01, 200),
      standby: num(x.power_in_standby_w, 0.01, 200),
      sleepDelay: num(x.default_delay_time_to_sleep_minutes, 0.1, 300),
      markets: market(x),
    },
    certified(x),
  );
}
for (const x of json("es_ups.json")) {
  const pct = (v) => {
    const n = num(v, 0.2, 100, 4);
    return n === undefined ? undefined : num(n <= 1 ? n * 100 : n, 20, 100, 1);
  };
  const e = (k) =>
    pct(
      x[`efficiency_at_${k}_load_min_config_lowest_dependency_ac`] ??
        x[`efficiency_at_${k}_load_min_config_lowest_dependency_dc`],
    );
  add(
    "ups-systems",
    "energystar",
    ES("ifxy-2uty"),
    x.brand_name,
    model(x),
    {
      watts: num(x.active_output_power_rating_minimum_configuration_w, 50, 5e6),
      va: num(x.apparent_output_power_rating_minimum_configuration_va, 50, 5e6),
      topology: text(x.topology_ac)?.replace(/ \(V[A-Z]+\)$/, ""),
      voltage: text(x.rated_output_voltage_v),
      eff100: e(100),
      eff50: e(50),
      eff25: e(25),
      run100: num(x.energy_storage_system_runtime_at_100_load_min, 0.2, 3000),
      run50: num(x.energy_storage_system_runtime_at_50_load_min, 0.2, 3000),
      chemistry: text(x.energy_storage_system_technology),
      warranty: num(x.energy_storage_system_warranty_yr, 0.5, 20),
      rack: yes(x.rack_mountable),
      height: num(x.height_mm, 30, 4000),
      width: num(x.width_mm, 30, 6000),
      depth: num(x.depth_mm, 30, 4000),
      markets: market(x),
    },
    certified(x),
  );
}
for (const [file, id] of [
  ["es_ev.json", "5jwe-c8xm"],
  ["es_evdc.json", "t3a6-mkxz"],
])
  for (const x of json(file)) {
    const dc = file === "es_evdc.json";
    const kw = String(x.maximum_available_output ?? "").match(
      /([\d.]+) ?kW/i,
    )?.[1];
    add(
      "ev-chargers",
      "energystar",
      ES(id),
      x.brand_name,
      model(x),
      {
        type: dc ? "DC fast charger" : text(x.product_type),
        amps: num(x.max_nameplate_output_current_a, 5, 1000),
        kw: num(
          x.maximum_output_power_kw ?? kw ?? x.maximum_available_output,
          0.5,
          1500,
        ),
        voltage: text(
          x.input_voltage_v ?? x.rated_input_voltage_ac_input,
        )?.replace(/\.0+\b/g, ""),
        outputs: num(x.number_of_outputs, 1, 20),
        plug: text(x.connector_type),
        cable: num(x.output_cord_length_ft, 3, 100),
        network:
          x.network_capability === undefined
            ? undefined
            : !/^(no|none)/i.test(x.network_capability),
        features: words(x.auxiliary_product_features ?? x.product_features),
        idle: num(
          x.no_vehicle_mode_input_power_w ??
            x.no_vehicle_mode_input_power_ac_input,
          0.05,
          2000,
        ),
        markets: market(x),
      },
      certified(x),
    );
  }
for (const x of json("es_srv.json")) {
  const tail = "typical_or_single_configuration";
  const cpu = [
    text(x[`processor_brand_${tail}`]),
    text(x[`processor_model_name_${tail}`]),
  ]
    .filter(Boolean)
    .join(" ");
  add(
    "servers",
    "energystar",
    ES("qifb-fcj2"),
    x.brand_name,
    model(x),
    {
      type: text(x.product_form_factor),
      sockets: num(x.product_processor_socket_count, 1, 16),
      processor:
        clean(
          cpu.replace(/\((R|TM)\)|[®™]/gi, "").replace(/^(\w+) \1\b/i, "$1"),
        ) || undefined,
      cores: num(x[`cores_per_processor_${tail}`], 1, 512),
      dimms: num(x.available_dimm_slots, 1, 200),
      maxMemory: num(x.maximum_memory_capacity, 1, 1e6),
      ram: num(
        x.installed_memory_for_typical_or_single_configuration_gb,
        1,
        1e5,
      ),
      ecc: text(x.error_correcting_code),
      idle: num(
        x[`idle_power_watts_${tail}`] ??
          x.idle_power_typical_or_single_configuration_w,
        5,
        5000,
      ),
      systems: words(x.operating_systems_supported),
      markets: market(x),
    },
    certified(x),
  );
}

/* ---------- Phones, tablets and watches ---------- */
const mah = (b) => num(b?.capacity, 100, 30000);
const largest = (v, unit = "GB") => {
  const m = [
    ...clean(v).matchAll(/([\d.]+(?:\/[\d.]+)*) ?(TB|GB|MB)/gi),
  ].flatMap((x) =>
    x[1]
      .split("/")
      .map(
        (n) =>
          Number(n) * { TB: 1024, GB: 1, MB: 1 / 1024 }[x[2].toUpperCase()],
      ),
  );
  return m.length && unit ? num(Math.max(...m), 0.01, 4096, 2) : undefined;
};
const flat = (v) => v && typeof v === "object" && !Array.isArray(v);
const devices = new Map();
const deviceKey = (b, n) =>
  key(named(brand(b) ?? "", n)).replace(/(5g|4g|lte)$/, "");
for (const f of readdirSync(join(CACHE, "lw/_data/devices"))
  .filter((x) => x.endsWith(".yml"))
  .sort()) {
  const d = parse(readFileSync(join(CACHE, "lw/_data/devices", f), "utf8"));
  const c = /^phone|foldable/.test(d.type)
    ? "smartphones"
    : d.type === "tablet"
      ? "tablets"
      : null;
  if (!c) continue;
  const s = flat(d.screen) ? d.screen : {};
  const [w, h] = pixels(s.resolution);
  const dims = flat(d.dimensions) ? d.dimensions : {};
  const has = (re) =>
    Array.isArray(d.peripherals)
      ? d.peripherals.some((p) => re.test(p))
      : false;
  const cams = Array.isArray(d.cameras)
    ? d.cameras.map((x) => clean(x?.info)).filter((x) => /\d/.test(x))
    : [];
  const front = cams.find((x) => /front/i.test(x));
  const mp = (x) => num(/([\d.]+) ?MP/i.exec(x ?? "")?.[1], 0.1, 400);
  const mains = cams.filter((x) => !/front/i.test(x));
  // A record that covers several models, such as "Mi 9T / Redmi K20", keeps its first name and lists the rest.
  const names = clean(d.name).split(" / ");
  const date = Array.isArray(d.release)
    ? Object.values(d.release[0] ?? {})[0]
    : d.release;
  const iso = /^\d{4}(-\d{2}(-\d{2})?)?/.exec(
    date instanceof Date ? date.toISOString().slice(0, 10) : String(date ?? ""),
  )?.[0];
  const p = add(
    c,
    "lineage",
    `https://wiki.lineageos.org/devices/${d.codename}/`,
    d.vendor,
    names[0],
    {
      screen: num(s.size, 1, 20),
      panel: text(s.technology),
      resolution: w
        ? `${h} × ${w}`.replace(/^(\d+) × (\d+)$/, (_, a, b2) =>
            res(Number(a), Number(b2)),
          )
        : undefined,
      ppi: calc(ppi(w, h, num(s.size, 1, 20))),
      refresh: num(s.refresh_rate, 20, 300),
      chipset: text(typeof d.soc === "string" ? d.soc : undefined),
      cpu: text(
        typeof d.cpu === "string"
          ? `${d.cpu_cores ? `${d.cpu_cores} × ` : ""}${d.cpu}`
          : undefined,
      ),
      cpuClock: text(typeof d.cpu_freq === "string" ? d.cpu_freq : undefined),
      gpu: text(typeof d.gpu === "string" ? d.gpu : undefined),
      ram:
        typeof d.ram === "string"
          ? { v: largest(d.ram), was: d.ram }
          : undefined,
      storage:
        typeof d.storage === "string"
          ? { v: largest(d.storage), was: d.storage }
          : undefined,
      sd: flat(d.sdcard) ? true : undefined,
      mainCamera: mp(mains[0]),
      frontCamera: mp(front),
      cameras: cams.length ? cams : undefined,
      battery: flat(d.battery) ? mah(d.battery) : undefined,
      removable:
        flat(d.battery) && typeof d.battery.removable === "boolean"
          ? d.battery.removable
          : undefined,
      wirelessCharging: has(/wireless charg|qi charg/i) || undefined,
      network: words(d.network),
      fiveG: Array.isArray(d.network)
        ? d.network.some((n) => /5G/.test(n))
        : undefined,
      wifi: text(typeof d.wifi === "string" ? d.wifi : undefined),
      bluetooth: text(d.bluetooth?.spec),
      nfc: Array.isArray(d.peripherals) ? has(/^NFC/i) || undefined : undefined,
      esim: has(/^eSIM/i) || undefined,
      height: num(dims.height, 30, 400),
      width: num(dims.width, 30, 300),
      depth: num(dims.depth, 3, 40),
      weight: num(d.weight, 50, 1500),
      fingerprint: has(/fingerprint/i) || undefined,
      sensors: words(d.peripherals),
      os: fromName(undefined),
    },
    {
      year: num(iso?.slice(0, 4), 2005, 2027),
      released: iso,
      also: names.slice(1),
      mpn: (Array.isArray(d.models) ? d.models : []).map(clean).slice(0, 5),
    },
  );
  if (!p) continue;
  const k = `${c}/${deviceKey(d.vendor, names[0])}`;
  const old = devices.get(k);
  if (old) {
    absorb(old, p);
    all.splice(all.indexOf(p), 1);
  } else
    for (const n of names) devices.set(`${c}/${deviceKey(d.vendor, n)}`, p);
}
const first = (...v) => v.map(day).filter(Boolean).sort()[0];
const isoDate = (v) =>
  v?.endsWith("-01-01")
    ? v.slice(0, 4)
    : v?.endsWith("-01")
      ? v.slice(0, 7)
      : v;
for (const [file, c] of [
  ["wd_phone.json", "smartphones"],
  ["wd_tablet.json", "tablets"],
  ["wd_watch.json", "smartwatches"],
])
  for (const x of json(file)) {
    const maker =
      (x.brand || x.maker || "").split("|")[0] ||
      (/^(iPhone|iPad|Apple)/.test(x.iLabel)
        ? "Apple"
        : /^Pixel|^Nexus/.test(x.iLabel)
          ? "Google"
          : /^Samsung/.test(x.iLabel)
            ? "Samsung"
            : "");
    const date = isoDate(first(x.mkt, x.pub, x.ann, x.inc));
    const p = add(
      c,
      "wikidata",
      x.i.replace("http:", "https:"),
      maker,
      x.iLabel,
      {
        chipset: text(x.cpun?.replace(/\|/g, ", ")),
        height: num(Number(x.hei) * 1000, 20, 400, 1),
        width: num(Number(x.wid) * 1000, 15, 300, 1),
        depth: num(Number(x.thi) * 1000, 3, 40, 1),
        weight: num(Number(x.massg) * 1000, 15, 1500, 0),
        os: text(x.osn?.split("|")[0]),
        connector: text(
          x.conn
            ?.split("|")
            .filter((n) => /usb|lightning|jack/i.test(n))
            .join(", "),
        ),
      },
      {
        year: num(date?.slice(0, 4), 1994, 2027),
        released: date,
        image: x.image,
        wd: x.i,
        before: x.before,
        after: x.after,
        series: text(x.series?.split("|")[0]),
      },
    );
    if (!p) continue;
    const old = devices.get(`${c}/${deviceKey(maker, x.iLabel)}`);
    if (old) {
      absorb(old, p);
      all.splice(all.indexOf(p), 1);
    } else devices.set(`${c}/${deviceKey(maker, x.iLabel)}`, p);
  }

/* ---------- Cameras and lenses ---------- */
const xml = (s) =>
  clean(
    s
      .replace(/&amp;/g, "&")
      .replace(/&quot;/g, '"')
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">"),
  );
const tag = (s, t2) => {
  const m = new RegExp(`<${t2}(?: lang="en")?>([^<]*)</${t2}>`).exec(s);
  return m ? xml(m[1]) : undefined;
};
const pick = (s, t2) => {
  const en = new RegExp(`<${t2} lang="en">([^<]*)</${t2}>`).exec(s);
  return en ? xml(en[1]) : tag(s, t2);
};
const SENSOR = (c) =>
  c >= 0.76 && c <= 0.82
    ? "Medium format, 44 × 33 mm"
    : c >= 0.98 && c <= 1.04
      ? "Full frame"
      : c >= 1.25 && c <= 1.35
        ? "APS-H"
        : c >= 1.45 && c <= 1.72
          ? "APS-C"
          : c >= 1.8 && c <= 2.05
            ? "Four Thirds"
            : c >= 2.6 && c <= 2.8
              ? "1-inch type"
              : c > 2.8
                ? "Compact sensor"
                : undefined;
const cams = new Map();
for (const f of readdirSync(join(CACHE, "lf/data/db"))
  .filter((x) => x.endsWith(".xml"))
  .sort()) {
  const s = readFileSync(join(CACHE, "lf/data/db", f), "utf8").replace(
    /<!--[\s\S]*?-->/g,
    "",
  );
  const url = `https://github.com/lensfun/lensfun/blob/master/data/db/${f}`;
  for (const [, c] of s.matchAll(/<camera>([\s\S]*?)<\/camera>/g)) {
    const mount = tag(c, "mount");
    const crop = num(tag(c, "cropfactor"), 0.3, 12, 2);
    const fixed = /^[a-z]/.test(mount ?? "");
    const maker = pick(c, "maker");
    const p = add(
      "cameras",
      "lensfun",
      url,
      maker,
      pick(c, "model"),
      {
        crop,
        sensor: calc(crop && SENSOR(crop)),
        mount: fixed ? undefined : text(mount),
        interchangeable: calc(!fixed),
      },
      {},
    );
    if (!p) continue;
    const k = key(p.name);
    if (cams.has(k)) {
      absorb(cams.get(k), p);
      all.splice(all.indexOf(p), 1);
    } else cams.set(k, p);
  }
  for (const [, l] of s.matchAll(/<lens>([\s\S]*?)<\/lens>/g)) {
    const name = pick(l, "model");
    const mounts = [
      ...new Set(
        [...l.matchAll(/<mount>([^<]*)<\/mount>/g)].map((m) => xml(m[1])),
      ),
    ];
    if (
      !name ||
      mounts.every((m) => /^[a-z]/.test(m)) ||
      /fixed lens|standard/i.test(name)
    ) {
      bump((report.held.lenses ??= {}), "built into a camera");
      continue;
    }
    const fl = /(\d+(?:\.\d+)?)(?: ?[-–] ?(\d+(?:\.\d+)?))? ?mm/i.exec(name);
    const ap =
      /(?:f\/?|1:|F)(\d+(?:\.\d+)?)(?: ?[-–] ?(\d+(?:\.\d+)?))?/.exec(name) ??
      /\b(\d\.\d)(?:-(\d\.\d))?\b(?! ?mm)/.exec(name);
    const lo = num(fl?.[1], 1, 3000);
    const hi = num(fl?.[2] ?? fl?.[1], 1, 3000);
    const crop = num(tag(l, "cropfactor"), 0.3, 12, 2);
    const eq =
      lo && crop
        ? lo === hi
          ? `${Math.round(lo * crop)} mm`
          : `${Math.round(lo * crop)}–${Math.round(hi * crop)} mm`
        : undefined;
    const fast = num(ap?.[1], 0.7, 32);
    add("lenses", "lensfun", url, pick(l, "maker"), name, {
      mount: mounts.filter((m) => !/^[a-z]/.test(m)),
      type: fromName(
        lo &&
          (/fish-?eye/i.test(name) ? "Fisheye" : lo === hi ? "Prime" : "Zoom"),
      ),
      focal: fromName(lo && (lo === hi ? `${lo} mm` : `${lo}–${hi} mm`)),
      focalMin: fromName(lo),
      focalMax: fromName(hi),
      aperture: fromName(fast && `f/${fast}${ap[2] ? `–${ap[2]}` : ""}`),
      fast: fromName(fast),
      crop,
      equivalent: calc(eq),
      stabilised: /\b(OIS|OSS|IS|VR|VC|OS|O\.I\.S)\b/.test(name)
        ? fromName(true)
        : undefined,
      macro: /macro|micro(?! four)/i.test(name) ? fromName(true) : undefined,
    });
  }
}
for (const x of json("wd_camera.json")) {
  const maker = (x.brand || x.maker || "").split("|")[0];
  if (!maker) continue;
  const p = cams.get(key(named(brand(maker) ?? "", x.iLabel)));
  if (!p) continue;
  const date = isoDate(first(x.mkt, x.pub, x.ann, x.inc));
  absorb(p, {
    category: "cameras",
    sources: [{ id: "wikidata", url: x.i.replace("http:", "https:") }],
    year: num(date?.slice(0, 4), 1994, 2027),
    released: date,
    image: x.image,
    wd: x.i,
    before: x.before,
    after: x.after,
    specs: Object.fromEntries(
      Object.entries({
        weight: num(Number(x.massg) * 1000, 40, 4000, 0),
        height: num(Number(x.hei) * 1000, 20, 300, 1),
        width: num(Number(x.wid) * 1000, 20, 300, 1),
        depth: num(Number(x.thi) * 1000, 5, 300, 1),
      })
        .filter(([, v]) => v !== undefined)
        .map(([k, v]) => [k, [v, 0]]),
    ),
  });
}

/* ---------- Records typed by staff from an official page: data/tech/manual/*.json ---------- */
const MANUAL = "data/tech/manual";
if (existsSync(MANUAL))
  for (const f of readdirSync(MANUAL)
    .filter((x) => x.endsWith(".json"))
    .sort())
    for (const x of JSON.parse(readFileSync(join(MANUAL, f), "utf8"))) {
      if (!/^https:\/\//.test(x.source ?? ""))
        throw Error(`${f}: ${x.name} has no official source`);
      add(x.category, "official", x.source, x.brand, x.name, x.specs, {
        year: x.year,
        released: x.released,
        mpn: x.mpn,
        official: x.source,
      });
    }

/* ---------- Same product, one record ---------- */
const groups = new Map();
const core = (p) =>
  JSON.stringify(
    Object.keys(p.specs)
      .filter(
        (k) =>
          !["colors", "weight", "rgb", "heatspreader", "height"].includes(k),
      )
      .sort()
      .map((k) => [k, p.specs[k][0]]),
  );
let list = [];
// ENERGY STAR and OpenDB describe some of the same monitors. Exact model numbers join them.
const byModel = new Map();
for (const p of all)
  if (p.category === "monitors" && !p.es)
    for (const m of [...(p.mpn ?? []), p.name.split(" ")[1] ?? ""])
      if (m.length > 4) byModel.set(`${p.brand}|${key(m)}`, p);
for (const p of all) {
  if (p.category === "monitors" && p.es) {
    const hit = [...(p.mpn ?? []), p.name.slice(p.brand.length + 1)]
      .map((m) => byModel.get(`${p.brand}|${key(m)}`))
      .find(Boolean);
    if (
      hit &&
      Math.abs((hit.specs.screen?.[0] ?? 0) - (p.specs.screen?.[0] ?? 0)) < 1
    ) {
      absorb(hit, p);
      continue;
    }
  }
  list.push(p);
}
for (const p of list) {
  const id = `${p.category}|${p.brand}|${key(colourless(p.name))}`;
  const g = groups.get(id);
  if (!g) groups.set(id, [p]);
  else g.push(p);
}
list = [];
for (const g of groups.values()) {
  const kinds = new Map();
  for (const p of g) {
    const c = core(p);
    const lead =
      kinds.get(c) ??
      (["laptops", "desktops", "monitors", "printers", "servers"].includes(
        p.category,
      )
        ? undefined
        : [...kinds.values()][0]);
    if (!lead) {
      kinds.set(c, p);
      continue;
    }
    const names = new Set([...(lead.variants ?? [lead.name]), p.name]);
    if (names.size > 1) lead.variants = [...names].sort();
    lead.mpn = [...new Set([...(lead.mpn ?? []), ...(p.mpn ?? [])])].slice(
      0,
      12,
    );
    const tones = [
      ...new Set([
        ...(lead.specs.colors?.[0] ?? []),
        ...(p.specs.colors?.[0] ?? []),
      ]),
    ];
    if (tones.length) lead.specs.colors = [tones, lead.specs.colors?.[1] ?? 0];
    absorb(lead, {
      ...p,
      sources: p.sources
        .slice(0, 1)
        .filter((s) => lead.sources.every((x) => x.id !== s.id)).length
        ? p.sources
        : lead.sources,
      specs: Object.fromEntries(
        Object.entries(p.specs).filter(
          ([, f]) => lead.sources[f[1]]?.id === p.sources[f[1]]?.id,
        ),
      ),
    });
  }
  for (const p of kinds.values()) {
    if (p.variants) p.name = colourless(p.name);
    // Several tested configurations of one model are told apart by what was tested.
    if (kinds.size > 1 && ["laptops", "desktops"].includes(p.category)) {
      const bits = [
        p.specs.processor?.[0]?.replace(/^(Intel|AMD|Qualcomm|Apple) /, ""),
        p.specs.ram && `${p.specs.ram[0]} GB`,
      ].filter(Boolean);
      if (bits.length) p.name = `${p.name} (${bits.join(", ")})`;
    }
    list.push(p);
  }
}

const byPart = new Map();
list = list.filter((p) => {
  if (!p.mpn?.length || p.es) return true;
  const id = `${p.category}|${p.brand}|${core(p)}`;
  const same = p.mpn.map((m) => byPart.get(`${id}|${key(m)}`)).find(Boolean);
  if (same) {
    same.variants = [...new Set([...(same.variants ?? [same.name]), p.name])];
    bump(report.merged, p.category);
    return false;
  }
  for (const m of p.mpn) byPart.set(`${id}|${key(m)}`, p);
  return true;
});

/* ---------- Benchmarks ---------- */
const VERSION = "4.5";
const MIN_SAMPLES = 5;
const results = json("blender_agg.json")
  .filter((b) => b.v === VERSION && b.c >= MIN_SAMPLES)
  .filter(
    (b) => !/-\d+[QC]$|Graphics Device$/.test(b.n ?? b.name ?? b.d ?? ""),
  );
const cpuBench = new Map();
for (const b of results.filter((x) => x.t === "CPU").sort((a, c) => c.c - a.c))
  if (!cpuBench.has(cpuKey(b.n))) cpuBench.set(cpuKey(b.n), b);
/** Fastest supported backend per chip, which is what a buyer would use. */
const gpuBench = new Map();
for (const b of results.filter((x) => x.t !== "CPU")) {
  const k = gpuKey(b.n);
  const old = gpuBench.get(k);
  if (!k || (old && old.m >= b.m)) continue;
  gpuBench.set(k, b);
}
const bench = (b, id) => ({
  id,
  median: b.m,
  low: b.lo,
  high: b.hi,
  samples: b.c,
  ...(b.t !== "CPU" && {
    api:
      b.t === "OPTIX"
        ? "OptiX"
        : b.t === "ONEAPI"
          ? "oneAPI"
          : b.t === "METAL"
            ? "Metal"
            : b.t,
  }),
});
for (const p of list.filter((x) => x.category === "cpus")) {
  const b = cpuBench.get(cpuKey(p.name));
  if (b) p.bench = [bench(b, `blender-${VERSION}-cpu`)];
}

/* ---------- GPU chips from their cards ---------- */
const mode = (v) => {
  const c = new Map();
  for (const x of v) c.set(x, (c.get(x) ?? 0) + 1);
  const [best] = [...c].sort((a, b) => b[1] - a[1]);
  return best && best[1] >= v.length * 0.4 ? best[0] : undefined;
};
const byChip = new Map();
for (const p of list.filter(
  (x) => x.category === "gpus" && x.specs.chip && x.specs.vram,
)) {
  const k = `${p.specs.chip[0]}|${p.specs.vram[0]}`;
  byChip.set(k, [...(byChip.get(k) ?? []), p]);
}
const sizes = new Map();
for (const [k, cards] of byChip)
  if (cards.length > 1)
    sizes.set(k.split("|")[0], (sizes.get(k.split("|")[0]) ?? 0) + 1);
for (const [k, cards] of byChip) {
  const [chip, vram] = k.split("|");
  if (cards.length < 2) continue;
  const maker = cards[0].specs.maker?.[0] ?? "NVIDIA";
  const common = (f) =>
    calc(
      mode(cards.map((p) => p.specs[f]?.[0]).filter((v) => v !== undefined)),
    );
  // The reference value is the lowest one that several cards share. A single low
  // value is usually a typing error in the source, so it does not count.
  const low = (f) => {
    const v = cards
      .map((p) => p.specs[f]?.[0])
      .filter((x) => typeof x === "number")
      .sort((a, b) => a - b);
    const enough = Math.max(2, v.length * 0.1);
    const found = v.find((x) => v.filter((y) => y === x).length >= enough);
    return calc(found ?? v[Math.floor((v.length - 1) / 2)]);
  };
  // A card far away from its own chip is an error too.
  const usual = low("tdp")?.[0];
  if (usual && cards.length >= 4)
    for (const c of cards)
      if (
        c.specs.tdp &&
        (c.specs.tdp[0] < usual * 0.75 || c.specs.tdp[0] > usual * 1.5)
      )
        delete c.specs.tdp;
  const p = add(
    "gpus",
    "derived",
    undefined,
    maker,
    (sizes.get(chip) ?? 0) > 1 ? `${chip} ${vram} GB` : chip,
    {
      chip: calc(chip),
      maker: calc(maker),
      vram: calc(Number(vram)),
      vramType: common("vramType"),
      shaders: common("shaders"),
      bus: common("bus"),
      baseClock: low("baseClock"),
      boostClock: low("boostClock"),
      tdp: low("tdp"),
      interface: common("interface"),
      boards: calc(cards.length),
    },
    { kind: "chip", year: mode(cards.map((c) => c.year).filter(Boolean)) },
  );
  p.sources = [
    { id: "derived", url: "/tech/about/data-sources" },
    { id: "opendb" },
  ];
  const b = gpuBench.get(gpuKey(chip));
  if (b) p.bench = [bench(b, `blender-${VERSION}-gpu`)];
  list.push(p);
  for (const c of cards) c.chipName = p;
}

/* ---------- Photos ---------- */
const OPEN = /^(cc0|public domain|cc by(-sa)? [1-4]\.[05]( [a-z]{2})?)$/i;
const files = new Map(
  maybe("commons.json").flatMap((x) =>
    x.imageinfo
      ? [[x.title.replace(/^File:/, "").replace(/_/g, " "), x.imageinfo[0]]]
      : [],
  ),
);
const plain = (s) =>
  clean(
    String(s ?? "")
      .replace(/<[^>]*>/g, " ")
      .replace(/&amp;/g, "&")
      .replace(/&[a-z]+;/g, " "),
  );
const wanted = [];
/** Width and height of the photos that photos.mjs has converted, by slug. */
const shown = existsSync(join(CACHE, "photo-sizes.json"))
  ? json("photo-sizes.json")
  : {};
for (const p of list) {
  if (!p.image) continue;
  const info = files.get(
    decodeURIComponent(p.image.split("FilePath/")[1]).replace(/_/g, " "),
  );
  const meta = info?.extmetadata;
  const license = plain(meta?.LicenseShortName?.value);
  if (
    !info ||
    !OPEN.test(license) ||
    !/^image\/(jpeg|png|webp|tiff)$/.test(info.mime)
  )
    continue;
  p.shot = {
    info,
    license,
    author: plain(meta.Artist?.value).slice(0, 90) || "Unknown author",
  };
}

/* ---------- Quality gate, slugs, scores ---------- */
const slugs = new Set();
const ready = new Map(TECH_CATEGORIES.map((c) => [c.slug, []]));
const LISTING = new Set([
  "markets",
  "colors",
  "boards",
  "links",
  "ppi",
  "equivalent",
]);
list.sort(
  (a, b) =>
    a.name.localeCompare(b.name, "en") ||
    Object.keys(b.specs).length - Object.keys(a.specs).length ||
    core(a).localeCompare(core(b)),
);
for (const p of list) {
  const c = categories.get(p.category);
  const hold = (why) => bump((report.held[p.category] ??= {}), why);
  const known = Object.keys(p.specs).filter((k) => !LISTING.has(k));
  const missing = c.need.find((k) => !p.specs[k]);
  if (missing) {
    hold(`no ${missing}`);
    continue;
  }
  if (known.length < c.min) {
    hold(`fewer than ${c.min} facts`);
    continue;
  }
  const rest = key(p.name.slice(p.brand.length));
  if (
    /^(scanner|printer|monitor|display|tv|laptop|notebook|desktop|computer|headphones|headset|keyboard|mouse|ups|charger|server)?$/.test(
      rest,
    )
  ) {
    hold("unusable name");
    continue;
  }
  if (
    /[\u4e00-\u9fff\u0400-\u04ff]/.test(p.name) ||
    p.name.length < 4 ||
    key(p.name) === key(p.brand)
  ) {
    hold("unusable name");
    continue;
  }
  const s = p.specs;
  if (s.cores && s.threads && s.threads[0] < s.cores[0]) {
    hold("impossible core count");
    continue;
  }
  if (s.focalMin && s.focalMax && s.focalMax[0] < s.focalMin[0]) {
    hold("impossible focal length");
    continue;
  }
  if (s.baseClock && s.boostClock && s.boostClock[0] <= s.baseClock[0])
    delete s.boostClock;
  let slug = slugify(p.name);
  if (slugs.has(slug))
    slug = `${slug}-${slugify(p.mpn?.[0] ?? "")}`.replace(/-$/, "");
  for (let n = 2, base = slug; slugs.has(slug); n++) slug = `${base}-${n}`;
  slugs.add(slug);
  p.slug = slug;
  p.complete = Math.round((Object.keys(s).length / c.specs.length) * 100);
  p.checked = TODAY;
  ready.get(p.category).push(p);
}
const wd = new Map(
  [...ready.values()]
    .flat()
    .filter((p) => p.wd)
    .map((p) => [p.wd, p.slug]),
);
const meta = {};
const search = [];
const shards = Array.from({ length: TECH_SHARDS }, () => ({}));
rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, "items"), { recursive: true });
mkdirSync(join(OUT, "lists"), { recursive: true });
const brands = new Map();
const cIndex = new Map(TECH_CATEGORIES.map((c, i) => [c.slug, i]));
for (const c of TECH_CATEGORIES) {
  const items = ready.get(c.slug);
  const pool =
    c.slug === "gpus" ? items.filter((p) => p.kind === "chip") : items;
  const scale = scales(c, pool);
  const ranked = pool
    .filter((p) => p.bench)
    .sort((a, b) => b.bench[0].median - a.bench[0].median);
  ranked.forEach((p, i) =>
    Object.assign(p.bench[0], { rank: i + 1, of: ranked.length }),
  );
  const rows = [];
  for (const p of items) {
    if (c.score && (c.slug !== "gpus" || p.kind === "chip")) {
      const g = groupScores(c, p, scale);
      if (Object.keys(g).length) p.scores = g;
      p.overall = overall(c, g);
    }
    const before = wd.get(p.before);
    const after = wd.get(p.after);
    if (p.shot) wanted.push({ slug: p.slug, category: c.slug, ...p.shot });
    const full = {
      slug: p.slug,
      category: c.slug,
      name: p.name,
      brand: p.brand,
      year: p.year,
      released: p.released,
      series: p.series,
      kind: p.kind,
      specs: p.specs,
      sources: p.sources,
      mpn: p.mpn?.length ? p.mpn : undefined,
      official: p.official,
      variants:
        p.variants?.slice(0, 24) ??
        (p.also?.length ? p.also.map((n) => named(p.brand, n)) : undefined),
      bench: p.bench,
      scores: p.scores,
      overall: p.overall,
      before,
      after,
      complete: p.complete,
      checked: p.checked,
      photo: p.shot &&
        shown[p.slug] && {
          file: `/tech/photos/${p.slug}.webp`,
          w: shown[p.slug][0],
          h: shown[p.slug][1],
          author: p.shot.author,
          license: p.shot.license,
          url: p.shot.info.descriptionurl,
        },
      ...(p.chipName?.slug && { parent: p.chipName.slug }),
    };
    shards[techShard(p.slug)][p.slug] = full;
    const v = {};
    for (const s of c.specs)
      if (s.index && p.specs[s.key]) v[s.key] = p.specs[s.key][0];
    const age = p.year
      ? Math.max(0, 12 - (Number(TODAY.slice(0, 4)) - p.year))
      : 0;
    const q = Math.round(
      p.complete +
        age * 4 +
        (shown[p.slug] && p.shot ? 25 : 0) +
        (p.bench ? 20 : 0) +
        (p.kind === "chip" ? 40 : 0),
    );
    rows.push({
      s: p.slug,
      n: p.name,
      b: p.brand,
      y: p.year,
      d: p.released,
      k: p.kind,
      v,
      c: p.complete,
      p: p.shot && shown[p.slug] ? 1 : undefined,
      o: p.overall,
      g: p.scores,
      r: p.bench?.[0].median,
      m: p.mpn?.slice(0, 3).join(" ") || undefined,
      q,
    });
    for (const s of new Set(p.sources.map((x) => x.id)))
      bump(report.sources, s);
    const b = brands.get(p.brand) ?? {
      name: p.brand,
      slug: slugify(p.brand),
      total: 0,
      categories: {},
    };
    b.total++;
    (b.rows ??= []).push(rows.at(-1));
    rows.at(-1).cat = c.slug;
    bump(b.categories, c.slug);
    brands.set(p.brand, b);
  }
  rows.sort(
    (a, b) => b.q - a.q || a.n.localeCompare(b.n, "en", { numeric: true }),
  );
  for (const r of rows)
    search.push([
      r.s === slugify(r.n) ? 0 : r.s,
      r.n,
      cIndex.get(c.slug),
      r.y ?? 0,
      r.q,
      r.m ?? "",
    ]);
  report.published[c.slug] = rows.length;
  const known = Object.fromEntries(
    c.specs.map((s) => [
      s.key,
      items.length
        ? Math.round(
            (items.filter((p) => p.specs[s.key]).length / items.length) * 100,
          )
        : 0,
    ]),
  );
  meta[c.slug] = {
    count: rows.length,
    chips: rows.filter((r) => r.k === "chip").length || undefined,
    complete: rows.length
      ? Math.round(rows.reduce((n, r) => n + r.c, 0) / rows.length)
      : 0,
    photos: rows.filter((r) => r.p).length,
    benches: ranked.length,
    known,
    scales: Object.fromEntries(
      Object.entries(scale).map(([k, s]) => [
        k,
        {
          n: s.values.length,
          min: s.values[0],
          mid: s.values[s.values.length >> 1],
          max: s.values.at(-1),
        },
      ]),
    ),
  };
  writeFileSync(
    join(OUT, "lists", `${c.slug}.json`),
    JSON.stringify(rows, (k, v) => (k === "cat" ? undefined : v)),
  );
}
shards.forEach((s, i) =>
  writeFileSync(join(OUT, "items", `${i}.json`), JSON.stringify(s)),
);
search.sort((a, b) => b[4] - a[4]);
writeFileSync(join(OUT, "search.json"), JSON.stringify(search));
/* A small file for the home page, so it does not read the full lists. */
const rowsFor = (c) =>
  JSON.parse(readFileSync(join(OUT, "lists", `${c}.json`), "utf8")).filter(
    (r) => c !== "gpus" || r.k === "chip",
  );
const slim = ({ s, n, b, y, d, k, v, c, p, o }) => ({
  s,
  n,
  b,
  y,
  d,
  k,
  v,
  c,
  p,
  o,
});
const newest = (c) =>
  rowsFor(c)
    .filter(
      (r) => r.c >= 40 && (r.d ?? String(r.y ?? "")) && (r.d ?? "") <= TODAY,
    )
    .sort(
      (a, b) =>
        (b.d ?? String(b.y)).localeCompare(a.d ?? String(a.y)) || b.q - a.q,
    )
    .slice(0, 8)
    .map(slim);
writeFileSync(
  join(OUT, "home.json"),
  JSON.stringify({
    newest: Object.fromEntries(
      ["smartphones", "laptops", "gpus", "cpus", "cameras"].map((c) => [
        c,
        newest(c),
      ]),
    ),
    samples: Object.fromEntries(
      TECH_CATEGORIES.map((c) => [
        c.slug,
        rowsFor(c.slug).slice(0, 6).map(slim),
      ]),
    ),
  }),
);
writeFileSync(
  join(OUT, "slugs.txt"),
  [...ready.values()]
    .flat()
    .map((p) => `${p.slug} ${p.category}`)
    .sort()
    .join("\n"),
);
/* Brand pages: the best documented products of each category and a short timeline. */
const brandPages = Array.from({ length: 64 }, () => ({}));
for (const b of brands.values()) {
  const rows = b.rows;
  delete b.rows;
  const by = {};
  for (const r of rows.toSorted((x, y) => y.q - x.q))
    if (
      (by[r.cat] ??= []).length < 6 &&
      (r.cat !== "gpus" ||
        b.categories.gpus < 7 ||
        r.k === "chip" ||
        !rows.some((x) => x.k === "chip"))
    )
      by[r.cat].push(slim(r));
  const years = {};
  for (const r of rows
    .filter((x) => x.y && x.y <= Number(TODAY.slice(0, 4)) && x.k !== "card")
    .sort((x, y) => (y.d ?? "").localeCompare(x.d ?? "") || y.q - x.q))
    if ((years[r.y] ??= []).length < 5)
      years[r.y].push([r.s, r.n, r.d ?? null]);
  brandPages[techShard(b.slug) % 64][b.slug] = { by, years };
}
mkdirSync(join(OUT, "brands"), { recursive: true });
brandPages.forEach((s, i) =>
  writeFileSync(join(OUT, "brands", `${i}.json`), JSON.stringify(s)),
);
const brandList = [...brands.values()].sort(
  (a, b) => b.total - a.total || a.name.localeCompare(b.name),
);
const used = new Set();
writeFileSync(
  join(OUT, "brands.json"),
  JSON.stringify(
    brandList.filter((b) => b.slug && !used.has(b.slug) && used.add(b.slug)),
  ),
);
/* Every rendering result, including laptop chips and processors without a product page. */
const listed = new Map(
  [
    ...ready.get("cpus"),
    ...ready.get("gpus").filter((p) => p.kind === "chip"),
  ].map((p) => [
    `${p.category}|${p.category === "cpus" ? cpuKey(p.name) : gpuKey(p.specs.chip[0])}`,
    p.slug,
  ]),
);
const ranking = (map, c) =>
  [...map.entries()]
    .map(([k, b]) => ({
      n: clean(b.n.replace(/\((R|TM)\)/gi, "")),
      s: listed.get(`${c}|${k}`),
      m: b.m,
      lo: b.lo,
      hi: b.hi,
      c: b.c,
      ...(c === "gpus" && { a: bench(b, "").api }),
    }))
    .sort((a, b) => b.m - a.m);
writeFileSync(
  join(OUT, "bench.json"),
  JSON.stringify({
    version: VERSION,
    minimum: MIN_SAMPLES,
    cpu: ranking(cpuBench, "cpus"),
    gpu: ranking(gpuBench, "gpus"),
  }),
);
report.total = Object.values(report.published).reduce((a, b) => a + b, 0);
report.chips = meta.gpus.chips;
report.photos = Object.values(meta).reduce((n, m) => n + m.photos, 0);
report.benchmarks = {
  cpu: cpuBench.size,
  gpu: gpuBench.size,
  runs: results.reduce((n, b) => n + b.c, 0),
};
mkdirSync("packages/tech-engine/data", { recursive: true });
writeFileSync(
  "packages/tech-engine/data/summary.json",
  `${JSON.stringify({ ...report, categories: meta }, null, 1)}\n`,
);
writeFileSync(
  join(CACHE, "photos-missing.json"),
  JSON.stringify([
    ...new Set(
      [...ready.values()]
        .flat()
        .filter(
          (p) =>
            p.image &&
            !files.has(
              decodeURIComponent(p.image.split("FilePath/")[1]).replace(
                /_/g,
                " ",
              ),
            ),
        )
        .map((p) =>
          decodeURIComponent(p.image.split("FilePath/")[1]).replace(/_/g, " "),
        ),
    ),
  ]),
);
writeFileSync(
  join(CACHE, "photos.json"),
  JSON.stringify(
    wanted.map((w) => ({ slug: w.slug, url: w.info.thumburl ?? w.info.url })),
  ),
);
console.log(
  JSON.stringify(
    {
      total: report.total,
      published: report.published,
      held: report.held,
      merged: report.merged,
      benchmarks: report.benchmarks,
      photos: report.photos,
      brands: brandList.length,
    },
    null,
    1,
  ),
);
