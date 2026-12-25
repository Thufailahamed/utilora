"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
} from "react";
import {
  AlertTriangle,
  CheckCircle2,
  FileImage,
  FileText,
  FileUp,
  FolderOpen,
  ImageUp,
  ArrowUp,
  ArrowDown,
  Trash2,
  X,
} from "lucide-react";
import {
  validateFile,
  type FileValidationPolicy,
  type ValidationIssue,
} from "@utilora/file-core";
import { formatBytes } from "@/lib/format";
import { cx } from "@/components/ui/primitives";

export type PickedFile = {
  id: string;
  name: string;
  size: number;
  mime: string;
  format: string;
  category: string;
  bytes: Uint8Array;
  valid: boolean;
  issues: ValidationIssue[];
  source: "picker" | "drop" | "paste" | "directory" | "example" | "transfer";
};

function makeId() {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto)
    return crypto.randomUUID();
  return `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

function readableSize(value: number) {
  return formatBytes(value);
}

export function pickedFileFromBytes(
  bytes: Uint8Array,
  name: string,
  policy: FileValidationPolicy,
  options: { mime?: string; source?: PickedFile["source"]; id?: string } = {},
): PickedFile {
  const detected = validateFile({ bytes, name, mime: options.mime }, policy);
  return {
    id: options.id ?? makeId(),
    name,
    size: bytes.length,
    mime: detected.detected.mime,
    format: detected.detected.format,
    category: detected.detected.category,
    bytes,
    valid: detected.valid,
    issues: detected.issues,
    source: options.source ?? "picker",
  };
}

export async function pickedFileFromFile(
  file: File,
  policy: FileValidationPolicy,
  source: PickedFile["source"] = "picker",
): Promise<PickedFile> {
  if (file.size > policy.maxBytes) {
    const detected = validateFile(
      { bytes: new Uint8Array(), name: file.name, mime: file.type },
      policy,
    );
    return {
      id: makeId(),
      name: file.name || "file",
      size: file.size,
      mime: file.type || detected.detected.mime,
      format: detected.detected.format,
      category: detected.detected.category,
      bytes: new Uint8Array(),
      valid: false,
      issues: [
        {
          code: "FILE_TOO_LARGE",
          severity: "error",
          message: `“${file.name}” is ${readableSize(file.size)}. The maximum for this tool is ${readableSize(policy.maxBytes)}.`,
        },
      ],
      source,
    };
  }
  try {
    const bytes = new Uint8Array(await file.arrayBuffer());
    return pickedFileFromBytes(bytes, file.name || "file", policy, {
      mime: file.type,
      source,
    });
  } catch {
    return {
      id: makeId(),
      name: file.name || "file",
      size: file.size,
      mime: file.type || "application/octet-stream",
      format: "unknown",
      category: "unknown",
      bytes: new Uint8Array(),
      valid: false,
      issues: [
        {
          code: "READ_FAILED",
          severity: "error",
          message: "The file could not be read. Try choosing it again.",
        },
      ],
      source,
    };
  }
}

/** Validate, dedupe and cap a newly selected batch of files. */
export async function preparePickedFiles(
  incoming: File[],
  existing: PickedFile[],
  policy: FileValidationPolicy,
  options: {
    multiple?: boolean;
    maxFiles?: number;
    source?: PickedFile["source"];
  } = {},
): Promise<{
  files: PickedFile[];
  skipped: string[];
  messages: string[];
}> {
  const multiple = options.multiple ?? false;
  const maxFiles = options.maxFiles ?? policy.maxFiles ?? 20;
  const base = multiple ? [...existing] : [];
  const skipped: string[] = [];
  const messages: string[] = [];
  if (base.length >= maxFiles && multiple) {
    messages.push(`You can select at most ${maxFiles} files.`);
    return { files: base, skipped, messages };
  }
  const picked = await Promise.all(
    incoming.map((file) => pickedFileFromFile(file, policy, options.source)),
  );
  const seen = new Set(
    base.map(
      (file) => `${file.name.toLowerCase()}::${file.size}::${file.format}`,
    ),
  );
  const accepted: PickedFile[] = [];
  for (const file of picked) {
    const signature = `${file.name.toLowerCase()}::${file.size}::${file.format}`;
    if (seen.has(signature)) {
      skipped.push(file.name);
      messages.push(
        `“${file.name}” is already selected and was skipped as a duplicate.`,
      );
      continue;
    }
    if (base.length + accepted.length >= maxFiles) {
      skipped.push(file.name);
      messages.push(
        `“${file.name}” was skipped because only ${maxFiles} file${maxFiles === 1 ? "" : "s"} can be selected at once.`,
      );
      continue;
    }
    seen.add(signature);
    accepted.push(file);
  }
  return { files: [...base, ...accepted], skipped, messages };
}

function thumbnailKind(file: PickedFile) {
  if (
    ["png", "jpeg", "webp", "gif", "bmp", "avif"].includes(file.format) &&
    file.bytes.length > 0 &&
    file.bytes.length < 8 * 1024 * 1024
  )
    return "image";
  if (file.format === "pdf") return "pdf";
  if (["csv", "tsv", "json", "txt", "xml"].includes(file.format)) return "text";
  return "file";
}

function FileThumb({ file }: { file: PickedFile }) {
  const [url, setUrl] = useState<string | null>(null);
  const kind = thumbnailKind(file);
  useEffect(() => {
    if (kind !== "image" || typeof URL === "undefined" || !URL.createObjectURL)
      return;
    const blob = new Blob([file.bytes as unknown as BlobPart], {
      type: file.mime || "application/octet-stream",
    });
    const objectUrl = URL.createObjectURL(blob);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file.mime, file.bytes, kind]);
  if (kind === "image" && url)
    return (
      <span className="processing-thumb" aria-hidden="true">
        {/* Local blob preview; SVG is rendered via img and cannot execute scripts. */}
        <img src={url} alt="" width={48} height={48} />
      </span>
    );
  const Icon =
    kind === "image"
      ? FileImage
      : kind === "pdf"
        ? FileText
        : kind === "text"
          ? FileText
          : FileUp;
  return (
    <span className="processing-thumb processing-thumb-icon" aria-hidden="true">
      <Icon size={20} />
    </span>
  );
}

async function filesFromDirectoryHandle(
  handle: {
    values(): AsyncIterable<{
      kind: string;
      name: string;
      getFile?: () => Promise<File>;
    }>;
  },
  limit: number,
): Promise<File[]> {
  const files: File[] = [];
  for await (const entry of handle.values()) {
    if (files.length >= limit) break;
    if (entry.kind === "file" && entry.getFile) {
      try {
        const file = await entry.getFile();
        if (file.size > 0) files.push(file);
      } catch {
        // Skip unreadable entries; count limits protect against huge folders.
      }
    }
  }
  return files;
}

export function FileSelection({
  id,
  label,
  hint,
  policy,
  files,
  onChange,
  multiple = false,
  maxFiles,
  allowRename = false,
  allowReorder = false,
  allowPaste = false,
  allowDirectory = false,
  disabled = false,
  describedBy,
  invalid,
  compact = false,
  ariaLabel,
}: {
  id: string;
  label?: string;
  ariaLabel?: string;
  hint?: string;
  policy: FileValidationPolicy;
  files: PickedFile[];
  onChange: (files: PickedFile[]) => void;
  multiple?: boolean;
  maxFiles?: number;
  allowRename?: boolean;
  allowReorder?: boolean;
  allowPaste?: boolean;
  allowDirectory?: boolean;
  disabled?: boolean;
  describedBy?: string;
  invalid?: boolean;
  compact?: boolean;
}) {
  const [dragOver, setDragOver] = useState(false);
  const [messages, setMessages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const effectiveMax = maxFiles ?? policy.maxFiles ?? 20;
  const accept = useMemo(() => {
    const formats = policy.allowedFormats;
    if (!formats?.length) return undefined;
    return formats
      .map((format) => {
        if (format === "jpeg") return ".jpg,.jpeg";
        return `.${format}`;
      })
      .join(",");
  }, [policy.allowedFormats]);

  async function addFiles(incoming: File[], source: PickedFile["source"]) {
    if (disabled || incoming.length === 0) return;
    setBusy(true);
    try {
      const prepared = await preparePickedFiles(incoming, files, policy, {
        multiple,
        maxFiles: effectiveMax,
        source,
      });
      setMessages(prepared.messages);
      onChange(prepared.files);
    } catch {
      setMessages(["Files could not be validated. Try choosing them again."]);
    } finally {
      setBusy(false);
    }
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragOver(false);
    if (disabled) return;
    const dropped = Array.from(event.dataTransfer.files ?? []);
    if (dropped.length) void addFiles(dropped, "drop");
  }

  function handlePaste(event: ClipboardEvent<HTMLDivElement>) {
    if (!allowPaste || disabled) return;
    const pasted = Array.from(event.clipboardData.files);
    if (pasted.length) {
      event.preventDefault();
      void addFiles(pasted, "paste");
    }
  }

  async function pasteFromClipboard() {
    if (disabled) return;
    try {
      const clipboard = navigator.clipboard as unknown as
        | {
            read?: () => Promise<
              { types: string[]; getType(type: string): Promise<Blob> }[]
            >;
          }
        | undefined;
      if (!clipboard?.read) {
        setMessages([
          "Clipboard reading is not supported in this browser. Use paste (Ctrl/Cmd+V) in the drop area.",
        ]);
        return;
      }
      const items = await clipboard.read();
      const pasted: File[] = [];
      for (const item of items) {
        const type = item.types.find(
          (value) => value.startsWith("image/") || value === "text/plain",
        );
        if (!type) continue;
        const blob = await item.getType(type);
        const extension =
          type === "text/plain" ? "txt" : (type.split("/")[1] ?? "png");
        pasted.push(
          new File([blob], `clipboard-${Date.now()}.${extension}`, {
            type,
          }),
        );
      }
      if (pasted.length) await addFiles(pasted, "paste");
      else setMessages(["No image or text file was found on the clipboard."]);
    } catch {
      setMessages([
        "Clipboard permission was not granted. Use paste (Ctrl/Cmd+V) or choose a file instead.",
      ]);
    }
  }

  async function chooseDirectory() {
    if (disabled) return;
    try {
      const picker = (
        window as unknown as {
          showDirectoryPicker?: () => Promise<{
            values(): AsyncIterable<{
              kind: string;
              name: string;
              getFile?: () => Promise<File>;
            }>;
          }>;
        }
      ).showDirectoryPicker;
      if (!picker) {
        setMessages([
          "Folder selection is not supported in this browser. Choose files instead.",
        ]);
        return;
      }
      const handle = await picker();
      const directoryFiles = await filesFromDirectoryHandle(
        handle,
        Math.max(1, effectiveMax - files.length),
      );
      if (directoryFiles.length === 0)
        setMessages([
          "No readable files were found in that folder (subfolders are not traversed by this browser API).",
        ]);
      else await addFiles(directoryFiles, "directory");
    } catch {
      // User cancelled the picker or permission denied.
    }
  }

  function remove(id: string) {
    onChange(files.filter((file) => file.id !== id));
    setMessages([]);
  }

  function move(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= files.length) return;
    const next = [...files];
    const [item] = next.splice(index, 1);
    if (item) next.splice(target, 0, item);
    onChange(next);
  }

  function rename(id: string, name: string) {
    onChange(files.map((file) => (file.id === id ? { ...file, name } : file)));
  }

  const summary =
    files.length > 0 ? (
      <div className="processing-file-summary" role="status">
        <span>
          {files.length} file{files.length === 1 ? "" : "s"} selected ·{" "}
          {readableSize(files.reduce((sum, file) => sum + file.size, 0))}
        </span>
        <span className="processing-file-summary-status">
          {files.every((file) => file.valid) ? (
            <>
              <CheckCircle2 size={14} aria-hidden="true" /> Ready to process
            </>
          ) : (
            <>
              <AlertTriangle size={14} aria-hidden="true" /> Fix{" "}
              {files.filter((file) => !file.valid).length} file
              {files.filter((file) => !file.valid).length === 1 ? "" : "s"}{" "}
              before running
            </>
          )}
        </span>
      </div>
    ) : null;

  return (
    <div className="processing-file-selection" onPaste={handlePaste}>
      {label && (
        <div className="processing-field-head">
          <span className="field-label" id={`${id}-label`}>
            {label}
          </span>
        </div>
      )}
      <div
        className={cx(
          "dropzone",
          dragOver && "is-dragging",
          disabled && "is-disabled",
          invalid && "is-invalid",
        )}
        onDragOver={(event) => {
          event.preventDefault();
          if (!disabled) setDragOver(true);
        }}
        onDragLeave={() =>
          setDragOver((current) => (current ? false : current))
        }
        onDrop={handleDrop}
        aria-describedby={describedBy}
        aria-invalid={invalid || undefined}
      >
        <input
          ref={inputRef}
          id={id}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          aria-labelledby={label ? `${id}-label` : undefined}
          aria-label={label ? undefined : (ariaLabel ?? "Choose files")}
          aria-describedby={[`${id}-instructions`, describedBy]
            .filter(Boolean)
            .join(" ")}
          aria-invalid={invalid || undefined}
          onChange={(event) => {
            const selected = Array.from(event.target.files ?? []);
            event.target.value = "";
            if (selected.length) void addFiles(selected, "picker");
          }}
        />
        <span className="dropzone-icon" aria-hidden="true">
          <FileUp size={20} />
        </span>
        <strong>
          {busy
            ? "Checking files…"
            : multiple
              ? "Choose files or drop them here"
              : files.length > 0
                ? "Choose or drop a replacement file"
                : "Choose a file or drop it here"}
        </strong>
        <span
          id={`${id}-instructions`}
          className={compact ? "sr-only" : undefined}
        >
          {hint ??
            `Validated locally · up to ${readableSize(policy.maxBytes)}${
              multiple ? ` · max ${effectiveMax} files` : ""
            }`}
        </span>
      </div>
      {(allowPaste || allowDirectory) && (
        <div className="processing-file-tools">
          {allowPaste && (
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={() => void pasteFromClipboard()}
              disabled={disabled}
            >
              <ImageUp size={14} aria-hidden="true" />
              Paste from clipboard
            </button>
          )}
          {allowDirectory && (
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={() => void chooseDirectory()}
              disabled={disabled}
            >
              <FolderOpen size={14} aria-hidden="true" />
              Choose folder
            </button>
          )}
        </div>
      )}
      {messages.length > 0 && (
        <div className="processing-messages" role="alert">
          {messages.map((message, index) => (
            <p key={`${message}-${index}`}>
              <AlertTriangle size={14} aria-hidden="true" />
              {message}
            </p>
          ))}
        </div>
      )}
      {files.length > 0 && (
        <div className="processing-file-list">
          {summary}
          {files.map((file, index) => (
            <div
              key={file.id}
              className={cx(
                "processing-file-card",
                !file.valid && "is-invalid",
              )}
            >
              <FileThumb file={file} />
              <div className="processing-file-copy">
                {allowRename ? (
                  <label className="processing-rename">
                    <span className="sr-only">Entry name for {file.name}</span>
                    <input
                      type="text"
                      value={file.name}
                      maxLength={255}
                      onChange={(event) => rename(file.id, event.target.value)}
                      aria-label={`Rename ${file.name}`}
                    />
                  </label>
                ) : (
                  <strong title={file.name}>{file.name}</strong>
                )}
                <span>
                  {file.source === "example" && "Example · "}
                  {readableSize(file.size)} · {file.format.toUpperCase()}
                </span>
                {file.issues.length > 0 && (
                  <ul className="processing-file-issues">
                    {file.issues.map((issue, issueIndex) => (
                      <li
                        key={`${issue.code}-${issueIndex}`}
                        className={
                          issue.severity === "error"
                            ? "text-danger"
                            : "text-warning"
                        }
                      >
                        {issue.message}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="processing-file-side">
                <span
                  className={cx(
                    "badge",
                    file.valid ? "badge-success" : "badge-danger",
                  )}
                >
                  {file.valid ? "Valid" : "Invalid"}
                </span>
                <div className="processing-file-actions">
                  {allowReorder && multiple && files.length > 1 && (
                    <>
                      <button
                        type="button"
                        className="icon-button icon-button-small"
                        aria-label={`Move ${file.name} up`}
                        disabled={index === 0}
                        onClick={() => move(index, -1)}
                      >
                        <ArrowUp size={16} aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        className="icon-button icon-button-small"
                        aria-label={`Move ${file.name} down`}
                        disabled={index === files.length - 1}
                        onClick={() => move(index, 1)}
                      >
                        <ArrowDown size={16} aria-hidden="true" />
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    className="icon-button icon-button-small"
                    aria-label={`Remove ${file.name}`}
                    onClick={() => remove(file.id)}
                  >
                    <X size={15} aria-hidden="true" />
                  </button>
                </div>
              </div>
            </div>
          ))}
          {multiple && (
            <button
              type="button"
              className="button button-ghost button-small processing-clear-files"
              onClick={() => {
                onChange([]);
                setMessages([]);
              }}
            >
              <Trash2 size={14} aria-hidden="true" />
              {files.every((file) => file.source === "example")
                ? "Remove example files"
                : "Remove all files"}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
