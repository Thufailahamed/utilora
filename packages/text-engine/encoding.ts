/**
 * Reversible text encodings.
 *
 * These are representations, not encryption. Binary and hexadecimal modes use
 * UTF-8 bytes; ASCII-code mode uses Unicode code points and is therefore not
 * limited to ASCII (the name is kept for search familiarity, the output is
 * documented as code points).
 */
import { segmentGraphemes } from "./unicode.ts";

export const MAX_ENCODING_OUTPUT = 2_000_000;

function assertOutput(value: string) {
  if (value.length > MAX_ENCODING_OUTPUT)
    throw new Error("Encoded output exceeds the size limit.");
  return value;
}

export function textToBytes(text: string): number[] {
  return [...new TextEncoder().encode(text)];
}

export type ByteFormatOptions = {
  separator?: string;
  groupSize?: number;
  uppercase?: boolean;
};

function formatBytes(
  bytes: number[],
  options: ByteFormatOptions,
  radix: 2 | 16,
) {
  const { separator = " ", groupSize = 1, uppercase = false } = options;
  const width = radix === 2 ? 8 : 2;
  const values = bytes.map((byte) => byte.toString(radix).padStart(width, "0"));
  const grouped: string[] = [];
  const size = Math.min(64, Math.max(1, Math.trunc(groupSize)));
  for (let index = 0; index < values.length; index += size)
    grouped.push(values.slice(index, index + size).join(separator));
  const output = grouped.join(separator);
  return uppercase ? output.toUpperCase() : output;
}

export function textToBinary(
  text: string,
  options: ByteFormatOptions = {},
): string {
  return assertOutput(formatBytes(textToBytes(text), options, 2));
}

function parseByteString(
  value: string,
  radix: 2 | 16,
  width: number,
): number[] {
  const cleaned = value
    .replace(/0x/gi, " ")
    .replace(/[\s,;:_-]+/g, "")
    .trim();
  if (!cleaned) return [];
  if (radix === 2) {
    if (!/^[01]+$/.test(cleaned))
      throw new Error("Binary input may only contain 0 and 1.");
    if (cleaned.length % 8 !== 0)
      throw new Error("Binary input must contain complete groups of 8 bits.");
    const bytes: number[] = [];
    for (let index = 0; index < cleaned.length; index += 8)
      bytes.push(Number.parseInt(cleaned.slice(index, index + 8), 2));
    return bytes;
  }
  if (!/^[0-9a-fA-F]+$/.test(cleaned))
    throw new Error("Hexadecimal input contains non-hex characters.");
  if (cleaned.length % 2 !== 0)
    throw new Error("Hexadecimal input must contain pairs of digits.");
  const bytes: number[] = [];
  for (let index = 0; index < cleaned.length; index += 2)
    bytes.push(Number.parseInt(cleaned.slice(index, index + 2), 16));
  void width;
  return bytes;
}

function decodeUtf8(bytes: number[], fatal = true): string {
  return new TextDecoder("utf-8", { fatal }).decode(Uint8Array.from(bytes));
}

export function binaryToText(
  value: string,
  options: { fatal?: boolean } = {},
): string {
  return decodeUtf8(parseByteString(value, 2, 8), options.fatal ?? true);
}

export function textToHex(
  text: string,
  options: ByteFormatOptions = {},
): string {
  return assertOutput(formatBytes(textToBytes(text), options, 16));
}

export function hexToText(
  value: string,
  options: { fatal?: boolean } = {},
): string {
  return decodeUtf8(parseByteString(value, 16, 2), options.fatal ?? true);
}

export type CodePointOptions = {
  separator?: string;
  radix?: 10 | 16;
  uppercase?: boolean;
};

export function textToAsciiCodes(
  text: string,
  options: CodePointOptions = {},
): string {
  const { separator = " ", radix = 10, uppercase = false } = options;
  const values = [...text].map((char) => {
    const point = char.codePointAt(0) ?? 0;
    return radix === 16 ? point.toString(16).padStart(4, "0") : String(point);
  });
  const output = values.join(separator);
  return assertOutput(uppercase ? output.toUpperCase() : output);
}

