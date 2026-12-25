"use client";

import { useRef, useState } from "react";
import {
  CheckCircle2,
  CircleAlert,
  Clock,
  LoaderCircle,
  Play,
  RotateCcw,
  Workflow as WorkflowIcon,
} from "lucide-react";
import type {
  WorkflowDefinition,
  WorkflowRunResult,
} from "@utilora/workflow-engine";
import { Badge } from "@/components/ui/primitives";
import { CopyButton } from "@/components/ui/copy-button";
import { recordWorkflowRun } from "@/lib/local-store";
import type { GeneratorWorkflowUi } from "@/lib/generator-workflow-ui";

type InputValue = string | number;

export function GeneratorWorkflowRunner({
  workflow,
  ui,
}: {
  workflow: WorkflowDefinition;
  ui: GeneratorWorkflowUi;
}) {
  const [values, setValues] = useState<Record<string, InputValue>>(() =>
    Object.fromEntries(
      ui.inputs
        .filter((input) => input.defaultValue !== undefined)
        .map((input) => [input.key, input.defaultValue as InputValue]),
    ),
  );
  const [result, setResult] = useState<WorkflowRunResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  async function run() {
    if (busy) return;
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      // The engine brings the whole tool registry, so it is loaded on use.
      const { runWorkflow } = await import("@utilora/workflow-engine");
      const outcome = await runWorkflow(workflow, {
        environment: "browser",
        randomUUID: () => crypto.randomUUID(),
        inputs: values,
        signal: controller.signal,
      });
      setResult(outcome);
      recordWorkflowRun({
        workflowId: workflow.id,
        workflowName: workflow.name,
        state: outcome.state === "completed" ? "completed" : "failed",
        durationMs: Math.round(outcome.durationMs),
      });
      if (outcome.state === "failed") {
        const failed = Object.values(outcome.stepResults).find(
          (step) => step.state === "failed",
        );
        setError(
          failed?.error?.message ??
            "The workflow could not finish. Check the inputs and try again.",
        );
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The workflow failed.");
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  function reset() {
    abortRef.current?.abort();
    setValues(
      Object.fromEntries(
        ui.inputs
          .filter((input) => input.defaultValue !== undefined)
          .map((input) => [input.key, input.defaultValue as InputValue]),
      ),
    );
    setResult(null);
    setError("");
  }

  const steps = Object.values(result?.stepResults ?? {});

  return (
    <div className="tool-workbench">
      <form
        className="tool-panel"
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
        noValidate
      >
        <div className="tool-panel-head">
          <div>
            <h2>Workflow input</h2>
            <p>{ui.description}</p>
          </div>
          <button
            type="button"
            className="button button-ghost button-small"
            onClick={reset}
          >
            <RotateCcw size={14} aria-hidden="true" /> Reset
          </button>
        </div>
        <div className="tool-form">
          {ui.inputs.map((input) => (
            <div className="field" key={input.key}>
              <label
                className="field-label"
                htmlFor={`workflow-${workflow.id}-${input.key}`}
              >
                {input.label}
                {input.hint ? <small>{input.hint}</small> : null}
              </label>
              {input.kind === "textarea" ? (
                <textarea
                  id={`workflow-${workflow.id}-${input.key}`}
                  className="textarea-code"
                  rows={4}
                  value={String(values[input.key] ?? "")}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      [input.key]: event.target.value,
                    }))
                  }
                />
              ) : (
                <input
                  id={`workflow-${workflow.id}-${input.key}`}
                  className="input"
                  type={input.kind === "number" ? "number" : "text"}
                  value={values[input.key] ?? ""}
                  onChange={(event) =>
                    setValues((current) => ({
                      ...current,
                      [input.key]:
                        input.kind === "number"
                          ? Number(event.target.value)
                          : event.target.value,
                    }))
                  }
                />
              )}
            </div>
          ))}
        </div>
        {error && (
          <p className="form-error" role="alert" style={{ marginTop: 14 }}>
            {error}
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
                <Play size={17} aria-hidden="true" />
                {ui.runLabel}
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
          <span className="muted small" role="status">
            {busy ? "Executing local steps…" : "Runs in your browser"}
          </span>
        </div>
      </form>

      <section className="tool-panel" aria-live="polite">
        <div className="tool-panel-head">
          <div>
            <h2>Workflow output</h2>
            <p>
              {result
                ? `${result.completedSteps} step(s) completed · ${Math.round(result.durationMs)} ms`
                : "Run the workflow to see each step and final output."}
            </p>
          </div>
          <Badge
            tone={
              result
                ? result.state === "completed"
                  ? "success"
                  : "danger"
                : "neutral"
            }
          >
            {result ? result.state : "Not run"}
          </Badge>
        </div>

        {result && (
          <>
            <div className="row" style={{ marginBottom: 14, flexWrap: "wrap" }}>
              <Badge tone="neutral">
                <Clock size={12} aria-hidden="true" />
                {Math.round(result.durationMs)} ms
              </Badge>
              <Badge tone="neutral">{result.creditsUsed} credits</Badge>
              {result.partial && <Badge tone="danger">Partial result</Badge>}
            </div>

            {ui.outputs.map((output) => {
              const value = result.outputs[output.key];
              if (value === undefined) return null;
              const text =
                typeof value === "string"
                  ? value
                  : JSON.stringify(value, null, 2);
              return (
                <div key={output.key} style={{ marginBottom: 16 }}>
                  <p className="eyebrow" style={{ marginBottom: 6 }}>
                    {output.label}
                  </p>
                  <pre
                    className="code-output"
                    style={
                      output.kind === "code"
                        ? { maxHeight: 320, overflow: "auto" }
                        : undefined
                    }
                    tabIndex={0}
                  >
                    {text}
                  </pre>
                  <div className="row" style={{ marginTop: 6 }}>
                    <CopyButton
                      text={text}
                      label={`Copy ${output.label}`}
                      className="button button-secondary button-small"
                    />
                  </div>
                </div>
              );
            })}

            <details style={{ marginTop: 8 }}>
              <summary>Step results ({steps.length})</summary>
              <ol style={{ marginTop: 8 }}>
                {steps.map((step) => (
                  <li key={step.stepId} style={{ marginBottom: 6 }}>
                    <strong>{step.stepId}</strong> · {step.toolId} ·{" "}
                    {step.state} · {Math.round(step.durationMs)} ms
                    {step.error ? ` · ${step.error.message}` : ""}
                  </li>
                ))}
              </ol>
            </details>

            {Object.keys(result.outputErrors).length > 0 && (
              <div
                className="callout callout-warning"
                style={{ marginTop: 12 }}
              >
                <CircleAlert size={18} aria-hidden="true" />
                <div>
                  <strong>Output warnings</strong>
                  <ul>
                    {Object.entries(result.outputErrors).map(
                      ([key, message]) => (
                        <li key={key}>
                          {key}: {message}
                        </li>
                      ),
                    )}
                  </ul>
                </div>
              </div>
            )}
          </>
        )}

        {!result && !error && (
          <div className="result-empty">
            <span className="result-empty-icon" aria-hidden="true">
              <WorkflowIcon size={21} />
            </span>
            <strong style={{ color: "var(--text)" }}>
              Your workflow output will appear here.
            </strong>
            <span>
              The example values are loaded. Run the workflow to execute its
              steps locally.
            </span>
          </div>
        )}
        {result?.state === "completed" && (
          <p className="muted small" style={{ marginTop: 12 }}>
            <CheckCircle2 size={13} aria-hidden="true" /> Only run metadata is
            saved to local history; inputs and outputs are not stored.
          </p>
        )}
      </section>
    </div>
  );
}
