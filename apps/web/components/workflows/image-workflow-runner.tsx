"use client";

import { useEffect, useMemo, useRef, useState, type ChangeEvent } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  FileImage,
  LoaderCircle,
  RotateCcw,
  Workflow as WorkflowIcon,
  X,
  XCircle,
} from "lucide-react";
import { validateFile, type FileValidationPolicy } from "@utilora/file-core";
import type {
  WorkflowDefinition,
  WorkflowRunResult,
} from "@utilora/workflow-engine";
import type { ImageWorkflowUi } from "@/lib/image-workflow-ui";
import { webFiles } from "@/lib/processing-files";
import { recordDownload, recordWorkflowRun } from "@/lib/local-store";

type WorkflowData = Pick<
  WorkflowDefinition,
  "id" | "name" | "description" | "inputs" | "steps" | "budget" | "outputs"
>;

type PickedUpload = {
  key: string;
  name: string;
  mime: string;
  size: number;
  bytes: Uint8Array;
};

type StepState =
  "pending" | "running" | "completed" | "failed" | "skipped" | "cancelled";

type RunStepResult = WorkflowRunResult["stepResults"][string];

type OutputFile = {
  bytes: Uint8Array;
  filename: string;
  format: string;
  mime: string;
};

const IMAGE_FORMATS = [
  "png",
  "jpeg",
  "webp",
  "gif",
  "bmp",
  "tiff",
  "avif",
  "heic",
  "ico",
  "svg",
];

const WORKFLOW_FILE_POLICY: FileValidationPolicy = {
  id: "image-workflow-input",
  label: "workflow image",
  allowedFormats: IMAGE_FORMATS,
  allowedCategories: ["image", "text"],
  maxBytes: 16 * 1024 * 1024,
  maxFiles: 20,
  rejectMismatch: true,
  checks: { svgSafety: true },
};

const ACCEPT = IMAGE_FORMATS.map((format) =>
  format === "jpeg"
    ? ".jpg,.jpeg"
    : format === "tiff"
      ? ".tif,.tiff"
      : `.${format}`,
).join(",");

function formatBytes(value: number) {
  if (!Number.isFinite(value) || value < 0) return "0 B";
  if (value < 1024) return `${value} B`;
  if (value < 1024 * 1024) return `${(value / 1024).toFixed(1)} KB`;
  return `${(value / (1024 * 1024)).toFixed(2)} MB`;
}

function mimeForFormat(format: string) {
  switch (format) {
    case "jpeg":
      return "image/jpeg";
    case "png":
      return "image/png";
    case "webp":
      return "image/webp";
    case "avif":
      return "image/avif";
    case "gif":
      return "image/gif";
    case "pdf":
      return "application/pdf";
    case "zip":
      return "application/zip";
    default:
      return "application/octet-stream";
  }
}

function isImageFormat(format: string) {
  return ["png", "jpeg", "webp", "avif", "gif", "bmp"].includes(format);
}

function initialValues(
  workflow: WorkflowData,
  ui: ImageWorkflowUi,
): Record<string, string> {
  const values: Record<string, string> = {};
  for (const field of ui.fields) {
    const definition = workflow.inputs?.[field.key];
    const value = definition?.defaultValue;
    if (value !== undefined && value !== null)
      values[field.key] = String(value);
    else if (field.kind === "select")
      values[field.key] = field.options?.[0]?.value ?? "";
    else values[field.key] = "";
  }
  return values;
}

function stepStateLabel(state: StepState) {
  switch (state) {
    case "running":
      return "Running";
    case "completed":
      return "Completed";
    case "failed":
      return "Failed";
    case "skipped":
      return "Skipped";
    case "cancelled":
      return "Cancelled";
    default:
      return "Pending";
  }
}

