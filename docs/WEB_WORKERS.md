# Web Worker Infrastructure

`@utilora/worker-runtime` provides a typed, platform-neutral worker pool and worker-side task handler. `apps/web/workers/processing.worker.ts` is the website worker entry and `apps/web/lib/worker-client.ts` manages the browser pool.

## Protocol

Typed request messages: `init`, `task {taskId, payload, transfer?, timeoutMs?}`, `cancel {taskId}`, `ping`, `shutdown`.
Typed responses: `ready`, `progress {taskId, progress: {value?, stage?, message?, indeterminate?}}`, `result {taskId, output}`, `error {taskId, error: {code, message, retryable?}}`, `cancelled {taskId}`, `pong`, `shutdown-complete`.

Worker-side `createWorkerTaskHandler(scope, handler)` receives `{signal, progress}`. `execute()` inside the worker passes the abort signal and real progress callback to the selected registry tool. Structured `WorkerTaskError` codes include `CANCELLED`, `TIMEOUT`, `WORKER_CRASHED`, `WORKER_MESSAGE_ERROR`, `WORKERS_UNAVAILABLE`, `QUEUE_FULL`, `POOL_CLOSED`.

## Pool behaviour

- **Bounded concurrency:** default `min(3, floor(cores/2))`, forced to 1 on low-power devices; configurable via `maxConcurrency` or `hardwareConcurrency/lowPower`.
- **Queue:** FIFO with `maxQueue` (default 100 in package, 40 in web client). Queue overflow rejects with `QUEUE_FULL`.
- **Task IDs:** unique pool-assigned IDs; messages carry them for cancellation/progress correlation.
- **Cancellation:** abort signal removes queued tasks immediately and sends `cancel` to the worker for running tasks; the caller receives `CANCELLED`. Active inline fallback tasks are aborted too.
- **Transferables:** `run(payload, {transfer})` forwards transferables to `postMessage`; web worker tool tasks serialize plain JSON payloads/result outputs (no binary file references cross the boundary yet).
- **Crash recovery:** worker `error`/`messageerror` terminates the slot, rejects the active task with `WORKER_CRASHED`, removes the slot and pumps the queue with a fresh worker. Subsequent tasks can recover.
- **Idle cleanup:** idle workers are terminated after `idleTimeoutMs` (default 30s), keeping queue latency reasonable without holding memory forever.
- **Graceful fallback:** if `Worker` is unavailable or worker creation/loading fails, the pool can run an inline fallback (`inlineFallback`) on the main thread. In the website, `runToolInWorker` catches `WORKERS_UNAVAILABLE` and delegates to the shared runtime inline. Unsupported environments get a clear error rather than hanging.
- **Memory cleanup:** slots remove all event listeners and call `terminate()`; queued/running tasks are settled on `dispose()`.

## Website integration

- `apps/web/lib/worker-client.ts` lazily creates one pool using `new Worker(new URL("../workers/processing.worker.ts", import.meta.url), {type: "module"})`.
- The workbench runs non-file tools through `runToolInWorker` (word counter, JSON formatter, CSV↔JSON and other pure tools). Result meta displays "Processed in a local Web Worker" only when the worker path actually served the task; inline fallback displays "Processed in your browser".
- File-processing reference tools keep structured temporary file references on the main thread; their binary engines are designed to be worker-safe and follow-up UI work can move them into workers once temporary file handles can be passed without copies.
- CSP remains `worker-src 'self'` (same-origin bundled worker); no `blob:` worker origins or cross-origin isolation are required. No COOP/COEP headers were added because they would affect third-party ads/auth; WASM threading is optional and falls back single-threaded.
