"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import {
  Box,
  DoorOpen,
  Hand,
  Maximize,
  Minus,
  MousePointer2,
  PenLine,
  Plus,
  Redo2,
  Square,
  Undo2,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from "react";
import {
  addRoom,
  bounds,
  emptyFloor,
  emptyPlan,
  findRooms,
  formatArea,
  formatLength,
  length,
  LIMITS,
  moveCorner,
  moveWall,
  nextRoomSpot,
  parseLength,
  planId,
  readPlan,
  removeThings,
  takeoff,
  type Floor,
  type Item,
  type Plan,
  type Point,
  type Room,
} from "@utilora/tool-registry/home/plan";
import { searchHome, type HomeBrief } from "@utilora/tool-registry/home";
import { ConfirmDialog, Dialog } from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { loadHomeList, saveFile } from "@/lib/home-browser";
import {
  newId,
  readHomeProjects,
  readPlans,
  removePlan,
  saveHomeProject,
  savePlan,
  type HomeProject,
  type StoredPlan,
} from "@/lib/home-projects";
import { HomeArt } from "../art";
import { PlanCanvas, type Tool, type View } from "./canvas";
import {
  basicItem,
  BASICS,
  examplePlan,
  isHex,
  libraryItem,
  textureUrl,
} from "./catalog";
import { exportPlan } from "./export";
import type { SceneHandle } from "./scene";

const PlanScene = dynamic(() => import("./scene").then((m) => m.PlanScene), {
  ssr: false,
  loading: () => (
    <p className="pln-loading" role="status">
      Loading 3D view…
    </p>
  ),
});

/* --------------------------------------------------------------- History */
type History = { past: Plan[]; now: Plan; future: Plan[] };
type Step =
  | { type: "set"; plan: Plan }
  | { type: "open"; plan: Plan }
  | { type: "undo" }
  | { type: "redo" };
function step(h: History, a: Step): History {
  switch (a.type) {
    case "set":
      return a.plan === h.now
        ? h
        : { past: [...h.past, h.now].slice(-100), now: a.plan, future: [] };
    case "open":
      return { past: [], now: a.plan, future: [] };
    case "undo": {
      const now = h.past.at(-1);
      return now
        ? { past: h.past.slice(0, -1), now, future: [h.now, ...h.future] }
        : h;
    }
    case "redo": {
      const [now, ...future] = h.future;
      return now ? { past: [...h.past, h.now], now, future } : h;
    }
  }
}

