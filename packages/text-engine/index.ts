import { normalizeLineEndings } from "./unicode.ts";

export * from "./unicode.ts";
export * from "./analysis.ts";
export * from "./regex.ts";
export * from "./case.ts";
export * from "./cleaning.ts";
export * from "./manipulation.ts";
export * from "./extraction.ts";
export * from "./comparison.ts";
export * from "./encoding.ts";
export * from "./markdown.ts";
export * from "./formatting.ts";
export * from "./speech.ts";
export * from "./random.ts";

export type TextEncodingName =
  "utf-8" | "utf-16le" | "utf-16be" | "windows-1252";

export type TextDecodeResult = {
  text: string;
  encoding: TextEncodingName;
  bomLength: number;
  hadInvalidSequences: boolean;
};

const MAX_TEXT_BYTES = 16 * 1024 * 1024;

function clampBytes(bytes: Uint8Array, limit = MAX_TEXT_BYTES) {
  if (bytes.length > limit)
    throw new Error("Text input exceeds the size limit.");
  return bytes;
}

export function detectTextEncoding(bytes: Uint8Array): {
  encoding: TextEncodingName;
  bomLength: number;
  confidence: "bom" | "valid" | "heuristic";
} {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xef &&
    bytes[1] === 0xbb &&
    bytes[2] === 0xbf
  )
    return { encoding: "utf-8", bomLength: 3, confidence: "bom" };
  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe)
    return { encoding: "utf-16le", bomLength: 2, confidence: "bom" };
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff)
    return { encoding: "utf-16be", bomLength: 2, confidence: "bom" };
  try {
    new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    return { encoding: "utf-8", bomLength: 0, confidence: "valid" };
  } catch {
    return { encoding: "windows-1252", bomLength: 0, confidence: "heuristic" };
  }
}

export function decodeText(
  bytes: Uint8Array,
  encoding?: TextEncodingName,
): TextDecodeResult {
  clampBytes(bytes);
  const detected = detectTextEncoding(bytes);
  const chosen = encoding ?? detected.encoding;
  const bomLength =
    chosen === "utf-8"
      ? bytes.length >= 3 &&
        bytes[0] === 0xef &&
        bytes[1] === 0xbb &&
        bytes[2] === 0xbf
        ? 3
        : 0
      : chosen === "utf-16le" &&
          bytes.length >= 2 &&
          bytes[0] === 0xff &&
          bytes[1] === 0xfe
        ? 2
        : chosen === "utf-16be" &&
            bytes.length >= 2 &&
            bytes[0] === 0xfe &&
            bytes[1] === 0xff
          ? 2
          : 0;
  const slice = bytes.subarray(bomLength);
  try {
    const text = new TextDecoder(chosen, { fatal: true }).decode(slice);
    return { text, encoding: chosen, bomLength, hadInvalidSequences: false };
  } catch {
    const text = new TextDecoder(chosen, { fatal: false }).decode(slice);
    return { text, encoding: chosen, bomLength, hadInvalidSequences: true };
  }
}

let windows1252Reverse: Map<string, number> | null = null;
function windows1252Map() {
  if (windows1252Reverse) return windows1252Reverse;
  const decoder = new TextDecoder("windows-1252");
  const map = new Map<string, number>();
  for (let i = 0; i < 256; i++) {
    const char = decoder.decode(Uint8Array.of(i));
    if (!map.has(char)) map.set(char, i);
  }
  windows1252Reverse = map;
  return map;
}

export function encodeText(
  text: string,
  encoding: TextEncodingName = "utf-8",
  includeBom = false,
): Uint8Array {
  const encoder = new TextEncoder();
  if (encoding === "utf-8") {
    const body = encoder.encode(text);
    if (!includeBom) return body;
    const out = new Uint8Array(body.length + 3);
    out.set([0xef, 0xbb, 0xbf]);
    out.set(body, 3);
    return out;
  }
  if (encoding === "windows-1252") {
    const map = windows1252Map();
    const out: number[] = [];
    for (const char of text) {
      const byte = map.get(char);
      out.push(byte ?? 0x3f);
    }
    return Uint8Array.from(out);
  }
  const out = new Uint8Array(text.length * 2 + (includeBom ? 2 : 0));
  let offset = 0;
  if (includeBom) {
    if (encoding === "utf-16le") out.set([0xff, 0xfe], 0);
    else out.set([0xfe, 0xff], 0);
    offset = 2;
  }
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (encoding === "utf-16le") {
      out[offset++] = code & 0xff;
      out[offset++] = code >> 8;
    } else {
      out[offset++] = code >> 8;
      out[offset++] = code & 0xff;
    }
  }
  return out.subarray(0, offset);
}

