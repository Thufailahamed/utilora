/** Group B: passwords, identifiers and randomisation. */
import {
  boolean,
  number,
  ok,
  optionalBoolean,
  optionalNumber,
  optionalSelect,
  optionalString,
  parseList,
  pick,
  requireString,
  sampleUnique,
  secureBytes,
  secureInt,
  securePick,
  secureShuffle,
  seededRandom,
  select,
  shuffle,
  text,
  textarea,
} from "../core.ts";
import { WORD_POOL } from "./words.ts";
import type { CapabilityDraft } from "./shared.ts";

const cap = (draft: CapabilityDraft) => draft;

const SETS = {
  lowercase: "abcdefghijklmnopqrstuvwxyz",
  uppercase: "ABCDEFGHIJKLMNOPQRSTUVWXYZ",
  digits: "0123456789",
  symbols: "!@#$%^&*()-_=+[]{};:,.?/",
};
const SIMILAR = "il1Lo0O";

function charsetFor(input: {
  lowercase: boolean;
  uppercase: boolean;
  digits: boolean;
  symbols: boolean;
  excludeSimilar: boolean;
  excludeChars: string;
}): { charset: string; sets: string[] } {
  const sets: string[] = [];
  if (input.lowercase) sets.push(SETS.lowercase);
  if (input.uppercase) sets.push(SETS.uppercase);
  if (input.digits) sets.push(SETS.digits);
  if (input.symbols) sets.push(SETS.symbols);
  if (!sets.length) throw new Error("Enable at least one character set.");
  const excluded = new Set(
    `${input.excludeSimilar ? SIMILAR : ""}${input.excludeChars}`,
  );
  const filteredSets = sets.map((set) =>
    [...set].filter((character) => !excluded.has(character)).join(""),
  );
  if (filteredSets.some((set) => !set.length))
    throw new Error("Exclusions removed an entire character set.");
  return { charset: filteredSets.join(""), sets: filteredSets };
}

function entropyBits(length: number, pool: number): number {
  return Math.round(length * Math.log2(pool) * 10) / 10;
}

const password: CapabilityDraft = {
  id: "password",
  label: "Secure Password Generator",
  description:
    "Generate cryptographically secure passwords with configurable length, character sets and exclusions.",
  keywords: ["password", "secure", "random", "entropy"],
  fields: [
    number("length", "Length", 20, 8, 128),
    number("count", "How many", 5, 1, 100),
    boolean("lowercase", "Lowercase", true),
    boolean("uppercase", "Uppercase", true),
    boolean("digits", "Digits", true),
    boolean("symbols", "Symbols", true),
    boolean("requireEach", "Include every enabled set", true),
    boolean("excludeSimilar", "Exclude look-alike characters", true),
    text("excludeChars", "Extra excluded characters", ""),
  ],
  example: { length: 20, count: 3 },
  assumptions: [
    "Passwords use crypto.getRandomValues and are never seeded or stored.",
    "Copy them into a password manager; this page keeps no history of generated secrets.",
  ],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const length = optionalNumber(input, "length", 20, 8, 128);
    const count = optionalNumber(input, "count", 5, 1, 100);
    const { charset, sets } = charsetFor({
      lowercase: optionalBoolean(input, "lowercase", true),
      uppercase: optionalBoolean(input, "uppercase", true),
      digits: optionalBoolean(input, "digits", true),
      symbols: optionalBoolean(input, "symbols", true),
      excludeSimilar: optionalBoolean(input, "excludeSimilar", true),
      excludeChars: optionalString(input, "excludeChars", "", 100),
    });
    const requireEach = optionalBoolean(input, "requireEach", true);
    if (requireEach && sets.length > length)
      throw new Error("Length is shorter than the number of required sets.");
    const passwords = Array.from({ length: count }, () => {
      const required = requireEach
        ? sets.map((set) => securePick([...set]))
        : [];
      const filler = Array.from({ length: length - required.length }, () =>
        securePick([...charset]),
      );
      return secureShuffle([...required, ...filler]).join("");
    });
    return ok(
      passwords.join("\n"),
      "text",
      {
        count,
        length,
        poolSize: charset.length,
        entropyBits: entropyBits(length, charset.length),
        secure: true,
      },
      {
        table: {
          columns: ["#", "Password", "Length"],
          rows: passwords.map((value, index) => [
            index + 1,
            value,
            value.length,
          ]),
        },
        warnings:
          entropyBits(length, charset.length) < 60
            ? ["Short passwords have low entropy. Prefer 16+ characters."]
            : [],
        assumptions: ["Generated locally with Web Crypto secure randomness."],
      },
    );
  },
};

