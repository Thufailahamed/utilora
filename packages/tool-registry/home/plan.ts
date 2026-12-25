// Floor plan model shared by the 2D editor, the 3D view and every export.
// All lengths are metres. x grows to the right and y grows down the page.

export type Point = [number, number];
export type Wall = {
  id: string;
  a: Point;
  b: Point;
  /** Thickness. */
  t: number;
  /** Hex colour or a library material id. */
  color?: string;
};
export type Opening = {
  id: string;
  wall: string;
  kind: "door" | "window";
  /** Distance from the wall's start to the centre of the opening. */
  at: number;
  w: number;
  h: number;
  sill: number;
  flip?: boolean;
};
export type Item = {
  id: string;
  name: string;
  x: number;
  y: number;
  /** Degrees, clockwise on the page. */
  rot: number;
  w: number;
  d: number;
  h: number;
  /** Height above the floor, for lamps and pictures. */
  up?: number;
  color: string;
  /** GLB path of a licensed library model. */
  model?: string;
  /** Library key, kept for credits. */
  resource?: string;
};
/** Name and floor finish, tied to whichever room contains the point. */
export type RoomLabel = {
  id: string;
  x: number;
  y: number;
  name: string;
  floor?: string;
};
export type Floor = {
  id: string;
  name: string;
  height: number;
  walls: Wall[];
  openings: Opening[];
  items: Item[];
  labels: RoomLabel[];
};
export type Plan = {
  version: 1;
  name: string;
  units: "metric" | "imperial";
  floors: Floor[];
};
export type Room = {
  key: string;
  /** Along wall centre lines. */
  outline: Point[];
  /** Inside faces of the walls. */
  inner: Point[];
  /** Net floor area in square metres. */
  area: number;
  perimeter: number;
  center: Point;
  label?: RoomLabel;
};

export const LIMITS = {
  floors: 6,
  walls: 400,
  openings: 300,
  items: 300,
  labels: 100,
  extent: 200,
  bytes: 2_000_000,
} as const;
const EPS = 1e-6;
const round = (v: number, step = 1e-4) => Math.round(v / step) * step;
export const planId = () => Math.random().toString(36).slice(2, 10);
export const length = (a: Point, b: Point) =>
  Math.hypot(b[0] - a[0], b[1] - a[1]);
export const emptyFloor = (name = "Ground floor"): Floor => ({
  id: planId(),
  name,
  height: 2.7,
  walls: [],
  openings: [],
  items: [],
  labels: [],
});
export const emptyPlan = (name = "Untitled plan"): Plan => ({
  version: 1,
  name,
  units: "metric",
  floors: [emptyFloor()],
});

/* ------------------------------------------------------------- Measures */
export const M_PER_FT = 0.3048;
export function formatLength(m: number, units: Plan["units"]) {
  if (units === "metric") return `${m.toFixed(2)} m`;
  let inches = Math.round(m / 0.0254);
  const feet = Math.floor(inches / 12);
  inches -= feet * 12;
  return `${feet}′ ${inches}″`;
}
export const formatArea = (m2: number, units: Plan["units"]) =>
  units === "metric"
    ? `${m2.toFixed(1)} m²`
    : `${(m2 / (M_PER_FT * M_PER_FT)).toFixed(0)} ft²`;

/** Reads "3.5", "350 cm", "11' 6\"" or "11 ft 6 in". Bare numbers use `units`. */
export function parseLength(raw: string, units: Plan["units"]) {
  const v = raw
    .trim()
    .toLowerCase()
    .replace(",", ".")
    .replace(/[′’]/g, "'")
    .replace(/[″”]|''/g, '"');
  const n = "(-?\\d+(?:\\.\\d+)?)";
  const whole = (p: string) => v.match(new RegExp(`^${p}$`));
  const simple = whole(`${n}\\s*(mm|cm|m)?`);
  if (simple && (simple[2] || units === "metric"))
    return Number(simple[1]) * { mm: 0.001, cm: 0.01, m: 1 }[simple[2] ?? "m"]!;
  const imperial = whole(
    `(?:${n}\\s*(?:'|ft|feet)?)?\\s*(?:${n}\\s*(?:"|in|inches))?`,
  );
  if (!imperial || (!imperial[1] && !imperial[2])) return NaN;
  return (
    Number(imperial[1] ?? 0) * M_PER_FT + Number(imperial[2] ?? 0) * 0.0254
  );
}

