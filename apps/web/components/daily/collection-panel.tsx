"use client";

import { useMemo, useRef, useState, type DragEvent } from "react";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Download,
  FileJson,
  FileText,
  Pencil,
  Plus,
  Printer,
  Redo2,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  Undo2,
  Upload,
  X,
} from "lucide-react";
import {
  buildIcsEvent,
  toCsv,
  toIcsCalendar,
  toPrintableHtml,
  toTextLines,
  type DailyRecord,
} from "@utilora/calculator-engine/daily";
import type { DailyCollectionConfig, DailyItemField } from "@/lib/daily-data";
import { downloadText, printHtml, useDailyCollection } from "@/lib/daily-store";
import { cx } from "@/components/ui/primitives";

function defaultFor(field: DailyItemField): string | number | boolean {
  if (field.type === "checkbox") return false;
  // Starting at the minimum keeps HTML constraint validation (min/step) happy,
  // so the add form can never be silently blocked by an invalid default.
  if (field.type === "number") return field.min ?? 0;
  if (field.type === "select") return field.options?.[0] ?? "";
  return "";
}

function initialDraft(
  fields: DailyItemField[],
): Record<string, string | number | boolean> {
  return Object.fromEntries(
    fields.map((field) => [field.key, defaultFor(field)]),
  );
}

function daysUntil(date: string): number {
  const today = new Date();
  const start = Date.UTC(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );
  const target = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(target)) return Number.NaN;
  return Math.round((target - start) / 86_400_000);
}