const passphrase: CapabilityDraft = {
  id: "passphrase",
  label: "Passphrase Generator",
  description:
    "Build memorable multi-word passphrases from a curated word list.",
  keywords: ["passphrase", "password", "diceware", "memorable"],
  fields: [
    number("words", "Words", 5, 3, 12),
    number("count", "How many", 3, 1, 50),
    text("separator", "Separator", "-"),
    boolean("capitalize", "Capitalise words", false),
    boolean("includeNumber", "Append a number", true),
  ],
  example: { words: 5, count: 3 },
  assumptions: [
    "Word lists are curated by Utilora, not the official EFF Diceware list, so entropy is estimated from the pool size.",
    "Passphrases use secure randomness and are never stored.",
  ],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const words = optionalNumber(input, "words", 5, 3, 12);
    const count = optionalNumber(input, "count", 3, 1, 50);
    const separator = optionalString(input, "separator", "-", 4);
    const capitalize = optionalBoolean(input, "capitalize", false);
    const includeNumber = optionalBoolean(input, "includeNumber", true);
    const phrases = Array.from({ length: count }, () => {
      const selected = Array.from({ length: words }, () =>
        securePick(WORD_POOL),
      );
      const body = selected
        .map((word) =>
          capitalize ? word[0]!.toUpperCase() + word.slice(1) : word,
        )
        .join(separator);
      return includeNumber ? `${body}${separator}${secureInt(100)}` : body;
    });
    const entropy =
      Math.round(
        (words * Math.log2(WORD_POOL.length) +
          (includeNumber ? Math.log2(100) : 0)) *
          10,
      ) / 10;
    return ok(
      phrases.join("\n"),
      "text",
      {
        count,
        words,
        wordPool: WORD_POOL.length,
        entropyBits: entropy,
        secure: true,
      },
      {
        warnings:
          entropy < 60 ? ["Use more words for stronger passphrases."] : [],
        assumptions: ["Entropy assumes uniform random word selection."],
      },
    );
  },
};

const pin: CapabilityDraft = {
  id: "pin",
  label: "PIN Generator",
  description: "Generate numeric PINs with optional leading zeros.",
  keywords: ["pin", "numeric", "password", "secure"],
  fields: [
    number("length", "Length", 6, 3, 12),
    number("count", "How many", 5, 1, 100),
    boolean("leadingZero", "Allow leading zeros", true),
  ],
  example: { length: 6, count: 3 },
  assumptions: ["PINs use secure randomness and are not stored."],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const length = optionalNumber(input, "length", 6, 3, 12);
    const count = optionalNumber(input, "count", 5, 1, 100);
    const leadingZero = optionalBoolean(input, "leadingZero", true);
    const pins = Array.from({ length: count }, () => {
      const digits = Array.from({ length }, () => String(secureInt(10))).join(
        "",
      );
      return leadingZero ? digits : digits.replace(/^0+(?=\d)/, "");
    });
    return ok(
      pins.join("\n"),
      "text",
      {
        count,
        length,
        entropyBits: entropyBits(length, 10),
        secure: true,
      },
      {
        warnings: length < 4 ? ["PINs shorter than 4 digits are weak."] : [],
      },
    );
  },
};

