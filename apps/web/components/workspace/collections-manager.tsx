"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  catalogTools as registry,
  getCatalogTool as getTool,
} from "@utilora/tool-registry/catalog";
import { EmptyState } from "@/components/ui/primitives";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { formatDateTime, toolHref } from "@/lib/format";
import {
  createCollection,
  deleteCollection,
  readCollections,
  renameCollection,
  setCollectionTools,
  useLocalValue,
  type Collection,
} from "@/lib/local-store";

export function CollectionsManager() {
  const collections = useLocalValue(readCollections, []);
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [createError, setCreateError] = useState("");
  const [renameTarget, setRenameTarget] = useState<Collection | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameError, setRenameError] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<Collection | null>(null);
  const { notify } = useToast();

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return collections;
    return collections.filter((collection) => {
      const toolNames = collection.toolIds
        .map((id) => getTool(id)?.name ?? "")
        .join(" ")
        .toLowerCase();
      return collection.name.toLowerCase().includes(q) || toolNames.includes(q);
    });
  }, [collections, query]);

  function submitCreate() {
    if (!newName.trim()) {
      setCreateError("Give the collection a name.");
      return;
    }
    try {
      createCollection(newName);
      notify(`Collection “${newName.trim()}” created.`);
      setNewName("");
      setCreateError("");
      setCreateOpen(false);
    } catch (cause) {
      setCreateError(
        cause instanceof Error
          ? cause.message
          : "The collection could not be created.",
      );
    }
  }

  function submitRename() {
    if (!renameTarget) return;
    if (!renameValue.trim()) {
      setRenameError("Give the collection a name.");
      return;
    }
    renameCollection(renameTarget.id, renameValue);
    notify("Collection renamed.");
    setRenameTarget(null);
  }

  return (
    <>
      {collections.length > 0 && (
        <div className="workspace-toolbar">
          <div className="search-field">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search collections"
              placeholder="Search collections or tools…"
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
            onClick={() => {
              setCreateOpen(true);
              setCreateError("");
            }}
          >
            <Plus size={16} aria-hidden="true" />
            New collection
          </button>
        </div>
      )}

      {collections.length === 0 ? (
        <EmptyState
          icon={<Layers size={22} />}
          title="No collections yet"
          description="Name one, then add tools to it here or from any tool page."
          actions={
            <button
              type="button"
              className="button button-primary"
              onClick={() => setCreateOpen(true)}
            >
              <Plus size={16} aria-hidden="true" />
              New collection
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search size={22} />}
          title="No collections match"
          description="Try a different collection or tool name."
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
          {filtered.map((collection) => {
            const available = registry.filter(
              (tool) => !collection.toolIds.includes(tool.id),
            );
            return (
              <article className="workspace-item" key={collection.id}>
                <span className="tool-icon" aria-hidden="true">
                  <Layers size={22} />
                </span>
                <div className="workspace-item-main">
                  <div className="workspace-item-title">
                    <strong>{collection.name}</strong>
                    <span className="badge badge-neutral">
                      {collection.toolIds.length}{" "}
                      {collection.toolIds.length === 1 ? "tool" : "tools"}
                    </span>
                  </div>
                  <div className="workspace-item-meta">
                    <span>Created {formatDateTime(collection.createdAt)}</span>
                    <span>Updated {formatDateTime(collection.updatedAt)}</span>
                  </div>
                  {collection.toolIds.length > 0 ? (
                    <div className="collection-tools">
                      {collection.toolIds.map((toolId) => {
                        const tool = getTool(toolId);
                        if (!tool) return null;
                        return (
                          <span className="collection-tool-chip" key={toolId}>
                            <Link href={toolHref(tool)}>{tool.name}</Link>
                            <button
                              type="button"
                              aria-label={`Remove ${tool.name} from ${collection.name}`}
                              onClick={() => {
                                setCollectionTools(
                                  collection.id,
                                  collection.toolIds.filter(
                                    (id) => id !== toolId,
                                  ),
                                );
                                notify(
                                  `${tool.name} removed from ${collection.name}.`,
                                );
                              }}
                            >
                              <X size={12} aria-hidden="true" />
                            </button>
                          </span>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="muted small" style={{ marginTop: 8 }}>
                      This collection is empty. Add a published tool below or
                      use “Save to collection” on any tool page.
                    </p>
                  )}
                  {available.length > 0 && (
                    <div className="row" style={{ marginTop: 10 }}>
                      <label
                        className="sr-only"
                        htmlFor={`add-tool-${collection.id}`}
                      >
                        Add a tool to {collection.name}
                      </label>
                      <select
                        id={`add-tool-${collection.id}`}
                        className="select-compact"
                        defaultValue=""
                        onChange={(event) => {
                          const toolId = event.target.value;
                          if (!toolId) return;
                          setCollectionTools(collection.id, [
                            ...collection.toolIds,
                            toolId,
                          ]);
                          notify(
                            `${getTool(toolId)?.name ?? "Tool"} added to ${collection.name}.`,
                          );
                          event.target.value = "";
                        }}
                      >
                        <option value="">Add a tool…</option>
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
                  <Link
                    href="/tools"
                    className="button button-secondary button-small"
                  >
                    Find tools
                    <ArrowUpRight size={14} aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    className="icon-button icon-button-small"
                    aria-label={`Rename ${collection.name}`}
                    onClick={() => {
                      setRenameTarget(collection);
                      setRenameValue(collection.name);
                      setRenameError("");
                    }}
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-button icon-button-small"
                    aria-label={`Delete ${collection.name}`}
                    onClick={() => setDeleteTarget(collection)}
                  >
                    <Trash2 size={15} aria-hidden="true" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Dialog
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setCreateError("");
        }}
        title="New collection"
        description="Collections are stored locally in this browser. You can add or remove tools at any time."
        size="small"
        footer={
          <>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setCreateOpen(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={submitCreate}
            >
              Create collection
            </button>
          </>
        }
      >
        <div className="field">
          <label className="field-label" htmlFor="collection-name">
            Collection name
          </label>
          <input
            id="collection-name"
            data-autofocus
            className="input"
            value={newName}
            maxLength={80}
            placeholder="e.g. Client proposals"
            onChange={(event) => {
              setNewName(event.target.value);
              setCreateError("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                submitCreate();
              }
            }}
          />
          {createError && <span className="field-error">{createError}</span>}
        </div>
      </Dialog>

      <Dialog
        open={Boolean(renameTarget)}
        onClose={() => setRenameTarget(null)}
        title="Rename collection"
        size="small"
        footer={
          <>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setRenameTarget(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={submitRename}
            >
              Save name
            </button>
          </>
        }
      >
        <div className="field">
          <label className="field-label" htmlFor="rename-collection">
            Collection name
          </label>
          <input
            id="rename-collection"
            data-autofocus
            className="input"
            value={renameValue}
            maxLength={80}
            onChange={(event) => {
              setRenameValue(event.target.value);
              setRenameError("");
            }}
          />
          {renameError && <span className="field-error">{renameError}</span>}
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (!deleteTarget) return;
          deleteCollection(deleteTarget.id);
          notify(`Collection “${deleteTarget.name}” deleted.`);
        }}
        title="Delete this collection?"
        description={
          deleteTarget
            ? `“${deleteTarget.name}” will be removed from this device. The tools inside it remain available in the directory.`
            : ""
        }
        confirmLabel="Delete collection"
      />
    </>
  );
}
