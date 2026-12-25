import type { Filters, Range } from "./search.ts";

export type Reading = {
  category?: string;
  filters: Filters;
  /** What was understood, in plain words. */
  understood: string[];
  /** Asked for, but the catalogue cannot answer it. */
  notes: string[];
  budget?: { amount: number; currency: string };
  /** Another page that answers the question better. */
  tool?: { href: string; label: string };
};
const CATEGORY: [RegExp, string][] = [
  [/\b(smart ?phones?|phones?|mobiles?|iphones?|androids?)\b/, "smartphones"],
  [/\b(tablets?|ipads?)\b/, "tablets"],
  [/\b(smart ?watch(es)?|fitness trackers?)\b/, "smartwatches"],
  [/\b(laptops?|notebooks?|ultrabooks?|chromebooks?|macbooks?)\b/, "laptops"],
  [/\b(gaming pcs?|desktops?|mini pcs?|all[- ]in[- ]ones?)\b/, "desktops"],
  [/\bservers?\b/, "servers"],
  [/\b(motherboards?|mainboards?|mobos?)\b/, "motherboards"],
  [/\b(gpus?|graphics? cards?|video cards?)\b/, "gpus"],
  [/\b(cpu coolers?|coolers?|aios?)\b/, "cpu-coolers"],
  [/\b(cpus?|processors?)\b/, "cpus"],
  [/\b(ssds?|hdds?|hard (disks?|drives?)|drives?|nvmes?)\b/, "storage"],
  [/\b(power suppl(y|ies)|psus?)\b/, "power-supplies"],
  [/\b(pc cases?|cases?|chassis)\b/, "cases"],
  [/\b(case fans?|fans?)\b/, "case-fans"],
  [/\b(monitors?|displays?)\b/, "monitors"],
  [/\b(tvs?|televisions?)\b/, "televisions"],
  [/\blens(es)?\b/, "lenses"],
  [/\b(cameras?|dslrs?|mirrorless)\b/, "cameras"],
  [/\b(headphones?|earbuds?|headsets?|earphones?)\b/, "headphones"],
  [/\bkeyboards?\b/, "keyboards"],
  [/\b(mouse|mice)\b/, "mice"],
  [/\bprinters?\b/, "printers"],
  [/\bscanners?\b/, "scanners"],
  [/\bups\b/, "ups-systems"],
  [/\b(ev|car) chargers?\b/, "ev-chargers"],
  [/\b(ram|memory) (kits?|sticks?|modules?)\b|^(ddr[345] )?ram\b/, "ram"],
];
const MONEY: Record<string, string> = {
  $: "USD",
  "£": "GBP",
  "€": "EUR",
  "₹": "INR",
  usd: "USD",
  gbp: "GBP",
  eur: "EUR",
  inr: "INR",
  lkr: "LKR",
  rs: "LKR",
};
const LOW =
  "(?:under|below|less than|up to|max(?:imum)?|at most|no more than|cheaper than|lighter than|within)";
const HIGH = "(?:over|above|more than|at least|min(?:imum)?|from|no less than)";
const RES: [RegExp, string][] = [
  [/\b(4k|uhd|2160p)\b/, "3840 × 2160"],
  [/\b(1440p|qhd|2k)\b/, "2560 × 1440"],
  [/\b(1080p|full ?hd|fhd)\b/, "1920 × 1080"],
  [/\b(5k)\b/, "5120 × 2880"],
];

/**
 * Turns a plain sentence into filters with fixed rules. Whatever is not
 * recognised stays in the text search, so nothing is silently lost.
 */
