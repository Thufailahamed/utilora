"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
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
  Files,
  LoaderCircle,
  Minimize,
  Play,
  Printer,
  RotateCcw,
  Rows2,
  Save,
  Settings2,
  Shuffle,
  Sparkles,
  Trash2,
} from "lucide-react";
import { execute } from "@utilora/tool-runtime";
import type { GeneratorField } from "@utilora/text-engine/generator";
import type { ClientTool } from "@/lib/client-tool";
import type { ToolUiConfig } from "@/lib/tool-ui";
import { CopyButton } from "@/components/ui/copy-button";
import { recordRecent } from "@/lib/local-store";

type Artifact = {
  name: string;
  mime: string;
  format: string;
  text?: string;
  base64?: string;
};
type GeneratorOutput = {
  output: string;
  format: string;
  details: Record<string, string | number | boolean | null>;
  table?: { columns: string[]; rows: (string | number)[][] };
  preview?: { kind: string; value: string };
  artifacts?: Artifact[];
  warnings: string[];
  assumptions: string[];
};
type InputValue = string | number | boolean;
type Tab = "preview" | "output" | "table" | "files";
const PRESETS_KEY = "utilora.generator.presets.v1";

function downloadText(name: string, text: string, mime = "text/plain") {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

function downloadBase64(name: string, base64: string, mime: string) {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index++)
    bytes[index] = binary.charCodeAt(index);
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  URL.revokeObjectURL(url);
}

function downloadArtifact(artifact: Artifact) {
  if (artifact.text !== undefined)
    downloadText(artifact.name, artifact.text, artifact.mime);
  else if (artifact.base64)
    downloadBase64(artifact.name, artifact.base64, artifact.mime);
}

function extension(format: string): string {
  const map: Record<string, string> = {
    json: "json",
    csv: "csv",
    xml: "xml",
    sql: "sql",
    html: "html",
    css: "css",
    svg: "svg",
    text: "txt",
    pdf: "pdf",
    png: "png",
    zip: "zip",
    vcf: "vcf",
    ics: "ics",
  };
  return map[format.toLowerCase()] ?? "txt";
}

function readPresets(): Record<string, Record<string, InputValue>> {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.localStorage.getItem(PRESETS_KEY);
    return raw
      ? (JSON.parse(raw) as Record<string, Record<string, InputValue>>)
      : {};
  } catch {
    return {};
  }
}

const SENSITIVE_CAPABILITIES = new Set([
  "password",
  "passphrase",
  "pin",
  "api_token",
  "uuid",
  "ulid",
]);

