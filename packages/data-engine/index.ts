import {
  parseCsv,
  parseJsonSafe,
  parseXmlSafe,
  stringifyCsv,
  type XmlNode,
} from "@utilora/text-engine";

export type DataFormat = "json" | "csv" | "tsv" | "xml" | "jsonl";
export type DataRow = Record<string, unknown>;

const DANGEROUS = new Set(["__proto__", "constructor", "prototype"]);
const MAX_ROWS = 100_000;
const MAX_COLUMNS = 500;
const MAX_OBJECT_DEPTH = 16;

function safeKey(key: string) {
  return DANGEROUS.has(key) ? `_${key}` : key;
}

function replaceDangerousKeys(value: unknown, depth = 0): unknown {
  if (depth > MAX_OBJECT_DEPTH)
    throw new Error("Data structure is too deeply nested.");
  if (Array.isArray(value))
    return value.map((item) => replaceDangerousKeys(item, depth + 1));
  if (value && typeof value === "object") {
    const output: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>))
      output[safeKey(key)] = replaceDangerousKeys(item, depth + 1);
    return output;
  }
  return value;
}

function flattenRecord(
  record: DataRow,
  prefix = "",
  output: DataRow = {},
  depth = 0,
) {
  if (depth > 8) throw new Error("Object is too deeply nested to flatten.");
  for (const [key, value] of Object.entries(record)) {
    const name = safeKey(prefix ? `${prefix}.${key}` : key);
    if (value && typeof value === "object" && !Array.isArray(value)) {
      flattenRecord(value as DataRow, name, output, depth + 1);
    } else if (Array.isArray(value)) {
      output[name] = value
        .map((item) =>
          item && typeof item === "object" ? JSON.stringify(item) : item,
        )
        .join("; ");
    } else {
      output[name] = value;
    }
  }
  return output;
}

function normalizeRows(
  value: unknown,
  flatten: boolean,
): { rows: DataRow[]; columns: string[] } {
  let list: unknown[];
  if (Array.isArray(value)) list = value;
  else if (
    value &&
    typeof value === "object" &&
    Array.isArray((value as { rows?: unknown }).rows)
  )
    list = (value as { rows: unknown[] }).rows;
  else
    throw new Error(
      "JSON data must be an array of objects or an object with a rows array.",
    );
  if (list.length > MAX_ROWS)
    throw new Error(`Dataset exceeds ${MAX_ROWS} rows.`);
  const rows: DataRow[] = [];
  const columns = new Set<string>();
  for (const item of list) {
    if (!item || typeof item !== "object" || Array.isArray(item))
      throw new Error("Each row must be a JSON object.");
    const normalized = replaceDangerousKeys(
      flatten ? flattenRecord(item as DataRow) : item,
    ) as DataRow;
    if (Object.keys(normalized).length > MAX_COLUMNS)
      throw new Error(`Dataset exceeds ${MAX_COLUMNS} columns.`);
    for (const key of Object.keys(normalized)) columns.add(key);
    rows.push(normalized);
  }
  return { rows, columns: [...columns] };
}

export function parseJsonRows(
  text: string,
  options: { flatten?: boolean } = {},
) {
  return normalizeRows(parseJsonSafe(text), options.flatten ?? false);
}

export function parseJsonLines(
  text: string,
  options: { flatten?: boolean } = {},
) {
  const lines = text.split(/\r?\n/u).filter((line) => line.trim());
  if (lines.length > MAX_ROWS)
    throw new Error(`Dataset exceeds ${MAX_ROWS} rows.`);
  const rows: DataRow[] = [];
  let columns = new Set<string>();
  for (const [index, line] of lines.entries()) {
    try {
      const parsed = parseJsonSafe(line);
      const { rows: parsedRows, columns: parsedColumns } = normalizeRows(
        [parsed],
        options.flatten ?? false,
      );
      rows.push(...parsedRows);
      columns = new Set([...columns, ...parsedColumns]);
    } catch (error) {
      throw new Error(
        `Invalid JSON on line ${index + 1}: ${error instanceof Error ? error.message : "parse error"}`,
      );
    }
  }
  return { rows, columns: [...columns] };
}

