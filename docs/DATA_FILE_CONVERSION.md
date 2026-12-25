# Data File Conversion

CSV, TSV, JSON and XLSX conversions reuse `@utilora/text-engine` CSV parsing,
`@utilora/data-engine` record parsing and `@utilora/archive-engine` for the
OOXML container.

## CSV ↔ TSV

`csv_to_tsv` and `tsv_to_csv` share one implementation:

- Quote-aware parsing with auto-detected delimiter (`,` tab `;` `|`).
- Embedded quotes, escaped quotes (`""`) and embedded line breaks survive.
- UTF-8 BOM is stripped before parsing.
- Output is quoted for the target delimiter, and optionally trimmed.
- `formulaSafe` (default on) prefixes cells starting with `= + - @`, tab or CR
  with an apostrophe so a spreadsheet cannot execute them. Turn it off for an
  exact raw-value export.
- Limits: 2,000,000 input characters, 8 MB parsed.

## CSV ↔ JSON

Existing `csv_to_json` / `json_to_csv` tools (data-engine + Papa Parse): header
control, delimiter selection and opt-in dynamic typing. Strings are preserved
by default, including leading zeros.

## CSV → XLSX

- Single worksheet, valid OOXML package (`[Content_Types].xml`, relationships,
  workbook, styles, worksheet).
- Values are written as `inlineStr` by default, so `=SUM(...)` is literal text
  and can never become a formula. The tool warns when formula-looking cells are
  present.
- Optional numeric inference only for plain decimals, never for values with
  leading zeros or more than 15 digits (identifier and precision safety).
- Sheet names are sanitized to Excel's 31-character rules.
- Not created: multiple sheets, styles, charts, formulas, merged cells.

## XLSX → CSV

- Reads the ZIP container with archive safety limits, resolves workbook
  relationships to the selected sheet, shared strings, inline strings,
  booleans and error values.
- Formula cells export cached values by default, or the formula text
  (`=…`, never executed) when requested. Warnings state which mode was used.
- Date-formatted cells (built-in or custom date number formats) are converted
  from Excel serial dates to ISO dates.
- Merged cells keep only the top-left value; styles are otherwise ignored.
- Macros and external links are detected, reported and ignored.
- Password-protected or legacy `.xls` files fail with a clear message.

## XLSX validation

The generated workbook is a real ZIP/OOXML package that the project's own
reader parses back to the original CSV (round-trip test). An independent Excel
parser was not available in this environment, so external-application
validation remains unverified.
