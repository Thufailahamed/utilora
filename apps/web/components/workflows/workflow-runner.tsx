"use client";

import { useRef, useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  LoaderCircle,
  RotateCcw,
  Workflow as WorkflowIcon,
} from "lucide-react";
import { Badge, Callout } from "@/components/ui/primitives";
import { CopyButton } from "@/components/ui/copy-button";
import { recordWorkflowRun } from "@/lib/local-store";

type Completed = { formatted: string; checksum: string; durationMs: number };

export function WorkflowRunner({
  workflowId,
  workflowName,
}: {
  workflowId: string;
  workflowName: string;
}) {
  const [text, setText] = useState('{"name":"ZappyKit"}');
  const [result, setResult] = useState<Completed | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  async function run() {
    if (busy) return;
    setError("");
    setResult(null);
    const controller = new AbortController();
    abortRef.current = controller;
    setBusy(true);
    const started = performance.now();
    try {
      // The engine brings the whole tool registry, so it is loaded on use.
      const { formattedJsonChecksum } =
        await import("@utilora/workflow-engine");
      const outcome = await formattedJsonChecksum(text, {
        environment: "browser",
        randomUUID: () => crypto.randomUUID(),
        signal: controller.signal,
      });
      const durationMs = Math.max(0, Math.round(performance.now() - started));
      if (outcome.state === "completed") {
        setResult({
          formatted: outcome.formatted,
          checksum: outcome.checksum,
          durationMs,
        });
        recordWorkflowRun({
          workflowId,
          workflowName,
          state: "completed",
          durationMs,
        });
      } else if (outcome.state === "cancelled") {
        setError("Workflow cancelled.");
      } else {
        setError(
          outcome.error.code === "EXECUTION_FAILED"
            ? "The workflow could not finish. Check that the input is valid JSON, then run it again."
            : outcome.error.message,
        );
        recordWorkflowRun({
          workflowId,
          workflowName,
          state: "failed",
          durationMs,
        });
      }
    } catch {
      setError(
        "The workflow could not run in this browser. Reload and try again.",
      );
    } finally {
      setBusy(false);
      abortRef.current = null;
    }
  }

  function reset() {
    abortRef.current?.abort();
    setText('{"name":"ZappyKit"}');
    setResult(null);
    setError("");
  }

  return (
    <>
      <div className="callout callout-accent" style={{ marginBottom: 16 }}>
        <WorkflowIcon size={18} aria-hidden="true" />
        <div>
          <strong>Two-step reference workflow</strong>
          <div>
            Step 1: format JSON with the canonical JSON formatter. Step 2:
            generate a SHA-256 checksum of the formatted result. Execution
            metadata is saved locally; input and output are not stored in
            history.
          </div>
        </div>
      </div>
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
              <p>
                Enter JSON. The formatted text is passed to the checksum step.
              </p>
            </div>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={reset}
            >
              <RotateCcw size={14} aria-hidden="true" />
              Reset
            </button>
          </div>
          <div className="tool-form">
            <div className="field">
              <label
                className="field-label"
                htmlFor={`workflow-text-${workflowId}`}
              >
                JSON input
                <small>UTF-8 text</small>
              </label>
              <textarea
                id={`workflow-text-${workflowId}`}
                className="textarea-code"
                rows={11}
                value={text}
                spellCheck={false}
                onChange={(event) => {
                  setText(event.target.value);
                  setError("");
                  setResult(null);
                }}
              />
            </div>
            <div className="field">
              <span className="field-hint">Examples</span>
              <div className="chip-row">
                {[
                  ['{"name":"ZappyKit"}', "Object"],
                  ['[{"id":1},{"id":2}]', "Array of objects"],
                  ['{"valid":true,"count":3}', "Nested values"],
                ].map(([value, label]) => (
                  <button
                    key={label}
                    type="button"
                    className="chip"
                    onClick={() => {
                      setText(value!);
                      setError("");
                      setResult(null);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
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
                "Format and checksum"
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
                Running local workflow steps…
              </span>
              <div className="progress-track" aria-hidden="true">
                <div className="progress-bar" />
              </div>
            </div>
          )}
        </form>

        <section className="tool-panel" aria-live="polite">
          <div className="tool-panel-head">
            <div>
              <h2>Workflow output</h2>
              <p>
                {result
                  ? "Formatted JSON and checksum from the completed workflow."
                  : "Run the workflow to see both step outputs."}
              </p>
            </div>
            <Badge tone="neutral">Runs locally</Badge>
          </div>
          {result ? (
            <>
              <div className="row" style={{ marginBottom: 10 }}>
                <Badge tone="success">
                  <CheckCircle2 size={13} aria-hidden="true" />
                  Completed
                </Badge>
                <Badge tone="neutral">
                  <Clock size={12} aria-hidden="true" />
                  {result.durationMs < 1 ? "< 1 ms" : `${result.durationMs} ms`}
                </Badge>
              </div>
              <p className="eyebrow" style={{ marginBottom: 6 }}>
                Step 1 · Formatted JSON
              </p>
              <pre className="code-output" tabIndex={0}>
                {result.formatted}
              </pre>
              <div className="row" style={{ marginTop: 8 }}>
                <CopyButton
                  text={result.formatted}
                  label="Copy formatted JSON"
                  className="button button-secondary button-small"
                />
              </div>
              <p className="eyebrow" style={{ margin: "18px 0 6px" }}>
                Step 2 · SHA-256 checksum
              </p>
              <pre
                className="code-output"
                style={{ wordBreak: "break-all" }}
                tabIndex={0}
              >
                {result.checksum}
              </pre>
              <div className="row" style={{ marginTop: 8 }}>
                <CopyButton
                  text={result.checksum}
                  label="Copy checksum"
                  className="button button-secondary button-small"
                />
                <span className="status-line">
                  <ArrowRight size={14} aria-hidden="true" />
                  Run metadata saved to local history
                </span>
              </div>
            </>
          ) : (
            <div className="result-empty">
              <span className="result-empty-icon" aria-hidden="true">
                <WorkflowIcon size={21} />
              </span>
              <strong style={{ color: "var(--text)" }}>
                Your workflow output will appear here.
              </strong>
              <span>
                The example JSON is loaded. Run the workflow to format it and
                compute the checksum in your browser.
              </span>
            </div>
          )}
        </section>
      </div>
      {!result && !error && (
        <div style={{ marginTop: 16 }}>
          <Callout title="Privacy note" tone="neutral">
            The reference workflow runs locally. Only run metadata (state,
            duration and time) is added to local execution history; the JSON
            input and checksum result are not stored there.
          </Callout>
        </div>
      )}
    </>
  );
}
