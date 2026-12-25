export type WorkerProgress = {
  value?: number;
  stage?: string;
  message?: string;
  indeterminate?: boolean;
};

export type WorkerRequest =
  | { type: "init"; version?: string }
  | {
      type: "task";
      taskId: string;
      payload: unknown;
      transfer?: Transferable[];
      timeoutMs?: number;
    }
  | { type: "cancel"; taskId: string }
  | { type: "ping"; id: string }
  | { type: "shutdown" };

export type WorkerErrorPayload = {
  code: string;
  message: string;
  retryable?: boolean;
};

export type WorkerResponse =
  | { type: "ready"; version?: string }
  | { type: "progress"; taskId: string; progress: WorkerProgress }
  | { type: "result"; taskId: string; output: unknown }
  | { type: "error"; taskId: string; error: WorkerErrorPayload }
  | { type: "cancelled"; taskId: string }
  | { type: "pong"; id: string }
  | { type: "shutdown-complete" };

export interface WorkerLike {
  postMessage(message: unknown, transfer?: Transferable[]): void;
  addEventListener(
    type: "message",
    listener: (event: { data: unknown }) => void,
  ): void;
  addEventListener(type: "error", listener: (event: unknown) => void): void;
  addEventListener(
    type: "messageerror",
    listener: (event: unknown) => void,
  ): void;
  removeEventListener(
    type: "message",
    listener: (event: { data: unknown }) => void,
  ): void;
  removeEventListener(type: "error", listener: (event: unknown) => void): void;
  removeEventListener(
    type: "messageerror",
    listener: (event: unknown) => void,
  ): void;
  terminate(): void;
}

export class WorkerTaskError extends Error {
  code: string;
  retryable?: boolean;
  constructor(code: string, message: string, retryable?: boolean) {
    super(message);
    this.name = "WorkerTaskError";
    this.code = code;
    this.retryable = retryable;
  }
}

export type WorkerPoolOptions = {
  createWorker?: () => WorkerLike;
  /** Inline fallback used when workers are unavailable or cannot be created. */
  inlineFallback?: (
    payload: unknown,
    context: {
      signal: AbortSignal;
      progress: (progress: WorkerProgress) => void;
    },
  ) => Promise<unknown> | unknown;
  maxConcurrency?: number;
  maxQueue?: number;
  idleTimeoutMs?: number;
  hardwareConcurrency?: number;
  lowPower?: boolean;
  taskTimeoutMs?: number;
};

export type WorkerPoolStats = {
  workers: number;
  active: number;
  queued: number;
  idle: number;
  completed: number;
  failed: number;
  cancelled: number;
  fallbackRuns: number;
};

type PendingTask = {
  id: string;
  payload: unknown;
  transfer?: Transferable[];
  timeoutMs?: number;
  signal?: AbortSignal;
  onProgress?: (progress: WorkerProgress) => void;
  resolve: (value: unknown) => void;
  reject: (error: unknown) => void;
  state: "queued" | "running" | "settled";
  slot?: WorkerSlot;
  abortListener?: () => void;
  timeout?: ReturnType<typeof setTimeout>;
  inlineController?: AbortController;
};

type WorkerSlot = {
  worker: WorkerLike;
  task: PendingTask | null;
  crashed: boolean;
  idleTimer?: ReturnType<typeof setTimeout>;
  listeners: {
    message: (event: { data: unknown }) => void;
    error: (event: unknown) => void;
    messageerror: (event: unknown) => void;
  };
};

function defaultConcurrency(options: WorkerPoolOptions) {
  if (options.maxConcurrency) return Math.max(1, options.maxConcurrency);
  if (options.lowPower) return 1;
  const cores = options.hardwareConcurrency ?? 4;
  return Math.max(1, Math.min(3, Math.floor(cores / 2)));
}

function unrefTimer(timer: ReturnType<typeof setTimeout>) {
  const unref = (timer as { unref?: () => void }).unref;
  if (typeof unref === "function") unref.call(timer);
}

/**
 * Typed Web Worker pool with bounded concurrency, task queue, per-task
 * cancellation/timeouts, transferables, crash recovery and inline fallback.
 */
