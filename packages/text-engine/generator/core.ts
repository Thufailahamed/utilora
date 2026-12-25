/** Bounded input, escaping, seeded/secure randomness and PNG helpers. */
import type {
  GeneratorArtifact,
  GeneratorField,
  GeneratorInput,
  GeneratorOutput,
  GeneratorTable,
} from "./types.ts";

export const MAX_TEXT = 200_000;
export const MAX_ROWS = 2000;
export const MAX_BATCH = 500;

/* ------------------------------------------------------------------ */
/* Field helpers                                                       */
/* ------------------------------------------------------------------ */

export const text = (
  key: string,
  label: string,
  value: string,
  hint?: string,
): GeneratorField => ({
  key,
  label,
  kind: "text",
  default: value,
  ...(hint ? { hint } : {}),
});

export const textarea = (
  key: string,
  label: string,
  value: string,
  rows = 4,
  hint?: string,
): GeneratorField => ({
  key,
  label,
  kind: "textarea",
  default: value,
  rows,
  ...(hint ? { hint } : {}),
});

export const number = (
  key: string,
  label: string,
  value: number,
  min: number,
  max: number,
  hint?: string,
): GeneratorField => ({
  key,
  label,
  kind: "number",
  default: value,
  min,
  max,
  ...(hint ? { hint } : {}),
});

export const select = (
  key: string,
  label: string,
  value: string,
  options: readonly string[],
  hint?: string,
): GeneratorField => ({
  key,
  label,
  kind: "select",
  default: value,
  options,
  ...(hint ? { hint } : {}),
});

export const boolean = (
  key: string,
  label: string,
  value: boolean,
  hint?: string,
): GeneratorField => ({
  key,
  label,
  kind: "boolean",
  default: value,
  ...(hint ? { hint } : {}),
});

export const color = (
  key: string,
  label: string,
  value: string,
  hint?: string,
): GeneratorField => ({
  key,
  label,
  kind: "color",
  default: value,
  ...(hint ? { hint } : {}),
});

/* ------------------------------------------------------------------ */
/* Input readers                                                       */
/* ------------------------------------------------------------------ */

export function requireString(
  input: GeneratorInput,
  key: string,
  label = key,
  max = MAX_TEXT,
): string {
  const value = input[key];
  if (typeof value !== "string" || !value.trim())
    throw new Error(`${label} is required.`);
  if (value.length > max)
    throw new Error(
      `${label} is limited to ${max.toLocaleString()} characters.`,
    );
  return value;
}

export function optionalString(
  input: GeneratorInput,
  key: string,
  fallback = "",
  max = MAX_TEXT,
): string {
  const value = input[key];
  if (value === undefined || value === null || value === "") return fallback;
  if (typeof value !== "string") throw new Error(`${key} must be text.`);
  if (value.length > max)
    throw new Error(`${key} is limited to ${max.toLocaleString()} characters.`);
  return value;
}

export function optionalNumber(
  input: GeneratorInput,
  key: string,
  fallback: number,
  min = -Number.MAX_SAFE_INTEGER,
  max = Number.MAX_SAFE_INTEGER,
): number {
  const value = input[key];
  const parsed = value === undefined || value === "" ? fallback : Number(value);
  if (!Number.isFinite(parsed))
    throw new Error(`${key} must be a finite number.`);
  if (parsed < min || parsed > max)
    throw new Error(`${key} must be between ${min} and ${max}.`);
  return parsed;
}

export function optionalBoolean(
  input: GeneratorInput,
  key: string,
  fallback: boolean,
): boolean {
  const value = input[key];
  if (value === undefined || value === "") return fallback;
  if (typeof value === "boolean") return value;
  if (value === "true") return true;
  if (value === "false") return false;
  throw new Error(`${key} must be true or false.`);
}

export function optionalSelect<T extends string>(
  input: GeneratorInput,
  key: string,
  options: readonly T[],
  fallback: T,
): T {
  const value = input[key];
  if (value === undefined || value === "") return fallback;
  if (typeof value !== "string" || !options.includes(value as T))
    throw new Error(`${key} must be one of: ${options.join(", ")}.`);
  return value as T;
}

export function boundedInt(
  value: number,
  min: number,
  max: number,
  label: string,
): number {
  if (!Number.isFinite(value) || Math.floor(value) !== value)
    throw new Error(`${label} must be a whole number.`);
  if (value < min || value > max)
    throw new Error(`${label} must be between ${min} and ${max}.`);
  return value;
}

