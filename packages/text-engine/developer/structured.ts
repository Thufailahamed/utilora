/** Group A: JSON and structured data capabilities. */
import {
  escapeHtml,
  jsonTree,
  objectToXml,
  ok,
  optionalString,
  parseCsv,
  parseJson,
  parseXml,
  parseYaml,
  requireString,
  sanitizeObject,
  stringifyCsv,
  stringifyJson,
  stringifyYaml,
  table,
  xmlToObject,
  type XmlNode,
} from "./core.ts";
import type { DeveloperInput, DeveloperOutput } from "./types.ts";

export function jsonFormat(input: DeveloperInput): DeveloperOutput {
  const value = parseJson(requireString(input, "input", "JSON input"));
  const indent = Number(input.indent ?? 2);
  if (![0, 2, 4, 8].includes(indent))
    throw new Error("Indent must be 0, 2, 4 or 8.");
  const output = stringifyJson(value, indent);
  return ok(output, "json", {
    bytes: new TextEncoder().encode(output).length,
    valid: true,
  });
}

export function jsonMinify(input: DeveloperInput): DeveloperOutput {
  const value = parseJson(requireString(input, "input", "JSON input"));
  const output = stringifyJson(value, 0);
  return ok(output, "json", {
    originalBytes: new TextEncoder().encode(requireString(input, "input"))
      .length,
    minifiedBytes: new TextEncoder().encode(output).length,
  });
}

export function jsonValidate(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "JSON input");
  try {
    const value = parseJson(text);
    return ok("Valid JSON.", "text", {
      valid: true,
      type: Array.isArray(value)
        ? "array"
        : value === null
          ? "null"
          : typeof value,
    });
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "Invalid JSON.";
    return ok(
      "Invalid JSON.",
      "text",
      { valid: false, error: message },
      {
        warnings: [message],
      },
    );
  }
}

export function jsonTreeView(input: DeveloperInput): DeveloperOutput {
  const value = parseJson(requireString(input, "input", "JSON input"));
  const tree = jsonTree(value);
  const render = (nodes: ReturnType<typeof jsonTree>, depth = 0): string =>
    nodes
      .map((node) => {
        const line = `${"  ".repeat(depth)}${node.key}${node.type === "object" || node.type === "array" ? ` (${node.type})` : `: ${node.value ?? ""}`}`;
        return [
          line,
          ...(node.children
            ? render(node.children, depth + 1).split("\n")
            : []),
        ].join("\n");
      })
      .join("\n");
  return ok(
    render(tree),
    "tree",
    {
      nodes: countTreeNodes(tree),
    },
    { tree },
  );
}

function countTreeNodes(nodes: ReturnType<typeof jsonTree>): number {
  return nodes.reduce(
    (total, node) =>
      total + 1 + (node.children ? countTreeNodes(node.children) : 0),
    0,
  );
}

export function jsonEditor(input: DeveloperInput): DeveloperOutput {
  const formatted = jsonFormat(input);
  return { ...formatted, format: "json-editor" };
}

export function jsonDiff(input: DeveloperInput): DeveloperOutput {
  const left = parseJson(requireString(input, "before", "Before JSON"));
  const right = parseJson(requireString(input, "after", "After JSON"));
  const changes: {
    path: string;
    kind: "added" | "removed" | "changed";
    before?: unknown;
    after?: unknown;
  }[] = [];
  const walk = (a: unknown, b: unknown, path: string) => {
    if (changes.length > 5_000)
      throw new Error("JSON diff has too many changes.");
    if (Object.is(a, b)) return;
    if (Array.isArray(a) && Array.isArray(b)) {
      const max = Math.max(a.length, b.length);
      for (let index = 0; index < max; index++) {
        if (index >= a.length)
          changes.push({
            path: `${path}[${index}]`,
            kind: "added",
            after: b[index],
          });
        else if (index >= b.length)
          changes.push({
            path: `${path}[${index}]`,
            kind: "removed",
            before: a[index],
          });
        else walk(a[index], b[index], `${path}[${index}]`);
      }
      return;
    }
    if (
      a &&
      b &&
      typeof a === "object" &&
      typeof b === "object" &&
      !Array.isArray(a) &&
      !Array.isArray(b)
    ) {
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
      for (const key of keys) {
        const av = (a as Record<string, unknown>)[key];
        const bv = (b as Record<string, unknown>)[key];
        if (!(key in (a as object)))
          changes.push({ path: `${path}.${key}`, kind: "added", after: bv });
        else if (!(key in (b as object)))
          changes.push({ path: `${path}.${key}`, kind: "removed", before: av });
        else walk(av, bv, `${path}.${key}`);
      }
      return;
    }
    changes.push({ path, kind: "changed", before: a, after: b });
  };
  walk(left, right, "$");
  return ok(stringifyJson(changes), "json", {
    changes: changes.length,
    identical: changes.length === 0,
  });
}