/* ------------------------------------------------------------- Snapping */
export function project(p: Point, a: Point, b: Point) {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
  const len2 = dx * dx + dy * dy;
  const t = len2 ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / len2 : 0;
  const k = Math.max(0, Math.min(1, t));
  const point: Point = [a[0] + dx * k, a[1] + dy * k];
  return { point, t: k, distance: length(p, point) };
}
/** Corner first, then wall, then straight lines from `from`, then the grid. */
export function snapPoint(
  p: Point,
  floor: Floor,
  options: { grid: number; reach: number; from?: Point; skip?: string[] },
): Point {
  const walls = floor.walls.filter((w) => !options.skip?.includes(w.id));
  let best: Point | undefined;
  let near = options.reach;
  for (const w of walls)
    for (const end of [w.a, w.b])
      if (length(p, end) < near) {
        near = length(p, end);
        best = end;
      }
  if (best) return [...best];
  const g = (v: number) =>
    options.grid
      ? round(Math.round(v / options.grid) * options.grid)
      : round(v, 0.001);
  let q: Point = [g(p[0]), g(p[1])];
  if (options.from) {
    const f = options.from;
    if (Math.abs(p[0] - f[0]) < options.reach) q = [f[0], q[1]];
    else if (Math.abs(p[1] - f[1]) < options.reach) q = [q[0], f[1]];
  }
  for (const w of walls) {
    const on = project(q, w.a, w.b);
    if (on.distance < options.reach / 2)
      return [round(on.point[0]), round(on.point[1])];
  }
  return q;
}

/* ----------------------------------------------------------------- Rooms */
const key = (p: Point) =>
  `${Math.round(p[0] * 1000)},${Math.round(p[1] * 1000)}`;
export const signedArea = (o: Point[]) =>
  o.reduce((n, p, i) => {
    const q = o[(i + 1) % o.length]!;
    return n + p[0] * q[1] - q[0] * p[1];
  }, 0) / 2;
