/** Curated word lists and text/naming generation. */
import { pick, titleCase } from "./core.ts";

export const LOREM_WORDS =
  "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat duis aute irure in reprehenderit voluptate velit esse cillum fugiat nulla pariatur excepteur sint occaecat cupidatat non proident sunt culpa qui officia deserunt mollit anim id est laborum curabitur pretium tincidunt lacus nulla gravida orci a odio nullam varius turpis commodo".split(
    " ",
  );

type Word = { word: string; tag: "noun" | "verb" | "adjective" | "adverb" };

const WORDS: Word[] = [
  ["amber", "adjective"],
  ["ancient", "adjective"],
  ["brisk", "adjective"],
  ["calm", "adjective"],
  ["clever", "adjective"],
  ["cobalt", "adjective"],
  ["crisp", "adjective"],
  ["daring", "adjective"],
  ["eager", "adjective"],
  ["electric", "adjective"],
  ["faint", "adjective"],
  ["gentle", "adjective"],
  ["golden", "adjective"],
  ["hidden", "adjective"],
  ["idle", "adjective"],
  ["jagged", "adjective"],
  ["keen", "adjective"],
  ["lively", "adjective"],
  ["lunar", "adjective"],
  ["misty", "adjective"],
  ["noble", "adjective"],
  ["quiet", "adjective"],
  ["rapid", "adjective"],
  ["rustic", "adjective"],
  ["silent", "adjective"],
  ["solar", "adjective"],
  ["sturdy", "adjective"],
  ["subtle", "adjective"],
  ["tidal", "adjective"],
  ["vivid", "adjective"],
  ["warm", "adjective"],
  ["wild", "adjective"],
  ["forest", "noun"],
  ["harbor", "noun"],
  ["meadow", "noun"],
  ["compass", "noun"],
  ["lantern", "noun"],
  ["river", "noun"],
  ["summit", "noun"],
  ["ember", "noun"],
  ["orbit", "noun"],
  ["canyon", "noun"],
  ["feather", "noun"],
  ["garden", "noun"],
  ["island", "noun"],
  ["kite", "noun"],
  ["mosaic", "noun"],
  ["needle", "noun"],
  ["ocean", "noun"],
  ["pebble", "noun"],
  ["quartz", "noun"],
  ["ridge", "noun"],
  ["sparrow", "noun"],
  ["thunder", "noun"],
  ["valley", "noun"],
  ["willow", "noun"],
  ["anchor", "noun"],
  ["beacon", "noun"],
  ["cipher", "noun"],
  ["drift", "noun"],
  ["falcon", "noun"],
  ["glacier", "noun"],
  ["horizon", "noun"],
  ["ivory", "noun"],
  ["journey", "noun"],
  ["kelp", "noun"],
  ["ledger", "noun"],
  ["monolith", "noun"],
  ["nectar", "noun"],
  ["obsidian", "noun"],
  ["prism", "noun"],
  ["quiver", "noun"],
  ["raven", "noun"],
  ["signal", "noun"],
  ["tundra", "noun"],
  ["umbra", "noun"],
  ["vessel", "noun"],
  ["whisper", "noun"],
  ["zenith", "noun"],
  ["atlas", "noun"],
  ["bloom", "verb"],
  ["carve", "verb"],
  ["drift", "verb"],
  ["explore", "verb"],
  ["forge", "verb"],
  ["gather", "verb"],
  ["hover", "verb"],
  ["ignite", "verb"],
  ["journey", "verb"],
  ["kindle", "verb"],
  ["listen", "verb"],
  ["measure", "verb"],
  ["navigate", "verb"],
  ["observe", "verb"],
  ["paint", "verb"],
  ["question", "verb"],
  ["reshape", "verb"],
  ["sketch", "verb"],
  ["trace", "verb"],
  ["unfold", "verb"],
  ["venture", "verb"],
  ["wander", "verb"],
  ["weave", "verb"],
  ["yield", "verb"],
  ["boldly", "adverb"],
  ["calmly", "adverb"],
  ["eagerly", "adverb"],
  ["gently", "adverb"],
  ["keenly", "adverb"],
  ["lightly", "adverb"],
  ["quickly", "adverb"],
  ["slowly", "adverb"],
  ["softly", "adverb"],
  ["warmly", "adverb"],
].map(([word, tag]) => ({ word, tag }) as Word);

