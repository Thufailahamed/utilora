// Chooses the parts of the example PC builds from the catalogue.
//   node --experimental-strip-types scripts/tech/builds.mjs
// Each build names what it must have. The script takes the best documented
// parts that pass every compatibility rule, so no build is put together by
// hand and none carries a price.
import { readFileSync, writeFileSync } from "node:fs";
import { checkBuild, power } from "../../packages/tech-engine/compat.ts";

const D = "apps/web/public/tech/data";
const lists = {};
const rows = (c) =>
  (lists[c] ??= JSON.parse(readFileSync(`${D}/lists/${c}.json`, "utf8")).filter(
    (r) => r.k !== "chip",
  ));
const has = (v, re) =>
  re.test(Array.isArray(v) ? v.join(" ") : String(v ?? ""));
const ram =
  (total, modules, type = "DDR5") =>
  (r) =>
    r.v.ramType === type &&
    r.v.capacity === total &&
    r.v.modules === modules &&
    /^DIMM|288/.test(r.v.formFactor ?? "") &&
    !/^reg/i.test(r.v.registered ?? "") &&
    !/^ecc/i.test(r.v.ecc ?? "") &&
    (type !== "DDR5" || (r.v.speed >= 5600 && r.v.speed <= 6400));
const nvme = (gb) => (r) =>
  r.v.nvme &&
  r.v.capacity >= gb &&
  r.v.capacity <= gb * 1.1 &&
  has(r.v.formFactor, /2280/);
const disk = (gb) => (r) =>
  r.v.type === "HDD" &&
  /IronWolf|\bRed\b|Exos|N300/i.test(r.n) &&
  has(r.v.formFactor, /3\.5/) &&
  r.v.capacity >= gb;
const name = (re) => (r) => re.test(r.n);
const card =
  (re, max = 340) =>
  (r) =>
    re.test(r.v.chip) &&
    r.v.length <= max &&
    r.v.powerPlugs &&
    !/edition|lightning|white|limited/i.test(r.n);
const air = (r) => r.v.type === "Air" && r.v.height >= 120 && r.v.height <= 165;
/** Coolers with two towers, for processors of 105 W and more. */
const strong = (r) =>
  air(r) &&
  /NH-D1[25]|Phantom Spirit|Peerless Assassin|Dark Rock (Pro|Elite)|Assassin (III|IV)|AK620/i.test(
    r.n,
  );
const low = (r) => r.v.type === "Air" && r.v.height <= 70;
const tower = (r) =>
  /tower/i.test(r.v.formFactor) && r.v.maxGpu >= 340 && r.v.maxCooler >= 160;
const small = (r) =>
  r.v.volume && r.v.volume <= 25 && r.v.maxGpu && r.v.maxCooler;
const bays = (n) => (r) => r.v.bays35 >= n && r.v.maxGpu;
const chipset =
  (re, form = /ATX/i) =>
  (r) =>
    re.test(r.v.chipset) &&
    form.test(r.v.formFactor) &&
    (r.v.m2?.length ?? 0) >= 1;
const sataBoard = (re, n) => (r) =>
  re.test(r.v.chipset) && r.v.sata >= n && (r.v.m2?.length ?? 0) >= 1;
const B = /B650|B850/,
  X = /X670|X870/;