function uuidV4(): string {
  const bytes = secureBytes(16);
  bytes[6] = ((bytes[6] as number) & 0x0f) | 0x40;
  bytes[8] = ((bytes[8] as number) & 0x3f) | 0x80;
  const hex = [...bytes]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function uuidV7(timestamp = Date.now()): string {
  if (!Number.isFinite(timestamp) || timestamp < 0)
    throw new Error("Timestamp must be a positive millisecond value.");
  const time = BigInt(Math.floor(timestamp))
    .toString(16)
    .padStart(12, "0")
    .slice(-12);
  const random = secureBytes(10);
  const hex = [...random]
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
  return `${time.slice(0, 8)}-${time.slice(8, 12)}-7${hex.slice(0, 3)}-${((parseInt(hex.slice(3, 4), 16) & 0x3) | 0x8).toString(16)}${hex.slice(4, 7)}-${hex.slice(7, 19)}`;
}

const uuid: CapabilityDraft = {
  id: "uuid",
  label: "UUID Generator",
  description: "Generate RFC 4122 version 4 or time-ordered version 7 UUIDs.",
  keywords: ["uuid", "guid", "identifier", "v4", "v7"],
  fields: [
    number("count", "How many", 10, 1, 1000),
    select("version", "Version", "v4", ["v4", "v7"]),
  ],
  example: { count: 3, version: "v4" },
  assumptions: [
    "UUIDs are random identifiers, not secrets or authentication tokens.",
  ],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const count = optionalNumber(input, "count", 10, 1, 1000);
    const version = optionalSelect(input, "version", ["v4", "v7"], "v4");
    const values = Array.from({ length: count }, () =>
      version === "v4" ? uuidV4() : uuidV7(),
    );
    return ok(
      values.join("\n"),
      "text",
      { count, version, secure: true },
      {
        table: {
          columns: ["#", "UUID"],
          rows: values.map((value, index) => [index + 1, value]),
        },
      },
    );
  },
};

const CROCKFORD = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";

function ulid(timestamp = Date.now()): string {
  if (!Number.isFinite(timestamp) || timestamp < 0)
    throw new Error("Timestamp must be a positive millisecond value.");
  const random = secureBytes(10);
  const value =
    (BigInt(Math.floor(timestamp)) << 80n) |
    [...random].reduce((acc, byte) => (acc << 8n) | BigInt(byte), 0n);
  let out = "";
  for (let index = 0; index < 26; index++) {
    const shift = BigInt((25 - index) * 5);
    out += CROCKFORD[Number((value >> shift) & 31n)];
  }
  return out;
}

const ulidCapability: CapabilityDraft = {
  id: "ulid",
  label: "ULID Generator",
  description: "Generate sortable 26-character ULIDs (timestamp + randomness).",
  keywords: ["ulid", "identifier", "sortable"],
  fields: [number("count", "How many", 5, 1, 1000)],
  example: { count: 3 },
  assumptions: ["ULIDs are identifiers, not secrets."],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const count = optionalNumber(input, "count", 5, 1, 1000);
    const values = Array.from({ length: count }, () => ulid());
    return ok(
      values.join("\n"),
      "text",
      { count, length: 26, secure: true },
      {
        table: {
          columns: ["#", "ULID"],
          rows: values.map((value, index) => [index + 1, value]),
        },
      },
    );
  },
};

const apiToken: CapabilityDraft = {
  id: "api_token",
  label: "Secure API Token Generator",
  description: "Generate high-entropy API tokens with a prefix and encoding.",
  keywords: ["token", "api", "secret", "secure"],
  fields: [
    text("prefix", "Prefix", "utl_"),
    number("bytes", "Random bytes", 32, 16, 64),
    number("count", "How many", 3, 1, 50),
    select("format", "Format", "base64url", ["base64url", "hex"]),
  ],
  example: { prefix: "utl_", bytes: 32, count: 2 },
  assumptions: [
    "Treat generated tokens as secrets. Store only hashes server-side and never log them.",
  ],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const prefix = optionalString(input, "prefix", "utl_", 20).replace(
      /[^A-Za-z0-9_-]/g,
      "",
    );
    const bytes = optionalNumber(input, "bytes", 32, 16, 64);
    const count = optionalNumber(input, "count", 3, 1, 50);
    const format = optionalSelect(
      input,
      "format",
      ["base64url", "hex"],
      "base64url",
    );
    const tokens = Array.from({ length: count }, () => {
      const raw = secureBytes(bytes);
      const encoded =
        format === "hex"
          ? [...raw].map((byte) => byte.toString(16).padStart(2, "0")).join("")
          : btoa(String.fromCharCode(...raw))
              .replaceAll("+", "-")
              .replaceAll("/", "_")
              .replace(/=+$/, "");
      return `${prefix}${encoded}`;
    });
    return ok(
      tokens.join("\n"),
      "text",
      {
        count,
        bytes,
        format,
        entropyBits: Math.round(bytes * 8),
        secure: true,
      },
      {
        warnings: [
          "Do not paste production secrets into shared chats or logs.",
        ],
      },
    );
  },
};

