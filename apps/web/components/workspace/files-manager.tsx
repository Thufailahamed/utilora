"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Download,
  FileUp,
  Files,
  Pencil,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { EmptyState, ErrorState, Skeleton } from "@/components/ui/primitives";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { useFileDrop } from "@/components/ui/use-file-drop";
import { formatBytes, formatDateTime } from "@/lib/format";
import { recordDownload } from "@/lib/local-store";
import {
  deleteLocalFile,
  downloadLocalFile,
  listLocalFiles,
  renameLocalFile,
  saveLocalFile,
  type LocalFile,
} from "@/lib/workspace-db";

export function LocalFilesManager() {
  const [files, setFiles] = useState<LocalFile[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [renaming, setRenaming] = useState<LocalFile | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [renameError, setRenameError] = useState("");
  const [deleting, setDeleting] = useState<LocalFile | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { notify } = useToast();

  const refresh = useCallback(async () => {
    try {
      setFiles(await listLocalFiles());
      setError("");
    } catch {
      setError("Local files could not be loaded from this browser.");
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
    if (!q) return files;
    return files.filter(
      (file) =>
        file.name.toLowerCase().includes(q) ||
        file.mime.toLowerCase().includes(q),
    );
  }, [files, query]);

  const addFile = useCallback(
    async (file: File) => {
      if (file.size > 1_000_000) {
        notify("Local files are limited to 1 MB each.", "error");
        return;
      }
      try {
        const bytes = [...new Uint8Array(await file.arrayBuffer())];
        await saveLocalFile({
          name: file.name,
          mime: file.type || "application/octet-stream",
          bytes,
        });
        notify(`${file.name} saved to local files.`);
        await refresh();
      } catch (cause) {
        notify(
          cause instanceof Error
            ? cause.message
            : "The file could not be saved locally.",
          "error",
        );
      }
    },
    [notify, refresh],
  );

  const dragging = useFileDrop(
    useCallback(
      async (dropped: File[]) => {
        for (const file of dropped) await addFile(file);
      },
      [addFile],
    ),
  );

  function commitRename() {
    if (!renaming) return;
    if (!renameValue.trim()) {
      setRenameError("Give the file a name.");
      return;
    }
    void renameLocalFile(renaming.id, renameValue)
      .then(async () => {
        setRenaming(null);
        notify("File renamed.");
        await refresh();
      })
      .catch((cause: unknown) => {
        setRenameError(
          cause instanceof Error
            ? cause.message
            : "The file could not be renamed.",
        );
      });
  }

  if (loading) {
    return <Skeleton lines={4} />;
  }

  if (error) {
    return (
      <ErrorState
        title="Local files are unavailable"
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
      <input
        ref={inputRef}
        type="file"
        className="sr-only"
        aria-label="Choose a file to save locally"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) void addFile(file);
          event.target.value = "";
        }}
      />
      {files.length > 0 && (
        <div className="workspace-toolbar">
          <div className="search-field">
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              aria-label="Search saved files"
              placeholder="Search saved files…"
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
            onClick={() => inputRef.current?.click()}
          >
            <FileUp size={16} aria-hidden="true" />
            Add a file
          </button>
        </div>
      )}
      {dragging && (
        <p className="wk-drop" role="status">
          Drop to keep it in this browser
        </p>
      )}

      {files.length === 0 ? (
        <EmptyState
          icon={<Files size={22} />}
          title="No files saved locally"
          description="Drop a file anywhere on this page, or choose one."
          actions={
            <button
              type="button"
              className="button button-primary"
              onClick={() => inputRef.current?.click()}
            >
              <FileUp size={16} aria-hidden="true" />
              Add a file
            </button>
          }
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={<Search size={22} />}
          title="No saved files match"
          description="Try a different name or file type."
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
          {filtered.map((file) => (
            <article className="workspace-item" key={file.id}>
              <span className="tool-icon" aria-hidden="true">
                <Files size={22} />
              </span>
              <div className="workspace-item-main">
                <div className="workspace-item-title">
                  <strong>{file.name}</strong>
                  <span className="badge badge-neutral">{file.mime}</span>
                </div>
                <div className="workspace-item-meta">
                  <span>{formatBytes(file.size)}</span>
                  <span>Saved {formatDateTime(file.createdAt)}</span>
                  <span>Stored only in this browser</span>
                </div>
              </div>
              <div className="workspace-item-actions">
                <button
                  type="button"
                  className="button button-secondary button-small"
                  onClick={() => {
                    downloadLocalFile(file);
                    recordDownload({
                      toolId: "local-files",
                      toolName: "Local files",
                      filename: file.name,
                    });
                    notify(`Downloaded ${file.name}.`);
                  }}
                >
                  <Download size={14} aria-hidden="true" />
                  Download
                </button>
                <button
                  type="button"
                  className="icon-button icon-button-small"
                  aria-label={`Rename ${file.name}`}
                  onClick={() => {
                    setRenaming(file);
                    setRenameValue(file.name);
                    setRenameError("");
                  }}
                >
                  <Pencil size={15} aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="icon-button icon-button-small"
                  aria-label={`Delete ${file.name}`}
                  onClick={() => setDeleting(file)}
                >
                  <Trash2 size={15} aria-hidden="true" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <Dialog
        open={Boolean(renaming)}
        onClose={() => setRenaming(null)}
        title="Rename saved file"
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
              onClick={commitRename}
            >
              Save name
            </button>
          </>
        }
      >
        <div className="field">
          <label className="field-label" htmlFor="rename-local-file">
            File name
          </label>
          <input
            id="rename-local-file"
            data-autofocus
            className="input"
            value={renameValue}
            maxLength={120}
            onChange={(event) => {
              setRenameValue(event.target.value);
              setRenameError("");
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
          await deleteLocalFile(deleting.id);
          notify("Local file deleted.");
          await refresh();
        }}
        title="Delete this local file?"
        description={
          deleting
            ? `“${deleting.name}” will be removed from this browser. Downloads you already made on your device are not affected.`
            : ""
        }
        confirmLabel="Delete file"
      />
    </>
  );
}
