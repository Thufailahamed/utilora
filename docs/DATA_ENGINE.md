# Data Processing Engine

`@utilora/data-engine` builds on `@utilora/text-engine` to parse, validate and transform structured/tabular data locally and in Workers/API. Limits: 100,000 rows, 500 columns, depth 16 for key sanitization/flatten depth 8, prototype-related keys prefixed with `_`.

## Capabilities

- **Parsing:** `parseTabular(text, format)` for JSON, JSONL, CSV, TSV, XML; `parseJsonRows` (array of objects or `{rows}`; flatten option), `parseJsonLines` with per-line errors, `parseXmlRows` (element children → rows, repeated elements → arrays, `#text` for mixed content), `csvToJson` (`delimiter`, `dynamicTyping`, `hasHeader` support).
- **Conversion:** `jsonToCsv` (columns union or explicit, delimiter, flatten, formula neutralization), `csvToJson` returns `{records, columns, rowCount, delimiter, warnings}`.
- **Schema validation:** `validateRows(rows, {columns:[{name,type,required}], allowAdditional?, maxErrors?})` with row/column errors and bounded error list.
- **Operations:** `filterRows` (eq, neq, contains, startsWith, endsWith, gt/gte/lt/lte numeric coercion, empty/notEmpty), stable `sortRows` (numeric or locale collator), `dedupeRows` (all columns or subset), `mapColumns` (rename/select/trim/upper/lower/number transforms), `aggregateRows` (groupBy; sum/avg/min/max/count/countDistinct, bounded by rows), `summarizeRows` (numeric summaries count/missing/min/max/sum/mean/median/stddev; categorical distinct/missing/top), `toChartSeries`, `processRowChunks` (chunked async processing).

## Reference tools

- `csv_to_json`: delimiter auto/detect, header yes/no, typing strings/auto, returns pretty JSON string + rowCount/columns/warnings. Uses safe CSV parsing and prototype key handling.
- `json_to_csv`: delimiter, flatten no/yes, formula protection yes/no (default on), returns CSV + rowCount/columns/warnings. Rejects invalid JSON with clear error via `parseJsonSafe`.

Both tools run in browser Workers (worker-eligible, no file fields), API workers, local MCP and CLI. Result UI provides JSON/CSV previews, copy and download; transfer mappings let CSV/JSON outputs flow to compatible tools.

## Limitations / deferred

- No streaming parser for multi-gigabyte files; inputs bounded to 8 MB CSV text / 2,000,000 chars in tools, with row/cell limits and chunk helpers ready for future streaming adapters.
- CSV/TSV parsed into in-memory rows; nested JSON objects flatten with dot notation; nested arrays become semicolon-joined strings.
- Relational joins, pivot tables, chart rendering and spreadsheet formula evaluation are not implemented; `chartData`/series output is provided for future chart UIs.