/** Parse a comma or newline separated list, trim it and drop empty entries. */
export function parseList(value: string, max = 500): string[] {
  const items = value
    .split(/[\n,]/)
    .map((item) => item.trim())
    .filter(Boolean);
  if (items.length > max) throw new Error(`At most ${max} items are allowed.`);
  return items;
}

/** Parse "a|b|c" lines into cell arrays. */
export function parseRows(value: string, max = 200): string[][] {
  const rows = value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => line.split("|").map((cell) => cell.trim()));
  if (rows.length > max) throw new Error(`At most ${max} rows are allowed.`);
  return rows;
}

/* ------------------------------------------------------------------ */
/* Escaping                                                            */
/* ------------------------------------------------------------------ */

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export const escapeXml = escapeHtml;

export function escapeSql(value: string): string {
  return `'${value.replaceAll("'", "''")}'`;
}

/** Neutralise spreadsheet formulas by default. */
export function csvCell(value: string | number, neutralize = true): string {
  let cell = String(value);
  if (neutralize && /^[=+\-@\t\r]/.test(cell)) cell = `'${cell}`;
  if (/[",\n\r]/.test(cell)) cell = `"${cell.replaceAll('"', '""')}"`;
  return cell;
}

export function csvTable(
  columns: readonly string[],
  rows: readonly (readonly (string | number)[])[],
): string {
  return [
    columns.map((column) => csvCell(column)).join(","),
    ...rows.map((row) => row.map((cell) => csvCell(cell)).join(",")),
  ].join("\n");
}

export function slugify(value: string): string {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function titleCase(value: string): string {
  return value.replace(/\b[a-z]/g, (letter) => letter.toUpperCase());
}

export function safeFileName(value: string, fallback = "artifact"): string {
  const name = value
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "-")
    .replace(/^[-.]+|[-.]+$/g, "")
    .slice(0, 60);
  return name || fallback;
}

export function pad(value: number, length = 2): string {
  return String(value).padStart(length, "0");
}

/* ------------------------------------------------------------------ */
/* Output builders                                                     */
/* ------------------------------------------------------------------ */

export function ok(
  output: string,
  format: string,
  details: GeneratorOutput["details"] = {},
  extras: Partial<
    Pick<
      GeneratorOutput,
      "table" | "preview" | "artifacts" | "warnings" | "assumptions"
    >
  > = {},
): GeneratorOutput {
  return {
    output,
    format,
    details,
    ...(extras.table ? { table: extras.table } : {}),
    ...(extras.preview ? { preview: extras.preview } : {}),
    ...(extras.artifacts ? { artifacts: extras.artifacts } : {}),
    warnings: extras.warnings ?? [],
    assumptions: extras.assumptions ?? [],
  };
}

export function table(
  columns: string[],
  rows: (string | number)[][],
): GeneratorTable {
  return { columns, rows };
}

export function artifact(
  name: string,
  mime: string,
  format: string,
  content: { text?: string; base64?: string },
): GeneratorArtifact {
  if (content.text === undefined && content.base64 === undefined)
    throw new Error(`Artifact ${name} has no content.`);
  return {
    name,
    mime,
    format,
    ...(content.text !== undefined ? { text: content.text } : {}),
    ...(content.base64 !== undefined ? { base64: content.base64 } : {}),
  };
}

/* ------------------------------------------------------------------ */
/* Seeded randomness                                                   */
/* ------------------------------------------------------------------ */

/** FNV-1a string hash used to derive a reproducible seed. */
export function hashSeed(seed: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < seed.length; index++) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Deterministic mulberry32 PRNG. Never use for passwords or tokens. */
export function seededRandom(seed: string | number): () => number {
  let state =
    typeof seed === "number" ? seed >>> 0 : hashSeed(seed || "utilora");
  if (!state) state = 0x9e3779b9;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function pick<T>(values: readonly T[], random: () => number): T {
  if (!values.length) throw new Error("Cannot pick from an empty list.");
  return values[Math.floor(random() * values.length)] as T;
}

export function shuffle<T>(values: readonly T[], random: () => number): T[] {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index--) {
    const swap = Math.floor(random() * (index + 1));
    [copy[index], copy[swap]] = [copy[swap] as T, copy[index] as T];
  }
  return copy;
}

export function sampleUnique<T>(
  values: readonly T[],
  count: number,
  random: () => number,
): T[] {
  if (count > values.length)
    throw new Error(
      `Cannot pick ${count} unique values from ${values.length}.`,
    );
  return shuffle(values, random).slice(0, count);
}

/* ------------------------------------------------------------------ */
/* Cryptographically secure randomness                                 */
/* ------------------------------------------------------------------ */

function webCrypto(): Crypto {
  const crypto = (globalThis as { crypto?: Crypto }).crypto;
  if (!crypto?.getRandomValues)
    throw new Error("Secure randomness is unavailable in this environment.");
  return crypto;
}

export function secureBytes(length: number): Uint8Array {
  const bytes = new Uint8Array(length);
  webCrypto().getRandomValues(bytes);
  return bytes;
}

/** Unbiased secure integer in [0, max) using rejection sampling. */
export function secureInt(max: number): number {
  if (!Number.isInteger(max) || max <= 0 || max > 2 ** 32)
    throw new Error("secureInt needs an integer bound between 1 and 2^32.");
  const limit = Math.floor(2 ** 32 / max) * max;
  const view = new Uint32Array(1);
  for (;;) {
    webCrypto().getRandomValues(view);
    const value = view[0] as number;
    if (value < limit) return value % max;
  }
}

export function securePick<T>(values: readonly T[]): T {
  if (!values.length) throw new Error("Cannot pick from an empty list.");
  return values[secureInt(values.length)] as T;
}

export function secureShuffle<T>(values: readonly T[]): T[] {
  const copy = [...values];
  for (let index = copy.length - 1; index > 0; index--) {
    const swap = secureInt(index + 1);
    [copy[index], copy[swap]] = [copy[swap] as T, copy[index] as T];
  }
  return copy;
}

export function randomHex(bytes: number): string {
  return Array.from(secureBytes(bytes), (byte) =>
    byte.toString(16).padStart(2, "0"),
  ).join("");
}

/* ------------------------------------------------------------------ */
/* Base64                                                              */
/* ------------------------------------------------------------------ */

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk)
    binary += String.fromCharCode(
      ...bytes.subarray(index, Math.min(index + chunk, bytes.length)),
    );
  return btoa(binary);
}