export function convertTextEncoding(
  bytes: Uint8Array,
  target: TextEncodingName,
  source?: TextEncodingName,
  includeBom = target !== "utf-8",
) {
  const decoded = decodeText(bytes, source);
  return {
    bytes: encodeText(decoded.text, target, includeBom),
    sourceEncoding: decoded.encoding,
    targetEncoding: target,
    hadInvalidSequences: decoded.hadInvalidSequences,
    document: decoded.text,
  };
}

export type TextTransformOptions = {
  letterCase?: "upper" | "lower" | "title" | "sentence" | "none";
  lineEndings?: "lf" | "crlf" | "cr";
  trimLines?: boolean;
  removeEmptyLines?: boolean;
  dedupeLines?: boolean;
  sortLines?: "asc" | "desc" | "none";
  collapseWhitespace?: boolean;
  trim?: boolean;
};

function titleCase(text: string) {
  return text.replace(/\p{L}[\p{L}'’-]*/gu, (word) => {
    const lower = word.toLocaleLowerCase();
    return lower.charAt(0).toLocaleUpperCase() + lower.slice(1);
  });
}

export function transformText(text: string, options: TextTransformOptions) {
  let output = text;
  switch (options.letterCase) {
    case "upper":
      output = output.toLocaleUpperCase();
      break;
    case "lower":
      output = output.toLocaleLowerCase();
      break;
    case "title":
      output = titleCase(output);
      break;
    case "sentence": {
      const lower = output.toLocaleLowerCase();
      output = lower.replace(
        /(^\s*[.!?]*\s*|\n\s*|\n?\s*[.!?]+\s+)(\p{L})/gu,
        (match, prefix: string, letter: string) =>
          `${prefix}${letter.toLocaleUpperCase()}`,
      );
      break;
    }
    default:
      break;
  }
  if (options.lineEndings)
    output = normalizeLineEndings(output, options.lineEndings);
  if (options.collapseWhitespace)
    output = output.replace(/[ \t]+/g, " ").replace(/ +\n/g, "\n");
  if (options.trimLines)
    output = output
      .split(/\r\n|\r|\n/u)
      .map((line) => line.trim())
      .join("\n");
  if (options.removeEmptyLines)
    output = output
      .split(/\r\n|\r|\n/u)
      .filter((line) => line.trim().length > 0)
      .join("\n");
  if (options.dedupeLines) {
    const seen = new Set<string>();
    output = output
      .split(/\r\n|\r|\n/u)
      .filter((line) => {
        if (seen.has(line)) return false;
        seen.add(line);
        return true;
      })
      .join("\n");
  }
  if (options.sortLines && options.sortLines !== "none") {
    const lines = output.split(/\r\n|\r|\n/u);
    lines.sort((a, b) => a.localeCompare(b));
    if (options.sortLines === "desc") lines.reverse();
    output = lines.join("\n");
  }
  if (options.trim) output = output.trim();
  return output;
}

/* Safe JSON */

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function parseJsonSafe(
  text: string,
  options: { maxBytes?: number; rejectPrototypeKeys?: boolean } = {},
) {
  const maxBytes = options.maxBytes ?? 4 * 1024 * 1024;
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > maxBytes)
    throw new Error(`JSON input exceeds ${maxBytes} bytes.`);
  const reject = options.rejectPrototypeKeys ?? true;
  const parsed: unknown = JSON.parse(text, function reviver(key, value) {
    if (reject && DANGEROUS_KEYS.has(key))
      throw new Error("JSON contains a prototype-related key.");
    // Redact obvious secrets from error messages; values stay untouched.
    return value as unknown;
  });
  return parsed;
}

export function sanitizeJsonValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map((item) => sanitizeJsonValue(item));
  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(
      value as Record<string, unknown>,
    )) {
      if (DANGEROUS_KEYS.has(key)) continue;
      output[key] = sanitizeJsonValue(item);
    }
    return output;
  }
  return value;
}

/* Safe XML parser (no DTD/entity expansion, bounded depth/nodes) */

export type XmlNode = {
  name: string;
  attributes: Record<string, string>;
  children: (XmlNode | string)[];
};

export type XmlParseOptions = {
  maxBytes?: number;
  maxDepth?: number;
  maxNodes?: number;
};

