"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  addOpening,
  addRoom,
  addWall,
  findRooms,
  formatArea,
  formatLength,
  length,
  moveCorner,
  moveWall,
  openingPose,
  project,
  snapPoint,
  wallCorners,
  type Floor,
  type Item,
  type Plan,
  type Point,
} from "@utilora/tool-registry/home/plan";
import { isHex, textureUrl } from "./catalog";

export type Tool = "select" | "wall" | "room" | "door" | "window" | "pan";
export type View = { x: number; y: number; scale: number };
type Drag =
  | { kind: "pan"; from: Point; view: View }
  | { kind: "wall"; id: string; from: Point }
  | { kind: "corner"; from: Point; wall: string }
  | { kind: "opening"; id: string }
  | { kind: "item"; id: string; from: Point }
  | { kind: "rotate"; id: string }
  | { kind: "resize"; id: string }
  | { kind: "room"; from: Point };

const WALL = 0.12;
const path = (o: Point[]) => `M${o.map((p) => p.join(" ")).join("L")}Z`;
const rad = (d: number) => (d * Math.PI) / 180;

export function PlanCanvas({
  plan,
  index,
  tool,
  grid,
  selected,
  view,
  onView,
  onSelect,
  onCommit,
}: {
  plan: Plan;
  index: number;
  tool: Tool;
  /** Metres. 0 turns snapping to the grid off. */
  grid: number;
  selected?: string;
  view: View;
  onView: (v: View) => void;
  /** Object id, or "room:<key>". */
  onSelect: (id?: string) => void;
  onCommit: (floor: Floor) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [size, setSize] = useState({ w: 800, h: 560 });
  const [draft, setDraft] = useState<Floor>();
  const [drag, setDrag] = useState<Drag>();
  const [start, setStart] = useState<Point>();
  const [hover, setHover] = useState<Point>();
  const touches = useRef(new Map<number, Point>());
  const saved = plan.floors[index]!;
  const floor = draft ?? saved;
  const rooms = useMemo(() => findRooms(floor), [floor]);
  const px = 1 / view.scale;
  const reach = Math.max(0.08, 12 * px);

  useEffect(() => {
    const el = svg.current!;
    const watch = new ResizeObserver(() =>
      setSize({ w: el.clientWidth || 1, h: el.clientHeight || 1 }),
    );
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  // A half-drawn wall belongs to its tool.
  useEffect(() => {
    setStart(undefined);
    setHover(undefined);
  }, [tool, index]);

  const zoom = (factor: number, at: Point) => {
    const scale = Math.min(400, Math.max(8, view.scale * factor));
    const k = view.scale / scale;
    onView({
      scale,
      x: at[0] - (at[0] - view.x) * k,
      y: at[1] - (at[1] - view.y) * k,
    });
  };
  const zoomRef = useRef(zoom);
  zoomRef.current = zoom;
  const point = (e: { clientX: number; clientY: number }): Point => {
    const box = svg.current!.getBoundingClientRect();
    return [
      view.x + (e.clientX - box.left) / view.scale,
      view.y + (e.clientY - box.top) / view.scale,
    ];
  };
  const pointRef = useRef(point);
  pointRef.current = point;
  useEffect(() => {
    const el = svg.current!;
    // Plain scrolling still moves the page. Ctrl, Cmd or a pinch zooms.
    const wheel = (e: WheelEvent) => {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault();
      zoomRef.current(Math.exp(-e.deltaY * 0.004), pointRef.current(e));
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  }, []);

  const snap = (p: Point, from?: Point, skip?: string[]) =>
    snapPoint(p, floor, { grid, reach, from, skip });
  const nearWall = (p: Point) => {
    let best: { id: string; at: number; distance: number } | undefined;
    for (const w of floor.walls) {
      const on = project(p, w.a, w.b);
      if (on.distance < (best?.distance ?? Math.max(0.3, 24 * px)))
        best = {
          id: w.id,
          at: on.t * length(w.a, w.b),
          distance: on.distance,
        };
    }
    return best;
  };
  const patch = (id: string, change: Partial<Item>): Floor => ({
    ...saved,
    items: saved.items.map((i) => (i.id === id ? { ...i, ...change } : i)),
  });

  const down = (e: React.PointerEvent) => {
    if (e.button > 1) return;
    svg.current!.focus({ preventScroll: true });
    svg.current!.setPointerCapture(e.pointerId);
    touches.current.set(e.pointerId, [e.clientX, e.clientY]);
    if (touches.current.size === 2) {
      // The second finger turns the gesture into pan and zoom.
      setDrag(undefined);
      setDraft(undefined);
      setStart(undefined);
      return;
    }
    const p = point(e);
    if (tool === "pan" || e.button === 1)
      return setDrag({ kind: "pan", from: [e.clientX, e.clientY], view });
    if (tool === "wall") {
      const q = snap(p, start);
      if (!start) return setStart(q);
      const next = addWall(saved, start, q, WALL);
      if (next !== saved) onCommit(next);
      const closes = saved.walls.some(
        (w) => length(w.a, q) < 0.01 || length(w.b, q) < 0.01,
      );
      return setStart(closes || next === saved ? undefined : q);
    }
    if (tool === "room") {
      const q = snap(p);
      setHover(q);
      return setDrag({ kind: "room", from: q });
    }
    if (tool === "door" || tool === "window") {
      const w = nearWall(p);
      if (!w) return;
      const next = addOpening(saved, w.id, w.at, tool);
      if (next !== saved) {
        onCommit(next);
        onSelect(next.openings.at(-1)?.id);
      }
      return;
    }
    const target = (e.target as Element).closest<SVGElement>("[data-part]");
    const id = target?.dataset.id;
    switch (target?.dataset.part) {
      case "rotate":
      case "resize":
        return setDrag({
          kind: target.dataset.part as "rotate" | "resize",
          id: id!,
        });
      case "corner": {
        const w = saved.walls.find((x) => x.id === id)!;
        return setDrag({
          kind: "corner",
          wall: w.id,
          from: target.dataset.end === "a" ? w.a : w.b,
        });
      }
      case "item":
        onSelect(id);
        return setDrag({ kind: "item", id: id!, from: p });
      case "opening":
        onSelect(id);
        return setDrag({ kind: "opening", id: id! });
      case "wall":
        onSelect(id);
        return setDrag({ kind: "wall", id: id!, from: p });
      default: {
        onSelect(id);
        // Empty space moves the page of paper.
        if (!id) setDrag({ kind: "pan", from: [e.clientX, e.clientY], view });
      }
    }
  };

  const move = (e: React.PointerEvent) => {
    const old = touches.current.get(e.pointerId);
    if (old) {
      if (touches.current.size === 2) {
        const other = [...touches.current].find(
          ([id]) => id !== e.pointerId,
        )![1];
        const now: Point = [e.clientX, e.clientY];
        const [before, after] = [length(old, other), length(now, other)];
        const k = before > 10 ? after / before : 1;
        const scale = Math.min(400, Math.max(8, view.scale * k));
        const box = svg.current!.getBoundingClientRect();
        const mid = (a: Point): Point => [
          (a[0] + other[0]) / 2 - box.left,
          (a[1] + other[1]) / 2 - box.top,
        ];
        const [m0, m1] = [mid(old), mid(now)];
        onView({
          scale,
          x: view.x + m0[0] / view.scale - m1[0] / scale,
          y: view.y + m0[1] / view.scale - m1[1] / scale,
        });
        touches.current.set(e.pointerId, now);
        return;
      }
      touches.current.set(e.pointerId, [e.clientX, e.clientY]);
    }
    const p = point(e);
    if (!drag) {
      if (tool === "wall") setHover(snap(p, start));
      else if (tool === "door" || tool === "window") setHover(p);
      return;
    }
    const g = (v: number) => (grid ? Math.round(v / grid) * grid : v);
    switch (drag.kind) {
      case "pan":
        return onView({
          ...drag.view,
          x: drag.view.x - (e.clientX - drag.from[0]) / view.scale,
          y: drag.view.y - (e.clientY - drag.from[1]) / view.scale,
        });
      case "room":
        return setHover(snap(p));
      case "wall": {
        const [dx, dy] = [g(p[0] - drag.from[0]), g(p[1] - drag.from[1])];
        return setDraft(
          dx || dy ? moveWall(saved, drag.id, dx, dy) : undefined,
        );
      }
      case "corner": {
        const others = saved.walls
          .filter(
            (w) =>
              length(w.a, drag.from) < 0.01 || length(w.b, drag.from) < 0.01,
          )
          .map((w) => w.id);
        return setDraft(
          moveCorner(saved, drag.from, snap(p, undefined, others)),
        );
      }
      case "opening": {
        const w = nearWall(p);
        if (!w) return;
        return setDraft({
          ...saved,
          openings: saved.openings.map((o) => {
            if (o.id !== drag.id) return o;
            const wall = saved.walls.find((x) => x.id === w.id)!;
            const len = length(wall.a, wall.b);
            if (len < o.w + 0.05) return o;
            return {
              ...o,
              wall: w.id,
              at: Math.min(len - o.w / 2, Math.max(o.w / 2, w.at)),
            };
          }),
        });
      }
      case "item": {
        const i = saved.items.find((x) => x.id === drag.id)!;
        const [dx, dy] = [p[0] - drag.from[0], p[1] - drag.from[1]];
        if (Math.hypot(dx, dy) < 3 * px) return;
        const step = grid ? Math.min(grid, 0.05) : 0.001;
        const s = (v: number) => Math.round(v / step) * step;
        return setDraft(patch(drag.id, { x: s(i.x + dx), y: s(i.y + dy) }));
      }
      case "rotate": {
        const i = saved.items.find((x) => x.id === drag.id)!;
        const a = (Math.atan2(p[1] - i.y, p[0] - i.x) * 180) / Math.PI + 90;
        const by = e.shiftKey ? 1 : 15;
        return setDraft(
          patch(drag.id, { rot: (Math.round(a / by) * by + 360) % 360 }),
        );
      }
      case "resize": {
        const i = saved.items.find((x) => x.id === drag.id)!;
        const [dx, dy] = [p[0] - i.x, p[1] - i.y];
        const [c, s] = [Math.cos(rad(i.rot)), Math.sin(rad(i.rot))];
        const cut = (v: number) =>
          Math.min(20, Math.max(0.05, Math.round(Math.abs(v) * 200) / 100));
        return setDraft(
          patch(drag.id, { w: cut(dx * c + dy * s), d: cut(dy * c - dx * s) }),
        );
      }
    }
  };
  const up = (e: React.PointerEvent) => {
    touches.current.delete(e.pointerId);
    if (drag?.kind === "room" && hover) {
      const [a, b] = [drag.from, hover];
      const [w, d] = [Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1])];
      if (w > 0.4 && d > 0.4)
        onCommit(
          addRoom(
            saved,
            [Math.min(a[0], b[0]), Math.min(a[1], b[1])],
            w - WALL,
            d - WALL,
            `Room ${rooms.length + 1}`,
            WALL,
          ),
        );
      setHover(undefined);
    } else if (draft && e.type === "pointerup") onCommit(draft);
    setDraft(undefined);
    setDrag(undefined);
  };

  const step = grid * view.scale >= 9 ? grid : 1;
  const major = view.scale > 14 ? 1 : 5;
  const at = drag?.kind === "room" ? drag.from : start;
  const ghost =
    hover && (tool === "door" || tool === "window")
      ? nearWall(hover)
      : undefined;
  const picked = floor.items.find((i) => i.id === selected);
  const pickedWall = floor.walls.find((w) => w.id === selected);
  const textures = [
    ...new Set(rooms.map((r) => r.label?.floor).filter((v) => v && !isHex(v))),
  ] as string[];
  const label = (v: number) => Math.min(v, 13 * px);

  return (
    <svg
      ref={svg}
      className={`pln-canvas is-${tool}${drag?.kind === "pan" ? " is-panning" : ""}`}
      viewBox={`${view.x} ${view.y} ${size.w * px} ${size.h * px}`}
      preserveAspectRatio="xMinYMin slice"
      tabIndex={0}
      role="application"
      aria-label="Floor plan drawing. Use the object list to select with the keyboard, then arrow keys to move, R to turn and Delete to remove."
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={up}
      onPointerCancel={up}
      onPointerLeave={() => !drag && setHover(undefined)}
      onDoubleClick={() => setStart(undefined)}
      onKeyDown={(e) => e.key === "Escape" && setStart(undefined)}
    >
      <defs>
        {[
          ["minor", step],
          ["major", major],
        ].map(([id, s]) => (
          <pattern
            key={id}
            id={`pln-${id}`}
            width={s}
            height={s}
            patternUnits="userSpaceOnUse"
          >
            <path
              d={`M${s} 0H0V${s}`}
              className={`pln-grid-${id}`}
              fill="none"
              strokeWidth={px}
            />
          </pattern>
        ))}
        {textures.map((id) => (
          <pattern
            key={id}
            id={`pln-t-${id}`}
            width="2"
            height="2"
            patternUnits="userSpaceOnUse"
          >
            <image href={textureUrl(id)} width="2" height="2" />
          </pattern>
        ))}
      </defs>
      {["minor", "major"].map((id) => (
        <rect
          key={id}
          x={view.x}
          y={view.y}
          width={size.w * px}
          height={size.h * px}
          fill={`url(#pln-${id})`}
        />
      ))}
      {rooms.map((r) => {
        const finish = r.label?.floor;
        return (
          <path
            key={r.key}
            data-part="room"
            data-id={`room:${r.key}`}
            d={path(r.inner)}
            className={`pln-room${selected === `room:${r.key}` ? " is-on" : ""}`}
            style={
              finish
                ? { fill: isHex(finish) ? finish : `url(#pln-t-${finish})` }
                : undefined
            }
          />
        );
      })}
      {floor.items.map((i) => (
        <g
          key={i.id}
          data-part="item"
          data-id={i.id}
          transform={`translate(${i.x} ${i.y}) rotate(${i.rot})`}
          className={`pln-item${selected === i.id ? " is-on" : ""}${i.up ? " is-up" : ""}`}
        >
          <rect
            x={-i.w / 2}
            y={-i.d / 2}
            width={i.w}
            height={i.d}
            rx={Math.min(0.05, i.w / 6, i.d / 6)}
            strokeWidth={1.5 * px}
          />
          {/* The thick edge is the back. */}
          <path
            d={`M${-i.w / 2} ${-i.d / 2}h${i.w}`}
            strokeWidth={Math.min(3 * px, i.d / 4)}
          />
          {i.w * view.scale > 46 && i.d * view.scale > 18 && (
            <text
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={label(0.16)}
              transform={i.rot > 90 && i.rot <= 270 ? "rotate(180)" : undefined}
            >
              {i.name.slice(0, Math.max(3, Math.floor((i.w * view.scale) / 7)))}
            </text>
          )}
        </g>
      ))}
      {floor.walls.map((w) => (
        <g
          key={w.id}
          data-part="wall"
          data-id={w.id}
          className={`pln-wall${selected === w.id ? " is-on" : ""}`}
        >
          <path
            className="pln-hit"
            d={`M${w.a.join(" ")}L${w.b.join(" ")}`}
            strokeWidth={Math.max(w.t, 16 * px)}
          />
          <path d={path(wallCorners(w))} />
        </g>
      ))}
      {floor.openings.map((o) => {
        const p = openingPose(floor, o);
        if (!p) return null;
        const half = o.w / 2;
        return (
          <g
            key={o.id}
            data-part="opening"
            data-id={o.id}
            transform={`translate(${p.x} ${p.y}) rotate(${p.angle})${o.flip ? " scale(1 -1)" : ""}`}
            className={`pln-opening${selected === o.id ? " is-on" : ""}`}
          >
            <rect
              x={-half}
              y={-Math.max(p.t, 16 * px) / 2}
              width={o.w}
              height={Math.max(p.t, 16 * px)}
              className="pln-hit-fill"
            />
            <rect
              x={-half}
              y={-p.t / 2 - px / 2}
              width={o.w}
              height={p.t + px}
              className="pln-gap"
            />
            <path
              d={
                o.kind === "window"
                  ? `M${-half} 0h${o.w}M${-half} ${-p.t / 2}v${p.t}M${half} ${-p.t / 2}v${p.t}`
                  : `M${-half} 0v${o.w}A${o.w} ${o.w} 0 0 0 ${half} 0`
              }
              strokeWidth={2 * px}
            />
          </g>
        );
      })}
      <g className="pln-labels">
        {rooms.map((r) => (
          <g key={r.key} transform={`translate(${r.center[0]} ${r.center[1]})`}>
            <text textAnchor="middle" fontSize={label(0.24)} fontWeight={600}>
              {r.label?.name || "Room"}
            </text>
            <text
              textAnchor="middle"
              y={label(0.24) * 1.2}
              fontSize={label(0.2)}
            >
              {formatArea(r.area, plan.units)}
            </text>
          </g>
        ))}
        {floor.walls.map((w) => {
          const len = length(w.a, w.b);
          if (len * view.scale < 60) return null;
          let a =
            (Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]) * 180) / Math.PI;
          if (a > 90 || a <= -90) a += 180;
          return (
            <text
              key={w.id}
              className="pln-size"
              textAnchor="middle"
              fontSize={11 * px}
              transform={`translate(${(w.a[0] + w.b[0]) / 2} ${(w.a[1] + w.b[1]) / 2}) rotate(${a}) translate(0 ${-w.t / 2 - 5 * px})`}
            >
              {formatLength(len, plan.units)}
            </text>
          );
        })}
      </g>
      {pickedWall &&
        tool === "select" &&
        (["a", "b"] as const).map((end) => (
          <circle
            key={end}
            data-part="corner"
            data-id={pickedWall.id}
            data-end={end}
            cx={pickedWall[end][0]}
            cy={pickedWall[end][1]}
            r={8 * px}
            strokeWidth={2 * px}
            className="pln-handle"
          />
        ))}
      {picked && tool === "select" && (
        <g
          transform={`translate(${picked.x} ${picked.y}) rotate(${picked.rot})`}
        >
          <path
            className="pln-stem"
            d={`M0 ${-picked.d / 2}v${-24 * px}`}
            strokeWidth={1.5 * px}
          />
          <circle
            data-part="rotate"
            data-id={picked.id}
            cy={-picked.d / 2 - 28 * px}
            r={8 * px}
            strokeWidth={2 * px}
            className="pln-handle is-rotate"
          />
          <rect
            data-part="resize"
            data-id={picked.id}
            x={picked.w / 2 - 7 * px}
            y={picked.d / 2 - 7 * px}
            width={14 * px}
            height={14 * px}
            rx={3 * px}
            strokeWidth={2 * px}
            className="pln-handle is-resize"
          />
        </g>
      )}
      {ghost &&
        (() => {
          const w = floor.walls.find((x) => x.id === ghost.id)!;
          const on = project(hover!, w.a, w.b).point;
          return (
            <circle
              cx={on[0]}
              cy={on[1]}
              r={tool === "door" ? 0.45 : 0.6}
              className="pln-ghost"
            />
          );
        })()}
      {tool === "wall" && hover && (
        <circle
          cx={hover[0]}
          cy={hover[1]}
          r={5 * px}
          className="pln-ghost is-dot"
        />
      )}
      {at && hover && (tool === "wall" || drag?.kind === "room") && (
        <g className="pln-preview">
          {tool === "wall" ? (
            <path
              d={`M${at.join(" ")}L${hover.join(" ")}`}
              strokeWidth={WALL}
            />
          ) : (
            <path
              d={`M${at.join(" ")}H${hover[0]}V${hover[1]}H${at[0]}Z`}
              strokeWidth={WALL}
            />
          )}
          <text
            x={hover[0] + 12 * px}
            y={hover[1] - 12 * px}
            fontSize={13 * px}
          >
            {tool === "wall"
              ? formatLength(length(at, hover), plan.units)
              : `${formatLength(Math.max(0, Math.abs(hover[0] - at[0]) - WALL), plan.units)} × ${formatLength(Math.max(0, Math.abs(hover[1] - at[1]) - WALL), plan.units)}`}
          </text>
        </g>
      )}
    </svg>
  );
}
