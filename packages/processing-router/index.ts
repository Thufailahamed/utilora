export type ExecutionTarget =
  | "main-thread"
  | "web-worker"
  | "wasm"
  | "browser-native"
  | "node"
  | "cloudflare-worker"
  | "remote-compute"
  | "native";

export type RequiredCapability =
  | "workers"
  | "wasm"
  | "offscreenCanvas"
  | "webCodecs"
  | "sharedArrayBuffer"
  | "beacon"
  | "indexedDB"
  | "opfs"
  | "fileSystemAccess"
  | "clipboard"
  | "streams"
  | "compressionStreams"
  | "createImageBitmap";

export type DeviceCapabilities = {
  runtime: "browser" | "node" | "worker" | "unknown";
  workers: boolean;
  wasm: boolean;
  wasmSimd: boolean;
  wasmThreads: boolean;
  offscreenCanvas: boolean;
  webCodecs: boolean;
  sharedArrayBuffer: boolean;
  crossOriginIsolated: boolean;
  indexedDB: boolean;
  opfs: boolean;
  fileSystemAccess: boolean;
  clipboard: boolean;
  streams: boolean;
  compressionStreams: boolean;
  createImageBitmap: boolean;
  hardwareConcurrency: number;
  deviceMemoryGb?: number;
  lowPower: boolean;
};

type CapabilityScope = Record<string, unknown>;

/**
 * Detect capabilities rather than browser names. Memory where not exposed is
 * reported as unavailable and never estimated into a fabricated number.
 * Does not collect or persist fingerprints.
 */
export function detectCapabilities(
  scope: CapabilityScope = globalThis as unknown as CapabilityScope,
): DeviceCapabilities {
  const nav = (scope.navigator ?? {}) as Record<string, unknown>;
  const has = (name: string) => typeof scope[name] !== "undefined";
  const proc = (scope.process as { versions?: { node?: string } } | undefined)
    ?.versions?.node;
  const isWorkerRuntime =
    typeof scope.importScripts === "function" ||
    (typeof scope.WorkerGlobalScope !== "undefined" &&
      scope.self instanceof (scope.WorkerGlobalScope as new () => unknown));
  const runtime: DeviceCapabilities["runtime"] = proc
    ? "node"
    : isWorkerRuntime
      ? "worker"
      : has("window") || has("document")
        ? "browser"
        : "unknown";
  const cores =
    typeof nav.hardwareConcurrency === "number" &&
    Number.isFinite(nav.hardwareConcurrency)
      ? Math.max(1, Math.floor(nav.hardwareConcurrency))
      : 4;
  const memory =
    typeof nav.deviceMemory === "number" && Number.isFinite(nav.deviceMemory)
      ? Math.max(1, nav.deviceMemory)
      : undefined;
  const sharedArrayBuffer = has("SharedArrayBuffer");
  const crossOriginIsolated = scope.crossOriginIsolated === true;
  const storage = nav.storage as { getDirectory?: unknown } | undefined;
  return {
    runtime,
    workers: has("Worker"),
    wasm: has("WebAssembly"),
    wasmSimd: false,
    wasmThreads: sharedArrayBuffer && crossOriginIsolated,
    offscreenCanvas: has("OffscreenCanvas"),
    webCodecs: has("VideoEncoder") && has("VideoDecoder"),
    sharedArrayBuffer,
    crossOriginIsolated,
    indexedDB: has("indexedDB"),
    opfs: typeof storage?.getDirectory === "function",
    fileSystemAccess: typeof scope.showOpenFilePicker === "function",
    clipboard: Boolean(
      (nav.clipboard as { writeText?: unknown } | undefined)?.writeText,
    ),
    streams: has("ReadableStream") && has("WritableStream"),
    compressionStreams: has("CompressionStream") && has("DecompressionStream"),
    createImageBitmap: has("createImageBitmap"),
    hardwareConcurrency: cores,
    deviceMemoryGb: memory,
    lowPower: cores <= 2 || (memory !== undefined && memory <= 2),
  };
}

