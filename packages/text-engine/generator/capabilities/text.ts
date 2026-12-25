/** Group D: text and naming generators. */
import {
  boolean,
  number,
  ok,
  optionalBoolean,
  optionalNumber,
  optionalString,
  seededRandom,
  select,
  text,
  titleCase,
} from "../core.ts";
import {
  brandName,
  businessName,
  characterName,
  domainIdeas,
  loremIpsum,
  paragraph,
  projectName,
  sentence,
  username,
  wordList,
} from "../naming.ts";
import { jsonArtifact, textArtifact, type CapabilityDraft } from "./shared.ts";

function textList(
  values: string[],
  name: string,
  details: Record<string, string | number | boolean | null>,
  warnings: string[] = [],
) {
  return ok(values.join("\n"), "text", details, {
    table: {
      columns: ["#", "Value"],
      rows: values.map((value, index) => [index + 1, value]),
    },
    artifacts: [
      textArtifact(name, values.join("\n")),
      jsonArtifact(name, values),
    ],
    warnings,
    assumptions: [],
  });
}

function uniqueValues(
  count: number,
  make: () => string,
  label: string,
): string[] {
  const values = new Set<string>();
  let attempts = 0;
  while (values.size < count) {
    if (attempts++ > count * 60)
      throw new Error(
        `Could not produce ${count} unique ${label}. Reduce the count or change the seed.`,
      );
    values.add(make());
  }
  return [...values];
}

const lorem: CapabilityDraft = {
  id: "lorem_ipsum",
  label: "Lorem Ipsum Generator",
  description:
    "Generate classic placeholder paragraphs for layouts and mockups.",
  keywords: ["lorem", "ipsum", "placeholder", "text"],
  fields: [
    number("paragraphs", "Paragraphs", 3, 1, 10),
    number("sentences", "Sentences per paragraph", 4, 1, 10),
    number("words", "Words per sentence", 12, 4, 30),
    boolean("startWithLorem", "Start with “Lorem ipsum”", true),
    text("seed", "Seed", "utilora"),
  ],
  example: { paragraphs: 2, sentences: 3, seed: "utilora" },
  assumptions: ["Lorem ipsum is placeholders, not meaningful copy."],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const output = loremIpsum({
      paragraphs: optionalNumber(input, "paragraphs", 3, 1, 10),
      sentences: optionalNumber(input, "sentences", 4, 1, 10),
      words: optionalNumber(input, "words", 12, 4, 30),
      startWithLorem: optionalBoolean(input, "startWithLorem", true),
      random: seededRandom(optionalString(input, "seed", "utilora", 100)),
    });
    return ok(
      output,
      "text",
      {
        paragraphs: optionalNumber(input, "paragraphs", 3, 1, 10),
        words: output.split(/\s+/).filter(Boolean).length,
      },
      {
        artifacts: [textArtifact("lorem-ipsum", output)],
        assumptions: ["Deterministic for the same seed and settings."],
      },
    );
  },
};

const randomWord: CapabilityDraft = {
  id: "random_word",
  label: "Random Word Generator",
  description:
    "Draw words from a curated list, filtered by part of speech and length.",
  keywords: ["random", "word", "vocabulary"],
  fields: [
    number("count", "How many", 12, 1, 100),
    select("partOfSpeech", "Part of speech", "any", [
      "any",
      "noun",
      "verb",
      "adjective",
      "adverb",
    ]),
    number("minLength", "Minimum length", 0, 0, 20),
    number("maxLength", "Maximum length", 20, 1, 30),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 10, partOfSpeech: "noun" },
  assumptions: [
    "The curated list is intentionally small and not a dictionary.",
  ],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const count = optionalNumber(input, "count", 12, 1, 100);
    const part = optionalString(input, "partOfSpeech", "any");
    const min = optionalNumber(input, "minLength", 0, 0, 20);
    const max = optionalNumber(input, "maxLength", 20, 1, 30);
    if (min > max)
      throw new Error("Minimum length cannot exceed maximum length.");
    const pool = wordList(part as "any").filter(
      (word) => word.length >= min && word.length <= max,
    );
    if (!pool.length) throw new Error("No words match those filters.");
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const values = Array.from(
      { length: count },
      () => pool[Math.floor(random() * pool.length)] as string,
    );
    return textList(values, "random-words", {
      count,
      pool: pool.length,
      partOfSpeech: part,
    });
  },
};

