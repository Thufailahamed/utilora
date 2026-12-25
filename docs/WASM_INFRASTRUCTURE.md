# WebAssembly Infrastructure

`@utilora/wasm-runtime` is a lazy, version-aware WASM module registry with capability probes, caching, bounded memory configuration, worker-bridge support and single-threaded fallback. It uses platform `WebAssembly` APIs only; no WASM processing module is currently bundled or globally loaded.

## Capabilities

`detectWasmCapabilities(scope)` probes:

- `WebAssembly` + `validate` availability.
- Streaming compilation (`WebAssembly.compileStreaming` + `fetch`).
- SIMD via validating a tiny `i32x4.splat` module (returns false on engines without SIMD).
- Threads only when `SharedArrayBuffer` exists **and** `crossOriginIsolated` is true; otherwise single-thread fallback is reported.
- `memory64` is reported false (not claimed without verified support).

## Module registry

`createWasmRegistry({workerBridge?, capabilities?, fetchImpl?, maxCachedModules?})`:

- `register`/`preload`/`list`/`execute`/`stats`/`clear`.
- Modules are identified by `id@version`; `load()` lazily fetches bytes via a supplied loader or URL.
- Compiled `WebAssembly.Module` instances are cached by `id@version`; `preload` warms a module; LRU eviction of unloaded entries keeps the registry bounded (default 16 entries).
- Descriptor options: `imports`, `memory {initial, maximum, shared}`, `simd`, `threads`, `maxMemoryPages`, `license`, `description`.
- `execute(descriptor, exportName, args, {worker?, signal?})` validates capabilities, aborts early on signal, instantiates a fresh instance per call (safe for stateful memories), calls the export and wraps failures in `WasmUnavailableError` codes (`WASM_UNAVAILABLE`, `WASM_SIMD_UNAVAILABLE`, `WASM_THREADS_UNAVAILABLE`, `WASM_EXPORT_MISSING`, `WASM_WORKER_UNAVAILABLE`, `WASM_LOAD_FAILED`, `CANCELLED`).
- When `{worker: true}` is requested and a `workerBridge` is provided, execution is delegated to the worker bridge; otherwise a clear `WASM_WORKER_UNAVAILABLE` error tells callers to use single-thread fallback. No fake worker execution is reported.

## Library evaluation (not installed in Phase 2)

| Candidate                 | License                     | Browser / Worker fit                                                                                       | Decision                                                                                                                       |
| ------------------------- | --------------------------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| pdf-lib (JS, not WASM)    | MIT                         | Pure JS, works in browsers/Workers/Node; no rendering                                                      | **Installed** for structural PDF operations                                                                                    |
| PDF.js (JS/WASM optional) | Apache-2.0                  | Rendering/large bundle; needs worker setup                                                                 | Not installed; PDF previews use the browser-native PDF viewer; evaluate PDF.js when page rasterization/thumbnails are required |
| fflate                    | MIT                         | Pure JS deflate/inflate; tiny; works everywhere                                                            | **Installed** for ZIP/GZIP/PNG compression                                                                                     |
| jpeg-js                   | BSD-3-Clause                | Pure JS JPEG codec; slower than native Canvas                                                              | **Installed** for Node/Worker JPEG fallback                                                                                    |
| FFmpeg.wasm               | LGPL/GPL depending on build | Very large (tens of MB), memory heavy, codec licensing varies, requires cross-origin isolation for threads | Not installed; media metadata uses local container parsers; transcode needs dedicated evaluation/lazy worker loading           |
| wasm-vips / libvips       | LGPL                        | Fast image processing, large WASM, thread/cross-origin constraints                                         | Not installed; browser Canvas + pure codecs cover Phase 2 image reference tools                                                |
| Tesseract.js              | Apache-2.0                  | OCR models are large, slow in browser, traineddata assets                                                  | Not installed; OCR is a deferred foundation                                                                                    |
| squoosh codecs            | Apache-2.0                  | Per-codec WASM modules for AVIF/WebP/MozJPEG                                                               | Not installed; `@utilora/image-engine` uses Canvas in browsers and PNG/JPEG codecs in Node/Worker                              |

When a future tool adds a WASM module: register it lazily behind `@utilora/wasm-runtime`, pin version and license in docs, verify browser compatibility (SIMD/threads/streaming), test memory limits and failure paths, and never load it globally in shared metadata routes.

## Cross-origin isolation & ads

`SharedArrayBuffer` requires COOP `same-origin` + COEP `require-corp` (or credentialless). Those headers would affect third-party scripts, ad frames, fonts and auth popups, so Utilora does not enable them globally. Threads are an enhancement; single-thread fallback is required. If a future tool truly needs threads, isolate it behind an opt-in deployment/header decision reviewed against advertising and authentication compatibility.

## Verification

Unit tests in `tests/phase2-foundation.test.ts` compile and execute a handcrafted `add` WASM module through the registry (cache hit verified), verify worker bridge delegation and capability errors (WASM unavailable, threads unavailable, missing export).
