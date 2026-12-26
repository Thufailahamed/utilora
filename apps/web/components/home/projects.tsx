"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  homeCredit,
  homeHref,
  type HomeBrief,
} from "@utilora/tool-registry/home";
import {
  findRooms,
  formatArea,
  planSvg,
} from "@utilora/tool-registry/home/plan";
import { ConfirmDialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import {
  homeKey,
  loadHomeResource,
  readSaved,
  resolveHome,
  saveFile,
  toggleSaved,
} from "@/lib/home-browser";
import {
  addToBoard,
  createHomeProject,
  money,
  newId,
  readHomeProjects,
  readPlans,
  readProject,
  removeHomeProject,
  saveHomeProject,
  totals,
  type HomeProject,
  type StoredPlan,
} from "@/lib/home-projects";
import { HomeArt } from "./art";

const CURRENCIES =
  "USD EUR GBP INR LKR AED AUD BRL CAD CHF CNY JPY KRW MXN MYR NGN NZD PHP PKR SAR SEK SGD THB TRY ZAR".split(
    " ",
  );
const slug = (v: string) =>
  v
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "") || "home-project";
const cell = (v: string | number) => {
  // A leading sign would run as a formula in a spreadsheet.
  const s = String(v).replace(/^([=+\-@\t\r])/, "'$1");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export function HomeProjects() {
  const { notify } = useToast();
  const [projects, setProjects] = useState<HomeProject[]>();
  const [open, setOpen] = useState<string>();
  const [name, setName] = useState("");
  const [saved, setSaved] = useState<HomeBrief[]>([]);
  const [removing, setRemoving] = useState(false);
  const refresh = useCallback(() => setProjects(readHomeProjects()), []);
  useEffect(() => {
    const all = readHomeProjects();
    setProjects(all);
    const wanted = new URLSearchParams(location.search).get("project");
    setOpen(all.find((p) => p.id === wanted)?.id ?? all[0]?.id);
    resolveHome(readSaved()).then(setSaved);
  }, []);
  if (!projects) return <p role="status">Loading…</p>;
  const project = projects.find((p) => p.id === open);
  const save = (next: HomeProject) => {
    if (!saveHomeProject(next))
      notify("Not saved: browser storage is full.", "error");
    refresh();
  };
  const restore = async (file?: File) => {
    if (!file) return;
    try {
      if (file.size > 2_000_000) throw Error();
      const next = readProject(JSON.parse(await file.text()));
      if (!next) throw Error();
      next.id = newId();
      delete next.workspaceId;
      save(next);
      setOpen(next.id);
    } catch {
      notify("This is not a home project file.", "error");
    }
  };
  return (
    <div className="hom-projects">
      <form
        className="hom-inline-form"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          const p = createHomeProject(name.trim().slice(0, 80));
          setName("");
          refresh();
          setOpen(p.id);
        }}
      >
        <label>
          New project
          <input
            value={name}
            maxLength={80}
            placeholder="Kitchen refresh"
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <button disabled={!name.trim()}>Create project</button>
        <label className="hom-file">
          <span>Open a project file</span>
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => {
              void restore(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </form>
      {projects.length > 1 && (
        <div className="grad-chips" role="group" aria-label="Projects">
          {projects.map((p) => (
            <button
              key={p.id}
              aria-pressed={p.id === open}
              onClick={() => setOpen(p.id)}
            >
              {p.name}
            </button>
          ))}
        </div>
      )}
      {project ? (
        <Project
          key={project.id}
          project={project}
          onSave={save}
          onDelete={() => setRemoving(true)}
        />
      ) : (
        <p className="grad-empty">
          No projects yet. Name one above, then add ideas, plans, costs and
          tasks.
        </p>
      )}
      <section aria-labelledby="hom-saved">
        <div className="grad-head">
          <h2 id="hom-saved">Saved ideas</h2>
          <Link href="/home">Browse the library</Link>
        </div>
        {saved.length ? (
          <ul className="grad-grid hom-small">
            {saved.map((r) => (
              <li key={homeKey(r)}>
                <Link href={homeHref(r)} prefetch={false}>
                  <HomeArt item={r} alt="" />
                  <span>{r.name}</span>
                </Link>
                <div className="hom-tile-actions">
                  {project && !project.board.includes(homeKey(r)) && (
                    <button
                      aria-label={`Add ${r.name} to ${project.name}`}
                      onClick={() => {
                        addToBoard(project.id, homeKey(r));
                        refresh();
                      }}
                    >
                      Add to board
                    </button>
                  )}
                  <button
                    aria-label={`Remove ${r.name} from saved ideas`}
                    onClick={() => {
                      toggleSaved(homeKey(r));
                      setSaved(saved.filter((x) => x !== r));
                    }}
                  >
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="dsn-note">
            Use the heart on any entry to keep it here.
          </p>
        )}
      </section>
      <ConfirmDialog
        open={removing}
        onClose={() => setRemoving(false)}
        title="Delete this project?"
        description={`"${project?.name}" and its budget, tasks and notes will be removed from this browser. This cannot be undone. Your floor plans stay.`}
        onConfirm={() => {
          removeHomeProject(project!.id);
          const rest = readHomeProjects();
          setProjects(rest);
          setOpen(rest[0]?.id);
          setRemoving(false);
        }}
      />
    </div>
  );
}

function Project({
  project: p,
  onSave,
  onDelete,
}: {
  project: HomeProject;
  onSave: (p: HomeProject) => void;
  onDelete: () => void;
}) {
  const { notify } = useToast();
  const [board, setBoard] = useState<HomeBrief[]>([]);
  const [plans, setPlans] = useState<StoredPlan[]>([]);
  const [cost, setCost] = useState({ name: "", group: "", estimate: "" });
  const [task, setTask] = useState({ text: "", due: "" });
  const [busy, setBusy] = useState(false);
  const keys = p.board.join();
  useEffect(() => {
    let live = true;
    resolveHome(keys ? keys.split(",") : []).then((r) => live && setBoard(r));
    return () => {
      live = false;
    };
  }, [keys]);
  const planKeys = p.plans.join();
  useEffect(() => {
    const wanted = planKeys.split(",");
    setPlans(readPlans().filter((x) => wanted.includes(x.id)));
  }, [planKeys]);
  const palette = useMemo(
    () => [...new Set(board.flatMap((r) => r.colors.slice(0, 2)))].slice(0, 12),
    [board],
  );
  const sum = totals(p);
  const left = p.budget - sum.estimate;
  const move = (key: string, by: number) => {
    const next = [...p.board];
    const at = next.indexOf(key);
    const to = at + by;
    if (to < 0 || to >= next.length) return;
    [next[at], next[to]] = [next[to]!, next[at]!];
    onSave({ ...p, board: next });
  };
  const report = async () => {
    setBusy(true);
    try {
      const full = await Promise.all(
        p.board.map((k) => loadHomeResource(k).catch(() => undefined)),
      );
      const text = [
        p.name,
        "",
        "BUDGET",
        `Budget: ${money(p.budget, p.currency)}`,
        `Estimated: ${money(sum.estimate, p.currency)}`,
        `Paid: ${money(sum.paid, p.currency)}`,
        ...p.costs.map(
          (c) =>
            `- ${c.name}${c.group ? ` (${c.group})` : ""}: ${money(c.estimate, p.currency)}, paid ${money(c.paid, p.currency)}`,
        ),
        "",
        "TASKS",
        ...(p.tasks.length
          ? p.tasks.map(
              (t) =>
                `[${t.done ? "x" : " "}] ${t.text}${t.due ? `, due ${t.due}` : ""}`,
            )
          : ["None"]),
        "",
        "PLANS",
        ...(plans.length
          ? plans.flatMap((x) => [
              x.plan.name,
              ...x.plan.floors.flatMap((f) =>
                findRooms(f).map(
                  (r) =>
                    `- ${f.name}, ${r.label?.name || "Room"}: ${formatArea(r.area, x.plan.units)}`,
                ),
              ),
            ])
          : ["None"]),
        "",
        "NOTES",
        p.notes || "None",
        "",
        "SAVED IDEAS AND CREDITS",
        ...full.flatMap((r) => (r ? [`- ${homeCredit(r)}`] : [])),
        "",
        "All costs are your own estimates. This report is not a quote or a construction document.",
      ].join("\n");
      const { textToPdf } = await import("@utilora/pdf-engine");
      const { bytes } = await textToPdf({ text, title: p.name });
      saveFile(
        new Blob([bytes as BlobPart], { type: "application/pdf" }),
        `${slug(p.name)}.pdf`,
      );
    } catch (error) {
      notify((error as Error).message || "The report failed.", "error");
    }
    setBusy(false);
  };
  const byDate = [...p.tasks].sort(
    (a, b) =>
      Number(a.done) - Number(b.done) ||
      (a.due || "9").localeCompare(b.due || "9"),
  );
  const today = new Date().toISOString().slice(0, 10);
  return (
    <article className="hom-project" aria-label={p.name}>
      <header>
        <label>
          <span className="sr-only">Project name</span>
          <input
            className="hom-title"
            defaultValue={p.name}
            maxLength={80}
            onBlur={(e) => {
              const v = e.target.value.trim();
              if (v && v !== p.name) onSave({ ...p, name: v });
              else e.target.value = p.name;
            }}
          />
        </label>
        <div className="grad-bar">
          <button disabled={busy} onClick={report}>
            {busy ? "Preparing…" : "Download report"}
          </button>
          <button
            onClick={() =>
              saveFile(
                new Blob(
                  [
                    [
                      "Item,Group,Estimate,Paid,Currency",
                      ...p.costs.map((c) =>
                        [c.name, c.group, c.estimate, c.paid, p.currency]
                          .map(cell)
                          .join(","),
                      ),
                    ].join("\n"),
                  ],
                  { type: "text/csv" },
                ),
                `${slug(p.name)}-costs.csv`,
              )
            }
          >
            Costs as CSV
          </button>
          <button
            onClick={() =>
              saveFile(
                new Blob([JSON.stringify(p, null, 2)], {
                  type: "application/json",
                }),
                `${slug(p.name)}.zappykit-home.json`,
              )
            }
          >
            Project file
          </button>
          <button onClick={onDelete}>Delete</button>
        </div>
      </header>

      <section aria-label="Mood board">
        <h3>Mood board</h3>
        {board.length ? (
          <>
            <ul className="hom-board">
              {board.map((r, i) => (
                <li key={homeKey(r)}>
                  <Link href={homeHref(r)} prefetch={false}>
                    <HomeArt item={r} alt={r.name} />
                  </Link>
                  <div>
                    <button
                      aria-label={`Move ${r.name} earlier`}
                      disabled={!i}
                      onClick={() => move(homeKey(r), -1)}
                    >
                      ←
                    </button>
                    <button
                      aria-label={`Move ${r.name} later`}
                      disabled={i === board.length - 1}
                      onClick={() => move(homeKey(r), 1)}
                    >
                      →
                    </button>
                    <button
                      aria-label={`Take ${r.name} off the board`}
                      onClick={() =>
                        onSave({
                          ...p,
                          board: p.board.filter((k) => k !== homeKey(r)),
                        })
                      }
                    >
                      Remove
                    </button>
                  </div>
                </li>
              ))}
            </ul>
            <ul className="hom-palette" aria-label="Board colours">
              {palette.map((c) => (
                <li key={c} style={{ background: c }} title={c}>
                  <span className="sr-only">{c}</span>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>
            Empty. Open any <Link href="/home/interiors">interior</Link>,{" "}
            <Link href="/home/furniture">piece</Link> or{" "}
            <Link href="/home/materials">material</Link> and choose Add to
            project.
          </p>
        )}
      </section>

      <section aria-label="Floor plans">
        <h3>Floor plans</h3>
        {plans.length > 0 && (
          <ul className="hom-plans">
            {plans.map((x) => (
              <li key={x.id}>
                <Link href={`/home/planner?plan=${x.id}`}>
                  <img
                    src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(planSvg(x.plan))}`}
                    alt={`Drawing of ${x.plan.name}`}
                  />
                  <span>{x.plan.name}</span>
                </Link>
                <button
                  onClick={() =>
                    onSave({ ...p, plans: p.plans.filter((k) => k !== x.id) })
                  }
                >
                  Unlink
                </button>
              </li>
            ))}
          </ul>
        )}
        <p>
          <Link href="/home/planner">Draw a plan</Link>, then choose Export, Add
          to a home project.
        </p>
      </section>

      <section aria-label="Budget">
        <h3>Budget</h3>
        <div className="hom-budget">
          <label>
            Total budget
            <input
              type="number"
              min={0}
              step="any"
              defaultValue={p.budget || ""}
              onBlur={(e) =>
                onSave({ ...p, budget: Math.max(0, Number(e.target.value)) })
              }
            />
          </label>
          <label>
            Currency
            <select
              value={p.currency}
              onChange={(e) => onSave({ ...p, currency: e.target.value })}
            >
              {CURRENCIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>
          <dl>
            <div>
              <dt>Estimated</dt>
              <dd>{money(sum.estimate, p.currency)}</dd>
            </div>
            <div>
              <dt>Paid</dt>
              <dd>{money(sum.paid, p.currency)}</dd>
            </div>
            {p.budget > 0 && (
              <div>
                <dt>{left < 0 ? "Over budget" : "Left"}</dt>
                <dd>{money(Math.abs(left), p.currency)}</dd>
              </div>
            )}
          </dl>
        </div>
        {p.costs.length > 0 && (
          <div
            className="hom-table"
            tabIndex={0}
            role="region"
            aria-label="Costs"
          >
            <table>
              <thead>
                <tr>
                  <th scope="col">Item</th>
                  <th scope="col">Group</th>
                  <th scope="col">Estimate</th>
                  <th scope="col">Paid</th>
                  <td />
                </tr>
              </thead>
              <tbody>
                {p.costs.map((c) => (
                  <tr key={c.id}>
                    <th scope="row">{c.name}</th>
                    <td>{c.group}</td>
                    <td>{money(c.estimate, p.currency)}</td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        step="any"
                        aria-label={`Paid for ${c.name}`}
                        defaultValue={c.paid || ""}
                        onBlur={(e) =>
                          onSave({
                            ...p,
                            costs: p.costs.map((x) =>
                              x.id === c.id
                                ? {
                                    ...x,
                                    paid: Math.max(0, Number(e.target.value)),
                                  }
                                : x,
                            ),
                          })
                        }
                      />
                    </td>
                    <td>
                      <button
                        aria-label={`Delete ${c.name}`}
                        onClick={() =>
                          onSave({
                            ...p,
                            costs: p.costs.filter((x) => x.id !== c.id),
                          })
                        }
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <form
          className="hom-inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            const estimate = Number(cost.estimate);
            if (!cost.name.trim() || !(estimate >= 0)) return;
            onSave({
              ...p,
              costs: [
                ...p.costs,
                {
                  id: newId(),
                  name: cost.name.trim(),
                  group: cost.group.trim(),
                  estimate,
                  paid: 0,
                },
              ],
            });
            setCost({ name: "", group: cost.group, estimate: "" });
          }}
        >
          <label>
            Item
            <input
              required
              value={cost.name}
              maxLength={120}
              placeholder="Worktop"
              onChange={(e) => setCost({ ...cost, name: e.target.value })}
            />
          </label>
          <label>
            Group
            <input
              value={cost.group}
              maxLength={60}
              placeholder="Materials"
              onChange={(e) => setCost({ ...cost, group: e.target.value })}
            />
          </label>
          <label>
            Estimate
            <input
              required
              type="number"
              min={0}
              step="any"
              value={cost.estimate}
              onChange={(e) => setCost({ ...cost, estimate: e.target.value })}
            />
          </label>
          <button>Add cost</button>
        </form>
        <p>
          Not sure what it costs? Use the{" "}
          <Link href="/home/calculators">home calculators</Link>.
        </p>
      </section>

      <section aria-label="Tasks">
        <h3>
          Tasks{" "}
          {p.tasks.length > 0 && (
            <small>
              {sum.done} of {p.tasks.length} done
            </small>
          )}
        </h3>
        <ul className="hom-tasks">
          {byDate.map((t) => (
            <li key={t.id} className={t.done ? "is-done" : ""}>
              <label>
                <input
                  type="checkbox"
                  checked={t.done}
                  onChange={() =>
                    onSave({
                      ...p,
                      tasks: p.tasks.map((x) =>
                        x.id === t.id ? { ...x, done: !x.done } : x,
                      ),
                    })
                  }
                />
                <span>{t.text}</span>
              </label>
              {t.due && (
                <small>
                  {!t.done && t.due < today ? "Late, " : ""}
                  <time dateTime={t.due}>
                    {new Date(`${t.due}T12:00`).toLocaleDateString("en", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </time>
                </small>
              )}
              <button
                aria-label={`Delete task ${t.text}`}
                onClick={() =>
                  onSave({ ...p, tasks: p.tasks.filter((x) => x.id !== t.id) })
                }
              >
                Delete
              </button>
            </li>
          ))}
        </ul>
        <form
          className="hom-inline-form"
          onSubmit={(e) => {
            e.preventDefault();
            if (!task.text.trim()) return;
            onSave({
              ...p,
              tasks: [
                ...p.tasks,
                {
                  id: newId(),
                  text: task.text.trim(),
                  due: task.due,
                  done: false,
                },
              ],
            });
            setTask({ text: "", due: "" });
          }}
        >
          <label>
            Task
            <input
              required
              value={task.text}
              maxLength={200}
              placeholder="Get three quotes"
              onChange={(e) => setTask({ ...task, text: e.target.value })}
            />
          </label>
          <label>
            Due
            <input
              type="date"
              value={task.due}
              onChange={(e) => setTask({ ...task, due: e.target.value })}
            />
          </label>
          <button>Add task</button>
        </form>
      </section>

      <section aria-label="Notes">
        <h3 id="hom-notes-label">Notes</h3>
        <textarea
          aria-labelledby="hom-notes-label"
          defaultValue={p.notes}
          rows={6}
          maxLength={20000}
          placeholder="Measurements, suppliers, decisions"
          onBlur={(e) => {
            if (e.target.value !== p.notes)
              onSave({ ...p, notes: e.target.value });
          }}
        />
      </section>
    </article>
  );
}