export function wordList(tag?: Word["tag"] | "any"): string[] {
  return WORDS.filter((item) => !tag || tag === "any" || item.tag === tag).map(
    (item) => item.word,
  );
}

export function loremWords(
  count: number,
  random: () => number,
  startWithLorem: boolean,
): string[] {
  const words = Array.from({ length: count }, () => pick(LOREM_WORDS, random));
  if (startWithLorem && count >= 2) {
    words[0] = "Lorem";
    words[1] = "ipsum";
  }
  return words;
}

export function sentence(random: () => number, wordCount = 12): string {
  const words = loremWords(Math.max(3, wordCount), random, false);
  const text = words.join(" ");
  return `${text.charAt(0).toUpperCase()}${text.slice(1)}.`;
}

export function paragraph(
  random: () => number,
  sentenceCount = 4,
  wordsPerSentence = 12,
): string {
  return Array.from({ length: sentenceCount }, () =>
    sentence(random, wordsPerSentence + Math.floor(random() * 5)),
  ).join(" ");
}

export function loremIpsum(options: {
  paragraphs: number;
  sentences: number;
  words: number;
  startWithLorem: boolean;
  random: () => number;
}): string {
  return Array.from({ length: options.paragraphs }, (_, index) => {
    if (index === 0 && options.startWithLorem) {
      const first = sentence(options.random, options.words);
      const rest = Array.from({ length: options.sentences - 1 }, () =>
        sentence(options.random, options.words),
      ).join(" ");
      return `Lorem ipsum dolor sit amet, consectetur adipiscing elit. ${rest || first}`;
    }
    return Array.from({ length: options.sentences }, () =>
      sentence(options.random, options.words),
    ).join(" ");
  }).join("\n\n");
}

export const USERNAME_ADJECTIVES = [
  "swift",
  "quiet",
  "neon",
  "wild",
  "clever",
  "lunar",
  "bold",
  "misty",
  "atomic",
  "vivid",
  "hidden",
  "rapid",
  "golden",
  "silent",
  "electric",
  "rustic",
  "tidal",
  "noble",
];
export const USERNAME_NOUNS = [
  "fox",
  "otter",
  "comet",
  "harbor",
  "ember",
  "falcon",
  "willow",
  "cipher",
  "orbit",
  "ridge",
  "sparrow",
  "quartz",
  "lantern",
  "meadow",
  "raven",
  "summit",
  "kite",
  "prism",
];

export function username(
  style: "playful" | "professional" | "gamer",
  separator: string,
  suffix: boolean,
  random: () => number,
): string {
  const adjective = pick(USERNAME_ADJECTIVES, random);
  const noun = pick(USERNAME_NOUNS, random);
  const numberSuffix = suffix ? String(1 + Math.floor(random() * 99)) : "";
  if (style === "professional")
    return `${titleCase(adjective)}${separator}${titleCase(noun)}${numberSuffix}`;
  if (style === "gamer")
    return `${adjective}${separator}${noun}${numberSuffix || String(1 + Math.floor(random() * 999))}`;
  return `${adjective}${separator}${noun}${numberSuffix}`;
}

export const BUSINESS_PARTS: Record<
  string,
  { first: string[]; second: string[]; suffix: string[] }
