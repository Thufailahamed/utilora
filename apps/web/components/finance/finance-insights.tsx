"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  BookmarkPlus,
  Download,
  FileJson,
  FileSpreadsheet,
  History,
  Printer,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { useToast } from "@/components/ui/toast";

export type FinanceOutputMeta = {
  key: string;
  label: string;
  kind: string;
  unit?: string;
  format?: "currency" | "percent" | "plain";
  chart?: boolean;
};

type FinanceInsightsProps = {
  /** The opening example. It is not added to the recent calculations. */
  sample?: boolean;
  toolId: string;
  toolName: string;
  inputs: Record<string, unknown>;
  output: Record<string, unknown>;
  outputs: FinanceOutputMeta[];
  formula?: string;
  assumptions?: string[];
  currency: string;
  onLoadInputs?: (inputs: Record<string, unknown>) => void;
};

type SavedScenario = {
  id: string;
  label: string;
  createdAt: number;
  inputs: Record<string, unknown>;
  metrics: { key: string; label: string; value: unknown }[];
};

type HistoryEntry = {
  id: string;
  createdAt: number;
  inputs: Record<string, unknown>;
  metrics: { key: string; label: string; value: unknown }[];
};

const SERIES_COLORS = [
  "#0eac81",
  "#425bff",
  "#da4b7d",
  "#8656f5",
  "#c17d00",
  "#ff6937",
  "#06a8dc",
  "#8b8d98",
];

function downloadBlob(name: string, data: BlobPart, mime: string) {
  const blob = new Blob([data], { type: mime });
  const href = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = href;
  anchor.download = name;
  anchor.rel = "noopener";
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(href), 1_500);
}

function formatValue(
  value: unknown,
  meta: Pick<FinanceOutputMeta, "kind" | "unit" | "format">,
  currency: string,
): string {
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "number") {
    if (meta.format === "currency") {
      try {
        return new Intl.NumberFormat("en-US", {
          style: "currency",
          currency,
          maximumFractionDigits: currency === "JPY" ? 0 : 2,
        }).format(value);
      } catch {
        return `${currency} ${value.toLocaleString("en-US")}`;
      }
    }
    if (meta.format === "percent") return `${value.toLocaleString("en-US")}%`;
    const base = value.toLocaleString("en-US", { maximumFractionDigits: 6 });
    return meta.unit ? `${base} ${meta.unit}` : base;
  }
  if (Array.isArray(value)) {
    const shown = value.slice(0, 40).map(String).join(", ");
    return value.length > 40 ? `${shown} … (${value.length - 40} more)` : shown;
  }
  return String(value ?? "—");
}

function safeCell(value: string) {
  return /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
}

