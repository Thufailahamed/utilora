"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { FolderKanban, Plus, Search, Settings2, Trash2, X } from "lucide-react";
import {
  catalogTools as registry,
  getCatalogTool as getTool,
} from "@utilora/tool-registry/catalog";
import { EmptyState } from "@/components/ui/primitives";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { formatDateTime, toolHref } from "@/lib/format";
import {
  createProject,
  deleteProject,
  readProjects,
  updateProject,
  useLocalValue,
  type Project,
} from "@/lib/local-store";

type ProjectDraft = { name: string; description: string; toolIds: string[] };

function ProjectDialog({
  open,
  initial,
  title,
  submitLabel,
  onClose,
  onSubmit,
}: {
  open: boolean;
  initial: ProjectDraft;
  title: string;
  submitLabel: string;
  onClose: () => void;
  onSubmit: (draft: ProjectDraft) => void;
}) {
  const [draft, setDraft] = useState<ProjectDraft>(initial);
  const [error, setError] = useState("");
  const [toolQuery, setToolQuery] = useState("");
  const q = toolQuery.trim().toLowerCase();
  const pinned = registry.filter((tool) => draft.toolIds.includes(tool.id));
  const found = q
    ? registry.filter(
        (tool) =>
          !draft.toolIds.includes(tool.id) &&
          tool.name.toLowerCase().includes(q),
      )
    : registry.filter((tool) => !draft.toolIds.includes(tool.id));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={title}
      description="Projects are local containers that group the tools you use together. Cloud sync is not configured."
      size="medium"
      footer={
        <>
          <button
            type="button"
            className="button button-secondary"
            onClick={onClose}
          >
            Cancel
          </button>
          <button
            type="button"
            className="button button-primary"
            onClick={() => {
              if (!draft.name.trim()) {
                setError("Give the project a name.");
                return;
              }
              onSubmit(draft);
            }}
          >
            {submitLabel}
          </button>
        </>
      }
    >
      <div className="stack">
        <div className="field">
          <label className="field-label" htmlFor="project-name">
            Project name
          </label>
          <input
            id="project-name"
            data-autofocus
            className="input"
            value={draft.name}
            maxLength={80}
            placeholder="e.g. Website launch"
            onChange={(event) => {
              setDraft((current) => ({ ...current, name: event.target.value }));
              setError("");
            }}
          />
        </div>
        <div className="field">
          <label className="field-label" htmlFor="project-description">
            Description <small>optional</small>
          </label>
          <textarea
            id="project-description"
            className="input"
            rows={3}
            maxLength={280}
            value={draft.description}
            placeholder="What is this project for?"
            onChange={(event) =>
              setDraft((current) => ({
                ...current,
                description: event.target.value,
              }))
            }
          />
        </div>
        <fieldset className="filter-group">
          <legend>Pin tools to this project</legend>
          <input
            type="search"
            className="input"
            aria-label="Find a tool to pin"
            placeholder={`Search ${registry.length} tools…`}
            value={toolQuery}
            onChange={(event) => setToolQuery(event.target.value)}
          />
          <div className="chip-row project-tools">
            {[...pinned, ...found].map((tool) => {
              const selected = draft.toolIds.includes(tool.id);
              return (
                <button
                  key={tool.id}
                  type="button"
                  className="chip"
                  aria-pressed={selected}
                  onClick={() =>
                    setDraft((current) => ({
                      ...current,
                      toolIds: selected
                        ? current.toolIds.filter((id) => id !== tool.id)
                        : [...current.toolIds, tool.id],
                    }))
                  }
                >
                  {tool.name}
                </button>
              );
            })}
          </div>
        </fieldset>
        {error && (
          <p className="field-error" role="alert">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}

export function ProjectsManager() {
  const projects = useLocalValue(readProjects, []);
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<Project | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Project | null>(null);
  const [dialogNonce, setDialogNonce] = useState(0);
  const { notify } = useToast();

  function openCreate() {
    setDialogNonce((nonce) => nonce + 1);
    setCreateOpen(true);
  }

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return projects;
    return projects.filter((project) => {
      const names = project.toolIds
        .map((id) => getTool(id)?.name ?? "")
        .join(" ")
        .toLowerCase();
      return (
        project.name.toLowerCase().includes(q) ||
        project.description.toLowerCase().includes(q) ||
        names.includes(q)
      );
    });
  }, [projects, query]);

  return (
    <>
      {projects.length > 0 && (
        <div className="workspace-toolbar">
          <div className="search-field">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search projects"
              placeholder="Search projects…"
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
            className="button button-primary"
            onClick={openCreate}
          >
            <Plus size={16} aria-hidden="true" />
            New project
          </button>
        </div>
      )}

      {projects.length === 0 ? (
        <EmptyState
          icon={<FolderKanban size={22} />}
          title="No projects yet"
          description="Start one and pin the tools you need for it."
          actions={
            <button
              type="button"
              className="button button-primary"
              onClick={openCreate}
            >
              <Plus size={16} aria-hidden="true" />
              New project
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search size={22} />}
          title="No projects match"
          description="Try another project name, description or tool."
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
        <div className="workspace-list">
          {filtered.map((project) => {
            const available = registry.filter(
              (tool) => !project.toolIds.includes(tool.id),
            );
            return (
              <article className="workspace-item" key={project.id}>
                <span className="tool-icon" aria-hidden="true">
                  <FolderKanban size={22} />
                </span>
                <div className="workspace-item-main">
                  <div className="workspace-item-title">
                    <strong>{project.name}</strong>
                    <span className="badge badge-neutral">
                      {project.toolIds.length}{" "}
                      {project.toolIds.length === 1 ? "tool" : "tools"}
                    </span>
                  </div>
                  {project.description && (
                    <p className="muted small">{project.description}</p>
                  )}
                  <div className="workspace-item-meta">
                    <span>Created {formatDateTime(project.createdAt)}</span>
                    <span>Updated {formatDateTime(project.updatedAt)}</span>
                    <span>Local only</span>
                  </div>
                  {project.toolIds.length > 0 && (
                    <div className="collection-tools">
                      {project.toolIds.map((toolId) => {
                        const tool = getTool(toolId);
                        if (!tool) return null;
                        return (
                          <span className="collection-tool-chip" key={toolId}>
                            <Link href={toolHref(tool)}>{tool.name}</Link>
                            <button
                              type="button"
                              aria-label={`Unpin ${tool.name} from ${project.name}`}
                              onClick={() => {
                                updateProject(project.id, {
                                  toolIds: project.toolIds.filter(
                                    (id) => id !== toolId,
                                  ),
                                });
                                notify(
                                  `${tool.name} unpinned from ${project.name}.`,
                                );
                              }}
                            >
                              <X size={12} aria-hidden="true" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  )}
                  {available.length > 0 && (
                    <div className="row" style={{ marginTop: 10 }}>
                      <label
                        className="sr-only"
                        htmlFor={`add-project-tool-${project.id}`}
                      >
                        Pin a tool to {project.name}
                      </label>
                      <select
                        id={`add-project-tool-${project.id}`}
                        className="select-compact"
                        defaultValue=""
                        onChange={(event) => {
                          const toolId = event.target.value;
                          if (!toolId) return;
                          updateProject(project.id, {
                            toolIds: [...project.toolIds, toolId],
                          });
                          notify(
                            `${getTool(toolId)?.name ?? "Tool"} pinned to ${project.name}.`,
                          );
                          event.target.value = "";
                        }}
                      >
                        <option value="">Pin a tool…</option>
                        {available.map((tool) => (
                          <option key={tool.id} value={tool.id}>
                            {tool.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                <div className="workspace-item-actions">
                  <button
                    type="button"
                    className="button button-secondary button-small"
                    onClick={() => {
                      setDialogNonce((nonce) => nonce + 1);
                      setEditTarget(project);
                    }}
                  >
                    <Settings2 size={14} aria-hidden="true" />
                    Edit
                  </button>
                  <button
                    type="button"
                    className="icon-button icon-button-small"
                    aria-label={`Delete ${project.name}`}
                    onClick={() => setDeleteTarget(project)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <ProjectDialog
        key={`create-${dialogNonce}`}
        open={createOpen}
        initial={{ name: "", description: "", toolIds: [] }}
        title="New project"
        submitLabel="Create project"
        onClose={() => setCreateOpen(false)}
        onSubmit={(draft) => {
          try {
            createProject(draft.name, draft.description, draft.toolIds);
            notify(`Project “${draft.name.trim()}” created.`);
            setCreateOpen(false);
          } catch (cause) {
            notify(
              cause instanceof Error
                ? cause.message
                : "The project could not be created.",
              "error",
            );
          }
        }}
      />

      {editTarget && (
        <ProjectDialog
          key={`edit-${editTarget.id}-${dialogNonce}`}
          open={Boolean(editTarget)}
          initial={{
            name: editTarget.name,
            description: editTarget.description,
            toolIds: editTarget.toolIds,
          }}
          title="Edit project"
          submitLabel="Save project"
          onClose={() => setEditTarget(null)}
          onSubmit={(draft) => {
            if (!draft.name.trim()) return;
            updateProject(editTarget.id, draft);
            notify("Project updated.");
            setEditTarget(null);
          }}
        />
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteProject(deleteTarget.id);
          notify(`Project “${deleteTarget.name}” deleted.`);
        }}
        title="Delete this project?"
        description={
          deleteTarget
            ? `“${deleteTarget.name}” will be removed from this browser. Pinned tools remain available in the directory.`
            : ""
        }
        confirmLabel="Delete project"
      />
    </>
  );
}
