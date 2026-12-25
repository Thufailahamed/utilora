# Execution Router

`@utilora/processing-router` selects a processing target from declared capabilities, device features, workload complexity, privacy preferences and infrastructure availability. It is pure, injectable and covered by unit tests; no browser fingerprint is collected.

## Targets

- `main-thread`: lightweight browser work that does not justify worker overhead.
- `web-worker`: medium/heavy browser work executed through `@utilora/worker-runtime` (keeps UI responsive).
- `wasm`: single-threaded WebAssembly fallback when workers are unavailable.
- `browser-native`: Canvas/WebCodecs/OffscreenCanvas/native APIs.
- `node`: local Node.js CLI/MCP execution.
- `cloudflare-worker`: lightweight backend request-path work.
- `remote-compute`: future isolated compute for heavy jobs; requires explicit consent.
- `native`: reserved/deferred mobile adapters (returns a deferred decision, no native work is performed).

## Decision order (browser)

1. Required capabilities (`requires`: workers, wasm, offscreenCanvas, webCodecs, sharedArrayBuffer+crossOriginIsolated, indexedDB, opfs, clipboard, streams, compressionStreams, createImageBitmap).
2. Missing required capability → local path unavailable. Remote compute is offered **only** if privacy consent, network, entitlement and infrastructure are all present; otherwise `CAPABILITY_REQUIRED` / `PRIVACY_LOCAL_ONLY` / `OFFLINE` / `ENTITLEMENT_REQUIRED` / `REMOTE_UNAVAILABLE` is returned.
3. WASM requested/preferred → `web-worker` when workers exist, otherwise `wasm` single-threaded. `prefers.threads` reports `THREADS_FALLBACK_SINGLE` unless `SharedArrayBuffer` and `crossOriginIsolated` are both true.
4. Browser-native requested/preferred → `browser-native` when its required capabilities exist.
5. Medium, heavy, multi-file, large file or explicit worker preference → `web-worker`; if workers are unavailable, remote consent rules apply for heavy work; medium work falls back to main thread when safe.
6. Otherwise → `main-thread`.

## Privacy defaults

`privacy.allowRemoteUpload` and `privacy.remoteConsent` both default false. `localOnly` blocks remote outright. **The router never automatically switches to remote because local execution failed.** A remote decision always sets `requiresUserConfirmation: true` and an explanation suitable for a consent dialog. `processingLocationLabel()` maps targets to "Local device", "Utilora infrastructure" or "Unavailable" for honest UI copy.

## Capability detection

`detectCapabilities(scope?)` feature-checks workers, wasm, offscreenCanvas, webCodecs, SharedArrayBuffer/crossOriginIsolated, IndexedDB, OPFS, File System Access, Clipboard, streams, CompressionStreams, createImageBitmap, hardware concurrency and `navigator.deviceMemory` where exposed. It reports memory as unknown when absent and computes a conservative `lowPower` flag and `localMemoryBudget()` (4 MB/1 concurrency on low-power or ≤2 GB reported memory; 16 MB/1 worker ≤4 GB; 32 MB/2 workers ≤4 cores; 64 MB/2 otherwise). WASM capability probes live in `@utilora/wasm-runtime`. Media codec probing (`canPlayType`) lives in `@utilora/media-engine` and the Settings capability panel shows local browser feature checks.

## Current integration

- `apps/web/lib/worker-client.ts` uses `detectCapabilities()` to size the worker pool and route eligible non-file tools through the Worker pool with inline fallback.
- Reference PDF/image/archive/media tools declare `processing.workerCompatible` hints and are executed locally in the browser; their engines are worker-safe (pure JS codecs/Canvas) though the Phase 2 web workbench keeps file tools on the main thread because structured file references live in the main-thread temporary store. Text/data tools (CSV↔JSON, JSON formatter, word counter) execute in the Worker pool in browsers that support it.
- Heavy future tools (OCR, video transcode, advanced image AI) should route to worker/WASM where possible and require authorized isolated remote compute otherwise. No paid remote compute is provisioned in Phase 2.