export function ImageWorkflowRunner({
  workflow,
  ui,
}: {
  workflow: WorkflowData;
  ui: ImageWorkflowUi;
}) {
  const [values, setValues] = useState<Record<string, string>>(() =>
    initialValues(workflow, ui),
  );
  const [uploads, setUploads] = useState<PickedUpload[]>([]);
  const [fileErrors, setFileErrors] = useState<string[]>([]);
  const [formError, setFormError] = useState("");
  const [phase, setPhase] = useState<
    "idle" | "running" | "completed" | "failed" | "cancelled"
  >("idle");
  const [errorMessage, setErrorMessage] = useState("");
  const [progress, setProgress] = useState(0);
  const [stepStates, setStepStates] = useState<Record<string, StepState>>({});
  const [runResult, setRunResult] = useState<WorkflowRunResult | null>(null);
  const [output, setOutput] = useState<OutputFile | null>(null);
  const [outputUrl, setOutputUrl] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const resultRef = useRef<HTMLElement>(null);
  const uploadCounter = useRef(0);

  useEffect(() => {
    return () => {
      if (outputUrl) URL.revokeObjectURL(outputUrl);
    };
  }, [outputUrl]);

  useEffect(() => {
    if (phase === "completed" || phase === "failed" || phase === "cancelled") {
      resultRef.current?.focus({ preventScroll: false });
    }
  }, [phase]);

  const busy = phase === "running";
  const maxFiles = ui.fileMode === "multi" ? 20 : 1;
  const availability = useMemo(() => {
    const missing = ui.fields
      .filter((field) => values[field.key] === "")
      .map((field) => field.label);
    return missing;
  }, [ui.fields, values]);

  function resetResult() {
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setOutputUrl(null);
    setOutput(null);
    setRunResult(null);
    setErrorMessage("");
    setFormError("");
    setProgress(0);
    setPhase("idle");
    setStepStates({});
  }

  async function autoFillForImage(bytes: Uint8Array) {
    if (!ui.autoFill) return;
    try {
      const engine = await import("@utilora/image-engine");
      const info = engine.inspectImage(bytes);
      if (!info.width || !info.height) return;
      if (ui.autoFill === "dimensions-crop") {
        setValues((current) => ({
          ...current,
          x: "0",
          y: "0",
          width: String(info.width),
          height: String(info.height),
        }));
      } else if (ui.autoFill === "center-region") {
        const width = Math.max(1, Math.round(info.width * 0.5));
        const height = Math.max(1, Math.round(info.height * 0.5));
        const x = Math.max(0, Math.floor((info.width - width) / 2));
        const y = Math.max(0, Math.floor((info.height - height) / 2));
        setValues((current) => ({
          ...current,
          regions: JSON.stringify([{ x, y, width, height }]),
        }));
      }
    } catch {
      // Auto-fill is a convenience; validation errors appear when Run is pressed.
    }
  }

  async function handleFiles(event: ChangeEvent<HTMLInputElement>) {
    const incoming = Array.from(event.target.files ?? []);
    event.target.value = "";
    if (incoming.length === 0) return;
    resetResult();
    const nextErrors: string[] = [];
    const accepted: PickedUpload[] = [];
    const current = ui.fileMode === "multi" ? uploads : [];
    for (const file of incoming) {
      if (current.length + accepted.length >= maxFiles) {
        nextErrors.push(
          `You can add at most ${maxFiles} image${maxFiles === 1 ? "" : "s"} to this workflow.`,
        );
        break;
      }
      if (file.size > WORKFLOW_FILE_POLICY.maxBytes) {
        nextErrors.push(
          `“${file.name}” is ${formatBytes(file.size)}. The maximum is ${formatBytes(WORKFLOW_FILE_POLICY.maxBytes)}.`,
        );
        continue;
      }
      const bytes = new Uint8Array(await file.arrayBuffer());
      const checked = validateFile(
        { bytes, name: file.name, mime: file.type },
        WORKFLOW_FILE_POLICY,
      );
      if (!checked.valid) {
        nextErrors.push(
          `“${file.name}” could not be used: ${checked.issues
            .map((issue) => issue.message)
            .join(" ")}`,
        );
        continue;
      }
      accepted.push({
        key: `upload-${++uploadCounter.current}`,
        name: file.name,
        mime: checked.detected.mime,
        size: bytes.length,
        bytes,
      });
    }
    if (accepted.length > 0) {
      const combined =
        ui.fileMode === "multi" ? [...uploads, ...accepted] : [accepted[0]!];
      setUploads(combined);
      setFileErrors(nextErrors);
      await autoFillForImage(combined[0]!.bytes);
    } else {
      setFileErrors(nextErrors);
    }
  }

  function removeUpload(key: string) {
    resetResult();
    setUploads((current) => current.filter((item) => item.key !== key));
  }

  function buildInputs(seededIds: string[]) {
    const inputs: Record<string, unknown> = {};
    for (const field of ui.fields) {
      const raw = values[field.key] ?? "";
      if (field.kind === "number") {
        const parsed = Number(raw);
        if (!Number.isFinite(parsed)) {
          throw new Error(`Enter a valid number for “${field.label}”.`);
        }
        if (field.min !== undefined && parsed < field.min)
          throw new Error(`“${field.label}” must be at least ${field.min}.`);
        if (field.max !== undefined && parsed > field.max)
          throw new Error(`“${field.label}” must be at most ${field.max}.`);
        inputs[field.key] = parsed;
      } else {
        const trimmed = raw.trim();
        if (!trimmed && field.kind !== "textarea")
          throw new Error(`Enter a value for “${field.label}”.`);
        if (
          field.kind === "select" &&
          !field.options?.some((o) => o.value === trimmed)
        )
          throw new Error(`Choose a valid option for “${field.label}”.`);
        inputs[field.key] = field.kind === "textarea" ? raw : trimmed;
      }
    }
    if (ui.fileMode === "multi") {
      inputs.files = uploads.map((item, index) => ({
        name: item.name,
        fileId: seededIds[index],
      }));
    } else {
      inputs.fileId = seededIds[0];
    }
    for (const field of ui.fields) {
      if (field.key !== "regions") continue;
      try {
        const parsed = JSON.parse(String(inputs.regions)) as unknown;
        if (!Array.isArray(parsed) || parsed.length === 0)
          throw new Error("empty");
      } catch {
        throw new Error(
          'Enter a JSON array of at least one {"x","y","width","height"} region.',
        );
      }
    }
    return inputs;
  }

  async function runWorkflowNow() {
    if (busy || uploads.length === 0) return;
    setFormError("");
    setErrorMessage("");
    setFileErrors([]);
    if (outputUrl) URL.revokeObjectURL(outputUrl);
    setOutputUrl(null);
    setOutput(null);
    setRunResult(null);
    setProgress(0);
    setStepStates(
      Object.fromEntries(workflow.steps.map((step) => [step.id, "pending"])),
    );
    const controller = new AbortController();
    abortRef.current = controller;
    setPhase("running");
    const started = performance.now();
    let seededIds: string[] = [];
    try {
      for (const upload of uploads) {
        const record = await webFiles.write(
          upload.bytes,
          upload.name,
          upload.mime,
        );
        seededIds.push(record.id);
      }
      const inputs = buildInputs(seededIds);
      const { runWorkflow } = await import("@utilora/workflow-engine");
      const result = await runWorkflow(workflow as WorkflowDefinition, {
        environment: "browser",
        randomUUID: () => crypto.randomUUID(),
        inputs,
        files: webFiles.executionFilesWithCleanup(),
        signal: controller.signal,
        onStepState: (stepId, state) => {
          setStepStates((current) => ({
            ...current,
            [stepId]:
              state === "running" ||
              state === "completed" ||
              state === "failed" ||
              state === "skipped" ||
              state === "pending"
                ? state
                : "failed",
          }));
        },
        onProgress: (next) => setProgress(next.percent),
      });
      setRunResult(result);
      setProgress(100);
      const outputId =
        typeof result.outputs.fileId === "string"
          ? result.outputs.fileId
          : null;
      const format = String(result.outputs.format ?? "png");
      const filename =
        typeof result.outputs.filename === "string" &&
        result.outputs.filename.trim()
          ? result.outputs.filename
          : `workflow-result.${format === "jpeg" ? "jpg" : format}`;
      if (result.state === "completed" && outputId) {
        const bytes = await webFiles.readFile(outputId);
        const mime =
          typeof result.outputs.mime === "string"
            ? result.outputs.mime
            : mimeForFormat(format);
        const file: OutputFile = { bytes, filename, format, mime };
        const blob = new Blob([new Uint8Array(bytes)], { type: mime });
        setOutput(file);
        setOutputUrl(URL.createObjectURL(blob));
        setPhase("completed");
        recordWorkflowRun({
          workflowId: workflow.id,
          workflowName: workflow.name,
          state: "completed",
          durationMs: result.durationMs,
        });
      } else if (result.state === "cancelled") {
        setPhase("cancelled");
        setErrorMessage("Workflow cancelled. Temporary files were cleaned up.");
        recordWorkflowRun({
          workflowId: workflow.id,
          workflowName: workflow.name,
          state: "failed",
          durationMs: result.durationMs,
        });
      } else {
        const firstError =
          Object.values(result.outputErrors)[0] ??
          Object.values(result.stepResults).find(
            (step) => step.state === "failed" && step.error,
          )?.error?.message;
        setPhase("failed");
        setErrorMessage(
          firstError
            ? `The workflow stopped before completing: ${firstError}`
            : "The workflow could not finish. Check the inputs and try again.",
        );
        recordWorkflowRun({
          workflowId: workflow.id,
          workflowName: workflow.name,
          state: "failed",
          durationMs: result.durationMs,
        });
      }
    } catch (error) {
      const aborted = controller.signal.aborted;
      setPhase(aborted ? "cancelled" : "failed");
      setErrorMessage(
        aborted
          ? "Workflow cancelled. Temporary files were cleaned up."
          : error instanceof Error
            ? error.message
            : "The workflow could not run. Check the inputs and try again.",
      );
      recordWorkflowRun({
        workflowId: workflow.id,
        workflowName: workflow.name,
        state: "failed",
        durationMs: Math.max(0, Math.round(performance.now() - started)),
      });
    } finally {
      if (seededIds.length > 0) {
        await webFiles.deleteMany(seededIds).catch(() => undefined);
      }
      seededIds = [];
      abortRef.current = null;
    }
  }

  function handleReset() {
    abortRef.current?.abort();
    resetResult();
    setUploads([]);
    setFileErrors([]);
    setValues(initialValues(workflow, ui));
    setStepStates({});
  }

  return (
    <>
      {fileErrors.length > 0 && (
        <div
          className="callout callout-warning"
          role="alert"
          style={{ marginBottom: 16 }}
        >
          <AlertTriangle size={18} aria-hidden="true" />
          <div>
            {fileErrors.map((message) => (
              <div key={message}>{message}</div>
            ))}
          </div>
        </div>
      )}
      <div className="tool-workbench">
        <form
          className="tool-panel"
          onSubmit={(event) => {
            event.preventDefault();
            if (availability.length > 0) {
              setFormError(
                `Complete the required fields: ${availability.join(", ")}.`,
              );
              return;
            }
            void runWorkflowNow();
          }}
          noValidate
        >
          <div className="tool-panel-head">
            <div>
              <h2>{ui.title}</h2>
              <p>{ui.description}</p>
            </div>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={handleReset}
              disabled={busy && uploads.length === 0}
            >
              <RotateCcw size={14} aria-hidden="true" />
              Reset
            </button>
          </div>

          <div className="tool-form">
            <div className="field">
              <label
                className="field-label"
                htmlFor={`workflow-files-${workflow.id}`}
              >
                {ui.fileLabel}
                <small>
                  {ui.fileMode === "multi"
                    ? `${uploads.length}/20 images selected · up to 16 MB each`
                    : "1 image · up to 16 MB"}
                </small>
              </label>
              <input
                id={`workflow-files-${workflow.id}`}
                className="input"
                type="file"
                accept={ACCEPT}
                multiple={ui.fileMode === "multi"}
                onChange={(event) => void handleFiles(event)}
                aria-describedby={`workflow-file-hint-${workflow.id}`}
              />
              <span
                className="field-hint"
                id={`workflow-file-hint-${workflow.id}`}
              >
                {ui.fileHint}
              </span>
              {uploads.length > 0 && (
                <ul
                  className="image-workflow-upload-list"
                  aria-label="Selected files"
                >
                  {uploads.map((upload) => (
                    <li key={upload.key} className="image-workflow-upload">
                      <FileImage size={16} aria-hidden="true" />
                      <span className="image-workflow-upload-name">
                        <strong>{upload.name}</strong>
                        <small>
                          {formatBytes(upload.size)} · {upload.mime}
                        </small>
                      </span>
                      <button
                        type="button"
                        className="icon-button"
                        onClick={() => removeUpload(upload.key)}
                        aria-label={`Remove ${upload.name}`}
                        disabled={busy}
                      >
                        <X size={15} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {ui.fields.map((field) => {
              const id = `workflow-field-${workflow.id}-${field.key}`;
              const hint = field.hint ? `${id}-hint` : undefined;
              return (
                <div className="field" key={field.key}>
                  <label className="field-label" htmlFor={id}>
                    {field.label}
                  </label>
                  {field.kind === "select" ? (
                    <select
                      id={id}
                      className="select"
                      value={values[field.key] ?? ""}
                      onChange={(event) => {
                        setValues((current) => ({
                          ...current,
                          [field.key]: event.target.value,
                        }));
                        setFormError("");
                      }}
                      aria-describedby={hint}
                      disabled={busy}
                    >
                      {field.options?.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  ) : field.kind === "textarea" ? (
                    <textarea
                      id={id}
                      className="textarea-code"
                      rows={4}
                      value={values[field.key] ?? ""}
                      onChange={(event) => {
                        setValues((current) => ({
                          ...current,
                          [field.key]: event.target.value,
                        }));
                        setFormError("");
                      }}
                      aria-describedby={hint}
                      disabled={busy}
                      spellCheck={false}
                    />
                  ) : (
                    <input
                      id={id}
                      className="input"
                      type={field.kind === "number" ? "number" : "text"}
                      value={values[field.key] ?? ""}
                      min={field.min}
                      max={field.max}
                      step={field.step}
                      onChange={(event) => {
                        setValues((current) => ({
                          ...current,
                          [field.key]: event.target.value,
                        }));
                        setFormError("");
                      }}
                      aria-describedby={hint}
                      disabled={busy}
                      autoComplete="off"
                    />
                  )}
                  {field.hint && (
                    <span className="field-hint" id={hint}>
                      {field.hint}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {formError && (
            <p className="form-error" role="alert" style={{ marginTop: 14 }}>
              {formError}
            </p>
          )}
          <div className="tool-run-row" style={{ marginTop: 18 }}>
            <button
              type="submit"
              className="button button-primary button-large"
              disabled={busy}
            >
              {busy ? (
                <>
                  <LoaderCircle size={17} className="spin" aria-hidden="true" />
                  Running workflow…
                </>
              ) : (
                <>
                  <WorkflowIcon size={17} aria-hidden="true" />
                  Run workflow
                </>
              )}
            </button>
            <button
              type="button"
              className="button button-secondary"
              disabled={!busy}
              onClick={() => abortRef.current?.abort()}
            >
              Cancel
            </button>
          </div>
          {busy && (
            <div className="stack-sm" style={{ marginTop: 12 }} role="status">
              <span className="status-line">
                <LoaderCircle size={15} className="spin" aria-hidden="true" />
                Running {workflow.steps.length} local steps…{" "}
                {Math.round(progress)}%
              </span>
              <div
                className="progress-track"
                role="progressbar"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progress)}
                aria-label="Workflow progress"
              >
                <div
                  className="progress-bar"
                  style={{ width: `${Math.max(4, progress)}%` }}
                />
              </div>
            </div>
          )}
        </form>

        <section
          className="tool-panel image-workflow-result"
          aria-live="polite"
          aria-label="Workflow result"
          tabIndex={-1}
          ref={resultRef}
        >
          <div className="tool-panel-head">
            <div>
              <h2>Workflow result</h2>
              <p>{ui.outputHint}</p>
            </div>
          </div>

          <ol className="image-workflow-steps" aria-label="Workflow steps">
            {workflow.steps.map((step, index) => {
              const state: StepState =
                stepStates[step.id] ??
                (runResult?.stepResults[step.id]?.state as
                  StepState | undefined) ??
                "pending";
              const detail = runResult?.stepResults[step.id] as
                RunStepResult | undefined;
              return (
                <li
                  key={step.id}
                  className={`image-workflow-step is-${state}`}
                  data-step-state={state}
                >
                  <span className="image-workflow-step-icon" aria-hidden="true">
                    {state === "completed" ? (
                      <CheckCircle2 size={16} />
                    ) : state === "failed" || state === "cancelled" ? (
                      <XCircle size={16} />
                    ) : state === "running" ? (
                      <LoaderCircle size={16} className="spin" />
                    ) : (
                      <span>{index + 1}</span>
                    )}
                  </span>
                  <div className="image-workflow-step-copy">
                    <strong>
                      {step.id}{" "}
                      <code className="image-workflow-tool-id">
                        {step.toolId}
                      </code>
                    </strong>
                    <small>
                      {stepStateLabel(state)}
                      {detail && detail.durationMs > 0
                        ? ` · ${detail.durationMs} ms`
                        : ""}
                      {detail?.error ? ` · ${detail.error.message}` : ""}
                    </small>
                  </div>
                </li>
              );
            })}
          </ol>

          {phase === "completed" && output && outputUrl && (
            <div className="result-display image-workflow-output">
              <div className="metric-grid metric-grid-3">
                <div className="metric-card">
                  <span>Output file</span>
                  <strong>{output.filename}</strong>
                </div>
                <div className="metric-card">
                  <span>Format</span>
                  <strong>{output.format.toUpperCase()}</strong>
                </div>
                <div className="metric-card">
                  <span>Result size</span>
                  <strong>{formatBytes(output.bytes.length)}</strong>
                </div>
              </div>
              {isImageFormat(output.format) && (
                <figure className="image-workflow-preview">
                  <img
                    src={outputUrl}
                    alt={`Workflow output preview: ${output.filename}`}
                  />
                  <figcaption>
                    {output.filename} · {formatBytes(output.bytes.length)}
                  </figcaption>
                </figure>
              )}
              {output.format === "pdf" && (
                <iframe
                  className="processing-pdf-frame image-workflow-pdf"
                  src={outputUrl}
                  title={`Workflow PDF output: ${output.filename}`}
                />
              )}
              {output.format === "zip" && (
                <div className="callout" style={{ marginTop: 12 }}>
                  <FileImage size={18} aria-hidden="true" />
                  <div>
                    <strong>ZIP archive ready</strong>
                    <div>
                      {output.filename} · {formatBytes(output.bytes.length)}.
                      Download the archive to inspect every optimized file.
                    </div>
                  </div>
                </div>
              )}
              <div className="tool-run-row" style={{ marginTop: 14 }}>
                <a
                  className="button button-primary image-workflow-download"
                  href={outputUrl}
                  download={output.filename}
                  onClick={() =>
                    recordDownload({
                      toolId: `workflow:${workflow.id}`,
                      toolName: `Workflow: ${workflow.name}`,
                      filename: output.filename,
                    })
                  }
                >
                  <Download size={16} aria-hidden="true" />
                  Download result
                </a>
                <button
                  type="button"
                  className="button button-secondary"
                  onClick={handleReset}
                >
                  <RotateCcw size={15} aria-hidden="true" />
                  Start over
                </button>
              </div>
              {runResult && (
                <p className="muted small" style={{ marginTop: 10 }}>
                  Completed locally in {runResult.durationMs} ms ·{" "}
                  {runResult.completedSteps}/{workflow.steps.length} steps.
                </p>
              )}
            </div>
          )}

          {phase === "failed" && (
            <div
              className="callout callout-warning"
              role="alert"
              style={{ marginTop: 14 }}
            >
              <AlertTriangle size={18} aria-hidden="true" />
              <div>
                <strong>Workflow did not complete</strong>
                <div>{errorMessage}</div>
              </div>
            </div>
          )}

          {phase === "cancelled" && (
            <div className="callout" role="status" style={{ marginTop: 14 }}>
              <XCircle size={18} aria-hidden="true" />
              <div>
                <strong>Workflow cancelled</strong>
                <div>{errorMessage}</div>
              </div>
            </div>
          )}

          {phase === "idle" && (
            <p className="muted small" style={{ marginTop: 14 }}>
              Choose an image and run the workflow to see real step results and
              a downloadable output. Nothing runs until you press Run workflow.
            </p>
          )}
        </section>
      </div>
    </>
  );
}
