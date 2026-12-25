"use client";

import { useMemo, useRef, useState } from "react";
import {
  ChevronDown,
  CircleAlert,
  CircleCheck,
  Clock,
  Eye,
  EyeOff,
  Play,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import type { Field } from "@utilora/tool-registry";
import { Badge, Callout } from "@/components/ui/primitives";
import { CopyButton } from "@/components/ui/copy-button";

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787";

type ApiResponse = {
  ok: boolean;
  status: number;
  statusText: string;
  durationMs: number;
  body: string;
  transportError?: string;
};

function prettyBody(text: string) {
  try {
    return JSON.stringify(JSON.parse(text), null, 2);
  } catch {
    return text;
  }
}

export type PlaygroundTool = {
  id: string;
  name: string;
  version: string;
  example: unknown;
  fields: readonly Field[];
  inputSchema: unknown;
};

/**
 * `tools` names the tools that the API can run and `total` counts all tools.
 * The contract of the first tool comes with the page. The registry is large,
 * so the browser loads it only when another tool is chosen.
 */
export function ApiPlayground({
  tools,
  total,
  initialTool,
}: {
  tools: { id: string; name: string }[];
  total: number;
  initialTool: PlaygroundTool;
}) {
  const [tool, setTool] = useState(initialTool);
  const [chosen, setChosen] = useState(initialTool.id);
  const [loadError, setLoadError] = useState("");
  const latest = useRef(initialTool.id);
  const [input, setInput] = useState(
    JSON.stringify(initialTool.example, null, 2),
  );
  const [apiKey, setApiKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const [busy, setBusy] = useState(false);
  const [response, setResponse] = useState<ApiResponse | null>(null);

  const loading = chosen !== tool.id;
  const parsed = useMemo(() => {
    try {
      return { value: JSON.parse(input) as unknown, error: "" };
    } catch {
      return { value: null as unknown, error: "Input is not valid JSON." };
    }
  }, [input]);

  const endpoint = `${API_BASE}/api/v1/tools/${tool.id}/execute`;
  const curlExample = `curl -X POST "${endpoint}" \\
  -H "Authorization: Bearer $UTILORA_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify(parsed.value ?? tool.example)}'`;
  const sdkExample = `const response = await fetch("${endpoint}", {
  method: "POST",
  headers: {
    Authorization: \`Bearer \${process.env.UTILORA_API_KEY}\`,
    "Content-Type": "application/json",
  },
  body: JSON.stringify(${JSON.stringify(parsed.value ?? tool.example, null, 2)}),
});

const result = await response.json();`;

  async function choose(id: string) {
    latest.current = id;
    setChosen(id);
    setLoadError("");
    setResponse(null);
    try {
      const { getTool, metadata } = await import("@utilora/tool-registry");
      const next = getTool(id);
      // Someone may have chosen again while the registry was loading.
      if (!next || latest.current !== id) return;
      setTool({ ...next, inputSchema: metadata(next).inputSchema });
      setInput(JSON.stringify(next.example, null, 2));
    } catch {
      if (latest.current !== id) return;
      latest.current = tool.id;
      setChosen(tool.id);
      setLoadError("The tool could not be loaded. Check your connection.");
    }
  }

  async function run() {
    if (busy || loading) return;
    if (!apiKey.trim()) {
      setResponse({
        ok: false,
        status: 0,
        statusText: "Missing API key",
        durationMs: 0,
        body: "",
        transportError:
          "Enter an API key with the tools:execute scope before sending a request.",
      });
      return;
    }
    if (parsed.error) {
      setResponse({
        ok: false,
        status: 0,
        statusText: "Invalid JSON",
        durationMs: 0,
        body: "",
        transportError: "Fix the JSON input before sending the request.",
      });
      return;
    }
    setBusy(true);
    setResponse(null);
    const started = performance.now();
    try {
      const result = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey.trim()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(parsed.value),
      });
      const text = await result.text();
      setResponse({
        ok: result.ok,
        status: result.status,
        statusText: result.statusText,
        durationMs: Math.round(performance.now() - started),
        body: prettyBody(text),
      });
    } catch {
      setResponse({
        ok: false,
        status: 0,
        statusText: "Network error",
        durationMs: Math.round(performance.now() - started),
        body: "",
        transportError: `The request could not reach ${API_BASE}. Check that the API is running, the URL is configured, and CORS allows this origin.`,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="callout callout-accent" style={{ marginBottom: 18 }}>
        <ShieldCheck size={18} aria-hidden="true" />
        <div>
          <strong>Real requests only — nothing is simulated</strong>
          <div>
            Your key stays in this component’s memory for this page view. It is
            never written to storage, placed in a shareable URL, or logged. The
            request preview masks the credential.
          </div>
        </div>
      </div>
      <div className="playground-grid">
        <form
          className="playground-panel"
          onSubmit={(event) => {
            event.preventDefault();
            void run();
          }}
          noValidate
        >
          <div className="tool-panel-head">
            <div>
              <h2>Request</h2>
              <p>Target: {API_BASE}</p>
            </div>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={() => {
                latest.current = initialTool.id;
                setChosen(initialTool.id);
                setTool(initialTool);
                setLoadError("");
                setInput(JSON.stringify(initialTool.example, null, 2));
                setResponse(null);
              }}
            >
              <RotateCcw size={14} aria-hidden="true" />
              Reset
            </button>
          </div>

          <div className="tool-form">
            <div className="field">
              <label className="field-label" htmlFor="playground-key">
                API key
                <small>tools:execute scope</small>
              </label>
              <div className="row" style={{ flexWrap: "nowrap" }}>
                <input
                  id="playground-key"
                  className="input"
                  type={showKey ? "text" : "password"}
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="ut_…"
                  value={apiKey}
                  onChange={(event) => setApiKey(event.target.value)}
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={showKey ? "Hide API key" : "Show API key"}
                  aria-pressed={showKey}
                  onClick={() => setShowKey((value) => !value)}
                >
                  {showKey ? (
                    <EyeOff size={18} aria-hidden="true" />
                  ) : (
                    <Eye size={18} aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div className="field">
              <label className="field-label" htmlFor="playground-tool">
                Tool
                <small>
                  {tools.length} remote-capable tools of {total} published ·
                  contract v{tool.version}
                </small>
              </label>
              <select
                id="playground-tool"
                value={chosen}
                aria-busy={loading}
                aria-describedby={
                  loadError ? "playground-tool-error" : undefined
                }
                onChange={(event) => void choose(event.target.value)}
              >
                {tools.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name} ({item.id})
                  </option>
                ))}
              </select>
              {loadError ? (
                <p
                  id="playground-tool-error"
                  className="field-error"
                  role="alert"
                >
                  {loadError}
                </p>
              ) : null}
            </div>

            <div className="field">
              <label className="field-label" htmlFor="playground-input">
                JSON input
                <small>{input.length.toLocaleString()} characters</small>
              </label>
              <textarea
                id="playground-input"
                className="textarea-code"
                rows={10}
                spellCheck={false}
                value={input}
                aria-invalid={Boolean(parsed.error) || undefined}
                onChange={(event) => {
                  setInput(event.target.value);
                  setResponse(null);
                }}
              />
              {parsed.error ? (
                <span className="field-error">{parsed.error}</span>
              ) : (
                <span className="field-hint">
                  Example input is loaded for {tool.name}. Edit it freely.
                </span>
              )}
            </div>

            <details className="dev-access">
              <summary>
                <div>
                  <strong>Input schema & field guide</strong>
                  <span>
                    {tool.fields.length} fields · click to inspect validation
                    rules
                  </span>
                </div>
                <ChevronDown size={18} aria-hidden="true" />
              </summary>
              <div className="dev-access-body">
                <div
                  className="table-wrap"
                  style={{ marginTop: 14 }}
                  tabIndex={0}
                  role="region"
                  aria-label="Scrollable data table"
                >
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Field</th>
                        <th>Kind</th>
                        <th>Example</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tool.fields.map((field) => (
                        <tr key={field.key}>
                          <td>
                            <code>{field.key}</code>
                          </td>
                          <td>
                            {field.kind}
                            {field.options
                              ? ` · ${field.options.join(", ")}`
                              : ""}
                          </td>
                          <td>
                            <code>
                              {JSON.stringify(
                                (tool.example as Record<string, unknown>)[
                                  field.key
                                ],
                              )}
                            </code>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="eyebrow" style={{ margin: "14px 0 6px" }}>
                  Input JSON Schema
                </p>
                <pre className="code-output" tabIndex={0}>
                  {JSON.stringify(tool.inputSchema, null, 2)}
                </pre>
              </div>
            </details>

            <div className="field">
              <span className="field-label">Request preview</span>
              <pre className="playground-request-preview" tabIndex={0}>
                <strong>POST</strong> {endpoint}
                {"\n"}Authorization: Bearer ••••••••{"\n"}Content-Type:
                application/json{"\n\n"}
                {input}
              </pre>
              <div className="row">
                <CopyButton
                  text={`POST ${endpoint}\nAuthorization: Bearer $UTILORA_API_KEY\nContent-Type: application/json\n\n${input}`}
                  label="Copy request"
                  className="button button-secondary button-small"
                />
              </div>
            </div>
          </div>

          <div className="tool-run-row" style={{ marginTop: 18 }}>
            <button
              type="submit"
              className="button button-primary button-large"
              disabled={
                busy || loading || Boolean(parsed.error) || !apiKey.trim()
              }
            >
              <Play size={16} aria-hidden="true" />
              {busy ? "Sending request…" : "Execute API request"}
            </button>
            <span className="status-line">Real network call · POST</span>
          </div>
        </form>

        <section className="playground-panel" aria-live="polite">
          <div className="tool-panel-head">
            <div>
              <h2>Response</h2>
              <p>Status, duration and the real response body.</p>
            </div>
            {response && (
              <Badge tone={response.ok ? "success" : "danger"}>
                {response.ok ? "Success" : "Error"}
              </Badge>
            )}
          </div>

          {response ? (
            <>
              <div className="response-status">
                <Badge tone={response.ok ? "success" : "danger"}>
                  {response.status > 0
                    ? `${response.status} ${response.statusText}`
                    : response.statusText}
                </Badge>
                <Badge tone="neutral">
                  <Clock size={12} aria-hidden="true" />
                  {response.durationMs} ms
                </Badge>
                {response.ok ? (
                  <CircleCheck size={16} aria-hidden="true" />
                ) : (
                  <CircleAlert size={16} aria-hidden="true" />
                )}
              </div>
              {response.transportError ? (
                <Callout title="Request not completed" tone="warning">
                  {response.transportError}
                </Callout>
              ) : (
                <>
                  <pre className="code-output" tabIndex={0}>
                    {response.body}
                  </pre>
                  <div className="row" style={{ marginTop: 10 }}>
                    <CopyButton
                      text={response.body}
                      label="Copy response"
                      className="button button-secondary button-small"
                    />
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="result-empty">
              <span className="result-empty-icon" aria-hidden="true">
                <Play size={20} />
              </span>
              <strong style={{ color: "var(--text)" }}>
                The real API response will appear here.
              </strong>
              <span>
                Enter an API key and select Execute API request. If the API is
                unreachable or rejects the request, the real error is shown.
              </span>
            </div>
          )}

          <details className="dev-access" style={{ marginTop: 18 }}>
            <summary>
              <div>
                <strong>Code examples for this request</strong>
                <span>
                  curl and fetch snippets with placeholder credentials
                </span>
              </div>
              <ChevronDown size={18} aria-hidden="true" />
            </summary>
            <div className="dev-access-body">
              <p className="eyebrow" style={{ marginTop: 14 }}>
                curl
              </p>
              <div className="code-block">
                <div className="code-block-head">
                  <span>bash</span>
                  <CopyButton
                    text={curlExample}
                    label="Copy code"
                    className="button button-secondary button-small"
                  />
                </div>
                <pre tabIndex={0}>
                  <code>{curlExample}</code>
                </pre>
              </div>
              <p className="eyebrow" style={{ marginTop: 14 }}>
                JavaScript fetch
              </p>
              <div className="code-block">
                <div className="code-block-head">
                  <span>typescript</span>
                  <CopyButton
                    text={sdkExample}
                    label="Copy code"
                    className="button button-secondary button-small"
                  />
                </div>
                <pre tabIndex={0}>
                  <code>{sdkExample}</code>
                </pre>
              </div>
            </div>
          </details>
        </section>
      </div>
    </>
  );
}
