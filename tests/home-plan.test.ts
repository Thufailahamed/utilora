import { describe, expect, it } from "vitest";
import {
  addOpening,
  addRoom,
  addWall,
  emptyFloor,
  emptyPlan,
  findRooms,
  formatLength,
  length,
  moveCorner,
  moveWall,
  nextRoomSpot,
  parseLength,
  planSvg,
  readPlan,
  removeThings,
  snapPoint,
  takeoff,
  wallBlocks,
  type Floor,
} from "../packages/tool-registry/home/plan.ts";

const box = (w = 4, d = 3) =>
  addRoom(emptyFloor(), [0, 0], w, d, "Living", 0.2);

describe("home floor plan", () => {
  it("measures the inside of a room", () => {
    const [room, ...rest] = findRooms(box());
    expect(rest).toHaveLength(0);
    expect(room!.area).toBeCloseTo(12, 6);
    expect(room!.perimeter).toBeCloseTo(14, 6);
    expect(room!.label?.name).toBe("Living");
  });
  it("shares a wall between neighbours and splits T-junctions", () => {
    let f = box(4, 3);
    f = addRoom(f, nextRoomSpot(f), 2, 3, "Hall", 0.2);
    expect(findRooms(f)).toHaveLength(2);
    // A wall that ends in the middle of two others divides the first room.
    f = addWall(box(4, 3), [2.1, 0], [2.1, 3.2], 0.2);
    const rooms = findRooms(f);
    expect(rooms).toHaveLength(2);
    expect(rooms.reduce((n, r) => n + r.area, 0)).toBeCloseTo(12 - 0.2 * 3, 6);
  });
  it("finds crossing walls and ignores open shapes", () => {
    let f: Floor = box(4, 4);
    f = addWall(
      addWall(f, [2.1, 0], [2.1, 4.2], 0.2),
      [0, 2.1],
      [4.2, 2.1],
      0.2,
    );
    expect(findRooms(f)).toHaveLength(4);
    const open = addWall(addWall(emptyFloor(), [0, 0], [3, 0]), [3, 0], [3, 3]);
    expect(findRooms(open)).toHaveLength(0);
  });
  it("labels an L-shaped room inside itself", () => {
    let f = emptyFloor();
    const c = [
      [0, 0],
      [6, 0],
      [6, 1],
      [1, 1],
      [1, 6],
      [0, 6],
    ] as [number, number][];
    c.forEach((p, i) => (f = addWall(f, p, c[(i + 1) % 6]!, 0.1)));
    const [r] = findRooms(f);
    const [x, y] = r!.center;
    expect(x < 1 || y < 1).toBe(true);
    expect(r!.area).toBeCloseTo(11 - 24 * 0.05 + 4 * 0.05 ** 2, 2);
  });
  it("keeps openings on their wall", () => {
    let f = box();
    const wall = f.walls[0]!;
    f = addOpening(f, wall.id, 0, "door");
    expect(f.openings[0]!.at).toBeCloseTo(0.45);
    const solid = wallBlocks(f, wall).reduce((n, b) => n + b.w * b.h, 0);
    expect(solid).toBeCloseTo(
      (length(wall.a, wall.b) + 0.2) * 2.7 - 0.9 * 2.1,
      6,
    );
    expect(takeoff(f).wallArea).toBeCloseTo(14 * 2.7 - 2 * 0.9 * 2.1, 6);
    expect(removeThings(f, wall.id).openings).toHaveLength(0);
  });
  it("moves corners and walls with their neighbours", () => {
    const f = moveCorner(box(), [4.2, 3.2], [5.2, 3.2]);
    expect(findRooms(f)[0]!.area).toBeGreaterThan(12);
    const g = box();
    expect(findRooms(moveWall(g, g.walls[1]!.id, 1, 0))[0]!.area).toBeCloseTo(
      15,
      6,
    );
  });
  it("snaps to corners, straight lines and the grid", () => {
    const f = box();
    expect(snapPoint([4.15, 0.05], f, { grid: 0.1, reach: 0.15 })).toEqual([
      4.2, 0,
    ]);
    expect(
      snapPoint([8.04, 7.96], emptyFloor(), { grid: 0.1, reach: 0.02 }),
    ).toEqual([8, 8]);
    expect(
      snapPoint([1.05, 5], emptyFloor(), {
        grid: 0.5,
        reach: 0.15,
        from: [1, 1],
      }),
    ).toEqual([1, 5]);
  });
  it("formats feet without rounding to twelve inches", () => {
    expect(formatLength(3.0479, "imperial")).toBe("10′ 0″");
    expect(formatLength(3.65, "metric")).toBe("3.65 m");
  });
  it("round-trips files and rejects hostile ones", () => {
    const plan = {
      ...emptyPlan("A"),
      floors: [addOpening(box(), box().walls[0]!.id, 1, "door")],
    };
    expect(readPlan(JSON.parse(JSON.stringify(plan)))).toEqual(plan);
    expect(() => readPlan({ version: 1, name: "x", floors: [] })).toThrow(
      "no floors",
    );
    expect(() =>
      readPlan({ ...plan, floors: [{ ...plan.floors[0], height: 1e9 }] }),
    ).toThrow("out of range");
    expect(() => readPlan(null)).toThrow();
    const item = {
      id: "a",
      name: "x",
      x: 0,
      y: 0,
      rot: 0,
      w: 1,
      d: 1,
      h: 1,
      color: "red",
      model: "https://evil.example/a.glb",
    };
    const read = readPlan({
      ...plan,
      floors: [{ ...plan.floors[0], items: [item] }],
    });
    expect(read.floors[0]!.items[0]).toMatchObject({ color: "#b9b4a8" });
    expect(read.floors[0]!.items[0]!.model).toBeUndefined();
  });
  it("escapes text in exported drawings", () => {
    const plan = { ...emptyPlan('<script>"x"'), floors: [box()] };
    const svg = planSvg(plan);
    expect(svg).not.toContain("<script>");
    expect(svg).toContain("12.0 m²");
  });

  it("does not stack walls that share a line", () => {
    let f = addRoom(emptyFloor(), [0, 0], 4, 5, "A");
    f = addRoom(f, [4.12, 0], 3, 3, "B");
    // The left side of B lies on the right side of A.
    expect(f.walls).toHaveLength(7);
    expect(findRooms(f)).toHaveLength(2);
    // A longer wall fills only the gap next to an existing one.
    const longer = addWall(f, [4.12, 0], [4.12, 8]);
    expect(longer.walls).toHaveLength(8);
    expect(longer.walls.at(-1)).toMatchObject({
      a: [4.12, 5.12],
      b: [4.12, 8],
    });
    expect(addWall(f, [1, 0], [3, 0])).toBe(f);
  });

  it("reads lengths in both unit systems", () => {
    expect(parseLength("350 cm", "metric")).toBeCloseTo(3.5);
    expect(parseLength("3,5", "metric")).toBeCloseTo(3.5);
    expect(parseLength("11' 6\"", "imperial")).toBeCloseTo(3.5052);
    expect(parseLength("11 ft 6 in", "metric")).toBeCloseTo(3.5052);
    expect(parseLength("wide", "metric")).toBeNaN();
  });
});