export async function jsonSchemaValidate(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const data = parseJson(requireString(input, "input", "JSON input"));
  const schema = parseJson(requireString(input, "schema", "JSON Schema"));
  const { default: Ajv } = await import("ajv");
  const ajv = new Ajv({
    allErrors: true,
    strict: false,
    allowUnionTypes: true,
  });
  const validate = ajv.compile(schema as object);
  const valid = validate(data);
  const errors = (validate.errors ?? []).map(
    (error) => `${error.instancePath || "$"} ${error.message ?? "is invalid"}`,
  );
  return ok(
    valid ? "Valid against the schema." : "Invalid against the schema.",
    "text",
    {
      valid,
      errors: errors.length,
    },
    {
      warnings: errors,
      table: errors.length
        ? table(
            ["Error"],
            errors.map((error) => [error]),
          )
        : undefined,
    },
  );
}

export function jsonSchemaGenerate(input: DeveloperInput): DeveloperOutput {
  const data = parseJson(requireString(input, "input", "JSON input"));
  const infer = (value: unknown, depth = 0): Record<string, unknown> => {
    if (depth > 32) return {};
    if (value === null) return { type: "null" };
    if (Array.isArray(value)) {
      const itemSchemas = value.map((item) => infer(item, depth + 1));
      const unique = [
        ...new Map(
          itemSchemas.map((item) => [JSON.stringify(item), item]),
        ).values(),
      ];
      return {
        type: "array",
        items:
          unique.length === 0
            ? {}
            : unique.length === 1
              ? unique[0]
              : { anyOf: unique },
      };
    }
    if (typeof value === "object") {
      const entries = Object.entries(value as Record<string, unknown>);
      return {
        type: "object",
        properties: Object.fromEntries(
          entries.map(([key, item]) => [key, infer(item, depth + 1)]),
        ),
        required: entries.map(([key]) => key),
        additionalProperties: false,
      };
    }
    if (typeof value === "number")
      return { type: Number.isInteger(value) ? "integer" : "number" };
    return { type: typeof value };
  };
  const schema = {
    $schema: "https://json-schema.org/draft/2020-12/schema",
    title: "Generated schema",
    ...infer(data),
  };
  return ok(stringifyJson(schema), "json", { valid: true });
}

type JsonPathToken =
  | { kind: "key"; key: string }
  | { kind: "index"; index: number }
  | { kind: "wildcard" }
  | { kind: "recursive"; key: string };

function parseJsonPath(path: string): JsonPathToken[] {
  if (!path.startsWith("$")) throw new Error("JSONPath must start with $.");
  const tokens: JsonPathToken[] = [];
  let rest = path.slice(1);
  while (rest.length) {
    let match: RegExpExecArray | null;
    if ((match = /^\.\.([A-Za-z_$][\w$]*)/.exec(rest))) {
      tokens.push({ kind: "recursive", key: match[1]! });
      rest = rest.slice(match[0].length);
    } else if ((match = /^\.([A-Za-z_$][\w$]*)/.exec(rest))) {
      tokens.push({ kind: "key", key: match[1]! });
      rest = rest.slice(match[0].length);
    } else if (
      (match = /^\['([^']+)'\]/.exec(rest)) ||
      (match = /^\["([^"]+)"\]/.exec(rest))
    ) {
      tokens.push({ kind: "key", key: match[1]! });
      rest = rest.slice(match[0].length);
    } else if ((match = /^\[(\d+)\]/.exec(rest))) {
      tokens.push({ kind: "index", index: Number(match[1]) });
      rest = rest.slice(match[0].length);
    } else if ((match = /^\[\*\]/.exec(rest))) {
      tokens.push({ kind: "wildcard" });
      rest = rest.slice(match[0].length);
    } else if ((match = /^\.\*/.exec(rest))) {
      tokens.push({ kind: "wildcard" });
      rest = rest.slice(match[0].length);
    } else {
      throw new Error(
        `Unsupported JSONPath syntax near “${rest.slice(0, 20)}”.`,
      );
    }
  }
  return tokens;
}

