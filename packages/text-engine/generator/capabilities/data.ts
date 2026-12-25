/** Group E: developer and synthetic mock-data generators. */
import {
  boolean,
  color,
  csvTable,
  escapeHtml,
  number,
  ok,
  optionalBoolean,
  optionalNumber,
  optionalString,
  select,
  seededRandom,
  table,
  text,
  textarea,
} from "../core.ts";
import type { GeneratorInput } from "../types.ts";
import {
  flattenRecords,
  generateRecords,
  mockApiResponse,
  recordsToCsv,
  recordsToHtmlTable,
  recordsToSql,
  recordsToXml,
  sqlTableDefinition,
  testDataset,
} from "../mockdata.ts";
import { jsonArtifact, type CapabilityDraft } from "./shared.ts";

const cap = (draft: CapabilityDraft) => draft;

const schemaField = textarea(
  "schema",
  "Schema (name:type)",
  "id:integer(1,999), name:name, email:email, company:company, active:boolean",
  3,
  "Comma or newline separated. Types include string, integer, decimal, boolean, name, email, phone, company, city, country, street, zip, date, datetime, url, ipv4, color, uuid, currency, amount, enum(a|b|c), word, sentence, lorem.",
);

function mockBase(input: GeneratorInput) {
  return {
    schema: optionalString(
      input,
      "schema",
      "id:integer(1,999), name:name, email:email",
      5000,
    ),
    count: optionalNumber(input, "count", 12, 1, 500),
    seed: optionalString(input, "seed", "utilora", 100),
  };
}

const mockJson: CapabilityDraft = {
  id: "mock_json",
  label: "Mock JSON Data Generator",
  description: "Generate synthetic JSON records from a compact field schema.",
  keywords: ["mock", "json", "fake", "test-data"],
  fields: [
    schemaField,
    number("count", "Records", 12, 1, 500),
    text("seed", "Seed", "utilora"),
    boolean("pretty", "Pretty-print", true),
  ],
  example: { count: 5, schema: "id:integer(1,999), name:name, email:email" },
  assumptions: [
    "Every generated record is synthetic. Names, emails and addresses are not real people or places.",
    "Emails use reserved example domains and phone-style values use fictional ranges.",
  ],
  formats: ["JSON", "TXT"],
  handler: (input) => {
    const { schema, count, seed } = mockBase(input);
    const records = generateRecords(schema, count, seededRandom(seed));
    const output = JSON.stringify(
      records,
      null,
      optionalBoolean(input, "pretty", true) ? 2 : 0,
    );
    const { columns } = flattenRecords(records);
    return ok(
      output,
      "json",
      { records: records.length, fields: columns.length, seed },
      {
        table: table(columns, flattenRecords(records).rows),
        artifacts: [jsonArtifact("mock-data", records)],
        assumptions: [
          "Synthetic data only; not suitable for identity verification or training claims.",
        ],
      },
    );
  },
};

const mockCsv: CapabilityDraft = {
  id: "mock_csv",
  label: "Mock CSV Data Generator",
  description:
    "Generate synthetic CSV records ready for spreadsheets and tests.",
  keywords: ["mock", "csv", "fake", "test-data"],
  fields: [
    schemaField,
    number("count", "Records", 12, 1, 500),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 5 },
  assumptions: ["CSV cells are escaped and formula-neutralised."],
  formats: ["CSV"],
  handler: (input) => {
    const { schema, count, seed } = mockBase(input);
    const records = generateRecords(schema, count, seededRandom(seed));
    const csv = recordsToCsv(records);
    return ok(
      csv,
      "csv",
      { records: records.length, seed },
      {
        table: flattenRecords(records),
        artifacts: [
          { name: "mock-data.csv", mime: "text/csv", format: "csv", text: csv },
        ],
      },
    );
  },
};

const mockXml: CapabilityDraft = {
  id: "mock_xml",
  label: "Mock XML Data Generator",
  description: "Generate synthetic XML records from a field schema.",
  keywords: ["mock", "xml", "fake", "test-data"],
  fields: [
    schemaField,
    number("count", "Records", 10, 1, 500),
    text("root", "Root element", "records"),
    text("item", "Item element", "record"),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 3 },
  assumptions: ["Text values are XML-escaped; element names are sanitised."],
  formats: ["XML"],
  handler: (input) => {
    const { schema, count, seed } = mockBase(input);
    const records = generateRecords(schema, count, seededRandom(seed));
    const xml = recordsToXml(
      records,
      optionalString(input, "root", "records", 40),
      optionalString(input, "item", "record", 40),
    );
    return ok(
      xml,
      "xml",
      { records: records.length, seed },
      {
        artifacts: [
          {
            name: "mock-data.xml",
            mime: "application/xml",
            format: "xml",
            text: xml,
          },
        ],
      },
    );
  },
};