export class WorkerPool {
  private slots: WorkerSlot[] = [];
  private queue: PendingTask[] = [];
  private active = 0;
  private closed = false;
  private counter = 0;
  private completed = 0;
  private failed = 0;
  private cancelled = 0;
  private fallbackRuns = 0;
  private readonly maxConcurrency: number;
  private readonly maxQueue: number;
  private readonly idleTimeoutMs: number;
  private options: WorkerPoolOptions;

  constructor(options: WorkerPoolOptions = {}) {
    this.options = options;
    this.maxConcurrency = defaultConcurrency(options);
    this.maxQueue = options.maxQueue ?? 100;
    this.idleTimeoutMs = options.idleTimeoutMs ?? 30_000;
  }

  /** Spawn an idle worker ahead of the first task so module loading can finish. */
  warm(): boolean {
    if (this.closed) return false;
    if (this.slots.some((slot) => !slot.crashed && !slot.task)) return true;
    const slot = this.spawnWorker();
    if (slot) this.scheduleIdle(slot);
    return Boolean(slot);
  }

  stats(): WorkerPoolStats {
    return {
      workers: this.slots.length,
      active: this.active,
      queued: this.queue.length,
      idle: this.slots.filter((slot) => !slot.task && !slot.crashed).length,
      completed: this.completed,
      failed: this.failed,
      cancelled: this.cancelled,
      fallbackRuns: this.fallbackRuns,
    };
  }

  run<T = unknown>(
    payload: unknown,
    options: {
      transfer?: Transferable[];
      signal?: AbortSignal;
      onProgress?: (progress: WorkerProgress) => void;
      timeoutMs?: number;
    } = {},
  ): Promise<T> {
    if (this.closed)
      return Promise.reject(
        new WorkerTaskError("POOL_CLOSED", "Worker pool is closed."),
      );
    if (options.signal?.aborted)
      return Promise.reject(
        new WorkerTaskError("CANCELLED", "Task cancelled before start."),
      );
    if (this.queue.length >= this.maxQueue)
      return Promise.reject(
        new WorkerTaskError("QUEUE_FULL", "Worker task queue is full."),
      );
    return new Promise<T>((resolve, reject) => {
      const task: PendingTask = {
        id: `task_${++this.counter}_${Math.random().toString(36).slice(2, 8)}`,
        payload,
        transfer: options.transfer,
        timeoutMs: options.timeoutMs ?? this.options.taskTimeoutMs,
        signal: options.signal,
        onProgress: options.onProgress,
        resolve: resolve as (value: unknown) => void,
        reject,
        state: "queued",
      };
      if (options.signal) {
        task.abortListener = () => this.cancelTask(task, "Task cancelled.");
        options.signal.addEventListener("abort", task.abortListener, {
          once: true,
        });
      }
      this.queue.push(task);
      this.pump();
    });
  }

  private cleanupTask(task: PendingTask) {
    if (task.abortListener && task.signal)
      task.signal.removeEventListener("abort", task.abortListener);
    if (task.timeout) clearTimeout(task.timeout);
  }

  private settleReject(task: PendingTask, error: unknown) {
    if (task.state === "settled") return;
    task.state = "settled";
    this.cleanupTask(task);
    task.reject(error);
  }

  private settleResolve(task: PendingTask, value: unknown) {
    if (task.state === "settled") return;
    task.state = "settled";
    this.cleanupTask(task);
    task.resolve(value);
  }

  private cancelTask(task: PendingTask, message = "Task cancelled.") {
    if (task.state === "settled") return;
    if (task.state === "queued") {
      const index = this.queue.indexOf(task);
      if (index >= 0) this.queue.splice(index, 1);
      this.cancelled += 1;
      this.failed += 0;
      this.settleReject(task, new WorkerTaskError("CANCELLED", message));
      return;
    }
    if (task.inlineController) {
      task.inlineController.abort();
      this.cancelled += 1;
      this.active = Math.max(0, this.active - 1);
      this.settleReject(task, new WorkerTaskError("CANCELLED", message));
      this.pump();
      return;
    }
    const slot = task.slot;
    if (slot) {
      try {
        slot.worker.postMessage({ type: "cancel", taskId: task.id });
      } catch {
        // Ignore postMessage failures during cancellation.
      }
    }
    this.cancelled += 1;
    this.releaseSlot(slot, task);
    this.settleReject(task, new WorkerTaskError("CANCELLED", message));
    this.pump();
  }

