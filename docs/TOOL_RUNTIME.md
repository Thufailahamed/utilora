# Tool Runtime

`@utilora/tool-runtime` is the shared execution gateway for every browser, Node, Worker, API, MCP, CLI and SDK execution. It validates canonical registry contracts and returns payload-free metrics; it never logs tool inputs, outputs or file contents.

## Lifecycle

```text
Idle → Validating → Preparing → Queued → Processing → Finalizing → Completed
Additional states: Failed · Cancelled · Timed out · Interrupted · Awaiting permission · Awaiting input
```

`execute(id, input, options)` preserves the Phase 0/1 coarse `ExecutionState` callback (`validating`, `preparing`, `processing`, `completed`, `failed`, `cancelled`, `timed-out`) for existing UI consumers and adds:

- `onLifecycle(state)` with queued, finalizing and extended terminal states.
- `onProgress(value)` only when the tool/engine reports real progress (`ctx.progress(0..1)`). The UI shows an indeterminate bar when no value is reported; it never fabricates percentages.
- `onProgressDetail({value?, stage?, message?})` and `onEvent(event)` typed lifecycle/progress/stage/retry/final events.
- `onState` legacy callback used by the workbench.

## Validation, limits and errors

- Environment must be declared by the tool and include the requested `environment` (`browser`, `node`, `worker`, `native`).
- Input is size-checked with an estimator that treats `Uint8Array` and large byte arrays cheaply (no giant `JSON.stringify` for binary files), then parsed by the tool's Zod input schema.
- Output is parsed by the Zod output schema and size-checked before being returned.
- Structured errors are `{ code, message, retryable?, details? }`. Known codes include `UNAVAILABLE`, `INVALID_INPUT`, `INPUT_LIMIT`, `INVALID_RESULT`, `OUTPUT_LIMIT`, `TIMEOUT`, `CANCELLED`, `INTERRUPTED`, `FILE_UNAVAILABLE` and tool-engine codes.
- Cancellation uses `AbortSignal` passed into `ExecutionContext.signal`; cooperative async tools observe it. Synchronous work cannot be pre-empted by a timer, so heavy work must run in workers/engines that check the signal.
- Timeout aborts the controller and reports `timed-out`. Late results are never returned as success.
- Safe retries (`retries` option, max 3) only apply to pure tools (`sideEffects: "pure"`) when the thrown error is marked `retryable`. Validation/input errors are not retried by default.

## File resolver hooks

`ExecutionContext` carries:

```ts
files?: {
  readFile?(fileId: string): Promise<Uint8Array>;
  writeFile?(bytes: Uint8Array, meta: { name: string; mime?: string }): Promise<StoredFileHandle>;
  preferReferences?: boolean;
}
```

Reference file tools accept structured `{ fileId }` inputs or small inline `{ bytes }` for compatibility. When `preferReferences` is true (browser workbench, API with R2), file outputs are written to temporary storage and the result contains a `fileId` plus filename/MIME/format/size metadata instead of a large JSON byte array. Node/CLI tests can inject a resolver; API jobs resolve only owner-authorized R2 files.

## History, metrics and privacy

`createRuntime()` wraps `execute` with `ExecutionObserver`:

- Bounded in-memory history (`maxHistory`, default 200) of `{id, toolId, environment, state, startedAt, finishedAt, durationMs, attempts, errorCode?, progressReported}`.
- Metrics: totals by state, total duration, per-tool totals/completed/failed.
- **No inputs, outputs or file bytes are stored in history or metrics.** Existing callers using `execute` directly remain compatible.

## Structured file output helper

New reference tools return file metadata via `ctx.files.writeFile` when `preferReferences` is true and fall back to small inline byte arrays (`bytes: number[]`) only when no reference store is available. Web tools provide `webFiles.executionFiles()` (in-memory, owner-scoped, 30-minute expiry, 16 MB per file, 192 MB total) and cleanup-aware workflow files.