export type ExecutionRequest = {
  toolId?: string;
  runtime: "browser" | "node" | "worker" | "native" | "auto";
  complexity: "light" | "medium" | "heavy";
  /** Required capabilities. If missing, routing fails with CAPABILITY_REQUIRED. */
  requires?: RequiredCapability[];
  /** Optional capabilities that influence target selection. */
  prefers?: {
    worker?: boolean;
    wasm?: boolean;
    nativeApi?: boolean;
    threads?: boolean;
  };
  engine?:
    "javascript" | "wasm" | "browser-native" | "node" | "worker" | "remote";
  file?: {
    count?: number;
    totalBytes?: number;
    private?: boolean;
  };
  networkOnline?: boolean;
  privacy?: {
    allowRemoteUpload?: boolean;
    remoteConsent?: boolean;
    localOnly?: boolean;
  };
  entitlements?: {
    allowRemote?: boolean;
    plan?: string;
  };
  infrastructure?: {
    nodeAvailable?: boolean;
    cloudflareWorkerAvailable?: boolean;
    remoteJobsAvailable?: boolean;
    remoteComputeAvailable?: boolean;
  };
  estimatedLocalMemoryBytes?: number;
};

export type RouteDecision = {
  target: ExecutionTarget | null;
  blocked?:
    | "CAPABILITY_REQUIRED"
    | "LOCAL_INSUFFICIENT"
    | "REMOTE_CONSENT_REQUIRED"
    | "PRIVACY_LOCAL_ONLY"
    | "OFFLINE"
    | "REMOTE_UNAVAILABLE"
    | "ENTITLEMENT_REQUIRED"
    | "UNSUPPORTED_RUNTIME";
  explanation: string;
  reasonCodes: string[];
  requiresUserConfirmation: boolean;
};

export type LocalMemoryBudget = {
  /** A conservative local file limit when a device reports memory constraints. */
  maxLocalFileBytes: number;
  /** Maximum concurrent heavy tasks for the device. */
  concurrency: number;
};

export function recommendedConcurrency(capabilities: DeviceCapabilities) {
  if (capabilities.lowPower) return 1;
  return Math.max(
    1,
    Math.min(4, Math.floor(capabilities.hardwareConcurrency / 2)),
  );
}

export function localMemoryBudget(
  capabilities: DeviceCapabilities,
): LocalMemoryBudget {
  const cores = capabilities.hardwareConcurrency;
  const memoryGb = capabilities.deviceMemoryGb;
  if (capabilities.lowPower)
    return { maxLocalFileBytes: 4 * 1024 * 1024, concurrency: 1 };
  if (memoryGb !== undefined && memoryGb <= 2)
    return { maxLocalFileBytes: 4 * 1024 * 1024, concurrency: 1 };
  if (memoryGb !== undefined && memoryGb <= 4)
    return { maxLocalFileBytes: 16 * 1024 * 1024, concurrency: 1 };
  if (cores <= 4)
    return { maxLocalFileBytes: 32 * 1024 * 1024, concurrency: 2 };
  return { maxLocalFileBytes: 64 * 1024 * 1024, concurrency: 2 };
}

function missingCapabilities(
  caps: DeviceCapabilities,
  required: RequiredCapability[] = [],
) {
  const missing: RequiredCapability[] = [];
  for (const item of required) {
    if (item === "beacon") continue;
    const available =
      item === "sharedArrayBuffer"
        ? caps.sharedArrayBuffer && caps.crossOriginIsolated
        : (caps as unknown as Record<string, boolean>)[item];
    if (!available) missing.push(item);
  }
  return missing;
}