/* ---------------------------------------------------------------- Fields */
function Size({
  label,
  value,
  units,
  min = 0.02,
  max = 20,
  onChange,
}: {
  label: string;
  value: number;
  units: Plan["units"];
  min?: number;
  max?: number;
  onChange: (v: number) => void;
}) {
  const shown =
    units === "metric" ? value.toFixed(2) : formatLength(value, units);
  const [text, setText] = useState(shown);
  const [bad, setBad] = useState(false);
  useEffect(() => {
    setText(shown);
    setBad(false);
  }, [shown]);
  const commit = () => {
    if (text === shown) return;
    const v = parseLength(text, units);
    if (!(v >= min && v <= max)) return setBad(true);
    setBad(false);
    onChange(v);
  };
  return (
    <label className="pln-field">
      <span>
        {label} {units === "metric" && <small>m</small>}
      </span>
      <input
        value={text}
        aria-invalid={bad || undefined}
        onChange={(e) => setText(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => e.key === "Enter" && commit()}
      />
      {bad && (
        <small role="alert">
          Enter {formatLength(min, units)} to {formatLength(max, units)}.
        </small>
      )}
    </label>
  );
}
const PAINTS = [
  ["White", "#f1eee8"],
  ["Clay", "#c98f72"],
  ["Sage", "#a3ad92"],
  ["Blue", "#8ba3b8"],
  ["Ink", "#33363d"],
  ["Sand", "#dcc9a6"],
] as const;
function Finish({
  label,
  value,
  materials,
  kinds,
  onChange,
}: {
  label: string;
  value?: string;
  materials: HomeBrief[];
  kinds: RegExp;
  onChange: (v?: string) => void;
}) {
  const [q, setQ] = useState("");
  const found = useMemo(
    () =>
      searchHome(
        materials.filter((m) => kinds.test(m.kind)),
        q,
      ),
    [materials, kinds, q],
  );
  const chosen = materials.find((m) => m.id === value);
  return (
    <fieldset className="pln-finish">
      <legend>{label}</legend>
      <div className="pln-paints">
        {PAINTS.map(([name, hex]) => (
          <button
            key={hex}
            aria-label={name}
            title={name}
            aria-pressed={value === hex}
            onClick={() => onChange(value === hex ? undefined : hex)}
          >
            <span style={{ background: hex }} />
          </button>
        ))}
        <label className="pln-color">
          <span className="sr-only">Other colour</span>
          <input
            type="color"
            value={isHex(value) ? value : "#d8d2c4"}
            onChange={(e) => onChange(e.target.value)}
          />
        </label>
      </div>
      <input
        type="search"
        value={q}
        aria-label={`Search materials for ${label.toLowerCase()}`}
        placeholder="Search oak, marble, brick"
        onChange={(e) => setQ(e.target.value)}
      />
      <div className="pln-swatches">
        {found.slice(0, 18).map((m) => (
          <button
            key={m.id}
            aria-label={m.name}
            title={m.name}
            aria-pressed={value === m.id}
            onClick={() => onChange(value === m.id ? undefined : m.id)}
          >
            <img src={textureUrl(m.id)} alt="" loading="lazy" />
          </button>
        ))}
      </div>
      {chosen && (
        <small>
          <Link href={`/home/materials/${chosen.id}`} target="_blank">
            {chosen.name}
          </Link>
          . One tile is drawn 2 m wide.
        </small>
      )}
    </fieldset>
  );
}

const TOOLS: [Tool, string, string, typeof Hand][] = [
  ["select", "Select", "V", MousePointer2],
  ["wall", "Wall", "W", PenLine],
  ["room", "Room", "M", Square],
  ["door", "Door", "D", DoorOpen],
  ["window", "Window", "N", Box],
  ["pan", "Pan", "H", Hand],
];
const HINT: Record<Tool, string> = {
  select: "Click an object to edit it. Drag empty space to move the view.",
  wall: "Click where the wall starts, then where it ends. Press Esc to stop.",
  room: "Drag a rectangle. The size shown is the inside of the room.",
  door: "Click a wall to add a door.",
  window: "Click a wall to add a window.",
  pan: "Drag to move the view. Pinch or hold Ctrl and scroll to zoom.",
};

export function Planner() {
  const { notify } = useToast();
  const [history, send] = useReducer(step, undefined, () => ({
    past: [],
    now: emptyPlan("My plan"),
    future: [],
  }));
  const plan = history.now;
  const [id, setId] = useState("");
  const [index, setIndex] = useState(0);
  const [tool, setTool] = useState<Tool>("select");
  const [selected, setSelected] = useState<string>();
  const [view, setView] = useState<View>({ x: -1, y: -1, scale: 60 });
  const [grid, setGrid] = useState(0.1);
  const [mode, setMode] = useState<"2d" | "orbit" | "walk">("2d");
  const [hour, setHour] = useState(14);
  const [lamps, setLamps] = useState(false);
  const [cutaway, setCutaway] = useState(true);
  const [panel, setPanel] = useState<"add" | "edit" | "rooms">("add");
  const [saved, setSaved] = useState<"" | "saved" | "failed">("");
  const [dialog, setDialog] = useState<"" | "plans" | "project">("");
  const [plans, setPlans] = useState<StoredPlan[]>([]);
  const [projects, setProjects] = useState<HomeProject[]>([]);
  const [removing, setRemoving] = useState<StoredPlan>();
  const [furniture, setFurniture] = useState<HomeBrief[]>([]);
  const [materials, setMaterials] = useState<HomeBrief[]>([]);
  const [q, setQ] = useState("");
  const [room, setRoom] = useState({ name: "Bedroom", w: 3.6, d: 3 });
  const [busy, setBusy] = useState("");
  const stage = useRef<HTMLDivElement>(null);
  const scene = useRef<SceneHandle>(null);
  const file = useRef<HTMLInputElement>(null);
  const floor = plan.floors[Math.min(index, plan.floors.length - 1)]!;
  const rooms = useMemo(() => findRooms(floor), [floor]);
  const sums = useMemo(() => takeoff(floor), [floor]);
  const { units } = plan;

  const fit = useCallback((f: Floor) => {
    const el = stage.current;
    if (!el) return;
    const b = bounds(f);
    const [w, h] = [el.clientWidth, el.clientHeight];
    const scale = Math.min(
      160,
      Math.max(8, Math.min(w / (b.w + 2), h / (b.h + 2))),
    );
    setView({
      scale,
      x: b.x + b.w / 2 - w / scale / 2,
      y: b.y + b.h / 2 - h / scale / 2,
    });
  }, []);
  const commit = useCallback(
    (next: Floor) =>
      send({
        type: "set",
        plan: {
          ...plan,
          floors: plan.floors.map((f, i) => (i === index ? next : f)),
        },
      }),
    [plan, index],
  );
  const open = useCallback(
    (next: Plan, key: string) => {
      send({ type: "open", plan: next });
      setId(key);
      setIndex(0);
      setSelected(undefined);
      setSaved("");
      history_.replace(key);
      requestAnimationFrame(() => fit(next.floors[0]!));
    },
    [fit],
  );

  // Open the plan from the address, or start with an empty one.
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const params = new URLSearchParams(location.search);
    const known = readPlans();
    const wanted = known.find((p) => p.id === params.get("plan"));
    const add = params.get("add");
    const chosen = wanted ?? (add ? known[0] : undefined);
    const base = chosen?.plan ?? emptyPlan("My plan");
    open(base, chosen?.id ?? newId());
    loadHomeList("furniture").then(
      (list) => {
        const models = list.filter((r) => r.model && r.size);
        setFurniture(models);
        const r = add && models.find((m) => m.id === add);
        if (!r) return;
        const f = base.floors[0]!;
        const b = bounds(f);
        const item = libraryItem(r, b.x + b.w / 2, b.y + b.h / 2, f.height);
        if (!item || f.items.length >= LIMITS.items) return;
        send({
          type: "set",
          plan: {
            ...base,
            floors: [
              { ...f, items: [...f.items, item] },
              ...base.floors.slice(1),
            ],
          },
        });
        setSelected(item.id);
        setPanel("edit");
      },
      () => {},
    );
    loadHomeList("materials").then(setMaterials, () => {});
  }, [open]);

  // Save shortly after the last change.
  const changed = history.past.length + history.future.length > 0;
  useEffect(() => {
    if (!id || !changed) return;
    setSaved("");
    const timer = setTimeout(
      () => setSaved(savePlan(id, plan) ? "saved" : "failed"),
      600,
    );
    return () => clearTimeout(timer);
  }, [plan, id, changed]);

  const item = floor.items.find((i) => i.id === selected);
  const wall = floor.walls.find((w) => w.id === selected);
  const opening = floor.openings.find((o) => o.id === selected);
  const picked: Room | undefined = selected?.startsWith("room:")
    ? rooms.find((r) => `room:${r.key}` === selected)
    : undefined;
  const select = (next?: string) => {
    setSelected(next);
    if (next) setPanel("edit");
  };
  const editItem = (change: Partial<Item>) =>
    commit({
      ...floor,
      items: floor.items.map((i) =>
        i.id === selected ? { ...i, ...change } : i,
      ),
    });
  const place = (i?: Item) => {
    if (!i) return;
    if (floor.items.length >= LIMITS.items)
      return notify(`A floor holds up to ${LIMITS.items} pieces.`, "error");
    commit({ ...floor, items: [...floor.items, i] });
    setTool("select");
    select(i.id);
  };
  const middle = (): Point => {
    const el = stage.current!;
    const jog = (floor.items.length % 5) * 0.15;
    const s = (v: number) => Math.round(v * 20) / 20;
    return [
      s(view.x + el.clientWidth / view.scale / 2 + jog),
      s(view.y + el.clientHeight / view.scale / 2 + jog),
    ];
  };
  const remove = () => {
    if (!selected || picked) return;
    commit(removeThings(floor, selected));
    setSelected(undefined);
  };
  const editRoom = (r: Room, change: { name?: string; floor?: string }) => {
    const label = r.label ?? {
      id: planId(),
      x: r.center[0],
      y: r.center[1],
      name: "Room",
    };
    const next = { ...label, ...change };
    if ("floor" in change && !change.floor) delete next.floor;
    commit({
      ...floor,
      labels: [...floor.labels.filter((l) => l.id !== label.id), next],
    });
  };
  const nudge = (dx: number, dy: number) => {
    if (item) editItem({ x: item.x + dx, y: item.y + dy });
    else if (wall) commit(moveWall(floor, wall.id, dx, dy));
    else if (opening)
      commit({
        ...floor,
        openings: floor.openings.map((o) =>
          o.id === opening.id
            ? { ...o, at: Math.max(0, o.at + (dx || dy)) }
            : o,
        ),
      });
    else setView((v) => ({ ...v, x: v.x + dx * 5, y: v.y + dy * 5 }));
  };
  const zoom = (k: number) => {
    const el = stage.current!;
    setView((v) => {
      const scale = Math.min(400, Math.max(8, v.scale * k));
      const half = [el.clientWidth / 2, el.clientHeight / 2] as const;
      return {
        scale,
        x: v.x + half[0] / v.scale - half[0] / scale,
        y: v.y + half[1] / v.scale - half[1] / scale,
      };
    });
  };
  const onKey = (e: React.KeyboardEvent) => {
    if ((e.target as Element).closest("input, select, textarea")) return;
    const key = e.key.toLowerCase();
    if ((e.ctrlKey || e.metaKey) && (key === "z" || key === "y")) {
      e.preventDefault();
      return send({ type: key === "y" || e.shiftKey ? "redo" : "undo" });
    }
    // Single keys only while the drawing has focus.
    if (e.ctrlKey || e.metaKey || e.altKey || mode !== "2d") return;
    if (!(e.target as Element).closest(".pln-canvas")) return;
    const by = e.shiftKey ? 0.5 : 0.05;
    const arrows: Record<string, Point> = {
      arrowleft: [-by, 0],
      arrowright: [by, 0],
      arrowup: [0, -by],
      arrowdown: [0, by],
    };
    if (arrows[key]) {
      e.preventDefault();
      nudge(...arrows[key]);
    } else if (key === "delete" || key === "backspace") {
      e.preventDefault();
      remove();
    } else if (key === "r" && item)
      editItem({ rot: (item.rot + (e.shiftKey ? 345 : 15)) % 360 });
    else if (key === "escape") {
      setTool("select");
      setSelected(undefined);
    } else if (key === "+" || key === "=") zoom(1.25);
    else if (key === "-") zoom(0.8);
    else {
      const t = TOOLS.find(([, , k]) => k.toLowerCase() === key);
      if (t) setTool(t[0]);
    }
  };
  const run = async (name: string, work: () => Promise<unknown> | unknown) => {
    setBusy(name);
    try {
      await work();
    } catch (error) {
      notify((error as Error).message || "The export failed.", "error");
    }
    setBusy("");
  };
  const matches = useMemo(() => searchHome(furniture, q), [furniture, q]);
  const names = useMemo(() => {
    let [doors, windows] = [0, 0];
    return [
      ...rooms.map((r) => [`room:${r.key}`, r.label?.name || "Room"]),
      ...floor.walls.map((w, i) => [
        w.id,
        `Wall ${i + 1}, ${formatLength(length(w.a, w.b), units)}`,
      ]),
      ...floor.openings.map((o) => [
        o.id,
        o.kind === "door" ? `Door ${++doors}` : `Window ${++windows}`,
      ]),
      ...floor.items.map((i) => [i.id, i.name]),
    ] as [string, string][];
  }, [rooms, floor, units]);
  const empty = plan.floors.every((f) => !f.walls.length && !f.items.length);

  return (
    <section className="pln" aria-label="Room planner" onKeyDown={onKey}>
      <div className="pln-top">
        <label className="pln-name">
          <span className="sr-only">Plan name</span>
          <input
            value={plan.name}
            maxLength={80}
            onChange={(e) =>
              send({ type: "set", plan: { ...plan, name: e.target.value } })
            }
          />
        </label>
        <p role="status">
          {saved === "saved"
            ? "Saved in this browser"
            : saved === "failed"
              ? "Not saved: browser storage is full. Export the project file."
              : ""}
        </p>
        <div role="group" aria-label="View" className="pln-modes">
          {(
            [
              ["2d", "2D"],
              ["orbit", "3D"],
              ["walk", "Walk"],
            ] as const
          ).map(([m, name]) => (
            <button
              key={m}
              aria-pressed={mode === m}
              onClick={() => setMode(m)}
            >
              {name}
            </button>
          ))}
        </div>
        <button
          onClick={() => {
            setPlans(readPlans());
            setDialog("plans");
          }}
        >
          Plans
        </button>
        <details className="pln-menu">
          <summary>{busy ? "Working…" : "Export"}</summary>
          <div>
            {(["pdf", "png", "svg", "json"] as const).map((f) => (
              <button
                key={f}
                disabled={Boolean(busy)}
                onClick={() => run(f, () => exportPlan(plan, index, f))}
              >
                {
                  {
                    pdf: "PDF, all floors",
                    png: "PNG picture",
                    svg: "SVG drawing",
                    json: "Project file",
                  }[f]
                }
              </button>
            ))}
            {mode !== "2d" && (
              <button
                onClick={() =>
                  run("3d", async () => {
                    const blob = await scene.current?.image();
                    if (!blob) throw Error("The 3D view is not ready.");
                    saveFile(blob, "plan-3d.png");
                  })
                }
              >
                3D view as PNG
              </button>
            )}
            <button
              onClick={() => {
                setProjects(readHomeProjects());
                setDialog("project");
              }}
            >
              Add to a home project
            </button>
          </div>
        </details>
      </div>

      <div className="pln-body">
        {mode === "2d" && (
          <div className="pln-tools" role="toolbar" aria-label="Drawing tools">
            {TOOLS.map(([t, name, key, Icon]) => (
              <button
                key={t}
                aria-pressed={tool === t}
                title={`${name} (${key})`}
                onClick={() => setTool(t)}
              >
                <Icon size={19} aria-hidden />
                <span>{name}</span>
              </button>
            ))}
            <hr />
            <button
              aria-label="Undo"
              title="Undo (Ctrl Z)"
              disabled={!history.past.length}
              onClick={() => send({ type: "undo" })}
            >
              <Undo2 size={19} aria-hidden />
            </button>
            <button
              aria-label="Redo"
              title="Redo (Ctrl Shift Z)"
              disabled={!history.future.length}
              onClick={() => send({ type: "redo" })}
            >
              <Redo2 size={19} aria-hidden />
            </button>
          </div>
        )}
        <div className="pln-stage" ref={stage}>
          {mode === "2d" ? (
            <>
              <PlanCanvas
                plan={plan}
                index={index}
                tool={tool}
                grid={grid}
                selected={selected}
                view={view}
                onView={setView}
                onSelect={select}
                onCommit={commit}
              />
              {empty && tool === "select" && (
                <div className="pln-start">
                  <h2>Start with one room</h2>
                  <p>
                    Draw it, type its size in the panel, or look at an example.
                  </p>
                  <button className="grad-cta" onClick={() => setTool("room")}>
                    Draw a room
                  </button>
                  <button
                    onClick={() => {
                      const example = examplePlan(furniture);
                      const key = newId();
                      savePlan(key, example);
                      open(example, key);
                    }}
                  >
                    Open the example
                  </button>
                </div>
              )}
              <p className="pln-hint">{HINT[tool]}</p>
              <div className="pln-zoom" role="group" aria-label="Zoom">
                <button aria-label="Zoom out" onClick={() => zoom(0.8)}>
                  <Minus size={18} aria-hidden />
                </button>
                <button aria-label="Fit plan" onClick={() => fit(floor)}>
                  <Maximize size={17} aria-hidden />
                </button>
                <button aria-label="Zoom in" onClick={() => zoom(1.25)}>
                  <Plus size={18} aria-hidden />
                </button>
              </div>
            </>
          ) : (
            <>
              <PlanScene
                ref={scene}
                plan={plan}
                index={index}
                mode={mode}
                hour={hour}
                lamps={lamps}
                cutaway={cutaway}
              />
              <div className="pln-light">
                <label>
                  Time {String(Math.floor(hour)).padStart(2, "0")}:
                  {hour % 1 ? "30" : "00"}
                  <input
                    type="range"
                    min={5}
                    max={21}
                    step={0.5}
                    value={hour}
                    onChange={(e) => setHour(Number(e.target.value))}
                  />
                </label>
                <button aria-pressed={lamps} onClick={() => setLamps(!lamps)}>
                  Lamps
                </button>
                {mode === "orbit" && (
                  <button
                    aria-pressed={cutaway}
                    onClick={() => setCutaway(!cutaway)}
                  >
                    Open walls
                  </button>
                )}
              </div>
            </>
          )}
        </div>

        <aside className="pln-side" aria-label="Plan settings">
          <div className="pln-floors">
            <label className="pln-field">
              <span>Floor</span>
              <select
                value={index}
                onChange={(e) => {
                  setIndex(Number(e.target.value));
                  setSelected(undefined);
                }}
              >
                {plan.floors.map((f, i) => (
                  <option key={f.id} value={i}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              disabled={plan.floors.length >= LIMITS.floors}
              onClick={() => {
                // The new floor starts with the outer shape of this one.
                const next = {
                  ...emptyFloor(`Floor ${plan.floors.length + 1}`),
                  height: floor.height,
                  walls: floor.walls.map((w) => ({ ...w, id: planId() })),
                };
                send({
                  type: "set",
                  plan: { ...plan, floors: [...plan.floors, next] },
                });
                setIndex(plan.floors.length);
                setSelected(undefined);
              }}
            >
              Add floor
            </button>
          </div>
          <div className="pln-tabs" role="group" aria-label="Panel">
            {(
              [
                ["add", "Add"],
                ["edit", "Edit"],
                ["rooms", "Rooms"],
              ] as const
            ).map(([p, name]) => (
              <button
                key={p}
                aria-pressed={panel === p}
                onClick={() => setPanel(p)}
              >
                {name}
              </button>
            ))}
          </div>

          {panel === "add" && (
            <div className="pln-panel">
              <h3>Room by size</h3>
              <form
                className="pln-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  const next = addRoom(
                    floor,
                    nextRoomSpot(floor),
                    room.w,
                    room.d,
                    room.name.trim() || "Room",
                  );
                  commit(next);
                  fit(next);
                  notify(`${room.name || "Room"} added.`);
                }}
              >
                <label className="pln-field is-wide">
                  <span>Name</span>
                  <input
                    value={room.name}
                    maxLength={60}
                    onChange={(e) => setRoom({ ...room, name: e.target.value })}
                  />
                </label>
                <Size
                  label="Width"
                  value={room.w}
                  units={units}
                  min={0.5}
                  max={50}
                  onChange={(w) => setRoom({ ...room, w })}
                />
                <Size
                  label="Depth"
                  value={room.d}
                  units={units}
                  min={0.5}
                  max={50}
                  onChange={(d) => setRoom({ ...room, d })}
                />
                <button className="is-wide">Add room</button>
              </form>
              <h3>Basic pieces</h3>
              <ul className="pln-basics">
                {BASICS.map((b) => (
                  <li key={b[0]}>
                    <button onClick={() => place(basicItem(b, ...middle()))}>
                      {b[0]}
                    </button>
                  </li>
                ))}
              </ul>
              <h3>3D furniture</h3>
              <input
                type="search"
                value={q}
                aria-label="Search 3D furniture"
                placeholder="Search chair, lamp, shelf"
                onChange={(e) => setQ(e.target.value)}
              />
              <ul className="pln-models">
                {matches.slice(0, 40).map((r) => (
                  <li key={r.id}>
                    <button
                      title={r.name}
                      onClick={() =>
                        place(libraryItem(r, ...middle(), floor.height))
                      }
                    >
                      <HomeArt item={r} alt="" />
                      <span>{r.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
              {furniture.length > 0 && (
                <small>
                  {matches.length} models, free of copyright, from{" "}
                  <Link href="/home/sources">Poly Haven</Link>.
                </small>
              )}
            </div>
          )}

          {panel === "edit" && (
            <div className="pln-panel">
              <label className="pln-field">
                <span>Object</span>
                <select
                  value={names.some(([k]) => k === selected) ? selected : ""}
                  onChange={(e) => setSelected(e.target.value || undefined)}
                >
                  <option value="">Nothing selected</option>
                  {names.map(([k, name]) => (
                    <option key={k} value={k}>
                      {name}
                    </option>
                  ))}
                </select>
              </label>
              {item && (
                <>
                  <label className="pln-field">
                    <span>Name</span>
                    <input
                      value={item.name}
                      maxLength={80}
                      onChange={(e) => editItem({ name: e.target.value })}
                    />
                  </label>
                  <div className="pln-row">
                    <Size
                      label="Width"
                      value={item.w}
                      units={units}
                      onChange={(w) => editItem({ w })}
                    />
                    <Size
                      label="Depth"
                      value={item.d}
                      units={units}
                      onChange={(d) => editItem({ d })}
                    />
                    <Size
                      label="Height"
                      value={item.h}
                      units={units}
                      max={10}
                      onChange={(h) => editItem({ h })}
                    />
                    <Size
                      label="Above floor"
                      value={item.up ?? 0}
                      units={units}
                      min={0}
                      max={8}
                      onChange={(up) => editItem({ up })}
                    />
                    <Size
                      label="Across"
                      value={item.x}
                      units={units}
                      min={-200}
                      max={200}
                      onChange={(x) => editItem({ x })}
                    />
                    <Size
                      label="Down"
                      value={item.y}
                      units={units}
                      min={-200}
                      max={200}
                      onChange={(y) => editItem({ y })}
                    />
                  </div>
                  <label className="pln-field">
                    <span>Turn {Math.round(item.rot)}°</span>
                    <input
                      type="range"
                      min={0}
                      max={355}
                      step={5}
                      value={item.rot}
                      onChange={(e) =>
                        editItem({ rot: Number(e.target.value) })
                      }
                    />
                  </label>
                  {!item.model && (
                    <label className="pln-field">
                      <span>Colour</span>
                      <input
                        type="color"
                        value={item.color}
                        onChange={(e) => editItem({ color: e.target.value })}
                      />
                    </label>
                  )}
                  <div className="pln-row">
                    <button
                      onClick={() =>
                        place({
                          ...item,
                          id: planId(),
                          x: item.x + 0.3,
                          y: item.y + 0.3,
                        })
                      }
                    >
                      Duplicate
                    </button>
                    <button onClick={remove}>Delete</button>
                  </div>
                  {item.resource && (
                    <small>
                      <Link href={`/home/${item.resource}`} target="_blank">
                        Model details and credit
                      </Link>
                    </small>
                  )}
                </>
              )}
              {wall && (
                <>
                  <div className="pln-row">
                    <Size
                      label="Length"
                      value={length(wall.a, wall.b)}
                      units={units}
                      min={0.1}
                      max={100}
                      onChange={(v) => {
                        const k = v / length(wall.a, wall.b);
                        commit(
                          moveCorner(floor, wall.b, [
                            wall.a[0] + (wall.b[0] - wall.a[0]) * k,
                            wall.a[1] + (wall.b[1] - wall.a[1]) * k,
                          ]),
                        );
                      }}
                    />
                    <Size
                      label="Thickness"
                      value={wall.t}
                      units={units}
                      min={0.03}
                      max={1}
                      onChange={(t) =>
                        commit({
                          ...floor,
                          walls: floor.walls.map((w) =>
                            w.id === wall.id ? { ...w, t } : w,
                          ),
                        })
                      }
                    />
                  </div>
                  <Finish
                    label="Wall finish"
                    value={wall.color}
                    materials={materials}
                    kinds={/brick|tile|plaster|wood|stone|concrete|siding/i}
                    onChange={(color) =>
                      commit({
                        ...floor,
                        walls: floor.walls.map((w) =>
                          w.id === wall.id ? { ...w, color } : w,
                        ),
                      })
                    }
                  />
                  <div className="pln-row">
                    <button
                      onClick={() =>
                        commit({
                          ...floor,
                          walls: floor.walls.map((w) => ({
                            ...w,
                            color: wall.color,
                          })),
                        })
                      }
                    >
                      Use on all walls
                    </button>
                    <button onClick={remove}>Delete</button>
                  </div>
                </>
              )}
              {opening && (
                <>
                  <div className="pln-row">
                    {(
                      [
                        ["Width", "w", 0.3, 10],
                        ["Height", "h", 0.3, 5],
                        ["Sill height", "sill", 0, 4],
                        ["From wall start", "at", 0, 100],
                      ] as const
                    ).map(([name, key, min, max]) => (
                      <Size
                        key={key}
                        label={name}
                        value={opening[key]}
                        units={units}
                        min={min}
                        max={max}
                        onChange={(v) =>
                          commit({
                            ...floor,
                            openings: floor.openings.map((o) =>
                              o.id === opening.id ? { ...o, [key]: v } : o,
                            ),
                          })
                        }
                      />
                    ))}
                  </div>
                  <div className="pln-row">
                    {opening.kind === "door" && (
                      <button
                        aria-pressed={Boolean(opening.flip)}
                        onClick={() =>
                          commit({
                            ...floor,
                            openings: floor.openings.map((o) =>
                              o.id === opening.id ? { ...o, flip: !o.flip } : o,
                            ),
                          })
                        }
                      >
                        Open the other way
                      </button>
                    )}
                    <button onClick={remove}>Delete</button>
                  </div>
                </>
              )}
              {picked && (
                <>
                  <label className="pln-field">
                    <span>Room name</span>
                    <input
                      value={picked.label?.name ?? ""}
                      maxLength={60}
                      placeholder="Room"
                      onChange={(e) =>
                        editRoom(picked, { name: e.target.value })
                      }
                    />
                  </label>
                  <p>
                    {formatArea(picked.area, units)} inside,{" "}
                    {formatLength(picked.perimeter, units)} around.
                  </p>
                  <Finish
                    label="Floor finish"
                    value={picked.label?.floor}
                    materials={materials}
                    kinds={/wood|tile|stone|carpet|concrete|paving/i}
                    onChange={(finish) => editRoom(picked, { floor: finish })}
                  />
                </>
              )}
              {!item && !wall && !opening && !picked && (
                <p>Select an object in the drawing or in the list above.</p>
              )}
            </div>
          )}

          {panel === "rooms" && (
            <div className="pln-panel">
              <label className="pln-field">
                <span>Units</span>
                <select
                  value={units}
                  onChange={(e) =>
                    send({
                      type: "set",
                      plan: { ...plan, units: e.target.value as Plan["units"] },
                    })
                  }
                >
                  <option value="metric">Metres</option>
                  <option value="imperial">Feet and inches</option>
                </select>
              </label>
              <label className="pln-field">
                <span>Snap to grid</span>
                <select
                  value={grid}
                  onChange={(e) => setGrid(Number(e.target.value))}
                >
                  <option value={0}>Off</option>
                  <option value={0.05}>5 cm</option>
                  <option value={0.1}>10 cm</option>
                  <option value={0.1524}>6 in</option>
                  <option value={0.3048}>1 ft</option>
                  <option value={0.5}>50 cm</option>
                </select>
              </label>
              <label className="pln-field">
                <span>Floor name</span>
                <input
                  value={floor.name}
                  maxLength={60}
                  onChange={(e) => commit({ ...floor, name: e.target.value })}
                />
              </label>
              <Size
                label="Ceiling height"
                value={floor.height}
                units={units}
                min={1.8}
                max={8}
                onChange={(height) => commit({ ...floor, height })}
              />
              {plan.floors.length > 1 && (
                <button
                  onClick={() => {
                    send({
                      type: "set",
                      plan: {
                        ...plan,
                        floors: plan.floors.filter((_, i) => i !== index),
                      },
                    });
                    setIndex(0);
                    setSelected(undefined);
                  }}
                >
                  Delete this floor
                </button>
              )}
              <h3>Measured from this floor</h3>
              <dl className="pln-sums">
                {rooms.map((r) => (
                  <div key={r.key}>
                    <dt>{r.label?.name || "Room"}</dt>
                    <dd>{formatArea(r.area, units)}</dd>
                  </div>
                ))}
                <div>
                  <dt>Total floor</dt>
                  <dd>{formatArea(sums.floorArea, units)}</dd>
                </div>
                <div>
                  <dt>Inside walls</dt>
                  <dd>{formatArea(sums.wallArea, units)}</dd>
                </div>
                <div>
                  <dt>Doors and windows</dt>
                  <dd>
                    {sums.doors} and {sums.windows}
                  </dd>
                </div>
              </dl>
              <small>
                Use these areas in the{" "}
                <Link href="/calculators/paint-coverage">paint</Link>,{" "}
                <Link href="/calculators/flooring">flooring</Link> and{" "}
                <Link href="/calculators/house-construction-cost">
                  build cost
                </Link>{" "}
                calculators.
              </small>
            </div>
          )}
        </aside>
      </div>

      <input
        ref={file}
        type="file"
        accept=".json,application/json"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          try {
            if (f.size > LIMITS.bytes) throw Error("This file is too large.");
            let raw: unknown;
            try {
              raw = JSON.parse(await f.text());
            } catch {
              throw Error("This is not a plan file.");
            }
            const next = readPlan(raw);
            const key = newId();
            savePlan(key, next);
            open(next, key);
            setDialog("");
          } catch (error) {
            notify((error as Error).message, "error");
          }
        }}
      />
      <Dialog
        open={dialog === "plans"}
        onClose={() => setDialog("")}
        title="Your plans"
        description="Kept in this browser. Export a project file to move a plan or back it up."
        footer={
          <>
            <button
              className="button button-secondary"
              onClick={() => file.current?.click()}
            >
              Open a project file
            </button>
            <button
              className="button button-primary"
              onClick={() => {
                open(emptyPlan("My plan"), newId());
                setDialog("");
              }}
            >
              New plan
            </button>
          </>
        }
      >
        {plans.length ? (
          <ul className="pln-plans">
            {plans.map((p) => (
              <li key={p.id}>
                <button
                  className="button button-secondary"
                  onClick={() => {
                    open(p.plan, p.id);
                    setDialog("");
                  }}
                >
                  {p.plan.name || "Untitled"}
                  {p.id === id ? " (open)" : ""}
                </button>
                <button
                  className="button button-ghost"
                  aria-label={`Delete ${p.plan.name}`}
                  onClick={() => setRemoving(p)}
                >
                  Delete
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>No saved plans yet.</p>
        )}
      </Dialog>
      <ConfirmDialog
        open={Boolean(removing)}
        onClose={() => setRemoving(undefined)}
        title="Delete this plan?"
        description={`"${removing?.plan.name}" will be removed from this browser. This cannot be undone.`}
        onConfirm={() => {
          removePlan(removing!.id);
          setPlans(readPlans());
          if (removing!.id === id) open(emptyPlan("My plan"), newId());
          setRemoving(undefined);
        }}
      />
      <Dialog
        open={dialog === "project"}
        onClose={() => setDialog("")}
        title="Add to a home project"
      >
        {projects.length ? (
          <ul className="hom-pick-project">
            {projects.map((p) => (
              <li key={p.id}>
                <button
                  className="button button-secondary"
                  onClick={() => {
                    const ok =
                      savePlan(id, plan) &&
                      saveHomeProject({
                        ...p,
                        plans: [...new Set([...p.plans, id])],
                      });
                    notify(
                      ok ? `Added to ${p.name}.` : "Browser storage is full.",
                      ok ? "success" : "error",
                    );
                    setDialog("");
                  }}
                >
                  {p.name}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p>
            You have no home projects yet.{" "}
            <Link href="/home/projects">Create one</Link>
          </p>
        )}
      </Dialog>
    </section>
  );
}

/** Keeps the open plan in the address, so a reload returns to it. */
const history_ = {
  replace(id: string) {
    const url = new URL(location.href);
    url.searchParams.delete("add");
    url.searchParams.set("plan", id);
    window.history.replaceState(window.history.state, "", url);
  },
};
