"use client";

import { useState } from "react";
import { Download, Plus, RotateCcw, Trash2 } from "lucide-react";
import {
  pairwiseRanking,
  priorityRanking,
  weightedMatrix,
} from "@utilora/calculator-engine/daily";
import type { DailyMatrixConfig } from "@/lib/daily-data";
import { downloadText, useDailyCollection } from "@/lib/daily-store";

function readNumber(value: unknown): number {
  const number = Number(value ?? 0);
  return Number.isFinite(number) ? number : 0;
}

export function MatrixPanel({
  toolId,
  name,
  config,
}: {
  toolId: string;
  name: string;
  config: DailyMatrixConfig;
}) {
  const store = useDailyCollection(toolId);
  const [criterionName, setCriterionName] = useState("");
  const [criterionWeight, setCriterionWeight] = useState(1);
  const [optionName, setOptionName] = useState("");
  const [optionScores, setOptionScores] = useState("");
  const [priorityDraft, setPriorityDraft] = useState({
    item: "",
    urgency: 5,
    importance: 5,
    effort: 5,
  });
  const [choiceName, setChoiceName] = useState("");
  const [matchWinner, setMatchWinner] = useState("");
  const [matchLoser, setMatchLoser] = useState("");
  const [message, setMessage] = useState("");

  const criteria = store.items.filter((item) => item.kind === "criterion");
  const options = store.items.filter((item) => item.kind === "option");
  const priorities = store.items.filter((item) => item.kind === "priority");
  const choices = store.items.filter((item) => item.kind === "choice");
  const matches = store.items.filter((item) => item.kind === "match");

  const notify = (text: string) => {
    setMessage(text);
    window.setTimeout(() => setMessage(""), 3500);
  };

  const weighted =
    config.mode === "weighted" && criteria.length > 0 && options.length > 0
      ? (() => {
          try {
            return weightedMatrix({
              criteria: criteria.map((item) => ({
                name: String(item.name ?? "Criterion"),
                weight: readNumber(item.weight),
              })),
              options: options.map((item) => ({
                name: String(item.name ?? "Option"),
                scores: String(item.scores ?? "")
                  .split(",")
                  .map((score) => readNumber(score)),
              })),
            });
          } catch {
            return null;
          }
        })()
      : null;

  const priority =
    config.mode === "priority" && priorities.length > 0
      ? (() => {
          try {
            return priorityRanking(
              priorities.map((item) => ({
                item: String(item.item ?? "Item"),
                urgency: readNumber(item.urgency),
                importance: readNumber(item.importance),
                effort: readNumber(item.effort),
              })),
            );
          } catch {
            return null;
          }
        })()
      : null;

  const pairwise =
    config.mode === "pairwise" && choices.length >= 2
      ? (() => {
          try {
            return pairwiseRanking({
              choices: choices.map((item) => String(item.name ?? "Choice")),
              wins: matches.map((item) => ({
                winner: String(item.winner ?? ""),
                loser: String(item.loser ?? ""),
              })),
            });
          } catch {
            return null;
          }
        })()
      : null;

  const exportJson = () => {
    downloadText(`${toolId}.json`, store.exportJson(), "application/json");
    notify("Saved data exported as JSON.");
  };

  return (
    <section className="daily-panel" aria-labelledby={`matrix-${toolId}`}>
      <header className="daily-panel-head">
        <div>
          <p className="eyebrow">Workspace</p>
          <h2 id={`matrix-${toolId}`}>{name}</h2>
          <p className="muted">
            Saved in this browser only. Scores reflect your own judgement.
          </p>
        </div>
        <div className="daily-head-actions">
          <button
            type="button"
            className="button button-small button-secondary"
            onClick={exportJson}
            disabled={store.items.length === 0}
          >
            <Download size={15} aria-hidden="true" /> JSON
          </button>
          <button
            type="button"
            className="button button-small button-outline-danger"
            onClick={() => {
              if (
                window.confirm("Delete this saved comparison from your device?")
              )
                store.clear();
            }}
            disabled={store.items.length === 0}
          >
            <RotateCcw size={15} aria-hidden="true" /> Clear
          </button>
        </div>
      </header>

      {config.mode === "weighted" && (
        <div className="daily-matrix-grid">
          <div className="daily-insight-card">
            <h3>Criteria</h3>
            <ul className="daily-items">
              {criteria.map((item) => (
                <li key={String(item.id)} className="daily-item">
                  <div className="daily-item-main">
                    <strong>{String(item.name)}</strong>
                    <span className="muted">
                      weight {readNumber(item.weight)}
                    </span>
                  </div>
                  <div className="daily-item-actions">
                    <input
                      aria-label={`Weight for ${String(item.name)}`}
                      type="number"
                      min={0.1}
                      step="any"
                      value={readNumber(item.weight)}
                      onChange={(event) =>
                        store.update(String(item.id), {
                          weight: Number(event.target.value),
                        })
                      }
                      className="daily-inline-number"
                    />
                    <button
                      type="button"
                      className="icon-button icon-button-danger"
                      aria-label={`Remove ${String(item.name)}`}
                      onClick={() => store.remove(String(item.id))}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <form
              className="daily-add-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!criterionName.trim()) return;
                store.add({
                  kind: "criterion",
                  name: criterionName.trim(),
                  weight: criterionWeight,
                });
                setCriterionName("");
                setCriterionWeight(1);
              }}
            >
              <label className="daily-field">
                <span>Criterion</span>
                <input
                  value={criterionName}
                  onChange={(event) => setCriterionName(event.target.value)}
                  placeholder="Price"
                />
              </label>
              <label className="daily-field">
                <span>Weight</span>
                <input
                  type="number"
                  min={0.1}
                  step="any"
                  value={criterionWeight}
                  onChange={(event) =>
                    setCriterionWeight(Number(event.target.value))
                  }
                />
              </label>
              <button
                type="submit"
                className="button button-small button-primary"
              >
                <Plus size={14} aria-hidden="true" /> Add
              </button>
            </form>
          </div>

          <div className="daily-insight-card">
            <h3>Options</h3>
            <ul className="daily-items">
              {options.map((item) => (
                <li key={String(item.id)} className="daily-item">
                  <div className="daily-item-main">
                    <strong>{String(item.name)}</strong>
                    <span className="muted">
                      scores: {String(item.scores || "none")}
                    </span>
                  </div>
                  <div className="daily-item-actions">
                    <input
                      aria-label={`Scores for ${String(item.name)} in criteria order`}
                      value={String(item.scores ?? "")}
                      onChange={(event) =>
                        store.update(String(item.id), {
                          scores: event.target.value,
                        })
                      }
                      className="daily-inline-scores"
                      placeholder={criteria.map(() => "0").join(",")}
                    />
                    <button
                      type="button"
                      className="icon-button icon-button-danger"
                      aria-label={`Remove ${String(item.name)}`}
                      onClick={() => store.remove(String(item.id))}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <form
              className="daily-add-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!optionName.trim()) return;
                const scores = optionScores
                  .split(",")
                  .map((score) => Number(score.trim()))
                  .filter((score) => Number.isFinite(score));
                if (criteria.length > 0 && scores.length !== criteria.length) {
                  notify(`Enter ${criteria.length} scores, one per criterion.`);
                  return;
                }
                store.add({
                  kind: "option",
                  name: optionName.trim(),
                  scores: scores.join(","),
                });
                setOptionName("");
                setOptionScores("");
              }}
            >
              <label className="daily-field">
                <span>Option</span>
                <input
                  value={optionName}
                  onChange={(event) => setOptionName(event.target.value)}
                  placeholder="Option A"
                />
              </label>
              <label className="daily-field">
                <span>Scores ({criteria.length} needed)</span>
                <input
                  value={optionScores}
                  onChange={(event) => setOptionScores(event.target.value)}
                  placeholder="8,6,4"
                />
              </label>
              <button
                type="submit"
                className="button button-small button-primary"
              >
                <Plus size={14} aria-hidden="true" /> Add
              </button>
            </form>
          </div>

          <div
            className="daily-insight-card daily-matrix-result"
            aria-live="polite"
          >
            <h3>Result</h3>
            {!weighted ? (
              <p className="muted">
                Add at least one criterion and one option with matching scores.
              </p>
            ) : (
              <>
                <p className="daily-winner">{weighted.best}</p>
                <ol className="daily-rank">
                  {[...weighted.rows]
                    .sort((a, b) => a.rank - b.rank)
                    .map((row) => (
                      <li key={row.name}>
                        <strong>{row.name}</strong> · {row.total} points (
                        {row.normalized}/10)
                      </li>
                    ))}
                </ol>
                <p className="muted">
                  {weighted.rankingChanged
                    ? "The winner changes if all weights are equal, so the weights are doing the work."
                    : "The ranking is the same with equal weights."}
                </p>
              </>
            )}
          </div>
        </div>
      )}

      {config.mode === "priority" && (
        <div className="daily-matrix-grid">
          <div className="daily-insight-card">
            <h3>Items</h3>
            <ul className="daily-items">
              {priorities.map((item) => (
                <li key={String(item.id)} className="daily-item">
                  <div className="daily-item-main">
                    <strong>{String(item.item)}</strong>
                    <div className="daily-inline-fields">
                      {(["urgency", "importance", "effort"] as const).map(
                        (key) => (
                          <label key={key} className="daily-mini-field">
                            <span>{key}</span>
                            <input
                              type="number"
                              min={1}
                              max={10}
                              value={readNumber(item[key])}
                              onChange={(event) =>
                                store.update(String(item.id), {
                                  [key]: Number(event.target.value),
                                })
                              }
                            />
                          </label>
                        ),
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="icon-button icon-button-danger"
                    aria-label={`Remove ${String(item.item)}`}
                    onClick={() => store.remove(String(item.id))}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <form
              className="daily-add-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!priorityDraft.item.trim()) return;
                store.add({
                  kind: "priority",
                  ...priorityDraft,
                  item: priorityDraft.item.trim(),
                });
                setPriorityDraft({
                  item: "",
                  urgency: 5,
                  importance: 5,
                  effort: 5,
                });
              }}
            >
              <label className="daily-field">
                <span>Item</span>
                <input
                  value={priorityDraft.item}
                  onChange={(event) =>
                    setPriorityDraft((current) => ({
                      ...current,
                      item: event.target.value,
                    }))
                  }
                  placeholder="Fix the tap"
                />
              </label>
              {(["urgency", "importance", "effort"] as const).map((key) => (
                <label key={key} className="daily-field">
                  <span>{key} (1–10)</span>
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={priorityDraft[key]}
                    onChange={(event) =>
                      setPriorityDraft((current) => ({
                        ...current,
                        [key]: Number(event.target.value),
                      }))
                    }
                  />
                </label>
              ))}
              <button
                type="submit"
                className="button button-small button-primary"
              >
                <Plus size={14} aria-hidden="true" /> Add
              </button>
            </form>
          </div>
          <div
            className="daily-insight-card daily-matrix-result"
            aria-live="polite"
          >
            <h3>Ranking</h3>
            {!priority ? (
              <p className="muted">Add at least one item.</p>
            ) : (
              <ol className="daily-rank">
                {[...priority.rows]
                  .sort((a, b) => a.rank - b.rank)
                  .map((row) => (
                    <li key={row.item}>
                      <strong>{row.item}</strong> · score {row.score} ·{" "}
                      {row.quadrant}
                    </li>
                  ))}
              </ol>
            )}
          </div>
        </div>
      )}

      {config.mode === "pairwise" && (
        <div className="daily-matrix-grid">
          <div className="daily-insight-card">
            <h3>Choices</h3>
            <div className="daily-chips">
              {choices.map((item) => (
                <span key={String(item.id)} className="chip">
                  {String(item.name)}
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Remove ${String(item.name)}`}
                    onClick={() => store.remove(String(item.id))}
                  >
                    <Trash2 size={12} aria-hidden="true" />
                  </button>
                </span>
              ))}
            </div>
            <form
              className="daily-add-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!choiceName.trim()) return;
                store.add({ kind: "choice", name: choiceName.trim() });
                setChoiceName("");
              }}
            >
              <label className="daily-field">
                <span>Choice</span>
                <input
                  value={choiceName}
                  onChange={(event) => setChoiceName(event.target.value)}
                  placeholder="Beach"
                />
              </label>
              <button
                type="submit"
                className="button button-small button-primary"
              >
                <Plus size={14} aria-hidden="true" /> Add
              </button>
            </form>
          </div>
          <div className="daily-insight-card">
            <h3>Head-to-head results</h3>
            <ul className="daily-items">
              {matches.map((item) => (
                <li key={String(item.id)} className="daily-item">
                  <div className="daily-item-main">
                    <strong>{String(item.winner)}</strong> beats{" "}
                    <strong>{String(item.loser)}</strong>
                  </div>
                  <button
                    type="button"
                    className="icon-button icon-button-danger"
                    aria-label={`Remove ${String(item.winner)} beats ${String(item.loser)}`}
                    onClick={() => store.remove(String(item.id))}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
            <form
              className="daily-add-form"
              onSubmit={(event) => {
                event.preventDefault();
                if (!matchWinner || !matchLoser || matchWinner === matchLoser) {
                  notify("Pick two different choices.");
                  return;
                }
                store.add({
                  kind: "match",
                  winner: matchWinner,
                  loser: matchLoser,
                });
                setMatchWinner("");
                setMatchLoser("");
              }}
            >
              <label className="daily-field">
                <span>Winner</span>
                <select
                  value={matchWinner}
                  onChange={(event) => setMatchWinner(event.target.value)}
                >
                  <option value="">Choose…</option>
                  {choices.map((item) => (
                    <option key={String(item.id)} value={String(item.name)}>
                      {String(item.name)}
                    </option>
                  ))}
                </select>
              </label>
              <label className="daily-field">
                <span>Loser</span>
                <select
                  value={matchLoser}
                  onChange={(event) => setMatchLoser(event.target.value)}
                >
                  <option value="">Choose…</option>
                  {choices.map((item) => (
                    <option key={String(item.id)} value={String(item.name)}>
                      {String(item.name)}
                    </option>
                  ))}
                </select>
              </label>
              <button
                type="submit"
                className="button button-small button-primary"
              >
                <Plus size={14} aria-hidden="true" /> Add result
              </button>
            </form>
          </div>
          <div
            className="daily-insight-card daily-matrix-result"
            aria-live="polite"
          >
            <h3>Ranking</h3>
            {!pairwise ? (
              <p className="muted">Add at least two choices and one result.</p>
            ) : (
              <>
                <p className="daily-winner">{pairwise.leader}</p>
                <ol className="daily-rank">
                  {[...pairwise.rows]
                    .sort((a, b) => a.rank - b.rank)
                    .map((row) => (
                      <li key={row.choice}>
                        <strong>{row.choice}</strong> · {row.wins}W {row.losses}
                        L
                      </li>
                    ))}
                </ol>
                {pairwise.ties.length > 1 && (
                  <p className="muted">
                    Tied at the top: {pairwise.ties.join(", ")}. Add more
                    matchups to separate them.
                  </p>
                )}
              </>
            )}
          </div>
        </div>
      )}

      <p className="daily-privacy-note">
        Stored in this browser only. Nothing here is uploaded.
      </p>
      <p className="daily-message" role="status" aria-live="polite">
        {message}
      </p>
    </section>
  );
}
