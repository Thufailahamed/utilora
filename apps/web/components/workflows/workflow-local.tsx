"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Plus,
  Trash2,
  Workflow as WorkflowIcon,
} from "lucide-react";
import {
  Badge,
  Callout,
  EmptyState,
  Skeleton,
} from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import {
  BUILT_IN_WORKFLOW_ID,
  clearWorkflowRuns,
  createWorkflow,
  readWorkflowRuns,
  readWorkflows,
  useHydrated,
  useLocalValue,
  type WorkflowDefinition,
} from "@/lib/local-store";
import { formatDateTime } from "@/lib/format";
import { WorkflowRunner } from "./workflow-runner";

export const BUILT_IN_WORKFLOW_NAME = "JSON format & SHA-256 checksum";

function resolveWorkflow(
  id: string,
  workflows: WorkflowDefinition[],
): WorkflowDefinition | null {
  if (id === BUILT_IN_WORKFLOW_ID)
    return {
      id: BUILT_IN_WORKFLOW_ID,
      name: BUILT_IN_WORKFLOW_NAME,
      template: "json-checksum",
      createdAt: 0,
    };
  return workflows.find((workflow) => workflow.id === id) ?? null;
}

export function WorkflowDetail({ id }: { id: string }) {
  const hydrated = useHydrated();
  const workflows = useLocalValue(readWorkflows, []);
  const runs = useLocalValue(() => readWorkflowRuns(id), []);
  const workflow = resolveWorkflow(id, workflows);

  if (!hydrated && id !== BUILT_IN_WORKFLOW_ID) {
    return (
      <div className="workspace-panel">
        <Skeleton lines={5} />
      </div>
    );
  }

  if (!workflow) {
    return (
      <EmptyState
        icon={<WorkflowIcon size={22} />}
        title="Workflow not found"
        description="This workflow is not the built-in template and is not saved in this browser. It may have been deleted or created on another device."
        actions={
          <>
            <Link href="/workflows/new" className="button button-primary">
              <Plus size={16} aria-hidden="true" />
              Create a workflow
            </Link>
            <Link href="/workflows" className="button button-secondary">
              Back to workflows
            </Link>
          </>
        }
      />
    );
  }

  return (
    <>
      <header className="page-header" style={{ paddingTop: 4 }}>
        <div className="page-header-copy">
          <p className="eyebrow">Workflow · local execution</p>
          <h1 style={{ fontSize: "clamp(34px, 4.6vw, 52px)" }}>
            {workflow.name}
          </h1>
          <p className="page-intro">
            Format JSON and generate its SHA-256 checksum in one local run.
            {id === BUILT_IN_WORKFLOW_ID
              ? " This is the built-in reference template."
              : " This is a locally saved workflow instance."}
          </p>
          <div className="row" style={{ marginTop: 14 }}>
            <Badge tone="accent">2 steps</Badge>
            <Badge tone="neutral">Runs locally</Badge>
            <Badge tone="neutral">
              {runs.length} local {runs.length === 1 ? "run" : "runs"}
            </Badge>
            {id !== BUILT_IN_WORKFLOW_ID && (
              <Badge tone="outline">Saved in this browser</Badge>
            )}
          </div>
        </div>
        <div className="page-header-actions">
          <Link
            href={`/workflows/${encodeURIComponent(id)}/executions`}
            className="button button-secondary"
          >
            <Clock size={16} aria-hidden="true" />
            Execution history
          </Link>
          <Link href="/workflows/new" className="button button-primary">
            <Plus size={16} aria-hidden="true" />
            New workflow
          </Link>
        </div>
      </header>
      <WorkflowRunner workflowId={workflow.id} workflowName={workflow.name} />
    </>
  );
}

