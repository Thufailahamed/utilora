import { overall } from "./score.ts";
import { filterRows, type Filters } from "./search.ts";
import type { Row, TechCategory } from "./types.ts";
import { formatValue } from "./format.ts";

export type Answer = {
  id: string;
  label: string;
  hint?: string;
  filters?: Filters;
  weights?: Record<string, number>;
  prefer?: [string, "high" | "low", number][];
};
export type Question = {
  id: string;
  ask: string;
  many?: boolean;
  answers: Answer[];
};
const any: Answer = { id: "any", label: "No preference" };
const min = (key: string, v: number): Filters => ({
  numbers: { [key]: { min: v } },
});
const max = (key: string, v: number): Filters => ({
  numbers: { [key]: { max: v } },
});
const between = (key: string, a: number, b: number): Filters => ({
  numbers: { [key]: { min: a, max: b } },
});
const opt = (key: string, ...v: string[]): Filters => ({
  options: { [key]: v },
});
const yes = (key: string): Filters => ({ flags: { [key]: true } });
const recent: Question = {
  id: "age",
  ask: "How recent should it be?",
  answers: [
    any,
    { id: "3", label: "Last 3 years", filters: { year: { min: 2024 } } },
    { id: "5", label: "Last 5 years", filters: { year: { min: 2022 } } },
  ],
};
/** Questions use only fields that the records hold. */
export const FINDERS: Record<string, Question[]> = {
  smartphones: [
    {
      id: "use",
      ask: "What matters most?",
      answers: [
        {
          id: "battery",
          label: "Battery",
          weights: { battery: 6, display: 1, memory: 2, portability: 1 },
        },
        {
          id: "screen",
          label: "Screen",
          weights: { battery: 2, display: 6, memory: 2, portability: 1 },
        },
        {
          id: "speed",
          label: "Memory and storage",
          weights: { battery: 2, display: 1, memory: 6, portability: 1 },
        },
        {
          id: "small",
          label: "Small and light",
          weights: { battery: 1, display: 1, memory: 2, portability: 6 },
          filters: max("screen", 6.2),
        },
      ],
    },
    {
      id: "size",
      ask: "Which screen size?",
      answers: [
        any,
        { id: "s", label: "Under 6 inches", filters: max("screen", 6) },
        {
          id: "m",
          label: "6 to 6.5 inches",
          filters: between("screen", 6, 6.5),
        },
        { id: "l", label: "Over 6.5 inches", filters: min("screen", 6.5) },
      ],
    },
    {
      id: "must",
      ask: "What must it have?",
      many: true,
      answers: [
        { id: "5g", label: "5G", filters: yes("fiveG") },
        { id: "nfc", label: "NFC", filters: yes("nfc") },
        { id: "sd", label: "Memory card slot", filters: yes("sd") },
        {
          id: "wc",
          label: "Wireless charging",
          filters: yes("wirelessCharging"),
        },
        { id: "rb", label: "Removable battery", filters: yes("removable") },
      ],
    },
    recent,
  ],
  laptops: [
    {
      id: "use",
      ask: "What is it for?",
      answers: [
        {
          id: "code",
          label: "Software development",
          hint: "Cores and memory",
          weights: {
            processor: 5,
            memory: 5,
            display: 2,
            battery: 2,
            efficiency: 1,
          },
          filters: min("ram", 16),
        },
        {
          id: "study",
          label: "Study and office",
          hint: "Battery and low idle power",
          weights: {
            processor: 1,
            memory: 1,
            display: 1,
            battery: 5,
            efficiency: 5,
          },
        },
        {
          id: "travel",
          label: "Travel",
          hint: "Small screen, large battery",
          weights: {
            processor: 1,
            memory: 1,
            display: 1,
            battery: 6,
            efficiency: 5,
          },
          filters: max("screen", 14.1),
        },
        {
          id: "create",
          label: "Photo, video and 3D",
          hint: "Cores, memory and screen",
          weights: {
            processor: 5,
            memory: 4,
            display: 4,
            battery: 1,
            efficiency: 0,
          },
          filters: min("ram", 16),
        },
      ],
    },
    {
      id: "size",
      ask: "Which screen size?",
      answers: [
        any,
        { id: "s", label: "Up to 13.9 inches", filters: max("screen", 13.9) },
        {
          id: "m",
          label: "14 to 15 inches",
          filters: between("screen", 14, 15),
        },
        { id: "l", label: "Over 15 inches", filters: min("screen", 15.1) },
      ],
    },
    {
      id: "ram",
      ask: "How much memory?",
      answers: [
        any,
        { id: "16", label: "16 GB or more", filters: min("ram", 16) },
        { id: "32", label: "32 GB or more", filters: min("ram", 32) },
      ],
    },
    {
      id: "must",
      ask: "What must it have?",
      many: true,
      answers: [
        { id: "touch", label: "Touchscreen", filters: yes("touch") },
        { id: "npu", label: "NPU", filters: yes("npu") },
      ],
    },
  ],
  gpus: [
    {
      id: "use",
      ask: "What is it for?",
      answers: [
        {
          id: "ai",
          label: "Local AI models",
          hint: "Video memory first",
          weights: { rendering: 2, memory: 8, efficiency: 1 },
          filters: min("vram", 12),
        },
        {
          id: "3d",
          label: "3D rendering",
          hint: "Measured Blender results",
          weights: { rendering: 8, memory: 3, efficiency: 1 },
        },
        {
          id: "small",
          label: "A small or quiet PC",
          hint: "Work per watt",
          weights: { rendering: 2, memory: 1, efficiency: 6 },
          filters: max("tdp", 200),
        },
      ],
    },
    {
      id: "vram",
      ask: "How much video memory?",
      answers: [
        any,
        { id: "8", label: "8 GB or more", filters: min("vram", 8) },
        { id: "16", label: "16 GB or more", filters: min("vram", 16) },
        { id: "24", label: "24 GB or more", filters: min("vram", 24) },
      ],
    },
    {
      id: "power",
      ask: "Which power limit?",
      answers: [
        any,
        { id: "150", label: "Up to 150 W", filters: max("tdp", 150) },
        { id: "250", label: "Up to 250 W", filters: max("tdp", 250) },
      ],
    },
    {
      id: "maker",
      ask: "Which chip maker?",
      answers: [
        any,
        { id: "nv", label: "NVIDIA", filters: opt("maker", "NVIDIA") },
        { id: "amd", label: "AMD", filters: opt("maker", "AMD") },
        { id: "in", label: "Intel", filters: opt("maker", "Intel") },
      ],
    },
  ],
  cpus: [
    {
      id: "use",
      ask: "What is it for?",
      answers: [
        {
          id: "render",
          label: "Rendering and compiling",
          hint: "Measured Blender results",
          weights: { rendering: 7, cores: 3, clock: 1, cache: 1 },
        },
        {
          id: "game",
          label: "Games",
          hint: "Clock speed and cache",
          weights: { rendering: 1, cores: 1, clock: 5, cache: 5 },
          filters: min("cores", 6),
        },
        {
          id: "office",
          label: "Office and home",
          hint: "Low power with graphics built in",
          weights: { rendering: 2, cores: 1, clock: 3, cache: 1 },
          filters: { ...max("tdp", 65), ...yes("hasIgpu") },
        },
      ],
    },
    {
      id: "socket",
      ask: "Which socket?",
      answers: [
        any,
        { id: "am5", label: "AM5", filters: opt("socket", "AM5") },
        { id: "am4", label: "AM4", filters: opt("socket", "AM4") },
        { id: "1851", label: "LGA 1851", filters: opt("socket", "LGA 1851") },
        { id: "1700", label: "LGA 1700", filters: opt("socket", "LGA 1700") },
      ],
    },
    {
      id: "power",
      ask: "Which power limit?",
      answers: [
        any,
        { id: "65", label: "Up to 65 W", filters: max("tdp", 65) },
        { id: "125", label: "Up to 125 W", filters: max("tdp", 125) },
      ],
    },
  ],
  monitors: [
    {
      id: "use",
      ask: "What is it for?",
      answers: [
        {
          id: "code",
          label: "Programming and text",
          hint: "Sharpness",
          weights: { sharpness: 7, speed: 1, brightness: 1 },
          filters: min("ppi", 100),
        },
        {
          id: "game",
          label: "Fast games",
          hint: "Refresh rate",
          weights: { sharpness: 1, speed: 7, brightness: 1 },
          filters: min("refresh", 144),
        },
        {
          id: "bright",
          label: "A bright room",
          hint: "Brightness",
          weights: { sharpness: 1, speed: 1, brightness: 7 },
        },
      ],
    },
    {
      id: "size",
      ask: "Which size?",
      answers: [
        any,
        { id: "24", label: "Up to 25 inches", filters: max("screen", 25) },
        {
          id: "27",
          label: "26 to 28 inches",
          filters: between("screen", 26, 28.9),
        },
        { id: "32", label: "Over 29 inches", filters: min("screen", 29) },
      ],
    },
    {
      id: "panel",
      ask: "Which panel?",
      answers: [
        any,
        {
          id: "oled",
          label: "OLED",
          filters: opt("panel", "OLED", "QD-OLED", "WOLED"),
        },
        { id: "ips", label: "IPS", filters: opt("panel", "IPS") },
        { id: "va", label: "VA", filters: opt("panel", "VA") },
      ],
    },
  ],
};