function canUseRemote(request: ExecutionRequest): {
  allowed: boolean;
  blocked?: RouteDecision["blocked"];
  reason: string;
} {
  if (request.privacy?.localOnly)
    return {
      allowed: false,
      blocked: "PRIVACY_LOCAL_ONLY",
      reason: "This tool is local-only, so remote processing is not offered.",
    };
  if (request.networkOnline === false)
    return {
      allowed: false,
      blocked: "OFFLINE",
      reason: "You appear to be offline; remote processing is unavailable.",
    };
  const consented =
    request.privacy?.allowRemoteUpload === true &&
    request.privacy?.remoteConsent === true;
  if (!consented)
    return {
      allowed: false,
      blocked: "REMOTE_CONSENT_REQUIRED",
      reason:
        "Local processing is not feasible for this input. Utilora will not upload your file without your explicit consent to remote processing.",
    };
  if (request.entitlements?.allowRemote === false)
    return {
      allowed: false,
      blocked: "ENTITLEMENT_REQUIRED",
      reason: "This account or plan does not include remote processing.",
    };
  const infra = request.infrastructure ?? {};
  if (!infra.remoteJobsAvailable && !infra.remoteComputeAvailable)
    return {
      allowed: false,
      blocked: "REMOTE_UNAVAILABLE",
      reason:
        "Remote processing infrastructure is not available on this deployment.",
    };
  return { allowed: true, reason: "Remote processing is authorized." };
}

/**
 * Local-first execution router. It never silently switches to remote
 * processing when local execution fails or is infeasible: remote use requires
 * explicit privacy/consent flags and available infrastructure.
 */
