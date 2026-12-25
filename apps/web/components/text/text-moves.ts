import {
  addLineNumbers,
  collapseWhitespace,
  dedupeLines,
  extractEmails,
  extractNumbers,
  extractUniqueWords,
  extractUrls,
  joinLines,
  removeAccents,
  removeEmojis,
  removeEmptyLines,
  removeLineBreaks,
  removeNumbers,
  removePunctuation,
  reverseLines,
  shuffleLines,
  slugify,
  sortLines,
  textToBinary,
  textToHex,
  textToMorse,
  toCamelCase,
  toKebabCase,
  toLowerCase,
  toSentenceCase,
  toSnakeCase,
  toTitleCase,
  toUpperCase,
} from "@utilora/text-engine";

export type Move = { label: string; run: (text: string) => string };

/** Each move takes the whole text and gives a new one. Undo brings it back. */
export const MOVES: { title: string; moves: Move[] }[] = [
  {
    title: "Case",
    moves: [
      { label: "Sentence case", run: (text) => toSentenceCase(text) },
      { label: "Title Case", run: (text) => toTitleCase(text) },
      { label: "UPPERCASE", run: (text) => toUpperCase(text) },
      { label: "lowercase", run: (text) => toLowerCase(text) },
    ],
  },
  {
    title: "Lines",
    moves: [
      { label: "Sort A to Z", run: (text) => sortLines(text) },
      { label: "Remove repeats", run: (text) => dedupeLines(text) },
      {
        label: "Remove empty",
        run: (text) => removeEmptyLines(text, { trim: true }),
      },
      { label: "Number them", run: (text) => addLineNumbers(text) },
      { label: "Reverse", run: (text) => reverseLines(text) },
      { label: "Shuffle", run: (text) => shuffleLines(text) },
      {
        label: "Join with commas",
        run: (text) =>
          joinLines(text, { separator: ", ", removeEmptyLines: true }),
      },
      { label: "Unwrap", run: (text) => removeLineBreaks(text) },
    ],
  },
  {
    title: "Take out",
    moves: [
      { label: "Punctuation", run: (text) => removePunctuation(text) },
      { label: "Numbers", run: (text) => removeNumbers(text) },
      { label: "Emoji", run: (text) => removeEmojis(text) },
      { label: "Accents", run: (text) => removeAccents(text) },
    ],
  },
  {
    title: "Keep only",
    moves: [
      {
        label: "Emails",
        run: (text) => extractEmails(text).matches.join("\n"),
      },
      { label: "Links", run: (text) => extractUrls(text).matches.join("\n") },
      {
        label: "Numbers",
        run: (text) => extractNumbers(text).matches.join("\n"),
      },
      {
        label: "Unique words",
        run: (text) => extractUniqueWords(text).matches.join("\n"),
      },
    ],
  },
  {
    title: "Turn into",
    moves: [
      { label: "Slug", run: (text) => slugify(collapseWhitespace(text)) },
      { label: "Morse", run: (text) => textToMorse(text) },
      { label: "Binary", run: (text) => textToBinary(text) },
      { label: "Hex", run: (text) => textToHex(text) },
    ],
  },
];

export const VOICES: Move[] = [
  { label: "Title", run: (text) => toTitleCase(text) },
  { label: "Upper", run: (text) => toUpperCase(text) },
  { label: "Sentence", run: (text) => toSentenceCase(text) },
  { label: "Slug", run: (text) => slugify(text) },
  { label: "Camel", run: (text) => toCamelCase(text) },
  { label: "Snake", run: (text) => toSnakeCase(text) },
  { label: "Kebab", run: (text) => toKebabCase(text) },
  { label: "Morse", run: (text) => textToMorse(text) },
];