export type Pick = { row: Row; score: number; reasons: string[] };
export type Found = { picks: Pick[]; total: number; relaxed: string[] };
function merge(a: Filters, b?: Filters): Filters {
  if (!b) return a;
  const numbers = { ...a.numbers };
  for (const [k, r] of Object.entries(b.numbers ?? {}))
    numbers[k] = {
      min: Math.max(numbers[k]?.min ?? -Infinity, r.min ?? -Infinity),
      max: Math.min(numbers[k]?.max ?? Infinity, r.max ?? Infinity),
    };
  for (const r of Object.values(numbers)) {
    if (r.min === -Infinity) delete r.min;
    if (r.max === Infinity) delete r.max;
  }
  return {
    ...a,
    ...b,
    numbers,
    options: { ...a.options, ...b.options },
    flags: { ...a.flags, ...b.flags },
  };
}
/** Ranks with fixed rules. The same answers always give the same list. */
export function find(
  category: TechCategory,
  rows: Row[],
  chosen: Record<string, string[]>,
  brands: string[] = [],
): Found {
  const questions = FINDERS[category.slug] ?? [];
  const answers = questions.flatMap((q) =>
    q.answers
      .filter((a) => chosen[q.id]?.includes(a.id))
      .map((a) => ({ q, a })),
  );
  const weights = answers.find((x) => x.a.weights)?.a.weights;
  const relaxed: string[] = [];
  const run = (list: typeof answers) =>
    filterRows(
      rows,
      list.reduce<Filters>(
        (f, x) => merge(f, x.a.filters),
        brands.length ? { brands } : {},
      ),
    ).filter((r) => category.slug !== "gpus" || r.k === "chip");
  let active = answers;
  let hits = run(active);
  // Too strict? Drop the last answers first and say so.
  while (hits.length < 3 && active.length > 1) {
    relaxed.push(active.at(-1)!.a.label);
    active = active.slice(0, -1);
    hits = run(active);
  }
  const top = category.score ?? [];
  const picks = hits
    .flatMap((row) => {
      const score = overall(category, row.g ?? {}, weights);
      return score === undefined ? [] : [{ row, score }];
    })
    .sort(
      (a, b) =>
        b.score - a.score ||
        b.row.c - a.row.c ||
        a.row.n.localeCompare(b.row.n),
    )
    .slice(0, 12)
    .map(({ row, score }) => ({
      row,
      score,
      reasons: top
        .filter(
          (g) =>
            (weights?.[g.key] ?? g.weight) > 0 && (row.g?.[g.key] ?? 0) >= 60,
        )
        .sort(
          (a, b) =>
            (weights?.[b.key] ?? b.weight) * row.g![b.key]! -
            (weights?.[a.key] ?? a.weight) * row.g![a.key]!,
        )
        .slice(0, 3)
        .map((g) => {
          const def = category.specs.find((s) => s.key === g.from[0]);
          const value = def && formatValue(def, row.v[def.key]);
          return `${g.title}: ahead of ${row.g![g.key]}% of the catalogue${value ? ` (${value})` : ""}`;
        }),
    }));
  return { picks, total: hits.length, relaxed };
}
