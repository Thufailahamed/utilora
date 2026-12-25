/** Synthetic dataset generation and tabular/document serialisation. */
import {
  csvCell,
  escapeHtml,
  escapeSql,
  escapeXml,
  MAX_BATCH,
  MAX_ROWS,
  pad,
  pick,
  slugify,
} from "./core.ts";

export type MockFieldSpec = {
  /** Full dotted path, including [] array markers on the last segment. */
  path: string;
  name: string;
  array: boolean;
  type: string;
  args: string[];
};

const TYPE_PATTERN = /^([a-z_]+)(?:\((.*)\))?$/i;

export function parseSchema(schema: string): MockFieldSpec[] {
  // Split on commas/newlines that are outside parentheses so integer(1,100)
  // stays a single field definition.
  const entries: string[] = [];
  let depth = 0;
  let current = "";
  for (const character of schema) {
    if (character === "(") depth++;
    if (character === ")") depth = Math.max(0, depth - 1);
    if ((character === "," || character === "\n") && depth === 0) {
      if (current.trim()) entries.push(current.trim());
      current = "";
    } else current += character;
  }
  if (current.trim()) entries.push(current.trim());
  if (!entries.length) throw new Error("Define at least one field.");
  if (entries.length > 60) throw new Error("At most 60 fields are allowed.");
  return entries.map((entry) => {
    const separator = entry.indexOf(":");
    if (separator <= 0)
      throw new Error(`Field "${entry}" must look like name:type.`);
    const rawName = entry.slice(0, separator).trim();
    const rawType = entry.slice(separator + 1).trim();
    const array = rawName.endsWith("[]");
    const path = array ? rawName.slice(0, -2) : rawName;
    if (!/^[A-Za-z_][\w.]*$/.test(path))
      throw new Error(`Invalid field name "${rawName}".`);
    for (const segment of path.split("."))
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(segment))
        throw new Error(`Invalid field name "${rawName}".`);
    const match = TYPE_PATTERN.exec(rawType);
    if (!match) throw new Error(`Invalid type "${rawType}" for ${rawName}.`);
    return {
      path,
      name: path.split(".").pop() as string,
      array,
      type: (match[1] as string).toLowerCase(),
      args: match[2] ? match[2].split(",").map((arg) => arg.trim()) : [],
    };
  });
}

const FIRST_NAMES = [
  "Avery",
  "Jordan",
  "Sam",
  "Riley",
  "Morgan",
  "Casey",
  "Alex",
  "Taylor",
  "Jamie",
  "Robin",
  "Priya",
  "Mateo",
  "Noor",
  "Kwame",
  "Elena",
  "Hiro",
];
const LAST_NAMES = [
  "Bennett",
  "Okafor",
  "Nakamura",
  "Silva",
  "Patel",
  "Novak",
  "Haddad",
  "Kim",
  "Garcia",
  "Müller",
  "Ivanova",
  "Chen",
];
const COMPANIES = [
  "Northwind Labs",
  "Copperline Studio",
  "Harbor & Finch",
  "Summit Works",
  "Bright Atlas",
  "Cedar Systems",
];
const TITLES = [
  "Engineer",
  "Designer",
  "Analyst",
  "Manager",
  "Researcher",
  "Writer",
  "Developer",
  "Coordinator",
];
const CITIES = [
  "Harbor City",
  "Meadowbrook",
  "Cedar Falls",
  "Sunrise Bay",
  "Quiet Ridge",
  "Northgate",
];
const COUNTRIES = [
  "United States",
  "United Kingdom",
  "Canada",
  "Germany",
  "India",
  "Japan",
  "Brazil",
  "Australia",
];
const STREETS = [
  "Maple Street",
  "Cedar Avenue",
  "Harbor Lane",
  "Sunset Boulevard",
  "Willow Court",
  "Granite Way",
];
const WORDS = [
  "atlas",
  "ember",
  "harbor",
  "meadow",
  "quartz",
  "signal",
  "willow",
  "orbit",
  "lantern",
  "ridge",
];
const COLOR_NAMES = [
  "#d3fa72",
  "#0eac81",
  "#8656f5",
  "#f59e0b",
  "#ef4444",
  "#3b82f6",
  "#14b8a6",
  "#f472b6",
];

function integerArg(args: string[], index: number, fallback: number): number {
  const value = Number(args[index]);
  return Number.isFinite(value) ? value : fallback;
}

