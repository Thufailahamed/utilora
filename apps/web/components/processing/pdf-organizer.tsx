"use client";

import { useEffect, useMemo, useRef, useState, type DragEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckSquare,
  Copy,
  Grid2x2,
  List,
  LoaderCircle,
  Maximize2,
  Redo2,
  RotateCcw,
  RotateCw,
  Square,
  Trash2,
  Undo2,
  X,
} from "lucide-react";
import type { PickedFile } from "@/components/processing/file-selection";
import { cx } from "@/components/ui/primitives";
import {
  openBrowserPdf,
  renderPdfPageToCanvas,
  schedulePdfTask,
  useIsVisible,
  type OpenedBrowserPdf,
} from "@/lib/pdf-browser";

type OrgItem = {
  id: string;
  source: number;
  page: number;
  rotation: number;
};

type OrganizerMode =
  | "merge"
  | "split"
  | "extract"
  | "delete"
  | "reorder"
  | "rotate"
  | "duplicate"
  | "insert"
  | "organize";

const TOOL_MODES: Record<string, OrganizerMode> = {
  pdf_merge: "merge",
  pdf_split: "split",
  pdf_page_extractor: "extract",
  pdf_delete_pages: "delete",
  pdf_reorder_pages: "reorder",
  pdf_page_rotator: "rotate",
  pdf_duplicate_pages: "duplicate",
  pdf_insert_pages: "insert",
  pdf_organize: "organize",
};

let idCounter = 0;
function nextId(prefix = "pg") {
  idCounter++;
  return `${prefix}_${idCounter}_${Math.random().toString(36).slice(2, 7)}`;
}

function parsePlan(
  value: unknown,
): { source: number; page: number; rotation?: number }[] | null {
  if (typeof value !== "string" || !value.trim()) return null;
  try {
    const parsed = JSON.parse(value);
    if (!Array.isArray(parsed) || parsed.length === 0) return null;
    return parsed
      .map((item) => ({
        source: Number((item as { source?: unknown })?.source ?? 0),
        page: Number((item as { page?: unknown })?.page),
        rotation: Number((item as { rotation?: unknown })?.rotation ?? 0),
      }))
      .filter(
        (item) =>
          Number.isInteger(item.source) &&
          item.source >= 0 &&
          Number.isInteger(item.page) &&
          item.page >= 1,
      );
  } catch {
    return null;
  }
}

function rotationClass(rotation: number) {
  const normalized = ((rotation % 360) + 360) % 360;
  if (normalized === 90) return "pdf-thumb-rot90";
  if (normalized === 180) return "pdf-thumb-rot180";
  if (normalized === 270) return "pdf-thumb-rot270";
  return "";
}

function PageThumbnail({
  open,
  pageNumber,
  rotation,
  size,
}: {
  open: OpenedBrowserPdf | null;
  pageNumber: number;
  rotation: number;
  size: number;
}) {
  const [ref, visible] = useIsVisible<HTMLDivElement>();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!open || !visible || !canvasRef.current) return;
    let active = true;
    setReady(false);
    schedulePdfTask(async () => {
      if (!active || !canvasRef.current) return;
      await renderPdfPageToCanvas(open.pdf, pageNumber, canvasRef.current, {
        targetWidth: Math.round(size * 1.7),
        rotation,
      });
      if (active) setReady(true);
    }).catch(() => {
      if (active) setReady(true);
    });
    return () => {
      active = false;
    };
  }, [open, visible, pageNumber, rotation, size]);
  return (
    <div
      ref={ref}
      className={cx("pdf-thumb", rotationClass(rotation))}
      style={{ width: size, height: Math.round(size * 1.38) }}
    >
      {visible && open ? (
        <canvas
          ref={canvasRef}
          className="pdf-thumb-canvas"
          aria-label={`Page ${pageNumber} thumbnail`}
          style={{ opacity: ready ? 1 : 0.25 }}
        />
      ) : (
        <span className="pdf-thumb-placeholder">Page {pageNumber}</span>
      )}
    </div>
  );
}