const mockSql: CapabilityDraft = {
  id: "mock_sql",
  label: "Mock SQL Data Generator",
  description: "Generate INSERT statements with synthetic records.",
  keywords: ["mock", "sql", "insert", "database"],
  fields: [
    schemaField,
    number("count", "Records", 10, 1, 500),
    text("tableName", "Table name", "mock_users"),
    select("dialect", "Dialect", "postgres", ["postgres", "mysql", "sqlite"]),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 3 },
  assumptions: [
    "Values are escaped with SQL quotes; review before running against a real database.",
  ],
  formats: ["SQL"],
  handler: (input) => {
    const { schema, count, seed } = mockBase(input);
    const tableName = optionalString(input, "tableName", "mock_users", 60);
    const dialect = optionalString(input, "dialect", "postgres") as
      "postgres" | "mysql" | "sqlite";
    if (!["postgres", "mysql", "sqlite"].includes(dialect))
      throw new Error("Unknown SQL dialect.");
    const records = generateRecords(schema, count, seededRandom(seed));
    const sql = recordsToSql(records, tableName, dialect);
    return ok(
      sql,
      "sql",
      { records: records.length, table: tableName, dialect },
      {
        artifacts: [
          {
            name: `${tableName}.sql`,
            mime: "application/sql",
            format: "sql",
            text: sql,
          },
        ],
      },
    );
  },
};

const syntheticUser: CapabilityDraft = {
  id: "synthetic_user",
  label: "Synthetic User Profile Generator",
  description: "Generate clearly synthetic user profiles for UI and API tests.",
  keywords: ["synthetic", "user", "profile", "test-data"],
  fields: [
    number("count", "Profiles", 5, 1, 100),
    boolean("includeAddress", "Include address", true),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 3 },
  assumptions: [
    "Profiles are synthetic, not real people, and must not be treated as verified identities.",
    "Emails use example.com and phone-style values use fictional 555-01xx ranges.",
  ],
  formats: ["JSON", "CSV"],
  handler: (input) => {
    const count = optionalNumber(input, "count", 5, 1, 100);
    const includeAddress = optionalBoolean(input, "includeAddress", true);
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const profiles = Array.from({ length: count }, (_, index) => {
      const first = ["Avery", "Jordan", "Sam", "Riley", "Morgan", "Casey"][
        index % 6
      ] as string;
      const last = ["Bennett", "Okafor", "Nakamura", "Silva", "Patel", "Novak"][
        Math.floor(random() * 6)
      ] as string;
      return {
        id: `syn_${String(index + 1).padStart(4, "0")}`,
        firstName: first,
        lastName: last,
        email: `${first.toLowerCase()}.${last.toLowerCase()}@example.com`,
        phone: `+1 555-01${String(Math.floor(random() * 100)).padStart(2, "0")}`,
        company: "Example Labs",
        jobTitle: "Tester",
        ...(includeAddress
          ? {
              address: {
                street: "100 Example Street",
                city: "Meadowbrook",
                region: "CA",
                postalCode: "00000",
                country: "United States",
              },
            }
          : {}),
        synthetic: true,
      };
    });
    return ok(
      JSON.stringify(profiles, null, 2),
      "json",
      { profiles: count, synthetic: true },
      {
        table: flattenRecords(profiles as unknown as Record<string, unknown>[]),
        artifacts: [jsonArtifact("synthetic-users", profiles)],
        warnings: [
          "Synthetic identities only. They do not represent real people.",
        ],
      },
    );
  },
};