  private releaseSlot(slot: WorkerSlot | undefined, task: PendingTask) {
    if (slot && slot.task === task) {
      slot.task = null;
      this.active = Math.max(0, this.active - 1);
      this.scheduleIdle(slot);
    }
  }

  private scheduleIdle(slot: WorkerSlot) {
    if (slot.idleTimer) clearTimeout(slot.idleTimer);
    slot.idleTimer = setTimeout(() => {
      if (slot.task || slot.crashed) return;
      // Keep at most concurrency-1 idle workers around for reuse.
      const idle = this.slots.filter((item) => !item.task && !item.crashed);
      if (idle.length > 1 || this.queue.length === 0) {
        this.terminateSlot(slot, false);
      }
    }, this.idleTimeoutMs);
    unrefTimer(slot.idleTimer);
  }

  private terminateSlot(slot: WorkerSlot, crashed: boolean) {
    if (slot.idleTimer) clearTimeout(slot.idleTimer);
    slot.crashed = crashed;
    try {
      slot.worker.removeEventListener("message", slot.listeners.message);
      slot.worker.removeEventListener("error", slot.listeners.error);
      slot.worker.removeEventListener(
        "messageerror",
        slot.listeners.messageerror,
      );
      slot.worker.terminate();
    } catch {
      // Ignore termination errors.
    }
    const index = this.slots.indexOf(slot);
    if (index >= 0) this.slots.splice(index, 1);
  }

  private spawnWorker(): WorkerSlot | null {
    if (!this.options.createWorker) return null;
    let worker: WorkerLike;
    try {
      worker = this.options.createWorker();
    } catch {
      return null;
    }
    const slot: WorkerSlot = {
      worker,
      task: null,
      crashed: false,
      listeners: {
        message: () => undefined,
        error: () => undefined,
        messageerror: () => undefined,
      },
    };
    slot.listeners.message = (event) => this.onMessage(slot, event.data);
    slot.listeners.error = () =>
      this.onCrash(
        slot,
        new WorkerTaskError("WORKER_CRASHED", "The processing worker crashed."),
      );
    slot.listeners.messageerror = () =>
      this.onCrash(
        slot,
        new WorkerTaskError(
          "WORKER_MESSAGE_ERROR",
          "The processing worker sent an unreadable message.",
        ),
      );
    worker.addEventListener("message", slot.listeners.message);
    worker.addEventListener("error", slot.listeners.error);
    worker.addEventListener("messageerror", slot.listeners.messageerror);
    this.slots.push(slot);
    return slot;
  }

  private onCrash(slot: WorkerSlot, error: WorkerTaskError) {
    if (slot.crashed) return;
    const task = slot.task;
    this.terminateSlot(slot, true);
    if (task) {
      this.active = Math.max(0, this.active - 1);
      this.failed += 1;
      this.settleReject(task, error);
    }
    this.pump();
  }

  private onMessage(slot: WorkerSlot, data: unknown) {
    if (!data || typeof data !== "object") return;
    const message = data as WorkerResponse;
    if (message.type === "ready") return;
    if (message.type === "pong") return;
    if (message.type === "progress") {
      const task = slot.task;
      if (task && task.id === message.taskId && task.state === "running")
        task.onProgress?.(message.progress);
      return;
    }
    const task = slot.task;
    if (!task) return;
    if (message.type === "result" && message.taskId === task.id) {
      this.completed += 1;
      this.releaseSlot(slot, task);
      this.settleResolve(task, message.output);
      this.pump();
    } else if (message.type === "error" && message.taskId === task.id) {
      this.failed += 1;
      this.releaseSlot(slot, task);
      this.settleReject(
        task,
        new WorkerTaskError(
          message.error.code,
          message.error.message,
          message.error.retryable,
        ),
      );
      this.pump();
    } else if (message.type === "cancelled" && message.taskId === task.id) {
      this.cancelled += 1;
      this.releaseSlot(slot, task);
      this.settleReject(
        task,
        new WorkerTaskError("CANCELLED", "Task cancelled."),
      );
      this.pump();
    }
  }