const randomSentence: CapabilityDraft = {
  id: "random_sentence",
  label: "Random Sentence Generator",
  description: "Compose placeholder sentences of a chosen length.",
  keywords: ["random", "sentence", "placeholder"],
  fields: [
    number("count", "Sentences", 5, 1, 50),
    number("words", "Words per sentence", 12, 4, 40),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 3, words: 12 },
  assumptions: ["Sentences are lorem-style placeholders."],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const count = optionalNumber(input, "count", 5, 1, 50);
    const words = optionalNumber(input, "words", 12, 4, 40);
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const values = Array.from({ length: count }, () => sentence(random, words));
    return textList(values, "random-sentences", { count, words });
  },
};

const randomParagraph: CapabilityDraft = {
  id: "random_paragraph",
  label: "Random Paragraph Generator",
  description: "Generate multi-sentence placeholder paragraphs.",
  keywords: ["random", "paragraph", "placeholder"],
  fields: [
    number("count", "Paragraphs", 3, 1, 20),
    number("sentences", "Sentences per paragraph", 4, 1, 10),
    number("words", "Words per sentence", 12, 4, 40),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 2, sentences: 4 },
  assumptions: ["Paragraphs are lorem-style placeholders."],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const count = optionalNumber(input, "count", 3, 1, 20);
    const sentences = optionalNumber(input, "sentences", 4, 1, 10);
    const words = optionalNumber(input, "words", 12, 4, 40);
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const values = Array.from({ length: count }, () =>
      paragraph(random, sentences, words),
    );
    return ok(
      values.join("\n\n"),
      "text",
      { paragraphs: count },
      {
        artifacts: [textArtifact("random-paragraphs", values.join("\n\n"))],
      },
    );
  },
};

const userNames: CapabilityDraft = {
  id: "username",
  label: "Username Generator",
  description: "Invent available-looking usernames in several styles.",
  keywords: ["username", "handle", "gaming", "social"],
  fields: [
    select("style", "Style", "playful", ["playful", "professional", "gamer"]),
    text("separator", "Separator", "_"),
    boolean("suffix", "Add a number", true),
    number("count", "How many", 10, 1, 50),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 8, style: "playful" },
  assumptions: ["Usernames are not checked for availability on any platform."],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const count = optionalNumber(input, "count", 10, 1, 50);
    const style = optionalString(input, "style", "playful") as
      "playful" | "professional" | "gamer";
    if (!["playful", "professional", "gamer"].includes(style))
      throw new Error("Unknown username style.");
    const separator = optionalString(input, "separator", "_", 3);
    const suffix = optionalBoolean(input, "suffix", true);
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const values = uniqueValues(
      count,
      () => username(style, separator, suffix, random),
      "usernames",
    );
    return textList(values, "usernames", { count, style }, [
      "Availability on any service is not verified.",
    ]);
  },
};

const businessNames: CapabilityDraft = {
  id: "business_name",
  label: "Business Name Generator",
  description: "Generate industry-aware business name ideas.",
  keywords: ["business", "name", "brand", "startup"],
  fields: [
    select("industry", "Industry", "technology", [
      "technology",
      "coffee",
      "fitness",
      "finance",
      "creative",
      "health",
      "legal",
      "generic",
    ]),
    select("style", "Style", "modern", ["modern", "classic", "playful"]),
    number("count", "How many", 10, 1, 40),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 8, industry: "technology" },
  assumptions: [
    "Names are not trademark-checked or checked for domain availability.",
  ],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const count = optionalNumber(input, "count", 10, 1, 40);
    const industry = optionalString(input, "industry", "technology");
    const style = optionalString(input, "style", "modern") as
      "modern" | "classic" | "playful";
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const values = uniqueValues(
      count,
      () => businessName(industry, style, random),
      "business names",
    );
    return textList(values, "business-names", { count, industry, style }, [
      "Trademark and domain availability are not verified.",
    ]);
  },
};

