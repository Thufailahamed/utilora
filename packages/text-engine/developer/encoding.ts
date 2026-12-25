/** Group C: encoding and decoding capabilities. */
import { decodeEntities, ok, optionalString, requireString } from "./core.ts";
import type { DeveloperInput, DeveloperOutput } from "./types.ts";

const encoder = new TextEncoder();
const decoder = new TextDecoder("utf-8", { fatal: true });

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000)
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  return btoa(binary);
}
function base64ToBytes(text: string): Uint8Array {
  const cleaned = text
    .replace(/\s+/g, "")
    .replace(/-/g, "+")
    .replace(/_/g, "/");
  const padded = cleaned.padEnd(Math.ceil(cleaned.length / 4) * 4, "=");
  if (!/^[A-Za-z0-9+/]*={0,2}$/.test(padded))
    throw new Error("Input is not valid Base64.");
  return Uint8Array.from(atob(padded), (character) => character.charCodeAt(0));
}

function direction(input: DeveloperInput): "encode" | "decode" {
  const value = optionalString(input, "mode", "encode");
  if (value !== "encode" && value !== "decode")
    throw new Error("Mode must be encode or decode.");
  return value;
}

export function base64(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "Input");
  const mode = direction(input);
  try {
    const output =
      mode === "encode"
        ? bytesToBase64(encoder.encode(text))
        : decoder.decode(base64ToBytes(text));
    return ok(output, "text", { mode });
  } catch (cause) {
    throw new Error(
      `Base64 ${mode} failed: ${cause instanceof Error ? cause.message : "invalid input"}`,
    );
  }
}

export function urlCode(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "Input");
  const mode = direction(input);
  const component =
    optionalString(input, "component", "component") !== "full-url";
  const output =
    mode === "encode"
      ? component
        ? encodeURIComponent(text)
        : encodeURI(text)
      : component
        ? decodeURIComponent(text)
        : decodeURI(text);
  return ok(output, "text", {
    mode,
    component: component ? "component" : "full-url",
  });
}

export function htmlEntities(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "Input");
  const mode = direction(input);
  const output =
    mode === "encode"
      ? [...text]
          .map((character) =>
            character === "&"
              ? "&amp;"
              : character === "<"
                ? "&lt;"
                : character === ">"
                  ? "&gt;"
                  : character === '"'
                    ? "&quot;"
                    : character === "'"
                      ? "&#39;"
                      : character.codePointAt(0)! > 127
                        ? `&#${character.codePointAt(0)};`
                        : character,
          )
          .join("")
      : decodeEntities(text);
  return ok(output, "text", { mode });
}

export function unicodeEscapes(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "Input");
  const mode = direction(input);
  const output =
    mode === "encode"
      ? [...text]
          .map((character) => {
            const code = character.codePointAt(0)!;
            return code > 0xffff
              ? `\\u{${code.toString(16).toUpperCase()}}`
              : `\\u${code.toString(16).toUpperCase().padStart(4, "0")}`;
          })
          .join("")
      : text
          .replace(/\\u\{([0-9a-f]+)\}/gi, (_, code: string) =>
            String.fromCodePoint(Number.parseInt(code, 16)),
          )
          .replace(/\\u([0-9a-f]{4})/gi, (_, code: string) =>
            String.fromCharCode(Number.parseInt(code, 16)),
          )
          .replace(/\\x([0-9a-f]{2})/gi, (_, code: string) =>
            String.fromCharCode(Number.parseInt(code, 16)),
          );
  return ok(output, "text", { mode, characters: [...output].length });
}

export function asciiConverter(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "Input");
  const mode = direction(input);
  if (mode === "encode") {
    const codes = [...text].map((character) => character.codePointAt(0)!);
    const output = codes.join(" ");
    return ok(
      output,
      "text",
      {
        codes: codes.length,
        nonAscii: codes.filter((code) => code > 127).length,
      },
      {
        assumptions: [
          "Code points are listed in decimal. Non-ASCII code points are reported rather than truncated.",
        ],
      },
    );
  }
  const codes = text
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map(Number);
  if (
    codes.some((code) => !Number.isInteger(code) || code < 0 || code > 0x10ffff)
  )
    throw new Error("Every ASCII code must be an integer from 0 to 1114111.");
  const output = String.fromCodePoint(...codes);
  return ok(output, "text", { codes: codes.length });
}