export function WorkflowExecutions({ id }: { id: string }) {
  const hydrated = useHydrated();
  const workflows = useLocalValue(readWorkflows, []);
  const runs = useLocalValue(() => readWorkflowRuns(id), []);
  const [confirmClear, setConfirmClear] = useState(false);
  const { notify } = useToast();
  const workflow = resolveWorkflow(id, workflows);

  if (!hydrated && id !== BUILT_IN_WORKFLOW_ID) {
    return (
      <div className="workspace-panel">
        <Skeleton lines={4} />
      </div>
    );
  }

  if (!workflow) {
    return (
      <EmptyState
        icon={<WorkflowIcon size={22} />}
        title="Workflow not found"
        description="Execution history is unavailable because this workflow is not saved in this browser."
        actions={
          <Link href="/workflows" className="button button-primary">
            Back to workflows
          </Link>
        }
      />
    );
  }

  return (
    <>
      <header className="page-header" style={{ paddingTop: 4 }}>
        <div className="page-header-copy">
          <p className="eyebrow">Execution history</p>
          <h1 style={{ fontSize: "clamp(34px, 4.6vw, 52px)" }}>
            {workflow.name}
          </h1>
          <p className="page-intro">
            Local metadata for runs of this workflow. Input JSON and output
            checksums are intentionally not stored in history.
          </p>
          <div className="row" style={{ marginTop: 14 }}>
            <Badge tone="neutral">
              {runs.length} {runs.length === 1 ? "run" : "runs"}
            </Badge>
            <Badge tone="accent">Metadata only</Badge>
          </div>
        </div>
        <div className="page-header-actions">
          <Link
            href={`/workflows/${encodeURIComponent(id)}`}
            className="button button-secondary"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            Back to workflow
          </Link>
          {runs.length > 0 && (
            <button
              type="button"
              className="button button-outline-danger"
              onClick={() => setConfirmClear(true)}
            >
              <Trash2 size={16} aria-hidden="true" />
              Clear history
            </button>
          )}
        </div>
      </header>

      {runs.length === 0 ? (
        <EmptyState
          icon={<Clock size={22} />}
          title="No executions recorded yet"
          description="Run this workflow once and its completion state, duration and time will appear here. No input or output content is saved."
          actions={
            <Link
              href={`/workflows/${encodeURIComponent(id)}`}
              className="button button-primary"
            >
              Open workflow
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
          }
        />
      ) : (
        <div className="workspace-panel">
          <div
            className="table-wrap"
            tabIndex={0}
            role="region"
            aria-label="Scrollable data table"
          >
            <table className="data-table">
              <thead>
                <tr>
                  <th>Run</th>
                  <th>Status</th>
                  <th>Duration</th>
                  <th>Finished</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run, index) => (
                  <tr key={run.id}>
                    <td>
                      <code>{run.id.slice(0, 8)}</code>
                      {index === 0 && (
                        <span
                          className="badge badge-accent"
                          style={{ marginLeft: 8 }}
                        >
                          Latest
                        </span>
                      )}
                    </td>
                    <td>
                      <Badge
                        tone={run.state === "completed" ? "success" : "danger"}
                      >
                        {run.state === "completed" && (
                          <CheckCircle2 size={12} aria-hidden="true" />
                        )}
                        {run.state}
                      </Badge>
                    </td>
                    <td>{run.durationMs} ms</td>
                    <td>{formatDateTime(run.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="muted small" style={{ marginTop: 14 }}>
        <Link
          href="/workspace/workflows"
          style={{ textDecoration: "underline", textUnderlineOffset: 3 }}
        >
          Open workflow workspace
        </Link>{" "}
        to see every saved workflow in this browser.
      </p>

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => {
          clearWorkflowRuns(id);
          notify("Workflow execution history cleared.");
        }}
        title="Clear execution history?"
        description="This removes the local run metadata for this workflow. The workflow itself and your saved workspace data are not affected."
        confirmLabel="Clear history"
      />
    </>
  );
}

export function NewWorkflowForm() {
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const router = useRouter();
  const { notify } = useToast();

  function create() {
    try {
      const workflow = createWorkflow(name);
      notify(`Workflow “${workflow.name}” saved locally.`);
      router.push(`/workflows/${workflow.id}`);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "The workflow could not be saved.",
      );
    }
  }

  return (
    <div className="tool-workbench">
      <form
        className="tool-panel"
        onSubmit={(event) => {
          event.preventDefault();
          create();
        }}
        noValidate
      >
        <div className="tool-panel-head">
          <div>
            <h2>Workflow details</h2>
            <p>Save a named instance of the implemented workflow template.</p>
          </div>
        </div>
        <div className="tool-form">
          <div className="field">
            <label className="field-label" htmlFor="workflow-name">
              Workflow name
              <small>Required</small>
            </label>
            <input
              id="workflow-name"
              className="input"
              value={name}
              maxLength={80}
              placeholder="e.g. Release JSON checksum"
              onChange={(event) => {
                setName(event.target.value);
                setError("");
              }}
              aria-invalid={Boolean(error) || undefined}
            />
            {error && (
              <span className="field-error" role="alert">
                {error}
              </span>
            )}
          </div>
          <div className="field">
            <span className="field-label">Template</span>
            <div className="callout callout-accent">
              <WorkflowIcon size={18} aria-hidden="true" />
              <div>
                <strong>JSON format &amp; SHA-256 checksum</strong>
                <div>
                  Step 1: JSON formatter (format mode). Step 2: SHA-256 checksum
                  of the formatted JSON. This is the only implemented workflow
                  template.
                </div>
              </div>
            </div>
          </div>
        </div>
        <div className="tool-run-row" style={{ marginTop: 18 }}>
          <button type="submit" className="button button-primary button-large">
            <Plus size={17} aria-hidden="true" />
            Save workflow locally
          </button>
          <Link href="/workflows" className="button button-secondary">
            Cancel
          </Link>
        </div>
      </form>
      <aside className="tool-panel">
        <div className="tool-panel-head">
          <div>
            <h2>What happens next</h2>
            <p>Local-first workflow boundaries for Phase 1.</p>
          </div>
        </div>
        <div className="stack">
          <Callout title="No fake builder" tone="neutral">
            A visual multi-step workflow editor is not part of Phase 1. “New
            workflow” creates a named local instance of the verified template so
            you can organize runs and execution history.
          </Callout>
          <Callout title="Sensitive input is not retained" tone="neutral">
            Workflow execution history stores only state, duration and time.
            Your JSON input and checksum output stay in the runner unless you
            copy them.
          </Callout>
          <div className="row">
            <Link
              href="/workflows/templates"
              className="button button-secondary button-small"
            >
              View templates
            </Link>
            <Link
              href="/developers/docs"
              className="button button-ghost button-small"
            >
              Developer portal
            </Link>
          </div>
        </div>
      </aside>
    </div>
  );
}

export function WorkflowsOverviewLocal() {
  const workflows = useLocalValue(readWorkflows, []);
  const runs = useLocalValue(readWorkflowRuns, []);

  return (
    <div className="workspace-panel">
      <div className="workspace-panel-head">
        <div>
          <h2>Your local workflows</h2>
          <p>
            {workflows.length} saved{" "}
            {workflows.length === 1 ? "workflow" : "workflows"} · {runs.length}{" "}
            recorded {runs.length === 1 ? "run" : "runs"}
          </p>
        </div>
        <Link
          href="/workflows/my-workflows"
          className="button button-ghost button-small"
        >
          View all
          <ArrowRight size={14} aria-hidden="true" />
        </Link>
      </div>
      {workflows.length === 0 ? (
        <EmptyState
          compact
          icon={<WorkflowIcon size={20} />}
          title="No saved workflows yet"
          description="Try the built-in reference workflow, or save a named local instance for your own run history."
          actions={
            <>
              <Link
                href={`/workflows/${BUILT_IN_WORKFLOW_ID}`}
                className="button button-primary button-small"
              >
                Open reference workflow
              </Link>
              <Link
                href="/workflows/new"
                className="button button-secondary button-small"
              >
                New workflow
              </Link>
            </>
          }
        />
      ) : (
        <div className="workspace-list">
          {workflows.slice(0, 4).map((workflow) => {
            const workflowRuns = runs.filter(
              (run) => run.workflowId === workflow.id,
            );
            return (
              <Link
                key={workflow.id}
                href={`/workflows/${workflow.id}`}
                className="workspace-item"
                style={{ textDecoration: "none" }}
              >
                <span className="tool-icon" aria-hidden="true">
                  <WorkflowIcon size={20} />
                </span>
                <div className="workspace-item-main">
                  <div className="workspace-item-title">
                    <strong>{workflow.name}</strong>
                    <Badge tone="neutral">
                      {workflowRuns.length}{" "}
                      {workflowRuns.length === 1 ? "run" : "runs"}
                    </Badge>
                  </div>
                  <div className="workspace-item-meta">
                    <span>Saved {formatDateTime(workflow.createdAt)}</span>
                    <span>Local only</span>
                  </div>
                </div>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