export function jsonPathQuery(input: DeveloperInput): DeveloperOutput {
  const data = parseJson(requireString(input, "input", "JSON input"));
  const tokens = parseJsonPath(
    requireString(input, "path", "JSONPath expression", 500),
  );
  let current: unknown[] = [data];
  for (const token of tokens) {
    const next: unknown[] = [];
    for (const item of current) {
      if (
        token.kind === "key" &&
        item &&
        typeof item === "object" &&
        token.key in item
      )
        next.push((item as Record<string, unknown>)[token.key]);
      else if (
        token.kind === "index" &&
        Array.isArray(item) &&
        item[token.index] !== undefined
      )
        next.push(item[token.index]);
      else if (token.kind === "wildcard") {
        if (Array.isArray(item)) next.push(...item);
        else if (item && typeof item === "object")
          next.push(...Object.values(item));
      } else if (token.kind === "recursive") {
        const visit = (value: unknown, depth: number) => {
          if (depth > 64) return;
          if (value && typeof value === "object") {
            if (!Array.isArray(value) && token.key in value)
              next.push((value as Record<string, unknown>)[token.key]);
            for (const child of Object.values(value)) visit(child, depth + 1);
          }
        };
        visit(item, 0);
      }
      if (next.length > 10_000)
        throw new Error("JSONPath matched too many values.");
    }
    current = next;
  }
  return ok(
    stringifyJson(current.length === 1 ? current[0] : current),
    "json",
    {
      matches: current.length,
    },
  );
}

export async function jsonToYaml(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const data = parseJson(requireString(input, "input", "JSON input"));
  const output = await stringifyYaml(data);
  return ok(output, "yaml", {});
}

export async function yamlToJson(
  input: DeveloperInput,
): Promise<DeveloperOutput> {
  const data = await parseYaml(requireString(input, "input", "YAML input"));
  const output = stringifyJson(data);
  return ok(output, "json", {});
}

export function jsonToXml(input: DeveloperInput): DeveloperOutput {
  const data = parseJson(requireString(input, "input", "JSON input"));
  const root =
    optionalString(input, "root", "root").replace(/[^A-Za-z0-9_.:-]/g, "_") ||
    "root";
  const output = objectToXml(data, root);
  return ok(output, "xml", {});
}

export function xmlToJson(input: DeveloperInput): DeveloperOutput {
  const text = requireString(input, "input", "XML input");
  const node: XmlNode = parseXml(text);
  const data = xmlToObject(node);
  const output = stringifyJson(data);
  return ok(
    output,
    "json",
    {},
    {
      assumptions: [
        "DOMParser-style #text and @attribute keys are used for mixed content and attributes.",
      ],
    },
  );
}

function typescriptType(
  value: unknown,
  name: string,
  interfaces: string[],
  depth = 0,
): string {
  if (depth > 24) return "unknown";
  if (value === null) return "null";
  if (Array.isArray(value)) {
    const types = [
      ...new Set(
        value.map((item) =>
          typescriptType(item, `${name}Item`, interfaces, depth + 1),
        ),
      ),
    ];
    return types.length === 0
      ? "unknown[]"
      : types.length === 1
        ? `${types[0]}[]`
        : `(${types.join(" | ")})[]`;
  }
  if (typeof value === "object") {
    const interfaceName = name.replace(/[^A-Za-z0-9_]/g, "") || "Item";
    const lines = Object.entries(value as Record<string, unknown>).map(
      ([key, item]) =>
        `  ${/^[A-Za-z_$][\w$]*$/.test(key) ? key : JSON.stringify(key)}: ${typescriptType(item, `${interfaceName}${key.charAt(0).toUpperCase()}${key.slice(1)}`, interfaces, depth + 1)};`,
    );
    interfaces.push(
      `export interface ${interfaceName} {\n${lines.join("\n")}\n}`,
    );
    return interfaceName;
  }
  if (typeof value === "number")
    return Number.isInteger(value) ? "number" : "number";
  if (typeof value === "boolean") return "boolean";
  return "string";
}