export function utf8Inspector(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "Input");
  const bytes = [...encoder.encode(text)];
  const lines = bytes.map(
    (byte, index) =>
      `${String(index).padStart(4, "0")}  ${byte.toString(16).padStart(2, "0").toUpperCase()}  ${byte.toString(2).padStart(8, "0")}`,
  );
  const codepoints = [...text].map(
    (character) =>
      `U+${character.codePointAt(0)!.toString(16).toUpperCase().padStart(4, "0")} ${JSON.stringify(character)}`,
  );
  return ok([...lines, "", "Code points:", ...codepoints].join("\n"), "text", {
    bytes: bytes.length,
    characters: [...text].length,
    codePoints: codepoints.length,
  });
}

export function hexCode(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "Input");
  const mode = direction(input);
  if (mode === "encode")
    return ok(
      [...encoder.encode(text)]
        .map((byte) => byte.toString(16).padStart(2, "0"))
        .join(" "),
      "hex",
      { bytes: encoder.encode(text).length },
    );
  const clean = text.replace(/0x/gi, "").replace(/[\s,;:-]+/g, "");
  if (!/^[0-9a-f]*$/i.test(clean) || clean.length % 2)
    throw new Error("Hex input must contain complete byte pairs.");
  const bytes = Uint8Array.from(
    clean.match(/../g)?.map((pair) => Number.parseInt(pair, 16)) ?? [],
  );
  return ok(decoder.decode(bytes), "text", { bytes: bytes.length });
}

export function binaryText(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "Input");
  const mode = direction(input);
  if (mode === "encode")
    return ok(
      [...encoder.encode(text)]
        .map((byte) => byte.toString(2).padStart(8, "0"))
        .join(" "),
      "binary",
      { bytes: encoder.encode(text).length },
    );
  const clean = text.replace(/[^01]/g, "");
  if (clean.length % 8)
    throw new Error("Binary input must contain complete 8-bit bytes.");
  const bytes = Uint8Array.from(
    clean.match(/.{8}/g)?.map((bits) => Number.parseInt(bits, 2)) ?? [],
  );
  return ok(decoder.decode(bytes), "text", { bytes: bytes.length });
}

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
export function base32(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "Input");
  const mode = direction(input);
  if (mode === "encode") {
    const bytes = encoder.encode(text);
    let bits = 0;
    let value = 0;
    let output = "";
    for (const byte of bytes) {
      value = (value << 8) | byte;
      bits += 8;
      while (bits >= 5) {
        output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
        bits -= 5;
      }
    }
    if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
    while (output.length % 8) output += "=";
    return ok(output, "text", { mode });
  }
  const clean = text.replace(/\s+/g, "").replace(/=+$/, "").toUpperCase();
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const character of clean) {
    const index = BASE32_ALPHABET.indexOf(character);
    if (index < 0) throw new Error(`Invalid Base32 character “${character}”.`);
    value = (value << 5) | index;
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return ok(decoder.decode(Uint8Array.from(bytes)), "text", { mode });
}

const BASE58_ALPHABET =
  "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";
export function base58(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "Input");
  const mode = direction(input);
  if (mode === "encode") {
    const bytes = encoder.encode(text);
    let value = 0n;
    for (const byte of bytes) value = value * 256n + BigInt(byte);
    let output = "";
    while (value > 0n) {
      const remainder = Number(value % 58n);
      output = BASE58_ALPHABET[remainder]! + output;
      value /= 58n;
    }
    for (const byte of bytes) {
      if (byte !== 0) break;
      output = `1${output}`;
    }
    return ok(output || "1", "text", { mode });
  }
  let value = 0n;
  for (const character of text.trim()) {
    const index = BASE58_ALPHABET.indexOf(character);
    if (index < 0) throw new Error(`Invalid Base58 character “${character}”.`);
    value = value * 58n + BigInt(index);
  }
  const bytes: number[] = [];
  while (value > 0n) {
    bytes.unshift(Number(value % 256n));
    value /= 256n;
  }
  for (const character of text.trim()) {
    if (character !== "1") break;
    bytes.unshift(0);
  }
  return ok(decoder.decode(Uint8Array.from(bytes)), "text", { mode });
}