function csvEscape(value: string) {
  const safe = safeCell(value);
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

function outputRows(
  output: Record<string, unknown>,
  outputs: FinanceOutputMeta[],
) {
  return outputs
    .filter((meta) => meta.key in output)
    .map((meta) => ({
      key: meta.key,
      label: meta.label,
      value: output[meta.key],
    }));
}

function metricRows(
  output: Record<string, unknown>,
  outputs: FinanceOutputMeta[],
) {
  return outputRows(output, outputs).filter(
    (row) =>
      !Array.isArray(row.value) &&
      typeof row.value !== "object" &&
      row.value !== undefined,
  );
}

function seriesRows(
  output: Record<string, unknown>,
  outputs: FinanceOutputMeta[],
) {
  return outputs
    .filter(
      (meta) =>
        meta.chart &&
        // Amounts per category have their own chart; they are not a timeline.
        !(
          meta.key.endsWith("Values") &&
          Array.isArray(output[meta.key.replace(/Values$/, "Labels")])
        ) &&
        Array.isArray(output[meta.key]) &&
        (output[meta.key] as unknown[]).every(
          (item) => typeof item === "number" && Number.isFinite(item),
        ),
    )
    .map((meta) => ({
      key: meta.key,
      label: meta.label,
      values: output[meta.key] as number[],
    }));
}

function categoryPairs(
  output: Record<string, unknown>,
  outputs: FinanceOutputMeta[],
) {
  const textArrays = outputs.filter(
    (meta) =>
      meta.chart &&
      Array.isArray(output[meta.key]) &&
      (output[meta.key] as unknown[]).every((item) => typeof item === "string"),
  );
  const numberArrays = outputs.filter(
    (meta) =>
      meta.chart &&
      Array.isArray(output[meta.key]) &&
      (output[meta.key] as unknown[]).every((item) => typeof item === "number"),
  );
  const pairs: { title: string; labels: string[]; values: number[] }[] = [];
  for (const textMeta of textArrays) {
    const base = textMeta.key.replace(/Labels$/i, "");
    const match = numberArrays.find(
      (meta) => meta.key.replace(/Values$/i, "") === base,
    );
    if (!match) continue;
    const labels = output[textMeta.key] as string[];
    const values = output[match.key] as number[];
    if (labels.length !== values.length) continue;
    pairs.push({
      title: textMeta.label.replace(/ labels$/i, ""),
      labels,
      values,
    });
  }
  return pairs;
}

function exportSvg(svg: SVGSVGElement | null, filename: string) {
  if (!svg) return;
  const clone = svg.cloneNode(true) as SVGSVGElement;
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg");
  clone.setAttribute("width", "800");
  clone.setAttribute("height", "320");
  downloadBlob(
    filename,
    new XMLSerializer().serializeToString(clone),
    "image/svg+xml",
  );
}

function ChartTable({
  columns,
  rows,
}: {
  columns: string[];
  rows: (string | number)[][];
}) {
  return (
    <details className="finance-chart-table">
      <summary>View data table</summary>
      <div
        className="table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Chart data table"
      >
        <table className="data-table">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column}>{column}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.slice(0, 120).map((row, index) => (
              <tr key={index}>
                {row.map((cell, cellIndex) => (
                  <td key={cellIndex}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </details>
  );
}

function LineChart({
  title,
  series,
}: {
  title: string;
  series: { key: string; label: string; values: number[] }[];
}) {
  const id = useId();
  const svgRef = useRef<SVGSVGElement>(null);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const visible = series.filter((item) => !hidden.has(item.key));
  const length = Math.max(2, ...series.map((item) => item.values.length));
  const allValues = visible.flatMap((item) => item.values);
  const min = Math.min(0, ...allValues);
  const max = Math.max(1, ...allValues);
  const width = 760;
  const height = 280;
  const padding = { left: 62, right: 18, top: 18, bottom: 36 };
  const innerWidth = width - padding.left - padding.right;
  const innerHeight = height - padding.top - padding.bottom;
  const x = (index: number) =>
    padding.left + (index / Math.max(1, length - 1)) * innerWidth;
  const y = (value: number) =>
    padding.top +
    innerHeight -
    ((value - min) / (max - min || 1)) * innerHeight;
  const ticks = [0, 0.25, 0.5, 0.75, 1].map(
    (fraction) => min + (max - min) * fraction,
  );

  return (
    <figure className="panel panel-flat finance-chart">
      <figcaption>
        <div className="row-between">
          <strong>{title}</strong>
          <button
            type="button"
            className="button button-ghost button-small"
            onClick={() => exportSvg(svgRef.current, `${title}.svg`)}
          >
            <Download size={14} aria-hidden="true" />
            SVG
          </button>
        </div>
        {series.length > 1 ? (
          <div className="chip-row" aria-label="Toggle chart series">
            {series.map((item, index) => (
              <button
                key={item.key}
                type="button"
                className={hidden.has(item.key) ? "chip" : "chip is-active"}
                aria-pressed={!hidden.has(item.key)}
                onClick={() =>
                  setHidden((current) => {
                    const next = new Set(current);
                    if (next.has(item.key)) next.delete(item.key);
                    else next.add(item.key);
                    return next;
                  })
                }
              >
                <span
                  className="finance-legend-dot"
                  style={{
                    background: SERIES_COLORS[index % SERIES_COLORS.length],
                  }}
                />
                {item.label}
              </button>
            ))}
          </div>
        ) : null}
      </figcaption>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-labelledby={`${id}-title`}
        className="finance-chart-svg"
      >
        <title id={`${id}-title`}>{title}</title>
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={padding.left}
              x2={width - padding.right}
              y1={y(tick)}
              y2={y(tick)}
              className="finance-chart-gridline"
            />
            <text
              x={padding.left - 8}
              y={y(tick) + 4}
              textAnchor="end"
              className="finance-chart-axis"
            >
              {tick >= 1000
                ? `${(tick / 1000).toLocaleString("en-US", { maximumFractionDigits: 1 })}k`
                : tick.toLocaleString("en-US", { maximumFractionDigits: 2 })}
            </text>
          </g>
        ))}
        {visible.map((item) => {
          // The colour belongs to the series, also when others are hidden.
          const color =
            SERIES_COLORS[series.indexOf(item) % SERIES_COLORS.length]!;
          const path = item.values
            .map(
              (value, valueIndex) =>
                `${valueIndex === 0 ? "M" : "L"}${x(valueIndex).toFixed(2)},${y(value).toFixed(2)}`,
            )
            .join(" ");
          return (
            <path
              key={item.key}
              d={path}
              fill="none"
              stroke={color}
              strokeWidth={2.5}
              strokeLinejoin="round"
              strokeLinecap="round"
            >
              <title>{item.label}</title>
            </path>
          );
        })}
        <text x={padding.left} y={height - 8} className="finance-chart-axis">
          Period
        </text>
      </svg>
      <ChartTable
        columns={["Period", ...series.map((item) => item.label)]}
        rows={Array.from({ length }, (_, index) => [
          index + 1,
          ...series.map((item) => item.values[index] ?? ""),
        ])}
      />
    </figure>
  );
}

function CategoryChart({
  title,
  labels,
  values,
  currency,
}: {
  title: string;
  labels: string[];
  values: number[];
  currency: string;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const positive = values.every((value) => value >= 0);
  const total = values.reduce((sum, value) => sum + value, 0);
  const donut = positive && total > 0 && /allocation|expense/i.test(title);
  const width = 620;
  const height = 280;
  if (donut) {
    const radius = 76;
    const circumference = 2 * Math.PI * radius;
    let offset = 0;
    return (
      <figure className="panel panel-flat finance-chart">
        <figcaption>
          <div className="row-between">
            <strong>{title}</strong>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={() => exportSvg(svgRef.current, `${title}.svg`)}
            >
              <Download size={14} aria-hidden="true" />
              SVG
            </button>
          </div>
        </figcaption>
        <div className="finance-donut-layout">
          <svg
            ref={svgRef}
            viewBox="0 0 220 220"
            role="img"
            aria-label={title}
            className="finance-donut"
          >
            <circle
              cx="110"
              cy="110"
              r={radius}
              fill="none"
              stroke="var(--border)"
              strokeWidth="26"
            />
            {values.map((value, index) => {
              const dash = (value / total) * circumference;
              const circle = (
                <circle
                  key={labels[index] ?? index}
                  cx="110"
                  cy="110"
                  r={radius}
                  fill="none"
                  stroke={SERIES_COLORS[index % SERIES_COLORS.length]}
                  strokeWidth="26"
                  strokeDasharray={`${dash} ${circumference - dash}`}
                  strokeDashoffset={-offset}
                  transform="rotate(-90 110 110)"
                >
                  <title>{`${labels[index]}: ${formatValue(value, { kind: "number", format: "currency" }, currency)}`}</title>
                </circle>
              );
              offset += dash;
              return circle;
            })}
          </svg>
          <ul className="finance-legend">
            {labels.map((label, index) => (
              <li key={label}>
                <span
                  className="finance-legend-dot"
                  style={{
                    background: SERIES_COLORS[index % SERIES_COLORS.length],
                  }}
                />
                <span>{label}</span>
                <strong>
                  {formatValue(
                    values[index],
                    { kind: "number", format: "currency" },
                    currency,
                  )}
                </strong>
              </li>
            ))}
          </ul>
        </div>
        <ChartTable
          columns={["Category", "Amount"]}
          rows={labels.map((label, index) => [label, values[index] ?? 0])}
        />
      </figure>
    );
  }
  const max = Math.max(1, ...values.map((value) => Math.abs(value)));
  return (
    <figure className="panel panel-flat finance-chart">
      <figcaption>
        <div className="row-between">
          <strong>{title}</strong>
          <button
            type="button"
            className="button button-ghost button-small"
            onClick={() => exportSvg(svgRef.current, `${title}.svg`)}
          >
            <Download size={14} aria-hidden="true" />
            SVG
          </button>
        </div>
      </figcaption>
      <svg
        ref={svgRef}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={title}
        className="finance-chart-svg"
      >
        {labels.map((label, index) => {
          const barWidth = (Math.abs(values[index] ?? 0) / max) * (width - 230);
          return (
            <g key={label}>
              <text x={8} y={26 + index * 30} className="finance-chart-axis">
                {label.slice(0, 26)}
              </text>
              <rect
                x={170}
                y={12 + index * 30}
                width={Math.max(1, barWidth)}
                height={18}
                rx={4}
                fill={SERIES_COLORS[index % SERIES_COLORS.length]}
              >
                <title>{`${label}: ${formatValue(values[index], { kind: "number", format: "currency" }, currency)}`}</title>
              </rect>
              <text
                x={176 + Math.max(1, barWidth)}
                y={26 + index * 30}
                className="finance-chart-axis"
              >
                {formatValue(
                  values[index],
                  { kind: "number", format: "currency" },
                  currency,
                )}
              </text>
            </g>
          );
        })}
      </svg>
      <ChartTable
        columns={["Category", "Amount"]}
        rows={labels.map((label, index) => [label, values[index] ?? 0])}
      />
    </figure>
  );
}

function ScenarioComparison({
  scenarios,
  currency,
  onRemove,
}: {
  scenarios: SavedScenario[];
  currency: string;
  onRemove: (id: string) => void;
}) {
  if (scenarios.length < 2) return null;
  const first = scenarios[0]!.metrics[0];
  if (!first) return null;
  const numeric = scenarios.every((scenario) => {
    const metric = scenario.metrics.find((item) => item.key === first.key);
    return metric && typeof metric.value === "number";
  });
  return (
    <section
      className="finance-insight-block"
      aria-labelledby="scenario-compare-heading"
    >
      <h3 id="scenario-compare-heading">Scenario comparison</h3>
      {numeric ? (
        <CategoryChart
          title={`${first.label} across scenarios`}
          labels={scenarios.map((scenario) => scenario.label)}
          values={scenarios.map((scenario) =>
            Number(
              scenario.metrics.find((item) => item.key === first.key)?.value ??
                0,
            ),
          )}
          currency={currency}
        />
      ) : null}
      <div
        className="table-wrap"
        tabIndex={0}
        role="region"
        aria-label="Scenario comparison table"
      >
        <table className="data-table">
          <thead>
            <tr>
              <th>Scenario</th>
              {first ? <th>{first.label}</th> : null}
              <th>Saved</th>
              <th>
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {scenarios.map((scenario) => {
              const metric = scenario.metrics.find(
                (item) => item.key === first.key,
              );
              return (
                <tr key={scenario.id}>
                  <td>{scenario.label}</td>
                  <td>
                    {metric
                      ? formatValue(metric.value, { kind: "number" }, currency)
                      : "—"}
                  </td>
                  <td>{new Date(scenario.createdAt).toLocaleString()}</td>
                  <td>
                    <button
                      type="button"
                      className="icon-button"
                      onClick={() => onRemove(scenario.id)}
                      aria-label={`Remove ${scenario.label}`}
                    >
                      <Trash2 size={15} aria-hidden="true" />
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export function FinanceInsights({
  toolId,
  toolName,
  inputs,
  output,
  outputs,
  formula,
  assumptions = [],
  currency,
  sample = false,
  onLoadInputs,
}: FinanceInsightsProps) {
  const { notify } = useToast();
  const [scenarios, setScenarios] = useState<SavedScenario[]>([]);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [scenarioName, setScenarioName] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const scenarioKey = `utilora.finance.scenarios.${toolId}`;
  const historyKey = `utilora.finance.history.${toolId}`;
  const metrics = metricRows(output, outputs);
  const series = seriesRows(output, outputs);
  const pairs = categoryPairs(output, outputs);

  useEffect(() => {
    setHydrated(true);
    try {
      const rawScenarios = window.localStorage.getItem(scenarioKey);
      const rawHistory = window.localStorage.getItem(historyKey);
      setScenarios(
        rawScenarios ? (JSON.parse(rawScenarios) as SavedScenario[]) : [],
      );
      setHistory(rawHistory ? (JSON.parse(rawHistory) as HistoryEntry[]) : []);
    } catch {
      setScenarios([]);
      setHistory([]);
    }
  }, [scenarioKey, historyKey]);

  useEffect(() => {
    if (!hydrated) return;
    window.localStorage.setItem(
      scenarioKey,
      JSON.stringify(scenarios.slice(0, 8)),
    );
  }, [hydrated, scenarioKey, scenarios]);

  useEffect(() => {
    if (!hydrated || sample) return;
    const id = JSON.stringify({ inputs, metrics });
    setHistory((current) => {
      if (current[0]?.id === id) return current;
      const next = [
        {
          id,
          createdAt: Date.now(),
          inputs,
          metrics: metrics.slice(0, 6),
        },
        ...current.filter((entry) => entry.id !== id),
      ].slice(0, 8);
      window.localStorage.setItem(historyKey, JSON.stringify(next));
      return next;
    });
    // Inputs and metrics are the identity of one calculation.
  }, [hydrated, sample, inputs, output]);

  function saveScenario() {
    const label = scenarioName.trim() || `Scenario ${scenarios.length + 1}`;
    const scenario: SavedScenario = {
      id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
      label,
      createdAt: Date.now(),
      inputs,
      metrics: metrics.slice(0, 6),
    };
    setScenarios((current) => [scenario, ...current].slice(0, 8));
    setScenarioName("");
    notify(`${label} saved on this device.`);
  }

  function exportJson() {
    downloadBlob(
      `${toolId}-result.json`,
      JSON.stringify(
        {
          tool: toolId,
          toolName,
          currency,
          inputs,
          output,
          formula,
          assumptions,
          generatedAt: new Date().toISOString(),
          notice:
            "Hypothetical projection unless inputs describe an actual completed transaction. Not financial advice.",
        },
        null,
        2,
      ),
      "application/json",
    );
  }

  function exportCsv() {
    const rows: string[][] = [["section", "key", "label", "value"]];
    for (const [key, value] of Object.entries(inputs))
      rows.push(["input", key, key, String(value)]);
    for (const row of outputRows(output, outputs))
      rows.push([
        "output",
        row.key,
        row.label,
        Array.isArray(row.value) ? row.value.join(" | ") : String(row.value),
      ]);
    downloadBlob(
      `${toolId}-result.csv`,
      rows.map((row) => row.map(csvEscape).join(",")).join("\n"),
      "text/csv",
    );
  }

  function exportScenariosCsv() {
    if (scenarios.length === 0) return;
    const keys = scenarios[0]!.metrics.map((metric) => metric.key);
    const labels = scenarios[0]!.metrics.map((metric) => metric.label);
    const rows = [
      ["scenario", ...labels],
      ...scenarios.map((scenario) => [
        scenario.label,
        ...keys.map((key) => {
          const metric = scenario.metrics.find((item) => item.key === key);
          return metric ? String(metric.value) : "";
        }),
      ]),
    ];
    downloadBlob(
      `${toolId}-scenarios.csv`,
      rows.map((row) => row.map(csvEscape).join(",")).join("\n"),
      "text/csv",
    );
  }

  function exportScenariosJson() {
    downloadBlob(
      `${toolId}-scenarios.json`,
      JSON.stringify(
        {
          tool: toolId,
          currency,
          scenarios,
          notice: "Local saved scenarios. Estimates, not financial advice.",
        },
        null,
        2,
      ),
      "application/json",
    );
  }

  async function exportPdf() {
    const escape = (value: string) =>
      value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const inputRows = Object.entries(inputs)
      .map(
        ([key, value]) =>
          `<tr><td>${escape(key)}</td><td>${escape(String(value))}</td></tr>`,
      )
      .join("");
    const resultRows = outputRows(output, outputs)
      .filter((row) => !Array.isArray(row.value))
      .map(
        (row) =>
          `<tr><td>${escape(row.label)}</td><td>${escape(formatValue(row.value, outputs.find((item) => item.key === row.key) ?? { kind: "text" }, currency))}</td></tr>`,
      )
      .join("");
    const html = `<h1>${escape(toolName)} report</h1>
<p>Currency: ${escape(currency)}. Generated ${escape(new Date().toISOString())}.</p>
<h2>Inputs</h2><table><tr><th>Field</th><th>Value</th></tr>${inputRows}</table>
<h2>Results</h2><table><tr><th>Metric</th><th>Value</th></tr>${resultRows}</table>
${scenarios.length > 0 ? `<h2>Saved scenarios</h2><table><tr><th>Scenario</th>${scenarios[0]!.metrics.map((metric) => `<th>${escape(metric.label)}</th>`).join("")}</tr>${scenarios.map((scenario) => `<tr><td>${escape(scenario.label)}</td>${scenarios[0]!.metrics.map((metric) => `<td>${escape(String(scenario.metrics.find((item) => item.key === metric.key)?.value ?? ""))}</td>`).join("")}</tr>`).join("")}</table>` : ""}
<h2>Formula</h2><p>${escape(formula ?? "See calculator documentation.")}</p>
<h2>Assumptions and limitations</h2><ul>${assumptions.map((item) => `<li>${escape(item)}</li>`).join("")}</ul>
<p>This report is an estimate for planning and education. It is not personalized financial advice, a loan approval or a guarantee of returns.</p>`;
    try {
      const { htmlToPdf } = await import("@utilora/pdf-engine");
      const pdf = await htmlToPdf({
        html,
        title: `${toolName} report`,
        size: "a4",
      });
      downloadBlob(
        `${toolId}-report.pdf`,
        pdf.bytes as unknown as BlobPart,
        "application/pdf",
      );
      notify("PDF report generated locally.");
    } catch (cause) {
      notify(
        cause instanceof Error
          ? cause.message
          : "Unable to create the PDF report.",
        "error",
      );
    }
  }

  const chartSeries = useMemo(() => series, [series]);

  return (
    <section
      className="finance-insights"
      aria-labelledby="finance-insights-heading"
    >
      <div className="row-between finance-insights-head">
        <div>
          <p className="eyebrow">Financial breakdown</p>
          <h3 id="finance-insights-heading">Charts, scenarios and report</h3>
        </div>
        <div className="row finance-export-row">
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={exportCsv}
          >
            <FileSpreadsheet size={14} aria-hidden="true" />
            CSV
          </button>
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={exportJson}
          >
            <FileJson size={14} aria-hidden="true" />
            JSON
          </button>
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={() => void exportPdf()}
          >
            <Printer size={14} aria-hidden="true" />
            PDF report
          </button>
        </div>
      </div>

      {(chartSeries.length > 0 || pairs.length > 0) && (
        <div className="finance-chart-grid">
          {chartSeries.length > 0 ? (
            <LineChart title="Projection" series={chartSeries} />
          ) : null}
          {pairs.map((pair) => (
            <CategoryChart
              key={pair.title}
              title={pair.title}
              labels={pair.labels}
              values={pair.values}
              currency={currency}
            />
          ))}
        </div>
      )}

      <section
        className="finance-insight-block"
        aria-labelledby="scenario-heading"
      >
        <h3 id="scenario-heading">
          <BookmarkPlus size={16} aria-hidden="true" /> Saved scenarios
        </h3>
        <p className="muted small">
          Scenarios stay in this browser. They can include income and balance
          figures, so clear them when you no longer need them.
        </p>
        <div className="row finance-scenario-form">
          <label className="field-label" htmlFor="finance-scenario-name">
            Scenario name
          </label>
          <input
            id="finance-scenario-name"
            type="text"
            value={scenarioName}
            onChange={(event) => setScenarioName(event.target.value)}
            placeholder={`Scenario ${scenarios.length + 1}`}
            maxLength={80}
          />
          <button
            type="button"
            className="button button-primary button-small"
            onClick={saveScenario}
          >
            <BookmarkPlus size={14} aria-hidden="true" />
            Save current
          </button>
          {scenarios.length > 0 ? (
            <>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={exportScenariosCsv}
              >
                <FileSpreadsheet size={14} aria-hidden="true" />
                Scenario CSV
              </button>
              <button
                type="button"
                className="button button-secondary button-small"
                onClick={exportScenariosJson}
              >
                <FileJson size={14} aria-hidden="true" />
                Scenario JSON
              </button>
              <button
                type="button"
                className="button button-ghost button-small"
                onClick={() => setScenarios([])}
              >
                Clear all
              </button>
            </>
          ) : null}
        </div>
        <ScenarioComparison
          scenarios={scenarios}
          currency={currency}
          onRemove={(id) =>
            setScenarios((current) => current.filter((item) => item.id !== id))
          }
        />
      </section>

      {history.length > 0 ? (
        <section
          className="finance-insight-block"
          aria-labelledby="history-heading"
        >
          <div className="row-between">
            <h3 id="history-heading">
              <History size={16} aria-hidden="true" /> Recent calculations
            </h3>
            <button
              type="button"
              className="button button-ghost button-small"
              onClick={() => {
                setHistory([]);
                window.localStorage.removeItem(historyKey);
              }}
            >
              <Trash2 size={14} aria-hidden="true" />
              Clear
            </button>
          </div>
          <ul className="finance-history-list">
            {history.slice(0, 5).map((entry) => (
              <li key={entry.id}>
                <div>
                  <strong>{entry.metrics[0]?.label ?? "Calculation"}</strong>
                  <span className="muted small">
                    {entry.metrics[0]
                      ? formatValue(
                          entry.metrics[0].value,
                          { kind: "number" },
                          currency,
                        )
                      : "Saved result"}
                    {" · "}
                    {new Date(entry.createdAt).toLocaleString()}
                  </span>
                </div>
                {onLoadInputs ? (
                  <button
                    type="button"
                    className="button button-secondary button-small"
                    onClick={() => onLoadInputs(entry.inputs)}
                  >
                    Load inputs
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="finance-disclaimer">
        <TrendingUp size={15} aria-hidden="true" />
        Projections are hypothetical and can lose value. Loan terms, tax results
        and business outcomes are estimates, not approvals or advice.
      </p>
    </section>
  );
}