export function asciiCodesToText(
  value: string,
  options: { radix?: 10 | 16 } = {},
): string {
  const radix = options.radix ?? 10;
  const chunks = value
    .replace(/[^0-9a-fA-FxX]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  const points: number[] = [];
  for (const chunk of chunks) {
    const parsed =
      radix === 16
        ? Number.parseInt(chunk.replace(/^0x/i, ""), 16)
        : Number.parseInt(chunk, 10);
    if (
      !Number.isInteger(parsed) ||
      parsed < 0 ||
      parsed > 0x10ffff ||
      (parsed >= 0xd800 && parsed <= 0xdfff)
    )
      throw new Error(`Invalid code point: ${chunk}`);
    points.push(parsed);
  }
  return String.fromCodePoint(...points);
}

export const MORSE_CODE: Record<string, string> = {
  A: ".-",
  B: "-...",
  C: "-.-.",
  D: "-..",
  E: ".",
  F: "..-.",
  G: "--.",
  H: "....",
  I: "..",
  J: ".---",
  K: "-.-",
  L: ".-..",
  M: "--",
  N: "-.",
  O: "---",
  P: ".--.",
  Q: "--.-",
  R: ".-.",
  S: "...",
  T: "-",
  U: "..-",
  V: "...-",
  W: ".--",
  X: "-..-",
  Y: "-.--",
  Z: "--..",
  "0": "-----",
  "1": ".----",
  "2": "..---",
  "3": "...--",
  "4": "....-",
  "5": ".....",
  "6": "-....",
  "7": "--...",
  "8": "---..",
  "9": "----.",
  ".": ".-.-.-",
  ",": "--..--",
  "?": "..--..",
  "'": ".----.",
  "!": "-.-.--",
  "/": "-..-.",
  "(": "-.--.",
  ")": "-.--.-",
  "&": ".-...",
  ":": "---...",
  ";": "-.-.-.",
  "=": "-...-",
  "+": ".-.-.",
  "-": "-....-",
  _: "..--.-",
  '"': ".-..-.",
  $: "...-..-",
  "@": ".--.-.",
};

const MORSE_REVERSE = new Map(
  Object.entries(MORSE_CODE).map(([char, code]) => [code, char]),
);

export type MorseOptions = {
  /** What to do with characters outside the International Morse alphabet. */
  unsupported?: "keep" | "skip" | "mark";
  letterSeparator?: string;
  wordSeparator?: string;
};

export function textToMorse(text: string, options: MorseOptions = {}): string {
  const {
    unsupported = "keep",
    letterSeparator = " ",
    wordSeparator = " / ",
  } = options;
  const words = text.toLocaleUpperCase().split(/\s+/u).filter(Boolean);
  const encodedWords = words.map((word) =>
    segmentGraphemes(word)
      .map((char) => {
        const code = MORSE_CODE[char];
        if (code) return code;
        if (unsupported === "skip") return "";
        if (unsupported === "mark") return "?";
        return char;
      })
      .filter(Boolean)
      .join(letterSeparator),
  );
  return assertOutput(encodedWords.join(wordSeparator));
}

export function morseToText(
  morse: string,
  options: {
    unknown?: "question" | "keep" | "skip";
    letterSeparator?: string;
  } = {},
): { text: string; unknownSequences: number } {
  const { unknown = "question" } = options;
  let unknownSequences = 0;
  const words = morse.trim().split(/\s*\/\s*|\s{3,}/u);
  const decoded = words.map((word) =>
    word
      .trim()
      .split(/\s+/u)
      .filter(Boolean)
      .map((code) => {
        const char = MORSE_REVERSE.get(code);
        if (char) return char;
        unknownSequences += 1;
        if (unknown === "skip") return "";
        if (unknown === "keep") return code;
        return "?";
      })
      .join(""),
  );
  return { text: decoded.join(" "), unknownSequences };
}
