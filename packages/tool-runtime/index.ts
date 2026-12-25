import type {
  Environment,
  ExecutionContext,
  ToolDefinition,
} from "@utilora/tool-registry";

let registryPromise: Promise<typeof import("@utilora/tool-registry")> | null =
  null;

function loadRegistry() {
  registryPromise ??= import("@utilora/tool-registry");
  return registryPromise;
}

/**
 * Warm the lazy registry chunk after a tool page is interactive so visited
 * tools remain executable offline through the service worker cache. This does
 * not block initial render or add the registry to the initial HTML scripts.
 */
export async function preloadRegistry() {
  await loadRegistry();
}

/** Existing UI-facing coarse states (kept for backward compatibility). */
export type ExecutionState =
  | "validating"
  | "preparing"
  | "processing"
  | "completed"
  | "failed"
  | "cancelled"
  | "timed-out";

/** Full execution lifecycle, including queued/finalizing and parked states. */
export type LifecycleState =
  | "idle"
  | "validating"
  | "preparing"
  | "queued"
  | "processing"
  | "finalizing"
  | "completed"
  | "failed"
  | "cancelled"
  | "timed-out"
  | "interrupted"
  | "awaiting-permission"
  | "awaiting-input";

export type ExecutionErrorCode =
  | "UNAVAILABLE"
  | "CANCELLED"
  | "TIMEOUT"
  | "INPUT_LIMIT"
  | "OUTPUT_LIMIT"
  | "INVALID_INPUT"
  | "INVALID_RESULT"
  | "EXECUTION_FAILED"
  | "FILE_UNAVAILABLE"
  | "INTERRUPTED"
  | "PERMISSION_REQUIRED"
  | "INPUT_REQUIRED"
  | (string & {});

export type ExecutionError = {
  code: ExecutionErrorCode;
  message: string;
  retryable?: boolean;
  details?: Record<string, unknown>;
};

export type Result =
  | {
      id: string;
      toolId: string;
      state: "completed";
      output: unknown;
      durationMs: number;
      startedAt: number;
      finishedAt: number;
      attempts: number;
      progressReported: boolean;
    }
  | {
      id: string;
      toolId: string;
      state: "failed" | "cancelled" | "timed-out" | "interrupted";
      error: ExecutionError;
      durationMs: number;
      startedAt: number;
      finishedAt: number;
      attempts: number;
      progressReported: boolean;
    };

export type ExecutionEvent =
  | {
      type: "lifecycle";
      executionId: string;
      toolId: string;
      state: LifecycleState;
      at: number;
    }
  | {
      type: "progress";
      executionId: string;
      toolId: string;
      value: number;
      at: number;
    }
  | {
      type: "stage";
      executionId: string;
      toolId: string;
      stage: string;
      at: number;
    }
  | {
      type: "retry";
      executionId: string;
      toolId: string;
      attempt: number;
      at: number;
    }
  | {
      type: "final";
      executionId: string;
      toolId: string;
      state: LifecycleState;
      durationMs: number;
      at: number;
    };

export type StoredFileResult = {
  fileId: string;
  name: string;
  mime: string;
  size: number;
  format?: string;
};

export type ExecutionFiles = {
  readFile?(fileId: string): Promise<Uint8Array>;
  writeFile?(
    bytes: Uint8Array,
    meta: { name: string; mime?: string },
  ): Promise<StoredFileResult>;
  /** When true, tools should emit fileId references instead of byte arrays. */
  preferReferences?: boolean;
};

export interface Options {
  environment: Environment;
  randomUUID: () => string;
  signal?: AbortSignal;
  onState?: (state: ExecutionState) => void;
  onProgress?: (value: number) => void;
  /** Full lifecycle callback including queued/finalizing/terminal states. */
  onLifecycle?: (state: LifecycleState) => void;
  /** Progress detail callback; values are only emitted when reported by the tool. */
  onProgressDetail?: (progress: {
    value?: number;
    stage?: string;
    message?: string;
  }) => void;
  onEvent?: (event: ExecutionEvent) => void;
  /** Structured file resolver/writer for file-processing tools. */
  files?: ExecutionFiles;
  timeoutMs?: number;
  maxInputBytes?: number;
  maxOutputBytes?: number;
  /** Number of safe retries for pure tools on retryable failures. */
  retries?: number;
  observer?: ExecutionObserver;
}