const randomNumber: CapabilityDraft = {
  id: "random_number",
  label: "Random Number Generator",
  description: "Draw integers or decimals in a range, with an optional seed.",
  keywords: ["random", "number", "dice", "seed"],
  fields: [
    number("min", "Minimum", 1, -1_000_000_000, 1_000_000_000),
    number("max", "Maximum", 100, -1_000_000_000, 1_000_000_000),
    number("count", "How many", 10, 1, 1000),
    boolean("integer", "Whole numbers", true),
    text("seed", "Seed (optional, reproducible)", ""),
  ],
  example: { min: 1, max: 100, count: 6, seed: "utilora" },
  assumptions: [
    "A seed makes the output reproducible and is not secure. Leave it empty for secure randomness.",
  ],
  formats: ["TXT", "JSON", "CSV"],
  handler: (input) => {
    const min = optionalNumber(input, "min", 1, -1e9, 1e9);
    const max = optionalNumber(input, "max", 100, -1e9, 1e9);
    if (max < min) throw new Error("Maximum must be at least the minimum.");
    if (max - min > 2 ** 32 - 1 && !optionalString(input, "seed", ""))
      throw new Error(
        "Secure ranges are limited to 2^32 values. Use a smaller range or a seed.",
      );
    const count = optionalNumber(input, "count", 10, 1, 1000);
    const integer = optionalBoolean(input, "integer", true);
    const seed = optionalString(input, "seed", "", 100);
    const random = seed ? seededRandom(seed) : null;
    const values = Array.from({ length: count }, () => {
      const fraction = random ? random() : secureInt(1_000_000) / 1_000_000;
      const value = min + fraction * (max - min);
      return integer
        ? Math.floor(min + fraction * (max - min + 1))
        : Number(value.toFixed(4));
    });
    return ok(
      values.join(", "),
      "text",
      {
        min,
        max,
        count,
        integer,
        mode: seed ? "seeded" : "secure",
      },
      {
        table: {
          columns: ["#", "Value"],
          rows: values.map((value, index) => [index + 1, value]),
        },
      },
    );
  },
};

const randomLetter: CapabilityDraft = {
  id: "random_letter",
  label: "Random Letter Generator",
  description: "Pick random letters with configurable case.",
  keywords: ["random", "letter", "alphabet"],
  fields: [
    number("count", "How many", 12, 1, 1000),
    select("letterCase", "Case", "mixed", ["mixed", "lower", "upper"]),
    text("separator", "Separator", ""),
  ],
  example: { count: 12, letterCase: "mixed" },
  assumptions: ["Letters use secure randomness."],
  formats: ["TXT"],
  handler: (input) => {
    const count = optionalNumber(input, "count", 12, 1, 1000);
    const letterCase = optionalSelect(
      input,
      "letterCase",
      ["mixed", "lower", "upper"],
      "mixed",
    );
    const separator = optionalString(input, "separator", "", 4);
    const pool =
      letterCase === "lower"
        ? SETS.lowercase
        : letterCase === "upper"
          ? SETS.uppercase
          : SETS.lowercase + SETS.uppercase;
    const letters = Array.from({ length: count }, () => securePick([...pool]));
    return ok(letters.join(separator), "text", {
      count,
      pool: pool.length,
      secure: true,
    });
  },
};

