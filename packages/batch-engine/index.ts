export type BatchItemState =
  "queued" | "processing" | "completed" | "failed" | "cancelled";

export type BatchError = {
  code: string;
  message: string;
  retryable?: boolean;
};

export type BatchItemResult<I, R> = {
  id: string;
  index: number;
  input: I;
  state: BatchItemState;
  output?: R;
  error?: BatchError;
  attempts: number;
  durationMs: number;
  /** Only populated from real progress reported by the processor. */
  progress?: number;
};

export type BatchProgress = {
  total: number;
  processed: number;
  completed: number;
  failed: number;
  cancelled: number;
  active: number;
  queued: number;
  /** Determinate overall progress based on finalized items only. */
  percent: number;
};

export type BatchSummary = {
  total: number;
  completed: number;
  failed: number;
  cancelled: number;
  durationMs: number;
  partialSuccess: boolean;
};

export type BatchResult<I, R> = {
  items: BatchItemResult<I, R>[];
  summary: BatchSummary;
  cancelled: boolean;
};

export type BatchContext = {
  itemId: string;
  index: number;
  signal: AbortSignal;
  attempt: number;
  reportProgress: (value: number) => void;
};

export type BatchOptions<I, R> = {
  items: I[];
  idOf?: (item: I, index: number) => string;
  process: (item: I, context: BatchContext) => Promise<R> | R;
  concurrency?: number;
  signal?: AbortSignal;
  /** Automatic retries for errors marked retryable. */
  maxRetries?: number;
  onItemState?: (item: BatchItemResult<I, R>) => void;
  onItemProgress?: (itemId: string, value: number) => void;
  onProgress?: (progress: BatchProgress) => void;
  /** Optional hard cap on total items to avoid accidental excessive batches. */
  maxItems?: number;
};

function normalizeProgress(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(1, value)) : 0;
}

function classifyError(error: unknown): BatchError {
  if (error && typeof error === "object") {
    const candidate = error as {
      code?: unknown;
      message?: unknown;
      retryable?: unknown;
    };
    return {
      code:
        typeof candidate.code === "string" && candidate.code
          ? candidate.code
          : "ITEM_FAILED",
      message:
        typeof candidate.message === "string" && candidate.message
          ? candidate.message
          : "Item processing failed.",
      retryable: candidate.retryable === true,
    };
  }
  return {
    code: "ITEM_FAILED",
    message: typeof error === "string" ? error : "Item processing failed.",
    retryable: false,
  };
}

function summarize<I, R>(
  items: BatchItemResult<I, R>[],
  durationMs: number,
  cancelled: boolean,
): BatchResult<I, R> {
  const completed = items.filter((item) => item.state === "completed").length;
  const failed = items.filter((item) => item.state === "failed").length;
  const cancelledCount = items.filter(
    (item) => item.state === "cancelled",
  ).length;
  return {
    items,
    cancelled,
    summary: {
      total: items.length,
      completed,
      failed,
      cancelled: cancelledCount,
      durationMs,
      partialSuccess: completed > 0 && (failed > 0 || cancelledCount > 0),
    },
  };
}

/**
 * Bounded-concurrency batch processor with partial success, per-item failure
 * isolation, retries and cancellation. Pause/resume is intentionally not
 * offered because JavaScript cannot suspend arbitrary in-flight work safely.
 */
