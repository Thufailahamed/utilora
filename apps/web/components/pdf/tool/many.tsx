"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Download, FileText, LoaderCircle, Plus, X } from "lucide-react";
import { runBatch } from "@utilora/batch-engine";
import {
  preparePickedFiles,
  type PickedFile,
} from "@/components/processing/file-selection";
import { useToast } from "@/components/ui/toast";
import type { ClientTool } from "@/lib/client-tool";
import { formatBytes } from "@/lib/format";
import { recordDownload } from "@/lib/local-store";
import { pdfHeadline } from "@/lib/pdf-facts";
import type { FieldGroup, Values } from "@/lib/pdf-fields";
import { getToolFilePolicy } from "@/lib/processing-policies";
import { FieldGroups } from "./fields";
import { saveFile, type OutFile } from "./result";
import { openPdfDoc } from "./use-pdf-docs";
import { readable, runTool, toInputs } from "./run";

const MOST = 20;

/** Tools whose options make sense for any PDF, not for one document only. */
export const MANY_TOOLS = new Set([
  "pdf_compress",
  "pdf_compress_to_size",
  "pdf_to_jpg",
  "pdf_to_png",
  "pdf_to_webp",
  "pdf_to_text",
  "pdf_to_word",
  "pdf_to_excel",
  "pdf_to_powerpoint",
  "pdf_extract_images",
  "pdf_add_page_numbers",
  "pdf_resize",
  "pdf_crop",
  "pdf_reverse_pages",
  "pdf_flatten",
  "pdf_repair",
]);

type Row =
  | { state: "waiting" | "working" | "stopped" }
  | { state: "done"; file: OutFile; note: string }
  | { state: "failed"; note: string };

function needs(toolId: string, values: Values) {
  if (typeof values.pages === "string" && !values.pages.trim())
    return "Enter the pages first.";
  if (
    toolId === "pdf_crop" &&
    !["top", "right", "bottom", "left"].some((key) => Number(values[key]) > 0)
  )
    return "Enter how much to cut off first.";
  if (
    toolId === "pdf_flatten" &&
    values.forms !== "yes" &&
    values.annotations !== "yes"
  )
    return "Choose what to flatten first.";
  return "";
}