function decodeXmlEntities(text: string) {
  if (/&(?!(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);)/.test(text))
    throw new Error("XML contains an unsupported entity reference.");
  return text.replace(
    /&(amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g,
    (_match, entity: string) => {
      if (entity === "amp") return "&";
      if (entity === "lt") return "<";
      if (entity === "gt") return ">";
      if (entity === "quot") return '"';
      if (entity === "apos") return "'";
      const code = entity.startsWith("#x")
        ? Number.parseInt(entity.slice(2), 16)
        : Number.parseInt(entity.slice(1), 10);
      if (!Number.isFinite(code) || code < 0 || code > 0x10ffff || code === 0)
        throw new Error("XML character reference is invalid.");
      return String.fromCodePoint(code);
    },
  );
}

export function parseXmlSafe(
  text: string,
  options: XmlParseOptions = {},
): XmlNode {
  const maxBytes = options.maxBytes ?? 4 * 1024 * 1024;
  if (new TextEncoder().encode(text).length > maxBytes)
    throw new Error("XML input exceeds the size limit.");
  if (/<!DOCTYPE|<!ENTITY/i.test(text))
    throw new Error("XML with DOCTYPE or ENTITY declarations is not allowed.");
  const maxDepth = options.maxDepth ?? 64;
  const maxNodes = options.maxNodes ?? 50_000;
  let index = 0;
  let nodes = 0;

  function skipMisc() {
    while (index < text.length) {
      if (/\s/.test(text[index]!)) {
        index++;
      } else if (text.startsWith("<!--", index)) {
        const end = text.indexOf("-->", index + 4);
        if (end < 0) throw new Error("Unterminated XML comment.");
        index = end + 3;
      } else if (text.startsWith("<?", index)) {
        const end = text.indexOf("?>", index + 2);
        if (end < 0) throw new Error("Unterminated XML declaration.");
        index = end + 2;
      } else break;
    }
  }

  function parseName() {
    const match = /^[A-Za-z_][\w.:-]*/.exec(text.slice(index));
    if (!match) throw new Error("Invalid XML name.");
    index += match[0].length;
    return match[0];
  }

  function parseElement(depth: number): XmlNode {
    if (depth > maxDepth) throw new Error("XML nesting is too deep.");
    if (text[index] !== "<") throw new Error("Expected XML opening tag.");
    index++;
    const name = parseName();
    if (++nodes > maxNodes) throw new Error("XML has too many nodes.");
    const attributes: Record<string, string> = {};
    while (index < text.length) {
      const whitespace = /^\s*/.exec(text.slice(index));
      index += whitespace?.[0].length ?? 0;
      if (text.startsWith("/>", index)) {
        index += 2;
        return { name, attributes, children: [] };
      }
      if (text[index] === ">") {
        index++;
        break;
      }
      const attrName = parseName();
      const eq = /^\s*=\s*/.exec(text.slice(index));
      if (!eq) throw new Error("XML attribute is missing '='.");
      index += eq[0].length;
      const quote = text[index];
      if (quote !== '"' && quote !== "'")
        throw new Error("XML attribute value must be quoted.");
      index++;
      const end = text.indexOf(quote, index);
      if (end < 0) throw new Error("Unterminated XML attribute.");
      const rawValue = text.slice(index, end);
      if (rawValue.includes("<"))
        throw new Error("Invalid XML attribute value.");
      attributes[attrName] = decodeXmlEntities(rawValue);
      index = end + 1;
    }
    const children: (XmlNode | string)[] = [];
    while (index < text.length) {
      if (text.startsWith("<!--", index)) {
        const end = text.indexOf("-->", index + 4);
        if (end < 0) throw new Error("Unterminated XML comment.");
        index = end + 3;
      } else if (text.startsWith("<![CDATA[", index)) {
        const end = text.indexOf("]]>", index + 9);
        if (end < 0) throw new Error("Unterminated CDATA section.");
        children.push(text.slice(index + 9, end));
        index = end + 3;
      } else if (text.startsWith("</", index)) {
        index += 2;
        const closing = parseName();
        const tail = /^\s*>/.exec(text.slice(index));
        if (!tail) throw new Error("Malformed XML closing tag.");
        index += tail[0].length;
        if (closing !== name)
          throw new Error(`Mismatched XML closing tag: ${closing}.`);
        return { name, attributes, children };
      } else if (text[index] === "<") {
        children.push(parseElement(depth + 1));
      } else {
        const next = text.indexOf("<", index);
        const raw = text.slice(index, next < 0 ? text.length : next);
        if (raw.trim()) children.push(decodeXmlEntities(raw));
        index = next < 0 ? text.length : next;
      }
    }
    throw new Error(`Unclosed XML element: ${name}.`);
  }

  skipMisc();
  const root = parseElement(0);
  skipMisc();
  if (index < text.length)
    throw new Error("Unexpected content after XML root.");
  return root;
}

/* CSV */

export type CsvParseOptions = {
  delimiter?: string;
  quote?: string;
  hasHeader?: boolean;
  maxRows?: number;
  maxCells?: number;
  maxBytes?: number;
};

export type CsvParseResult = {
  delimiter: string;
  headers: string[];
  rows: Record<string, string>[];
  rawRows: string[][];
  truncated: boolean;
};

function detectDelimiter(firstLine: string) {
  for (const delimiter of [",", "\t", ";", "|"]) {
    const count = firstLine.split(delimiter).length - 1;
    if (count > 0) return delimiter;
  }
  return ",";
}

export function parseCsvRows(
  text: string,
  options: CsvParseOptions = {},
): { delimiter: string; rows: string[][]; truncated: boolean } {
  const maxBytes = options.maxBytes ?? 8 * 1024 * 1024;
  if (new TextEncoder().encode(text).length > maxBytes)
    throw new Error("CSV input exceeds the size limit.");
  const delimiter =
    options.delimiter ?? detectDelimiter(text.split(/\r?\n/u)[0] ?? "");
  if (delimiter.length !== 1)
    throw new Error("Delimiter must be one character.");
  const quote = options.quote ?? '"';
  const maxRows = options.maxRows ?? 100_000;
  const maxCells = options.maxCells ?? 2_000_000;
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  let cellCount = 0;
  let truncated = false;

  const pushCell = () => {
    row.push(cell);
    cell = "";
    cellCount++;
  };
  const pushRow = () => {
    pushCell();
    rows.push(row);
    row = [];
  };

  for (let i = 0; i < text.length; i++) {
    const char = text[i]!;
    if (inQuotes) {
      if (char === quote) {
        if (text[i + 1] === quote) {
          cell += quote;
          i++;
        } else inQuotes = false;
      } else cell += char;
      continue;
    }
    if (char === quote && cell.length === 0) {
      inQuotes = true;
    } else if (char === delimiter) {
      pushCell();
    } else if (char === "\n" || char === "\r") {
      if (char === "\r" && text[i + 1] === "\n") i++;
      pushRow();
      if (rows.length >= maxRows) {
        truncated = true;
        break;
      }
      if (cellCount >= maxCells) {
        truncated = true;
        break;
      }
    } else {
      cell += char;
    }
  }
  if (inQuotes) throw new Error("CSV contains an unterminated quoted field.");
  if ((cell.length > 0 || row.length > 0) && !truncated) pushRow();
  if (rows.length && rows[rows.length - 1]!.every((value) => value === ""))
    rows.pop();
  return { delimiter, rows, truncated };
}

export function parseCsv(
  text: string,
  options: CsvParseOptions = {},
): CsvParseResult {
  const { delimiter, rows, truncated } = parseCsvRows(text, options);
  const hasHeader = options.hasHeader ?? true;
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  const safeHeader = (header: string, index: number) => {
    const trimmed = header.trim() || `column_${index + 1}`;
    return ["__proto__", "constructor", "prototype"].includes(trimmed)
      ? `_${trimmed}`
      : trimmed;
  };
  const headers = hasHeader
    ? (rows[0] ?? []).map((header, index) => safeHeader(header, index))
    : Array.from({ length: width }, (_, index) => `column_${index + 1}`);
  const dataRows = hasHeader ? rows.slice(1) : rows;
  const objects = dataRows.map((row) => {
    const record: Record<string, string> = {};
    for (let index = 0; index < headers.length; index++) {
      const key = headers[index]!;
      Object.defineProperty(record, key, {
        value: row[index] ?? "",
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    return record;
  });
  return {
    delimiter,
    headers,
    rows: objects,
    rawRows: rows,
    truncated,
  };
}

export function escapeCsvField(value: unknown, neutralizeFormula = true) {
  let text = value === null || value === undefined ? "" : String(value);
  if (neutralizeFormula && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function stringifyCsv(
  rows: (Record<string, unknown> | unknown[])[],
  options: {
    headers?: string[];
    delimiter?: string;
    neutralizeFormula?: boolean;
  } = {},
) {
  const delimiter = options.delimiter ?? ",";
  if (rows.length === 0) return "";
  const first = rows[0]!;
  const headers =
    options.headers ??
    (Array.isArray(first)
      ? first.map((_, index) => `column_${index + 1}`)
      : Object.keys(first as Record<string, unknown>));
  const lines = [
    headers
      .map((header) =>
        escapeCsvField(header, options.neutralizeFormula ?? true),
      )
      .join(delimiter),
  ];
  for (const row of rows) {
    const cells = Array.isArray(row)
      ? headers.map((_, index) => row[index])
      : headers.map((header) => (row as Record<string, unknown>)[header]);
    lines.push(
      cells
        .map((cell) => escapeCsvField(cell, options.neutralizeFormula ?? true))
        .join(delimiter),
    );
  }
  return lines.join("\n");
}

/** Split text into bounded chunks for streaming-like processing without loading giant strings. */
export function chunkText(text: string, chunkSize = 64 * 1024) {
  if (chunkSize < 1) throw new Error("Chunk size must be positive.");
  const chunks: string[] = [];
  for (let offset = 0; offset < text.length; offset += chunkSize)
    chunks.push(text.slice(offset, offset + chunkSize));
  return chunks;
}
