"use client";

import { useMemo, useState } from "react";
import {
  DEFAULT_FORECAST_INPUT,
  calculateRevenueForecast,
  compareForecastScenarios,
  type RevenueForecastInput,
  type ForecastScenario,
} from "@utilora/product-infrastructure";

const currency = (value: number) =>
  new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(value) ? value : 0);
const number = (value: number, digits = 0) =>
  new Intl.NumberFormat("en-US", {
    maximumFractionDigits: digits,
    minimumFractionDigits: digits,
  }).format(Number.isFinite(value) ? value : 0);

function numberValue(raw: string, fallback = 0) {
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

export function ForecastCalculator() {
  const [input, setInput] = useState<RevenueForecastInput>(
    structuredClone(DEFAULT_FORECAST_INPUT),
  );
  const [scenarioName, setScenarioName] = useState("Base case");
  const [scenarios, setScenarios] = useState<ForecastScenario[]>([
    {
      id: "base",
      name: "Base case",
      input: structuredClone(DEFAULT_FORECAST_INPUT),
    },
  ]);

  const result = useMemo(() => calculateRevenueForecast(input), [input]);
  const comparison = useMemo(
    () => compareForecastScenarios(scenarios),
    [scenarios],
  );
  const patch = (changes: Partial<RevenueForecastInput>) =>
    setInput((current) => ({ ...current, ...changes }));
  const totalShare = input.geographicDistribution.reduce(
    (sum, item) =>
      sum + (Number.isFinite(item.trafficShare) ? item.trafficShare : 0),
    0,
  );
  const breakEvenMonth =
    result.months.find((month) => month.cumulativeOperatingProfit >= 0)
      ?.month ?? null;

  const saveScenario = () => {
    const name = scenarioName.trim() || `Scenario ${scenarios.length + 1}`;
    const id = `scenario-${Date.now().toString(36)}-${scenarios.length}`;
    setScenarios((current) => [
      ...current,
      { id, name, input: structuredClone(input) },
    ]);
  };

  return (
    <div className="stack-lg">
      <div className="callout callout-warning">
        <div>
          <strong>Hypothetical estimates only.</strong> This internal calculator
          uses the inputs below and does not fetch traffic, revenue or cost
          data. Page RPM and impression eCPM are mutually exclusive revenue
          models so impressions are never double-counted.
        </div>
      </div>

      <div className="stat-grid">
        <div className="stat-card">
          <span>Annual revenue (hypothetical)</span>
          <strong>{currency(result.annual.revenue)}</strong>
          <small>
            {result.input.revenueModel === "page_rpm"
              ? "Page RPM model"
              : "Impression eCPM model"}
          </small>
        </div>
        <div className="stat-card">
          <span>Annual infrastructure cost</span>
          <strong>{currency(result.annual.infrastructureCost)}</strong>
          <small>Operator-provided input</small>
        </div>
        <div className="stat-card">
          <span>Estimated annual operating profit</span>
          <strong>{currency(result.annual.operatingProfit)}</strong>
          <small>
            Break-even:{" "}
            {breakEvenMonth
              ? `month ${breakEvenMonth}`
              : "not within 12 months"}
          </small>
        </div>
        <div className="stat-card">
          <span>Effective RPM / eCPM</span>
          <strong>
            {currency(result.effectivePageRpm)} /{" "}
            {currency(result.effectiveImpressionEcpm)}
          </strong>
          <small>After geographic distribution weighting</small>
        </div>
      </div>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Traffic and revenue inputs</h2>
            <p>
              Configure traffic, density, rates, growth and costs. All inputs
              remain in the browser and are not persisted.
            </p>
          </div>
        </div>
        <div className="form-grid">
          <div className="field">
            <label htmlFor="forecast-visitors">Monthly visitors</label>
            <input
              id="forecast-visitors"
              type="number"
              min={0}
              value={input.monthlyVisitors}
              onChange={(event) =>
                patch({ monthlyVisitors: numberValue(event.target.value) })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="forecast-pages-session">Pages per session</label>
            <input
              id="forecast-pages-session"
              type="number"
              min={0}
              step={0.1}
              value={input.pagesPerSession}
              onChange={(event) =>
                patch({ pagesPerSession: numberValue(event.target.value) })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="forecast-pageviews">
              Monthly pageviews override (blank = visitors × pages/session)
            </label>
            <input
              id="forecast-pageviews"
              type="number"
              min={0}
              value={input.monthlyPageviews ?? ""}
              onChange={(event) => {
                const raw = event.target.value;
                if (raw === "") {
                  setInput((current) => {
                    const next = { ...current };
                    delete next.monthlyPageviews;
                    return next;
                  });
                } else {
                  patch({ monthlyPageviews: numberValue(raw) });
                }
              }}
            />
          </div>
          <div className="field">
            <label htmlFor="forecast-impressions-page">
              Ad impressions per page
            </label>
            <input
              id="forecast-impressions-page"
              type="number"
              min={0}
              step={0.1}
              value={input.adImpressionsPerPage}
              onChange={(event) =>
                patch({ adImpressionsPerPage: numberValue(event.target.value) })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="forecast-fill-rate">Ad fill rate (%)</label>
            <input
              id="forecast-fill-rate"
              type="number"
              min={0}
              max={100}
              step={0.1}
              value={Number((input.fillRate * 100).toFixed(2))}
              onChange={(event) =>
                patch({
                  fillRate: Math.min(
                    1,
                    Math.max(0, numberValue(event.target.value) / 100),
                  ),
                })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="forecast-model">Revenue model</label>
            <select
              id="forecast-model"
              value={input.revenueModel}
              onChange={(event) =>
                patch({
                  revenueModel:
                    event.target.value === "impression_ecpm"
                      ? "impression_ecpm"
                      : "page_rpm",
                })
              }
            >
              <option value="page_rpm">Page RPM (per 1,000 pageviews)</option>
              <option value="impression_ecpm">
                Impression eCPM (per 1,000 filled impressions)
              </option>
            </select>
          </div>
          <div className="field">
            <label htmlFor="forecast-page-rpm">Page RPM (USD)</label>
            <input
              id="forecast-page-rpm"
              type="number"
              min={0}
              step={0.01}
              value={input.pageRpm}
              disabled={input.revenueModel !== "page_rpm"}
              onChange={(event) =>
                patch({ pageRpm: numberValue(event.target.value) })
              }
            />
            <span className="field-hint">
              {input.revenueModel === "page_rpm"
                ? "Drives revenue in the selected page RPM model."
                : "Stored for reference only; not counted while using impression eCPM."}
            </span>
          </div>
          <div className="field">
            <label htmlFor="forecast-ecpm">Impression eCPM (USD)</label>
            <input
              id="forecast-ecpm"
              type="number"
              min={0}
              step={0.01}
              value={input.impressionEcpm}
              disabled={input.revenueModel !== "impression_ecpm"}
              onChange={(event) =>
                patch({ impressionEcpm: numberValue(event.target.value) })
              }
            />
            <span className="field-hint">
              {input.revenueModel === "impression_ecpm"
                ? "Drives revenue on filled impressions in the selected eCPM model."
                : "Stored for reference only; not counted while using page RPM."}
            </span>
          </div>
          <div className="field">
            <label htmlFor="forecast-growth">
              Monthly traffic growth rate (%)
            </label>
            <input
              id="forecast-growth"
              type="number"
              step={0.1}
              value={Number((input.monthlyTrafficGrowthRate * 100).toFixed(2))}
              onChange={(event) =>
                patch({
                  monthlyTrafficGrowthRate:
                    numberValue(event.target.value) / 100,
                })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="forecast-cost">
              Monthly infrastructure cost (USD)
            </label>
            <input
              id="forecast-cost"
              type="number"
              min={0}
              step={1}
              value={input.monthlyInfrastructureCost}
              onChange={(event) =>
                patch({
                  monthlyInfrastructureCost: numberValue(event.target.value),
                })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="forecast-cost-growth">
              Monthly cost growth rate (%)
            </label>
            <input
              id="forecast-cost-growth"
              type="number"
              step={0.1}
              value={Number(
                ((input.monthlyCostGrowthRate ?? 0) * 100).toFixed(2),
              )}
              onChange={(event) =>
                patch({
                  monthlyCostGrowthRate: numberValue(event.target.value) / 100,
                })
              }
            />
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Geographic traffic distribution</h2>
            <p>
              Shares are normalized to 100%. RPM and eCPM multipliers weight the
              configured base rates for each region.
            </p>
          </div>
          <span
            className={`badge ${Math.abs(totalShare - 1) < 0.001 ? "badge-success" : "badge-warning"}`}
          >
            Total {(totalShare * 100).toFixed(1)}%
          </span>
        </div>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Geographic distribution rows"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Region</th>
                <th>Traffic share (%)</th>
                <th>RPM multiplier</th>
                <th>eCPM multiplier</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {input.geographicDistribution.map((row, index) => (
                <tr key={index}>
                  <td>
                    <input
                      className="input"
                      aria-label={`Region ${index + 1} name`}
                      value={row.region}
                      onChange={(event) => {
                        const next = [...input.geographicDistribution];
                        next[index] = { ...row, region: event.target.value };
                        patch({ geographicDistribution: next });
                      }}
                    />
                  </td>
                  <td>
                    <input
                      className="input"
                      aria-label={`Region ${index + 1} traffic share percent`}
                      type="number"
                      min={0}
                      step={0.1}
                      value={Number((row.trafficShare * 100).toFixed(2))}
                      onChange={(event) => {
                        const next = [...input.geographicDistribution];
                        next[index] = {
                          ...row,
                          trafficShare: Math.max(
                            0,
                            numberValue(event.target.value) / 100,
                          ),
                        };
                        patch({ geographicDistribution: next });
                      }}
                    />
                  </td>
                  <td>
                    <input
                      className="input"
                      aria-label={`Region ${index + 1} RPM multiplier`}
                      type="number"
                      min={0}
                      step={0.05}
                      value={row.rpmMultiplier}
                      onChange={(event) => {
                        const next = [...input.geographicDistribution];
                        next[index] = {
                          ...row,
                          rpmMultiplier: numberValue(event.target.value, 1),
                        };
                        patch({ geographicDistribution: next });
                      }}
                    />
                  </td>
                  <td>
                    <input
                      className="input"
                      aria-label={`Region ${index + 1} eCPM multiplier`}
                      type="number"
                      min={0}
                      step={0.05}
                      value={row.ecpmMultiplier ?? row.rpmMultiplier}
                      onChange={(event) => {
                        const next = [...input.geographicDistribution];
                        next[index] = {
                          ...row,
                          ecpmMultiplier: numberValue(event.target.value, 1),
                        };
                        patch({ geographicDistribution: next });
                      }}
                    />
                  </td>
                  <td>
                    <button
                      type="button"
                      className="button button-secondary button-small"
                      onClick={() =>
                        patch({
                          geographicDistribution:
                            input.geographicDistribution.filter(
                              (_item, rowIndex) => rowIndex !== index,
                            ),
                        })
                      }
                    >
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ marginTop: 12 }}>
          <button
            type="button"
            className="button button-secondary button-small"
            onClick={() =>
              patch({
                geographicDistribution: [
                  ...input.geographicDistribution,
                  {
                    region: "New region",
                    trafficShare: 0,
                    rpmMultiplier: 1,
                    ecpmMultiplier: 1,
                  },
                ],
              })
            }
          >
            Add region
          </button>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>12-month projection</h2>
            <p>
              Monthly compounding at{" "}
              {(input.monthlyTrafficGrowthRate * 100).toFixed(2)}% traffic
              growth. Figures are hypothetical USD estimates.
            </p>
          </div>
        </div>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Monthly revenue forecast"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Month</th>
                <th>Visitors</th>
                <th>Pageviews</th>
                <th>Ad impressions</th>
                <th>Filled impressions</th>
                <th>Revenue</th>
                <th>Infra cost</th>
                <th>Operating profit</th>
                <th>Cumulative</th>
              </tr>
            </thead>
            <tbody>
              {result.months.map((month) => (
                <tr key={month.month}>
                  <td>{month.month}</td>
                  <td>{number(month.visitors)}</td>
                  <td>{number(month.pageviews)}</td>
                  <td>{number(month.adImpressions)}</td>
                  <td>{number(month.filledImpressions)}</td>
                  <td>{currency(month.revenue)}</td>
                  <td>{currency(month.infrastructureCost)}</td>
                  <td>{currency(month.operatingProfit)}</td>
                  <td>{currency(month.cumulativeOperatingProfit)}</td>
                </tr>
              ))}
              <tr>
                <td>
                  <strong>Annual</strong>
                </td>
                <td>
                  <strong>{number(result.annual.visitors)}</strong>
                </td>
                <td>
                  <strong>{number(result.annual.pageviews)}</strong>
                </td>
                <td>
                  <strong>{number(result.annual.adImpressions)}</strong>
                </td>
                <td>
                  <strong>{number(result.annual.filledImpressions)}</strong>
                </td>
                <td>
                  <strong>{currency(result.annual.revenue)}</strong>
                </td>
                <td>
                  <strong>{currency(result.annual.infrastructureCost)}</strong>
                </td>
                <td>
                  <strong>{currency(result.annual.operatingProfit)}</strong>
                </td>
                <td>—</td>
              </tr>
            </tbody>
          </table>
        </div>
        <ul
          style={{
            marginTop: 14,
            display: "grid",
            gap: 6,
            color: "var(--muted)",
            fontSize: 13,
            listStyle: "disc",
            paddingLeft: 20,
          }}
        >
          {result.assumptions.map((assumption) => (
            <li key={assumption}>{assumption}</li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <h2>Scenario comparison</h2>
            <p>
              Save the current assumptions as named scenarios and compare annual
              revenue, cost, operating profit and break-even.
            </p>
          </div>
          <span className="badge badge-neutral">
            {scenarios.length} scenarios
          </span>
        </div>
        <div className="toolbar">
          <div className="field" style={{ minWidth: 220 }}>
            <label htmlFor="forecast-scenario-name">Scenario name</label>
            <input
              id="forecast-scenario-name"
              value={scenarioName}
              onChange={(event) => setScenarioName(event.target.value)}
              maxLength={80}
            />
          </div>
          <div className="field" style={{ alignSelf: "end" }}>
            <button
              type="button"
              className="button button-primary button-small"
              onClick={saveScenario}
            >
              Save current as scenario
            </button>
          </div>
        </div>
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Forecast scenario comparison"
          style={{ marginTop: 12 }}
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Scenario</th>
                <th>Annual revenue</th>
                <th>Annual cost</th>
                <th>Annual operating profit</th>
                <th>Filled impressions</th>
                <th>Effective page RPM</th>
                <th>Break-even month</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {comparison.scenarios.map((scenario) => (
                <tr key={scenario.id}>
                  <td>
                    <strong>{scenario.name}</strong>
                    {comparison.bestAnnualProfitScenarioId === scenario.id && (
                      <>
                        {" "}
                        <span className="badge badge-success">
                          Highest profit
                        </span>
                      </>
                    )}
                  </td>
                  <td>{currency(scenario.annualRevenue)}</td>
                  <td>{currency(scenario.annualCost)}</td>
                  <td>{currency(scenario.annualProfit)}</td>
                  <td>{number(scenario.annualFilledImpressions)}</td>
                  <td>{currency(scenario.effectivePageRpm)}</td>
                  <td>{scenario.breakEvenMonth ?? "Not in 12 months"}</td>
                  <td>
                    <div className="toolbar" style={{ margin: 0 }}>
                      <button
                        type="button"
                        className="button button-secondary button-small"
                        onClick={() => {
                          const found = scenarios.find(
                            (item) => item.id === scenario.id,
                          );
                          if (found) setInput(structuredClone(found.input));
                        }}
                      >
                        Load
                      </button>
                      {scenarios.length > 1 && (
                        <button
                          type="button"
                          className="button button-secondary button-small"
                          onClick={() =>
                            setScenarios((current) =>
                              current.filter((item) => item.id !== scenario.id),
                            )
                          }
                        >
                          Remove
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
