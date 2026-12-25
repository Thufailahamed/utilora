# Batch Processing Engine

`@utilora/batch-engine` provides bounded-concurrency batch execution with partial success, per-item errors, progress, cancellation, retries and aggregation.

## API

`runBatch({items, process, concurrency, signal, maxRetries, onProgress, onItemState, onItemProgress, idOf, maxItems})` returns `{items, summary, cancelled}`.

- Each item tracks `id`, `index`, `input`, `state` (`queued` → `processing` → `completed`/`failed`/`cancelled`), `output`, structured `error {code,message,retryable}`, `attempts`, `durationMs` and optional real `progress` from `reportProgress(value)`.
- Concurrency is clamped 1–8 (default 2); items beyond `maxItems` (default 500) are rejected. Worker queue scheduling launches items up to concurrency; successful items stay completed even if others fail (`partialSuccess`).
- **Cancellation:** aborting the signal cancels queued items and signals in-flight item controllers; in-flight processors that honour the signal resolve as cancelled; the batch returns only after active items settle. Cancelled/failed items never invalidate completed items.
- **Retries:** automatic retries only when an item error has `retryable: true` (max 3). `retryFailedBatchItems(previous, options)` reruns only failed items, preserves order/IDs and merges attempts/duration. Manual "Retry failed" in the UI uses this path.
- **Progress:** overall progress is derived from finalized items only (`percent = processed/total*100`); per-item progress is shown only when the processor reports it, otherwise "progress indeterminate".
- **Pause/resume is intentionally unsupported** because JavaScript cannot safely suspend arbitrary in-flight work; UI/docs state this rather than faking pause.

## Website batch UI

`apps/web/components/processing/batch-panel.tsx` is reusable across single-file reference tools (image resize/compress/convert/crop, PDF tools, ZIP inspector, text encoding, media inspector). It provides:

- Multi-file `FileSelection` with validation, duplicate detection, reorder, paste and max 20 files.
- Controlled concurrency (1–2 based on hardware concurrency), overall determinate progress, item rows with filename/format/size/duration/status/errors, Cancel, Retry failed, per-item Download and Download all as ZIP (via `createZip`).
- Partial-success callout, no fake progress, and a privacy note that files stay local/temporary.
- Uses the shared execution runtime with `webFiles.executionFiles()` so outputs are stored as temporary references; errors from a corrupted/invalid file are isolated to that item.

## Verification

Unit tests cover concurrency peak, partial success, item progress, retryable error retry, retryFailed merging and cancellation preserving completed items. Playwright test uploads two PNG files to Image converter, verifies both complete and downloads the ZIP batch. Throughput measurement is recorded in `docs/PROCESSING_BENCHMARKS.md` (12 image resizes, concurrency 2).
