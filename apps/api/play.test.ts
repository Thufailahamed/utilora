import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app, type Bindings } from "./index";

let db: DatabaseSync;
let env: Bindings;
const operator = "local-test-operator";
function d1(database: DatabaseSync) {
  const prepare = (sql: string) => {
    const stmt = database.prepare(sql);
    const bind = (...values: (string | number | null)[]) => ({
      first: async () => stmt.get(...values) ?? null,
      run: async () => ({
        meta: { changes: Number(stmt.run(...values).changes) },
      }),
      all: async () => ({ results: stmt.all(...values) }),
      bind,
    });
    return bind();
  };
  return {
    prepare,
    batch: async (list: { run(): Promise<unknown> }[]) => {
      for (const s of list) await s.run();
    },
  } as unknown as D1Database;
}
function call(
  path: string,
  body?: unknown,
  extra: Record<string, string> = {},
) {
  return app.request(
    `/api/v1${path}`,
    {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...extra },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    env,
  );
}
const admin = { Authorization: `Bearer ${operator}` };
async function join(nickname = "Ada") {
  const r = await call("/play/players", { nickname });
  expect(r.status).toBe(201);
  const cookie = r.headers.get("set-cookie")!.split(";")[0]!;
  expect(r.headers.get("set-cookie")).toContain("HttpOnly");
  return {
    cookie: { Cookie: cookie },
    key: ((await r.json()) as { key: string }).key,
  };
}

beforeEach(() => {
  db = new DatabaseSync(":memory:");
  for (const f of [
    "0001_foundation.sql",
    "0002_accounting.sql",
    "0010_play.sql",
  ])
    db.exec(
      readFileSync(new URL(`./migrations/${f}`, import.meta.url), "utf8"),
    );
  env = { DB: d1(db), ADMIN_ACCESS_TOKEN: operator };
});
afterEach(() => {
  vi.useRealTimers();
  db.close();
});

describe("Play profiles", () => {
  it("stores only a key hash, syncs, signs back in and deletes", async () => {
    const { cookie, key } = await join();
    expect(
      JSON.stringify(db.prepare("SELECT * FROM play_players").all()),
    ).not.toContain(key);
    expect(
      (await call("/play/me", { data: { favorites: ["chess"] } }, cookie))
        .status,
    ).toBe(200);
    const again = await call("/play/session", { key });
    expect(await again.json()).toMatchObject({
      nickname: "Ada",
      data: { favorites: ["chess"] },
    });
    expect((await call("/play/session", { key: "x".repeat(43) })).status).toBe(
      401,
    );
    expect((await call("/play/me/delete", {}, cookie)).status).toBe(200);
    expect(await (await call("/play/me", undefined, cookie)).json()).toEqual({
      player: null,
    });
  });
  it("rejects bad names, oversized saves and non-JSON posts", async () => {
    expect((await call("/play/players", { nickname: "<b>" })).status).toBe(400);
    const { cookie } = await join();
    expect(
      (await call("/play/me", { data: { a: "x".repeat(100_001) } }, cookie))
        .status,
    ).toBe(400);
    expect(
      (
        await call(
          "/play/me",
          { public: false },
          { ...cookie, "Content-Type": "text/plain" },
        )
      ).status,
    ).toBe(400);
  });
});

describe("Play leaderboards", () => {
  it("times runs, keeps one score per run, flags and moderates", async () => {
    vi.useFakeTimers({ now: 1_800_000_000_000 });
    const { cookie } = await join();
    const run = async () =>
      (
        (await (await call("/play/runs", { slug: "2048" }, cookie)).json()) as {
          run: string;
        }
      ).run;
    const first = await run();
    expect(
      (await call("/play/scores", { run: first, score: 100 }, cookie)).status,
    ).toBe(409);
    vi.advanceTimersByTime(60_000);
    await call("/play/scores", { run: first, score: 100 }, cookie);
    await call("/play/scores", { run: first, score: 90 }, cookie);
    const board = async () => (await call("/play/leaderboards/2048")).json();
    expect(await board()).toEqual({
      verified: false,
      entries: [{ nickname: "Ada", score: 100 }],
    });
    const second = await run();
    vi.advanceTimersByTime(6_000);
    await call("/play/scores", { run: second, score: 90_000_000 }, cookie);
    expect(((await board()) as { entries: unknown[] }).entries).toEqual([
      { nickname: "Ada", score: 100 },
    ]);
    expect(
      (await call(`/admin/play/scores/${first}`, { action: "remove" }, admin))
        .status,
    ).toBe(200);
    expect(((await board()) as { entries: unknown[] }).entries).toEqual([]);
  });
});

describe("Play operations", () => {
  it("needs the operator token", async () => {
    expect((await call("/admin/play")).status).toBe(401);
  });
  it("counts anonymously, shows popular games only with data, and applies overrides", async () => {
    const popular = async () => (await call("/play/popular")).json();
    for (let i = 0; i < 4; i++)
      await call("/play/events", {
        slug: "chess",
        type: "starts",
        device: "phone",
      });
    expect(await popular()).toEqual({ entries: [] });
    await call("/play/events", {
      slug: "chess",
      type: "starts",
      device: "phone",
    });
    expect(await popular()).toEqual({
      entries: [{ slug: "chess", starts: 5 }],
    });
    await call("/play/reports", { slug: "chess", reason: "broken" });
    await call(
      "/admin/play/overrides",
      { slug: "chess", hidden: true, featured: false },
      admin,
    );
    await call("/admin/play/announcement", { text: "Hello" }, admin);
    expect(await (await call("/play/config")).json()).toEqual({
      hidden: ["chess"],
      featured: [],
      announcement: "Hello",
    });
    await call(
      "/admin/play/candidates",
      {
        repo: "a/b",
        license: "MIT",
        stars: 1,
        commit: "0".repeat(40),
        status: "license_review",
        report: {},
      },
      admin,
    );
    await call(
      "/admin/play/candidates/status",
      { repo: "a/b", status: "rejected" },
      admin,
    );
    const overview = (await (
      await call("/admin/play", undefined, admin)
    ).json()) as Record<string, unknown[]>;
    expect(overview.reports).toHaveLength(1);
    expect(overview.candidates).toMatchObject([
      { repo: "a/b", status: "rejected" },
    ]);
    expect(overview.totals).toMatchObject({ starts: 5 });
  });
});
