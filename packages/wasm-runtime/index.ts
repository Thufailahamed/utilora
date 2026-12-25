export type WasmCapabilities = {
  wasm: boolean;
  streamingCompile: boolean;
  simd: boolean;
  threads: boolean;
  memory64: boolean;
  sharedArrayBuffer: boolean;
  crossOriginIsolated: boolean;
};

/** Tiny valid module: (func (export "add") (param i32 i32) (result i32) ...). */
export const WASM_ADD_MODULE = new Uint8Array([
  0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00, 0x01, 0x07, 0x01, 0x60, 0x02,
  0x7f, 0x7f, 0x01, 0x7f, 0x03, 0x02, 0x01, 0x00, 0x07, 0x07, 0x01, 0x03, 0x61,
  0x64, 0x64, 0x00, 0x00, 0x0a, 0x09, 0x01, 0x07, 0x00, 0x20, 0x00, 0x20, 0x01,
  0x6a, 0x0b,
]);

/** Module using i32x4.splat (SIMD proposal) for capability validation only. */
const WASM_SIMD_PROBE = new Uint8Array([
  0x00, 0x61, 0x73, 0x6d, 0x01, 0x00, 0x00, 0x00, 0x01, 0x04, 0x01, 0x60, 0x00,
  0x00, 0x03, 0x02, 0x01, 0x00, 0x0a, 0x09, 0x01, 0x07, 0x00, 0x41, 0x00, 0xfd,
  0x11, 0x1a, 0x0b,
]);

type WasmScope = Record<string, unknown>;

function wasmValid(WebAssemblyObj: typeof WebAssembly, bytes: Uint8Array) {
  try {
    return WebAssemblyObj.validate(bytes as unknown as BufferSource);
  } catch {
    return false;
  }
}

/**
 * Detect WebAssembly feature support using compile/validate probes.
 * No fingerprinting or persistent identifiers.
 */
export function detectWasmCapabilities(
  scope: WasmScope = globalThis as unknown as WasmScope,
): WasmCapabilities {
  const Wasm = scope.WebAssembly as typeof WebAssembly | undefined;
  const wasm = Boolean(Wasm && typeof Wasm.validate === "function");
  const WasmChecked = wasm ? (Wasm as typeof WebAssembly) : null;
  const sharedArrayBuffer = typeof scope.SharedArrayBuffer !== "undefined";
  const crossOriginIsolated = scope.crossOriginIsolated === true;
  return {
    wasm,
    streamingCompile:
      wasm &&
      typeof Wasm?.compileStreaming === "function" &&
      typeof scope.fetch === "function",
    simd: WasmChecked ? wasmValid(WasmChecked, WASM_SIMD_PROBE) : false,
    threads: wasm && sharedArrayBuffer && crossOriginIsolated,
    memory64: false,
    sharedArrayBuffer,
    crossOriginIsolated,
  };
}

export class WasmUnavailableError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "WasmUnavailableError";
    this.code = code;
  }
}

export type WasmModuleDescriptor = {
  id: string;
  version: string;
  description?: string;
  license?: string;
  /** Bytes are loaded lazily through this function or URL when execute is called. */
  load?: () => Promise<Uint8Array> | Uint8Array;
  url?: string;
  /** Optional preloaded bytes (used by tests or bundled tiny modules). */
  bytes?: Uint8Array;
  imports?: WebAssembly.Imports;
  memory?: { initial: number; maximum?: number; shared?: boolean };
  simd?: boolean;
  threads?: boolean;
  /** Maximum WebAssembly.Memory pages allowed by this module (64 KiB each). */
  maxMemoryPages?: number;
};

export type WasmWorkerBridge = (input: {
  moduleId: string;
  version: string;
  bytes: Uint8Array;
  imports: Record<string, Record<string, unknown>>;
  exportName: string;
  args: unknown[];
}) => Promise<unknown>;

type CacheEntry = {
  key: string;
  descriptor: WasmModuleDescriptor;
  bytes?: Uint8Array;
  module?: WebAssembly.Module;
  loading?: Promise<WebAssembly.Module>;
  loads: number;
  lastUsedAt: number;
};

export type WasmRegistryStats = {
  registered: number;
  cachedModules: number;
  loads: number;
  executions: number;
};

/**
 * Lazy WebAssembly module registry with version-aware caching, optional
 * worker execution bridge and bounded memory configuration.
 */
