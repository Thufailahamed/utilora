/** Group G: database and data engineering capabilities. */
import type { XmlNode } from "./core.ts";
import {
  ok,
  optionalString,
  parseCsv,
  parseJson,
  parseXml,
  requireString,
  stringifyCsv,
  table,
} from "./core.ts";
import type {
  DeveloperInput,
  DeveloperOutput,
  DeveloperTable,
} from "./types.ts";

function sqlIdentifier(value: string): string {
  if (!/^[A-Za-z_][A-Za-z0-9_$]*$/.test(value))
    throw new Error(`Invalid SQL identifier “${value}”.`);
  return value;
}
function sqlLiteral(value: unknown): string {
  if (value === null || value === undefined) return "NULL";
  if (typeof value === "number" && Number.isFinite(value)) return String(value);
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  return `'${String(value).replaceAll("'", "''")}'`;
}

export function sqlQueryBuilder(input: DeveloperInput): DeveloperOutput {
  const tableName = sqlIdentifier(requireString(input, "table", "Table"));
  const columns = optionalString(input, "columns", "*")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  const select = columns.includes("*")
    ? "*"
    : columns
        .map((column) =>
          column.includes("(") ? column : sqlIdentifier(column),
        )
        .join(", ");
  const conditions = optionalString(input, "conditions", "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const order = optionalString(input, "orderBy", "").trim();
  const limit = Number(input.limit ?? 0);
  const lines = [`SELECT ${select}`, `FROM ${tableName}`];
  if (conditions.length) lines.push(`WHERE ${conditions.join("\n  AND ")}`);
  if (order) {
    const [column, directionRaw] = order.split(/\s+/);
    const direction = (directionRaw ?? "ASC").toUpperCase();
    if (!["ASC", "DESC"].includes(direction))
      throw new Error("Order direction must be ASC or DESC.");
    lines.push(`ORDER BY ${sqlIdentifier(column!)} ${direction}`);
  }
  if (limit) {
    if (!Number.isInteger(limit) || limit < 1 || limit > 100_000)
      throw new Error("Limit must be a positive integer.");
    lines.push(`LIMIT ${limit}`);
  }
  return ok(`${lines.join("\n")};`, "sql", { conditions: conditions.length });
}

export function sqlInsert(input: DeveloperInput): DeveloperOutput {
  const tableName = sqlIdentifier(requireString(input, "table", "Table"));
  const columns = requireString(input, "columns", "Columns")
    .split(",")
    .map((item) => sqlIdentifier(item.trim()));
  const rows = requireString(input, "rows", "Rows")
    .split(/\r?\n/)
    .filter((line) => line.trim());
  if (rows.length > 1_000)
    throw new Error("Insert generator is limited to 1000 rows.");
  const values = rows.map((line, index) => {
    const cells = parseCsv(line)[0] ?? [];
    if (cells.length !== columns.length)
      throw new Error(
        `Row ${index + 1} has ${cells.length} values but ${columns.length} columns were declared.`,
      );
    return `(${cells.map((cell) => sqlLiteral(cell)).join(", ")})`;
  });
  const output = `INSERT INTO ${tableName} (${columns.join(", ")})\nVALUES\n  ${values.join(",\n  ")};`;
  return ok(output, "sql", { rows: values.length, columns: columns.length });
}

function inferSqlType(values: string[]): string {
  const nonEmpty = values.filter((value) => value !== "");
  if (nonEmpty.length === 0) return "TEXT";
  if (nonEmpty.every((value) => /^-?\d+$/.test(value))) return "INTEGER";
  if (nonEmpty.every((value) => /^-?\d*\.\d+(?:e[+-]?\d+)?$/i.test(value)))
    return "REAL";
  if (nonEmpty.every((value) => /^(true|false)$/i.test(value)))
    return "BOOLEAN";
  return "TEXT";
}

export function csvToSql(input: DeveloperInput): DeveloperOutput {
  const tableName = sqlIdentifier(requireString(input, "table", "Table"));
  const rows = parseCsv(requireString(input, "input", "CSV"));
  if (rows.length < 2)
    throw new Error("CSV needs a header and at least one data row.");
  const headers = rows[0]!.map((header) => sqlIdentifier(header.trim()));
  const data = rows.slice(1);
  const types = headers.map((_, index) =>
    inferSqlType(data.map((row) => row[index] ?? "")),
  );
  const create = `CREATE TABLE ${tableName} (\n${headers.map((header, index) => `  ${header} ${types[index]}`).join(",\n")}\n);`;
  const inserts = data.map(
    (row) =>
      `INSERT INTO ${tableName} (${headers.join(", ")}) VALUES (${headers.map((_, index) => sqlLiteral(row[index] ?? "")).join(", ")});`,
  );
  return ok(
    [create, ...inserts].join("\n"),
    "sql",
    { rows: data.length, columns: headers.length },
    {
      table: table(
        ["Column", "Type"],
        headers.map((header, index) => [header, types[index]!]),
      ),
    },
  );
}

export function jsonToSql(input: DeveloperInput): DeveloperOutput {
  const data = parseJson(requireString(input, "input", "JSON"));
  const tableName = sqlIdentifier(requireString(input, "table", "Table"));
  const records = (Array.isArray(data) ? data : [data]).filter(
    (item): item is Record<string, unknown> =>
      Boolean(item) && typeof item === "object" && !Array.isArray(item),
  );
  if (records.length === 0) throw new Error("JSON must contain objects.");
  const columns = [
    ...new Set(records.flatMap((record) => Object.keys(record))),
  ].map(sqlIdentifier);
  const statements = records.map(
    (record) =>
      `INSERT INTO ${tableName} (${columns.join(", ")}) VALUES (${columns.map((column) => sqlLiteral(record[column])).join(", ")});`,
  );
  return ok(statements.join("\n"), "sql", {
    rows: records.length,
    columns: columns.length,
  });
}

export function schemaVisualize(input: DeveloperInput): DeveloperOutput {
  const source = requireString(input, "input", "SQL schema");
  const tables: { name: string; columns: string[] }[] = [];
  const references: [string, string, string, string][] = [];
  const tablePattern =
    /CREATE\s+TABLE\s+(?:IF\s+NOT\s+EXISTS\s+)?[`"\[]?([A-Za-z_][\w]*)[`"\]]?\s*\(([\s\S]*?)\)\s*;/gi;
  for (const match of source.matchAll(tablePattern)) {
    const name = match[1]!;
    const body = match[2]!;
    const columns: string[] = [];
    for (const line of body.split(",")) {
      const column = /^\s*[`"\[]?([A-Za-z_][\w]*)[`"\]]?\s+([A-Za-z]+)/.exec(
        line,
      );
      if (
        column &&
        !["constraint", "primary", "foreign", "unique", "check"].includes(
          column[1]!.toLowerCase(),
        )
      )
        columns.push(`${column[1]} ${column[2]}`);
      const ref =
        /(?:REFERENCES|FOREIGN\s+KEY\s*\(\s*([A-Za-z_]\w*)\s*\)\s*REFERENCES)\s+[`"\[]?([A-Za-z_]\w*)[`"\]]?\s*\(\s*([A-Za-z_]\w*)\s*\)/i.exec(
          line,
        );
      if (ref) {
        const local =
          ref[1] ?? /^\s*[`"\[]?([A-Za-z_]\w*)/.exec(line)?.[1] ?? "id";
        references.push([name, local, ref[2]!, ref[3]!]);
      }
    }
    tables.push({ name, columns });
  }
  if (tables.length === 0)
    throw new Error("No CREATE TABLE statements were found.");
  const mermaid = [
    "erDiagram",
    ...tables.map(
      (t) =>
        `  ${t.name} {${t.columns.map((column) => `    ${column.replace(/\s+/g, " ")}`).join("\n")}\n  }`,
    ),
    ...references.map(
      ([from, fromColumn, to, toColumn]) =>
        `  ${to} ||--o{ ${from} : "${toColumn} to ${fromColumn}"`,
    ),
  ].join("\n");
  return ok(
    mermaid,
    "mermaid",
    { tables: tables.length, relationships: references.length },
    {
      table: table(
        ["Table", "Columns"],
        tables.map((t) => [t.name, t.columns.length]),
      ),
    },
  );
}

export function csvEditor(input: DeveloperInput): DeveloperOutput {
  const rows = parseCsv(requireString(input, "input", "CSV"));
  const operation = optionalString(input, "operation", "clean");
  if (rows.length === 0) throw new Error("CSV is empty.");
  const header = rows[0]!;
  let data = rows.slice(1);
  if (operation === "dedupe") {
    const seen = new Set<string>();
    data = data.filter((row) => {
      const key = row.join("\u0000");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  } else if (operation === "sort") {
    const column = optionalString(input, "column", header[0]!);
    const index = header.indexOf(column);
    if (index < 0) throw new Error(`Column “${column}” was not found.`);
    data = [...data].sort((a, b) =>
      (a[index] ?? "").localeCompare(b[index] ?? "", undefined, {
        numeric: true,
      }),
    );
  } else if (operation === "dropEmpty") {
    data = data.filter((row) => row.some((cell) => cell.trim()));
  } else if (operation === "dropColumn") {
    const column = optionalString(input, "column", header[0]!);
    const index = header.indexOf(column);
    if (index < 0) throw new Error(`Column “${column}” was not found.`);
    return ok(
      stringifyCsv([
        header.filter((_, i) => i !== index),
        ...data.map((row) => row.filter((_, i) => i !== index)),
      ]),
      "csv",
      { rows: data.length },
    );
  } else if (operation === "clean") {
    data = data
      .filter((row) => row.some((cell) => cell.trim()))
      .map((row) => header.map((_, index) => (row[index] ?? "").trim()));
  } else
    throw new Error(
      "Operation must be clean, dedupe, sort, dropEmpty or dropColumn.",
    );
  const output = stringifyCsv([header, ...data]);
  return ok(
    output,
    "csv",
    { rows: data.length, columns: header.length },
    {
      table: table(header, data.slice(0, 200)),
    },
  );
}

export function csvValidate(input: DeveloperInput): DeveloperOutput {
  const rows = parseCsv(requireString(input, "input", "CSV"));
  if (rows.length === 0) throw new Error("CSV is empty.");
  const header = rows[0]!;
  const widths = rows.map((row) => row.length);
  const expected = header.length;
  const issues: string[] = [];
  const duplicates = header.filter(
    (value, index) => header.indexOf(value) !== index,
  );
  if (duplicates.length)
    issues.push(`Duplicate headers: ${[...new Set(duplicates)].join(", ")}`);
  if (header.some((value) => !value.trim()))
    issues.push("One or more headers are empty.");
  const inconsistent = widths
    .map((width, index) => ({ width, index }))
    .filter(({ width }) => width !== expected);
  if (inconsistent.length)
    issues.push(
      `${inconsistent.length} row(s) have a different column count from the header.`,
    );
  const emptyRows = rows
    .slice(1)
    .filter((row) => row.every((cell) => !cell.trim())).length;
  if (emptyRows) issues.push(`${emptyRows} empty row(s).`);
  const output = issues.length
    ? `Issues found:\n${issues.map((issue) => `- ${issue}`).join("\n")}`
    : "CSV is structurally valid.";
  return ok(
    output,
    "text",
    {
      rows: rows.length - 1,
      columns: expected,
      valid: issues.length === 0,
      issues: issues.length,
    },
    {
      warnings: issues,
      table: table(
        ["Row", "Columns"],
        widths.map((width, index) => [index + 1, width]),
      ),
    },
  );
}

export function tsvToCsv(input: DeveloperInput): DeveloperOutput {
  const rows = parseCsv(requireString(input, "input", "TSV"), "\t");
  const output = stringifyCsv(rows);
  return ok(output, "csv", {
    rows: rows.length,
    columns: rows[0]?.length ?? 0,
  });
}

export function xmlSchemaValidate(input: DeveloperInput): DeveloperOutput {
  const xmlText = requireString(input, "input", "XML");
  const root = parseXml(xmlText);
  if (root.type !== "element") throw new Error("XML root must be an element.");
  const schemaText = optionalString(input, "schema", "");
  const elementNames = new Set<string>();
  const collect = (node: XmlNode) => {
    if (node.type !== "element") return;
    elementNames.add(node.name);
    for (const child of node.children) collect(child);
  };
  collect(root);
  const declared = new Set<string>();
  if (schemaText) {
    const schema = parseXml(schemaText);
    if (schema.type !== "element" || !/(^|:)schema$/.test(schema.name))
      throw new Error("Schema must be an XSD document with an xs:schema root.");
    const walk = (node: XmlNode) => {
      if (node.type !== "element") return;
      if (/(^|:)element$/.test(node.name) && node.attributes.name)
        declared.add(node.attributes.name);
      if (/(^|:)element$/.test(node.name) && node.attributes.ref)
        declared.add(node.attributes.ref.split(":").at(-1)!);
      for (const child of node.children) walk(child);
    };
    walk(schema);
    const unknown = [...elementNames].filter((name) => !declared.has(name));
    if (unknown.length)
      throw new Error(
        `Elements not declared in the XSD: ${unknown.join(", ")}.`,
      );
  }
  return ok(
    schemaText
      ? "XML is well-formed and every element name is declared in the XSD."
      : "XML is well-formed.",
    "text",
    {
      valid: true,
      elements: elementNames.size,
      root: root.name,
      schemaChecked: Boolean(schemaText),
    },
    {
      assumptions: schemaText
        ? [
            "This is a bounded XSD element-name check, not full XSD validation of types, sequence, attributes or cardinality.",
          ]
        : ["Only well-formedness is checked without a schema."],
    },
  );
}

export function dataTableTransform(input: DeveloperInput): DeveloperOutput {
  const rows = parseCsv(requireString(input, "input", "CSV"));
  if (rows.length === 0) throw new Error("CSV is empty.");
  const operation = optionalString(input, "operation", "transpose");
  let outputRows: string[][];
  if (operation === "transpose") {
    const width = Math.max(...rows.map((row) => row.length));
    outputRows = Array.from({ length: width }, (_, index) =>
      rows.map((row) => row[index] ?? ""),
    );
  } else if (operation === "dedupe") {
    const seen = new Set<string>();
    outputRows = rows.filter((row) => {
      const key = row.join("\u0000");
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  } else if (operation === "select") {
    const columns = optionalString(input, "columns", "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const header = rows[0]!;
    const indexes = columns.map((column) => {
      const index = header.indexOf(column);
      if (index < 0) throw new Error(`Column “${column}” not found.`);
      return index;
    });
    outputRows = rows.map((row) => indexes.map((index) => row[index] ?? ""));
  } else if (operation === "sort") {
    const column = optionalString(input, "columns", rows[0]![0]!);
    const index = rows[0]!.indexOf(column);
    if (index < 0) throw new Error(`Column “${column}” not found.`);
    outputRows = [
      rows[0]!,
      ...rows.slice(1).sort((a, b) =>
        (a[index] ?? "").localeCompare(b[index] ?? "", undefined, {
          numeric: true,
        }),
      ),
    ];
  } else
    throw new Error("Operation must be transpose, dedupe, select or sort.");
  const output = stringifyCsv(outputRows);
  return ok(
    output,
    "csv",
    { rows: outputRows.length, columns: outputRows[0]?.length ?? 0 },
    {
      table: table(
        outputRows[0] ?? [],
        outputRows.slice(1, 200),
      ) as DeveloperTable,
    },
  );
}