function FieldInput({
  field,
  value,
  onChange,
  idPrefix,
}: {
  field: DailyItemField;
  value: string | number | boolean;
  onChange: (value: string | number | boolean) => void;
  idPrefix: string;
}) {
  const id = `${idPrefix}-${field.key}`;
  if (field.type === "checkbox")
    return (
      <label className="daily-check" htmlFor={id}>
        <input
          id={id}
          type="checkbox"
          checked={value === true}
          onChange={(event) => onChange(event.target.checked)}
        />
        <span>{field.label}</span>
      </label>
    );
  return (
    <label className="daily-field" htmlFor={id}>
      <span>{field.label}</span>
      {field.type === "select" ? (
        <select
          id={id}
          value={String(value)}
          onChange={(event) => onChange(event.target.value)}
        >
          {(field.options ?? []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <input
          id={id}
          type={
            field.type === "number"
              ? "number"
              : field.type === "date"
                ? "date"
                : field.type === "time"
                  ? "time"
                  : "text"
          }
          value={String(value)}
          min={field.min}
          max={field.max}
          step={field.step}
          placeholder={field.placeholder}
          onChange={(event) =>
            onChange(
              field.type === "number"
                ? Number(event.target.value)
                : event.target.value,
            )
          }
        />
      )}
    </label>
  );
}

function csvRows(config: DailyCollectionConfig, items: DailyRecord[]) {
  const headers = config.fields.map((field) => field.label);
  const rows = items.map((item) =>
    config.fields.map((field) => item[field.key] ?? ""),
  );
  return { headers, rows };
}

export function CollectionPanel({
  toolId,
  name,
  config,
}: {
  toolId: string;
  name: string;
  config: DailyCollectionConfig;
}) {
  const store = useDailyCollection(toolId);
  const [draft, setDraft] = useState(() => initialDraft(config.fields));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<
    Record<string, string | number | boolean>
  >({});
  const [search, setSearch] = useState("");
  const [groupFilter, setGroupFilter] = useState("all");
  const [sortKey, setSortKey] = useState("manual");
  const [hideDone, setHideDone] = useState(false);
  const [message, setMessage] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [importText, setImportText] = useState("");
  const [actionOutput, setActionOutput] = useState<string[] | null>(null);
  const dragIndex = useRef<number | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const derivedOf = (item: DailyRecord) =>
    Object.fromEntries(
      (config.derived ?? []).map((entry) => [entry.key, entry.compute(item)]),
    ) as Record<string, number | string>;

  const enriched = useMemo(
    () => store.items.map((item) => ({ item, derived: derivedOf(item) })),
    // derivedOf is pure config; items drive recalculation
    [store.items],
  );

  const groupValues = useMemo(() => {
    if (!config.groupBy) return [];
    const values = new Set<string>();
    for (const entry of enriched) {
      const value = entry.derived[config.groupBy] ?? entry.item[config.groupBy];
      if (value !== undefined && value !== "") values.add(String(value));
    }
    return [...values].sort();
  }, [config.groupBy, enriched]);

  const visible = useMemo(() => {
    const needle = search.trim().toLowerCase();
    let list = enriched.filter(({ item, derived }) => {
      if (hideDone && config.doneField && item[config.doneField]) return false;
      if (groupFilter !== "all" && config.groupBy) {
        const value = derived[config.groupBy] ?? item[config.groupBy];
        if (String(value ?? "") !== groupFilter) return false;
      }
      if (!needle) return true;
      return Object.values(item).some((value) =>
        String(value ?? "")
          .toLowerCase()
          .includes(needle),
      );
    });
    if (sortKey !== "manual") {
      list = [...list].sort((a, b) => {
        const read = (entry: typeof a) =>
          entry.derived[sortKey] ?? entry.item[sortKey];
        const left = read(a);
        const right = read(b);
        if (typeof left === "number" && typeof right === "number")
          return right - left;
        return String(left ?? "").localeCompare(String(right ?? ""));
      });
    }
    return list;
  }, [
    config.doneField,
    config.groupBy,
    enriched,
    groupFilter,
    hideDone,
    search,
    sortKey,
  ]);

  const grouped = useMemo(() => {
    if (!config.groupBy) return [{ key: "", entries: visible }];
    const map = new Map<string, typeof visible>();
    for (const entry of visible) {
      const value = String(
        entry.derived[config.groupBy] ??
          entry.item[config.groupBy] ??
          "Uncategorized",
      );
      map.set(value, [...(map.get(value) ?? []), entry]);
    }
    return [...map.entries()].map(([key, entries]) => ({ key, entries }));
  }, [config.groupBy, visible]);

  const metrics = (config.metrics ?? []).map((metric) => {
    if (metric.kind === "count")
      return { ...metric, value: store.items.length };
    if (metric.kind === "done")
      return {
        ...metric,
        value: config.doneField
          ? store.items.filter((item) => item[config.doneField!]).length
          : 0,
      };
    const values = enriched.map(({ item, derived }) =>
      Number(derived[metric.field!] ?? item[metric.field!] ?? 0),
    );
    if (metric.kind === "average")
      return {
        ...metric,
        value: values.length
          ? Math.round(
              (values.reduce((sum, value) => sum + value, 0) / values.length) *
                100,
            ) / 100
          : 0,
      };
    return {
      ...metric,
      value:
        Math.round(values.reduce((sum, value) => sum + value, 0) * 100) / 100,
    };
  });

  const doneCount = config.doneField
    ? store.items.filter((item) => item[config.doneField!]).length
    : 0;

  const notify = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(""), 4000);
  };

  const addDraft = () => {
    // Only free-text fields are required; dates, numbers and options may be blank.
    const missing = config.fields.find(
      (field) =>
        field.type === "text" && String(draft[field.key] ?? "").trim() === "",
    );
    if (missing) {
      notify(`${missing.label} is required.`);
      return;
    }
    store.add(draft);
    setDraft(initialDraft(config.fields));
    setActionOutput(null);
  };

  const exportJson = () => {
    downloadText(`${toolId}.json`, store.exportJson(), "application/json");
    notify("JSON exported.");
  };

  const exportCsv = () => {
    const { headers, rows } = csvRows(config, store.items);
    downloadText(`${toolId}.csv`, toCsv(headers, rows), "text/csv");
    notify("CSV exported with formula protection.");
  };

  const exportTxt = () => {
    const text = toTextLines([
      {
        title: name,
        lines: store.items.map((item) =>
          config.fields
            .map((field) => `${field.label}: ${String(item[field.key] ?? "")}`)
            .join(" · "),
        ),
      },
    ]);
    downloadText(`${toolId}.txt`, text, "text/plain");
    notify("Text file exported.");
  };

  const exportIcs = () => {
    if (!config.exportIcs) return;
    const events: {
      uid: string;
      startUtc: string;
      endUtc: string;
      title: string;
    }[] = [];
    const problems: string[] = [];
    store.items.forEach((item, index) => {
      try {
        const built = buildIcsEvent({
          title: String(
            item[config.exportIcs!.titleField] ?? `Event ${index + 1}`,
          ),
          date: String(item[config.exportIcs!.dateField] ?? ""),
          startTime:
            String(item[config.exportIcs!.startField] ?? "") || "09:00",
          ...(config.exportIcs!.endField && item[config.exportIcs!.endField]
            ? { endTime: String(item[config.exportIcs!.endField]) }
            : { durationMinutes: 60 }),
          timeZone: "UTC",
        });
        events.push({
          uid: built.uid,
          startUtc: built.startUtc,
          endUtc: built.endUtc,
          title: String(
            item[config.exportIcs!.titleField] ?? `Event ${index + 1}`,
          ),
        });
      } catch {
        problems.push(
          `Row ${index + 1} skipped: it needs a valid date and start time.`,
        );
      }
    });
    if (events.length === 0) {
      notify("Add at least one event with a date and start time first.");
      return;
    }
    downloadText(`${toolId}.ics`, toIcsCalendar(events), "text/calendar");
    notify(
      problems.length
        ? `ICS exported with ${events.length} events; ${problems.length} row(s) skipped.`
        : `ICS exported with ${events.length} events.`,
    );
  };

  const print = () => {
    const { headers, rows } = csvRows(config, store.items);
    printHtml(
      toPrintableHtml({
        title: name,
        subtitle: `Printed from ZappyKit Daily · ${store.items.length} ${config.itemName}${store.items.length === 1 ? "" : "s"}`,
        sections: [
          { heading: "Your list", table: { headers, rows } },
          ...(metrics.length
            ? [
                {
                  heading: "Summary",
                  lines: metrics.map(
                    (metric) =>
                      `${metric.label}: ${metric.value}${metric.unit ? ` ${metric.unit}` : ""}`,
                  ),
                },
              ]
            : []),
        ],
        footer: "Saved on your device. ZappyKit did not upload this list.",
      }),
      name,
    );
  };

  const importFromText = () => {
    try {
      const count = store.importJson(importText, "merge");
      setImportOpen(false);
      setImportText("");
      notify(`Imported. The list now has ${count} items.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "Import failed.");
    }
  };

  const importFile = async (file: File | undefined) => {
    if (!file) return;
    if (file.size > 2_000_000) {
      notify("Keep import files under 2 MB.");
      return;
    }
    const text = await file.text();
    setImportText(text);
    setImportOpen(true);
  };

  const onDrop = (event: DragEvent, index: number) => {
    event.preventDefault();
    const from = dragIndex.current;
    dragIndex.current = null;
    if (from === null) return;
    store.reorder(from, index);
  };

  const clearAll = () => {
    if (
      window.confirm(
        `Delete all ${store.items.length} saved ${config.itemName}(s) from this device? This cannot be undone after you leave the page.`,
      )
    )
      store.clear();
  };

  return (
    <section className="daily-panel" aria-labelledby={`daily-${toolId}-title`}>
      <header className="daily-panel-head">
        <div>
          <p className="eyebrow">Workspace</p>
          <h2 id={`daily-${toolId}-title`}>{name} workspace</h2>
          <p className="muted">
            Saved in this browser only.{" "}
            {store.items.length > 0
              ? `${store.items.length} saved.`
              : "Nothing saved yet."}
          </p>
        </div>
        <div className="daily-head-actions">
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={store.undo}
            disabled={!store.canUndo}
            aria-label="Undo last change"
          >
            <Undo2 size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={store.redo}
            disabled={!store.canRedo}
            aria-label="Redo last undone change"
          >
            <Redo2 size={15} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={() => fileRef.current?.click()}
          >
            <Upload size={15} aria-hidden="true" /> Import
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json,.txt"
            hidden
            onChange={(event) => void importFile(event.target.files?.[0])}
          />
        </div>
      </header>

      {store.recovered && (
        <div className="daily-banner" role="status">
          <span>
            Some saved data was damaged and was recovered as far as possible.
            Export a backup, then review the list.
          </span>
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={store.dismissRecovered}
          >
            Dismiss
          </button>
        </div>
      )}

      <div className="daily-metrics" role="list" aria-label="List summary">
        {metrics.map((metric) => (
          <div className="daily-metric" role="listitem" key={metric.id}>
            <span>{metric.label}</span>
            <strong>
              {metric.value}
              {metric.unit ? ` ${metric.unit}` : ""}
            </strong>
          </div>
        ))}
        {config.doneField && store.items.length > 0 && (
          <div className="daily-metric daily-metric-progress" role="listitem">
            <span>Progress</span>
            <strong>
              {doneCount}/{store.items.length}
            </strong>
            <div
              className="daily-progress"
              role="progressbar"
              aria-valuenow={doneCount}
              aria-valuemin={0}
              aria-valuemax={store.items.length}
              aria-label="Completion"
            >
              <span
                style={{ width: `${(doneCount / store.items.length) * 100}%` }}
              />
            </div>
          </div>
        )}
      </div>

      <form
        className="daily-add-form"
        onSubmit={(event) => {
          event.preventDefault();
          addDraft();
        }}
      >
        {config.fields.map((field) => (
          <FieldInput
            key={field.key}
            field={field}
            value={draft[field.key] ?? defaultFor(field)}
            onChange={(value) =>
              setDraft((current) => ({ ...current, [field.key]: value }))
            }
            idPrefix={`add-${toolId}`}
          />
        ))}
        <button
          type="submit"
          className="button button-primary daily-add-button"
        >
          <Plus size={16} aria-hidden="true" /> Add {config.itemName}
        </button>
      </form>

      {(config.presets?.length ?? 0) > 0 && (
        <div className="daily-presets">
          <span className="muted">
            <Sparkles size={14} aria-hidden="true" /> Start from a template:
          </span>
          {config.presets!.map((preset) => (
            <button
              key={preset.id}
              type="button"
              className="chip"
              onClick={() => {
                store.addMany(preset.items);
                notify(
                  `Added ${preset.items.length} items from “${preset.label}”.`,
                );
              }}
            >
              {preset.label}
            </button>
          ))}
        </div>
      )}

      <div className="daily-toolbar">
        <label className="daily-search">
          <Search size={15} aria-hidden="true" />
          <span className="sr-only">Search saved items</span>
          <input
            type="search"
            placeholder={`Search ${config.itemName}s…`}
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>
        {config.groupBy && groupValues.length > 0 && (
          <select
            aria-label={`Filter by ${config.groupBy}`}
            value={groupFilter}
            onChange={(event) => setGroupFilter(event.target.value)}
          >
            <option value="all">All groups</option>
            {groupValues.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </select>
        )}
        <select
          aria-label="Sort saved items"
          value={sortKey}
          onChange={(event) => setSortKey(event.target.value)}
        >
          <option value="manual">Manual order</option>
          {config.primaryField && (
            <option value={config.primaryField}>Name</option>
          )}
          {(config.sortOptions ?? []).map((option) => (
            <option key={option.key} value={option.key}>
              {option.label}
            </option>
          ))}
        </select>
        {config.doneField && (
          <label className="daily-check">
            <input
              type="checkbox"
              checked={hideDone}
              onChange={(event) => setHideDone(event.target.checked)}
            />
            <span>Hide done</span>
          </label>
        )}
        <span className="daily-count">
          <ArrowUpDown size={14} aria-hidden="true" /> {visible.length} shown
        </span>
      </div>

      <div className="daily-list" aria-live="polite">
        {!store.ready ? (
          <p className="muted">Loading saved items…</p>
        ) : visible.length === 0 ? (
          <p className="daily-empty">
            {store.items.length === 0
              ? config.emptyHint
              : "No items match the current filter."}
          </p>
        ) : (
          grouped.map((group) => (
            <div key={group.key || "all"}>
              {group.key && (
                <h3 className="daily-group-title">
                  {group.key}{" "}
                  <span className="muted">({group.entries.length})</span>
                </h3>
              )}
              <ul className="daily-items">
                {group.entries.map(({ item, derived }) => {
                  const index = store.items.indexOf(item);
                  const editing = editingId === item.id;
                  return (
                    <li
                      key={String(item.id)}
                      className={cx(
                        "daily-item",
                        config.doneField && item[config.doneField]
                          ? "is-done"
                          : undefined,
                      )}
                      draggable
                      onDragStart={() => {
                        dragIndex.current = index;
                      }}
                      onDragOver={(event) => event.preventDefault()}
                      onDrop={(event) => onDrop(event, index)}
                    >
                      <span className="daily-drag" aria-hidden="true">
                        ⋮⋮
                      </span>
                      {config.doneField && (
                        <input
                          type="checkbox"
                          checked={item[config.doneField] === true}
                          onChange={() => store.toggleDone(String(item.id))}
                          aria-label={`Mark ${String(item[config.primaryField] ?? config.itemName)} done`}
                        />
                      )}
                      <div className="daily-item-main">
                        {editing ? (
                          <div className="daily-edit-grid">
                            {config.fields.map((field) => (
                              <FieldInput
                                key={field.key}
                                field={field}
                                value={
                                  (editDraft[field.key] ??
                                    item[field.key] ??
                                    defaultFor(field)) as
                                    string | number | boolean
                                }
                                onChange={(value) =>
                                  setEditDraft((current) => ({
                                    ...current,
                                    [field.key]: value,
                                  }))
                                }
                                idPrefix={`edit-${String(item.id)}`}
                              />
                            ))}
                            <div className="daily-edit-actions">
                              <button
                                type="button"
                                className="button button-small button-primary"
                                onClick={() => {
                                  store.update(String(item.id), editDraft);
                                  setEditingId(null);
                                  setEditDraft({});
                                }}
                              >
                                <Check size={14} aria-hidden="true" /> Save
                              </button>
                              <button
                                type="button"
                                className="button button-small button-secondary"
                                onClick={() => {
                                  setEditingId(null);
                                  setEditDraft({});
                                }}
                              >
                                <X size={14} aria-hidden="true" /> Cancel
                              </button>
                            </div>
                          </div>
                        ) : (
                          <>
                            <strong className="daily-item-title">
                              {String(
                                item[config.primaryField] ?? "(untitled)",
                              )}
                            </strong>
                            <span className="daily-item-meta">
                              {config.fields
                                .filter(
                                  (field) => field.key !== config.primaryField,
                                )
                                .map((field) => {
                                  const value = item[field.key];
                                  if (
                                    value === undefined ||
                                    value === "" ||
                                    value === false
                                  )
                                    return null;
                                  if (field.type === "checkbox")
                                    return value === true ? (
                                      <span
                                        key={field.key}
                                        className="chip chip-small"
                                      >
                                        {field.label}
                                      </span>
                                    ) : null;
                                  if (field.type === "date") {
                                    const days = daysUntil(String(value));
                                    return (
                                      <span
                                        key={field.key}
                                        className="chip chip-small"
                                      >
                                        {String(value)}
                                        {field.countdown &&
                                        Number.isFinite(days)
                                          ? days === 0
                                            ? " · today"
                                            : days > 0
                                              ? ` · in ${days}d`
                                              : ` · ${-days}d ago`
                                          : ""}
                                      </span>
                                    );
                                  }
                                  return (
                                    <span key={field.key} className="muted">
                                      {field.label}: {String(value)}
                                    </span>
                                  );
                                })}
                              {(config.derived ?? []).map((entry) =>
                                derived[entry.key] !== undefined &&
                                derived[entry.key] !== "" ? (
                                  <span
                                    key={entry.key}
                                    className="chip chip-small chip-accent"
                                  >
                                    {entry.label}: {String(derived[entry.key])}
                                    {entry.unit ? ` ${entry.unit}` : ""}
                                  </span>
                                ) : null,
                              )}
                            </span>
                          </>
                        )}
                      </div>
                      {!editing && (
                        <div className="daily-item-actions">
                          <button
                            type="button"
                            className="icon-button"
                            aria-label={`Move ${String(item[config.primaryField] ?? config.itemName)} up`}
                            onClick={() => store.reorder(index, index - 1)}
                            disabled={index <= 0}
                          >
                            <ArrowUp size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-button"
                            aria-label={`Move ${String(item[config.primaryField] ?? config.itemName)} down`}
                            onClick={() => store.reorder(index, index + 1)}
                            disabled={index >= store.items.length - 1}
                          >
                            <ArrowDown size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-button"
                            aria-label={`Edit ${String(item[config.primaryField] ?? config.itemName)}`}
                            onClick={() => {
                              setEditingId(String(item.id));
                              setEditDraft({});
                            }}
                          >
                            <Pencil size={14} aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            className="icon-button icon-button-danger"
                            aria-label={`Delete ${String(item[config.primaryField] ?? config.itemName)}`}
                            onClick={() => store.remove(String(item.id))}
                          >
                            <Trash2 size={14} aria-hidden="true" />
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))
        )}
      </div>

      {(config.rank || config.action) && (
        <div className="daily-insights">
          {config.action && (
            <div className="daily-insight-card">
              <h3>{config.action.label}</h3>
              <button
                type="button"
                className="button button-small button-primary"
                disabled={store.items.length < (config.action.minItems ?? 1)}
                onClick={() => {
                  try {
                    setActionOutput(config.action!.run(store.items));
                  } catch (error) {
                    setActionOutput([
                      error instanceof Error
                        ? error.message
                        : "Could not run the action.",
                    ]);
                  }
                }}
              >
                <Sparkles size={14} aria-hidden="true" /> {config.action.label}
              </button>
              {actionOutput && (
                <ul className="daily-rank">
                  {actionOutput.map((line, index) => (
                    <li key={`${line}-${index}`}>{line}</li>
                  ))}
                </ul>
              )}
            </div>
          )}
          {config.rank && (
            <div className="daily-insight-card">
              <h3>{config.rankTitle ?? "Ranking"}</h3>
              {(() => {
                const ranked = config.rank!(store.items);
                return ranked.length === 0 ? (
                  <p className="muted">
                    Add at least two items to see a ranking.
                  </p>
                ) : (
                  <ol className="daily-rank">
                    {ranked.map((entry, index) => (
                      <li key={`${entry.label}-${index}`}>
                        <strong>{entry.label}</strong>
                        {entry.detail ? (
                          <span className="muted"> · {entry.detail}</span>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {importOpen && (
        <div className="daily-import">
          <label htmlFor={`import-${toolId}`}>
            Paste an exported JSON file to import it
          </label>
          <textarea
            id={`import-${toolId}`}
            rows={6}
            value={importText}
            onChange={(event) => setImportText(event.target.value)}
            placeholder='{"app":"utilora-daily","version":1,"items":[…]}'
          />
          <div className="daily-import-actions">
            <button
              type="button"
              className="button button-small button-primary"
              onClick={importFromText}
            >
              Import and merge
            </button>
            <button
              type="button"
              className="button button-small button-secondary"
              onClick={() => {
                setImportOpen(false);
                setImportText("");
              }}
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      <footer className="daily-panel-footer">
        <div className="daily-export-row">
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={exportJson}
            disabled={store.items.length === 0}
          >
            <FileJson size={14} aria-hidden="true" /> JSON
          </button>
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={exportCsv}
            disabled={store.items.length === 0}
          >
            <Download size={14} aria-hidden="true" /> CSV
          </button>
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={exportTxt}
            disabled={store.items.length === 0}
          >
            <FileText size={14} aria-hidden="true" /> TXT
          </button>
          {config.exportIcs && (
            <button
              type="button"
              className="button button-small button-secondary"
              onClick={exportIcs}
              disabled={store.items.length === 0}
            >
              <FileJson size={14} aria-hidden="true" /> ICS
            </button>
          )}
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={print}
            disabled={store.items.length === 0}
          >
            <Printer size={14} aria-hidden="true" /> Print
          </button>
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={() => setImportOpen((open) => !open)}
          >
            <Upload size={14} aria-hidden="true" /> Paste import
          </button>
          <button
            type="button"
            className="button button-small button-outline-danger"
            onClick={clearAll}
            disabled={store.items.length === 0}
          >
            <RotateCcw size={14} aria-hidden="true" /> Clear all
          </button>
        </div>
        <p className="daily-privacy-note">
          Stored in this browser’s local storage. Nothing here is uploaded.
          Export a backup before clearing browser data.
        </p>
      </footer>

      <p className="daily-message" role="status" aria-live="polite">
        {message}
      </p>
    </section>
  );
}
