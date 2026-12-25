// Garden plants: growing requirements from the USDA PLANTS database (public
// domain), names checked against GBIF, photographs from Wikimedia Commons.
// Run: node --experimental-strip-types scripts/home/plants.ts <usda characteristics csv>
import { readFileSync } from "node:fs";
import { json, omit, tally } from "../design/lib.ts";
import type { HomeFact } from "../../packages/tool-registry/home/index.ts";
import { ask, FIELDS, toDraft, type Info } from "./commons.ts";
import { publish, type Draft } from "./lib.ts";

const file = process.argv[2];
if (!file) throw Error("Usage: plants.ts <csv>");
function rows(text: string) {
  const out: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i]!;
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n") {
      row.push(cell.replace(/\r$/, ""));
      out.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  return out;
}
const [head, ...body] = rows(readFileSync(file, "latin1"));
const at = Object.fromEntries(head!.map((k, i) => [k, i]));
const { rejected, reject } = tally();
type Plant = { name: string; common: string; get: (k: string) => string };
const plants: Plant[] = [];
for (const r of body) {
  const get = (k: string) => {
    const v = r[at[k]!] ?? "";
    return v === "NA" || v === "N/A" ? "" : v.trim();
  };
  if (!get("Shade Tolerance") || !get("Moisture Use")) continue;
  const words = get("Scientific Name.x").split(" ");
  const common = get("Common Name");
  if (get("Commercial Availability") !== "Routinely Available") {
    reject("Not routinely sold");
    continue;
  }
  if (
    get("Invasive") ||
    get("Federal Noxious Status") ||
    get("State Noxious Status")
  ) {
    reject("Listed as invasive or noxious");
    continue;
  }
  if (get("Toxicity") && !/none|slight/i.test(get("Toxicity"))) {
    reject("Marked toxic");
    continue;
  }
  if (
    !common ||
    words[1] === "×" ||
    !/^[a-z-]+$/.test(words[1] ?? "") ||
    get("Variety") ||
    get("Subspecies")
  ) {
    reject("Not a plain species");
    continue;
  }
  if (
    get("Flower Conspicuous") !== "Yes" &&
    get("Fruit Conspicuous") !== "Yes" &&
    get("Fall Conspicuous") !== "Yes" &&
    !/fern|grass/i.test(common)
  ) {
    reject("Not ornamental");
    continue;
  }
  plants.push({ name: words.slice(0, 2).join(" "), common, get });
}
plants.sort((a, b) => a.name.localeCompare(b.name));
const step = Math.max(1, plants.length / 260);
const chosen = [
  ...new Map(
    Array.from(
      { length: Math.min(260, plants.length) },
      (_, i) => plants[Math.floor(i * step)]!,
    ).map((p) => [p.name, p]),
  ).values(),
];
console.log("plants", plants.length, "chosen", chosen.length);

