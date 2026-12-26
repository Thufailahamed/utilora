"use client";

import { useRef, useState } from "react";
import {
  CheckCircle2,
  Download,
  LoaderCircle,
  RotateCcw,
  XCircle,
  Package,
  Play,
} from "lucide-react";
import type { ClientTool } from "@/lib/client-tool";
import { execute } from "@utilora/tool-runtime";
import {
  runBatch,
  type BatchItemResult,
  type BatchProgress,
  type BatchResult,
} from "@utilora/batch-engine";
import { createBrowserDownloadManager } from "@utilora/file-core/browser";
import { createZip } from "@utilora/archive-engine";
import { webFiles } from "@/lib/processing-files";
import { formatBytes } from "@/lib/format";
import { getToolFilePolicy } from "@/lib/processing-policies";
import { Badge, Callout } from "@/components/ui/primitives";
import { FileSelection, type PickedFile } from "./file-selection";
import { ProcessingProgress } from "./progress";

function outputFileFrom(
  output: unknown,
  stored: Record<
    string,
    { bytes: Uint8Array; name: string; mime: string; format: string }
  >,
): { name: string; mime: string; format: string; bytes: Uint8Array } | null {
  if (!output || typeof output !== "object") return null;
  const record = output as Record<string, unknown>;
  if (typeof record.fileId === "string") {
    const file = stored[record.fileId];
    if (file) return file;
  }
  if (Array.isArray(record.bytes)) {
    const bytes = Uint8Array.from(record.bytes.map(Number));
    return {
      name: String(record.filename ?? "result"),
      mime: String(record.mime ?? "application/octet-stream"),
      format: String(record.format ?? ""),
      bytes,
    };
  }
  return null;
}