const encoder = new TextEncoder();

/** Estimate serialized byte size without allocating huge JSON strings for binary arrays. */
export function measureSerializedBytes(value: unknown, depth = 0): number {
  if (depth > 32) return 64;
  if (value === null || value === undefined) return 4;
  if (typeof value === "string") {
    // UTF-8 length; most strings are text inputs.
    return encoder.encode(value).length + 2;
  }
  if (typeof value === "number" || typeof value === "boolean") return 8;
  if (typeof value === "bigint") return String(value).length;
  if (value instanceof Uint8Array) return value.byteLength + 16;
  if (value instanceof ArrayBuffer) return value.byteLength + 16;
  if (Array.isArray(value)) {
    if (
      value.length > 256 &&
      typeof value[0] === "number" &&
      typeof value[value.length - 1] === "number"
    ) {
      // Legacy byte arrays serialize as up to 4 chars per byte plus commas.
      return value.length * 4 + 2;
    }
    let total = 2;
    for (let i = 0; i < value.length; i++) {
      const item = value[i];
      if (
        item === null ||
        typeof item === "number" ||
        typeof item === "boolean"
      )
        total += 5;
      else total += measureSerializedBytes(item, depth + 1) + 1;
      if (total > 512 * 1024 * 1024) return total;
    }
    return total;
  }
  if (typeof value === "object") {
    let total = 2;
    for (const [key, item] of Object.entries(
      value as Record<string, unknown>,
    )) {
      total += key.length + 4;
      if (item !== undefined) total += measureSerializedBytes(item, depth + 1);
    }
    return total;
  }
  return 8;
}

function normalizeProgress(value: number) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof Error && error.message && error.message.length <= 240)
    return error.message;
  return fallback;
}

function errorCode(error: unknown): string | undefined {
  if (typeof error === "object" && error !== null && "code" in error) {
    const code = (error as { code?: unknown }).code;
    if (typeof code === "string" && /^[A-Z][A-Z0-9_]{1,64}$/.test(code))
      return code;
  }
  return undefined;
}

function isRetryable(error: unknown) {
  if (typeof error === "object" && error !== null && "retryable" in error)
    return (error as { retryable?: unknown }).retryable === true;
  return false;
}

export type ExecutionRecord = {
  id: string;
  toolId: string;
  environment: Environment;
  state: Result["state"];
  startedAt: number;
  finishedAt: number;
  durationMs: number;
  attempts: number;
  errorCode?: string;
  progressReported: boolean;
};

export type ExecutionMetrics = {
  total: number;
  completed: number;
  failed: number;
  cancelled: number;
  timedOut: number;
  interrupted: number;
  totalDurationMs: number;
  byTool: Record<
    string,
    {
      total: number;
      completed: number;
      failed: number;
      totalDurationMs: number;
    }
  >;
};

/** Bounded, payload-free execution history and metrics collector. */
export class ExecutionObserver {
  private records: ExecutionRecord[] = [];
  private maxRecords: number;
  constructor(maxRecords = 200) {
    this.maxRecords = maxRecords;
  }

  add(record: ExecutionRecord) {
    this.records.unshift(record);
    if (this.records.length > this.maxRecords)
      this.records.length = this.maxRecords;
  }

  history(): readonly ExecutionRecord[] {
    return this.records;
  }

  clear() {
    this.records = [];
  }

  metrics(): ExecutionMetrics {
    const metrics: ExecutionMetrics = {
      total: 0,
      completed: 0,
      failed: 0,
      cancelled: 0,
      timedOut: 0,
      interrupted: 0,
      totalDurationMs: 0,
      byTool: {},
    };
    for (const record of this.records) {
      metrics.total += 1;
      metrics.totalDurationMs += record.durationMs;
      if (record.state === "completed") metrics.completed += 1;
      else if (record.state === "failed") metrics.failed += 1;
      else if (record.state === "cancelled") metrics.cancelled += 1;
      else if (record.state === "timed-out") metrics.timedOut += 1;
      else if (record.state === "interrupted") metrics.interrupted += 1;
      const tool = (metrics.byTool[record.toolId] ??= {
        total: 0,
        completed: 0,
        failed: 0,
        totalDurationMs: 0,
      });
      tool.total += 1;
      if (record.state === "completed") tool.completed += 1;
      else if (record.state === "failed") tool.failed += 1;
      tool.totalDurationMs += record.durationMs;
    }
    return metrics;
  }
}