const syntheticEmail: CapabilityDraft = {
  id: "synthetic_email",
  label: "Synthetic Email Address Generator",
  description: "Generate test email addresses on reserved example domains.",
  keywords: ["email", "synthetic", "test-data"],
  fields: [
    number("count", "Addresses", 10, 1, 500),
    select("domain", "Domain", "example.com", [
      "example.com",
      "example.org",
      "example.net",
      "test.invalid",
    ]),
    select("style", "Style", "first.last", [
      "first.last",
      "firstlast",
      "f.last",
    ]),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 5 },
  assumptions: [
    "example.com/org/net and .invalid are reserved for documentation and cannot receive real mail.",
  ],
  formats: ["TXT", "CSV", "JSON"],
  handler: (input) => {
    const count = optionalNumber(input, "count", 10, 1, 500);
    const domain = optionalString(input, "domain", "example.com");
    const style = optionalString(input, "style", "first.last");
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const first = [
      "avery",
      "jordan",
      "sam",
      "riley",
      "morgan",
      "casey",
      "alex",
      "taylor",
    ];
    const last = ["bennett", "okafor", "nakamura", "silva", "patel", "novak"];
    const values = Array.from({ length: count }, () => {
      const f = first[Math.floor(random() * first.length)] as string;
      const l = last[Math.floor(random() * last.length)] as string;
      const local =
        style === "firstlast"
          ? `${f}${l}`
          : style === "f.last"
            ? `${f[0]}.${l}`
            : `${f}.${l}`;
      return `${local}${Math.floor(random() * 90 + 10)}@${domain}`;
    });
    return ok(
      values.join("\n"),
      "text",
      { count, domain },
      {
        table: table(
          ["#", "Email"],
          values.map((value, index) => [index + 1, value]),
        ),
      },
    );
  },
};

const syntheticAddress: CapabilityDraft = {
  id: "synthetic_address",
  label: "Synthetic Address Generator",
  description: "Generate clearly fictional postal addresses for form testing.",
  keywords: ["address", "synthetic", "test-data"],
  fields: [
    number("count", "Addresses", 8, 1, 200),
    select("country", "Country", "United States", [
      "United States",
      "Canada",
      "United Kingdom",
    ]),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 4 },
  assumptions: [
    "Addresses are fictional and not deliverable. They are not verified real locations.",
  ],
  formats: ["TXT", "CSV", "JSON"],
  handler: (input) => {
    const count = optionalNumber(input, "count", 8, 1, 200);
    const country = optionalString(input, "country", "United States");
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const streets = [
      "Example Street",
      "Sample Avenue",
      "Fiction Lane",
      "Placeholder Road",
      "Demo Court",
    ];
    const cities = [
      "Meadowbrook",
      "Harbor City",
      "Cedar Falls",
      "Sunrise Bay",
      "Quiet Ridge",
    ];
    const records = Array.from({ length: count }, (_, index) => ({
      line1: `${100 + index} ${streets[Math.floor(random() * streets.length)]}`,
      city: cities[Math.floor(random() * cities.length)] as string,
      region:
        country === "United Kingdom"
          ? "Example County"
          : country === "Canada"
            ? "ON"
            : "CA",
      postalCode:
        country === "Canada"
          ? "A1A 0A0"
          : country === "United Kingdom"
            ? "XX1 1XX"
            : "00000",
      country,
      fictional: true,
    }));
    const csv = csvTable(
      ["line1", "city", "region", "postalCode", "country", "fictional"],
      records.map((record) =>
        Object.values(record).map((value) =>
          typeof value === "boolean" ? String(value) : value,
        ),
      ),
    );
    return ok(
      JSON.stringify(records, null, 2),
      "json",
      { addresses: count, country },
      {
        table: flattenRecords(records as unknown as Record<string, unknown>[]),
        artifacts: [
          {
            name: "synthetic-addresses.csv",
            mime: "text/csv",
            format: "csv",
            text: csv,
          },
        ],
        warnings: [
          "Fictional addresses only; do not use for mail or identity checks.",
        ],
      },
    );
  },
};

