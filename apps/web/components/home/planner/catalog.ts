import type { HomeBrief } from "@utilora/tool-registry/home";
import {
  addOpening,
  addRoom,
  emptyFloor,
  planId,
  type Floor,
  type Item,
  type Plan,
} from "@utilora/tool-registry/home/plan";

/** Plain blocks for pieces without a model. Sizes are common starting points. */
export const BASICS: [
  name: string,
  w: number,
  d: number,
  h: number,
  color: string,
][] = [
  ["Double bed", 1.6, 2.05, 0.5, "#8fa3b5"],
  ["Single bed", 0.95, 2.05, 0.5, "#8fa3b5"],
  ["Sofa", 2.1, 0.9, 0.8, "#7f8c74"],
  ["Wardrobe", 1.5, 0.6, 2.1, "#a07b58"],
  ["Kitchen unit", 0.6, 0.6, 0.9, "#d9d2c4"],
  ["Fridge", 0.6, 0.65, 1.8, "#b9bec2"],
  ["Cooker", 0.6, 0.6, 0.9, "#4a4d52"],
  ["Sink unit", 0.8, 0.6, 0.9, "#c5cbcc"],
  ["Toilet", 0.38, 0.68, 0.8, "#f4f4f2"],
  ["Basin", 0.55, 0.45, 0.85, "#f4f4f2"],
  ["Shower", 0.9, 0.9, 2, "#bcd3d8"],
  ["Bath", 1.7, 0.75, 0.58, "#f4f4f2"],
  ["Washing machine", 0.6, 0.6, 0.85, "#e4e6e6"],
  ["Dining table", 1.6, 0.9, 0.75, "#9c7450"],
  ["Stairs", 0.9, 3.2, 2.7, "#b08a63"],
  ["Rug", 2, 1.4, 0.02, "#b5654a"],
];
export const basicItem = (
  [name, w, d, h, color]: (typeof BASICS)[number],
  x: number,
  y: number,
): Item => ({ id: planId(), name, x, y, rot: 0, w, d, h, color });

export function libraryItem(
  r: HomeBrief,
  x: number,
  y: number,
  ceiling: number,
): Item | undefined {
  if (!r.model || !r.size) return;
  const [w, d, h] = r.size;
  const up = /pendant|chandelier|ceiling/i.test(r.kind)
    ? Math.max(0, ceiling - h)
    : /sconce|frame|wall|mirror/i.test(r.kind)
      ? 1.3
      : 0;
  return {
    id: planId(),
    name: r.name.slice(0, 80),
    x,
    y,
    rot: 0,
    w,
    d,
    h,
    ...(up && { up }),
    color: r.colors[0] ?? "#c9c3b6",
    model: r.model.path,
    resource: `furniture/${r.id}`,
  };
}

/** A small example that shows rooms, openings and pieces working together. */
export function examplePlan(models: HomeBrief[] = []): Plan {
  let f: Floor = emptyFloor();
  f = addRoom(f, [0, 0], 4.6, 5.2, "Living room and kitchen");
  f = addRoom(f, [4.72, 0], 3.4, 3.1, "Bedroom");
  f = addRoom(f, [4.72, 3.22], 3.4, 1.98, "Bathroom");
  const wall = (x1: number, y1: number, x2: number, y2: number) =>
    f.walls.find((w) => {
      const near = (p: number[], x: number, y: number) =>
        Math.hypot(p[0]! - x, p[1]! - y) < 0.02;
      return (
        (near(w.a, x1, y1) && near(w.b, x2, y2)) ||
        (near(w.a, x2, y2) && near(w.b, x1, y1))
      );
    })!.id;
  f = addOpening(f, wall(0, 5.32, 0, 0), 4.4, "door");
  f = addOpening(f, wall(0, 0, 4.72, 0), 2.3, "window");
  f = addOpening(f, wall(4.72, 0, 8.24, 0), 1.7, "window");
  f = addOpening(f, wall(4.72, 0, 4.72, 5.32), 2.4, "door");
  f = addOpening(f, wall(4.72, 0, 4.72, 5.32), 4.4, "door");
  const put = (name: string, x: number, y: number, rot = 0, model?: string) => {
    // The plain block is the fallback until the model list has loaded.
    const r = model && models.find((m) => m.id.endsWith(model));
    const real = r && libraryItem(r, x, y, f.height);
    if (real) return f.items.push({ ...real, rot });
    if (BASICS.some((b) => b[0] === name))
      f.items.push({
        ...basicItem(
          BASICS.find((b) => b[0] === name)!,
          x,
          y,
        ),
        rot,
      });
  };
  f = { ...f, items: [] };
  put("Sofa", 2.2, 3.1, 180, "-sofa-02");
  put("Coffee table", 2.2, 1.9, 0, "-coffeetable-01");
  put("Plant", 4.2, 0.5, 0, "-potted-plant-01");
  put("Rug", 2.2, 2);
  put("Double bed", 7, 1.6, 90, "-gothicbed-01");
  put("Shower", 7.7, 4.75);
  put("Basin", 6.1, 3.6);
  put("Toilet", 6.7, 4.85, 180);
  for (const [i, name] of ["Sink unit", "Cooker", "Fridge"].entries())
    put(name, 1.2 + i * 0.72, 4.95, 180);
  return { version: 1, name: "Example flat", units: "metric", floors: [f] };
}
export const textureUrl = (id: string) => `/design/textures/${id}.webp`;
export const isHex = (v?: string): v is string =>
  /^#[0-9a-f]{6}$/i.test(v ?? "");
