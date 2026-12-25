import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { homeSpecs } from "../packages/calculator-engine/groups/home.ts";
import {
  homeCredit,
  isHomeIndexable,
  paletteDistance,
  parseHomeQuery,
  searchHome,
  type HomeBrief,
  type HomeResource,
} from "../packages/tool-registry/home/index.ts";
import { HOME_COLLECTIONS } from "../packages/tool-registry/home/collections.ts";
import {
  findHome,
  getHome,
  homeSearch,
} from "../packages/tool-registry/home/server.ts";
import { shardOf } from "../packages/tool-registry/design/index.ts";

const entry = (r: Partial<HomeBrief>): HomeBrief =>
  ({
    id: "a",
    category: "houses",
    type: "hosted",
    name: "House",
    kind: "House",
    styles: [],
    tags: [],
    author: "Ana",
    license: "CC0-1.0",
    colors: ["#ffffff"],
    ...r,
  }) as HomeBrief;
const list = [
  entry({
    id: "modern",
    name: "Modern house",
    styles: ["Modern"],
    bedrooms: 3,
  }),
  entry({ id: "plain", name: "Farm house", bedrooms: 2, floors: 2 }),
  entry({ id: "big", name: "Town house", floors: 2, areaM2: 260 }),
  entry({ id: "small", name: "Row house", floors: 2, areaM2: 150 }),
];

describe("home search", () => {
  it("reads rooms, floors and area out of a sentence", () => {
    expect(parseHomeQuery("modern three-bedroom house plans").bedrooms).toBe(3);
    const q = parseHomeQuery("two-story houses under 2,000 square feet");
    expect(q.floors).toBe(2);
    expect(q.maxAreaM2).toBeCloseTo(185.8, 1);
  });
  it("only returns entries whose recorded facts match", () => {
    expect(
      searchHome(list, "modern three-bedroom house").map((r) => r.id),
    ).toEqual(["modern"]);
    // "plain" has no recorded area, so it must not be claimed as a match.
    expect(
      searchHome(list, "two-story houses under 2,000 square feet").map(
        (r) => r.id,
      ),
    ).toEqual(["small"]);
  });
  it("orders palettes by closeness", () => {
    const green = ["#557755"];
    expect(paletteDistance(green, ["#5a7a58"])).toBeLessThan(
      paletteDistance(green, ["#aa3333"]),
    );
  });
  it("has unique collection addresses", () => {
    const slugs = HOME_COLLECTIONS.map((c) => c.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });
});

describe("home API", () => {
  const full = {
    ...list[0]!,
    source: "Test",
    sourceUrl: "https://example.com/a",
    facts: [],
  } as unknown as HomeResource;
  const read = async <T>(path: string) =>
    (path === "houses.json"
      ? list
      : path === `items/${shardOf("houses/modern")}.json`
        ? { "houses/modern": full }
        : {}) as T;
  it("filters and pages", async () => {
    const found = await findHome(
      homeSearch.parse({ category: "houses", limit: "1" }),
      read,
    );
    expect(found.total).toBe(4);
    expect(found.results).toHaveLength(1);
    expect(homeSearch.safeParse({ category: "secrets" }).success).toBe(false);
  });
  it("returns terms and credit, and refuses odd paths", async () => {
    const one = await getHome("houses", "modern", read);
    expect(one?.credit).toBe(homeCredit(full));
    expect(one?.terms).toBeTruthy();
    expect(await getHome("houses", "../summary", read)).toBeNull();
    expect(await getHome("other", "modern", read)).toBeNull();
    expect(await getHome("houses", "missing", read)).toBeNull();
  });
  it("keeps thin entries out of search engines", () => {
    expect(isHomeIndexable(full)).toBe(false);
  });
});

describe("home calculators", () => {
  it.each(homeSpecs.map((s) => [s.id, s] as const))(
    "%s returns finite numbers for its example",
    (_, spec) => {
      const out = JSON.stringify(spec.compute(spec.example as never));
      expect(out).not.toMatch(/null|NaN|Infinity/);
    },
  );
});

describe("home projects", () => {
  const store = new Map<string, string>();
  beforeEach(() => {
    store.clear();
    const localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    vi.stubGlobal("localStorage", localStorage);
    vi.stubGlobal("window", {
      localStorage,
      addEventListener() {},
      removeEventListener() {},
      dispatchEvent() {},
    });
  });
  afterEach(() => vi.unstubAllGlobals());
  it("rejects broken project files and adds up costs", async () => {
    const { readProject, totals } =
      await import("../apps/web/lib/home-projects.ts");
    expect(readProject(null)).toBeFalsy();
    expect(readProject({ id: 4 })).toBeFalsy();
    const p = readProject({
      id: "p1",
      name: "Kitchen",
      created: "2026-01-01",
      board: ["houses/modern", "<script>"],
      plans: [],
      budget: 100,
      currency: "USD",
      costs: [
        { id: "c", name: "Tap", group: "", estimate: 40, paid: 10 },
        { id: "d", name: "Tile", group: "", estimate: 25.5, paid: 0 },
      ],
      tasks: [{ id: "t", text: "Measure", due: "", done: true }],
      notes: "",
    })!;
    expect(p.board).toEqual(["houses/modern"]);
    expect(totals(p)).toMatchObject({ estimate: 65.5, paid: 10, done: 1 });
  });
});