const testPhone: CapabilityDraft = {
  id: "test_phone",
  label: "Test Phone Number Generator",
  description: "Generate fictional phone numbers from reserved/drama ranges.",
  keywords: ["phone", "test-data", "synthetic", "fictional"],
  fields: [
    number("count", "Numbers", 10, 1, 500),
    select("country", "Country", "United States", [
      "United States",
      "United Kingdom",
      "Canada",
    ]),
    select("phoneStyle", "Style", "national", ["national", "international"]),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 5 },
  assumptions: [
    "US numbers use the 555-0100–555-0199 fictional range; UK numbers use the 01632 960xxx drama range. Ranges are conventional, not a global guarantee, and may not be dialable.",
    "Never use these to contact anyone.",
  ],
  formats: ["TXT", "CSV", "JSON"],
  handler: (input) => {
    const count = optionalNumber(input, "count", 10, 1, 500);
    const country = optionalString(input, "country", "United States");
    const phoneStyle = optionalString(input, "phoneStyle", "national");
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const values = Array.from({ length: count }, () => {
      const last = String(Math.floor(random() * 100)).padStart(2, "0");
      if (country === "United Kingdom")
        return phoneStyle === "international"
          ? `+44 1632 9600${last}`
          : `01632 9600${last}`;
      return phoneStyle === "international"
        ? `+1 555-01${last}`
        : `(555) 01${last}`;
    });
    return ok(
      values.join("\n"),
      "text",
      { count, country },
      {
        table: table(
          ["#", "Number"],
          values.map((value, index) => [index + 1, value]),
        ),
        warnings: [
          "Fictional/drama ranges. Do not dial or treat as real contact details.",
        ],
      },
    );
  },
};

function dateRange(input: Parameters<typeof optionalString>[0]) {
  const startText = optionalString(input, "start", "2025-01-01", 40);
  const endText = optionalString(input, "end", "2025-12-31", 40);
  const start = new Date(startText);
  const end = new Date(endText);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()))
    throw new Error("Start and end must be valid dates.");
  if (end <= start) throw new Error("End must be after start.");
  return { start: start.getTime(), end: end.getTime() };
}

const randomDate: CapabilityDraft = {
  id: "random_date",
  label: "Random Date Generator",
  description: "Draw random dates between two bounds.",
  keywords: ["date", "random", "test-data"],
  fields: [
    text("start", "Start date", "2025-01-01"),
    text("end", "End date", "2025-12-31"),
    number("count", "How many", 10, 1, 500),
    select("dateFormat", "Format", "iso", ["iso", "us", "long"]),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 5 },
  assumptions: [
    "Dates are drawn uniformly across the range with seeded randomness.",
  ],
  formats: ["TXT", "CSV", "JSON"],
  handler: (input) => {
    const { start, end } = dateRange(input);
    const count = optionalNumber(input, "count", 10, 1, 500);
    const format = optionalString(input, "dateFormat", "iso");
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const values = Array.from({ length: count }, () => {
      const date = new Date(start + random() * (end - start));
      if (format === "us")
        return `${String(date.getUTCMonth() + 1).padStart(2, "0")}/${String(date.getUTCDate()).padStart(2, "0")}/${date.getUTCFullYear()}`;
      if (format === "long")
        return date.toLocaleDateString("en-US", {
          dateStyle: "long",
          timeZone: "UTC",
        });
      return date.toISOString().slice(0, 10);
    });
    return ok(
      values.join("\n"),
      "text",
      { count, format },
      {
        table: table(
          ["#", "Date"],
          values.map((value, index) => [index + 1, value]),
        ),
      },
    );
  },
};

const randomTimestamp: CapabilityDraft = {
  id: "random_timestamp",
  label: "Random Timestamp Generator",
  description: "Draw random ISO timestamps or epoch values.",
  keywords: ["timestamp", "datetime", "random", "test-data"],
  fields: [
    text("start", "Start", "2025-01-01T00:00:00Z"),
    text("end", "End", "2025-12-31T23:59:59Z"),
    number("count", "How many", 10, 1, 500),
    select("unit", "Unit", "milliseconds", ["milliseconds", "seconds"]),
    select("stampFormat", "Format", "iso", ["iso", "number"]),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 5 },
  assumptions: ["Timestamps are UTC."],
  formats: ["TXT", "CSV", "JSON"],
  handler: (input) => {
    const { start, end } = dateRange(input);
    const count = optionalNumber(input, "count", 10, 1, 500);
    const unit = optionalString(input, "unit", "milliseconds");
    const format = optionalString(input, "stampFormat", "iso");
    const random = seededRandom(optionalString(input, "seed", "utilora", 100));
    const values = Array.from({ length: count }, () => {
      const time = Math.floor(start + random() * (end - start));
      if (format === "number")
        return String(unit === "seconds" ? Math.floor(time / 1000) : time);
      return new Date(time).toISOString();
    });
    return ok(
      values.join("\n"),
      "text",
      { count, unit, format },
      {
        table: table(
          ["#", "Timestamp"],
          values.map((value, index) => [index + 1, value]),
        ),
      },
    );
  },
};