function xmlNodeToValue(node: XmlNode): unknown {
  if (node.children.length === 0) return "";
  const elements = node.children.filter(
    (child): child is XmlNode => typeof child !== "string",
  );
  const texts = node.children
    .filter((child): child is string => typeof child === "string")
    .map((text) => text.trim())
    .filter(Boolean);
  if (elements.length === 0) return texts.join(" ");
  const output: DataRow = {};
  for (const element of elements) {
    const value = xmlNodeToValue(element);
    if (element.name in output) {
      const existing = output[element.name];
      output[element.name] = Array.isArray(existing)
        ? [...existing, value]
        : [existing, value];
    } else output[element.name] = value;
  }
  if (texts.length) output["#text"] = texts.join(" ");
  return output;
}

export function parseXmlRows(text: string) {
  const root = parseXmlSafe(text);
  const elements = root.children.filter(
    (child): child is XmlNode => typeof child !== "string",
  );
  const rows = elements.map((element) => {
    if (element.children.every((child) => typeof child === "string"))
      return { [element.name]: (element.children as string[]).join("").trim() };
    const value = xmlNodeToValue(element);
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as DataRow)
      : { [element.name]: value };
  });
  const columns = [...new Set(rows.flatMap((row) => Object.keys(row)))];
  return { rows: rows.slice(0, MAX_ROWS), columns, rootName: root.name };
}

export function parseTabular(
  text: string,
  format: DataFormat,
  options: { flatten?: boolean } = {},
): { rows: DataRow[]; columns: string[]; truncated?: boolean } {
  if (format === "json") return parseJsonRows(text, options);
  if (format === "jsonl") return parseJsonLines(text, options);
  if (format === "xml") return parseXmlRows(text);
  const delimiter = format === "tsv" ? "\t" : ",";
  const parsed = parseCsv(text, {
    delimiter,
    hasHeader: true,
    maxRows: MAX_ROWS,
  });
  const rows = parsed.rows.map((row) => {
    const safe: DataRow = {};
    for (const [key, value] of Object.entries(row)) safe[safeKey(key)] = value;
    return safe;
  });
  return {
    rows,
    columns: parsed.headers.map(safeKey),
    truncated: parsed.truncated,
  };
}

export function csvToJson(
  text: string,
  options: {
    delimiter?: string;
    dynamicTyping?: boolean;
    hasHeader?: boolean;
  } = {},
) {
  const parsed = parseCsv(text, {
    delimiter: options.delimiter,
    hasHeader: options.hasHeader ?? true,
    maxRows: MAX_ROWS,
  });
  const headers = parsed.headers.map(safeKey);
  const records = parsed.rows.map((row) => {
    const record: DataRow = {};
    for (const header of headers) {
      const value = row[header] ?? "";
      record[header] = options.dynamicTyping ? coerceScalar(value) : value;
    }
    return record;
  });
  const warnings: string[] = [];
  if (parsed.truncated)
    warnings.push("CSV was truncated at the row or cell limit.");
  return {
    records,
    columns: headers,
    rowCount: records.length,
    delimiter: parsed.delimiter,
    warnings,
  };
}

function coerceScalar(value: string): unknown {
  if (value === "") return null;
  if (/^(?:true|false)$/i.test(value)) return value.toLowerCase() === "true";
  if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value)) {
    const number = Number(value);
    if (Number.isFinite(number)) return number;
  }
  if (/^null$/i.test(value)) return null;
  return value;
}

function cellText(value: unknown) {
  if (value === null || value === undefined) return "";
  if (typeof value === "object") return JSON.stringify(value);
  return value;
}

