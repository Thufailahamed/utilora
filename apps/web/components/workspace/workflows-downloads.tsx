"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Download,
  Plus,
  Search,
  Trash2,
  Workflow,
  X,
} from "lucide-react";
import { getCatalogTool as getTool } from "@utilora/tool-registry/catalog";
import { EmptyState } from "@/components/ui/primitives";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { formatDateTime, toolHref } from "@/lib/format";
import {
  BUILT_IN_WORKFLOW_ID,
  clearDownloads,
  deleteWorkflow,
  readDownloads,
  readWorkflowRuns,
  readWorkflows,
  useLocalValue,
  type WorkflowDefinition,
} from "@/lib/local-store";

export function WorkspaceWorkflowsView() {
  const workflows = useLocalValue(readWorkflows, []);
  const runs = useLocalValue(readWorkflowRuns, []);
  const [deleting, setDeleting] = useState<WorkflowDefinition | null>(null);
  const { notify } = useToast();

  const runsFor = (id: string) => runs.filter((run) => run.workflowId === id);
  const templateRuns = runsFor(BUILT_IN_WORKFLOW_ID);

  return (
    <>
      <div className="workspace-panel">
        <div className="workspace-panel-head">
          <div>
            <h2>JSON checksum</h2>
            <p>Formats JSON, then takes its SHA-256 checksum.</p>
          </div>
          <Link
            href={`/workflows/${BUILT_IN_WORKFLOW_ID}`}
            className="button button-primary button-small"
          >
            Open workflow
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
        <div className="row-between">
          <div className="row">
            <span className="badge badge-accent">Built-in template</span>
            <span className="badge badge-neutral">2 steps</span>
            <span className="badge badge-neutral">
              {templateRuns.length} local{" "}
              {templateRuns.length === 1 ? "run" : "runs"}
            </span>
          </div>
          <Link
            href={`/workflows/${BUILT_IN_WORKFLOW_ID}/executions`}
            className="button button-ghost button-small"
          >
            Execution history
          </Link>
        </div>
      </div>

      <div className="workspace-panel">
        <div className="workspace-panel-head">
          <div>
            <h2>My workflows</h2>
            <p>Named copies of the template, each with its own history.</p>
          </div>
          {workflows.length > 0 && (
            <Link
              href="/workflows/new"
              className="button button-secondary button-small"
            >
              <Plus size={14} aria-hidden="true" />
              New workflow
            </Link>
          )}
        </div>
        {workflows.length === 0 ? (
          <EmptyState
            compact
            icon={<Workflow size={20} />}
            title="No saved workflows yet"
            description="Save the template under a name to keep its runs together."
            actions={
              <Link
                href="/workflows/new"
                className="button button-primary button-small"
              >
                Create a workflow
              </Link>
            }
          />
        ) : (
          <div className="workspace-list">
            {workflows.map((workflow) => {
              const workflowRuns = runsFor(workflow.id);
              return (
                <article className="workspace-item" key={workflow.id}>
                  <span className="tool-icon" aria-hidden="true">
                    <Workflow size={21} />
                  </span>
                  <div className="workspace-item-main">
                    <div className="workspace-item-title">
                      <strong>{workflow.name}</strong>
                      <span className="badge badge-neutral">json-checksum</span>
                    </div>
                    <div className="workspace-item-meta">
                      <span>Saved {formatDateTime(workflow.createdAt)}</span>
                      <span>
                        {workflowRuns.length}{" "}
                        {workflowRuns.length === 1 ? "run" : "runs"}
                      </span>
                    </div>
                  </div>
                  <div className="workspace-item-actions">
                    <Link
                      href={`/workflows/${workflow.id}`}
                      className="button button-secondary button-small"
                    >
                      Open
                    </Link>
                    <Link
                      href={`/workflows/${workflow.id}/executions`}
                      className="icon-button icon-button-small"
                      aria-label={`View ${workflow.name} execution history`}
                    >
                      <Clock size={15} aria-hidden="true" />
                    </Link>
                    <button
                      type="button"
                      className="icon-button icon-button-small"
                      aria-label={`Delete ${workflow.name}`}
                      onClick={() => setDeleting(workflow)}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={() => {
          if (!deleting) return;
          deleteWorkflow(deleting.id);
          notify(`Workflow “${deleting.name}” deleted.`);
        }}
        title="Delete this workflow?"
        description={
          deleting
            ? `“${deleting.name}” and its local execution history will be removed from this browser. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete workflow"
      />
    </>
  );
}

export function DownloadsView() {
  const downloads = useLocalValue(readDownloads, []);
  const [query, setQuery] = useState("");
  const [confirmClear, setConfirmClear] = useState(false);
  const { notify } = useToast();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return downloads;
    return downloads.filter(
      (item) =>
        item.filename.toLowerCase().includes(q) ||
        item.toolName.toLowerCase().includes(q),
    );
  }, [downloads, query]);

  function sourceHref(toolId: string) {
    if (toolId === "local-files") return "/workspace/files";
    const tool = getTool(toolId);
    return tool ? toolHref(tool) : "/tools";
  }

  return (
    <>
      {downloads.length > 0 && (
        <div className="workspace-toolbar">
          <div className="search-field">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search download history"
              placeholder="Search downloads…"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            {query && (
              <button
                type="button"
                className="search-field-clear"
                aria-label="Clear search"
                onClick={() => setQuery("")}
              >
                <X size={17} aria-hidden="true" />
              </button>
            )}
          </div>
          <button
            type="button"
            className="button button-outline-danger button-small"
            onClick={() => setConfirmClear(true)}
          >
            <Trash2 size={14} aria-hidden="true" />
            Clear history
          </button>
        </div>
      )}

      {downloads.length === 0 ? (
        <EmptyState
          icon={<Download size={22} />}
          title="No downloads recorded yet"
          description="Download a result from any tool and its name shows up here."
          actions={
            <Link href="/tools" className="button button-primary">
              Find a tool
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search size={22} />}
          title="No downloads match"
          description="Try another file name or tool name."
          actions={
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setQuery("")}
            >
              Reset search
            </button>
          }
        />
      ) : (
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable data table"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>File</th>
                <th>Source</th>
                <th>Exported</th>
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.filename}</strong>
                  </td>
                  <td>{item.toolName}</td>
                  <td>{formatDateTime(item.createdAt)}</td>
                  <td style={{ textAlign: "right" }}>
                    <Link
                      href={sourceHref(item.toolId)}
                      className="button button-ghost button-small"
                    >
                      Open source
                    </Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        onClose={() => setConfirmClear(false)}
        onConfirm={() => {
          clearDownloads();
          notify("Download history cleared.");
        }}
        title="Clear download history?"
        description="This removes the local export history list. Files already downloaded to your device are not deleted."
        confirmLabel="Clear history"
      />
    </>
  );
}