  private runInline(task: PendingTask) {
    if (!this.options.inlineFallback) {
      this.failed += 1;
      this.settleReject(
        task,
        new WorkerTaskError(
          "WORKERS_UNAVAILABLE",
          "Web Workers are not supported and no inline fallback is configured.",
        ),
      );
      this.pump();
      return;
    }
    task.state = "running";
    this.active += 1;
    this.fallbackRuns += 1;
    const controller = new AbortController();
    task.inlineController = controller;
    const onAbort = () => controller.abort();
    task.signal?.addEventListener("abort", onAbort, { once: true });
    if (task.timeoutMs) {
      task.timeout = setTimeout(() => {
        controller.abort();
        this.cancelled += 1;
        this.active = Math.max(0, this.active - 1);
        this.settleReject(
          task,
          new WorkerTaskError("TIMEOUT", "Task timed out."),
        );
        this.pump();
      }, task.timeoutMs);
      unrefTimer(task.timeout);
    }
    Promise.resolve()
      .then(() =>
        this.options.inlineFallback!(task.payload, {
          signal: controller.signal,
          progress: (progress) => task.onProgress?.(progress),
        }),
      )
      .then((output) => {
        if (task.state === "settled") return;
        this.completed += 1;
        this.active = Math.max(0, this.active - 1);
        task.signal?.removeEventListener("abort", onAbort);
        this.settleResolve(task, output);
        this.pump();
      })
      .catch((error) => {
        if (task.state === "settled") return;
        this.failed += 1;
        this.active = Math.max(0, this.active - 1);
        task.signal?.removeEventListener("abort", onAbort);
        this.settleReject(
          task,
          error instanceof WorkerTaskError
            ? error
            : new WorkerTaskError(
                "INLINE_FAILED",
                error instanceof Error ? error.message : "Task failed.",
              ),
        );
        this.pump();
      });
  }

  private pump() {
    if (this.closed) return;
    while (this.active < this.maxConcurrency && this.queue.length > 0) {
      const next = this.queue.shift()!;
      if (next.state !== "queued") continue;
      if (next.signal?.aborted) {
        this.cancelTask(next);
        continue;
      }
      const slot =
        this.slots.find((item) => !item.task && !item.crashed) ??
        this.spawnWorker();
      if (!slot) {
        if (this.options.inlineFallback) {
          this.runInline(next);
          continue;
        }
        this.failed += 1;
        this.settleReject(
          next,
          new WorkerTaskError(
            "WORKERS_UNAVAILABLE",
            "Web Workers are not supported and no inline fallback is configured.",
          ),
        );
        continue;
      }
      if (slot.idleTimer) {
        clearTimeout(slot.idleTimer);
        slot.idleTimer = undefined;
      }
      slot.task = next;
      next.slot = slot;
      next.state = "running";
      this.active += 1;
      if (next.timeoutMs) {
        const slotRef = slot;
        next.timeout = setTimeout(() => {
          if (next.state !== "running") return;
          try {
            slotRef.worker.postMessage({ type: "cancel", taskId: next.id });
          } catch {
            // ignore
          }
          this.terminateSlot(slotRef, true);
          this.active = Math.max(0, this.active - 1);
          this.failed += 1;
          this.settleReject(
            next,
            new WorkerTaskError("TIMEOUT", "Task timed out."),
          );
          this.pump();
        }, next.timeoutMs);
        unrefTimer(next.timeout);
      }
      try {
        slot.worker.postMessage(
          {
            type: "task",
            taskId: next.id,
            payload: next.payload,
            timeoutMs: next.timeoutMs,
          } satisfies WorkerRequest,
          next.transfer ?? [],
        );
      } catch (error) {
        this.failed += 1;
        this.terminateSlot(slot, true);
        this.active = Math.max(0, this.active - 1);
        this.settleReject(
          next,
          new WorkerTaskError(
            "WORKER_POST_FAILED",
            error instanceof Error
              ? error.message
              : "Could not send task to worker.",
          ),
        );
      }
    }
  }