export function readQuery(input: string): Reading {
  let text = ` ${input
    .toLowerCase()
    .replace(/[“”"?!]/g, " ")
    .replace(/(\d),(\d{3})\b/g, "$1$2")
    .replace(/\s+/g, " ")
    .trim()} `;
  const f: Filters = { numbers: {}, options: {}, flags: {} };
  const out: Reading = { filters: f, understood: [], notes: [] };
  const take = (re: RegExp) => {
    const m = re.exec(text);
    if (m)
      text =
        `${text.slice(0, m.index)} ${text.slice(m.index + m[0].length)}`.replace(
          /\s+/g,
          " ",
        );
    return m;
  };
  const number = (key: string, r: Range, say: string) => {
    f.numbers![key] = { ...f.numbers![key], ...r };
    out.understood.push(say);
  };
  const flag = (key: string, say: string) => {
    f.flags![key] = true;
    out.understood.push(say);
  };
  const option = (key: string, values: string[], say: string) => {
    f.options![key] = values;
    out.understood.push(say);
  };

  if (
    /\b(run|running|fit|local)\b.*\b(llm|llama|ai|model|qwen|mistral|deepseek)s?\b/.test(
      text,
    )
  )
    out.tool = {
      href: "/tech/ai-hardware",
      label: "Check which AI models fit your hardware",
    };
  else if (/\bcan (i|my (pc|computer|laptop)) run\b/.test(text))
    out.tool = {
      href: "/tech/games",
      label: "Compare your PC with a game's requirements",
    };
  else if (/\b(compatible|support my|fit in|work with my)\b/.test(text))
    out.tool = {
      href: "/tech/compatibility",
      label: "Check that two parts work together",
    };
  else if (/\b(build|complete) (a |my )?(gaming )?pc\b/.test(text))
    out.tool = { href: "/tech/pc-builder", label: "Plan it in the PC builder" };

  if (/\bweb ?cams?\b/.test(text))
    out.notes.push("Webcams are not in our records yet.");
  for (const [re, slug] of CATEGORY)
    if (re.test(text)) {
      out.category = slug;
      // "iPhone" and "MacBook" name a product line, so they stay in the search.
      if (!/iphone|ipad|macbook|chromebook/.test(re.exec(text)![0])) take(re);
      break;
    }
  const c = out.category;
  const money =
    take(new RegExp(`${LOW}? ?([$£€₹]) ?(\\d+(?:\\.\\d+)?)(k)?\\b`)) ?? null;
  const coded = money
    ? null
    : take(
        new RegExp(
          `${LOW} (\\d+(?:\\.\\d+)?) ?(usd|gbp|eur|inr|lkr|rs|dollars|pounds|euros)\\b`,
        ),
      );
  if (money)
    out.budget = {
      amount: Number(money[2]) * (money[3] ? 1000 : 1),
      currency: MONEY[money[1]!]!,
    };
  else if (coded)
    out.budget = {
      amount: Number(coded[1]),
      currency:
        MONEY[coded[2]!] ??
        (coded[2] === "pounds" ? "GBP" : coded[2] === "euros" ? "EUR" : "USD"),
    };

  const amount = (unit: string) => {
    const m = take(
      new RegExp(
        `(?:(${LOW}|${HIGH}) )?(\\d+(?:\\.\\d+)?) ?(?:${unit})\\b(\\+| or more)?`,
      ),
    );
    if (!m) return null;
    const down = m[1] && new RegExp(`^${LOW}$`).test(m[1]);
    const up = (m[1] && !down) || m[3];
    return { v: Number(m[2]), down: Boolean(down), up: Boolean(up) };
  };
  const kg = amount("kg|kilos?|kilograms?");
  if (kg && c && ["laptops"].includes(c))
    out.notes.push(
      "Weight is not in our laptop records yet, so that limit was not applied.",
    );
  else if (kg)
    number(
      "weight",
      kg.down ? { max: kg.v * 1000 } : { min: kg.v * 1000 },
      `${kg.down ? "Up to" : "At least"} ${kg.v} kg`,
    );
  const grams = amount("g|grams?");
  if (grams)
    number(
      "weight",
      grams.up ? { min: grams.v } : { max: grams.v },
      `${grams.up ? "At least" : "Up to"} ${grams.v} g`,
    );
  const hz = amount("hz|hertz");
  if (hz)
    number(
      "refresh",
      hz.down ? { max: hz.v } : { min: hz.v },
      `${hz.down ? "Up to" : "At least"} ${hz.v} Hz`,
    );
  const mah = amount("mah");
  if (mah)
    number(
      "battery",
      mah.down ? { max: mah.v } : { min: mah.v },
      `${mah.down ? "Up to" : "At least"} ${mah.v.toLocaleString("en-US")} mAh`,
    );
  const tb = amount("tb|terabytes?");
  if (tb)
    number(
      c === "storage" ? "capacity" : "storage",
      {
        min: tb.v * 1000,
        ...(c === "storage" && !tb.up && { max: tb.v * 1100 }),
      },
      `${tb.v} TB`,
    );
  const vram =
    take(
      /(?:at least |min(?:imum)? )?(\d+) ?gb\+?(?: of)? (?:vram|video memory)\b/,
    ) ??
    (c === "gpus" ? take(/(?:at least |min(?:imum)? )?(\d+) ?gb\+?\b/) : null);
  if (vram)
    number(
      "vram",
      { min: Number(vram[1]) },
      `At least ${vram[1]} GB of video memory`,
    );
  const ram =
    take(/(?:at least |min(?:imum)? )?(\d+) ?gb\+?(?: of)? (?:ram|memory)\b/) ??
    (c && ["laptops", "desktops", "smartphones", "ram"].includes(c)
      ? take(/\b(\d+) ?gb\b/)
      : null);
  if (ram)
    number(
      c === "ram" ? "capacity" : "ram",
      { min: Number(ram[1]) },
      `At least ${ram[1]} GB of memory`,
    );
  const watts = amount("w|watts?");
  if (watts && c === "power-supplies")
    number(
      "wattage",
      watts.down ? { max: watts.v } : { min: watts.v },
      `${watts.down ? "Up to" : "At least"} ${watts.v} W`,
    );
  const inch = amount("in|inch(?:es)?|″");
  if (inch)
    number(
      "screen",
      inch.up
        ? { min: inch.v }
        : inch.down
          ? { max: inch.v }
          : { min: inch.v - 0.6, max: inch.v + 0.6 },
      `${inch.up ? "At least " : inch.down ? "Up to " : ""}${inch.v}-inch screen`,
    );
  const mm = take(/\b(\d+)(?: ?- ?(\d+))? ?mm\b/);
  if (mm && c === "lenses")
    number("focalMin", { max: Number(mm[1]) }, `Reaches ${mm[1]} mm`);
  if (mm && c === "lenses")
    f.numbers!.focalMax = { min: Number(mm[2] ?? mm[1]) };
  const cores = amount("cores?");
  if (cores)
    number(
      "cores",
      cores.down ? { max: cores.v } : { min: cores.v },
      `${cores.down ? "Up to" : "At least"} ${cores.v} cores`,
    );
  if (c && ["monitors", "televisions", "commercial-displays"].includes(c))
    for (const [re, value] of RES)
      if (take(re)) {
        option("resolution", [value], value);
        break;
      }
  if (
    c === "cameras" &&
    take(/\b4k(?: ?60 ?(?:fps|p))?(?: recording| video)?\b/)
  )
    out.notes.push(
      "Video modes are not in our camera records yet, so 4K was not applied.",
    );
  if (take(/\boled\b/))
    option(
      "panel",
      c === "smartphones" || c === "tablets"
        ? ["OLED", "AMOLED", "Super AMOLED", "P-OLED"]
        : ["OLED", "QD-OLED", "WOLED", "AMOLED"],
      "OLED",
    );
  else if (c === "monitors" && take(/\bips\b/)) option("panel", ["IPS"], "IPS");
  if (take(/\bwireless charging\b/))
    flag("wirelessCharging", "Wireless charging");
  if (take(/\b5g\b/)) flag("fiveG", "5G");
  if (take(/\bnfc\b/)) flag("nfc", "NFC");
  if (take(/\b(noise[- ]cancell?ing|anc)\b/)) flag("anc", "Noise cancelling");
  if (
    (c === "keyboards" || c === "mice" || c === "headphones") &&
    take(/\bwireless\b/)
  )
    option("connection", ["Wireless", "Wired and wireless"], "Wireless");
  if (c === "keyboards" && take(/\bmechanical\b/))
    option("type", ["Mechanical"], "Mechanical");
  if (c === "mice" && take(/\bgaming\b/)) flag("gaming", "Sold for gaming");
  const socket = take(/\b(am[345]|lga ?\d{3,4})\b/);
  if (socket)
    option(
      c === "cpu-coolers" ? "sockets" : "socket",
      [socket[1]!.toUpperCase().replace(/^LGA ?/, "LGA ")],
      socket[1]!.toUpperCase(),
    );
  const ddr = take(/\bddr([345])\b/);
  if (ddr)
    option(
      c === "cpus" ? "memoryTypes" : "ramType",
      [`DDR${ddr[1]}`],
      `DDR${ddr[1]}`,
    );
  if (
    /\b(gaming|student|students|programming|engineering|software|office|travel|lightweight|editing)\b/.test(
      text,
    ) &&
    c
  ) {
    out.tool ??= {
      href: `/tech/finder/${c}`,
      label: "Answer a few questions for a ranked list",
    };
    take(
      /\b(for )?(gaming|students?|programming|software engineering|engineering|office|travel|lightweight|(video |photo )?editing)\b/,
    );
  }
  const year = take(/\b(?:from|in|since) (20[0-3]\d)\b/);
  if (year) {
    f.year = { min: Number(year[1]) };
    out.understood.push(`Released ${year[1]} or later`);
  }
  if (out.budget)
    out.notes.push(
      `A price limit of ${out.budget.amount.toLocaleString("en-US")} ${out.budget.currency} was not applied. Prices appear only when a shop's permitted feed is connected.`,
    );
  const rest = text
    .replace(new RegExp(`\\b(${LOW}|${HIGH})\\b`, "g"), " ")
    .replace(
      /\b(a|an|the|with|and|or|for|of|in|to|my|is|are|best|good|top|which|what|should|i|buy|show|me|find|has|have|capable|resolution|screens?|displays?|ram|memory|vram|storage|camera|recording|support|supports?|laptops?|running|local|ai|models?|cheap|budget)\b/g,
      " ",
    )
    .replace(/\s+/g, " ")
    .trim();
  if (rest) f.q = rest;
  return out;
}