> = {
  technology: {
    first: [
      "Byte",
      "Cloud",
      "Signal",
      "Nova",
      "Stack",
      "Pixel",
      "Loop",
      "Vector",
    ],
    second: [
      "Forge",
      "Labs",
      "Works",
      "Systems",
      "Layer",
      "Grid",
      "Path",
      "Core",
    ],
    suffix: ["Technologies", "Labs", "Systems"],
  },
  coffee: {
    first: ["Ember", "Morning", "Copper", "Velvet", "Quiet", "Harvest"],
    second: ["Roast", "Brew", "Bean", "Cup", "Grounds", "Press"],
    suffix: ["Coffee", "Roasters", "Brewing Co."],
  },
  fitness: {
    first: ["Iron", "Peak", "Momentum", "Stride", "Core", "Summit"],
    second: ["Motion", "Strength", "Studio", "Athletics", "Training", "Flow"],
    suffix: ["Fitness", "Athletics", "Training"],
  },
  finance: {
    first: ["Ledger", "North", "Clear", "Anchor", "Summit", "Bright"],
    second: ["Capital", "Advisory", "Partners", "Trust", "Metrics", "Bridge"],
    suffix: ["Financial", "Capital", "Advisors"],
  },
  creative: {
    first: ["Studio", "Ink", "Canvas", "Mosaic", "Prism", "Paper"],
    second: ["House", "Collective", "Works", "Atelier", "Craft", "Field"],
    suffix: ["Studio", "Collective", "Creative"],
  },
  health: {
    first: ["Well", "Verdant", "Calm", "Pulse", "Bloom", "Root"],
    second: ["Clinic", "Care", "Health", "Path", "Balance", "Practice"],
    suffix: ["Health", "Wellness", "Care"],
  },
  legal: {
    first: ["Meridian", "Stone", "Harbor", "Crown", "Cedar", "Summit"],
    second: ["Law", "Legal", "Counsel", "Group", "Partners", "Chambers"],
    suffix: ["Law Group", "Legal", "Counsel"],
  },
  generic: {
    first: [
      "North",
      "Bright",
      "Ridge",
      "Copper",
      "Willow",
      "Summit",
      "River",
      "Quartz",
    ],
    second: [
      "Works",
      "Company",
      "Group",
      "Studio",
      "Trading",
      "Collective",
      "Labs",
      "Partners",
    ],
    suffix: ["Co.", "Group", "Studio"],
  },
};

export function businessName(
  industry: string,
  style: "modern" | "classic" | "playful",
  random: () => number,
): string {
  const parts = BUSINESS_PARTS[industry] ?? BUSINESS_PARTS.generic!;
  const first = pick(parts.first, random);
  const second = pick(parts.second, random);
  const suffix = pick(parts.suffix, random);
  if (style === "classic") return `${first} ${second} ${suffix}`;
  if (style === "playful") return `${first}${second} Co.`;
  return `${first} ${second}`;
}

export function brandName(
  keyword: string,
  style: "modern" | "classic" | "playful",
  random: () => number,
): string {
  const root = keyword.trim() || pick(USERNAME_NOUNS, random);
  const clean = titleCase(root.replace(/[^a-zA-Z0-9]/g, ""));
  const adjective = titleCase(pick(USERNAME_ADJECTIVES, random));
  const noun = titleCase(pick(USERNAME_NOUNS, random));
  const shape = Math.floor(random() * 3);
  if (style === "classic")
    return shape === 0
      ? `${clean} & ${noun}`
      : shape === 1
        ? `${clean} ${noun}`
        : `${adjective} ${clean}`;
  if (style === "playful")
    return shape === 0
      ? `${clean}${pick(["ly", "ify", "oo", "pop", "zilla"], random)}`
      : `${adjective}${clean}`;
  return shape === 0
    ? `${clean}${pick(["labs", "io", "base", "flow", "works", "kit", "hq"], random)}`
    : shape === 1
      ? `${clean}${noun}`
      : `${adjective}${clean}`;
}

export function projectName(
  kind: "app" | "library" | "company",
  keyword: string,
  random: () => number,
): string {
  const root = keyword.trim() || pick(WORDS, random).word;
  const adjective = pick(USERNAME_ADJECTIVES, random);
  const noun = pick(USERNAME_NOUNS, random);
  if (kind === "library")
    return `${root.replace(/\s+/g, "-").toLowerCase()}-${pick(["kit", "core", "js", "ts"], random)}`;
  if (kind === "company") return `${titleCase(root)} ${titleCase(noun)}`;
  return `${titleCase(adjective)} ${titleCase(root)}`;
}