const randomString: CapabilityDraft = {
  id: "random_string",
  label: "Random String Generator",
  description: "Create random strings from a preset or custom alphabet.",
  keywords: ["random", "string", "alphanumeric", "hex"],
  fields: [
    number("length", "Length", 16, 1, 256),
    number("count", "How many", 5, 1, 100),
    select("charset", "Character set", "alphanumeric", [
      "alphanumeric",
      "letters",
      "digits",
      "hex",
      "custom",
    ]),
    text("custom", "Custom characters", "abc123-_"),
    text("exclude", "Exclude characters", ""),
    text("seed", "Seed (optional, not secure)", ""),
  ],
  example: { length: 16, count: 3, charset: "alphanumeric" },
  assumptions: [
    "Without a seed, strings use secure randomness. Seeded strings are reproducible and must not be used for passwords or tokens.",
  ],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const length = optionalNumber(input, "length", 16, 1, 256);
    const count = optionalNumber(input, "count", 5, 1, 100);
    const charset = optionalSelect(
      input,
      "charset",
      ["alphanumeric", "letters", "digits", "hex", "custom"],
      "alphanumeric",
    );
    const base =
      charset === "letters"
        ? SETS.lowercase + SETS.uppercase
        : charset === "digits"
          ? SETS.digits
          : charset === "hex"
            ? "0123456789abcdef"
            : charset === "custom"
              ? optionalString(input, "custom", "abc123-_", 200)
              : SETS.lowercase + SETS.uppercase + SETS.digits;
    const excluded = new Set(optionalString(input, "exclude", "", 100));
    const pool = [...base].filter((character) => !excluded.has(character));
    if (!pool.length)
      throw new Error("The character pool is empty after exclusions.");
    const seed = optionalString(input, "seed", "", 100);
    const random = seed ? seededRandom(seed) : null;
    const values = Array.from({ length: count }, () =>
      Array.from({ length }, () =>
        random
          ? (pool[Math.floor(random() * pool.length)] as string)
          : securePick(pool),
      ).join(""),
    );
    return ok(
      values.join("\n"),
      "text",
      {
        count,
        length,
        poolSize: pool.length,
        charset,
        mode: seed ? "seeded" : "secure",
      },
      {
        warnings: seed
          ? ["Seeded output is reproducible and not suitable for secrets."]
          : [],
      },
    );
  },
};

const randomSequence: CapabilityDraft = {
  id: "random_sequence",
  label: "Random Sequence Generator",
  description: "Shuffle a list or draw a unique random sequence from it.",
  keywords: ["random", "sequence", "shuffle", "order"],
  fields: [
    textarea(
      "items",
      "Items (comma or line separated)",
      "alpha, bravo, charlie, delta, echo, foxtrot",
      3,
    ),
    number("count", "How many to draw", 4, 1, 500),
    boolean("unique", "No repeats", true),
    text("seed", "Seed", "utilora"),
  ],
  example: { items: "alpha, bravo, charlie, delta, echo", count: 3 },
  assumptions: ["Seeded sequences are reproducible and not secure."],
  formats: ["TXT", "JSON"],
  handler: (input) => {
    const items = parseList(
      requireString(input, "items", "Items", 10_000),
      500,
    );
    const count = optionalNumber(input, "count", 4, 1, 500);
    const unique = optionalBoolean(input, "unique", true);
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const values = unique
      ? sampleUnique(items, Math.min(count, items.length), random)
      : Array.from({ length: count }, () => pick(items, random));
    return ok(
      values.join(", "),
      "text",
      {
        pool: items.length,
        count: values.length,
        unique,
        seed: optionalString(input, "seed", "utilora", 100),
      },
      {
        table: {
          columns: ["#", "Value"],
          rows: values.map((value, index) => [index + 1, value]),
        },
      },
    );
  },
};

export const RANDOM_CAPABILITIES: CapabilityDraft[] = [
  password,
  passphrase,
  pin,
  uuid,
  ulidCapability,
  apiToken,
  randomNumber,
  randomLetter,
  randomString,
  randomSequence,
];

export { cap as randomCapability, shuffle };