export function contains(outline: Point[], [x, y]: Point) {
  let inside = false;
  for (let i = 0, j = outline.length - 1; i < outline.length; j = i++) {
    const [xi, yi] = outline[i]!;
    const [xj, yj] = outline[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi)
      inside = !inside;
  }
  return inside;
}
/** Cuts walls where they touch or cross, so rooms close at T-junctions. */
function segments(walls: Wall[]) {
  const out: { a: Point; b: Point; t: number }[] = [];
  for (const w of walls) {
    const len = length(w.a, w.b);
    if (len < 0.01) continue;
    const cuts = new Set([0, 1]);
    for (const o of walls) {
      if (o === w) continue;
      for (const end of [o.a, o.b]) {
        const on = project(end, w.a, w.b);
        if (on.distance < 0.02) cuts.add(on.t);
      }
      const d1: Point = [w.b[0] - w.a[0], w.b[1] - w.a[1]];
      const d2: Point = [o.b[0] - o.a[0], o.b[1] - o.a[1]];
      const den = d1[0] * d2[1] - d1[1] * d2[0];
      if (Math.abs(den) < EPS) continue;
      const e: Point = [o.a[0] - w.a[0], o.a[1] - w.a[1]];
      const s = (e[0] * d2[1] - e[1] * d2[0]) / den;
      const u = (e[0] * d1[1] - e[1] * d1[0]) / den;
      if (s > 0 && s < 1 && u > 0 && u < 1) cuts.add(s);
    }
    const at = [...cuts].sort((x, y) => x - y);
    for (let i = 1; i < at.length; i++) {
      const point = (k: number): Point => [
        w.a[0] + (w.b[0] - w.a[0]) * k,
        w.a[1] + (w.b[1] - w.a[1]) * k,
      ];
      const [a, b] = [point(at[i - 1]!), point(at[i]!)];
      if (length(a, b) > 0.03) out.push({ a, b, t: w.t });
    }
  }
  return out;
}
/** Moves every side inwards by its own distance. */
function inset(outline: Point[], by: number[]): Point[] {
  const n = outline.length;
  const lines = outline.map((p, i) => {
    const q = outline[(i + 1) % n]!;
    const len = length(p, q) || 1;
    // Outlines run so that the inside is on this normal's side.
    const [nx, ny] = [-(q[1] - p[1]) / len, (q[0] - p[0]) / len];
    const d = by[i]!;
    return {
      p: [p[0] + nx * d, p[1] + ny * d] as Point,
      d: [(q[0] - p[0]) / len, (q[1] - p[1]) / len] as Point,
    };
  });
  return lines.map((l, i) => {
    const k = lines[(i + n - 1) % n]!;
    const den = k.d[0] * l.d[1] - k.d[1] * l.d[0];
    if (Math.abs(den) < 1e-4) return l.p;
    const s = ((l.p[0] - k.p[0]) * l.d[1] - (l.p[1] - k.p[1]) * l.d[0]) / den;
    return [k.p[0] + k.d[0] * s, k.p[1] + k.d[1] * s];
  });
}
/** A point that is inside even when the shape is an L or a U. */
function middle(o: Point[]): Point {
  const a = signedArea(o);
  let [x, y] = [0, 0];
  o.forEach((p, i) => {
    const q = o[(i + 1) % o.length]!;
    const c = p[0] * q[1] - q[0] * p[1];
    x += (p[0] + q[0]) * c;
    y += (p[1] + q[1]) * c;
  });
  const c: Point = [x / (6 * a), y / (6 * a)];
  if (contains(o, c)) return c;
  let best: { p: Point; w: number } | undefined;
  const ys = o.map((p) => p[1]);
  const [lo, hi] = [Math.min(...ys), Math.max(...ys)];
  for (let i = 1; i < 12; i++) {
    const at = lo + ((hi - lo) * i) / 12;
    const xs = o
      .flatMap((p, j) => {
        const q = o[(j + 1) % o.length]!;
        return p[1] > at !== q[1] > at
          ? [p[0] + ((at - p[1]) / (q[1] - p[1])) * (q[0] - p[0])]
          : [];
      })
      .sort((m, n) => m - n);
    for (let j = 0; j + 1 < xs.length; j += 2) {
      const w = xs[j + 1]! - xs[j]!;
      if (!best || w > best.w) best = { p: [(xs[j]! + xs[j + 1]!) / 2, at], w };
    }
  }
  return best?.p ?? c;
}
/** Closed areas between walls, found by walking the wall graph. */
export function findRooms(floor: Floor): Room[] {
  type Edge = { from: string; to: string; t: number; used: boolean };
  const points = new Map<string, Point>();
  const out = new Map<string, Edge[]>();
  const known = new Set<string>();
  for (const s of segments(floor.walls)) {
    const [ka, kb] = [key(s.a), key(s.b)];
    if (ka === kb || known.has(`${ka}|${kb}`)) continue;
    known.add(`${ka}|${kb}`).add(`${kb}|${ka}`);
    if (!points.has(ka)) points.set(ka, s.a);
    if (!points.has(kb)) points.set(kb, s.b);
    out.set(ka, [
      ...(out.get(ka) ?? []),
      { from: ka, to: kb, t: s.t, used: false },
    ]);
    out.set(kb, [
      ...(out.get(kb) ?? []),
      { from: kb, to: ka, t: s.t, used: false },
    ]);
  }
  const angle = (from: string, to: string) => {
    const [a, b] = [points.get(from)!, points.get(to)!];
    return Math.atan2(b[1] - a[1], b[0] - a[0]);
  };
  const rooms: Room[] = [];
  for (const start of [...out.values()].flat()) {
    if (start.used) continue;
    const loop: Edge[] = [];
    let edge = start;
    while (!edge.used) {
      edge.used = true;
      loop.push(edge);
      const back = angle(edge.to, edge.from);
      // Next wall anticlockwise from the way we came keeps the room on one side.
      let next: Edge | undefined;
      let turn = Infinity;
      for (const e of out.get(edge.to)!) {
        let by = back - angle(e.from, e.to);
        while (by <= EPS) by += Math.PI * 2;
        if (by < turn) {
          turn = by;
          next = e;
        }
      }
      edge = next!;
    }
    const outline = loop.map((e) => points.get(e.from)!);
    if (outline.length < 3 || signedArea(outline) < 0.05) continue;
    const inner = inset(
      outline,
      loop.map((e) => e.t / 2),
    );
    const area = signedArea(inner);
    if (area < 0.05) continue;
    rooms.push({
      key: loop
        .map((e) => e.from)
        .sort()
        .join(";"),
      outline,
      inner,
      area,
      perimeter: inner.reduce(
        (n, p, i) => n + length(p, inner[(i + 1) % inner.length]!),
        0,
      ),
      center: middle(inner),
    });
  }
  // A label belongs to the smallest room around it.
  const sorted = [...rooms].sort((a, b) => a.area - b.area);
  for (const label of floor.labels) {
    const room = sorted.find(
      (r) => !r.label && contains(r.outline, [label.x, label.y]),
    );
    if (room) room.label = label;
  }
  return rooms;
}