export function jsonToTypescript(input: DeveloperInput): DeveloperOutput {
  const data = parseJson(requireString(input, "input", "JSON input"));
  const rootName =
    (optionalString(input, "name", "Root") || "Root").replace(
      /[^A-Za-z0-9_]/g,
      "",
    ) || "Root";
  const interfaces: string[] = [];
  const rootType = typescriptType(data, rootName, interfaces);
  const output = [
    ...interfaces.reverse(),
    // An object root already is the interface of that name.
    ...(rootType === rootName
      ? []
      : [`export type ${rootName} = ${rootType};`]),
  ].join("\n\n");
  return ok(output, "typescript", { interfaces: interfaces.length });
}

export function jsonToCsv(input: DeveloperInput): DeveloperOutput {
  const data = parseJson(requireString(input, "input", "JSON input"));
  const delimiter = optionalString(input, "delimiter", ",");
  if (![",", ";", "\t", "|"].includes(delimiter))
    throw new Error("Delimiter must be comma, semicolon, tab or pipe.");
  let rows: (string | number)[][];
  if (
    Array.isArray(data) &&
    data.every(
      (item) => item && typeof item === "object" && !Array.isArray(item),
    )
  ) {
    const keys = [
      ...new Set(data.flatMap((item) => Object.keys(item as object))),
    ];
    rows = [
      keys,
      ...data.map((item) =>
        keys.map((key) => scalar((item as Record<string, unknown>)[key])),
      ),
    ];
  } else if (data && typeof data === "object" && !Array.isArray(data)) {
    rows = [
      ["key", "value"],
      ...Object.entries(data as Record<string, unknown>).map(([key, value]) => [
        key,
        scalar(value),
      ]),
    ];
  } else {
    rows = [["value"], [scalar(data)]];
  }
  const output = stringifyCsv(rows, delimiter);
  return ok(
    output,
    "csv",
    { rows: rows.length - 1, columns: rows[0]?.length ?? 0 },
    {
      table: table(rows[0]?.map(String) ?? [], rows.slice(1)),
    },
  );
}

function scalar(value: unknown): string | number {
  if (value === null) return "";
  if (typeof value === "number" || typeof value === "string") return value;
  if (typeof value === "boolean") return value ? "true" : "false";
  return JSON.stringify(value);
}

export function csvPreview(input: DeveloperInput): DeveloperOutput {
  const rows = parseCsv(
    requireString(input, "input", "CSV input"),
    optionalString(input, "delimiter", ","),
  );
  const header = rows[0] ?? [];
  return ok(
    stringifyCsv(rows),
    "csv",
    { rows: Math.max(0, rows.length - 1), columns: header.length },
    {
      table: table(header, rows.slice(1, 201)),
    },
  );
}

export function jsonEscapePreview(value: string): string {
  return escapeHtml(value);
}

export function jsonTablePreview(input: DeveloperInput): DeveloperOutput {
  const data = parseJson(requireString(input, "input", "JSON input"));
  const rows = Array.isArray(data) ? data : [data];
  const objects = rows.filter(
    (item) => item && typeof item === "object" && !Array.isArray(item),
  ) as Record<string, unknown>[];
  const keys = [...new Set(objects.flatMap((item) => Object.keys(item)))];
  if (keys.length === 0)
    throw new Error("JSON has no object rows to show as a table.");
  return ok(
    stringifyJson(objects),
    "table",
    { rows: objects.length, columns: keys.length },
    {
      table: table(
        keys,
        objects.map((item) => keys.map((key) => scalar(item[key]))),
      ),
    },
  );
}

export function jsonSanitize(input: DeveloperInput): DeveloperOutput {
  const raw = requireString(input, "input", "JSON input");
  const data = sanitizeObject(JSON.parse(raw));
  return ok(stringifyJson(data), "json", {});
}
