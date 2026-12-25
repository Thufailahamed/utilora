/**
 * Writing helpers: URL slugs and deterministic Lorem Ipsum generation.
 */
import { removeAccents } from "./cleaning.ts";
import { pick, seededRandom } from "./random.ts";

export type SlugOptions = {
  separator?: "-" | "_";
  lowercase?: boolean;
  /** Transliterate and drop non-ASCII letters. Falls back to Unicode if empty. */
  asciiOnly?: boolean;
  maxLength?: number;
};

export function slugify(text: string, options: SlugOptions = {}): string {
  const {
    separator = "-",
    lowercase = true,
    asciiOnly = true,
    maxLength = 80,
  } = options;
  const build = (value: string) => {
    let output = value.normalize("NFKD").replace(/\p{M}/gu, "");
    if (asciiOnly) output = removeAccents(output, { transliterate: true });
    output = output.replace(/[^\p{L}\p{N}]+/gu, separator);
    output = output.replace(
      new RegExp(
        `^${separator === "-" ? "-" : "_"}+|${separator === "-" ? "-" : "_"}+$`,
        "g",
      ),
      "",
    );
    if (lowercase) output = output.toLocaleLowerCase();
    return output
      .slice(0, Math.max(1, Math.min(200, maxLength)))
      .replace(new RegExp(`${separator}$`), "");
  };
  let slug = build(text);
  if (!slug && asciiOnly) {
    // Do not return an empty slug for non-Latin scripts; keep the script.
    slug = text
      .normalize("NFC")
      .replace(/[^\p{L}\p{N}]+/gu, separator)
      .replace(new RegExp(`^${separator}+|${separator}+$`, "g"), "");
    if (lowercase) slug = slug.toLocaleLowerCase();
    slug = slug.slice(0, maxLength);
  }
  return slug;
}

export const LOREM_WORDS = [
  "lorem",
  "ipsum",
  "dolor",
  "sit",
  "amet",
  "consectetur",
  "adipiscing",
  "elit",
  "sed",
  "do",
  "eiusmod",
  "tempor",
  "incididunt",
  "ut",
  "labore",
  "et",
  "dolore",
  "magna",
  "aliqua",
  "enim",
  "ad",
  "minim",
  "veniam",
  "quis",
  "nostrud",
  "exercitation",
  "ullamco",
  "laboris",
  "nisi",
  "aliquip",
  "ex",
  "ea",
  "commodo",
  "consequat",
  "duis",
  "aute",
  "irure",
  "in",
  "reprehenderit",
  "voluptate",
  "velit",
  "esse",
  "cillum",
  "fugiat",
  "nulla",
  "pariatur",
  "excepteur",
  "sint",
  "occaecat",
  "cupidatat",
  "non",
  "proident",
  "sunt",
  "culpa",
  "qui",
  "officia",
  "deserunt",
  "mollit",
  "anim",
  "id",
  "est",
  "laborum",
];

export type LoremOptions = {
  paragraphs?: number;
  sentencesPerParagraph?: number;
  wordsPerSentence?: number;
  startWithLorem?: boolean;
  seed?: number;
};

export function generateLoremIpsum(options: LoremOptions = {}): string {
  const {
    paragraphs = 3,
    sentencesPerParagraph = 4,
    wordsPerSentence = 12,
    startWithLorem = true,
    seed = 1,
  } = options;
  const random = seededRandom(seed);
  const paragraphCount = Math.min(50, Math.max(1, Math.trunc(paragraphs)));
  const sentenceCount = Math.min(
    30,
    Math.max(1, Math.trunc(sentencesPerParagraph)),
  );
  const wordCount = Math.min(60, Math.max(3, Math.trunc(wordsPerSentence)));
  const output: string[] = [];
  for (let p = 0; p < paragraphCount; p += 1) {
    const sentences: string[] = [];
    for (let s = 0; s < sentenceCount; s += 1) {
      const words: string[] = [];
      for (let w = 0; w < wordCount; w += 1) {
        if (p === 0 && s === 0 && w === 0 && startWithLorem)
          words.push("Lorem");
        else if (p === 0 && s === 0 && w === 1 && startWithLorem)
          words.push("ipsum");
        else words.push(pick(LOREM_WORDS, random));
      }
      const sentence = words.join(" ");
      sentences.push(
        sentence.charAt(0).toUpperCase() + sentence.slice(1) + ".",
      );
    }
    output.push(sentences.join(" "));
  }
  return output.join("\n\n");
}
