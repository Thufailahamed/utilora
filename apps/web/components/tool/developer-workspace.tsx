"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  Braces,
  CircleAlert,
  Columns2,
  Copy,
  Download,
  Expand,
  FileUp,
  LoaderCircle,
  Minimize,
  Play,
  RotateCcw,
  Rows2,
  Search,
  Terminal,
} from "lucide-react";
import { execute } from "@utilora/tool-runtime";
import type { DeveloperField } from "@utilora/text-engine/developer";
import type { ClientTool } from "@/lib/client-tool";
import type { ToolUiConfig } from "@/lib/tool-ui";
import { CopyButton } from "@/components/ui/copy-button";
import { recordRecent } from "@/lib/local-store";

type DeveloperOutput = {
  output: string;
  format: string;
  details: Record<string, string | number | boolean | null>;
  table?: { columns: string[]; rows: (string | number)[][] };
  tree?: DeveloperTreeNode[];
  preview?: { kind: string; value: string };
  warnings: string[];
  assumptions: string[];
};
type DeveloperTreeNode = {
  key: string;
  type: string;
  value?: string;
  children?: DeveloperTreeNode[];
};
type InputValue = string | number | boolean;
type Preferences = { fontSize: number; wrap: boolean; tabSize: number };

const DEFAULT_PREFERENCES: Preferences = {
  fontSize: 14,
  wrap: true,
  tabSize: 2,
};
const PREFERENCES_KEY = "utilora.developer.preferences";