export function base85(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "Input");
  const mode = direction(input);
  if (mode === "encode") {
    const bytes = encoder.encode(text);
    let output = "";
    for (let index = 0; index < bytes.length; index += 4) {
      const chunk = bytes.subarray(index, index + 4);
      let value = 0;
      for (let offset = 0; offset < 4; offset++)
        value = value * 256 + (chunk[offset] ?? 0);
      if (chunk.length === 4 && value === 0) {
        output += "z";
        continue;
      }
      const chars = Array(5).fill(0);
      for (let offset = 4; offset >= 0; offset--) {
        chars[offset] = (value % 85) + 33;
        value = Math.floor(value / 85);
      }
      output += String.fromCharCode(...chars.slice(0, chunk.length + 1));
    }
    return ok(output, "text", { mode });
  }
  const clean = text.trim().replace(/^<~/, "").replace(/~>$/, "");
  const values: number[] = [];
  for (let index = 0; index < clean.length; index++) {
    const character = clean[index]!;
    if (character === "z") {
      values.push(0, 0, 0, 0);
      continue;
    }
    let chunk = "";
    while (chunk.length < 5 && index < clean.length) {
      const next = clean[index]!;
      if (next === "z") break;
      if (next.charCodeAt(0) < 33 || next.charCodeAt(0) > 117)
        throw new Error("Invalid Base85 character.");
      chunk += next;
      index += 1;
    }
    index -= 1;
    if (chunk.length === 0) continue;
    const padding = 5 - chunk.length;
    chunk = chunk.padEnd(5, "u");
    let value = 0;
    for (const character of chunk)
      value = value * 85 + (character.charCodeAt(0) - 33);
    const bytes = [
      (value >>> 24) & 255,
      (value >>> 16) & 255,
      (value >>> 8) & 255,
      value & 255,
    ];
    values.push(...bytes.slice(0, 4 - padding));
  }
  return ok(decoder.decode(Uint8Array.from(values)), "text", { mode });
}

export function quotedPrintable(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "Input");
  const mode = direction(input);
  if (mode === "encode") {
    const bytes = encoder.encode(text);
    const output: string[] = [];
    let line = "";
    const append = (token: string) => {
      if (line.length + token.length > 75) {
        output.push(`${line}=`);
        line = "";
      }
      line += token;
    };
    for (const byte of bytes) {
      if (byte === 10) {
        output.push(line);
        line = "";
        continue;
      }
      if (byte === 13) continue;
      if (
        (byte >= 33 && byte <= 126 && byte !== 61) ||
        byte === 32 ||
        byte === 9
      )
        append(String.fromCharCode(byte));
      else append(`=${byte.toString(16).toUpperCase().padStart(2, "0")}`);
    }
    if (line) output.push(line);
    return ok(output.join("\n"), "text", { mode });
  }
  const normalized = text.replace(/=\r?\n/g, "");
  const bytes: number[] = [];
  for (let index = 0; index < normalized.length; index++) {
    const character = normalized[index]!;
    if (character === "=") {
      const hex = normalized.slice(index + 1, index + 3);
      if (!/^[0-9a-f]{2}$/i.test(hex))
        throw new Error("Invalid quoted-printable escape.");
      bytes.push(Number.parseInt(hex, 16));
      index += 2;
    } else {
      bytes.push(...encoder.encode(character));
    }
  }
  return ok(decoder.decode(Uint8Array.from(bytes)), "text", { mode });
}

/* RFC 3492 Punycode */
const PUNY_BASE = 36,
  PUNY_TMIN = 1,
  PUNY_TMAX = 26,
  PUNY_SKEW = 38,
  PUNY_DAMP = 700,
  PUNY_INITIAL_BIAS = 72,
  PUNY_INITIAL_N = 128;
const punyDigit = (digit: number) =>
  String.fromCharCode(digit + 22 + (digit < 26 ? 75 : 0));
function punyAdapt(delta: number, points: number, first: boolean): number {
  let value = first ? Math.floor(delta / PUNY_DAMP) : delta >> 1;
  value += Math.floor(value / points);
  let k = 0;
  while (value > ((PUNY_BASE - PUNY_TMIN) * PUNY_TMAX) >> 1) {
    value = Math.floor(value / (PUNY_BASE - PUNY_TMIN));
    k += PUNY_BASE;
  }
  return (
    k + Math.floor(((PUNY_BASE - PUNY_TMIN + 1) * value) / (value + PUNY_SKEW))
  );
}
function punyEncode(text: string): string {
  const codePoints = [...text].map((character) => character.codePointAt(0)!);
  let output = codePoints
    .filter((code) => code < 0x80)
    .map((code) => String.fromCharCode(code))
    .join("");
  const basic = output.length;
  let handled = basic;
  if (basic > 0 && handled < codePoints.length) output += "-";
  let n = PUNY_INITIAL_N,
    delta = 0,
    bias = PUNY_INITIAL_BIAS;
  while (handled < codePoints.length) {
    const m = Math.min(...codePoints.filter((code) => code >= n));
    delta += (m - n) * (handled + 1);
    n = m;
    for (const code of codePoints) {
      if (code < n) delta += 1;
      else if (code === n) {
        let q = delta;
        for (let k = PUNY_BASE; ; k += PUNY_BASE) {
          const t =
            k <= bias
              ? PUNY_TMIN
              : k >= bias + PUNY_TMAX
                ? PUNY_TMAX
                : k - bias;
          if (q < t) break;
          output += punyDigit(t + ((q - t) % (PUNY_BASE - t)));
          q = Math.floor((q - t) / (PUNY_BASE - t));
        }
        output += punyDigit(q);
        bias = punyAdapt(delta, handled + 1, handled === basic);
        delta = 0;
        handled += 1;
      }
    }
    delta += 1;
    n += 1;
  }
  return output;
}
function punyDecode(text: string): string {
  const output: number[] = [];
  const delimiter = text.lastIndexOf("-");
  for (const character of text.slice(0, Math.max(0, delimiter)))
    output.push(character.charCodeAt(0));
  let index = delimiter > 0 ? delimiter + 1 : 0;
  let n = PUNY_INITIAL_N,
    bias = PUNY_INITIAL_BIAS,
    i = 0;
  while (index < text.length) {
    const old = i;
    let w = 1;
    for (let k = PUNY_BASE; ; k += PUNY_BASE) {
      if (index >= text.length) throw new Error("Invalid Punycode.");
      const character = text[index++]!.toLowerCase();
      const digit =
        character >= "a"
          ? character.charCodeAt(0) - 97
          : character >= "0"
            ? character.charCodeAt(0) - 22
            : 99;
      if (digit >= PUNY_BASE) throw new Error("Invalid Punycode digit.");
      i += digit * w;
      const t =
        k <= bias ? PUNY_TMIN : k >= bias + PUNY_TMAX ? PUNY_TMAX : k - bias;
      if (digit < t) break;
      w *= PUNY_BASE - t;
    }
    const length = output.length + 1;
    bias = punyAdapt(i - old, length, old === 0);
    n += Math.floor(i / length);
    i %= length;
    output.splice(i, 0, n);
    i += 1;
  }
  return String.fromCodePoint(...output);
}

