/**
 * Safe export helpers: CSV with formula neutralization, TSV, Markdown tables,
 * printable HTML and multi-event ICS calendars.
 */
import { foldIcsLine, icsEscape } from "./calendar.ts";

/**
 * CSV cell with spreadsheet-formula injection neutralization.
 * Text starting with = + - @ (or a tab/CR) is prefixed with an apostrophe.
 */
export function csvField(value: unknown): string {
  let text = value === null || value === undefined ? "" : String(value);
  if (/^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\n\r]/.test(text)) return `"${text.replace(/"/g, '""')}"`;
  return text;
}

export function toCsv(
  headers: readonly string[],
  rows: readonly unknown[][],
): string {
  return [headers, ...rows]
    .map((row) => row.map(csvField).join(","))
    .join("\r\n");
}

export function toTsv(
  headers: readonly string[],
  rows: readonly unknown[][],
): string {
  const clean = (value: unknown) =>
    String(value ?? "")
      .replace(/\t/g, " ")
      .replace(/\r?\n/g, " ");
  return [headers, ...rows].map((row) => row.map(clean).join("\t")).join("\n");
}

export function toMarkdownTable(
  headers: readonly string[],
  rows: readonly unknown[][],
): string {
  const escape = (value: unknown) =>
    String(value ?? "")
      .replace(/\|/g, "\\|")
      .replace(/\r?\n/g, " ");
  return [
    `| ${headers.map(escape).join(" | ")} |`,
    `| ${headers.map(() => "---").join(" | ")} |`,
    ...rows.map((row) => `| ${row.map(escape).join(" | ")} |`),
  ].join("\n");
}

export function toTextLines(
  sections: readonly { title: string; lines: readonly string[] }[],
): string {
  return sections
    .map((section) =>
      [section.title, ...section.lines.map((line) => `  ${line}`)].join("\n"),
    )
    .join("\n\n");
}

export function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Minimal printable report HTML; every value is escaped. */
export function toPrintableHtml(options: {
  title: string;
  subtitle?: string;
  sections: readonly {
    heading: string;
    lines?: readonly string[];
    table?: { headers: readonly string[]; rows: readonly unknown[][] };
  }[];
  footer?: string;
}): string {
  const section = (entry: (typeof options.sections)[number]) => {
    const lines = (entry.lines ?? [])
      .map((line) => `<li>${escapeHtml(line)}</li>`)
      .join("");
    const table = entry.table
      ? `<table><thead><tr>${entry.table.headers.map((header) => `<th>${escapeHtml(header)}</th>`).join("")}</tr></thead><tbody>${entry.table.rows
          .map(
            (row) =>
              `<tr>${row.map((cell) => `<td>${escapeHtml(String(cell ?? ""))}</td>`).join("")}</tr>`,
          )
          .join("")}</tbody></table>`
      : "";
    return `<section><h2>${escapeHtml(entry.heading)}</h2>${lines ? `<ul>${lines}</ul>` : ""}${table}</section>`;
  };
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(options.title)}</title>
<style>
body{font-family:ui-sans-serif,system-ui,sans-serif;color:#1d1d1d;max-width:720px;margin:32px auto;padding:0 24px;line-height:1.5}
h1{font-size:26px;margin:0 0 4px}h2{font-size:17px;margin:24px 0 8px;border-bottom:1px solid #ddd;padding-bottom:4px}
p.sub{color:#555;margin:0 0 20px}ul{padding-left:20px}table{border-collapse:collapse;width:100%;font-size:13px}
th,td{border:1px solid #ccc;padding:6px 8px;text-align:left}th{background:#f2f2f2}
footer{margin-top:32px;color:#666;font-size:12px}
</style></head><body><h1>${escapeHtml(options.title)}</h1>${
    options.subtitle ? `<p class="sub">${escapeHtml(options.subtitle)}</p>` : ""
  }${options.sections.map(section).join("")}${options.footer ? `<footer>${escapeHtml(options.footer)}</footer>` : ""}</body></html>`;
}

/** A multi-event ICS calendar. */
export function toIcsCalendar(
  events: readonly {
    uid: string;
    startUtc: string;
    endUtc: string;
    title: string;
    description?: string;
  }[],
): string {
  const stamp = (iso: string) =>
    new Date(iso)
      .toISOString()
      .replace(/[-:]/g, "")
      .replace(/\.\d{3}/, "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Utilora//Daily Utilities//EN",
    "CALSCALE:GREGORIAN",
    ...events.flatMap((event) => [
      "BEGIN:VEVENT",
      `UID:${icsEscape(event.uid)}`,
      `DTSTAMP:${stamp(event.startUtc)}`,
      `DTSTART:${stamp(event.startUtc)}`,
      `DTEND:${stamp(event.endUtc)}`,
      `SUMMARY:${icsEscape(event.title)}`,
      ...(event.description
        ? [`DESCRIPTION:${icsEscape(event.description)}`]
        : []),
      "END:VEVENT",
    ]),
    "END:VCALENDAR",
  ];
  return lines.map(foldIcsLine).join("\r\n") + "\r\n";
}

/**
 * Parse simple CSV (quoted fields, escaped quotes, CRLF) with a row cap.
 * Used by import flows; malformed rows fail with a readable message.
 */
export function parseCsv(text: string, limit = 500): string[][] {
  if (text.length > 2_000_000) throw new Error("CSV input is too large.");
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index]!;
    if (quoted) {
      if (char === '"') {
        if (text[index + 1] === '"') {
          cell += '"';
          index += 1;
        } else quoted = false;
      } else cell += char;
    } else if (char === '"') quoted = true;
    else if (char === ",") {
      row.push(cell);
      cell = "";
    } else if (char === "\n") {
      row.push(cell.replace(/\r$/, ""));
      if (row.some((entry) => entry.trim() !== "")) rows.push(row);
      row = [];
      cell = "";
      if (rows.length > limit)
        throw new Error(`Keep imports under ${limit} rows.`);
    } else cell += char;
  }
  if (quoted) throw new Error("The CSV has an unclosed quoted field.");
  if (cell !== "" || row.length > 0) {
    row.push(cell.replace(/\r$/, ""));
    if (row.some((entry) => entry.trim() !== "")) rows.push(row);
  }
  return rows;
}