function readPreferences(): Preferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  try {
    const raw = window.localStorage.getItem(PREFERENCES_KEY);
    return raw
      ? { ...DEFAULT_PREFERENCES, ...(JSON.parse(raw) as Partial<Preferences>) }
      : DEFAULT_PREFERENCES;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

function downloadText(name: string, text: string, mime = "text/plain") {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

function extension(format: string): string {
  const map: Record<string, string> = {
    json: "json",
    yaml: "yaml",
    xml: "xml",
    csv: "csv",
    sql: "sql",
    javascript: "js",
    typescript: "ts",
    python: "py",
    css: "css",
    html: "html",
    markdown: "md",
    graphql: "graphql",
    bash: "sh",
    toml: "toml",
    env: "env",
    dockerfile: "Dockerfile",
    diff: "diff",
    hex: "txt",
    text: "txt",
  };
  return map[format.toLowerCase()] ?? "txt";
}

function treeView(nodes: DeveloperTreeNode[], depth = 0): ReactNode {
  return nodes.map((node) => (
    <div
      key={`${depth}-${node.key}-${node.value ?? ""}`}
      style={{ marginLeft: depth * 14 }}
    >
      {node.children ? (
        <details open={depth < 2}>
          <summary>
            <strong>{node.key}</strong>{" "}
            <span className="muted small">{node.type}</span>
          </summary>
          {treeView(node.children, depth + 1)}
        </details>
      ) : (
        <div>
          <strong>{node.key}</strong>: <code>{node.value}</code>{" "}
          <span className="muted small">{node.type}</span>
        </div>
      )}
    </div>
  ));
}

export function DeveloperWorkspace({
  tool,
  config,
}: {
  tool: ClientTool;
  config: ToolUiConfig;
}) {
  const developer = config.developer;
  if (!developer)
    throw new Error("Developer workspace requires developer metadata.");
  const capabilities = developer.capabilities;
  const toolExample = tool.example as Record<string, unknown>;
  const initial =
    capabilities.find((item) => item.id === toolExample.capability) ??
    capabilities[0]!;
  const [capabilityId, setCapabilityId] = useState(initial.id);
  const capability = useMemo(
    () =>
      capabilities.find((item) => item.id === capabilityId) ?? capabilities[0]!,
    [capabilities, capabilityId],
  );
  const [inputs, setInputs] = useState<Record<string, InputValue>>(() => {
    const base: Record<string, InputValue> = {};
    for (const field of initial.fields)
      if (field.default !== undefined) base[field.key] = field.default;
    for (const [key, value] of Object.entries(toolExample))
      if (
        key !== "capability" &&
        ["string", "number", "boolean"].includes(typeof value)
      )
        base[key] = value as InputValue;
    return base;
  });
  const [result, setResult] = useState<DeveloperOutput | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [layout, setLayout] = useState<"split" | "stacked">("split");
  const [fullscreen, setFullscreen] = useState(false);
  const [tab, setTab] = useState<"output" | "table" | "tree" | "preview">(
    "output",
  );
  const [search, setSearch] = useState("");
  const [replace, setReplace] = useState("");
  const [preferences, setPreferences] =
    useState<Preferences>(DEFAULT_PREFERENCES);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestId = useRef(0);
  const gutterRef = useRef<HTMLPreElement | null>(null);
  const primaryField = capability.fields.find(
    (field) => field.kind === "code" || field.kind === "textarea",
  );
  const primaryKey = primaryField?.key ?? capability.fields[0]?.key ?? "";

  useEffect(() => setPreferences(readPreferences()), []);
  useEffect(() => {
    if (typeof window !== "undefined")
      window.localStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences));
  }, [preferences]);

  function applyCapability(nextId: string) {
    const next = capabilities.find((item) => item.id === nextId);
    if (!next) return;
    setCapabilityId(nextId);
    setInputs(
      Object.fromEntries(
        next.fields
          .filter((field) => field.default !== undefined)
          .map((field) => [field.key, field.default as InputValue]),
      ),
    );
    setResult(null);
    setError("");
    setTab("output");
  }

  // A link such as /generators/documents#invoice opens that capability.
  useEffect(() => {
    const open = () => applyCapability(window.location.hash.slice(1));
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
    // The list of capabilities never changes while the page is open.
  }, []);

  const run = useCallback(async () => {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const id = ++requestId.current;
    setBusy(true);
    setError("");
    try {
      const payload: Record<string, unknown> = { capability: capabilityId };
      for (const field of capability.fields) {
        const value = inputs[field.key];
        if (value !== undefined && value !== "") payload[field.key] = value;
      }
      const outcome = await execute(tool.id, payload, {
        environment: "browser",
        randomUUID: () => crypto.randomUUID(),
        signal: controller.signal,
      });
      if (id !== requestId.current) return;
      if (outcome.state === "completed") {
        setResult(outcome.output as DeveloperOutput);
        setTab("output");
        recordRecent(tool.id);
      } else if (outcome.state === "failed") {
        setResult(null);
        setError(outcome.error.message || "The tool failed.");
      }
    } catch (cause) {
      if (!controller.signal.aborted)
        setError(cause instanceof Error ? cause.message : "The tool failed.");
    } finally {
      if (id === requestId.current) setBusy(false);
    }
  }, [capability.fields, capabilityId, inputs, tool.id]);

  const autoRun = tool.processing?.localOnly !== false;
  const sensitive = /rsa|aes|token|signature|keypair/i.test(capabilityId);
  useEffect(() => {
    if (!autoRun || sensitive || !primaryKey) return;
    const timer = window.setTimeout(() => void run(), 450);
    return () => window.clearTimeout(timer);
  }, [autoRun, sensitive, primaryKey, run]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
        event.preventDefault();
        void run();
      }
      if (
        (event.metaKey || event.ctrlKey) &&
        event.shiftKey &&
        event.key.toLowerCase() === "f"
      ) {
        event.preventDefault();
        setFullscreen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [run]);

  function replaceAll() {
    if (!search) return 0;
    const current = String(inputs[primaryKey] ?? "");
    const count = current.split(search).length - 1;
    setInputs((values) => ({
      ...values,
      [primaryKey]: current.split(search).join(replace),
    }));
    return count;
  }

  function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 1_000_000) {
      setError("Text import is limited to 1 MB.");
      return;
    }
    void file.text().then((text) => {
      setInputs((values) => ({ ...values, [primaryKey]: text }));
      setError("");
    });
  }

  const outputTabs = [
    ["output", "Output"],
    ...(result?.table
      ? [["table", `Table (${result.table.rows.length})`] as const]
      : []),
    ...(result?.tree ? [["tree", "Tree"] as const] : []),
    ...(result?.preview ? [["preview", "Preview"] as const] : []),
  ] as [typeof tab, string][];

  const textValue = String(inputs[primaryKey] ?? "");
  const lineCount = textValue.split("\n").length;

  return (
    <div className={`developer-workspace ${fullscreen ? "is-fullscreen" : ""}`}>
      <div
        className="developer-toolbar"
        role="toolbar"
        aria-label="Developer workspace controls"
      >
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          <span className="eyebrow">
            <Terminal size={14} aria-hidden="true" /> {developer.groupName}
          </span>
          <span className="chip">{capability.fields.length} fields</span>
          <span className="chip">
            {tool.processing?.localOnly === false
              ? "Network · local only"
              : "Runs locally"}
          </span>
        </div>
        <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
          <button
            type="button"
            className="button button-ghost button-small"
            onClick={() => setLayout(layout === "split" ? "stacked" : "split")}
          >
            {layout === "split" ? (
              <Rows2 size={14} aria-hidden="true" />
            ) : (
              <Columns2 size={14} aria-hidden="true" />
            )}
            {layout === "split" ? "Stack" : "Split"}
          </button>
          <button
            type="button"
            className="button button-ghost button-small"
            onClick={() => setFullscreen((value) => !value)}
          >
            {fullscreen ? (
              <Minimize size={14} aria-hidden="true" />
            ) : (
              <Expand size={14} aria-hidden="true" />
            )}
            {fullscreen ? "Exit fullscreen" : "Fullscreen"}
          </button>
        </div>
      </div>

      <div className="developer-layout" data-layout={layout}>
        <section
          className="tool-panel developer-input"
          aria-labelledby="developer-input-heading"
        >
          <div className="tool-panel-head">
            <div>
              <h2 id="developer-input-heading">{config.inputTitle}</h2>
              <p>{capability.description}</p>
            </div>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={() => applyCapability(capabilityId)}
            >
              <RotateCcw size={14} aria-hidden="true" /> Reset
            </button>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="developer-capability">
              Capability
            </label>
            <select
              id="developer-capability"
              className="input"
              value={capabilityId}
              onChange={(event) => applyCapability(event.target.value)}
            >
              {capabilities.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.label}
                </option>
              ))}
            </select>
            <small className="field-hint">{capability.formula}</small>
          </div>

          {capability.fields.map((field) => (
            <FieldControl
              key={field.key}
              field={field}
              value={inputs[field.key]}
              onChange={(value) =>
                setInputs((current) => ({ ...current, [field.key]: value }))
              }
              onScroll={(scrollTop) => {
                if (gutterRef.current) gutterRef.current.scrollTop = scrollTop;
              }}
              gutterRef={field.key === primaryKey ? gutterRef : undefined}
              lineCount={field.key === primaryKey ? lineCount : 0}
            />
          ))}

          <div className="developer-actions tool-run-row">
            <button
              type="submit"
              className="button button-primary"
              onClick={() => void run()}
              disabled={busy}
            >
              {busy ? (
                <LoaderCircle size={16} className="spin" aria-hidden="true" />
              ) : (
                <Play size={16} aria-hidden="true" />
              )}
              {busy ? "Running…" : config.runLabel}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".json,.yaml,.yml,.xml,.csv,.tsv,.txt,.md,.js,.ts,.css,.sql,.toml,.env,.graphql,.py,.html"
              hidden
              onChange={importFile}
            />
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={() => fileRef.current?.click()}
            >
              <FileUp size={14} aria-hidden="true" /> Import
            </button>
            <span className="muted small" role="status">
              {busy
                ? "Running locally…"
                : result
                  ? "Completed."
                  : "Ctrl/Cmd + Enter to run"}
            </span>
          </div>

          <details className="converter-settings" open={false}>
            <summary>Search, replace and editor preferences</summary>
            <div className="form-grid" style={{ marginTop: 12 }}>
              <div className="field">
                <label className="field-label" htmlFor="developer-search">
                  Search
                </label>
                <input
                  id="developer-search"
                  className="input"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="developer-replace">
                  Replace with
                </label>
                <input
                  id="developer-replace"
                  className="input"
                  value={replace}
                  onChange={(event) => setReplace(event.target.value)}
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="developer-font">
                  Font size
                </label>
                <input
                  id="developer-font"
                  className="input"
                  type="number"
                  min={11}
                  max={24}
                  value={preferences.fontSize}
                  onChange={(event) =>
                    setPreferences((current) => ({
                      ...current,
                      fontSize: Number(event.target.value),
                    }))
                  }
                />
              </div>
              <div className="field">
                <label className="field-label" htmlFor="developer-tabsize">
                  Tab size
                </label>
                <select
                  id="developer-tabsize"
                  className="input"
                  value={preferences.tabSize}
                  onChange={(event) =>
                    setPreferences((current) => ({
                      ...current,
                      tabSize: Number(event.target.value),
                    }))
                  }
                >
                  {[2, 4, 8].map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="row" style={{ marginTop: 10 }}>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={() => {
                  const count = replaceAll();
                  setError(
                    count
                      ? `Replaced ${count} occurrence(s).`
                      : "Nothing to replace.",
                  );
                }}
              >
                <Search size={14} aria-hidden="true" /> Replace all
              </button>
              <label className="row" style={{ gap: 6 }}>
                <input
                  type="checkbox"
                  checked={preferences.wrap}
                  onChange={(event) =>
                    setPreferences((current) => ({
                      ...current,
                      wrap: event.target.checked,
                    }))
                  }
                />
                Wrap long lines
              </label>
            </div>
          </details>
        </section>

        <section
          className="tool-panel developer-output"
          aria-labelledby="developer-output-heading"
        >
          <div className="tool-panel-head">
            <div>
              <h2 id="developer-output-heading">{config.resultTitle}</h2>
              <p>
                {result
                  ? `${result.format} · ${Object.keys(result.details).length} details`
                  : "Run a capability to see output."}
              </p>
            </div>
            {result && (
              <div className="row" style={{ flexWrap: "wrap", gap: 6 }}>
                <CopyButton text={result.output} label="Copy" />
                <button
                  type="button"
                  className="button button-ghost button-small"
                  onClick={() =>
                    downloadText(
                      `zappykit-${capabilityId}.${extension(result.format)}`,
                      result.output,
                    )
                  }
                >
                  <Download size={14} aria-hidden="true" /> Download
                </button>
              </div>
            )}
          </div>

          {error && (
            <div className="callout callout-danger" role="alert">
              <CircleAlert size={18} aria-hidden="true" />
              <div>
                <strong>Not completed</strong>
                <p>{error}</p>
              </div>
            </div>
          )}

          {result && (
            <>
              <div
                className="row"
                role="tablist"
                aria-label="Output views"
                style={{ flexWrap: "wrap", gap: 6, marginBottom: 12 }}
              >
                {outputTabs.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    className={`chip ${tab === id ? "is-active" : ""}`}
                    onClick={() => setTab(id as typeof tab)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              {tab === "output" && (
                <div className="developer-output-body">
                  <pre
                    className="developer-code"
                    style={{
                      fontSize: preferences.fontSize,
                      whiteSpace: preferences.wrap ? "pre-wrap" : "pre",
                    }}
                  >
                    {result.output}
                  </pre>
                  {result.warnings.length > 0 && (
                    <div
                      className="callout callout-warning"
                      style={{ marginTop: 12 }}
                    >
                      <CircleAlert size={18} aria-hidden="true" />
                      <div>
                        <strong>Warnings</strong>
                        <ul>
                          {result.warnings.map((warning) => (
                            <li key={warning}>{warning}</li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )}
                  {result.assumptions.length > 0 && (
                    <details style={{ marginTop: 12 }}>
                      <summary>
                        Assumptions ({result.assumptions.length})
                      </summary>
                      <ul>
                        {result.assumptions.map((assumption) => (
                          <li key={assumption}>{assumption}</li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {Object.keys(result.details).length > 0 && (
                    <details style={{ marginTop: 10 }}>
                      <summary>Details</summary>
                      <div
                        className="table-wrap"
                        tabIndex={0}
                        role="region"
                        aria-label="Output details"
                      >
                        <table className="data-table">
                          <thead>
                            <tr>
                              <th>Key</th>
                              <th>Value</th>
                            </tr>
                          </thead>
                          <tbody>
                            {Object.entries(result.details).map(
                              ([key, value]) => (
                                <tr key={key}>
                                  <td>
                                    <code>{key}</code>
                                  </td>
                                  <td>{String(value)}</td>
                                </tr>
                              ),
                            )}
                          </tbody>
                        </table>
                      </div>
                    </details>
                  )}
                </div>
              )}
              {tab === "table" && result.table && (
                <div
                  className="table-wrap"
                  tabIndex={0}
                  role="region"
                  aria-label="Output table"
                >
                  <table className="data-table">
                    <thead>
                      <tr>
                        {result.table.columns.map((column) => (
                          <th key={column}>{column}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {result.table.rows.map((row, index) => (
                        <tr key={index}>
                          {row.map((cell, cellIndex) => (
                            <td key={cellIndex}>{String(cell)}</td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
              {tab === "tree" && result.tree && (
                <div
                  className="developer-tree"
                  style={{ fontSize: preferences.fontSize }}
                >
                  {treeView(result.tree)}
                </div>
              )}
              {tab === "preview" &&
                result.preview &&
                (result.preview.kind === "html" ||
                result.preview.kind === "css" ||
                result.preview.kind === "svg" ? (
                  <iframe
                    title="Sandboxed output preview"
                    sandbox=""
                    srcDoc={
                      result.preview.kind === "css"
                        ? `<style>${result.preview.value}</style><div style="padding:20px">CSS preview</div>`
                        : result.preview.value
                    }
                    style={{
                      width: "100%",
                      minHeight: 360,
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                      background: "#fff",
                    }}
                  />
                ) : (
                  <pre className="developer-code">{result.preview.value}</pre>
                ))}
            </>
          )}
          {!result && !error && (
            <div className="developer-empty">
              <Braces size={28} aria-hidden="true" />
              <p>Output appears here after you run a capability.</p>
              <small>
                Local tools run automatically; network and key-generating tools
                wait for Run.
              </small>
            </div>
          )}
        </section>
      </div>
      <div
        className="row"
        style={{
          justifyContent: "space-between",
          flexWrap: "wrap",
          gap: 8,
          marginTop: 12,
        }}
      >
        <span className="muted small">
          <Copy size={13} aria-hidden="true" /> Nothing is saved automatically.
          Downloads are explicit.
        </span>
        <a
          className="button button-ghost button-small"
          href={`/developers/tools/${tool.id}`}
        >
          API &amp; MCP contract
        </a>
      </div>
    </div>
  );
}

function FieldControl({
  field,
  value,
  onChange,
  onScroll,
  gutterRef,
  lineCount,
}: {
  field: DeveloperField;
  value: InputValue | undefined;
  onChange: (value: InputValue) => void;
  onScroll: (scrollTop: number) => void;
  gutterRef?: RefObject<HTMLPreElement | null>;
  lineCount: number;
}) {
  const id = `developer-field-${field.key}`;
  const hint = field.hint ? (
    <small className="field-hint">{field.hint}</small>
  ) : null;
  if (field.kind === "select") {
    return (
      <div className="field">
        <label className="field-label" htmlFor={id}>
          {field.label}
        </label>
        <select
          id={id}
          className="input"
          value={String(value ?? field.default ?? "")}
          onChange={(event) => onChange(event.target.value)}
        >
          {(field.options ?? []).map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        {hint}
      </div>
    );
  }
  if (field.kind === "number") {
    return (
      <div className="field">
        <label className="field-label" htmlFor={id}>
          {field.label}
        </label>
        <input
          id={id}
          className="input"
          type="number"
          min={field.min}
          max={field.max}
          step="any"
          value={Number(value ?? field.default ?? 0)}
          onChange={(event) => onChange(Number(event.target.value))}
        />
        {hint}
      </div>
    );
  }
  if (field.kind === "boolean") {
    return (
      <div className="field">
        <label className="field-label" htmlFor={id}>
          {field.label}
        </label>
        <select
          id={id}
          className="input"
          value={String(value ?? field.default ?? false)}
          onChange={(event) => onChange(event.target.value === "true")}
        >
          <option value="false">No</option>
          <option value="true">Yes</option>
        </select>
        {hint}
      </div>
    );
  }
  if (field.kind === "code" || field.kind === "textarea") {
    const text = String(value ?? field.default ?? "");
    return (
      <div className="field">
        <label className="field-label" htmlFor={id}>
          {field.label}
        </label>
        <div className="developer-editor">
          <pre ref={gutterRef} className="developer-gutter" aria-hidden="true">
            {Array.from(
              { length: lineCount || text.split("\n").length },
              (_, index) => index + 1,
            ).join("\n")}
          </pre>
          <textarea
            id={id}
            className="input developer-textarea"
            rows={field.rows ?? 8}
            spellCheck={false}
            value={text}
            onScroll={(event) => onScroll(event.currentTarget.scrollTop)}
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
        {hint}
      </div>
    );
  }
  return (
    <div className="field">
      <label className="field-label" htmlFor={id}>
        {field.label}
      </label>
      <input
        id={id}
        className="input"
        type={field.sensitive ? "password" : "text"}
        value={String(value ?? field.default ?? "")}
        onChange={(event) => onChange(event.target.value)}
        autoComplete="off"
      />
      {hint}
    </div>
  );
}