export function createWasmRegistry(
  options: {
    workerBridge?: WasmWorkerBridge;
    capabilities?: WasmCapabilities;
    fetchImpl?: typeof fetch;
    maxCachedModules?: number;
  } = {},
) {
  const capabilities = options.capabilities ?? detectWasmCapabilities();
  const entries = new Map<string, CacheEntry>();
  const maxCached = options.maxCachedModules ?? 16;
  let loads = 0;
  let executions = 0;

  function provide(descriptor: WasmModuleDescriptor) {
    if (!/^[a-z0-9][a-z0-9._-]{0,80}$/i.test(descriptor.id))
      throw new Error("Invalid WASM module identifier.");
    if (!/^[a-z0-9][a-z0-9.+_-]{0,40}$/i.test(descriptor.version))
      throw new Error("Invalid WASM module version.");
    const key = `${descriptor.id}@${descriptor.version}`;
    const existing = entries.get(key);
    entries.set(key, {
      key,
      descriptor,
      bytes: existing?.bytes ?? descriptor.bytes,
      module: existing?.module,
      loading: existing?.loading,
      loads: existing?.loads ?? 0,
      lastUsedAt: Date.now(),
    });
    return key;
  }

  async function bytesFor(entry: CacheEntry) {
    if (entry.bytes) return entry.bytes;
    const descriptor = entry.descriptor;
    let bytes: Uint8Array | undefined;
    if (descriptor.load) bytes = await descriptor.load();
    else if (descriptor.url) {
      const fetchFn = options.fetchImpl ?? globalThis.fetch;
      if (typeof fetchFn !== "function")
        throw new WasmUnavailableError(
          "WASM_FETCH_UNAVAILABLE",
          "No fetch implementation is available to load WASM modules.",
        );
      const response = await fetchFn(descriptor.url);
      if (!response.ok)
        throw new WasmUnavailableError(
          "WASM_LOAD_FAILED",
          `Could not load WASM module (${response.status}).`,
        );
      bytes = new Uint8Array(await response.arrayBuffer());
    }
    if (!bytes)
      throw new WasmUnavailableError(
        "WASM_SOURCE_MISSING",
        "WASM module has no loader or URL.",
      );
    entry.bytes = bytes;
    return bytes;
  }

  function evictIfNeeded() {
    if (entries.size <= maxCached) return;
    const ordered = [...entries.values()].sort(
      (a, b) => a.lastUsedAt - b.lastUsedAt,
    );
    for (const entry of ordered) {
      if (entries.size <= maxCached) break;
      if (!entry.module && !entry.loading) entries.delete(entry.key);
    }
  }

  async function loadModule(descriptor: WasmModuleDescriptor) {
    const key = provide(descriptor);
    const entry = entries.get(key)!;
    entry.lastUsedAt = Date.now();
    if (entry.module) return entry.module;
    if (entry.loading) return entry.loading;
    if (!capabilities.wasm)
      throw new WasmUnavailableError(
        "WASM_UNAVAILABLE",
        "WebAssembly is not available in this environment.",
      );
    if (descriptor.simd && !capabilities.simd)
      throw new WasmUnavailableError(
        "WASM_SIMD_UNAVAILABLE",
        "This WASM module requires SIMD support.",
      );
    if (descriptor.threads && !capabilities.threads)
      throw new WasmUnavailableError(
        "WASM_THREADS_UNAVAILABLE",
        "This WASM module requires SharedArrayBuffer and cross-origin isolation.",
      );
    entry.loading = (async () => {
      try {
        const bytes = await bytesFor(entry);
        const compiled = await WebAssembly.compile(
          bytes as unknown as BufferSource,
        );
        entry.module = compiled;
        entry.loads += 1;
        loads += 1;
        evictIfNeeded();
        return compiled;
      } finally {
        entry.loading = undefined;
      }
    })();
    return entry.loading;
  }

  function instantiate(
    module: WebAssembly.Module,
    descriptor: WasmModuleDescriptor,
  ) {
    const imports: WebAssembly.Imports = {};
    for (const [namespace, values] of Object.entries(
      descriptor.imports ?? {},
    )) {
      imports[namespace] = { ...values };
    }
    if (descriptor.memory) {
      const pages = descriptor.memory.initial;
      const max = descriptor.maxMemoryPages ?? descriptor.memory.maximum ?? 256;
      const memory = new WebAssembly.Memory({
        initial: pages,
        maximum: Math.min(max, descriptor.memory.maximum ?? max),
        shared: descriptor.memory.shared,
      });
      imports.env = { ...(imports.env as Record<string, unknown>), memory };
    }
    return new WebAssembly.Instance(module, imports);
  }

  return {
    capabilities,
    register: provide,
    list() {
      return [...entries.values()].map((entry) => ({
        id: entry.descriptor.id,
        version: entry.descriptor.version,
        loaded: Boolean(entry.module),
        loads: entry.loads,
        description: entry.descriptor.description,
        license: entry.descriptor.license,
      }));
    },
    async preload(descriptor: WasmModuleDescriptor) {
      await loadModule(descriptor);
      return provide(descriptor);
    },
    async execute<T = unknown>(
      descriptor: WasmModuleDescriptor,
      exportName: string,
      args: unknown[] = [],
      executeOptions: {
        worker?: boolean;
        signal?: AbortSignal;
      } = {},
    ): Promise<T> {
      if (executeOptions.signal?.aborted)
        throw new WasmUnavailableError("CANCELLED", "Execution cancelled.");
      const module = await loadModule(descriptor);
      if (executeOptions.signal?.aborted)
        throw new WasmUnavailableError("CANCELLED", "Execution cancelled.");
      const bytes = await bytesFor(
        entries.get(`${descriptor.id}@${descriptor.version}`)!,
      );
      if (executeOptions.worker) {
        if (!options.workerBridge)
          throw new WasmUnavailableError(
            "WASM_WORKER_UNAVAILABLE",
            "No Web Worker WASM bridge is configured; using single-threaded fallback.",
          );
        executions += 1;
        return (await options.workerBridge({
          moduleId: descriptor.id,
          version: descriptor.version,
          bytes,
          imports: (descriptor.imports ?? {}) as Record<
            string,
            Record<string, unknown>
          >,
          exportName,
          args,
        })) as T;
      }
      const instance = instantiate(module, descriptor);
      const fn = instance.exports[exportName];
      if (typeof fn !== "function")
        throw new WasmUnavailableError(
          "WASM_EXPORT_MISSING",
          `WASM export “${exportName}” is not a function.`,
        );
      executions += 1;
      return (fn as (...values: unknown[]) => T)(...args);
    },
    stats(): WasmRegistryStats {
      return {
        registered: entries.size,
        cachedModules: [...entries.values()].filter((entry) => entry.module)
          .length,
        loads,
        executions,
      };
    },
    clear() {
      entries.clear();
    },
  };
}

export type WasmRegistry = ReturnType<typeof createWasmRegistry>;