export function generateValue(
  spec: MockFieldSpec,
  random: () => number,
): unknown {
  const [minArg] = spec.args;
  switch (spec.type) {
    case "string": {
      const min = integerArg(spec.args, 0, 6);
      const max = integerArg(spec.args, 1, 18);
      const length =
        min + Math.floor(random() * (Math.max(min, max) - min + 1));
      const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
      return Array.from(
        { length },
        () => alphabet[Math.floor(random() * alphabet.length)],
      ).join("");
    }
    case "integer": {
      const min = integerArg(spec.args, 0, 0);
      const max = integerArg(spec.args, 1, 1000);
      return Math.floor(min + random() * (max - min + 1));
    }
    case "decimal": {
      const min = integerArg(spec.args, 0, 0);
      const max = integerArg(spec.args, 1, 1000);
      const precision = Math.max(0, Math.min(6, integerArg(spec.args, 2, 2)));
      return Number((min + random() * (max - min)).toFixed(precision));
    }
    case "boolean":
      return random() > 0.5;
    case "word":
      return pick(WORDS, random);
    case "words":
      return Array.from(
        { length: Math.max(1, Math.min(20, integerArg([minArg ?? ""], 0, 3))) },
        () => pick(WORDS, random),
      ).join(" ");
    case "sentence":
      return `${Array.from({ length: 8 }, () => pick(WORDS, random)).join(" ")}.`;
    case "lorem": {
      const words = Math.max(3, Math.min(120, integerArg(spec.args, 0, 20)));
      return `${Array.from({ length: words }, () => pick(WORDS, random)).join(" ")}.`;
    }
    case "first_name":
      return pick(FIRST_NAMES, random);
    case "last_name":
      return pick(LAST_NAMES, random);
    case "name":
      return `${pick(FIRST_NAMES, random)} ${pick(LAST_NAMES, random)}`;
    case "username":
      return `${pick(FIRST_NAMES, random).toLowerCase()}${pick(WORDS, random)}${Math.floor(random() * 90 + 10)}`;
    case "email":
      return `${pick(FIRST_NAMES, random).toLowerCase()}.${pick(LAST_NAMES, random).toLowerCase()}@example.com`;
    case "phone":
      return `+1 555-01${pad(Math.floor(random() * 100))}`;
    case "company":
      return pick(COMPANIES, random);
    case "job_title":
      return pick(TITLES, random);
    case "city":
      return pick(CITIES, random);
    case "country":
      return pick(COUNTRIES, random);
    case "street":
      return `${Math.floor(random() * 900 + 100)} ${pick(STREETS, random)}`;
    case "zip":
      return `${Math.floor(random() * 90000 + 10000)}`;
    case "date": {
      const start = Date.UTC(2024, 0, 1);
      const end = Date.UTC(2026, 11, 31);
      const date = new Date(start + random() * (end - start));
      return `${date.getUTCFullYear()}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
    }
    case "datetime": {
      const start = Date.UTC(2024, 0, 1);
      const end = Date.UTC(2026, 11, 31);
      return new Date(start + random() * (end - start)).toISOString();
    }
    case "time":
      return `${pad(Math.floor(random() * 24))}:${pad(Math.floor(random() * 60))}`;
    case "url":
      return `https://${pick(WORDS, random)}.example.com/${pick(WORDS, random)}`;
    case "ipv4":
      // RFC 5737 documentation range.
      return `192.0.2.${Math.floor(random() * 254) + 1}`;
    case "color":
      return pick(COLOR_NAMES, random);
    case "uuid": {
      const hex = Array.from({ length: 32 }, () =>
        Math.floor(random() * 16).toString(16),
      ).join("");
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-4${hex.slice(13, 16)}-a${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
    }
    case "currency":
      return pick(["USD", "EUR", "GBP", "INR", "JPY"], random);
    case "amount":
      return Number((random() * 4900 + 10).toFixed(2));
    case "enum": {
      if (!spec.args.length)
        throw new Error("enum(...) needs at least one option.");
      return pick(spec.args, random);
    }
    case "null":
      return null;
    default:
      throw new Error(
        `Unknown field type "${spec.type}". Supported: string, integer, decimal, boolean, word, words, sentence, lorem, first_name, last_name, name, username, email, phone, company, job_title, city, country, street, zip, date, datetime, time, url, ipv4, color, uuid, currency, amount, enum(...), null.`,
      );
  }
}

export function generateRecords(
  schema: string,
  count: number,
  random: () => number,
): Record<string, unknown>[] {
  const specs = parseSchema(schema);
  if (count < 1 || count > MAX_BATCH)
    throw new Error(`Record count must be 1–${MAX_BATCH}.`);
  return Array.from({ length: count }, () => {
    const record: Record<string, unknown> = {};
    for (const spec of specs) {
      const value = spec.array
        ? Array.from({ length: 1 + Math.floor(random() * 4) }, () =>
            generateValue({ ...spec, array: false }, random),
          )
        : generateValue(spec, random);
      assignPath(record, spec.path.split("."), value);
    }
    return record;
  });
}

function assignPath(
  target: Record<string, unknown>,
  segments: string[],
  value: unknown,
): void {
  let cursor = target;
  for (let index = 0; index < segments.length - 1; index++) {
    const key = segments[index] as string;
    const next = cursor[key];
    if (next === undefined) cursor[key] = {};
    else if (typeof next !== "object" || next === null || Array.isArray(next))
      throw new Error(
        `Field path conflict at "${segments.slice(0, index + 1).join(".")}".`,
      );
    cursor = cursor[key] as Record<string, unknown>;
  }
  const key = segments[segments.length - 1] as string;
  if (key in cursor)
    throw new Error(`Duplicate field "${segments.join(".")}".`);
  cursor[key] = value;
}

export function flattenRecords(records: readonly Record<string, unknown>[]): {
  columns: string[];
  rows: (string | number)[][];
} {
  const columns = [
    ...new Set(records.flatMap((record) => Object.keys(record))),
  ];
  const rows = records.map((record) =>
    columns.map((column) => {
      const value = record[column];
      return value === null || value === undefined
        ? ""
        : typeof value === "object"
          ? JSON.stringify(value)
          : typeof value === "boolean"
            ? String(value)
            : (value as string | number);
    }),
  );
  return { columns, rows };
}

export function recordsToCsv(
  records: readonly Record<string, unknown>[],
): string {
  const { columns, rows } = flattenRecords(records);
  return [
    columns.map((column) => csvCell(column)).join(","),
    ...rows.map((row) => row.map((cell) => csvCell(cell)).join(",")),
  ].join("\n");
}

export function recordsToXml(
  records: readonly Record<string, unknown>[],
  root = "records",
  item = "record",
): string {
  const tag = (value: string) => slugify(value).replace(/-/g, "_") || "field";
  const render = (value: unknown, name: string, depth: number): string => {
    const indent = "  ".repeat(depth);
    if (Array.isArray(value))
      return value.map((entry) => render(entry, name, depth)).join("\n");
    if (value && typeof value === "object") {
      const children = Object.entries(value)
        .map(([key, entry]) => render(entry, tag(key), depth + 1))
        .join("\n");
      return `${indent}<${name}>\n${children}\n${indent}</${name}>`;
    }
    return `${indent}<${name}>${escapeXml(value === null || value === undefined ? "" : String(value))}</${name}>`;
  };
  if (!/^[A-Za-z_][\w-]*$/.test(root) || !/^[A-Za-z_][\w-]*$/.test(item))
    throw new Error("Root and item names must be valid XML names.");
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<${root}>`,
    ...records.map((record) => render(record, item, 1)),
    `</${root}>`,
  ].join("\n");
}

export function recordsToSql(
  records: readonly Record<string, unknown>[],
  tableName: string,
  dialect: "postgres" | "mysql" | "sqlite",
): string {
  if (!/^[A-Za-z_][\w]*$/.test(tableName))
    throw new Error("Table name must be a valid identifier.");
  const { columns } = flattenRecords(records);
  const quote = dialect === "mysql" ? "`" : '"';
  return records
    .map((record) => {
      const values = columns.map((column) => {
        const value = record[column];
        if (value === null || value === undefined) return "NULL";
        if (typeof value === "number") return String(value);
        if (typeof value === "boolean")
          return dialect === "sqlite"
            ? value
              ? "1"
              : "0"
            : value
              ? "TRUE"
              : "FALSE";
        return escapeSql(String(value));
      });
      return `INSERT INTO ${quote}${tableName}${quote} (${columns.map((column) => `${quote}${column}${quote}`).join(", ")}) VALUES (${values.join(", ")});`;
    })
    .join("\n");
}

export function recordsToHtmlTable(
  records: readonly Record<string, unknown>[],
  caption: string,
  striped: boolean,
): string {
  const { columns, rows } = flattenRecords(records);
  return [
    `<table${striped ? ' class="striped"' : ""}>`,
    caption ? `  <caption>${escapeHtml(caption)}</caption>` : "",
    "  <thead>",
    `    <tr>${columns.map((column) => `<th scope="col">${escapeHtml(column)}</th>`).join("")}</tr>`,
    "  </thead>",
    "  <tbody>",
    ...rows.map(
      (row) =>
        `    <tr>${row.map((cell) => `<td>${escapeHtml(String(cell))}</td>`).join("")}</tr>`,
    ),
    "  </tbody>",
    "</table>",
  ]
    .filter(Boolean)
    .join("\n");
}

export function testDataset(
  count: number,
  format: "json" | "csv",
  random: () => number,
): string {
  if (count < 1 || count > MAX_ROWS)
    throw new Error(`Record count must be 1–${MAX_ROWS}.`);
  const edgeValues = [
    "",
    " leading space",
    "trailing space ",
    'quote "inside"',
    "comma,inside",
    "semicolon;inside",
    "<script>alert(1)</script>",
    "Ünïcode ✓ 日本語",
    "=SUM(A1:A2)",
    "+1-555-0100",
    "very ".repeat(24).trim(),
    "line\nbreak",
  ];
  const records = Array.from({ length: count }, (_, index) => ({
    id: index + 1,
    label: edgeValues[index % edgeValues.length] as string,
    score: Number((random() * 100).toFixed(2)),
    active: random() > 0.5,
    empty: null,
    unicode: pick(["café", "naïve", "東京", "🚀"], random),
  }));
  return format === "csv"
    ? recordsToCsv(records)
    : JSON.stringify(records, null, 2);
}

export function mockApiResponse(options: {
  resource: string;
  shape: "list" | "object" | "paginated" | "error";
  count: number;
  schema: string;
  status: number;
  random: () => number;
}): string {
  const resource = slugify(options.resource) || "items";
  const records = generateRecords(
    options.schema,
    options.count,
    options.random,
  );
  const status = options.status;
  if (options.shape === "error")
    return JSON.stringify(
      {
        status,
        error: status >= 500 ? "internal_error" : "not_found",
        message:
          status >= 500
            ? "An unexpected error occurred."
            : "The requested resource was not found.",
        requestId: "req_mock_0001",
      },
      null,
      2,
    );
  if (options.shape === "object")
    return JSON.stringify({ data: records[0] ?? null }, null, 2);
  if (options.shape === "paginated")
    return JSON.stringify(
      {
        data: records,
        meta: { page: 1, perPage: records.length, total: records.length * 3 },
        links: {
          self: `/api/${resource}?page=1`,
          next: `/api/${resource}?page=2`,
        },
      },
      null,
      2,
    );
  return JSON.stringify({ data: records }, null, 2);
}

export function sqlTableDefinition(
  tableName: string,
  columns: string,
  dialect: "postgres" | "mysql" | "sqlite",
  includeIndexes: boolean,
): string {
  if (!/^[A-Za-z_][\w]*$/.test(tableName))
    throw new Error("Table name must be a valid identifier.");
  const entries = columns
    .split(/[\n,]/)
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (!entries.length) throw new Error("Define at least one column.");
  if (entries.length > 80) throw new Error("At most 80 columns are allowed.");
  const serial =
    dialect === "postgres"
      ? "SERIAL"
      : dialect === "mysql"
        ? "INT AUTO_INCREMENT"
        : "INTEGER";
  const definitions = entries.map((entry) => {
    const [rawName, rawType, ...flags] = entry
      .split(":")
      .map((part) => part.trim());
    if (!rawName || !rawType)
      throw new Error(`Column "${entry}" must look like name:type[:flags].`);
    if (!/^[A-Za-z_][\w]*$/.test(rawName))
      throw new Error(`Invalid column name "${rawName}".`);
    const type =
      rawType.toLowerCase() === "pk"
        ? `${serial} PRIMARY KEY`
        : rawType.toLowerCase() === "fk"
          ? "INTEGER"
          : rawType;
    const extras = flags.map((flag) => {
      const lower = flag.toLowerCase();
      if (lower === "pk") return "PRIMARY KEY";
      if (lower === "unique") return "UNIQUE";
      if (lower === "not null") return "NOT NULL";
      if (lower === "null") return "NULL";
      if (lower.startsWith("default=")) return `DEFAULT ${flag.slice(8)}`;
      if (lower.startsWith("references=")) {
        const target = flag.slice(11);
        if (!/^[A-Za-z_][\w]*(\([A-Za-z_][\w]*\))?$/.test(target))
          throw new Error(`Invalid references target "${target}".`);
        return `REFERENCES ${target}`;
      }
      throw new Error(`Unknown column flag "${flag}".`);
    });
    return `  ${rawName} ${type}${extras.length ? ` ${extras.join(" ")}` : ""}`;
  });
  const quote = dialect === "mysql" ? "`" : '"';
  const suffix =
    dialect === "mysql" ? " ENGINE=InnoDB DEFAULT CHARSET=utf8mb4" : "";
  const indexes = includeIndexes
    ? entries
        .map((entry) => entry.split(":")[0]?.trim())
        .filter(Boolean)
        .slice(1, 4)
        .map(
          (column) =>
            `CREATE INDEX ${quote}idx_${tableName}_${column}${quote} ON ${quote}${tableName}${quote} (${quote}${column}${quote});`,
        )
        .join("\n")
    : "";
  return [
    `CREATE TABLE ${quote}${tableName}${quote} (`,
    definitions.join(",\n"),
    `)${suffix};`,
    ...(indexes ? [indexes] : []),
  ].join("\n");
}