export function BatchProcessingPanel({
  tool,
  baseInputs,
  disabled,
}: {
  tool: ClientTool;
  baseInputs: Record<string, unknown>;
  disabled?: boolean;
}) {
  const policy = getToolFilePolicy(tool.id);
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [batch, setBatch] = useState<BatchResult<
    Record<string, unknown>,
    Record<string, unknown>
  > | null>(null);
  const [progress, setProgress] = useState<BatchProgress | null>(null);
  const [itemProgress, setItemProgress] = useState<Record<string, number>>({});
  const [itemFiles, setItemFiles] = useState<
    Record<
      string,
      { name: string; mime: string; format: string; bytes: Uint8Array }
    >
  >({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const downloadManager = useRef<ReturnType<
    typeof createBrowserDownloadManager
  > | null>(null);
  if (!downloadManager.current)
    downloadManager.current = createBrowserDownloadManager(
      async (files) => createZip(files).bytes,
    );

  async function resolveOutputs(
    result: BatchResult<Record<string, unknown>, Record<string, unknown>>,
  ) {
    const ids = new Set<string>();
    for (const item of result.items) {
      const output = item.output as Record<string, unknown> | undefined;
      if (output && typeof output.fileId === "string") ids.add(output.fileId);
    }
    const records = await webFiles.getMany([...ids]);
    const stored: Record<
      string,
      { name: string; mime: string; format: string; bytes: Uint8Array }
    > = {};
    for (const [id, record] of Object.entries(records))
      stored[id] = {
        name: record.safeName,
        mime: record.mime,
        format: record.format,
        bytes: record.bytes,
      };
    setItemFiles((current) => ({ ...current, ...stored }));
    return stored;
  }

  async function processItem(
    item: Record<string, unknown>,
    context: {
      signal: AbortSignal;
      reportProgress: (value: number) => void;
    },
  ) {
    const file = item.__file as PickedFile;
    const inputs: Record<string, unknown> = {
      ...(item.__inputs as Record<string, unknown>),
    };
    delete inputs.fileId;
    if (tool.id === "text_encoding_converter") delete inputs.text;
    inputs.bytes = file.bytes;
    const outcome = await execute(tool.id, inputs, {
      environment: "browser",
      randomUUID: () =>
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : Math.random().toString(36).slice(2),
      signal: context.signal,
      files: webFiles.executionFiles(),
      onProgress: (value) => context.reportProgress(value),
    });
    if (outcome.state !== "completed") {
      throw Object.assign(new Error(outcome.error.message), {
        code: outcome.error.code,
        retryable: outcome.error.retryable,
      });
    }
    return outcome.output as Record<string, unknown>;
  }

  function wrappedItems() {
    return files
      .filter((file) => file.valid)
      .map((file) => ({
        __file: file,
        __inputs: baseInputs,
        __id: file.id,
      }));
  }

  async function runBatchFiles() {
    if (busy) return;
    setError("");
    const items = wrappedItems();
    if (items.length === 0) {
      setError("Select at least one valid file to process.");
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setBatch(null);
    setProgress(null);
    setItemProgress({});
    setItemFiles({});
    try {
      const result = await runBatch({
        items,
        idOf: (item) => item.__id,
        concurrency: Math.max(
          1,
          Math.min(
            2,
            navigator.hardwareConcurrency
              ? Math.floor(navigator.hardwareConcurrency / 2)
              : 1,
          ),
        ),
        signal: controller.signal,
        maxRetries: 0,
        process: (item, context) =>
          processItem(item, {
            signal: context.signal,
            reportProgress: (value) => {
              context.reportProgress(value);
              setItemProgress((current) => ({
                ...current,
                [item.__id]: value,
              }));
            },
          }),
        onProgress: setProgress,
      });
      // runBatch returns inputs; map outputs back to files for display/download.
      const mapped = result.items.map((item) => ({
        ...item,
        input: {
          __id: (item.input as { __id: string }).__id,
          __filename: (item.input as { __file: PickedFile }).__file.name,
        },
      }));
      const normalized = {
        ...result,
        items: mapped as unknown as BatchItemResult<
          Record<string, unknown>,
          Record<string, unknown>
        >[],
      };
      await resolveOutputs(result);
      setBatch(normalized);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The batch could not be completed.",
      );
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  async function retryFailed() {
    if (!batch || busy) return;
    setBusy(true);
    setError("");
    try {
      const failedItems = batch.items
        .filter((item) => item.state === "failed")
        .map((item) => {
          const file = files.find(
            (entry) => entry.id === (item.input as { __id?: string }).__id,
          );
          return file
            ? { __file: file, __inputs: baseInputs, __id: file.id }
            : null;
        })
        .filter((item): item is NonNullable<typeof item> => Boolean(item));
      if (failedItems.length === 0) return;
      // Re-run only failed items and merge statuses.
      const retried = await runBatch({
        items: failedItems,
        idOf: (item) => item.__id,
        concurrency: 1,
        process: (item, context) =>
          processItem(item, {
            signal: context.signal,
            reportProgress: (value) => {
              context.reportProgress(value);
              setItemProgress((current) => ({
                ...current,
                [item.__id]: value,
              }));
            },
          }),
        onProgress: setProgress,
      });
      const retryOutputs = await resolveOutputs({
        ...retried,
        items: retried.items,
      });
      const byId = new Map(
        failedItems.map((item, index) => [item.__id, retried.items[index]]),
      );
      const mergedItems = batch.items.map((old, index) => {
        const id =
          (old.input as { __id?: string }).__id ?? fileIdAt(files, index);
        const replacement = id ? byId.get(id) : undefined;
        if (!replacement) return old;
        return {
          ...old,
          state: replacement.state,
          output: replacement.output,
          error: replacement.error,
          attempts: old.attempts + replacement.attempts,
          durationMs: old.durationMs + replacement.durationMs,
        };
      });
      setBatch({
        ...batch,
        items: mergedItems,
        summary: {
          ...batch.summary,
          completed: mergedItems.filter((item) => item.state === "completed")
            .length,
          failed: mergedItems.filter((item) => item.state === "failed").length,
          durationMs: batch.summary.durationMs + retried.summary.durationMs,
          partialSuccess:
            mergedItems.some((item) => item.state === "completed") &&
            mergedItems.some((item) => item.state === "failed"),
        },
      });
      await resolveOutputs({
        ...retried,
        items: mergedItems,
      });
      void retryOutputs;
    } finally {
      setBusy(false);
    }
  }

  function fileIdAt(list: PickedFile[], index: number) {
    return list[index]?.id;
  }

  function fileForItem(
    item: BatchItemResult<Record<string, unknown>, Record<string, unknown>>,
  ) {
    const input = item.input as { __id?: string; __filename?: string };
    const picked = files.find((file) => file.id === input.__id);
    return {
      name: picked?.name ?? input.__filename ?? item.id,
      picked,
    };
  }

  async function downloadAll() {
    if (!batch) return;
    const outputs = batch.items
      .filter((item) => item.state === "completed")
      .map((item) => outputFileFrom(item.output, itemFiles))
      .filter((file): file is NonNullable<typeof file> => Boolean(file));
    if (outputs.length === 0) {
      setError("No completed file outputs are available to download.");
      return;
    }
    try {
      downloadManager.current?.releaseAll();
      await downloadManager.current?.downloadFiles(
        outputs.map((file) => ({
          name: file.name,
          mime: file.mime,
          bytes: file.bytes,
        })),
        `zappykit-${tool.slug}-batch`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Batch download failed.",
      );
    }
  }

  function downloadOne(
    item: BatchItemResult<Record<string, unknown>, Record<string, unknown>>,
  ) {
    const file = outputFileFrom(item.output, itemFiles);
    if (!file) return;
    downloadManager.current?.downloadBytes(file.name, file.mime, file.bytes);
  }

  const completed = batch?.summary.completed ?? 0;
  const failed = batch?.summary.failed ?? 0;

  return (
    <section
      className="processing-batch"
      aria-labelledby={`${tool.id}-batch-title`}
    >
      <div className="processing-batch-head">
        <div>
          <h3 id={`${tool.id}-batch-title`}>Process multiple files</h3>
          <p>
            Uses the same settings as the form above. Each file runs locally
            with controlled concurrency; one failed file does not cancel the
            rest.
          </p>
        </div>
        <Badge tone="accent">Local batch</Badge>
      </div>
      <FileSelection
        id={`${tool.id}-batch-files`}
        ariaLabel={`${tool.name} batch files`}
        policy={{ ...policy, maxFiles: 20 }}
        files={files}
        onChange={(next) => {
          setFiles(next);
          setBatch(null);
          setError("");
        }}
        multiple
        maxFiles={20}
        allowReorder
        allowPaste
        disabled={busy || disabled}
      />
      {files.length > 0 && (
        <div className="processing-batch-actions">
          <button
            type="button"
            className="button button-primary"
            onClick={() => void runBatchFiles()}
            disabled={busy || disabled || !files.some((file) => file.valid)}
          >
            {busy ? (
              <LoaderCircle size={16} className="spin" aria-hidden="true" />
            ) : (
              <Play size={16} aria-hidden="true" />
            )}
            {busy
              ? "Processing batch…"
              : `Process ${files.filter((file) => file.valid).length} file${files.filter((file) => file.valid).length === 1 ? "" : "s"}`}
          </button>
          {busy && (
            <button
              type="button"
              className="button button-secondary"
              onClick={() => abortRef.current?.abort()}
            >
              Cancel batch
            </button>
          )}
        </div>
      )}
      {busy && progress && (
        <ProcessingProgress
          stage={`Processing batch · ${progress.processed} of ${progress.total} files finished${
            progress.failed > 0 ? ` · ${progress.failed} failed` : ""
          }`}
          progress={progress.percent / 100}
        />
      )}
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {batch && (
        <>
          <div className="row">
            <Badge tone="neutral">{batch.summary.total} files</Badge>
            <Badge tone="success">{completed} completed</Badge>
            {failed > 0 && <Badge tone="danger">{failed} failed</Badge>}
            {batch.items.some((item) => item.state === "cancelled") && (
              <Badge tone="warning">
                {
                  batch.items.filter((item) => item.state === "cancelled")
                    .length
                }{" "}
                cancelled
              </Badge>
            )}
            {batch.summary.partialSuccess && (
              <Badge tone="warning">Partial result</Badge>
            )}
          </div>
          {batch.summary.partialSuccess && (
            <Callout title="Some files did not complete">
              Completed files remain available below. Fix or replace failed
              files and use Retry failed without rerunning successful items.
            </Callout>
          )}
          <div
            className="processing-batch-list"
            role="list"
            aria-label="Batch results"
          >
            {batch.items.map((item) => {
              const { name } = fileForItem(item);
              const file = outputFileFrom(item.output, itemFiles);
              const itemState = item.state;
              return (
                <div
                  className="processing-batch-row"
                  role="listitem"
                  key={item.id}
                >
                  <div>
                    <strong title={name}>{name}</strong>
                    <span>
                      {itemState === "completed" && file
                        ? `${file.format.toUpperCase()} · ${formatBytes(file.bytes.length)} · ${item.durationMs} ms`
                        : itemState === "failed"
                          ? (item.error?.message ?? "Processing failed.")
                          : itemState === "processing"
                            ? itemProgress[item.id] !== undefined
                              ? `Processing · ${Math.round(itemProgress[item.id]! * 100)}%`
                              : "Processing… progress indeterminate"
                            : itemState === "cancelled"
                              ? "Cancelled"
                              : "Queued"}
                    </span>
                  </div>
                  <div className="processing-batch-actions">
                    {itemState === "completed" && file && (
                      <button
                        type="button"
                        className="button button-secondary button-small"
                        onClick={() => downloadOne(item)}
                      >
                        <Download size={14} aria-hidden="true" />
                        Download
                      </button>
                    )}
                    {itemState === "failed" && (
                      <XCircle
                        size={17}
                        className="text-danger"
                        aria-label="Failed"
                      />
                    )}
                    {itemState === "completed" && (
                      <CheckCircle2
                        size={17}
                        className="text-success"
                        aria-label="Completed"
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="processing-batch-actions">
            {failed > 0 && (
              <button
                type="button"
                className="button button-secondary"
                onClick={() => void retryFailed()}
                disabled={busy}
              >
                <RotateCcw size={15} aria-hidden="true" />
                Retry failed
              </button>
            )}
            {completed > 0 && (
              <button
                type="button"
                className="button button-primary"
                onClick={() => void downloadAll()}
              >
                <Package size={15} aria-hidden="true" />
                Download all{completed > 1 ? " as ZIP" : ""}
              </button>
            )}
          </div>
        </>
      )}
      <p className="processing-privacy-note">
        <CheckCircle2 size={14} aria-hidden="true" />
        Batch inputs and outputs stay in temporary browser memory and expire
        after 30 minutes or when you leave. Each file is validated before it
        enters the batch.
      </p>
    </section>
  );
}