const brandNames: CapabilityDraft = {
  id: "brand_name",
  label: "Brand Name Generator",
  description: "Generate short brand names from a keyword.",
  keywords: ["brand", "name", "marketing"],
  fields: [
    text("keyword", "Keyword", "lumen"),
    select("style", "Style", "modern", ["modern", "classic", "playful"]),
    number("count", "How many", 10, 1, 40),
    text("seed", "Seed", "utilora"),
  ],
  example: { keyword: "lumen", count: 8 },
  assumptions: [
    "Brand names are ideas only; trademark clearance is required before use.",
  ],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const keyword = optionalString(input, "keyword", "lumen", 60);
    const style = optionalString(input, "style", "modern") as
      "modern" | "classic" | "playful";
    const count = optionalNumber(input, "count", 10, 1, 40);
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const values = uniqueValues(
      count,
      () => brandName(keyword, style, random),
      "brand names",
    );
    return textList(values, "brand-names", { count, style }, [
      "Trademark and domain availability are not verified.",
    ]);
  },
};

const projectNames: CapabilityDraft = {
  id: "project_name",
  label: "Project Name Generator",
  description: "Name an app, library or company project.",
  keywords: ["project", "name", "app", "library"],
  fields: [
    select("kind", "Project type", "app", ["app", "library", "company"]),
    text("keyword", "Keyword (optional)", "orbit"),
    number("count", "How many", 10, 1, 40),
    text("seed", "Seed", "utilora"),
  ],
  example: { kind: "app", keyword: "orbit", count: 8 },
  assumptions: ["Names are not checked for availability."],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const kind = optionalString(input, "kind", "app") as
      "app" | "library" | "company";
    if (!["app", "library", "company"].includes(kind))
      throw new Error("Unknown project type.");
    const keyword = optionalString(input, "keyword", "", 60);
    const count = optionalNumber(input, "count", 10, 1, 40);
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const values = uniqueValues(
      count,
      () => projectName(kind, keyword, random),
      "project names",
    );
    return textList(values, "project-names", { count, kind });
  },
};

const domainIdeasCapability: CapabilityDraft = {
  id: "domain_idea",
  label: "Domain Name Idea Generator",
  description: "Combine a keyword with common TLDs into domain ideas.",
  keywords: ["domain", "name", "startup", "website"],
  fields: [
    text("keyword", "Keyword", "orbit"),
    text("tlds", "TLDs", ".com, .io, .dev, .app"),
    number("count", "How many", 10, 1, 30),
    text("seed", "Seed", "utilora"),
  ],
  example: { keyword: "orbit", count: 8 },
  assumptions: ["Domain availability and pricing are not checked."],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const keyword = optionalString(input, "keyword", "orbit", 60);
    const tlds = optionalString(input, "tlds", ".com, .io, .dev, .app", 120)
      .split(",")
      .map((tld) => tld.trim())
      .filter(Boolean);
    const count = optionalNumber(input, "count", 10, 1, 30);
    const values = domainIdeas(
      keyword,
      tlds,
      count,
      seededRandom(optionalString(input, "seed", "utilora", 100)),
    );
    return textList(values, "domain-ideas", { count, tlds: tlds.length }, [
      "Registrar availability, pricing and trademark status are not verified.",
    ]);
  },
};

const characterNames: CapabilityDraft = {
  id: "character_name",
  label: "Character Name Generator",
  description: "Create character names for fiction by genre.",
  keywords: ["character", "name", "fiction", "writing"],
  fields: [
    select("genre", "Genre", "fantasy", [
      "fantasy",
      "scifi",
      "modern",
      "historical",
    ]),
    number("count", "How many", 10, 1, 50),
    boolean("includeTitle", "Include titles", false),
    text("seed", "Seed", "utilora"),
  ],
  example: { genre: "fantasy", count: 8 },
  assumptions: [
    "Names are fictional combinations and may coincide with real people.",
  ],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const genre = optionalString(input, "genre", "fantasy");
    const count = optionalNumber(input, "count", 10, 1, 50);
    const values = characterName(
      genre,
      count,
      optionalBoolean(input, "includeTitle", false),
      seededRandom(optionalString(input, "seed", "utilora", 100)),
    );
    return textList(values, "character-names", { count, genre });
  },
};

export const TEXT_CAPABILITIES: CapabilityDraft[] = [
  lorem,
  randomWord,
  randomSentence,
  randomParagraph,
  userNames,
  businessNames,
  brandNames,
  projectNames,
  domainIdeasCapability,
  characterNames,
];

export { titleCase };