/* --------------------------------------------------------------- Editing */
const same = (a: Point, b: Point) => length(a, b) < 0.005;
/** Adds a wall. Stretches that already have a wall are left out. */
export function addWall(floor: Floor, a: Point, b: Point, t = 0.12): Floor {
  const len = length(a, b);
  if (len < 0.05) return floor;
  let free: [number, number][] = [[0, 1]];
  for (const w of floor.walls) {
    const [p, q] = [project(w.a, a, b), project(w.b, a, b)];
    // Same line: each wall's ends sit on the line of the other one.
    const line = (e: Point) =>
      Math.abs((b[0] - a[0]) * (e[1] - a[1]) - (b[1] - a[1]) * (e[0] - a[0])) /
      len;
    if (line(w.a) > 0.02 || line(w.b) > 0.02) continue;
    const [lo, hi] = [Math.min(p.t, q.t), Math.max(p.t, q.t)];
    free = free.flatMap(([x, y]): [number, number][] =>
      hi <= x || lo >= y
        ? [[x, y]]
        : [
            [x, Math.min(y, lo)],
            [Math.max(x, hi), y],
          ],
    );
  }
  const at = (k: number): Point =>
    k === 0
      ? a
      : k === 1
        ? b
        : [round(a[0] + (b[0] - a[0]) * k), round(a[1] + (b[1] - a[1]) * k)];
  const added = free
    .filter(([x, y]) => (y - x) * len >= 0.05)
    .map(([x, y]) => ({ id: planId(), a: at(x), b: at(y), t }));
  if (!added.length || floor.walls.length + added.length > LIMITS.walls)
    return floor;
  return { ...floor, walls: [...floor.walls, ...added] };
}
/** Rectangle whose inside measures width by depth. */
export function addRoom(
  floor: Floor,
  at: Point,
  width: number,
  depth: number,
  name: string,
  t = 0.12,
): Floor {
  const [x, y] = at;
  const [w, d] = [width + t, depth + t];
  const c: Point[] = [
    [x, y],
    [x + w, y],
    [x + w, y + d],
    [x, y + d],
  ];
  let next = floor;
  c.forEach((p, i) => {
    next = addWall(next, p, c[(i + 1) % 4]!, t);
  });
  if (next.labels.length >= LIMITS.labels) return next;
  return {
    ...next,
    labels: [
      ...next.labels,
      { id: planId(), x: x + w / 2, y: y + d / 2, name },
    ],
  };
}
/** Free place to the right of everything drawn so far. */
export function nextRoomSpot(floor: Floor): Point {
  const box = bounds(floor);
  return floor.walls.length ? [box.x + box.w, box.y] : [0, 0];
}
/** Moves a corner together with every wall that meets there. */
export function moveCorner(floor: Floor, from: Point, to: Point): Floor {
  const walls = floor.walls.map((w) => ({
    ...w,
    a: same(w.a, from) ? to : w.a,
    b: same(w.b, from) ? to : w.b,
  }));
  return keepOpenings({ ...floor, walls });
}
export function moveWall(
  floor: Floor,
  id: string,
  dx: number,
  dy: number,
): Floor {
  const wall = floor.walls.find((w) => w.id === id);
  if (!wall) return floor;
  const shift = (p: Point): Point => [round(p[0] + dx), round(p[1] + dy)];
  const [a, b] = [wall.a, wall.b];
  return keepOpenings({
    ...floor,
    walls: floor.walls.map((w) => ({
      ...w,
      a: same(w.a, a) || same(w.a, b) ? shift(w.a) : w.a,
      b: same(w.b, a) || same(w.b, b) ? shift(w.b) : w.b,
    })),
  });
}
/** Openings stay inside their wall. Those that no longer fit are removed. */
export function keepOpenings(floor: Floor): Floor {
  const openings = floor.openings.flatMap((o) => {
    const w = floor.walls.find((x) => x.id === o.wall);
    if (!w) return [];
    const len = length(w.a, w.b);
    if (len < o.w + 0.05) return [];
    return [{ ...o, at: Math.min(len - o.w / 2, Math.max(o.w / 2, o.at)) }];
  });
  return { ...floor, openings };
}
export function addOpening(
  floor: Floor,
  wall: string,
  at: number,
  kind: Opening["kind"],
): Floor {
  if (floor.openings.length >= LIMITS.openings) return floor;
  const size =
    kind === "door"
      ? { w: 0.9, h: 2.1, sill: 0 }
      : { w: 1.2, h: 1.2, sill: 0.9 };
  const w = floor.walls.find((x) => x.id === wall);
  if (!w || length(w.a, w.b) < size.w + 0.05) return floor;
  return keepOpenings({
    ...floor,
    openings: [...floor.openings, { id: planId(), wall, kind, at, ...size }],
  });
}
export function removeThings(floor: Floor, id: string): Floor {
  return keepOpenings({
    ...floor,
    walls: floor.walls.filter((w) => w.id !== id),
    openings: floor.openings.filter((o) => o.id !== id),
    items: floor.items.filter((i) => i.id !== id),
    labels: floor.labels.filter((l) => l.id !== id),
  });
}