// The picture that Wikipedia uses for the species article.
const image = new Map<string, string>();
for (let i = 0; i < chosen.length; i += 50) {
  const titles = chosen
    .slice(i, i + 50)
    .map((p) => p.name)
    .join("|");
  const q = new URLSearchParams({
    action: "query",
    format: "json",
    redirects: "1",
    prop: "pageimages",
    piprop: "name",
    pilicense: "free",
    pilimit: "50",
    titles,
  });
  const r = await json<{
    query: {
      redirects?: { from: string; to: string }[];
      pages: Record<string, { title: string; pageimage?: string }>;
    };
  }>(`https://en.wikipedia.org/w/api.php?${q}`);
  const to = new Map(r.query.redirects?.map((x) => [x.from, x.to]));
  const byTitle = new Map(
    Object.values(r.query.pages).map((p) => [p.title, p.pageimage]),
  );
  for (const p of chosen.slice(i, i + 50)) {
    const name = byTitle.get(to.get(p.name) ?? p.name);
    if (name) image.set(p.name, name.replaceAll("_", " "));
  }
  await new Promise((r) => setTimeout(r, 3000));
}
const info = new Map<string, Info>();
const names = [...new Set(image.values())];
for (let i = 0; i < names.length; i += 40) {
  const r = await ask({
    ...FIELDS,
    titles: names
      .slice(i, i + 40)
      .map((n) => `File:${n}`)
      .join("|"),
  });
  for (const p of Object.values(r.query?.pages ?? {}))
    info.set(p.title.slice(5), p);
}
const drafts: Draft[] = [];
const title = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const cm = (feet: string) => Math.round(Number(feet) * 30.48);
for (const p of chosen) {
  const page = info.get(image.get(p.name) ?? "");
  if (!page) {
    reject("No free photograph");
    continue;
  }
  const d = toDraft(
    page,
    { category: "gardens", kind: "Plant", from: [], cap: 1 },
    "Species article",
    reject,
  );
  if (!d) continue;
  const gbif = await json<{
    matchType: string;
    status?: string;
    family?: string;
    usageKey?: number;
    canonicalName?: string;
  }>(
    `https://api.gbif.org/v1/species/match?kingdom=Plantae&name=${encodeURIComponent(p.name)}`,
  );
  if (gbif.matchType !== "EXACT") {
    reject("Name not confirmed by GBIF");
    continue;
  }
  const { get } = p;
  const basis = "USDA PLANTS database, 2016 snapshot";
  const sun = (
    {
      Intolerant: "Full sun",
      Intermediate: "Sun to part shade",
      Tolerant: "Tolerates shade",
    } as Record<string, string>
  )[get("Shade Tolerance")];
  const water = (
    { Low: "Low", Medium: "Moderate", High: "High" } as Record<string, string>
  )[get("Moisture Use")];
  if (!sun || !water) {
    reject("Growing data incomplete");
    continue;
  }
  const f = Number(get("Temperature, Minimum (Â°F)") || NaN);
  const native =
    get("Native Status")
      .match(/L48 \(N\)|CAN \(N\)|HI \(N\)|AK \(N\)|PR \(N\)/g)
      ?.map(
        (x) =>
          ({
            L4: "contiguous United States",
            CA: "Canada",
            HI: "Hawaii",
            AK: "Alaska",
            PR: "Puerto Rico",
          })[x.slice(0, 2)]!,
      ) ?? [];
  const add = (label: string, value: string) =>
    value ? [{ label, value, basis } satisfies HomeFact] : [];
  const habit = get("Growth Habit").split(",")[0]!;
  const height = Number(get("Height, Mature (feet)"));
  const facts: HomeFact[] = [
    ...add("Sunlight", sun),
    ...add("Water use", water),
    ...add("Drought tolerance", get("Drought Tolerance")),
    ...(Number.isFinite(f)
      ? add(
          "Lowest temperature",
          `${Math.round(((f - 32) * 5) / 9)} °C (${f} °F)`,
        )
      : []),
    ...(height
      ? add(
          "Mature height",
          height < 6
            ? `${cm(String(height))} cm`
            : `${(height * 0.3048).toFixed(1)} m`,
        )
      : []),
    ...(get("pH (Minimum)")
      ? add("Soil pH", `${get("pH (Minimum)")} to ${get("pH (Maximum)")}`)
      : []),
    ...add("Bloom period", get("Bloom Period")),
    ...add("Flower colour", get("Flower Color")),
    ...add("Growth habit", habit),
    ...add("Life cycle", get("Duration").split(",")[0]!),
    ...add("Native to", native.join(", ")),
    {
      label: "Scientific name",
      value: gbif.canonicalName ?? p.name,
      basis: `GBIF taxon ${gbif.usageKey}, ${String(gbif.status).toLowerCase()}`,
    },
    { label: "Family", value: gbif.family ?? get("Family"), basis: "GBIF" },
  ];
  drafts.push({
    ...omit(d, "rank"),
    key: get("Symbol").toLowerCase(),
    name: `${title(p.common)} (${p.name})`,
    styles: [],
    country: undefined,
    tags: [
      habit.toLowerCase(),
      sun.toLowerCase(),
      `${water.toLowerCase()} water`,
      get("Drought Tolerance") === "High" ? "drought tolerant" : "",
      get("Bloom Period").toLowerCase(),
      get("Flower Color") ? `${get("Flower Color").toLowerCase()} flowers` : "",
    ].filter(Boolean),
    description: `${title(p.common)} is a ${get("Duration").split(",")[0]!.toLowerCase()} ${habit.toLowerCase()} in the ${gbif.family} family. ${sun}, with ${water.toLowerCase()} water use${native.length ? `; native to the ${native.join(", ")}` : ""}. Growing data describes North American conditions, so check with a local nursery.`,
    facts,
  });
}
await publish({
  id: "usda-plants",
  name: "USDA PLANTS, GBIF and Wikimedia Commons",
  url: "https://plants.usda.gov",
  method: "2016 USDA characteristics table, GBIF API, MediaWiki API",
  license: "Data public domain; photographs per file",
  evidence:
    "USDA data is a US government work; licence fields of each photograph",
  drafts,
  rejected,
});