/**
 * Execute a registry tool with schema validation, lifecycle events, progress,
 * cooperative cancellation, timeout, output validation and optional safe retry.
 */
export async function execute(
  id: string,
  input: unknown,
  options: Options,
): Promise<Result> {
  const executionId = options.randomUUID();
  const startedAt = Date.now();
  const start = performance.now();
  // Keep the full canonical registry (schemas, fixtures, tool executors) in a
  // lazy chunk for browser bundles; it loads on first execution.
  const registryModule = await loadRegistry();
  const tool = registryModule.getTool(id) as ToolDefinition | undefined;
  let lifecycle: LifecycleState = "idle";
  let progressReported = false;
  let attempts = 0;

  const duration = () => Math.max(0, Math.round(performance.now() - start));
  const emitLifecycle = (state: LifecycleState) => {
    lifecycle = state;
    options.onLifecycle?.(state);
    options.onEvent?.({
      type: "lifecycle",
      executionId,
      toolId: id,
      state,
      at: Date.now(),
    });
  };

  const finish = (
    state: Result["state"],
    extra: { output?: unknown; error?: ExecutionError },
  ): Result => {
    const finishedAt = Date.now();
    const durationMs = duration();
    emitLifecycle(state);
    options.onEvent?.({
      type: "final",
      executionId,
      toolId: id,
      state,
      durationMs,
      at: finishedAt,
    });
    options.observer?.add({
      id: executionId,
      toolId: id,
      environment: options.environment,
      state,
      startedAt,
      finishedAt,
      durationMs,
      attempts,
      errorCode: extra.error?.code,
      progressReported,
    });
    if (state === "completed") {
      return {
        id: executionId,
        toolId: id,
        state,
        output: extra.output,
        durationMs,
        startedAt,
        finishedAt,
        attempts: Math.max(1, attempts),
        progressReported,
      };
    }
    return {
      id: executionId,
      toolId: id,
      state: state as Exclude<Result["state"], "completed">,
      error: extra.error ?? {
        code: "EXECUTION_FAILED",
        message: "The tool could not process the input.",
      },
      durationMs,
      startedAt,
      finishedAt,
      attempts,
      progressReported,
    };
  };

  if (!tool || !tool.environments.includes(options.environment))
    return finish("failed", {
      error: {
        code: "UNAVAILABLE",
        message: "Tool unavailable in this environment.",
      },
    });

  const maxInput = options.maxInputBytes ?? tool.maxInputBytes;
  const maxOutput = options.maxOutputBytes ?? tool.maxOutputBytes;
  const maxDuration = options.timeoutMs ?? tool.timeoutMs;
  const controller = new AbortController();
  let timeout: ReturnType<typeof setTimeout> | undefined;
  const onAbort = () => {
    if (!controller.signal.aborted)
      controller.abort(options.signal?.reason ?? "cancelled");
  };
  options.signal?.addEventListener("abort", onAbort, { once: true });
  if (options.signal?.aborted) onAbort();

  const failAborted = () => {
    const reason = controller.signal.reason;
    if (reason === "timeout")
      return finish("timed-out", {
        error: {
          code: "TIMEOUT",
          message: "Execution timed out.",
          retryable: true,
        },
      });
    if (reason === "interrupted")
      return finish("interrupted", {
        error: {
          code: "INTERRUPTED",
          message: "Execution was interrupted.",
          retryable: true,
        },
      });
    return finish("cancelled", {
      error: { code: "CANCELLED", message: "Execution cancelled." },
    });
  };

  try {
    emitLifecycle("validating");
    options.onState?.("validating");
    if (controller.signal.aborted) return failAborted();
    if (measureSerializedBytes(input) > maxInput)
      return finish("failed", {
        error: {
          code: "INPUT_LIMIT",
          message: "Input exceeds the supported size.",
        },
      });
    const parsed = tool.input.safeParse(input);
    if (!parsed.success)
      return finish("failed", {
        error: {
          code: "INVALID_INPUT",
          message: "Input does not satisfy the tool schema.",
        },
      });

    emitLifecycle("preparing");
    options.onState?.("preparing");
    emitLifecycle("queued");
    if (controller.signal.aborted) return failAborted();

    const maxRetries =
      options.retries && tool.sideEffects === "pure"
        ? Math.max(0, Math.min(3, Math.floor(options.retries)))
        : 0;

    const runAttempt = async (): Promise<unknown> => {
      attempts += 1;
      const ctx: ExecutionContext = {
        randomUUID: options.randomUUID,
        signal: controller.signal,
        progress: (value) => {
          const normalized = normalizeProgress(value);
          progressReported = true;
          options.onProgress?.(normalized);
          options.onProgressDetail?.({ value: normalized });
          options.onEvent?.({
            type: "progress",
            executionId,
            toolId: id,
            value: normalized,
            at: Date.now(),
          });
        },
        environment: options.environment,
        files: options.files,
      };
      const aborted = new Promise<never>((_, reject) => {
        if (controller.signal.aborted) {
          reject(new Error("Execution aborted"));
          return;
        }
        controller.signal.addEventListener(
          "abort",
          () => reject(new Error("Execution aborted")),
          { once: true },
        );
      });
      // Prevent unhandled rejection if the tool resolves before abort.
      aborted.catch(() => undefined);
      return await Promise.race([
        Promise.resolve().then(() => tool.execute(parsed.data, ctx)),
        aborted,
      ]);
    };

    timeout = setTimeout(() => controller.abort("timeout"), maxDuration);
    let raw: unknown;
    let lastError: unknown;
    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      if (controller.signal.aborted) return failAborted();
      emitLifecycle("processing");
      options.onState?.("processing");
      try {
        raw = await runAttempt();
        lastError = undefined;
        break;
      } catch (error) {
        lastError = error;
        if (controller.signal.aborted) return failAborted();
        if (attempt < maxRetries && isRetryable(error)) {
          emitLifecycle("queued");
          options.onEvent?.({
            type: "retry",
            executionId,
            toolId: id,
            attempt: attempt + 1,
            at: Date.now(),
          });
          continue;
        }
        break;
      }
    }
    if (lastError !== undefined) {
      return finish("failed", {
        error: {
          code: errorCode(lastError) ?? "EXECUTION_FAILED",
          message: errorMessage(
            lastError,
            "The tool could not process the input. Check the values and format.",
          ),
          retryable: isRetryable(lastError),
        },
      });
    }
    if (controller.signal.aborted) return failAborted();
    if (duration() > maxDuration)
      return finish("timed-out", {
        error: {
          code: "TIMEOUT",
          message: "Execution timed out.",
          retryable: true,
        },
      });
    emitLifecycle("finalizing");
    const output = tool.output.safeParse(raw);
    if (!output.success)
      return finish("failed", {
        error: {
          code: "INVALID_RESULT",
          message: "Tool could not produce a valid result.",
        },
      });
    if (measureSerializedBytes(output.data) > maxOutput)
      return finish("failed", {
        error: {
          code: "OUTPUT_LIMIT",
          message: "Result exceeds supported size.",
        },
      });
    return finish("completed", { output: output.data });
  } catch (error) {
    if (controller.signal.aborted) return failAborted();
    return finish("failed", {
      error: {
        code: errorCode(error) ?? "EXECUTION_FAILED",
        message: errorMessage(
          error,
          "The tool could not process the input. Check the values and format.",
        ),
      },
    });
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", onAbort);
    void lifecycle;
  }
}

/** Create a runtime facade with shared payload-free observer and metrics. */
export function createRuntime(options: { maxHistory?: number } = {}) {
  const observer = new ExecutionObserver(options.maxHistory ?? 200);
  return {
    observer,
    execute(id: string, input: unknown, runOptions: Omit<Options, "observer">) {
      return execute(id, input, { ...runOptions, observer });
    },
    history: () => observer.history(),
    metrics: () => observer.metrics(),
    clearHistory: () => observer.clear(),
  };
}
