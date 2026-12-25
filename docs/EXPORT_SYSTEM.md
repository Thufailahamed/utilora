# Export and Download System

Phase 2 centralizes export descriptors, safe filenames, browser downloads, ZIP packaging and result actions.

## Implemented pieces

- **`createDownloadManager` (`@utilora/file-core`)** — injectable `createObjectUrl`, `revokeObjectUrl`, `triggerDownload`, `packageFiles` and `maxBatchFiles`. Methods: `downloadBytes`, `downloadText`, `downloadFiles` (single file downloads directly; multiple files require `packageFiles` — configured with `createZip` from `@utilora/archive-engine` in the batch panel — and produce `<name>.zip`), `releaseAll` and `activeCount`. Object URLs are revoked ~1.5s after triggering a download or via `releaseAll`; URLs never persist.
- **`createBrowserDownloadManager` (`@utilora/file-core/browser`)** — wires DOM `<a download>` and `URL.createObjectURL`/`revokeObjectURL`, anchors removed after click.
- **Safe names/extensions:** `sanitizeFilename`, `ensureExtension`, `extensionForMime`; download filenames are sanitized before saving. Node local execution avoids overwriting user files because the CLI/API do not write arbitrary paths automatically; browser downloads use the browser's save location.
- **Workbench download:** file-output tools (PDF/image/ZIP/converted text) resolve the actual result bytes from `webFiles` and download with the output filename, MIME type and real size; text/data tools use `getResultExport` descriptors (`csv_to_json` → `.json`, `json_to_csv` → `.csv`, text encoding fallback `.txt`, existing tool exports preserved). Download history stores only tool id, tool name, filename and timestamp.
- **Batch download:** batch panel resolves each completed item's output bytes; "Download all as ZIP" uses `createZip` with safe unique entry names and defaults to `utilora-<tool-slug>-batch.zip`; one file downloads directly.
- **Copy/export descriptors:** `ResultExport` includes `copyText`, `downloadContent`, `mime`, `extension`, `filename`; `renderToolResult` provides JSON/text/table/CSV previews.
- **Formula injection protection:** CSV exports through `@utilora/text-engine` / `@utilora/data-engine` prefix cells starting with `=`, `+`, `-`, `@`, tab or carriage return with an apostrophe by default (`neutralizeFormula` option can disable explicitly for raw exports).
- **Remote refs:** API file downloads are authorized, owner-scoped, `Cache-Control: no-store`, attachment disposition with sanitized name; outputs are expiring R2 objects referenced by `fileId` (30 min). Downloads never expose bucket URLs.
- **Result actions:** Copy result, Download, Save result, plus tool-to-tool transfer actions; export UI is shared via the workbench, not reimplemented per tool.

## Cleanup

After a download starts, object URLs are revoked and temporary result files remain only until their 30-minute expiry (or manual clear in Settings). No output file is retained by the server without an R2 object and D1 row subject to TTL cron cleanup.