  async dispose() {
    this.closed = true;
    for (const task of [...this.queue]) {
      this.settleReject(
        task,
        new WorkerTaskError("POOL_CLOSED", "Worker pool closed."),
      );
    }
    this.queue = [];
    for (const slot of [...this.slots]) {
      if (slot.task) {
        this.settleReject(
          slot.task,
          new WorkerTaskError("POOL_CLOSED", "Worker pool closed."),
        );
        slot.task = null;
      }
      this.terminateSlot(slot, false);
    }
    this.active = 0;
  }
}

/**
 * Worker-side message handler. Attach to a DedicatedWorkerGlobalScope-like
 * object to receive typed tasks, report real progress, support cancellation
 * and return validated-looking structured errors.
 */
export function createWorkerTaskHandler(
  scope: {
    postMessage(message: unknown, transfer?: Transferable[]): void;
    addEventListener(
      type: "message",
      listener: (event: { data: unknown }) => void,
    ): void;
  },
  handler: (
    payload: unknown,
    context: {
      signal: AbortSignal;
      progress: (progress: WorkerProgress) => void;
    },
  ) => Promise<unknown> | unknown,
) {
  const active = new Map<string, AbortController>();
  scope.addEventListener("message", (event) => {
    const message = event.data as WorkerRequest | null;
    if (!message || typeof message !== "object") return;
    if (message.type === "ping") {
      scope.postMessage({
        type: "pong",
        id: message.id,
      } satisfies WorkerResponse);
      return;
    }
    if (message.type === "shutdown") {
      for (const controller of active.values()) controller.abort();
      active.clear();
      scope.postMessage({ type: "shutdown-complete" } satisfies WorkerResponse);
      return;
    }
    if (message.type === "cancel") {
      active.get(message.taskId)?.abort();
      return;
    }
    if (message.type !== "task") return;
    const taskId = message.taskId;
    const controller = new AbortController();
    active.set(taskId, controller);
    const progress = (value: WorkerProgress) => {
      const normalized =
        value.value === undefined
          ? value
          : {
              ...value,
              value: Number.isFinite(value.value)
                ? Math.max(0, Math.min(1, value.value))
                : undefined,
            };
      scope.postMessage({
        type: "progress",
        taskId,
        progress: normalized,
      } satisfies WorkerResponse);
    };
    if (message.timeoutMs) {
      const timer = setTimeout(() => controller.abort(), message.timeoutMs);
      controller.signal.addEventListener("abort", () => clearTimeout(timer), {
        once: true,
      });
    }
    Promise.resolve()
      .then(() =>
        handler(message.payload, { signal: controller.signal, progress }),
      )
      .then((output) => {
        if (controller.signal.aborted) {
          scope.postMessage({
            type: "cancelled",
            taskId,
          } satisfies WorkerResponse);
          return;
        }
        scope.postMessage({
          type: "result",
          taskId,
          output,
        } satisfies WorkerResponse);
      })
      .catch((error) => {
        if (controller.signal.aborted) {
          scope.postMessage({
            type: "cancelled",
            taskId,
          } satisfies WorkerResponse);
          return;
        }
        scope.postMessage({
          type: "error",
          taskId,
          error: {
            code:
              typeof error === "object" && error && "code" in error
                ? String((error as { code: unknown }).code)
                : "WORKER_TASK_FAILED",
            message:
              error instanceof Error
                ? error.message.slice(0, 240)
                : "Worker task failed.",
            retryable:
              typeof error === "object" && error && "retryable" in error
                ? Boolean((error as { retryable: unknown }).retryable)
                : false,
          },
        } satisfies WorkerResponse);
      })
      .finally(() => active.delete(taskId));
  });
  scope.postMessage({ type: "ready", version: "1" } satisfies WorkerResponse);
}

export function supportsWebWorkers(
  scope: Record<string, unknown> = globalThis as unknown as Record<
    string,
    unknown
  >,
) {
  return typeof scope.Worker === "function";
}

export function createBrowserWorkerPool(
  workerFactory: () => WorkerLike,
  options: Omit<WorkerPoolOptions, "createWorker"> = {},
) {
  return new WorkerPool({ ...options, createWorker: workerFactory });
}