const placeholderImage: CapabilityDraft = {
  id: "placeholder_image",
  label: "Placeholder Image Generator",
  description: "Create a labelled SVG placeholder at any common size.",
  keywords: ["placeholder", "image", "svg", "mockup"],
  fields: [
    number("width", "Width", 800, 32, 2048),
    number("height", "Height", 450, 32, 2048),
    color("background", "Background", "#e5e7eb"),
    color("foreground", "Text", "#374151"),
    text("label", "Label", "800 × 450"),
  ],
  example: { width: 800, height: 450 },
  assumptions: [
    "The SVG scales cleanly; PNG export happens in the browser workspace.",
  ],
  formats: ["SVG"],
  handler: (input) => {
    const width = optionalNumber(input, "width", 800, 32, 2048);
    const height = optionalNumber(input, "height", 450, 32, 2048);
    const background = optionalString(input, "background", "#e5e7eb");
    const foreground = optionalString(input, "foreground", "#374151");
    const label = optionalString(input, "label", `${width} × ${height}`, 80);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="Placeholder ${width} by ${height}"><rect width="${width}" height="${height}" fill="${background}"/><path d="M0 0H${width}V${height}" fill="none" stroke="${foreground}" stroke-opacity="0.25"/><path d="M${width} 0L0 ${height}" stroke="${foreground}" stroke-opacity="0.18"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-family="system-ui, sans-serif" font-size="${Math.max(12, Math.min(width, height) / 12)}" fill="${foreground}">${escapeHtml(label)}</text><text x="50%" y="${height - 16}" text-anchor="middle" font-family="ui-monospace, monospace" font-size="11" fill="${foreground}" opacity="0.7">${width} × ${height}</text></svg>`;
    return ok(
      svg,
      "svg",
      { width, height },
      {
        preview: { kind: "svg", value: svg },
        artifacts: [
          {
            name: `placeholder-${width}x${height}.svg`,
            mime: "image/svg+xml",
            format: "svg",
            text: svg,
          },
        ],
      },
    );
  },
};

const testDatasetCapability: CapabilityDraft = {
  id: "test_dataset",
  label: "Test Dataset Generator",
  description: "Generate records full of awkward edge cases for parser tests.",
  keywords: ["test", "dataset", "edge-cases", "qa"],
  fields: [
    number("count", "Records", 20, 1, 2000),
    select("datasetFormat", "Format", "json", ["json", "csv"]),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 12 },
  assumptions: [
    "Includes empty strings, quotes, commas, unicode, long text, nulls and formula-like values.",
  ],
  formats: ["JSON", "CSV"],
  handler: (input) => {
    const count = optionalNumber(input, "count", 20, 1, 2000);
    const format = optionalString(input, "datasetFormat", "json") as
      "json" | "csv";
    const output = testDataset(
      count,
      format,
      seededRandom(optionalString(input, "seed", "utilora", 100)),
    );
    return ok(
      output,
      format,
      { records: count, format },
      {
        artifacts: [
          {
            name: `test-dataset.${format}`,
            mime: format === "csv" ? "text/csv" : "application/json",
            format,
            text: output,
          },
        ],
        warnings: [
          "Some values intentionally look like injection payloads; they are inert strings.",
        ],
      },
    );
  },
};

const mockApi: CapabilityDraft = {
  id: "mock_api_response",
  label: "Mock API Response Generator",
  description: "Build realistic JSON API envelopes for front-end tests.",
  keywords: ["mock", "api", "response", "json"],
  fields: [
    text("resource", "Resource", "users"),
    select("shape", "Shape", "list", ["list", "object", "paginated", "error"]),
    number("count", "Records", 5, 1, 100),
    schemaField,
    number("status", "HTTP status", 200, 100, 599),
    text("seed", "Seed", "utilora"),
  ],
  example: { resource: "users", count: 3 },
  assumptions: ["Responses are synthetic and do not call a real API."],
  formats: ["JSON"],
  handler: (input) => {
    const output = mockApiResponse({
      resource: optionalString(input, "resource", "users", 60),
      shape: optionalString(input, "shape", "list") as
        "list" | "object" | "paginated" | "error",
      count: optionalNumber(input, "count", 5, 1, 100),
      schema: optionalString(
        input,
        "schema",
        "id:integer(1,999), name:name, email:email",
        5000,
      ),
      status: optionalNumber(input, "status", 200, 100, 599),
      random: seededRandom(optionalString(input, "seed", "utilora", 100)),
    });
    return ok(
      output,
      "json",
      { status: optionalNumber(input, "status", 200, 100, 599) },
      {
        artifacts: [
          {
            name: "mock-api-response.json",
            mime: "application/json",
            format: "json",
            text: output,
          },
        ],
      },
    );
  },
};

const sqlTable: CapabilityDraft = {
  id: "sql_table",
  label: "SQL Table Definition Generator",
  description: "Turn a column list into CREATE TABLE, constraints and indexes.",
  keywords: ["sql", "schema", "create-table", "database"],
  fields: [
    text("tableName", "Table name", "customers"),
    textarea(
      "columns",
      "Columns (name:type[:flag])",
      "id:pk\nname:varchar(120):not null\nemail:varchar(180):unique\ncreated_at:timestamp:default=CURRENT_TIMESTAMP",
      4,
      "Flags: pk, unique, not null, null, default=..., references=table(id).",
    ),
    select("dialect", "Dialect", "postgres", ["postgres", "mysql", "sqlite"]),
    boolean("includeIndexes", "Include sample indexes", true),
  ],
  example: { tableName: "customers" },
  assumptions: [
    "This is a starting schema, not a migration or a review of indexing strategy.",
  ],
  formats: ["SQL"],
  handler: (input) => {
    const tableName = optionalString(input, "tableName", "customers", 60);
    const columns = optionalString(
      input,
      "columns",
      "id:pk\nname:varchar(120):not null\nemail:varchar(180):unique",
      10_000,
    );
    const dialect = optionalString(input, "dialect", "postgres") as
      "postgres" | "mysql" | "sqlite";
    const sql = sqlTableDefinition(
      tableName,
      columns,
      dialect,
      optionalBoolean(input, "includeIndexes", true),
    );
    return ok(
      sql,
      "sql",
      { table: tableName, dialect },
      {
        artifacts: [
          {
            name: `${tableName}.sql`,
            mime: "application/sql",
            format: "sql",
            text: sql,
          },
        ],
      },
    );
  },
};

const htmlTable: CapabilityDraft = {
  id: "html_table",
  label: "HTML Table Generator",
  description: "Generate escaped HTML tables from a schema and record count.",
  keywords: ["html", "table", "mock", "markup"],
  fields: [
    schemaField,
    number("count", "Rows", 8, 1, 200),
    text("caption", "Caption", "Synthetic records"),
    boolean("striped", "Striped rows", true),
    text("seed", "Seed", "utilora"),
  ],
  example: { count: 5, schema: "name:name, role:job_title, city:city" },
  assumptions: ["All cell values are HTML-escaped."],
  formats: ["HTML"],
  handler: (input) => {
    const { schema, count, seed } = mockBase(input);
    const records = generateRecords(schema, count, seededRandom(seed));
    const caption = optionalString(input, "caption", "Synthetic records", 120);
    const html = recordsToHtmlTable(
      records,
      caption,
      optionalBoolean(input, "striped", true),
    );
    const document = `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(caption)}</title><style>body{font-family:system-ui,sans-serif;margin:24px}table{border-collapse:collapse}th,td{border:1px solid #ccc;padding:6px 10px;text-align:left}caption{font-weight:700;margin-bottom:8px}tr:nth-child(even) td{background:#f4f5f7}</style></head><body>${html}</body></html>`;
    return ok(
      html,
      "html",
      { rows: count },
      {
        preview: { kind: "html", value: document },
        artifacts: [
          {
            name: "table.html",
            mime: "text/html",
            format: "html",
            text: document,
          },
        ],
      },
    );
  },
};

export const DATA_CAPABILITIES: CapabilityDraft[] = [
  mockJson,
  mockCsv,
  mockXml,
  mockSql,
  syntheticUser,
  syntheticEmail,
  syntheticAddress,
  testPhone,
  randomDate,
  randomTimestamp,
  placeholderImage,
  testDatasetCapability,
  mockApi,
  sqlTable,
  htmlTable,
];

export { cap };