export function GeneratorWorkspace({
  tool,
  config,
  initialCapabilityId,
  initialInputs,
}: {
  tool: ClientTool;
  config: ToolUiConfig;
  initialCapabilityId?: string;
  initialInputs?: Record<string, unknown>;
}) {
  const generator = config.generator;
  if (!generator)
    throw new Error("Generator workspace requires generator metadata.");
  const capabilities = generator.capabilities;
  const toolExample = tool.example as Record<string, unknown>;
  const initial =
    capabilities.find((item) => item.id === initialCapabilityId) ??
    capabilities[0]!;
  const [capabilityId, setCapabilityId] = useState(initial.id);
  const capability = useMemo(
    () =>
      capabilities.find((item) => item.id === capabilityId) ?? capabilities[0]!,
    [capabilities, capabilityId],
  );
  const defaultsFor = useCallback(
    (id: string): Record<string, InputValue> => {
      const target = capabilities.find((item) => item.id === id);
      if (!target) return {};
      const base: Record<string, InputValue> = {};
      for (const field of target.fields)
        if (field.default !== undefined && field.default !== "")
          base[field.key] = field.default;
      return base;
    },
    [capabilities],
  );
  const [inputs, setInputs] = useState<Record<string, InputValue>>(() => {
    const base = defaultsFor(initial.id);
    for (const [key, value] of Object.entries(toolExample))
      if (
        key !== "capability" &&
        ["string", "number", "boolean"].includes(typeof value)
      )
        base[key] = value as InputValue;
    for (const [key, value] of Object.entries(initialInputs ?? {}))
      if (["string", "number", "boolean"].includes(typeof value))
        base[key] = value as InputValue;
    return base;
  });
  const [result, setResult] = useState<GeneratorOutput | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [layout, setLayout] = useState<"split" | "stacked">("split");
  const [fullscreen, setFullscreen] = useState(false);
  const [tab, setTab] = useState<Tab>("preview");
  const [preset, setPreset] = useState<Record<string, InputValue> | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const configRef = useRef<HTMLInputElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const requestId = useRef(0);
  const gutterRef = useRef<HTMLPreElement | null>(null);
  const previewRef = useRef<HTMLIFrameElement | null>(null);

  const primaryField =
    capability.fields.find((field) => field.kind === "textarea") ??
    capability.fields[0];
  const primaryKey = primaryField?.key ?? "";
  const hasSeed = capability.fields.some((field) => field.key === "seed");
  const isSensitive = SENSITIVE_CAPABILITIES.has(capability.id);
  const canExportPdf = capability.fields.some(
    (field) => field.key === "export",
  );
  const canAutoRun = !isSensitive && !["G"].includes(generator.group);

  useEffect(
    () => setPreset(readPresets()[capability.id] ?? null),
    [capability.id],
  );

  const run = useCallback(
    async (overrides?: Record<string, InputValue>) => {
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
        Object.assign(payload, overrides ?? {});
        const outcome = await execute(tool.id, payload, {
          environment: "browser",
          randomUUID: () => crypto.randomUUID(),
          signal: controller.signal,
        });
        if (id !== requestId.current) return;
        if (outcome.state === "completed") {
          const output = outcome.output as GeneratorOutput;
          setResult(output);
          setTab(
            output.preview ? "preview" : output.table ? "table" : "output",
          );
          recordRecent(tool.id);
          if (overrides?.export === "pdf") {
            const pdf = output.artifacts?.find((item) => item.format === "pdf");
            if (pdf) downloadArtifact(pdf);
          }
        } else if (outcome.state === "failed") {
          setResult(null);
          setError(outcome.error.message || "The generator failed.");
        }
      } catch (cause) {
        if (!controller.signal.aborted)
          setError(
            cause instanceof Error ? cause.message : "The generator failed.",
          );
      } finally {
        if (id === requestId.current) setBusy(false);
      }
    },
    [capability.fields, capabilityId, inputs, tool.id],
  );

  useEffect(() => {
    if (!canAutoRun || !primaryKey) return;
    const timer = window.setTimeout(() => void run(), 550);
    return () => window.clearTimeout(timer);
    // Auto-run follows the edited inputs; run is rebuilt when they change.
  }, [canAutoRun, primaryKey, run]);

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

  function applyCapability(nextId: string) {
    const next = capabilities.find((item) => item.id === nextId);
    if (!next) return;
    setCapabilityId(nextId);
    const example: Record<string, InputValue> = {};
    for (const [key, value] of Object.entries(next.example))
      if (value !== undefined) example[key] = value;
    setInputs({ ...defaultsFor(nextId), ...example });
    setResult(null);
    setError("");
    setTab("preview");
  }

  // A link such as /generators/documents#invoice opens that capability.
  useEffect(() => {
    const open = () => applyCapability(window.location.hash.slice(1));
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
    // The list of capabilities never changes while the page is open.
  }, []);

  function resetSettings() {
    applyCapability(capabilityId);
  }

  function randomizeSettings() {
    setInputs((current) => {
      const next = { ...current };
      for (const field of capability.fields) {
        if (field.kind === "color")
          next[field.key] = `#${Math.floor(Math.random() * 0xffffff)
            .toString(16)
            .padStart(6, "0")}`;
        if (field.key === "seed")
          next[field.key] = Math.random().toString(36).slice(2, 10);
      }
      return next;
    });
  }

  function regenerate() {
    if (hasSeed) {
      const seed = Math.random().toString(36).slice(2, 10);
      setInputs((current) => ({ ...current, seed }));
      void run({ seed });
    } else void run();
  }

  function importFile(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 1_000_000) {
      setError("Text import is limited to 1 MB.");
      return;
    }
    const target =
      capability.fields.find((field) => field.kind === "textarea")?.key ??
      primaryKey;
    void file.text().then((content) => {
      setInputs((values) => ({ ...values, [target]: content }));
      setError("");
    });
    event.target.value = "";
  }

  function savePreset() {
    const presets = { ...readPresets(), [capability.id]: inputs };
    window.localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
    setPreset(inputs);
  }

  function loadPreset() {
    if (preset) setInputs({ ...preset });
  }

  function deletePreset() {
    const presets = readPresets();
    delete presets[capability.id];
    window.localStorage.setItem(PRESETS_KEY, JSON.stringify(presets));
    setPreset(null);
  }

  function exportPreset() {
    downloadText(
      `zappykit-${capability.id}-settings.json`,
      JSON.stringify({ capability: capability.id, inputs }, null, 2),
      "application/json",
    );
  }

  function importPreset(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    void file.text().then((content) => {
      try {
        const parsed = JSON.parse(content) as {
          inputs?: Record<string, InputValue>;
        };
        if (!parsed.inputs || typeof parsed.inputs !== "object")
          throw new Error("No inputs object found.");
        setInputs(parsed.inputs);
        setError("");
      } catch (cause) {
        setError(
          cause instanceof Error ? cause.message : "Invalid settings file.",
        );
      }
    });
    event.target.value = "";
  }

  function printPreview() {
    previewRef.current?.contentWindow?.print();
  }

  const tabs = [
    ...(result?.preview ? [["preview", "Preview"] as const] : []),
    ["output", "Output"] as const,
    ...(result?.table
      ? [["table", `Table (${result.table.rows.length})`] as const]
      : []),
    ...(result?.artifacts?.length
      ? [["files", `Files (${result.artifacts.length})`] as const]
      : []),
  ] as [Tab, string][];

  return (
    <div
      className={`developer-workspace generator-workspace ${fullscreen ? "is-fullscreen" : ""}`}
    >
      <div
        className="developer-toolbar"
        role="toolbar"
        aria-label="Generator workspace controls"
      >
        <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
          <span className="eyebrow">
            <Sparkles size={14} aria-hidden="true" /> {generator.groupName}
          </span>
          <span className="chip">{capability.fields.length} fields</span>
          <span className="chip">Runs locally</span>
          {capability.formats.length > 0 && (
            <span className="chip">
              Exports: {capability.formats.join(", ")}
            </span>
          )}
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
          aria-labelledby="generator-input-heading"
        >
          <div className="tool-panel-head">
            <div>
              <h2 id="generator-input-heading">{config.inputTitle}</h2>
              <p>{capability.description}</p>
            </div>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={resetSettings}
            >
              <RotateCcw size={14} aria-hidden="true" /> Reset
            </button>
          </div>

          <div className="field">
            <label className="field-label" htmlFor="generator-capability">
              Capability
            </label>
            <select
              id="generator-capability"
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
          </div>

          <div className="generator-form-grid">
            {capability.fields.map((field) => (
              <FieldControl
                key={field.key}
                field={field}
                value={inputs[field.key]}
                onChange={(value) =>
                  setInputs((current) => ({ ...current, [field.key]: value }))
                }
                onScroll={(scrollTop) => {
                  if (gutterRef.current)
                    gutterRef.current.scrollTop = scrollTop;
                }}
                gutterRef={field.key === primaryKey ? gutterRef : undefined}
              />
            ))}
          </div>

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
              {busy ? "Generating…" : config.runLabel}
            </button>
            <button
              type="button"
              className="button button-secondary button-small"
              onClick={regenerate}
              disabled={busy}
            >
              <Shuffle size={14} aria-hidden="true" /> Regenerate
            </button>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={randomizeSettings}
            >
              <Settings2 size={14} aria-hidden="true" /> Randomise
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".csv,.tsv,.txt,.json,.md"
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
                ? "Generating locally…"
                : result
                  ? "Completed."
                  : "Ctrl/Cmd + Enter to generate"}
            </span>
          </div>

          <details className="converter-settings" open={false}>
            <summary>Saved settings &amp; configuration</summary>
            <div className="row" style={{ marginTop: 12, flexWrap: "wrap" }}>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={savePreset}
              >
                <Save size={14} aria-hidden="true" /> Save settings
              </button>
              <button
                type="button"
                className="button button-ghost button-small"
                onClick={loadPreset}
                disabled={!preset}
              >
                Load saved
              </button>
              <button
                type="button"
                className="button button-ghost button-small"
                onClick={deletePreset}
                disabled={!preset}
              >
                <Trash2 size={14} aria-hidden="true" /> Delete
              </button>
              <button
                type="button"
                className="button button-ghost button-small"
                onClick={exportPreset}
              >
                <Download size={14} aria-hidden="true" /> Export JSON
              </button>
              <input
                ref={configRef}
                type="file"
                accept=".json"
                hidden
                onChange={importPreset}
              />
              <button
                type="button"
                className="button button-ghost button-small"
                onClick={() => configRef.current?.click()}
              >
                Import JSON
              </button>
            </div>
            <p className="muted small" style={{ marginTop: 8 }}>
              Settings are stored only in this browser. Nothing is uploaded.
            </p>
          </details>
        </section>

        <section
          className="tool-panel developer-output"
          aria-labelledby="generator-output-heading"
        >
          <div className="tool-panel-head">
            <div>
              <h2 id="generator-output-heading">{config.resultTitle}</h2>
              <p>
                {result
                  ? `${result.format} · ${result.artifacts?.length ?? 0} file(s)`
                  : "Generate to see a preview."}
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
                      `zappykit-${capability.id}.${extension(result.format)}`,
                      result.output,
                    )
                  }
                >
                  <Download size={14} aria-hidden="true" /> Download
                </button>
                {canExportPdf && (
                  <button
                    type="button"
                    className="button button-ghost button-small"
                    onClick={() => void run({ export: "pdf" })}
                    disabled={busy}
                  >
                    <Download size={14} aria-hidden="true" /> PDF
                  </button>
                )}
                {result.preview?.kind === "html" && (
                  <button
                    type="button"
                    className="button button-ghost button-small"
                    onClick={printPreview}
                  >
                    <Printer size={14} aria-hidden="true" /> Print
                  </button>
                )}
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
                aria-label="Generated output views"
                style={{ flexWrap: "wrap", gap: 6, marginBottom: 12 }}
              >
                {tabs.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    className={`chip ${tab === id ? "is-active" : ""}`}
                    onClick={() => setTab(id)}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {tab === "preview" && result.preview && (
                <PreviewPanel preview={result.preview} iframeRef={previewRef} />
              )}

              {tab === "output" && (
                <div className="developer-output-body">
                  <pre className="developer-code">{result.output}</pre>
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
                        aria-label="Generated details"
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
                  aria-label="Generated table"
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

              {tab === "files" && result.artifacts && (
                <div className="generator-artifacts">
                  {result.artifacts.map((artifact) => (
                    <div key={artifact.name} className="generator-artifact">
                      <Files size={18} aria-hidden="true" />
                      <div>
                        <strong>{artifact.name}</strong>
                        <small className="muted">{artifact.mime}</small>
                      </div>
                      <button
                        type="button"
                        className="button button-ghost button-small"
                        onClick={() => downloadArtifact(artifact)}
                      >
                        <Download size={14} aria-hidden="true" /> Download
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </>
          )}

          {!result && !error && (
            <div className="developer-empty">
              <Braces size={28} aria-hidden="true" />
              <p>Your generated preview appears here.</p>
              <small>
                Local generators run automatically after a short pause. Secret
                generators wait for Generate.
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

function PreviewPanel({
  preview,
  iframeRef,
}: {
  preview: { kind: string; value: string };
  iframeRef: RefObject<HTMLIFrameElement | null>;
}) {
  if (preview.kind === "svg") {
    const uri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(preview.value)}`;
    return (
      <div className="generator-preview">
        <img src={uri} alt="Generated SVG preview" />
      </div>
    );
  }
  if (preview.kind === "html" || preview.kind === "css") {
    const html =
      preview.kind === "css"
        ? `<!doctype html><html><head><style>${preview.value}</style></head><body style="padding:20px"><p>CSS preview</p><div class="preview-box">Preview</div></body></html>`
        : preview.value;
    return (
      <iframe
        ref={iframeRef}
        title="Generated document preview"
        sandbox="allow-modals"
        srcDoc={html}
        className="generator-preview-frame"
      />
    );
  }
  return <pre className="developer-code">{preview.value}</pre>;
}

function FieldControl({
  field,
  value,
  onChange,
  onScroll,
  gutterRef,
}: {
  field: GeneratorField;
  value: InputValue | undefined;
  onChange: (value: InputValue) => void;
  onScroll: (scrollTop: number) => void;
  gutterRef?: RefObject<HTMLPreElement | null>;
}) {
  const id = `generator-field-${field.key}`;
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
  if (field.kind === "color") {
    const current = String(value ?? field.default ?? "#111111");
    const safe = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(current)
      ? current
      : "#111111";
    return (
      <div className="field">
        <label className="field-label" htmlFor={id}>
          {field.label}
        </label>
        <div className="row" style={{ gap: 8 }}>
          <input
            id={id}
            type="color"
            className="generator-color"
            value={safe}
            onChange={(event) => onChange(event.target.value)}
            aria-label={`${field.label} colour picker`}
          />
          <input
            className="input"
            value={current}
            onChange={(event) => onChange(event.target.value)}
            aria-label={`${field.label} hex value`}
            autoComplete="off"
          />
        </div>
        {hint}
      </div>
    );
  }
  if (field.kind === "textarea") {
    const content = String(value ?? field.default ?? "");
    return (
      <div className="field field-wide">
        <label className="field-label" htmlFor={id}>
          {field.label}
        </label>
        <div className="developer-editor">
          <pre ref={gutterRef} className="developer-gutter" aria-hidden="true">
            {Array.from(
              { length: content.split("\n").length },
              (_, index) => index + 1,
            ).join("\n")}
          </pre>
          <textarea
            id={id}
            className="input developer-textarea"
            rows={field.rows ?? 4}
            spellCheck={false}
            value={content}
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