export async function runBatch<I, R>(
  options: BatchOptions<I, R>,
): Promise<BatchResult<I, R>> {
  const started = Date.now();
  const maxItems = options.maxItems ?? 500;
  if (options.items.length > maxItems)
    throw new Error(`Batch exceeds the ${maxItems} item limit.`);
  const concurrency = Math.max(
    1,
    Math.min(8, Math.floor(options.concurrency ?? 2)),
  );
  const maxRetries = Math.max(
    0,
    Math.min(3, Math.floor(options.maxRetries ?? 0)),
  );
  const idOf =
    options.idOf ?? ((_item: I, index: number) => `item_${index + 1}`);
  const ids = new Set<string>();
  const results: BatchItemResult<I, R>[] = options.items.map((input, index) => {
    let id = idOf(input, index);
    if (ids.has(id)) id = `${id}_${index + 1}`;
    ids.add(id);
    return {
      id,
      index,
      input,
      state: "queued",
      attempts: 0,
      durationMs: 0,
    };
  });
  const queue = results.map((_, index) => index);
  let active = 0;
  let processed = 0;
  let cancelled = false;

  const emitProgress = () => {
    const completed = results.filter(
      (item) => item.state === "completed",
    ).length;
    const failed = results.filter((item) => item.state === "failed").length;
    const cancelledCount = results.filter(
      (item) => item.state === "cancelled",
    ).length;
    const queued = queue.length;
    options.onProgress?.({
      total: results.length,
      processed,
      completed,
      failed,
      cancelled: cancelledCount,
      active,
      queued,
      percent: results.length === 0 ? 100 : (processed / results.length) * 100,
    });
  };

  const cancelQueued = () => {
    for (const index of queue.splice(0)) {
      const item = results[index]!;
      if (item.state !== "queued") continue;
      item.state = "cancelled";
      item.error = { code: "CANCELLED", message: "Batch cancelled." };
      processed += 1;
      options.onItemState?.(item);
    }
    emitProgress();
  };

  const onExternalAbort = () => {
    cancelled = true;
    cancelQueued();
  };
  options.signal?.addEventListener("abort", onExternalAbort, { once: true });
  if (options.signal?.aborted) {
    cancelled = true;
    cancelQueued();
    return summarize(results, Date.now() - started, true);
  }

  emitProgress();

  async function runItem(index: number) {
    const item = results[index]!;
    if (cancelled || options.signal?.aborted) {
      item.state = "cancelled";
      item.error = { code: "CANCELLED", message: "Batch cancelled." };
      active -= 1;
      processed += 1;
      options.onItemState?.(item);
      emitProgress();
      return;
    }
    item.state = "processing";
    options.onItemState?.(item);
    const startedAt = performance.now();
    const controller = new AbortController();
    const onAbort = () => controller.abort();
    options.signal?.addEventListener("abort", onAbort, { once: true });
    try {
      for (let attempt = 0; attempt <= maxRetries; attempt++) {
        item.attempts = attempt + 1;
        try {
          const output = await options.process(item.input, {
            itemId: item.id,
            index: item.index,
            signal: controller.signal,
            attempt: attempt + 1,
            reportProgress: (value) => {
              if (item.state !== "processing") return;
              item.progress = normalizeProgress(value);
              options.onItemProgress?.(item.id, item.progress);
            },
          });
          if (controller.signal.aborted) {
            item.state = "cancelled";
            item.error = { code: "CANCELLED", message: "Item cancelled." };
          } else {
            item.state = "completed";
            item.output = output;
            item.error = undefined;
          }
          break;
        } catch (error) {
          const classified = classifyError(error);
          if (controller.signal.aborted) {
            item.state = "cancelled";
            item.error = { code: "CANCELLED", message: "Item cancelled." };
            break;
          }
          if (attempt < maxRetries && classified.retryable) continue;
          item.state = "failed";
          item.error = classified;
          break;
        }
      }
      item.durationMs = Math.max(0, Math.round(performance.now() - startedAt));
    } finally {
      options.signal?.removeEventListener("abort", onAbort);
      active -= 1;
      processed += 1;
      options.onItemState?.(item);
      emitProgress();
    }
  }

  await new Promise<void>((resolve) => {
    const schedule = () => {
      if (active === 0 && (cancelled || queue.length === 0)) {
        resolve();
        return;
      }
      while (!cancelled && active < concurrency && queue.length > 0) {
        const index = queue.shift()!;
        active += 1;
        void runItem(index).then(schedule, schedule);
      }
      if (active === 0 && (cancelled || queue.length === 0)) resolve();
      emitProgress();
    };
    schedule();
  });

  options.signal?.removeEventListener("abort", onExternalAbort);
  for (const item of results) {
    if (item.state === "queued") {
      item.state = "cancelled";
      item.error = { code: "CANCELLED", message: "Batch cancelled." };
    }
  }
  return summarize(results, Date.now() - started, cancelled);
}

/** Retry only failed items from a previous batch result, preserving order. */
export async function retryFailedBatchItems<I, R>(
  previous: BatchResult<I, R>,
  options: Omit<BatchOptions<I, R>, "items">,
): Promise<BatchResult<I, R>> {
  const failed = previous.items.filter((item) => item.state === "failed");
  if (failed.length === 0) return previous;
  const retried = await runBatch({
    ...options,
    items: failed.map((item) => item.input),
    idOf: (_item, index) => `${failed[index]!.id}_retry`,
  });
  const retryById = new Map(
    failed.map((item, index) => [item.id, retried.items[index]]),
  );
  const merged = previous.items.map((item) => {
    const retry = retryById.get(item.id);
    return retry
      ? {
          ...retry,
          id: item.id,
          index: item.index,
          attempts: item.attempts + retry.attempts,
          durationMs: item.durationMs + retry.durationMs,
        }
      : item;
  });
  return summarize(
    merged,
    previous.summary.durationMs + retried.summary.durationMs,
    retried.cancelled,
  );
}