export function jsonToCsv(
  input: unknown,
  options: {
    columns?: string[];
    delimiter?: string;
    flatten?: boolean;
    neutralizeFormula?: boolean;
  } = {},
) {
  const { rows, columns } = normalizeRows(input, options.flatten ?? false);
  const headers = options.columns?.length ? options.columns : columns;
  if (headers.length === 0)
    return { csv: "", rowCount: 0, columns: [], warnings: [] };
  const csv = stringifyCsv(
    rows.map((row) => headers.map((header) => cellText(row[header]))),
    {
      headers,
      delimiter: options.delimiter ?? ",",
      neutralizeFormula: options.neutralizeFormula ?? true,
    },
  );
  const warnings: string[] = [];
  if (rows.length === 0) warnings.push("No data rows were found.");
  return { csv, rowCount: rows.length, columns: headers, warnings };
}

export type ColumnSchema = {
  name: string;
  type: "string" | "number" | "boolean" | "null";
  required?: boolean;
};

export type SchemaError = { row: number; column: string; message: string };

export function validateRows(
  rows: DataRow[],
  schema: {
    columns: ColumnSchema[];
    allowAdditional?: boolean;
    maxErrors?: number;
  },
) {
  const errors: SchemaError[] = [];
  const maxErrors = schema.maxErrors ?? 100;
  const allowed = new Set(schema.columns.map((column) => column.name));
  for (const [rowIndex, row] of rows.entries()) {
    for (const column of schema.columns) {
      const value = row[column.name];
      if (value === undefined || value === null || value === "") {
        if (column.required) {
          errors.push({
            row: rowIndex + 1,
            column: column.name,
            message: "Required value is missing.",
          });
          if (errors.length >= maxErrors)
            return { valid: false, errors, truncated: true };
        }
        continue;
      }
      const actual = typeof value;
      const ok =
        column.type === "null"
          ? value === null
          : column.type === "number"
            ? typeof value === "number" && Number.isFinite(value)
            : actual === column.type ||
              (column.type === "boolean" &&
                (value === "true" || value === "false"));
      if (!ok) {
        errors.push({
          row: rowIndex + 1,
          column: column.name,
          message: `Expected ${column.type}.`,
        });
        if (errors.length >= maxErrors)
          return { valid: false, errors, truncated: true };
      }
    }
    if (!schema.allowAdditional) {
      for (const key of Object.keys(row)) {
        if (!allowed.has(key)) {
          errors.push({
            row: rowIndex + 1,
            column: key,
            message: "Unexpected column.",
          });
          if (errors.length >= maxErrors)
            return { valid: false, errors, truncated: true };
        }
      }
    }
  }
  return { valid: errors.length === 0, errors, truncated: false };
}

export type FilterOperator =
  | "eq"
  | "neq"
  | "contains"
  | "gt"
  | "gte"
  | "lt"
  | "lte"
  | "empty"
  | "notEmpty"
  | "startsWith"
  | "endsWith";
export type RowFilter = { column: string; op: FilterOperator; value?: unknown };

export function filterRows(rows: DataRow[], filters: RowFilter[]) {
  return rows.filter((row) =>
    filters.every((filter) => {
      const value = row[filter.column];
      const text = value === null || value === undefined ? "" : String(value);
      switch (filter.op) {
        case "eq":
          return String(value ?? "") === String(filter.value ?? "");
        case "neq":
          return String(value ?? "") !== String(filter.value ?? "");
        case "contains":
          return text
            .toLowerCase()
            .includes(String(filter.value ?? "").toLowerCase());
        case "startsWith":
          return text
            .toLowerCase()
            .startsWith(String(filter.value ?? "").toLowerCase());
        case "endsWith":
          return text
            .toLowerCase()
            .endsWith(String(filter.value ?? "").toLowerCase());
        case "gt":
          return (
            numeric(value) !== null &&
            numeric(filter.value) !== null &&
            numeric(value)! > numeric(filter.value)!
          );
        case "gte":
          return (
            numeric(value) !== null &&
            numeric(filter.value) !== null &&
            numeric(value)! >= numeric(filter.value)!
          );
        case "lt":
          return (
            numeric(value) !== null &&
            numeric(filter.value) !== null &&
            numeric(value)! < numeric(filter.value)!
          );
        case "lte":
          return (
            numeric(value) !== null &&
            numeric(filter.value) !== null &&
            numeric(value)! <= numeric(filter.value)!
          );
        case "empty":
          return value === null || value === undefined || text === "";
        case "notEmpty":
          return !(value === null || value === undefined || text === "");
        default:
          return false;
      }
    }),
  );
}