export function routeExecution(
  request: ExecutionRequest,
  capabilities: DeviceCapabilities = detectCapabilities(),
): RouteDecision {
  const runtime =
    request.runtime === "auto" ? capabilities.runtime : request.runtime;
  const reasons: string[] = [];

  if (runtime === "native")
    return {
      target: "native",
      explanation:
        "Native mobile adapters are deferred; no native target is used.",
      reasonCodes: ["NATIVE_DEFERRED"],
      requiresUserConfirmation: false,
    };

  if (runtime === "node")
    return {
      target: "node",
      explanation: "Runs locally in the Node.js runtime.",
      reasonCodes: ["NODE_LOCAL"],
      requiresUserConfirmation: false,
    };

  if (runtime === "worker") {
    if (request.complexity === "heavy" || request.engine === "remote") {
      const remote = canUseRemote(request);
      if (remote.allowed)
        return {
          target: "remote-compute",
          explanation:
            "The workload is too heavy for the Cloudflare Worker request path; an isolated remote compute job is allowed.",
          reasonCodes: ["HEAVY_REMOTE_COMPUTE"],
          requiresUserConfirmation: true,
        };
      return {
        target: null,
        blocked: remote.blocked ?? "LOCAL_INSUFFICIENT",
        explanation: remote.reason,
        reasonCodes: ["WORKER_HEAVY_BLOCKED"],
        requiresUserConfirmation: false,
      };
    }
    return {
      target: "cloudflare-worker",
      explanation: "Runs synchronously in the Cloudflare Worker backend.",
      reasonCodes: ["CLOUDFLARE_WORKER"],
      requiresUserConfirmation: false,
    };
  }

  if (runtime !== "browser") {
    return {
      target: null,
      blocked: "UNSUPPORTED_RUNTIME",
      explanation: "No execution environment is available for this request.",
      reasonCodes: ["UNKNOWN_RUNTIME"],
      requiresUserConfirmation: false,
    };
  }

  const missing = missingCapabilities(capabilities, request.requires);
  if (missing.length > 0) {
    // Required browser capabilities are unavailable. Only remote is possible
    // and only with explicit consent; never silently upload.
    const remote = canUseRemote(request);
    const explanation = remote.allowed
      ? `This browser lacks ${missing.join(", ")}. Remote processing is authorized and available.`
      : `This browser lacks required capabilities: ${missing.join(", ")}. ${remote.reason}`;
    return remote.allowed
      ? {
          target: "remote-compute",
          explanation,
          reasonCodes: ["MISSING_CAPABILITIES", ...missing],
          requiresUserConfirmation: true,
        }
      : {
          target: null,
          blocked: blockedForMissingCapability(remote),
          explanation,
          reasonCodes: ["MISSING_CAPABILITIES", ...missing],
          requiresUserConfirmation: false,
        };
  }

  const heavy = request.complexity === "heavy";
  const medium = request.complexity === "medium";
  const fileCount = request.file?.count ?? 0;
  const prefersWorker =
    request.prefers?.worker ||
    request.engine === "worker" ||
    heavy ||
    medium ||
    fileCount > 1 ||
    (request.file?.totalBytes ?? 0) > 2 * 1024 * 1024;

  if (request.engine === "wasm" || request.prefers?.wasm) {
    if (capabilities.wasm) {
      reasons.push("WASM_AVAILABLE");
      if (request.prefers?.threads) {
        reasons.push(
          capabilities.wasmThreads
            ? "THREADS_AVAILABLE"
            : "THREADS_FALLBACK_SINGLE",
        );
      }
      return {
        target: capabilities.workers ? "web-worker" : "wasm",
        explanation: capabilities.workers
          ? "Runs locally in a Web Worker using WebAssembly."
          : "Runs locally using single-threaded WebAssembly.",
        reasonCodes: ["LOCAL_WASM", ...reasons],
        requiresUserConfirmation: false,
      };
    }
    const remote = canUseRemote(request);
    return remote.allowed
      ? {
          target: "remote-compute",
          explanation:
            "WebAssembly is unavailable; authorized remote processing is available.",
          reasonCodes: ["NO_WASM", "REMOTE_AUTHORIZED"],
          requiresUserConfirmation: true,
        }
      : {
          target: null,
          blocked: blockedForMissingCapability(remote),
          explanation: `WebAssembly is not available in this browser. ${remote.reason}`,
          reasonCodes: ["NO_WASM"],
          requiresUserConfirmation: false,
        };
  }

  if (request.engine === "browser-native" || request.prefers?.nativeApi) {
    if (requiresNativeCapabilities(request, capabilities)) {
      return {
        target: "browser-native",
        explanation: "Uses browser-native APIs locally on this device.",
        reasonCodes: ["BROWSER_NATIVE_LOCAL"],
        requiresUserConfirmation: false,
      };
    }
    reasons.push("NATIVE_FALLBACK");
  }

  if (prefersWorker) {
    if (capabilities.workers) {
      return {
        target: "web-worker",
        explanation:
          "Runs locally in a Web Worker so the interface stays responsive.",
        reasonCodes: ["LOCAL_WORKER"],
        requiresUserConfirmation: false,
      };
    }
    if (heavy || request.prefers?.worker || request.engine === "worker") {
      const remote = canUseRemote(request);
      return remote.allowed
        ? {
            target: "remote-compute",
            explanation:
              "Web Workers are unavailable for this heavy task; authorized remote processing is available.",
            reasonCodes: ["NO_WORKER", "REMOTE_AUTHORIZED"],
            requiresUserConfirmation: true,
          }
        : {
            target: null,
            blocked: blockedForMissingCapability(remote),
            explanation: `Web Workers are not available for this task. ${remote.reason}`,
            reasonCodes: ["NO_WORKER"],
            requiresUserConfirmation: false,
          };
    }
    reasons.push("MAIN_THREAD_FALLBACK");
  }

  return {
    target: "main-thread",
    explanation: medium
      ? "Lightweight enough to run locally on the main thread."
      : "Runs locally on the main thread.",
    reasonCodes: ["LOCAL_MAIN_THREAD", ...reasons],
    requiresUserConfirmation: false,
  };
}

function blockedForMissingCapability(
  remote: ReturnType<typeof canUseRemote>,
): RouteDecision["blocked"] {
  return remote.blocked === "REMOTE_CONSENT_REQUIRED"
    ? "CAPABILITY_REQUIRED"
    : (remote.blocked ?? "CAPABILITY_REQUIRED");
}

function requiresNativeCapabilities(
  request: ExecutionRequest,
  caps: DeviceCapabilities,
) {
  const required = request.requires ?? [];
  return required.every((item) =>
    item === "beacon"
      ? false
      : item === "sharedArrayBuffer"
        ? caps.sharedArrayBuffer && caps.crossOriginIsolated
        : (caps as unknown as Record<string, boolean>)[item],
  );
}

/** Human-readable privacy label for a routing decision. */
export function processingLocationLabel(
  target: ExecutionTarget | null,
):
  | "Local device"
  | "Utilora infrastructure"
  | "External service"
  | "Unavailable" {
  if (!target) return "Unavailable";
  return [
    "main-thread",
    "web-worker",
    "wasm",
    "browser-native",
    "node",
    "native",
  ].includes(target)
    ? "Local device"
    : "Utilora infrastructure";
}
