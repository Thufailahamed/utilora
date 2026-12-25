/** Shared helpers for developer capabilities. */
import type {
  DeveloperInput,
  DeveloperOutput,
  DeveloperTable,
  DeveloperTreeNode,
} from "./types.ts";

export const MAX_TEXT = 500_000;
export const MAX_ROWS = 5_000;

export function requireString(
  input: DeveloperInput,
  key: string,
  label = key,
  max = MAX_TEXT,
): string {
  const value = input[key];
  if (typeof value !== "string" || value.length === 0)
    throw new Error(`${label} is required.`);
  if (value.length > max)
    throw new Error(`${label} is too long (maximum ${max} characters).`);
  return value;
}

export function optionalString(
  input: DeveloperInput,
  key: string,
  fallback = "",
): string {
  const value = input[key];
  if (value === undefined || value === null) return fallback;
  if (typeof value !== "string") return String(value);
  return value;
}

export function requireNumber(
  input: DeveloperInput,
  key: string,
  label = key,
  min = -Number.MAX_SAFE_INTEGER,
  max = Number.MAX_SAFE_INTEGER,
): number {
  const raw = input[key];
  const value = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(value))
    throw new Error(`${label} must be a finite number.`);
  if (value < min || value > max)
    throw new Error(`${label} must be between ${min} and ${max}.`);
  return value;
}

export function optionalNumber(
  input: DeveloperInput,
  key: string,
  fallback: number,
  min = -Number.MAX_SAFE_INTEGER,
  max = Number.MAX_SAFE_INTEGER,
): number {
  if (input[key] === undefined || input[key] === "") return fallback;
  return requireNumber(input, key, key, min, max);
}

export function booleanValue(
  input: DeveloperInput,
  key: string,
  fallback = false,
): boolean {
  const value = input[key];
  if (value === undefined) return fallback;
  if (typeof value === "boolean") return value;
  return String(value).toLowerCase() === "true" || String(value) === "1";
}

export function ok(
  output: string,
  format: string,
  details: DeveloperOutput["details"] = {},
  extra: Partial<Omit<DeveloperOutput, "output" | "format" | "details">> = {},
): DeveloperOutput {
  return {
    output,
    format,
    details,
    warnings: extra.warnings ?? [],
    assumptions: extra.assumptions ?? [],
    ...(extra.table ? { table: extra.table } : {}),
    ...(extra.tree ? { tree: extra.tree } : {}),
    ...(extra.preview ? { preview: extra.preview } : {}),
  };
}

export function table(
  columns: string[],
  rows: (string | number)[][],
): DeveloperTable {
  if (rows.length > MAX_ROWS)
    throw new Error(`Table is limited to ${MAX_ROWS} rows.`);
  return { columns, rows };
}

const DANGEROUS_KEYS = new Set(["__proto__", "constructor", "prototype"]);

export function sanitizeObject(value: unknown, depth = 0): unknown {
  if (depth > 64) throw new Error("JSON nesting is too deep.");
  if (Array.isArray(value)) {
    if (value.length > 100_000) throw new Error("JSON array is too large.");
    return value.map((item) => sanitizeObject(item, depth + 1));
  }
  if (value && typeof value === "object") {
    const result: Record<string, unknown> = Object.create(null);
    const entries = Object.entries(value as Record<string, unknown>);
    if (entries.length > 100_000) throw new Error("JSON object is too large.");
    for (const [key, item] of entries) {
      if (DANGEROUS_KEYS.has(key)) continue;
      result[key] = sanitizeObject(item, depth + 1);
    }
    return result;
  }
  return value;
}

export function parseJson(text: string): unknown {
  if (text.length > MAX_TEXT) throw new Error("JSON input is too large.");
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Invalid JSON.";
    throw new Error(`Invalid JSON: ${message}`);
  }
  return sanitizeObject(parsed);
}

export function stringifyJson(value: unknown, indent = 2): string {
  return JSON.stringify(value, null, indent);
}

export async function parseYaml(text: string): Promise<unknown> {
  if (text.length > MAX_TEXT) throw new Error("YAML input is too large.");
  const { parse } = await import("yaml");
  try {
    return sanitizeObject(parse(text, { maxAliasCount: 100 }));
  } catch (cause) {
    throw new Error(
      `Invalid YAML: ${cause instanceof Error ? cause.message : "parse failed"}`,
    );
  }
}