export function punycode(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "Input");
  const mode = direction(input);
  const output =
    mode === "encode"
      ? punyEncode(text)
      : punyDecode(text.replace(/^xn--/i, ""));
  return ok(
    output,
    "text",
    { mode },
    {
      assumptions: [
        "Punycode is an IDNA encoding, not encryption. The xn-- prefix is added by IDNA, not by Punycode itself.",
      ],
    },
  );
}

export function dataUri(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "Input");
  const mode = direction(input);
  if (mode === "encode") {
    const mime = optionalString(input, "mime", "text/plain");
    const output = `data:${mime};base64,${bytesToBase64(encoder.encode(text))}`;
    return ok(output, "text", { mime, bytes: encoder.encode(text).length });
  }
  const match = /^data:([^;,]*)((?:;[^,]*)*?),(.*)$/s.exec(text.trim());
  if (!match) throw new Error("Input is not a data URI.");
  const mime = match[1] || "text/plain";
  const parameters = match[2] ?? "";
  const payload = match[3] ?? "";
  const bytes = /;base64/i.test(parameters)
    ? base64ToBytes(payload)
    : encoder.encode(decodeURIComponent(payload));
  return ok(decoder.decode(bytes), "text", { mime, bytes: bytes.length });
}

function base64UrlDecode(value: string): Uint8Array {
  return base64ToBytes(value.replace(/-/g, "+").replace(/_/g, "/"));
}

export function jwtDecode(input: DeveloperInput): DeveloperOutput {
  const token = requireString(input, "input", "JWT");
  const parts = token.trim().split(".");
  if (parts.length !== 3)
    throw new Error("A JWT must have three dot-separated parts.");
  let header: unknown, payload: unknown;
  try {
    header = JSON.parse(decoder.decode(base64UrlDecode(parts[0]!)));
  } catch {
    throw new Error("JWT header is not valid Base64URL JSON.");
  }
  try {
    payload = JSON.parse(decoder.decode(base64UrlDecode(parts[1]!)));
  } catch {
    throw new Error("JWT payload is not valid Base64URL JSON.");
  }
  const claims = payload as Record<string, unknown>;
  const times = ["exp", "iat", "nbf"].flatMap((key) => {
    const value = claims[key];
    return typeof value === "number"
      ? [
          `${key}: ${new Date(value * 1000).toISOString()}${key === "exp" && value * 1000 < Date.now() ? " (expired)" : ""}`,
        ]
      : [];
  });
  const output = JSON.stringify(
    { header, payload, signaturePresent: parts[2]!.length > 0 },
    null,
    2,
  );
  return ok(
    output,
    "json",
    {
      algorithm: String((header as Record<string, unknown>).alg ?? "none"),
      signaturePresent: parts[2]!.length > 0,
      claims: times.length,
    },
    {
      warnings: [
        "Decoding is not verification. This tool does not check the signature, issuer, audience or expiry.",
        ...times,
      ],
      assumptions: [
        "Never trust a JWT because it decodes. Verify it with the issuer's keys before authorization.",
      ],
    },
  );
}