export function base64ToBytes(value: string): Uint8Array {
  const binary = atob(value.replace(/\s+/g, ""));
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++)
    bytes[index] = binary.charCodeAt(index);
  return bytes;
}

export function textToBase64(value: string): string {
  return bytesToBase64(new TextEncoder().encode(value));
}

/* ------------------------------------------------------------------ */
/* Minimal PNG encoder (stored deflate, no external dependency)        */
/* ------------------------------------------------------------------ */

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let index = 0; index < 256; index++) {
    let value = index;
    for (let bit = 0; bit < 8; bit++)
      value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
    table[index] = value >>> 0;
  }
  return table;
})();

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes)
    crc = (CRC_TABLE[(crc ^ byte) & 0xff] as number) ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function adler32(bytes: Uint8Array): number {
  let a = 1;
  let b = 0;
  for (const byte of bytes) {
    a = (a + byte) % 65521;
    b = (b + a) % 65521;
  }
  return ((b << 16) | a) >>> 0;
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const typeBytes = new TextEncoder().encode(type);
  const payload = new Uint8Array(typeBytes.length + data.length);
  payload.set(typeBytes);
  payload.set(data, typeBytes.length);
  const out = new Uint8Array(12 + data.length);
  const view = new DataView(out.buffer);
  view.setUint32(0, data.length);
  out.set(payload, 4);
  view.setUint32(8 + data.length, crc32(payload));
  return out;
}

function storedZlib(raw: Uint8Array): Uint8Array {
  const blocks = Math.max(1, Math.ceil(raw.length / 65535));
  const out = new Uint8Array(2 + raw.length + blocks * 5 + 4);
  let offset = 0;
  out[offset++] = 0x78;
  out[offset++] = 0x01;
  for (let block = 0; block < blocks; block++) {
    const start = block * 65535;
    const length = Math.min(65535, raw.length - start);
    out[offset++] = block === blocks - 1 ? 1 : 0;
    out[offset++] = length & 0xff;
    out[offset++] = (length >>> 8) & 0xff;
    out[offset++] = ~length & 0xff;
    out[offset++] = (~length >>> 8) & 0xff;
    out.set(raw.subarray(start, start + length), offset);
    offset += length;
  }
  const view = new DataView(out.buffer);
  view.setUint32(offset, adler32(raw));
  return out;
}