/* -------------------------------------------------------------- Geometry */
export function wallCorners(w: Wall): Point[] {
  const len = length(w.a, w.b) || 1;
  const [ux, uy] = [(w.b[0] - w.a[0]) / len, (w.b[1] - w.a[1]) / len];
  const h = w.t / 2;
  // Half a thickness of overlap closes the corners.
  const p = (e: Point, along: number, side: number): Point => [
    e[0] + ux * along - uy * side,
    e[1] + uy * along + ux * side,
  ];
  return [p(w.a, -h, -h), p(w.b, h, -h), p(w.b, h, h), p(w.a, -h, h)];
}
export function openingPose(floor: Floor, o: Opening) {
  const w = floor.walls.find((x) => x.id === o.wall);
  if (!w) return;
  const len = length(w.a, w.b) || 1;
  const k = o.at / len;
  return {
    x: w.a[0] + (w.b[0] - w.a[0]) * k,
    y: w.a[1] + (w.b[1] - w.a[1]) * k,
    angle: (Math.atan2(w.b[1] - w.a[1], w.b[0] - w.a[0]) * 180) / Math.PI,
    t: w.t,
  };
}
/** Solid blocks of a wall around its openings: along, up, length, height. */
export function wallBlocks(floor: Floor, w: Wall) {
  const len = length(w.a, w.b);
  const holes = floor.openings
    .filter((o) => o.wall === w.id)
    .sort((a, b) => a.at - b.at);
  const blocks: { x: number; y: number; w: number; h: number }[] = [];
  let x = -w.t / 2;
  for (const o of holes) {
    const [from, to] = [o.at - o.w / 2, o.at + o.w / 2];
    if (from > x) blocks.push({ x, y: 0, w: from - x, h: floor.height });
    const start = Math.max(x, from);
    if (to > start) {
      if (o.sill > 0)
        blocks.push({
          x: start,
          y: 0,
          w: to - start,
          h: Math.min(o.sill, floor.height),
        });
      const top = o.sill + o.h;
      if (top < floor.height)
        blocks.push({ x: start, y: top, w: to - start, h: floor.height - top });
    }
    x = Math.max(x, to);
  }
  if (len + w.t / 2 > x)
    blocks.push({ x, y: 0, w: len + w.t / 2 - x, h: floor.height });
  return blocks;
}
export function bounds(floor: Floor) {
  const xs: number[] = [];
  const ys: number[] = [];
  for (const w of floor.walls)
    for (const [x, y] of wallCorners(w)) {
      xs.push(x);
      ys.push(y);
    }
  for (const i of floor.items) {
    const r = Math.hypot(i.w, i.d) / 2;
    xs.push(i.x - r, i.x + r);
    ys.push(i.y - r, i.y + r);
  }
  if (!xs.length) return { x: 0, y: 0, w: 8, h: 6 };
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}
/** Quantities that the material calculators ask for. */
export function takeoff(floor: Floor) {
  const rooms = findRooms(floor);
  const holes = floor.openings.reduce((n, o) => n + o.w * o.h, 0);
  const inside = rooms.reduce((n, r) => n + r.perimeter * floor.height, 0);
  return {
    rooms,
    floorArea: rooms.reduce((n, r) => n + r.area, 0),
    wallLength: floor.walls.reduce((n, w) => n + length(w.a, w.b), 0),
    /** Inside faces. Each opening is taken off both sides. */
    wallArea: Math.max(0, inside - holes * 2),
    doors: floor.openings.filter((o) => o.kind === "door").length,
    windows: floor.openings.filter((o) => o.kind === "window").length,
  };
}

