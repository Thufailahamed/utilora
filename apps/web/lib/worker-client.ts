"use client";

import {
  WorkerPool,
  type WorkerProgress,
  type WorkerRequest,
  type WorkerResponse,
} from "@utilora/worker-runtime";
import { detectCapabilities } from "@utilora/processing-router";
import type { Result } from "@utilora/tool-runtime";

let pool: WorkerPool | null = null;

function getPool() {
  if (pool) return pool;
  const caps = detectCapabilities();
  pool = new WorkerPool({
    maxConcurrency: caps.lowPower
      ? 1
      : Math.min(2, Math.max(1, Math.floor(caps.hardwareConcurrency / 2))),
    maxQueue: 40,
    idleTimeoutMs: 30_000,
    createWorker: () =>
      new Worker(new URL("../workers/processing.worker.ts", import.meta.url), {
        type: "module",
        name: "utilora-processing",
      }) as unknown as import("@utilora/worker-runtime").WorkerLike,
    inlineFallback: async (payload, context) => {
      const [{ execute }, { getTool }] = await Promise.all([
        import("@utilora/tool-runtime"),
        import("@utilora/tool-registry"),
      ]);
      const { toolId, input } = payload as { toolId: string; input: unknown };
      if (!getTool(toolId))
        throw Object.assign(
          new Error("Tool unavailable in this environment."),
          {
            code: "UNAVAILABLE",
          },
        );
      return execute(toolId, input, {
        environment: "browser",
        randomUUID: () => crypto.randomUUID(),
        signal: context.signal,
        onProgress: (value) => context.progress({ value }),
      });
    },
  });
  return pool;
}

export function warmWorkerPool() {
  try {
    if (typeof Worker === "undefined") return false;
    if (typeof navigator !== "undefined" && navigator.onLine === false)
      return false;
    return getPool().warm();
  } catch {
    return false;
  }
}

export function workerPoolStats() {
  return pool?.stats() ?? null;
}

export async function runToolInWorker(
  toolId: string,
  input: Record<string, unknown>,
  options: {
    signal?: AbortSignal;
    onProgress?: (progress: WorkerProgress) => void;
    timeoutMs?: number;
  } = {},
): Promise<{ result: Result; usedWorker: boolean }> {
  const poolInstance = getPool();
  async function runInline(): Promise<{ result: Result; usedWorker: boolean }> {
    const { execute } = await import("@utilora/tool-runtime");
    const result = await execute(toolId, input, {
      environment: "browser",
      randomUUID: () => crypto.randomUUID(),
      signal: options.signal,
      onProgress: (value) => options.onProgress?.({ value }),
    });
    return { result, usedWorker: false };
  }
  if (
    typeof Worker === "undefined" ||
    (typeof navigator !== "undefined" && navigator.onLine === false)
  ) {
    return runInline();
  }
  try {
    const result = await poolInstance.run<Result>(
      { toolId, input } satisfies { toolId: string; input: unknown },
      {
        signal: options.signal,
        onProgress: options.onProgress,
        timeoutMs: options.timeoutMs,
      },
    );
    return { result, usedWorker: true };
  } catch (error) {
    const code =
      error && typeof error === "object" && "code" in error
        ? String((error as { code?: unknown }).code ?? "")
        : "";
    // Inline fallback is used when workers are unsupported or the worker
    // script cannot be loaded (for example while offline).
    if (
      code === "WORKERS_UNAVAILABLE" ||
      code === "WORKER_CRASHED" ||
      code === "WORKER_MESSAGE_ERROR"
    ) {
      return runInline();
    }
    throw error;
  }
}

export async function disposeWorkerPool() {
  if (!pool) return;
  await pool.dispose();
  pool = null;
}

export type { WorkerRequest, WorkerResponse };