/** Encode an RGBA bitmap as a valid PNG file. */
export function encodePng(
  width: number,
  height: number,
  rgba: Uint8Array,
): Uint8Array {
  if (width <= 0 || height <= 0 || width > 4096 || height > 4096)
    throw new Error("PNG dimensions must be between 1 and 4096.");
  if (rgba.length !== width * height * 4)
    throw new Error("RGBA data does not match the PNG dimensions.");
  const stride = width * 4;
  const raw = new Uint8Array((stride + 1) * height);
  for (let row = 0; row < height; row++) {
    raw[row * (stride + 1)] = 0;
    raw.set(
      rgba.subarray(row * stride, (row + 1) * stride),
      row * (stride + 1) + 1,
    );
  }
  const header = new Uint8Array(13);
  const headerView = new DataView(header.buffer);
  headerView.setUint32(0, width);
  headerView.setUint32(4, height);
  header[8] = 8;
  header[9] = 6;
  const parts = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", storedZlib(raw)),
    chunk("IEND", new Uint8Array()),
  ];
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const part of parts) {
    out.set(part, offset);
    offset += part.length;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* Colour helpers shared by codes and graphics                          */
/* ------------------------------------------------------------------ */

export type Rgb = { r: number; g: number; b: number };

export function parseColor(value: string, fallback: Rgb): Rgb {
  const input = String(value ?? "").trim();
  const hex = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(input);
  if (!hex) return fallback;
  let digits = hex[1] as string;
  if (digits.length === 3)
    digits = digits
      .split("")
      .map((digit) => digit + digit)
      .join("");
  return {
    r: parseInt(digits.slice(0, 2), 16),
    g: parseInt(digits.slice(2, 4), 16),
    b: parseInt(digits.slice(4, 6), 16),
  };
}

export function rgbToHex({ r, g, b }: Rgb): string {
  const clamp = (value: number) =>
    Math.max(0, Math.min(255, Math.round(value)))
      .toString(16)
      .padStart(2, "0");
  return `#${clamp(r)}${clamp(g)}${clamp(b)}`;
}

export function assertColor(value: string, label: string): string {
  if (!/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.test(value.trim()))
    throw new Error(`${label} must be a hex colour such as #1f2937.`);
  return rgbToHex(parseColor(value, { r: 0, g: 0, b: 0 }));
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

/* ------------------------------------------------------------------ */
/* Minimal stored ZIP writer                                           */
/* ------------------------------------------------------------------ */

/** Build a valid uncompressed ZIP archive from named byte entries. */
export function zipFiles(
  files: readonly { name: string; data: Uint8Array }[],
): Uint8Array {
  if (!files.length) throw new Error("A ZIP needs at least one file.");
  if (files.length > 200) throw new Error("A ZIP is limited to 200 files.");
  const encoder = new TextEncoder();
  const locals: Uint8Array[] = [];
  const centrals: Uint8Array[] = [];
  let offset = 0;
  for (const file of files) {
    const name = encoder.encode(safeFileName(file.name, "file"));
    const crc = crc32(file.data);
    const local = new Uint8Array(30 + name.length + file.data.length);
    const localView = new DataView(local.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, 0, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, 0, true);
    localView.setUint16(12, 0, true);
    localView.setUint32(14, crc, true);
    localView.setUint32(18, file.data.length, true);
    localView.setUint32(22, file.data.length, true);
    localView.setUint16(26, name.length, true);
    local.set(name, 30);
    local.set(file.data, 30 + name.length);
    locals.push(local);
    const central = new Uint8Array(46 + name.length);
    const centralView = new DataView(central.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, 0, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, 0, true);
    centralView.setUint16(14, 0, true);
    centralView.setUint32(16, crc, true);
    centralView.setUint32(20, file.data.length, true);
    centralView.setUint32(24, file.data.length, true);
    centralView.setUint16(28, name.length, true);
    centralView.setUint32(42, offset, true);
    central.set(name, 46);
    centrals.push(central);
    offset += local.length;
  }
  const centralSize = centrals.reduce((sum, part) => sum + part.length, 0);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(8, files.length, true);
  endView.setUint16(10, files.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, offset, true);
  const out = new Uint8Array(offset + centralSize + end.length);
  let cursor = 0;
  for (const part of [...locals, ...centrals, end]) {
    out.set(part, cursor);
    cursor += part.length;
  }
  return out;
}