export function PdfOrganizer({
  toolId,
  files,
  inputs,
  disabled,
  onChange,
}: {
  toolId: string;
  files: PickedFile[];
  inputs: Record<string, unknown>;
  disabled?: boolean;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const mode: OrganizerMode = TOOL_MODES[toolId] ?? "organize";
  const sourceFiles = useMemo(() => {
    if (mode === "merge") return files;
    if (mode === "insert") return files.slice(0, 1);
    return files.slice(0, 1);
  }, [files, mode]);
  const fileKey = `${toolId}:${sourceFiles.map((file) => file.id).join("|")}`;
  const planField = mode === "insert" ? "basePlan" : "plan";

  const [docs, setDocs] = useState<OpenedBrowserPdf[]>([]);
  const [items, setItems] = useState<OrgItem[]>([]);
  const [selection, setSelection] = useState<Set<string>>(new Set());
  const [past, setPast] = useState<OrgItem[][]>([]);
  const [future, setFuture] = useState<OrgItem[][]>([]);
  const [loading, setLoading] = useState(Boolean(sourceFiles.length));
  const [error, setError] = useState("");
  const [zoom, setZoom] = useState(124);
  const [view, setView] = useState<"grid" | "list">("grid");
  const [dragId, setDragId] = useState<string | null>(null);
  const [dragOverId, setDragOverId] = useState<string | null>(null);
  const [rangeInput, setRangeInput] = useState("");
  const [preview, setPreview] = useState<OrgItem | null>(null);
  const [notice, setNotice] = useState("");
  const docsRef = useRef<OpenedBrowserPdf[]>([]);
  const initialPlanRef = useRef(inputs[planField]);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    let cancelled = false;
    for (const doc of docsRef.current) void doc.destroy();
    docsRef.current = [];
    setDocs([]);
    setItems([]);
    setSelection(new Set());
    setPast([]);
    setFuture([]);
    setError("");
    setNotice("");
    if (!sourceFiles.length) {
      setLoading(false);
      return;
    }
    setLoading(true);
    Promise.all(sourceFiles.map((file) => openBrowserPdf(file.bytes)))
      .then((opened) => {
        if (cancelled) {
          for (const doc of opened) void doc.destroy();
          return;
        }
        docsRef.current = opened;
        setDocs(opened);
        const counts = opened.map((doc) => doc.pdf.numPages);
        let nextItems: OrgItem[] = [];
        if (mode !== "split" && mode !== "extract") {
          const parsedPlan = parsePlan(initialPlanRef.current);
          if (parsedPlan) {
            nextItems = parsedPlan
              .filter(
                (item) =>
                  item.source < counts.length &&
                  item.page <= counts[item.source]!,
              )
              .slice(0, 500)
              .map((item) => ({
                id: nextId(),
                source: item.source,
                page: item.page,
                rotation: (((item.rotation ?? 0) % 360) + 360) % 360,
              }));
          }
        }
        if (!nextItems.length) {
          nextItems = [];
          for (let source = 0; source < counts.length; source++) {
            for (let page = 1; page <= counts[source]!; page++) {
              nextItems.push({ id: nextId(), source, page, rotation: 0 });
            }
          }
        }
        // Avoid re-emitting the example plan unchanged; only emit on mutations.
        setItems(nextItems.slice(0, 500));
        setLoading(false);
      })
      .catch(() => {
        if (!cancelled) {
          setError(
            "One of the PDFs could not be opened for preview. Check that it is valid and not encrypted, or remove it and choose another file.",
          );
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
      for (const doc of docsRef.current) void doc.destroy();
      docsRef.current = [];
    };
    // State intentionally resets when the selected file or tool changes.
  }, [fileKey]);

  useEffect(() => {
    if (!preview) return;
    const handler = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreview(null);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [preview]);

  const sourceLabels = sourceFiles.map((file, index) =>
    mode === "merge" ? `${index + 1}. ${file.name}` : file.name,
  );

  function planFrom(next: OrgItem[]) {
    return next.map((item) => ({
      source: item.source,
      page: item.page,
      ...(item.rotation ? { rotation: item.rotation } : {}),
    }));
  }

  function emitPlan(next: OrgItem[], extra: Record<string, unknown> = {}) {
    if (mode === "split" || mode === "extract") return;
    onChangeRef.current({
      [planField]: JSON.stringify(planFrom(next)),
      ...extra,
    });
  }

  function emitSelection(nextItems: OrgItem[], nextSelection: Set<string>) {
    if (mode === "split") {
      const pages = nextItems
        .filter((item) => nextSelection.has(item.id))
        .map((item) => item.page);
      onChangeRef.current({
        selectedPages: pages.join(","),
        ...(pages.length ? { mode: "selected" } : {}),
      });
      return;
    }
    if (mode === "extract") {
      const selected = nextItems.filter((item) => nextSelection.has(item.id));
      if (!selected.length) {
        onChangeRef.current({ plan: "", pages: "" });
        return;
      }
      onChangeRef.current({
        plan: JSON.stringify(planFrom(selected)),
        pages: "",
      });
    }
  }

  function commit(
    next: OrgItem[],
    options: { emit?: boolean; history?: boolean } = {},
  ) {
    if (options.history !== false) {
      setPast((current) => [...current.slice(-29), items]);
      setFuture([]);
    }
    setItems(next);
    if (options.emit !== false) emitPlan(next);
  }

  function toggleSelection(id: string, checked?: boolean) {
    const next = new Set(selection);
    const shouldSelect = checked ?? !next.has(id);
    if (shouldSelect) next.add(id);
    else next.delete(id);
    setSelection(next);
    emitSelection(items, next);
  }

  function applySelection(sourceItems: OrgItem[], nextSelection: Set<string>) {
    if (mode === "split") {
      setSelection(nextSelection);
      emitSelection(items, nextSelection);
      return;
    }
    // For extract, selection state already represents selected pages.
    setSelection(nextSelection);
    emitSelection(sourceItems, nextSelection);
  }

  function selectAll() {
    applySelection(items, new Set(items.map((item) => item.id)));
  }
  function deselectAll() {
    applySelection(items, new Set());
  }
  function selectOdd() {
    applySelection(
      items,
      new Set(
        items.filter((item) => item.page % 2 === 1).map((item) => item.id),
      ),
    );
  }
  function selectEven() {
    applySelection(
      items,
      new Set(
        items.filter((item) => item.page % 2 === 0).map((item) => item.id),
      ),
    );
  }
  function selectRange() {
    const value = rangeInput.trim().toLowerCase();
    if (!value) return;
    const sourceCount = sourceFiles.length;
    const next = new Set(mode === "extract" ? selection : selection);
    let matched = 0;
    // Range syntax: "2-5" (pages in current order/source), "1:2-4" (source:pages)
    const sourceMatch = /^(\d+):(.+)$/.exec(value);
    const sourceFilter = sourceMatch ? Number(sourceMatch[1]) - 1 : null;
    const spec = sourceMatch ? sourceMatch[2]! : value;
    for (const token of spec.split(",")) {
      const part = token.trim();
      if (!part) continue;
      const range = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
      if (!range) continue;
      const start = Number(range[1]);
      const end = range[2] ? Number(range[2]) : start;
      if (end < start) continue;
      for (const item of items) {
        if (sourceFilter !== null && item.source !== sourceFilter) continue;
        if (sourceFilter !== null && sourceCount <= sourceFilter) continue;
        if (item.page >= start && item.page <= end) {
          next.add(item.id);
          matched++;
        }
      }
    }
    if (!matched) {
      setNotice(
        "That range did not match any pages in the current document order.",
      );
      return;
    }
    setNotice("");
    applySelection(items, next);
  }

  function rotateSelected(delta: number) {
    let targets = selection;
    if (targets.size === 0 && mode === "rotate") {
      // Rotating with no selection rotates every page, matching the default tool behaviour.
      targets = new Set(items.map((item) => item.id));
    }
    if (targets.size === 0) {
      setNotice("Select one or more pages first (or use Select all).");
      return;
    }
    setNotice("");
    const next = items.map((item) =>
      targets.has(item.id)
        ? { ...item, rotation: (((item.rotation + delta) % 360) + 360) % 360 }
        : item,
    );
    commit(next);
  }

  function rotateOne(id: string, delta: number) {
    const next = items.map((item) =>
      item.id === id
        ? { ...item, rotation: (((item.rotation + delta) % 360) + 360) % 360 }
        : item,
    );
    commit(next);
  }

  function deleteIds(ids: Set<string>) {
    if (mode === "extract") {
      setNotice(
        "For Extract PDF pages, select the pages you want to keep and run the tool.",
      );
      return;
    }
    const next = items.filter((item) => !ids.has(item.id));
    if (!next.length) {
      setNotice("A PDF must keep at least one page.");
      return;
    }
    if (mode === "split") {
      setNotice(
        "Split keeps all pages; select pages and choose Split method = Selected pages.",
      );
      return;
    }
    setNotice("");
    const nextSelection = new Set([...selection].filter((id) => !ids.has(id)));
    setSelection(nextSelection);
    commit(next);
  }

  function duplicateIds(ids: Set<string>) {
    if (!ids.size) {
      setNotice("Select one or more pages to duplicate.");
      return;
    }
    const copies = Math.min(5, Math.max(1, Number(inputs.copies ?? 1) || 1));
    const placement = inputs.placement === "end" ? "end" : "after";
    const originals = items.filter((item) => ids.has(item.id));
    let next: OrgItem[];
    if (placement === "end") {
      next = [...items];
      for (let copy = 0; copy < copies; copy++)
        for (const item of originals) next.push({ ...item, id: nextId() });
    } else {
      next = [];
      for (const item of items) {
        next.push(item);
        if (ids.has(item.id))
          for (let copy = 0; copy < copies; copy++)
            next.push({ ...item, id: nextId() });
      }
    }
    if (next.length > 500) {
      setNotice("Duplicating these pages would exceed the 500-page limit.");
      return;
    }
    setNotice("");
    commit(next);
  }

  function moveItem(id: string, direction: -1 | 1) {
    const index = items.findIndex((item) => item.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= items.length) return;
    const next = [...items];
    [next[index], next[target]] = [next[target]!, next[index]!];
    commit(next);
  }

  function reorderTo(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const from = items.findIndex((item) => item.id === dragId);
    const to = items.findIndex((item) => item.id === targetId);
    if (from < 0 || to < 0) return;
    const next = [...items];
    const [moved] = next.splice(from, 1);
    if (!moved) return;
    next.splice(to, 0, moved);
    commit(next);
  }

  function handleDrop(event: DragEvent<HTMLLIElement>, targetId: string) {
    event.preventDefault();
    reorderTo(targetId);
    setDragId(null);
    setDragOverId(null);
  }

  function undo() {
    const previous = past[past.length - 1];
    if (!previous) return;
    setFuture((current) => [items, ...current].slice(0, 30));
    setPast((current) => current.slice(0, -1));
    setItems(previous);
    emitPlan(previous);
    setSelection(new Set());
  }
  function redo() {
    const next = future[0];
    if (!next) return;
    setPast((current) => [...current, items].slice(-30));
    setFuture((current) => current.slice(1));
    setItems(next);
    emitPlan(next);
    setSelection(new Set());
  }

  const supportsRotate = [
    "merge",
    "reorder",
    "rotate",
    "duplicate",
    "organize",
    "insert",
  ].includes(mode);
  const supportsDelete = [
    "merge",
    "delete",
    "reorder",
    "duplicate",
    "organize",
    "insert",
  ].includes(mode);
  const supportsDuplicate = [
    "merge",
    "reorder",
    "duplicate",
    "organize",
    "insert",
  ].includes(mode);
  const supportsReorder =
    mode !== "rotate" && mode !== "split" && mode !== "extract";
  const selectionLabel =
    mode === "split"
      ? "Select pages for the first output; unselected pages form the second output."
      : mode === "extract"
        ? "Select the pages to extract. Your selection becomes the output page order."
        : "Select pages to rotate, delete, duplicate or move together.";
  const selectedCount = selection.size;

  if (!sourceFiles.length)
    return (
      <div className="callout">
        <div>
          <strong>Add a PDF to open the visual page organizer</strong>
          <p style={{ marginTop: 4 }}>
            Choose{" "}
            {mode === "merge"
              ? "at least two PDF files"
              : mode === "insert"
                ? "the base PDF"
                : "a PDF file"}{" "}
            above.
          </p>
        </div>
      </div>
    );

  return (
    <section className="pdf-organizer" aria-label="Visual PDF page organizer">
      <div className="pdf-org-head">
        <div>
          <h3>Visual page organizer</h3>
          <p className="muted small">
            {loading
              ? "Loading pages…"
              : `${items.length} page${items.length === 1 ? "" : "s"}${selectedCount ? ` · ${selectedCount} selected` : ""} · ${selectionLabel}`}
          </p>
        </div>
        {!loading && (
          <div
            className="pdf-org-view-toggle"
            role="group"
            aria-label="Organizer view"
          >
            <button
              type="button"
              className={cx(
                "button button-small",
                view === "grid" ? "button-primary" : "button-secondary",
              )}
              aria-pressed={view === "grid"}
              onClick={() => setView("grid")}
            >
              <Grid2x2 size={14} aria-hidden="true" /> Grid
            </button>
            <button
              type="button"
              className={cx(
                "button button-small",
                view === "list" ? "button-primary" : "button-secondary",
              )}
              aria-pressed={view === "list"}
              onClick={() => setView("list")}
            >
              <List size={14} aria-hidden="true" /> List
            </button>
          </div>
        )}
      </div>

      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
      {notice && (
        <p className="status-line" role="status" style={{ marginBottom: 8 }}>
          {notice}
        </p>
      )}
      {loading && (
        <p className="status-line" role="status">
          <LoaderCircle size={14} className="spin" aria-hidden="true" /> Opening
          PDF pages for preview…
        </p>
      )}

      {!loading && items.length > 0 && (
        <>
          <div
            className="pdf-org-toolbar"
            role="toolbar"
            aria-label="Page selection and editing controls"
          >
            <div className="pdf-org-group" role="group" aria-label="Selection">
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={selectAll}
                disabled={disabled}
              >
                <CheckSquare size={14} aria-hidden="true" /> Select all
              </button>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={deselectAll}
                disabled={disabled}
              >
                <Square size={14} aria-hidden="true" /> Deselect all
              </button>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={selectOdd}
                disabled={disabled}
              >
                Odd pages
              </button>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={selectEven}
                disabled={disabled}
              >
                Even pages
              </button>
              <span className="pdf-org-range">
                <label htmlFor={`pdf-org-range-${toolId}`} className="sr-only">
                  Select page range
                </label>
                <input
                  id={`pdf-org-range-${toolId}`}
                  type="text"
                  placeholder="Range e.g. 2-5 or 2:1-3"
                  value={rangeInput}
                  disabled={disabled}
                  onChange={(event) => setRangeInput(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      selectRange();
                    }
                  }}
                />
                <button
                  type="button"
                  className="button button-secondary button-small"
                  onClick={selectRange}
                  disabled={disabled}
                >
                  Select range
                </button>
              </span>
            </div>
            <div
              className="pdf-org-group"
              role="group"
              aria-label="Page actions"
            >
              {supportsRotate && (
                <>
                  <button
                    type="button"
                    className="button button-secondary button-small"
                    onClick={() => rotateSelected(-90)}
                    disabled={disabled || (!selectedCount && mode !== "rotate")}
                    aria-label="Rotate selected pages left 90 degrees"
                  >
                    <RotateCcw size={14} aria-hidden="true" /> 90°
                  </button>
                  <button
                    type="button"
                    className="button button-secondary button-small"
                    onClick={() => rotateSelected(90)}
                    disabled={disabled || (!selectedCount && mode !== "rotate")}
                    aria-label="Rotate selected pages right 90 degrees"
                  >
                    <RotateCw size={14} aria-hidden="true" /> 90°
                  </button>
                </>
              )}
              {supportsDuplicate && (
                <button
                  type="button"
                  className="button button-secondary button-small"
                  onClick={() => duplicateIds(selection)}
                  disabled={disabled || selectedCount === 0}
                >
                  <Copy size={14} aria-hidden="true" /> Duplicate selected
                </button>
              )}
              {supportsDelete && (
                <button
                  type="button"
                  className="button button-secondary button-small"
                  onClick={() => deleteIds(selection)}
                  disabled={
                    disabled || selectedCount === 0 || items.length <= 1
                  }
                >
                  <Trash2 size={14} aria-hidden="true" /> Delete selected
                </button>
              )}
              <button
                type="button"
                className="button button-ghost button-small"
                onClick={undo}
                disabled={disabled || past.length === 0}
              >
                <Undo2 size={14} aria-hidden="true" /> Undo
              </button>
              <button
                type="button"
                className="button button-ghost button-small"
                onClick={redo}
                disabled={disabled || future.length === 0}
              >
                <Redo2 size={14} aria-hidden="true" /> Redo
              </button>
            </div>
            <label className="pdf-org-zoom">
              <span>Zoom</span>
              <input
                type="range"
                min={84}
                max={190}
                step={2}
                value={zoom}
                disabled={disabled}
                onChange={(event) => setZoom(Number(event.target.value))}
                aria-label="Thumbnail size"
              />
            </label>
          </div>

          <ol
            className={cx("pdf-org-list", view === "list" && "is-list")}
            style={{ ["--org-thumb" as string]: `${zoom}px` }}
          >
            {items.map((item, index) => {
              const selected = selection.has(item.id);
              return (
                <li
                  key={item.id}
                  className={cx(
                    "pdf-org-card",
                    selected && "is-selected",
                    dragOverId === item.id && "is-drag-over",
                  )}
                  draggable={supportsReorder && !disabled}
                  onDragStart={(event) => {
                    setDragId(item.id);
                    event.dataTransfer.effectAllowed = "move";
                    event.dataTransfer.setData("text/plain", item.id);
                  }}
                  onDragOver={(event) => {
                    if (!supportsReorder) return;
                    event.preventDefault();
                    setDragOverId(item.id);
                  }}
                  onDragLeave={() =>
                    setDragOverId((current) =>
                      current === item.id ? null : current,
                    )
                  }
                  onDrop={(event) => handleDrop(event, item.id)}
                  onDragEnd={() => {
                    setDragId(null);
                    setDragOverId(null);
                  }}
                  aria-label={`Page ${item.page} from ${sourceLabels[item.source] ?? "document"}${item.rotation ? `, rotated ${item.rotation} degrees` : ""}`}
                >
                  <div className="pdf-org-card-head">
                    <label className="pdf-org-select">
                      <input
                        type="checkbox"
                        checked={selected}
                        disabled={disabled}
                        onChange={(event) =>
                          toggleSelection(item.id, event.target.checked)
                        }
                        aria-label={`Select page ${item.page} (position ${index + 1})`}
                      />
                      <span>
                        <strong>Page {item.page}</strong>
                        <span className="muted small">
                          {mode === "merge" || sourceLabels.length > 1
                            ? `${sourceLabels[item.source] ?? "Document"} · position ${index + 1}`
                            : `Position ${index + 1}`}
                          {item.rotation ? ` · ${item.rotation}°` : ""}
                        </span>
                      </span>
                    </label>
                    <button
                      type="button"
                      className="icon-button icon-button-small"
                      aria-label={`Preview page ${item.page} (position ${index + 1}) full size`}
                      onClick={() => setPreview(item)}
                      disabled={disabled}
                    >
                      <Maximize2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                  <button
                    type="button"
                    className="pdf-org-thumb-button"
                    onClick={() => setPreview(item)}
                    disabled={disabled}
                    aria-label={`Open full-page preview of page ${item.page}`}
                  >
                    <PageThumbnail
                      open={docs[item.source] ?? null}
                      pageNumber={item.page}
                      rotation={item.rotation}
                      size={zoom}
                    />
                  </button>
                  <div className="pdf-org-card-actions">
                    {supportsReorder && (
                      <>
                        <button
                          type="button"
                          className="icon-button icon-button-small"
                          aria-label={`Move page ${item.page} earlier`}
                          disabled={disabled || index === 0}
                          onClick={() => moveItem(item.id, -1)}
                        >
                          <ArrowLeft size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="icon-button icon-button-small"
                          aria-label={`Move page ${item.page} later`}
                          disabled={disabled || index === items.length - 1}
                          onClick={() => moveItem(item.id, 1)}
                        >
                          <ArrowRight size={14} aria-hidden="true" />
                        </button>
                      </>
                    )}
                    {supportsRotate && (
                      <>
                        <button
                          type="button"
                          className="icon-button icon-button-small"
                          aria-label={`Rotate page ${item.page} left`}
                          disabled={disabled}
                          onClick={() => rotateOne(item.id, -90)}
                        >
                          <RotateCcw size={14} aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          className="icon-button icon-button-small"
                          aria-label={`Rotate page ${item.page} right`}
                          disabled={disabled}
                          onClick={() => rotateOne(item.id, 90)}
                        >
                          <RotateCw size={14} aria-hidden="true" />
                        </button>
                      </>
                    )}
                    {supportsDuplicate && (
                      <button
                        type="button"
                        className="icon-button icon-button-small"
                        aria-label={`Duplicate page ${item.page}`}
                        disabled={disabled}
                        onClick={() => duplicateIds(new Set([item.id]))}
                      >
                        <Copy size={14} aria-hidden="true" />
                      </button>
                    )}
                    {supportsDelete && (
                      <button
                        type="button"
                        className="icon-button icon-button-small"
                        aria-label={`Delete page ${item.page}`}
                        disabled={disabled || items.length <= 1}
                        onClick={() => deleteIds(new Set([item.id]))}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    )}
                  </div>
                </li>
              );
            })}
          </ol>
        </>
      )}

      {preview && (
        <div
          className="pdf-org-modal-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPreview(null);
          }}
        >
          <div
            className="pdf-org-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`Full-page preview of page ${preview.page}`}
          >
            <div className="pdf-org-modal-head">
              <strong>
                Page {preview.page}
                {preview.rotation ? ` · rotated ${preview.rotation}°` : ""}
              </strong>
              <button
                type="button"
                className="icon-button"
                aria-label="Close full-page preview"
                onClick={() => setPreview(null)}
                autoFocus
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>
            <PreviewLarge item={preview} open={docs[preview.source] ?? null} />
          </div>
        </div>
      )}
    </section>
  );
}

function PreviewLarge({
  item,
  open,
}: {
  item: OrgItem;
  open: OpenedBrowserPdf | null;
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (!open || !canvasRef.current) return;
    let active = true;
    setLoading(true);
    schedulePdfTask(async () => {
      if (!active || !canvasRef.current) return;
      await renderPdfPageToCanvas(open.pdf, item.page, canvasRef.current, {
        targetWidth: 940,
        rotation: item.rotation,
      });
    })
      .catch(() => undefined)
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open, item.page, item.rotation]);
  return (
    <div className="pdf-org-preview-large">
      <canvas
        ref={canvasRef}
        aria-label={`Large preview of page ${item.page}`}
      />
      {loading && (
        <span className="status-line" role="status">
          <LoaderCircle size={14} className="spin" aria-hidden="true" />{" "}
          Rendering…
        </span>
      )}
    </div>
  );
}
