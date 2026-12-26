"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowDownUp,
  CircleAlert,
  Download,
  LoaderCircle,
  RotateCcw,
} from "lucide-react";
import { execute } from "@utilora/tool-runtime";
import type { ClientTool } from "@/lib/client-tool";
import type { ToolUiConfig } from "@/lib/tool-ui";
import { CopyButton } from "@/components/ui/copy-button";
import { recordRecent } from "@/lib/local-store";

type ConversionOutput = {
  value: number | string;
  display: string;
  unit: string;
  formula: string;
  steps: string[];
  assumptions: string[];
  warnings: string[];
  alternatives: {
    unit: string;
    label: string;
    value: number;
    display: string;
  }[];
  table: { input: number; output: number; display: string }[];
};

type ContextValue = string | number;

function asOutput(value: unknown): ConversionOutput | null {
  if (!value || typeof value !== "object") return null;
  const data = value as Record<string, unknown>;
  if (typeof data.display !== "string") return null;
  return data as unknown as ConversionOutput;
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

export function ConverterWorkspace({
  tool,
  config,
}: {
  tool: ClientTool;
  config: ToolUiConfig;
}) {
  const converter = config.converter;
  if (!converter)
    throw new Error("Converter workspace requires converter metadata.");
  const capabilities = converter.capabilities;
  const example = tool.example as Record<string, unknown>;
  const initialCapability =
    capabilities.find((item) => item.id === example.capability) ??
    capabilities[0]!;
  const exampleContext =
    example.context && typeof example.context === "object"
      ? (example.context as Record<string, ContextValue>)
      : {};

  const [capabilityId, setCapabilityId] = useState(initialCapability.id);
  const capability = useMemo(
    () =>
      capabilities.find((item) => item.id === capabilityId) ?? capabilities[0]!,
    [capabilities, capabilityId],
  );
  const [value, setValue] = useState(String(example.value ?? ""));
  const [from, setFrom] = useState(
    typeof example.from === "string"
      ? example.from
      : initialCapability.defaultFrom,
  );
  const [to, setTo] = useState(
    typeof example.to === "string" ? example.to : initialCapability.defaultTo,
  );
  const [precision, setPrecision] = useState(Number(example.precision ?? 6));
  const [notation, setNotation] = useState(String(example.notation ?? "auto"));
  const [locale, setLocale] = useState(String(example.locale ?? "en-US"));
  const [context, setContext] = useState<Record<string, ContextValue>>(() => {
    const defaults: Record<string, ContextValue> = {};
    for (const field of initialCapability.contextFields)
      if (field.default !== undefined) defaults[field.key] = field.default;
    return { ...defaults, ...exampleContext };
  });
  const [result, setResult] = useState<ConversionOutput | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const requestId = useRef(0);

  const fromOptions = capability.fromOptions;
  const toOptions = capability.toOptions;
  const fromLabel = fromOptions.find((item) => item.id === from)?.label ?? from;
  const toLabel = toOptions.find((item) => item.id === to)?.label ?? to;

  function applyCapability(nextId: string) {
    const next = capabilities.find((item) => item.id === nextId);
    if (!next) return;
    setCapabilityId(nextId);
    setFrom(next.defaultFrom);
    setTo(next.defaultTo);
    const defaults: Record<string, ContextValue> = {};
    for (const field of next.contextFields)
      if (field.default !== undefined) defaults[field.key] = field.default;
    setContext(defaults);
    setResult(null);
    setError("");
  }

  async function run() {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    const id = ++requestId.current;
    setBusy(true);
    setError("");
    try {
      const numeric = Number(String(value).replace(/,/g, ""));
      const payload: Record<string, unknown> = {
        capability: capability.id,
        value:
          capability.valueKind === "number" && Number.isFinite(numeric)
            ? numeric
            : value,
        from,
        to,
        precision,
        notation,
        locale,
      };
      const cleanContext = Object.fromEntries(
        Object.entries(context).filter(
          ([, item]) => item !== "" && item !== undefined,
        ),
      );
      if (Object.keys(cleanContext).length > 0) payload.context = cleanContext;
      const outcome = await execute(tool.id, payload, {
        environment: "browser",
        randomUUID: () => crypto.randomUUID(),
        signal: controller.signal,
      });
      if (id !== requestId.current) return;
      if (outcome.state === "completed") {
        setResult(asOutput(outcome.output));
        setError("");
        recordRecent(tool.id);
      } else if (outcome.state === "failed") {
        setResult(null);
        setError(outcome.error.message || "The conversion failed.");
      }
    } catch (cause) {
      if (controller.signal.aborted) return;
      setResult(null);
      setError(
        cause instanceof Error ? cause.message : "The conversion failed.",
      );
    } finally {
      if (id === requestId.current) setBusy(false);
    }
  }

  useEffect(() => {
    if (!value.trim()) return;
    const timer = window.setTimeout(() => void run(), 180);
    return () => window.clearTimeout(timer);
    // The payload is the dependency set; run is intentionally not a dependency.
  }, [
    capability.id,
    value,
    from,
    to,
    precision,
    notation,
    locale,
    JSON.stringify(context),
  ]);

  function swap() {
    const nextFrom = to;
    const nextTo = from;
    setFrom(nextFrom);
    setTo(nextTo);
  }

  function reset() {
    setValue(String(example.value ?? ""));
    setFrom(initialCapability.defaultFrom);
    setTo(initialCapability.defaultTo);
    setPrecision(Number(example.precision ?? 6));
    setNotation(String(example.notation ?? "auto"));
    setLocale(String(example.locale ?? "en-US"));
    setContext(() => {
      const defaults: Record<string, ContextValue> = {};
      for (const field of initialCapability.contextFields)
        if (field.default !== undefined) defaults[field.key] = field.default;
      return { ...defaults, ...exampleContext };
    });
    setCapabilityId(initialCapability.id);
    setResult(null);
    setError("");
  }

  return (
    <div className="converter-workspace">
      <form
        className="tool-panel"
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
        noValidate
      >
        <div className="tool-panel-head">
          <div>
            <h2>{config.inputTitle}</h2>
            <p>{config.inputDescription}</p>
          </div>
          <button
            type="button"
            className="button button-ghost button-small"
            onClick={reset}
          >
            <RotateCcw size={14} aria-hidden="true" />
            Reset
          </button>
        </div>
        <div className="tool-form">
          <div className="form-grid">
            <div className="field field-span">
              <label
                className="field-label"
                htmlFor={`converter-${tool.id}-capability`}
              >
                Conversion
              </label>
              <select
                id={`converter-${tool.id}-capability`}
                className="input"
                value={capability.id}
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

            <div className="field field-span">
              <label
                className="field-label"
                htmlFor={`converter-${tool.id}-value`}
              >
                Value
              </label>
              <input
                id={`converter-${tool.id}-value`}
                className="input"
                value={value}
                inputMode={
                  capability.valueKind === "number" ? "decimal" : "text"
                }
                onChange={(event) => setValue(event.target.value)}
                placeholder={capability.valueKind === "number" ? "1" : "255"}
              />
              <small className="field-hint">
                {capability.valueKind === "number"
                  ? "Numbers, scientific notation, and feet/inches for length are accepted."
                  : "Text is interpreted by the selected conversion."}
              </small>
            </div>
          </div>

          <div className="swap-row">
            <div className="field">
              <label
                className="field-label"
                htmlFor={`converter-${tool.id}-from`}
              >
                From
              </label>
              <input
                id={`converter-${tool.id}-from`}
                className="input"
                list={`converter-${tool.id}-from-units`}
                value={from}
                onChange={(event) => setFrom(event.target.value)}
                aria-describedby={`converter-${tool.id}-from-label`}
              />
              <datalist id={`converter-${tool.id}-from-units`}>
                {fromOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </datalist>
              <small
                id={`converter-${tool.id}-from-label`}
                className="field-hint"
              >
                {fromLabel}
              </small>
            </div>
            <button
              type="button"
              className="icon-button swap-button"
              aria-label="Swap source and target units"
              onClick={swap}
            >
              <ArrowDownUp size={18} aria-hidden="true" />
            </button>
            <div className="field">
              <label
                className="field-label"
                htmlFor={`converter-${tool.id}-to`}
              >
                To
              </label>
              <input
                id={`converter-${tool.id}-to`}
                className="input"
                list={`converter-${tool.id}-to-units`}
                value={to}
                onChange={(event) => setTo(event.target.value)}
                aria-describedby={`converter-${tool.id}-to-label`}
              />
              <datalist id={`converter-${tool.id}-to-units`}>
                {toOptions.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </datalist>
              <small
                id={`converter-${tool.id}-to-label`}
                className="field-hint"
              >
                {toLabel}
              </small>
            </div>
          </div>

          {capability.contextFields.length > 0 && (
            <div className="form-grid">
              {capability.contextFields.map((field) => {
                const id = `converter-${tool.id}-context-${field.key}`;
                return (
                  <div className="field" key={field.key}>
                    <label className="field-label" htmlFor={id}>
                      {field.label}
                      {field.required ? <small> required</small> : null}
                    </label>
                    {field.kind === "select" ? (
                      <select
                        id={id}
                        className="input"
                        value={String(
                          context[field.key] ?? field.default ?? "",
                        )}
                        onChange={(event) =>
                          setContext((current) => ({
                            ...current,
                            [field.key]: event.target.value,
                          }))
                        }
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
                        className="input"
                        type={field.kind === "number" ? "number" : "text"}
                        step="any"
                        value={String(context[field.key] ?? "")}
                        onChange={(event) =>
                          setContext((current) => ({
                            ...current,
                            [field.key]:
                              field.kind === "number" &&
                              event.target.value !== ""
                                ? Number(event.target.value)
                                : event.target.value,
                          }))
                        }
                      />
                    )}
                    {field.hint && (
                      <small className="field-hint">{field.hint}</small>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <details className="converter-settings">
            <summary>Precision and formatting</summary>
            <div className="form-grid" style={{ marginTop: 12 }}>
              <div className="field">
                <label
                  className="field-label"
                  htmlFor={`converter-${tool.id}-precision`}
                >
                  Decimal places
                </label>
                <input
                  id={`converter-${tool.id}-precision`}
                  className="input"
                  type="number"
                  min={0}
                  max={15}
                  value={precision}
                  onChange={(event) => setPrecision(Number(event.target.value))}
                />
              </div>
              <div className="field">
                <label
                  className="field-label"
                  htmlFor={`converter-${tool.id}-notation`}
                >
                  Notation
                </label>
                <select
                  id={`converter-${tool.id}-notation`}
                  className="input"
                  value={notation}
                  onChange={(event) => setNotation(event.target.value)}
                >
                  <option value="auto">Auto</option>
                  <option value="decimal">Decimal</option>
                  <option value="scientific">Scientific</option>
                </select>
              </div>
              <div className="field">
                <label
                  className="field-label"
                  htmlFor={`converter-${tool.id}-locale`}
                >
                  Number locale
                </label>
                <input
                  id={`converter-${tool.id}-locale`}
                  className="input"
                  value={locale}
                  onChange={(event) => setLocale(event.target.value)}
                />
              </div>
            </div>
          </details>

          <div className="tool-run-row row" style={{ marginTop: 16 }}>
            <button
              type="submit"
              className="button button-primary"
              disabled={busy}
            >
              {busy ? (
                <LoaderCircle size={16} className="spin" aria-hidden="true" />
              ) : null}
              {busy ? "Converting…" : config.runLabel}
            </button>
            <span className="muted small" role="status">
              {busy
                ? "Converting locally…"
                : result
                  ? "Converted locally."
                  : ""}
            </span>
          </div>
        </div>
      </form>

      {error && (
        <div className="callout callout-danger" role="alert">
          <CircleAlert size={18} aria-hidden="true" />
          <div>
            <strong>Conversion not completed</strong>
            <p>{error}</p>
          </div>
        </div>
      )}

      {result && (
        <section className="tool-panel" aria-label={config.resultTitle}>
          <div className="tool-panel-head">
            <div>
              <h2>{config.resultTitle}</h2>
              <p>
                {fromLabel} → {toLabel}
              </p>
            </div>
            <div className="row">
              <CopyButton text={result.display} label="Copy result" />
              <button
                type="button"
                className="button button-ghost button-small"
                onClick={() =>
                  downloadText(
                    `zappykit-${tool.slug}-result.txt`,
                    `${result.display}\n\n${result.formula}\n\n${result.steps.join("\n")}\n`,
                  )
                }
              >
                <Download size={14} aria-hidden="true" />
                Download
              </button>
            </div>
          </div>
          <div className="result-display">
            <div className="result-hero">
              <span className="result-hero-label">
                {value} {fromLabel}
              </span>
              <span className="result-hero-value">{result.display}</span>
              <span className="result-hero-note">{result.formula}</span>
            </div>
          </div>

          {result.warnings.length > 0 && (
            <div className="callout callout-warning" style={{ marginTop: 16 }}>
              <CircleAlert size={18} aria-hidden="true" />
              <div>
                <strong>Read this before relying on the result</strong>
                <ul>
                  {result.warnings.map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              </div>
            </div>
          )}

          <button
            type="button"
            className="button button-secondary button-small"
            style={{ marginTop: 16 }}
            onClick={() => setShowDetails((current) => !current)}
            aria-expanded={showDetails}
          >
            {showDetails ? "Hide working" : "Show formula and steps"}
          </button>

          {showDetails && (
            <div className="converter-details">
              <div>
                <h3>Formula</h3>
                <p>{result.formula}</p>
              </div>
              <div>
                <h3>Step by step</h3>
                <ol>
                  {result.steps.map((step, index) => (
                    <li key={`${index}-${step}`}>{step}</li>
                  ))}
                </ol>
              </div>
              {result.assumptions.length > 0 && (
                <div>
                  <h3>Assumptions</h3>
                  <ul>
                    {result.assumptions.map((assumption) => (
                      <li key={assumption}>{assumption}</li>
                    ))}
                  </ul>
                </div>
              )}
              {result.alternatives.length > 0 && (
                <div>
                  <h3>Same value in other units</h3>
                  <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
                    {result.alternatives.map((item) => (
                      <span key={item.unit} className="chip">
                        {item.display}
                      </span>
                    ))}
                  </div>
                </div>
              )}
              {result.table.length > 0 && (
                <div>
                  <h3>Quick conversion table</h3>
                  <div
                    className="table-wrap"
                    tabIndex={0}
                    role="region"
                    aria-label="Quick conversion table"
                  >
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Input</th>
                          <th>Converted</th>
                        </tr>
                      </thead>
                      <tbody>
                        {result.table.map((row) => (
                          <tr key={row.input}>
                            <td>{row.input}</td>
                            <td>{row.display}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <button
                    type="button"
                    className="button button-ghost button-small"
                    style={{ marginTop: 10 }}
                    onClick={() =>
                      downloadText(
                        `zappykit-${tool.slug}-table.csv`,
                        `input,output\\n${result.table.map((row) => `${row.input},${row.output}`).join("\\n")}\\n`,
                        "text/csv",
                      )
                    }
                  >
                    <Download size={14} aria-hidden="true" />
                    Download table CSV
                  </button>
                </div>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