function numeric(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const parsed = Number(value);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export function sortRows(
  rows: DataRow[],
  options: { column: string; direction?: "asc" | "desc"; numeric?: boolean },
) {
  const direction = options.direction === "desc" ? -1 : 1;
  const collator = new Intl.Collator(undefined, {
    numeric: true,
    sensitivity: "base",
  });
  return rows
    .map((row, index) => ({ row, index }))
    .sort((a, b) => {
      const left = a.row[options.column];
      const right = b.row[options.column];
      if (left === null || left === undefined)
        return right === null || right === undefined ? a.index - b.index : 1;
      if (right === null || right === undefined) return -1;
      if (options.numeric) {
        const ln = numeric(left);
        const rn = numeric(right);
        if (ln !== null && rn !== null)
          return (ln - rn) * direction || a.index - b.index;
      }
      return (
        collator.compare(String(left), String(right)) * direction ||
        a.index - b.index
      );
    })
    .map((entry) => entry.row);
}

export function dedupeRows(rows: DataRow[], columns?: string[]) {
  const seen = new Set<string>();
  const output: DataRow[] = [];
  for (const row of rows) {
    const keys = columns?.length ? columns : Object.keys(row);
    const signature = JSON.stringify(keys.map((key) => row[key] ?? null));
    if (seen.has(signature)) continue;
    seen.add(signature);
    output.push(row);
  }
  return { rows: output, removed: rows.length - output.length };
}

export function mapColumns(
  rows: DataRow[],
  mapping: Record<
    string,
    string | { from: string; transform?: "upper" | "lower" | "trim" | "number" }
  >,
) {
  return rows.map((row) => {
    const output: DataRow = {};
    for (const [target, source] of Object.entries(mapping)) {
      if (typeof source === "string") {
        output[safeKey(target)] = row[source];
      } else {
        let value = row[source.from];
        if (typeof value === "string") {
          if (source.transform === "upper") value = value.toUpperCase();
          else if (source.transform === "lower") value = value.toLowerCase();
          else if (source.transform === "trim") value = value.trim();
          else if (source.transform === "number") value = numeric(value);
        } else if (source.transform === "number") value = numeric(value);
        output[safeKey(target)] = value;
      }
    }
    return output;
  });
}

export type AggregateMetric = {
  column: string;
  op: "sum" | "avg" | "min" | "max" | "count" | "countDistinct";
  as?: string;
};

function aggregateValue(rows: DataRow[], metric: AggregateMetric) {
  if (metric.op === "count") {
    return metric.column === "*"
      ? rows.length
      : rows.filter(
          (row) =>
            row[metric.column] !== undefined &&
            row[metric.column] !== null &&
            row[metric.column] !== "",
        ).length;
  }
  if (metric.op === "countDistinct")
    return new Set(
      rows.map((row) => JSON.stringify(row[metric.column] ?? null)),
    ).size;
  const values = rows
    .map((row) => numeric(row[metric.column]))
    .filter((value): value is number => value !== null);
  if (values.length === 0) return null;
  if (metric.op === "sum") return values.reduce((sum, value) => sum + value, 0);
  if (metric.op === "avg")
    return values.reduce((sum, value) => sum + value, 0) / values.length;
  if (metric.op === "min") return Math.min(...values);
  return Math.max(...values);
}

export function aggregateRows(
  rows: DataRow[],
  options: { groupBy?: string[]; metrics: AggregateMetric[] },
) {
  if (!options.groupBy?.length) {
    const result: DataRow = {};
    for (const metric of options.metrics)
      result[metric.as ?? `${metric.op}_${metric.column}`] = aggregateValue(
        rows,
        metric,
      );
    return [result];
  }
  const groups = new Map<string, { keys: DataRow; rows: DataRow[] }>();
  for (const row of rows) {
    const key = JSON.stringify(
      options.groupBy.map((column) => row[column] ?? null),
    );
    const entry = groups.get(key) ?? {
      keys: Object.fromEntries(
        options.groupBy.map((column) => [column, row[column] ?? null]),
      ),
      rows: [],
    };
    entry.rows.push(row);
    groups.set(key, entry);
  }
  return [...groups.values()].map(({ keys, rows: groupRows }) => {
    const result: DataRow = { ...keys };
    for (const metric of options.metrics)
      result[metric.as ?? `${metric.op}_${metric.column}`] = aggregateValue(
        groupRows,
        metric,
      );
    return result;
  });
}

export type NumericSummary = {
  column: string;
  count: number;
  missing: number;
  min: number;
  max: number;
  sum: number;
  mean: number;
  median: number;
  stddev: number;
};

export function summarizeRows(rows: DataRow[], columns?: string[]) {
  const names = columns?.length
    ? columns
    : [...new Set(rows.flatMap((row) => Object.keys(row)))];
  const numericColumns: NumericSummary[] = [];
  const categoricalColumns: {
    column: string;
    distinct: number;
    missing: number;
    top: string | null;
  }[] = [];
  for (const column of names) {
    const raw = rows.map((row) => row[column]);
    const values = raw
      .map((value) => numeric(value))
      .filter((value): value is number => value !== null);
    const missing = raw.filter(
      (value) => value === null || value === undefined || value === "",
    ).length;
    if (values.length === 0) {
      const counts = new Map<string, number>();
      for (const value of raw) {
        if (value === null || value === undefined || value === "") continue;
        const key = String(value);
        counts.set(key, (counts.get(key) ?? 0) + 1);
      }
      const top =
        [...counts.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
      categoricalColumns.push({ column, distinct: counts.size, missing, top });
      continue;
    }
    const sorted = [...values].sort((a, b) => a - b);
    const sum = values.reduce((total, value) => total + value, 0);
    const mean = sum / values.length;
    const variance =
      values.reduce((total, value) => total + (value - mean) ** 2, 0) /
      Math.max(1, values.length - 1);
    numericColumns.push({
      column,
      count: values.length,
      missing,
      min: sorted[0]!,
      max: sorted[sorted.length - 1]!,
      sum,
      mean,
      median:
        sorted.length % 2 === 0
          ? (sorted[sorted.length / 2 - 1]! + sorted[sorted.length / 2]!) / 2
          : sorted[Math.floor(sorted.length / 2)]!,
      stddev: Math.sqrt(variance),
    });
  }
  return { rowCount: rows.length, numericColumns, categoricalColumns };
}

export function toChartSeries(
  rows: DataRow[],
  options: { category: string; value: string; limit?: number },
) {
  return rows
    .map((row) => ({
      category: String(row[options.category] ?? ""),
      value: numeric(row[options.value]) ?? 0,
    }))
    .slice(0, options.limit ?? 500);
}

/** Process rows in bounded chunks (e.g., streamed CSV lines or JSONL). */
export async function processRowChunks<T>(
  rows: T[],
  chunkSize: number,
  handler: (
    chunk: T[],
    indices: { start: number; end: number },
  ) => void | Promise<void>,
) {
  if (chunkSize < 1) throw new Error("Chunk size must be positive.");
  for (let start = 0; start < rows.length; start += chunkSize) {
    const end = Math.min(rows.length, start + chunkSize);
    await handler(rows.slice(start, end), { start, end });
  }
}