export async function stringifyYaml(value: unknown): Promise<string> {
  const { stringify } = await import("yaml");
  return stringify(value, { lineWidth: 100 });
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function decodeEntities(value: string): string {
  const named: Record<string, string> = {
    amp: "&",
    lt: "<",
    gt: ">",
    quot: '"',
    apos: "'",
    nbsp: "\u00a0",
  };
  return value.replace(
    /&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,
    (match, entity: string) => {
      if (entity.startsWith("#x") || entity.startsWith("#X")) {
        const code = Number.parseInt(entity.slice(2), 16);
        return Number.isFinite(code) ? String.fromCodePoint(code) : match;
      }
      if (entity.startsWith("#")) {
        const code = Number.parseInt(entity.slice(1), 10);
        return Number.isFinite(code) ? String.fromCodePoint(code) : match;
      }
      return named[entity.toLowerCase()] ?? match;
    },
  );
}

/* A deliberately small, safe XML reader: no DTD, no entities, bounded depth. */
export type XmlNode =
  | {
      type: "element";
      name: string;
      attributes: Record<string, string>;
      children: XmlNode[];
    }
  | { type: "text"; value: string };

export function parseXml(text: string): XmlNode {
  if (text.length > MAX_TEXT) throw new Error("XML input is too large.");
  if (/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text))
    throw new Error(
      "DTD, entity declarations and stylesheet processing instructions are not supported.",
    );
  let index = 0;
  let nodeCount = 0;
  const stack: Extract<XmlNode, { type: "element" }>[] = [];
  let root: XmlNode | null = null;
  const push = (node: XmlNode) => {
    nodeCount += 1;
    if (nodeCount > 200_000) throw new Error("XML has too many nodes.");
    if (stack.length > 0) stack[stack.length - 1]!.children.push(node);
    else if (root) throw new Error("XML must have exactly one root element.");
    else root = node;
  };
  while (index < text.length) {
    if (text.startsWith("<!--", index)) {
      const end = text.indexOf("-->", index + 4);
      if (end < 0) throw new Error("Unclosed XML comment.");
      index = end + 3;
      continue;
    }
    if (text.startsWith("<?", index)) {
      const end = text.indexOf("?>", index + 2);
      if (end < 0) throw new Error("Unclosed XML processing instruction.");
      index = end + 2;
      continue;
    }
    if (text.startsWith("<![CDATA[", index)) {
      const end = text.indexOf("]]>", index + 9);
      if (end < 0) throw new Error("Unclosed CDATA section.");
      if (stack.length === 0)
        throw new Error("CDATA must be inside the root element.");
      push({ type: "text", value: text.slice(index + 9, end) });
      index = end + 3;
      continue;
    }
    if (text[index] === "<") {
      const end = text.indexOf(">", index + 1);
      if (end < 0) throw new Error("Unclosed XML tag.");
      const raw = text.slice(index + 1, end).trim();
      if (raw.startsWith("/")) {
        const name = raw.slice(1).trim();
        const current = stack.pop();
        if (!current || current.name !== name)
          throw new Error(`Mismatched XML closing tag </${name}>.`);
      } else {
        const selfClosing = raw.endsWith("/");
        const content = selfClosing ? raw.slice(0, -1).trim() : raw;
        const match = /^([A-Za-z_][\w:.-]*)([\s\S]*)$/.exec(content);
        if (!match) throw new Error("Invalid XML element name.");
        const attributes: Record<string, string> = {};
        const attrSource = match[2] ?? "";
        const attrPattern = /([A-Za-z_][\w:.-]*)\s*=\s*("([^"]*)"|'([^']*)')/g;
        let consumed = 0;
        for (const attr of attrSource.matchAll(attrPattern)) {
          attributes[attr[1]!] = decodeEntities(attr[3] ?? attr[4] ?? "");
          consumed += attr[0].length;
        }
        if (attrSource.replace(attrPattern, "").trim())
          throw new Error("Invalid XML attribute syntax.");
        if (consumed > 0 || attrSource.trim()) {
          // The loop above validates; this branch intentionally does nothing else.
        }
        const node: Extract<XmlNode, { type: "element" }> = {
          type: "element",
          name: match[1]!,
          attributes,
          children: [],
        };
        push(node);
        if (!selfClosing) stack.push(node);
        if (stack.length > 256) throw new Error("XML nesting is too deep.");
      }
      index = end + 1;
      continue;
    }
    const next = text.indexOf("<", index);
    const endText = next < 0 ? text.length : next;
    const value = text.slice(index, endText);
    if (value.trim()) {
      if (stack.length === 0) throw new Error("Text outside the root element.");
      push({ type: "text", value: decodeEntities(value) });
    }
    index = endText;
  }
  if (stack.length)
    throw new Error(`Unclosed XML element <${stack[stack.length - 1]!.name}>.`);
  if (!root) throw new Error("XML has no root element.");
  return root;
}

export function xmlToObject(node: XmlNode): unknown {
  if (node.type === "text") return node.value;
  const children = node.children.filter(
    (child) => child.type === "element" || child.value.trim(),
  );
  const attributes = Object.keys(node.attributes).length
    ? Object.fromEntries(
        Object.entries(node.attributes).map(([key, value]) => [
          `@${key}`,
          value,
        ]),
      )
    : {};
  if (children.length === 0)
    return Object.keys(attributes).length ? attributes : "";
  const grouped: Record<string, unknown[]> = Object.create(null);
  for (const child of children) {
    if (child.type === "text") {
      grouped["#text"] = [...(grouped["#text"] ?? []), child.value];
    } else {
      grouped[child.name] = [
        ...(grouped[child.name] ?? []),
        xmlToObject(child),
      ];
    }
  }
  const result: Record<string, unknown> = { ...attributes };
  for (const [key, values] of Object.entries(grouped)) {
    result[key] = values.length === 1 ? values[0] : values;
  }
  return result;
}