/* ------------------------------------------------------ Import and export */
const escape = (v: string) =>
  v
    .replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
    .replace(/[\u0000-\u0008\u000b-\u001f]/g, "");
const f = (v: number) => (Math.round(v * 1000) / 1000).toString();
/** Self-contained drawing at a true scale. One user unit is one metre. */
export function planSvg(
  plan: Plan,
  index = 0,
  options: { items?: boolean } = {},
) {
  const floor = plan.floors[index]!;
  const box = bounds(floor);
  const pad = 1.2;
  const [w, h] = [box.w + pad * 2, box.h + pad * 2 + 0.7];
  const path = (o: Point[]) =>
    `M${o.map((p) => `${f(p[0])} ${f(p[1])}`).join("L")}Z`;
  const rooms = findRooms(floor);
  const text = (x: number, y: number, s: number, v: string, more = "") =>
    `<text x="${f(x)}" y="${f(y)}" font-size="${s}" ${more}>${escape(v)}</text>`;
  const parts = [
    ...rooms.map((r) => `<path d="${path(r.inner)}" fill="#f4f3ef"/>`),
    ...(options.items === false ? [] : floor.items).map(
      (i) =>
        `<g transform="translate(${f(i.x)} ${f(i.y)}) rotate(${f(i.rot)})"><rect x="${f(-i.w / 2)}" y="${f(-i.d / 2)}" width="${f(i.w)}" height="${f(i.d)}" rx="0.04" fill="#fff" stroke="#77756f" stroke-width="0.02"/>${text(0, 0.05, 0.14, i.name.slice(0, 24), 'text-anchor="middle" fill="#55534e"')}</g>`,
    ),
    ...floor.walls.map(
      (x) => `<path d="${path(wallCorners(x))}" fill="#222"/>`,
    ),
    ...floor.openings.map((o) => {
      const p = openingPose(floor, o);
      if (!p) return "";
      const half = o.w / 2;
      const body =
        o.kind === "window"
          ? `<path d="M${f(-half)} 0H${f(half)}" stroke="#222" stroke-width="0.03"/>`
          : `<path d="M${f(-half)} 0V${f(o.w)}A${f(o.w)} ${f(o.w)} 0 0 0 ${f(half)} 0" fill="none" stroke="#222" stroke-width="0.02"/>`;
      return `<g transform="translate(${f(p.x)} ${f(p.y)}) rotate(${f(p.angle)})${o.flip ? " scale(1 -1)" : ""}"><rect x="${f(-half)}" y="${f(-p.t / 2 - 0.005)}" width="${f(o.w)}" height="${f(p.t + 0.01)}" fill="#fff"/>${body}</g>`;
    }),
    ...rooms.map(
      (r) =>
        text(
          r.center[0],
          r.center[1],
          0.24,
          r.label?.name || "Room",
          'text-anchor="middle" font-weight="600" fill="#111"',
        ) +
        text(
          r.center[0],
          r.center[1] + 0.28,
          0.19,
          formatArea(r.area, plan.units),
          'text-anchor="middle" fill="#444"',
        ),
    ),
    ...floor.walls.map((x) => {
      const len = length(x.a, x.b);
      if (len < 0.6) return "";
      let a = (Math.atan2(x.b[1] - x.a[1], x.b[0] - x.a[0]) * 180) / Math.PI;
      if (a > 90 || a <= -90) a += 180;
      return `<g transform="translate(${f((x.a[0] + x.b[0]) / 2)} ${f((x.a[1] + x.b[1]) / 2)}) rotate(${f(a)})">${text(0, -x.t / 2 - 0.07, 0.15, formatLength(len, plan.units), 'text-anchor="middle" fill="#444"')}</g>`;
    }),
    text(
      box.x,
      box.y + box.h + 0.85,
      0.26,
      `${plan.name}, ${floor.name}`,
      'font-weight="600" fill="#111"',
    ),
    text(
      box.x,
      box.y + box.h + 1.2,
      0.17,
      "Wall lengths are measured along centre lines. Planning sketch, not a construction drawing.",
      'fill="#555"',
    ),
  ];
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${f(w * 10)}mm" height="${f(h * 10)}mm" viewBox="${f(box.x - pad)} ${f(box.y - pad)} ${f(w)} ${f(h)}" font-family="system-ui, sans-serif"><title>${escape(plan.name)}</title><rect x="${f(box.x - pad)}" y="${f(box.y - pad)}" width="${f(w)}" height="${f(h)}" fill="#fff"/>${parts.join("")}</svg>`;
}