export const DOMAIN_TLDS = [
  ".com",
  ".io",
  ".dev",
  ".app",
  ".co",
  ".tools",
] as const;

export function domainIdeas(
  keyword: string,
  tlds: readonly string[],
  count: number,
  random: () => number,
): string[] {
  const root = (keyword.trim() || "utilora")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
  const variants = [
    root,
    `get${root}`,
    `${root}hq`,
    `${root}app`,
    `try${root}`,
    `${root}lab`,
    `${root}kit`,
    `${root}studio`,
  ];
  const chosen = new Set<string>();
  while (chosen.size < count && chosen.size < variants.length * tlds.length) {
    const variant = pick(variants, random);
    const tld = pick(tlds.length ? tlds : DOMAIN_TLDS, random);
    chosen.add(`${variant}${tld.startsWith(".") ? tld : `.${tld}`}`);
  }
  return [...chosen].slice(0, count);
}

const CHARACTER_NAMES: Record<
  string,
  { first: string[]; last: string[]; titles: string[] }
> = {
  fantasy: {
    first: [
      "Aelric",
      "Briar",
      "Caelen",
      "Dara",
      "Elowen",
      "Fen",
      "Isolde",
      "Kael",
      "Lyra",
      "Maelis",
      "Orin",
      "Sable",
      "Thorne",
      "Wren",
    ],
    last: [
      "Ashvale",
      "Blackthorn",
      "Duskriver",
      "Emberfall",
      "Frostmere",
      "Goldleaf",
      "Ironwood",
      "Moonhollow",
      "Stormwatch",
      "Thistledown",
    ],
    titles: ["the Bold", "of the Vale", "the Quiet Blade", "Keeper of Embers"],
  },
  scifi: {
    first: [
      "Arin",
      "Cyra",
      "Dax",
      "Echo",
      "Juno",
      "Kai",
      "Nova",
      "Orion",
      "Rhea",
      "Sable",
      "Tamsin",
      "Vex",
      "Wren",
      "Zara",
    ],
    last: [
      "Calder",
      "Dune",
      "Halcyon",
      "Kepler",
      "Mercer",
      "Nakamura",
      "Okafor",
      "Solace",
      "Vance",
      "Winters",
    ],
    titles: ["Captain", "Dr.", "Engineer", "Navigator", "Agent"],
  },
  modern: {
    first: [
      "Alex",
      "Bianca",
      "Dev",
      "Elena",
      "Harper",
      "Jonah",
      "Maya",
      "Noah",
      "Priya",
      "Ravi",
      "Sofia",
      "Theo",
      "Zoe",
      "Marcus",
    ],
    last: [
      "Bennett",
      "Castillo",
      "Chen",
      "Fischer",
      "Hughes",
      "Ibrahim",
      "Nakamura",
      "Okafor",
      "Patel",
      "Reyes",
      "Sharma",
      "Silva",
    ],
    titles: ["Mr.", "Ms.", "Dr.", "Prof."],
  },
  historical: {
    first: [
      "Adelaide",
      "Beatrix",
      "Cedric",
      "Edmund",
      "Eleanor",
      "Frederick",
      "Genevieve",
      "Henry",
      "Isadora",
      "Leopold",
      "Marguerite",
      "Rupert",
    ],
    last: [
      "Ashford",
      "Blackwood",
      "Cholmondeley",
      "Fairbanks",
      "Hastings",
      "Pemberton",
      "Sinclair",
      "Thornton",
      "Whitmore",
      "Winslow",
    ],
    titles: ["Lady", "Lord", "Sir", "Dame", "Colonel"],
  },
};

export function characterName(
  genre: string,
  count: number,
  includeTitle: boolean,
  random: () => number,
): string[] {
  const pool = CHARACTER_NAMES[genre] ?? CHARACTER_NAMES.modern!;
  return Array.from({ length: count }, () => {
    const title = includeTitle ? `${pick(pool.titles, random)} ` : "";
    return `${title}${pick(pool.first, random)} ${pick(pool.last, random)}`;
  });
}
