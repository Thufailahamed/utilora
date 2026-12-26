"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import Link from "next/link";
import {
  Calculator,
  Download,
  Eye,
  EyeOff,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { getCatalogTool as getTool } from "@utilora/tool-registry/catalog";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/primitives";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { CopyButton } from "@/components/ui/copy-button";
import { useToast } from "@/components/ui/toast";
import { categoryTone, formatDateTime, toolHref } from "@/lib/format";
import { getToolIcon } from "@/lib/tool-icons";
import { recordDownload } from "@/lib/local-store";
import {
  deleteSavedItem,
  listSavedItems,
  renameSavedItem,
  type SavedItem,
} from "@/lib/workspace-db";

function outputPreview(value: unknown) {
  if (
    typeof value === "object" &&
    value !== null &&
    "result" in value &&
    typeof (value as { result?: unknown }).result === "string"
  )
    return (value as { result: string }).result;
  return JSON.stringify(value, null, 2);
}

export function SavedResultsView() {
  const [items, setItems] = useState<SavedItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<"newest" | "oldest" | "name">("newest");
  const [openId, setOpenId] = useState<string | null>(null);
  const [renaming, setRenaming] = useState<SavedItem | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameError, setRenameError] = useState("");
  const [deleting, setDeleting] = useState<SavedItem | null>(null);
  const { notify } = useToast();

  const refresh = useCallback(async () => {
    try {
      setItems(await listSavedItems());
      setError("");
    } catch {
      setError("Saved calculations could not be loaded from this browser.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
    const onChange = () => void refresh();
    window.addEventListener("utilora:store", onChange);
    window.addEventListener("focus", onChange);
    return () => {
      window.removeEventListener("utilora:store", onChange);
      window.removeEventListener("focus", onChange);
    };
  }, [refresh]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = items.filter((item) => {
      if (!q) return true;
      const tool = getTool(item.toolId);
      return (
        item.name.toLowerCase().includes(q) ||
        item.toolId.toLowerCase().includes(q) ||
        (tool?.name.toLowerCase().includes(q) ?? false)
      );
    });
    if (sort === "oldest")
      return [...list].sort((a, b) => a.createdAt - b.createdAt);
    if (sort === "name")
      return [...list].sort((a, b) => a.name.localeCompare(b.name));
    return [...list].sort((a, b) => b.createdAt - a.createdAt);
  }, [items, query, sort]);

  function download(item: SavedItem) {
    const content = JSON.stringify(item.value, null, 2);
    const filename = `zappykit-${item.toolId}-${item.id.slice(0, 8)}.json`;
    const blob = new Blob([`${content}\n`], { type: "application/json" });
    const href = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = href;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(href), 1000);
    recordDownload({
      toolId: item.toolId,
      toolName: getTool(item.toolId)?.name ?? item.name,
      filename,
    });
    notify(`Downloaded ${filename}.`);
  }

  function startRename(item: SavedItem) {
    setRenaming(item);
    setRenameValue(item.name);
    setRenameError("");
  }

  async function commitRename() {
    if (!renaming) return;
    if (!renameValue.trim()) {
      setRenameError("Give the saved result a name.");
      return;
    }
    try {
      await renameSavedItem(renaming.id, renameValue);
      setRenaming(null);
      notify("Saved result renamed.");
      await refresh();
    } catch (cause) {
      setRenameError(
        cause instanceof Error
          ? cause.message
          : "The result could not be renamed.",
      );
    }
  }

  if (loading) {
    return <Skeleton lines={4} />;
  }

  if (error) {
    return (
      <ErrorState
        title="Saved calculations are unavailable"
        description={error}
        action={
          <button
            type="button"
            className="button button-primary"
            onClick={() => void refresh()}
          >
            Try again
          </button>
        }
      />
    );
  }

  return (
    <>
      {items.length > 0 && (
        <div className="workspace-toolbar">
          <div className="search-field">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search saved calculations"
              placeholder="Search saved calculations…"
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
          <select
            className="select-compact"
            aria-label="Sort saved calculations"
            value={sort}
            onChange={(event) => setSort(event.target.value as typeof sort)}
          >
            <option value="newest">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="name">Name A–Z</option>
          </select>
        </div>
      )}

      {items.length === 0 ? (
        <EmptyState
          icon={<Calculator size={22} />}
          title="No saved calculations yet"
          description="Run any tool, then choose Save result."
          actions={
            <Link href="/tools" className="button button-primary">
              Find a tool to run
            </Link>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search size={22} />}
          title="No saved results match"
          description="Try a different search."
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
          {filtered.map((item) => {
            const tool = getTool(item.toolId);
            const Icon = getToolIcon(item.toolId);
            const preview = outputPreview(item.value);
            const open = openId === item.id;
            return (
              <article className="workspace-item" key={item.id}>
                <span
                  className="tool-icon"
                  style={
                    {
                      "--tone": categoryTone({ id: tool?.category ?? "files" }),
                    } as CSSProperties
                  }
                  aria-hidden="true"
                >
                  <Icon size={22} />
                </span>
                <div className="workspace-item-main">
                  <div className="workspace-item-title">
                    <h3>{item.name}</h3>
                    {tool && (
                      <Link
                        href={toolHref(tool)}
                        className="badge badge-neutral"
                      >
                        {tool.name}
                      </Link>
                    )}
                  </div>
                  <div className="workspace-item-meta">
                    <span>Saved {formatDateTime(item.createdAt)}</span>
                    <span>Stored locally</span>
                  </div>
                  {open && (
                    <div className="workspace-item-preview">
                      <pre
                        tabIndex={0}
                        aria-label={`Saved output for ${item.name}`}
                      >
                        {preview}
                      </pre>
                    </div>
                  )}
                </div>
                <div className="workspace-item-actions">
                  <button
                    type="button"
                    className="button button-secondary button-small"
                    aria-expanded={open}
                    onClick={() => setOpenId(open ? null : item.id)}
                  >
                    {open ? (
                      <EyeOff size={14} aria-hidden="true" />
                    ) : (
                      <Eye size={14} aria-hidden="true" />
                    )}
                    {open ? "Hide output" : "View output"}
                  </button>
                  <CopyButton
                    text={preview}
                    label="Copy"
                    className="button button-secondary button-small"
                  />
                  <button
                    type="button"
                    className="icon-button icon-button-small"
                    aria-label={`Download ${item.name}`}
                    onClick={() => download(item)}
                  >
                    <Download size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-button icon-button-small"
                    aria-label={`Rename ${item.name}`}
                    onClick={() => startRename(item)}
                  >
                    <Pencil size={15} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className="icon-button icon-button-small"
                    aria-label={`Delete ${item.name}`}
                    onClick={() => setDeleting(item)}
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
        open={Boolean(renaming)}
        onClose={() => setRenaming(null)}
        title="Rename saved calculation"
        description="Choose a name that helps you find this result later."
        size="small"
        footer={
          <>
            <button
              type="button"
              className="button button-secondary"
              onClick={() => setRenaming(null)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="button button-primary"
              onClick={() => void commitRename()}
            >
              Save name
            </button>
          </>
        }
      >
        <div className="field">
          <label className="field-label" htmlFor="rename-saved-result">
            Name
          </label>
          <input
            id="rename-saved-result"
            data-autofocus
            className="input"
            value={renameValue}
            maxLength={100}
            onChange={(event) => {
              setRenameValue(event.target.value);
              setRenameError("");
            }}
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                void commitRename();
              }
            }}
          />
          {renameError && <span className="field-error">{renameError}</span>}
        </div>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={async () => {
          if (!deleting) return;
          await deleteSavedItem(deleting.id);
          notify("Saved calculation deleted.");
          await refresh();
        }}
        title="Delete this saved calculation?"
        description={
          deleting
            ? `“${deleting.name}” will be removed from this browser. This cannot be undone.`
            : ""
        }
        confirmLabel="Delete calculation"
      />
    </>
  );
}