/** Reads an untrusted project file. Unknown fields are dropped. */
export function readPlan(raw: unknown): Plan {
  const bad = (why: string): never => {
    throw Error(`This is not a valid plan file: ${why}.`);
  };
  const obj = (v: unknown): Record<string, unknown> =>
    v && typeof v === "object" && !Array.isArray(v)
      ? (v as Record<string, unknown>)
      : bad("unexpected structure");
  const list = (v: unknown, max: number): unknown[] =>
    Array.isArray(v)
      ? v.length <= max
        ? v
        : bad("too many elements")
      : bad("a list is missing");
  const num = (v: unknown, lo: number, hi: number): number =>
    typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi
      ? v
      : bad("a measurement is out of range");
  const str = (v: unknown, max: number) =>
    typeof v === "string" ? v.slice(0, max) : bad("a name is missing");
  const id = (v: unknown) =>
    typeof v === "string" && /^[a-z0-9-]{1,40}$/i.test(v)
      ? v
      : bad("an id is invalid");
  const color = (v: unknown, or?: string) =>
    typeof v === "string" && /^#[0-9a-f]{6}$/i.test(v) ? v : or;
  const finish = (v: unknown) =>
    typeof v === "string" && /^(#[0-9a-f]{6}|[a-z0-9-]{1,120})$/i.test(v)
      ? v
      : undefined;
  const at = (v: unknown): Point => {
    const p = list(v, 2);
    return [
      num(p[0], -LIMITS.extent, LIMITS.extent),
      num(p[1], -LIMITS.extent, LIMITS.extent),
    ];
  };
  const e = LIMITS.extent;
  const p = obj(raw);
  if (p.version !== 1) bad("unknown version");
  const floors = list(p.floors, LIMITS.floors).map((v): Floor => {
    const x = obj(v);
    return keepOpenings({
      id: id(x.id),
      name: str(x.name, 60),
      height: num(x.height, 1.8, 8),
      walls: list(x.walls, LIMITS.walls).map((y) => {
        const w = obj(y);
        const c = finish(w.color);
        return {
          id: id(w.id),
          a: at(w.a),
          b: at(w.b),
          t: num(w.t, 0.03, 1),
          ...(c && { color: c }),
        };
      }),
      openings: list(x.openings, LIMITS.openings).map((y) => {
        const o = obj(y);
        return {
          id: id(o.id),
          wall: id(o.wall),
          kind: o.kind === "window" ? "window" : "door",
          at: num(o.at, 0, e * 3),
          w: num(o.w, 0.2, 10),
          h: num(o.h, 0.2, 8),
          sill: num(o.sill, 0, 6),
          ...(o.flip === true && { flip: true }),
        };
      }),
      items: list(x.items, LIMITS.items).map((y) => {
        const i = obj(y);
        const model =
          typeof i.model === "string" &&
          /^\/home-library\/models\/[a-z0-9-]+\.glb$/.test(i.model)
            ? i.model
            : undefined;
        const resource =
          typeof i.resource === "string" &&
          /^furniture\/[a-z0-9-]+$/.test(i.resource)
            ? i.resource
            : undefined;
        return {
          id: id(i.id),
          name: str(i.name, 80),
          x: num(i.x, -e, e),
          y: num(i.y, -e, e),
          rot: num(i.rot, -3600, 3600),
          w: num(i.w, 0.02, 20),
          d: num(i.d, 0.02, 20),
          h: num(i.h, 0.01, 10),
          ...(typeof i.up === "number" && i.up > 0 && { up: num(i.up, 0, 8) }),
          color: color(i.color, "#b9b4a8")!,
          ...(model && { model }),
          ...(resource && { resource }),
        };
      }),
      labels: list(x.labels, LIMITS.labels).map((y) => {
        const l = obj(y);
        const floor = finish(l.floor);
        return {
          id: id(l.id),
          x: num(l.x, -e, e),
          y: num(l.y, -e, e),
          name: str(l.name, 60),
          ...(floor && { floor }),
        };
      }),
    });
  });
  if (!floors.length) bad("it has no floors");
  return {
    version: 1,
    name: str(p.name, 80),
    units: p.units === "imperial" ? "imperial" : "metric",
    floors,
  };
}