export function objectToXml(value: unknown, rootName = "root"): string {
  const lines: string[] = [];
  const walk = (name: string, item: unknown, depth: number) => {
    if (depth > 128) throw new Error("XML nesting is too deep.");
    const indent = "  ".repeat(depth);
    const safeName = name.replace(/[^A-Za-z0-9_.:-]/g, "_") || "item";
    if (Array.isArray(item)) {
      for (const child of item) walk(safeName, child, depth);
      return;
    }
    if (item && typeof item === "object") {
      const record = item as Record<string, unknown>;
      const attributes = Object.entries(record)
        .filter(
          ([key, value]) =>
            key.startsWith("@") &&
            (typeof value === "string" || typeof value === "number"),
        )
        .map(
          ([key, value]) =>
            ` ${key.slice(1).replace(/[^A-Za-z0-9_.:-]/g, "_")}="${escapeHtml(String(value))}"`,
        )
        .join("");
      const children = Object.entries(record).filter(
        ([key]) => !key.startsWith("@") && key !== "#text",
      );
      const text =
        record["#text"] === undefined
          ? ""
          : escapeHtml(String(record["#text"]));
      if (children.length === 0) {
        lines.push(`${indent}<${safeName}${attributes}>${text}</${safeName}>`);
      } else {
        lines.push(`${indent}<${safeName}${attributes}>`);
        if (text) lines.push(`${indent}  ${text}`);
        for (const [childName, child] of children)
          walk(childName, child, depth + 1);
        lines.push(`${indent}</${safeName}>`);
      }
      return;
    }
    lines.push(
      `${indent}<${safeName}>${escapeHtml(String(item ?? ""))}</${safeName}>`,
    );
  };
  if (value && typeof value === "object" && !Array.isArray(value)) {
    for (const [name, item] of Object.entries(value as Record<string, unknown>))
      walk(name, item, 0);
  } else {
    walk(rootName, value, 0);
  }
  return lines.join("\n");
}

export function parseCsv(text: string, delimiter = ","): string[][] {
  if (text.length > MAX_TEXT) throw new Error("CSV input is too large.");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let quoted = false;
  for (let index = 0; index < text.length; index++) {
    const character = text[index]!;
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          field += '"';
          index += 1;
        } else quoted = false;
      } else field += character;
      continue;
    }
    if (character === '"') {
      quoted = true;
      continue;
    }
    if (character === delimiter) {
      row.push(field);
      field = "";
      continue;
    }
    if (character === "\n") {
      row.push(field.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      field = "";
      if (rows.length > MAX_ROWS)
        throw new Error(`CSV is limited to ${MAX_ROWS} rows.`);
      continue;
    }
    field += character;
  }
  if (quoted) throw new Error("CSV has an unterminated quoted field.");
  if (field.length || row.length) {
    row.push(field.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows;
}

export function stringifyCsv(
  rows: (string | number)[][],
  delimiter = ",",
): string {
  return rows
    .map((row) =>
      row
        .map((cell) => {
          let value = String(cell ?? "");
          if (/^[=+\-@]/.test(value)) value = `'${value}`;
          return /["\n\r]|,|;|\t/.test(value)
            ? `"${value.replaceAll('"', '""')}"`
            : value;
        })
        .join(delimiter),
    )
    .join("\n");
}

export function jsonTree(value: unknown, key = "$"): DeveloperTreeNode[] {
  const node = (item: unknown, name: string): DeveloperTreeNode => {
    if (item === null) return { key: name, type: "null", value: "null" };
    if (Array.isArray(item))
      return {
        key: name,
        type: "array",
        children: item.map((child, index) => node(child, `[${index}]`)),
      };
    if (typeof item === "object")
      return {
        key: name,
        type: "object",
        children: Object.entries(item as Record<string, unknown>).map(
          ([childKey, child]) => node(child, childKey),
        ),
      };
    return {
      key: name,
      type:
        typeof item === "boolean"
          ? "boolean"
          : typeof item === "number"
            ? "number"
            : "string",
      value: String(item),
    };
  };
  return [node(value, key)];
}

export function secretWarnings(text: string): string[] {
  const warnings: string[] = [];
  if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(text))
    warnings.push(
      "Private-key material was detected. It is processed locally and is not saved automatically.",
    );
  if (
    /\b(?:AKIA[0-9A-Z]{16}|sk-[A-Za-z0-9_-]{16,}|gh[pousr]_[A-Za-z0-9]{20,})\b/.test(
      text,
    )
  )
    warnings.push(
      "A string resembling an API token was detected. Rotate any real exposed secret.",
    );
  if (/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\b/.test(text))
    warnings.push(
      "A JWT was detected. Decoding it does not verify its signature or trust.",
    );
  return warnings;
}