const PLANS = [
  [
    "office",
    "Office PC",
    "Documents, video calls and many browser tabs, on graphics inside the processor.",
    {
      cpu: name(/Ryzen 5 8600G|Ryzen 5 8500G/),
      board: chipset(B, /Micro/i),
      ram: ram(16, 2),
      cooler: air,
      storage: [nvme(1000)],
      case: tower,
      psu: 450,
    },
  ],
  [
    "starter-gaming",
    "Starter gaming PC",
    "Games at 1080p with sensible settings, and room to upgrade later.",
    {
      cpu: name(/Ryzen 5 7600$|Ryzen 5 7500F/),
      board: chipset(B),
      ram: ram(16, 2),
      gpu: card(/RTX 5050$|RX 9060 XT|RTX 5060$/),
      cooler: air,
      storage: [nvme(1000)],
      case: tower,
      psu: 550,
    },
  ],
  [
    "mainstream-gaming",
    "Mainstream gaming PC",
    "A current mid-range card with 16 GB of video memory.",
    {
      cpu: name(/Ryzen 5 9600X/),
      board: chipset(B),
      ram: ram(32, 2),
      gpu: card(/RX 9060 XT|RTX 5060 Ti/),
      vram: 16,
      cooler: air,
      storage: [nvme(1000)],
      case: tower,
      psu: 650,
    },
  ],
  [
    "1440p-gaming",
    "1440p gaming PC",
    "A stronger card for a 27-inch QHD screen.",
    {
      cpu: name(/Ryzen 7 9700X/),
      board: chipset(B),
      ram: ram(32, 2),
      gpu: card(/RTX 5070$|RX 9070$/),
      cooler: air,
      storage: [nvme(2000)],
      case: tower,
      psu: 750,
    },
  ],
  [
    "high-refresh-gaming",
    "High refresh rate gaming PC",
    "A processor with extra cache for games that the processor limits.",
    {
      cpu: name(/Ryzen 7 9800X3D/),
      board: chipset(B),
      ram: ram(32, 2),
      gpu: card(/RTX 5070 Ti|RX 9070 XT/),
      cooler: strong,
      storage: [nvme(2000)],
      case: tower,
      psu: 850,
    },
  ],
  [
    "4k-gaming",
    "4K gaming PC",
    "One of the fastest cards, with a supply and case sized for it.",
    {
      cpu: name(/Ryzen 7 9800X3D/),
      board: chipset(X),
      ram: ram(32, 2),
      gpu: card(/RTX 5080/),
      cooler: strong,
      storage: [nvme(2000)],
      case: tower,
      psu: 1000,
    },
  ],
  [
    "enthusiast",
    "Enthusiast PC",
    "The top of the current desktop range in every slot.",
    {
      cpu: name(/Ryzen 9 9950X3D$/),
      board: chipset(X),
      ram: ram(64, 2),
      gpu: card(/RTX 5090$/, 360),
      cooler: strong,
      storage: [nvme(4000)],
      case: tower,
      psu: 1200,
    },
  ],
  [
    "software-development",
    "Software development PC",
    "Many cores and plenty of memory for compiling, containers and virtual machines.",
    {
      cpu: name(/Ryzen 9 9900X$/),
      board: chipset(B),
      ram: ram(64, 2),
      cooler: strong,
      storage: [nvme(2000)],
      case: tower,
      psu: 650,
    },
  ],
  [
    "video-editing",
    "Video editing PC",
    "Cores, memory and a separate fast drive for footage.",
    {
      cpu: name(/Ryzen 9 9950X$/),
      board: chipset(X),
      ram: ram(64, 2),
      gpu: card(/RTX 5070 Ti/),
      cooler: strong,
      storage: [nvme(1000), nvme(4000)],
      case: tower,
      psu: 850,
    },
  ],
  [
    "blender",
    "Blender workstation",
    "Chosen by measured rendering results. The graphics card does most of the work.",
    {
      cpu: name(/Ryzen 9 9950X$/),
      board: chipset(X),
      ram: ram(96, 2),
      gpu: card(/RTX 5090$/, 360),
      cooler: strong,
      storage: [nvme(2000)],
      case: tower,
      psu: 1200,
    },
  ],
  [
    "local-ai",
    "Local AI PC",
    "16 GB of video memory for language and image models at home.",
    {
      cpu: name(/Ryzen 7 9700X/),
      board: chipset(B),
      ram: ram(64, 2),
      gpu: card(/RTX 5060 Ti/),
      vram: 16,
      cooler: air,
      storage: [nvme(2000)],
      case: tower,
      psu: 650,
    },
  ],
  [
    "machine-learning",
    "Machine learning workstation",
    "32 GB of video memory on one card, with 96 GB beside it.",
    {
      cpu: name(/Ryzen 9 9950X$/),
      board: chipset(X),
      ram: ram(96, 2),
      gpu: card(/RTX 5090$/, 360),
      cooler: strong,
      storage: [nvme(4000)],
      case: tower,
      psu: 1200,
    },
  ],
  [
    "home-server",
    "Home server",
    "Low power use for backups, media and home automation.",
    {
      cpu: name(/Ryzen 5 8600G|Ryzen 5 8500G/),
      board: sataBoard(B, 4),
      ram: ram(32, 2),
      cooler: air,
      storage: [nvme(1000), disk(8000)],
      case: bays(2),
      psu: 450,
    },
  ],
  [
    "nas",
    "Network storage",
    "Four large hard drives for a mirrored or parity array.",
    {
      cpu: name(/Ryzen 5 8600G|Ryzen 5 8500G/),
      board: sataBoard(B, 4),
      ram: ram(32, 2),
      cooler: air,
      storage: [nvme(500), disk(8000)],
      count: 4,
      case: bays(4),
      psu: 550,
    },
  ],
  [
    "small-form-factor",
    "Small PC",
    "A Mini-ITX system with a full graphics card.",
    {
      cpu: name(/Ryzen 7 9700X|Ryzen 7 7700$/),
      board: chipset(B, /Mini-ITX/i),
      ram: ram(32, 2),
      gpu: card(/RTX 5060$|RTX 5060 Ti|RTX 5070$/, 305),
      cooler: low,
      storage: [nvme(2000)],
      case: small,
      psu: 650,
      psuForm: /^SFX/,
    },
  ],
];
const used = new Map();
const RANK = { no: 1000, unknown: 12, conditions: 1, ok: 0 };
const out = [];
for (const [slug, title, use, plan] of PLANS) {
  const build = {};
  const cost = (b) => checkBuild(b).reduce((n, c) => n + RANK[c.status], 0);
  const choose = (slot, category, test, many = 1) => {
    let best;
    for (const r of rows(category)
      .filter(
        (r) => test(r) && !/power supply/i.test(slot === "case" ? r.n : ""),
      )
      .slice(0, 700)) {
      const part = { s: r.s, n: r.n, v: r.v };
      const next = {
        ...build,
        [slot]: [
          ...(build[slot] ?? []),
          ...Array.from({ length: many }, () => part),
        ],
      };
      const score =
        cost(next) * 100 -
        r.c -
        (r.y ?? 2015) / 10 +
        (used.get(r.s) ?? 0) * 6 +
        (slot === "gpu" ? r.v.tdp / 8 : 0);
      if (!best || score < best.score) best = { score, next };
    }
    if (!best) throw Error(`${slug}: nothing for ${slot}`);
    Object.assign(build, best.next);
    const id = build[slot].at(-1).s;
    used.set(id, (used.get(id) ?? 0) + 1);
  };
  choose("cpu", "cpus", plan.cpu);
  choose(
    "board",
    "motherboards",
    (r) => plan.board(r) && r.v.ramType === "DDR5",
  );
  choose("ram", "ram", plan.ram);
  if (plan.gpu)
    choose(
      "gpu",
      "gpus",
      (r) => plan.gpu(r) && (!plan.vram || r.v.vram === plan.vram),
    );
  plan.storage.forEach((test, i) =>
    choose("storage", "storage", test, i && plan.count ? plan.count : 1),
  );
  choose("case", "cases", plan.case);
  choose("cooler", "cpu-coolers", plan.cooler);
  const want = Math.max(plan.psu, power(build).suggested ?? 0);
  choose(
    "psu",
    "power-supplies",
    (r) =>
      r.v.wattage >= want &&
      r.v.wattage <= want + 250 &&
      (plan.psuForm ?? /^ATX$/).test(r.v.formFactor),
  );
  const checks = checkBuild(build);
  if (checks.some((c) => c.status === "no"))
    throw Error(
      `${slug}: ${JSON.stringify(checks.filter((c) => c.status === "no"))}`,
    );
  const parts = Object.fromEntries(
    Object.entries(build).map(([k, list]) => {
      const n = new Map();
      for (const p of list) n.set(p.s, (n.get(p.s) ?? 0) + 1);
      return [
        k,
        [...n].map(([s, count]) => ({ slug: s, ...(count > 1 && { count }) })),
      ];
    }),
  );
  out.push({ slug, title, use, parts });
  const by = {};
  for (const c of checks) by[c.status] = (by[c.status] ?? 0) + 1;
  console.log(
    slug,
    JSON.stringify(by),
    power(build).total,
    "W |",
    Object.values(build)
      .flat()
      .map((p) => p.n)
      .join(" | "),
    "|",
    checks
      .filter((c) => c.status === "unknown")
      .map((c) => c.id)
      .join(),
  );
}
writeFileSync(`${D}/builds.json`, JSON.stringify(out));