/** The same job on many PDFs. One bad file never stops the others. */
export function Many({
  tool,
  groups,
  values,
  set,
  showOptions,
  disabled,
  incoming,
}: {
  tool: ClientTool;
  groups: FieldGroup[];
  values: Values;
  set: (patch: Values) => void;
  /** Off while the same options are already on screen above. */
  showOptions: boolean;
  disabled: boolean;
  /** Several files dropped on the page at once. */
  incoming: File[] | null;
}) {
  const policy = getToolFilePolicy(tool.id);
  const { notify } = useToast();
  const [files, setFiles] = useState<PickedFile[]>([]);
  const [rows, setRows] = useState<Record<string, Row>>({});
  const [running, setRunning] = useState(false);
  const [problems, setProblems] = useState<string[]>([]);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLElement>(null);
  const abort = useRef<AbortController | null>(null);
  useEffect(() => () => abort.current?.abort(), []);

  const add = async (list: File[]) => {
    if (!list.length || running) return;
    const next = await preparePickedFiles(list, files, policy, {
      multiple: true,
      maxFiles: MOST,
    });
    setFiles(next.files.filter((file) => file.valid));
    setProblems([
      ...next.files
        .filter((file) => !file.valid)
        .map((file) =>
          file.format === "pdf"
            ? (file.issues.find((issue) => issue.severity === "error")
                ?.message ?? `“${file.name}” cannot be used here.`)
            : `“${file.name}” is not a PDF.`,
        ),
      ...next.messages,
    ]);
  };
  useEffect(() => {
    if (!incoming) return;
    void add(incoming);
    root.current?.scrollIntoView({ block: "start" });
  }, [incoming]);

  const put = (id: string, row: Row) =>
    setRows((current) => ({ ...current, [id]: row }));
  const isDone = (file: PickedFile) => rows[file.id]?.state === "done";
  const left = files.filter((file) => !isDone(file));
  const results = files.flatMap((file) => {
    const row = rows[file.id];
    return row?.state === "done" ? [row.file] : [];
  });
  const missing = files.length ? needs(tool.id, values) : "";
  const finished = Object.values(rows).filter((row) =>
    ["done", "failed", "stopped"].includes(row.state),
  ).length;

  async function run(list: PickedFile[]) {
    if (running || missing || !list.length) return;
    const controller = new AbortController();
    abort.current = controller;
    setRunning(true);
    setProblems([]);
    setRows((current) => ({
      ...current,
      ...Object.fromEntries(
        list.map((file) => [file.id, { state: "waiting" } as Row]),
      ),
    }));
    const inputs = toInputs(tool, values);
    const activity = (active: boolean) =>
      window.dispatchEvent(
        new CustomEvent("utilora:ad-activity", { detail: { active } }),
      );
    activity(true);
    try {
      await runBatch({
        items: list,
        idOf: (file) => file.id,
        concurrency: (navigator.hardwareConcurrency ?? 2) >= 4 ? 2 : 1,
        maxItems: MOST,
        signal: controller.signal,
        process: async (file, { signal }) => {
          const output = await runTool(
            tool,
            { ...inputs, bytes: file.bytes },
            file,
            { signal },
          ).catch(async (cause) => {
            // Say what is wrong with the file, not what the code ran into.
            const { state, open } = await openPdfDoc(
              file.id,
              file.name,
              file.bytes,
            );
            void open?.destroy();
            if (state === "locked")
              throw new Error("Has a password. Unlock it first.");
            if (state === "damaged")
              throw new Error("Does not open. The file is damaged.");
            throw cause;
          });
          if (output && !output.file) {
            const { title } = pdfHeadline(tool.id, output.data);
            throw new Error(
              title === "Done" ? "Nothing was made from this PDF." : title,
            );
          }
          return output;
        },
        onItemState: ({ id, state, output, error }) => {
          if (state === "processing") put(id, { state: "working" });
          else if (state === "completed" && output?.file) {
            const { title, note } = pdfHeadline(tool.id, output.data);
            put(id, {
              state: "done",
              file: output.file,
              note: title === "Done" ? note : title,
            });
          } else if (state === "failed")
            put(id, {
              state: "failed",
              note: readable(tool.id, error?.message ?? "", error?.code ?? ""),
            });
          else if (state !== "queued") put(id, { state: "stopped" });
        },
      });
    } catch (cause) {
      setProblems([
        cause instanceof Error ? cause.message : "The files could not be run.",
      ]);
    } finally {
      abort.current = null;
      setRunning(false);
      activity(false);
    }
  }

  const keep = (file: OutFile) => {
    saveFile(file);
    recordDownload({
      toolId: tool.id,
      toolName: tool.name,
      filename: file.name,
    });
    notify(`Downloaded ${file.name}.`);
  };
  async function keepAll() {
    if (results.length === 1) return keep(results[0]!);
    try {
      const { createZip } = await import("@utilora/archive-engine");
      keep({
        // PDFs and pictures are compressed already.
        bytes: createZip(results, { level: 1, maxTotalBytes: 256 * 1024 ** 2 })
          .bytes,
        mime: "application/zip",
        name: `${tool.slug}-${results.length}-files.zip`,
      });
    } catch {
      setProblems([
        "These results are too large for one ZIP. Download them one by one.",
      ]);
    }
  }
  const clear = () => {
    setFiles([]);
    setRows({});
    setProblems([]);
  };

  const fields = showOptions && files.length > 0 && groups.length > 0;
  return (
    <section
      ref={root}
      className="pt-many"
      aria-labelledby="pt-many-title"
      data-over={over ? "" : undefined}
      // The page around this one takes drops too, for a single file.
      onDragOver={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.stopPropagation();
        setOver(true);
      }}
      onDragLeave={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null))
          setOver(false);
      }}
      onDrop={(event) => {
        if (!event.dataTransfer.types.includes("Files")) return;
        event.preventDefault();
        event.stopPropagation();
        setOver(false);
        void add(Array.from(event.dataTransfer.files));
      }}
    >
      <input
        ref={input}
        type="file"
        hidden
        multiple
        accept=".pdf"
        aria-label="Choose many PDFs"
        onChange={(event) => {
          void add(Array.from(event.target.files ?? []));
          event.target.value = "";
        }}
      />
      <header>
        <div>
          <h2 id="pt-many-title">Many files at once</h2>
          <p>
            Up to {MOST} PDFs, {Math.round(policy.maxBytes / 1024 / 1024)} MB
            each. They all get the same options and stay on your device.
          </p>
        </div>
        <button
          type="button"
          className="pt-second"
          disabled={running || disabled || files.length >= MOST}
          onClick={() => input.current?.click()}
        >
          <Plus aria-hidden="true" />
          {files.length ? "Add more PDFs" : "Choose many PDFs"}
        </button>
      </header>

      {problems.length > 0 && (
        <div className="pt-problems" role="alert">
          <ul>
            {problems.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => setProblems([])}
            aria-label="Dismiss"
          >
            <X aria-hidden="true" />
          </button>
        </div>
      )}

      {files.length > 0 && (
        <div className="pt-many-work" data-fields={fields ? "" : undefined}>
          <ul className="pt-many-list" aria-label="Files to process">
            {files.map((file) => {
              const row = rows[file.id];
              return (
                <li key={file.id} data-state={row?.state}>
                  {row?.state === "working" ? (
                    <LoaderCircle className="spin" aria-hidden="true" />
                  ) : row?.state === "done" ? (
                    <Check aria-hidden="true" />
                  ) : (
                    <FileText aria-hidden="true" />
                  )}
                  <span>
                    <b title={file.name}>{file.name}</b>
                    {!row
                      ? formatBytes(file.size)
                      : row.state === "done"
                        ? [formatBytes(row.file.bytes.length), row.note]
                            .filter(Boolean)
                            .join(", ")
                        : row.state === "failed"
                          ? row.note
                          : row.state === "working"
                            ? "Working"
                            : row.state === "waiting"
                              ? "Waiting"
                              : "Stopped"}
                  </span>
                  {row?.state === "done" && (
                    <button
                      type="button"
                      aria-label={`Download ${row.file.name}`}
                      onClick={() => keep(row.file)}
                    >
                      <Download aria-hidden="true" />
                    </button>
                  )}
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    disabled={running}
                    onClick={() => {
                      setFiles(files.filter((item) => item.id !== file.id));
                      setRows((current) => {
                        const next = { ...current };
                        delete next[file.id];
                        return next;
                      });
                    }}
                  >
                    <X aria-hidden="true" />
                  </button>
                </li>
              );
            })}
          </ul>
          <div className="pt-many-side">
            {fields ? (
              <FieldGroups
                groups={groups.map((group) => ({
                  ...group,
                  fields: group.fields.map((field) =>
                    field.key === "pages"
                      ? {
                          ...field,
                          hint: "In every file: 1-3, 5, last, or all",
                        }
                      : field,
                  ),
                }))}
                values={values}
                errors={{}}
                disabled={running}
                onChange={(key, value) => set({ [key]: value })}
              />
            ) : (
              groups.length > 0 && (
                <p className="pt-tip">These files use the options above.</p>
              )
            )}
            <p className="pt-todo" role="status">
              {running
                ? `${finished} of ${files.length} finished`
                : missing ||
                  (finished
                    ? `${results.length} of ${files.length} ${files.length === 1 ? "file" : "files"} ready`
                    : "")}
            </p>
            {running ? (
              <button
                type="button"
                className="pt-run"
                onClick={() => abort.current?.abort()}
              >
                <LoaderCircle className="spin" aria-hidden="true" />
                Cancel
              </button>
            ) : results.length > 0 && !left.length ? (
              <button type="button" className="pt-run" onClick={keepAll}>
                <Download aria-hidden="true" />
                {results.length > 1 ? "Download all as ZIP" : "Download it"}
              </button>
            ) : (
              <button
                type="button"
                className="pt-run"
                disabled={Boolean(missing) || disabled}
                onClick={() => run(left)}
              >
                {left.every((file) => rows[file.id]) ? "Try" : "Run"}{" "}
                {left.length} {left.length === 1 ? "file" : "files"}
                {left.every((file) => rows[file.id]) && " again"}
              </button>
            )}
            {!running && (
              <div className="pt-row">
                {results.length > 0 && left.length > 0 && (
                  <button type="button" onClick={keepAll}>
                    <Download aria-hidden="true" />
                    {results.length > 1
                      ? `Download ${results.length} as ZIP`
                      : "Download the finished one"}
                  </button>
                )}
                {results.length > 0 && (
                  <button
                    type="button"
                    disabled={Boolean(missing) || disabled}
                    onClick={() => run(files)}
                  >
                    Run all again
                  </button>
                )}
                <button type="button" onClick={clear}>
                  Clear
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
