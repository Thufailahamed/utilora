import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { app, type Bindings } from "./index";
import { xmlRows } from "./tech/admin";
import { runTech } from "./tech/jobs";

let db: DatabaseSync;
let env: Bindings;
const DAY = 86_400_000;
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
      const out = [];
      for (const s of list) out.push(await s.run());
      return out;
    },
  } as unknown as D1Database;
}
const operator = { Authorization: "Bearer tech-test-operator" };
const call = (
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
) =>
  app.request(
    `/api/v1${path}`,
    {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    env,
  );
const json = async <T = Record<string, never>>(
  path: string,
  headers?: Record<string, string>,
) => (await (await call(path, undefined, headers)).json()) as T;
const admin = (path: string, body?: unknown) =>
  call(`/admin/tech${path}`, body, operator);
async function join(nickname = "Ada") {
  const r = await call("/deals/member/join", { nickname });
  expect(r.status).toBe(201);
  return { Cookie: r.headers.get("set-cookie")!.split(";")[0]! };
}
const shop = (more = {}) => ({
  id: "example-shop",
  name: "Example Shop",
  url: "https://shop.example.com",
  permission: "approved",
  note: "Written permission on file for this test.",
  affiliate: false,
  enabled: true,
  ...more,
});
const csv = (
  price = 499.99,
  url = "https://shop.example.com/a",
  product = "test-phone",
) => `product,country,currency,price,url\n${product},US,USD,${price},${url}`;
const load = (text: string, format = "csv") =>
  admin("/offers", { merchant: "example-shop", format, text });
type Page = {
  offers: { price_minor: number; merchant: string }[];
  overrides: { value: unknown }[];
  posts: unknown[];
  community: boolean;
};

beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON");
  const root = new URL("./migrations/", import.meta.url);
  for (const f of readdirSync(root)
    .filter((f) => f.endsWith(".sql"))
    .sort())
    db.exec(readFileSync(new URL(f, root), "utf8"));
  env = { DB: d1(db), ADMIN_ACCESS_TOKEN: "tech-test-operator" };
  vi.stubGlobal(
    "fetch",
    async () => new Response("test-phone smartphones\ntest-lens lenses"),
  );
});
afterEach(() => {
  vi.unstubAllGlobals();
  db.close();
});

describe("offers", () => {
  it("needs a permission before a shop can be shown", async () => {
    expect(
      (await admin("/merchants", shop({ permission: "needs_approval" })))
        .status,
    ).toBe(409);
    expect(
      (
        await admin(
          "/merchants",
          shop({ permission: "needs_approval", enabled: false }),
        )
      ).status,
    ).toBe(200);
    expect((await load(csv())).status).toBe(409);
  });
  it("imports known products and explains every refused row", async () => {
    await admin("/merchants", shop());
    const r = await load(
      `${csv()}\nnot-here,US,USD,5,https://shop.example.com/b\ntest-lens,US,USD,5,https://evil.example.net/b\ntest-lens,US,USD,-1,https://shop.example.com/b`,
    );
    const out = (await r.json()) as { accepted: number; problems: string[] };
    expect(out.accepted).toBe(1);
    expect(out.problems).toHaveLength(3);
    const page = await json<Page>("/tech/products/test-phone");
    expect(page.offers).toMatchObject([
      { price_minor: 49999, merchant: "Example Shop" },
    ]);
  });
  it("hides old offers, disabled shops and paid links that are switched off", async () => {
    const count = async () =>
      (await json<Page>("/tech/products/test-phone")).offers.length;
    await admin("/merchants", shop());
    await load(csv());
    expect(await count()).toBe(1);
    await admin("/merchants", shop({ affiliate: true }));
    expect(await count()).toBe(0);
    await admin("/settings", { flags: { community: false, affiliate: true } });
    expect(await count()).toBe(1);
    await admin("/merchants", shop({ enabled: false }));
    expect(await count()).toBe(0);
    await admin("/merchants", shop());
    db.exec("UPDATE tech_offers SET expires=1");
    expect(await count()).toBe(0);
  });
  it("calls a price a drop only after 14 recorded days", async () => {
    await admin("/merchants", shop());
    await load(csv(400));
    const today = Math.floor(Date.now() / DAY);
    const drops = async () =>
      (
        await json<{ offers: { usual_minor: number }[] }>(
          "/tech/offers?country=US&drops=1",
        )
      ).offers;
    const add = db.prepare(
      "INSERT INTO tech_prices(product,country,condition,day,price_minor,currency,merchant_id) VALUES ('test-phone','US','new',?,50000,'USD','example-shop')",
    );
    for (let i = 1; i <= 13; i++) add.run(today - i);
    expect(await drops()).toHaveLength(0);
    add.run(today - 14);
    expect(await drops()).toMatchObject([{ usual_minor: 50000 }]);
  });
  it("reads flat XML and refuses declarations", () => {
    expect(
      xmlRows(
        "<x><offer><product>a</product><url><![CDATA[https://a.b/?c=1&d=2]]></url></offer></x>",
      ),
    ).toEqual([{ product: "a", url: "https://a.b/?c=1&d=2" }]);
    expect(() =>
      xmlRows('<!DOCTYPE x [<!ENTITY a "b">]><offer></offer>'),
    ).toThrow();
  });
});

describe("profiles", () => {
  const alert = {
    product: "test-phone",
    name: "Test phone",
    country: "US",
    currency: "USD",
    target: 45000,
  };
  it("needs a profile and keeps each one apart", async () => {
    expect((await call("/tech/member/")).status).toBeGreaterThanOrEqual(400);
    expect(
      (
        await call("/tech/member/library", {
          kind: "saved",
          ref: "a",
          name: "A",
        })
      ).status,
    ).toBe(401);
    const [a, b] = [await join("Ada"), await join("Grace")];
    expect(
      (
        await call(
          "/tech/member/library",
          { kind: "saved", ref: "test-phone", name: "Test phone" },
          a,
        )
      ).status,
    ).toBe(201);
    expect(
      (await json<{ library: unknown[] }>("/tech/member/export", a)).library,
    ).toHaveLength(1);
    expect(
      (await json<{ library: unknown[] }>("/tech/member/export", b)).library,
    ).toHaveLength(0);
    await call("/tech/member/erase", {}, a);
    expect(
      (await json<{ library: unknown[] }>("/tech/member/export", a)).library,
    ).toHaveLength(0);
  });
  it("fires an alert once, in the same country, at the wanted price", async () => {
    const me = await join();
    await call("/tech/member/alerts", alert, me);
    await admin("/merchants", shop());
    await load(csv(460));
    expect(await runTech(env)).toBe(0);
    await load(csv(449));
    expect(await runTech(env)).toBe(1);
    expect(await runTech(env)).toBe(0);
    expect(
      await json<{ alerts: object[] }>("/tech/member/export", me),
    ).toMatchObject({ alerts: [{ fired_minor: 44900 }] });
  });
});

describe("contributions", () => {
  it("shares a build and lets only its owner remove it", async () => {
    const [a, b] = [await join("Ada"), await join("Grace")];
    const r = await call(
      "/tech/builds",
      { title: "Mine", parts: { cpu: [{ slug: "test-cpu" }] } },
      a,
    );
    const { id } = (await r.json()) as { id: string };
    await call("/tech/member/builds/remove", { id }, b);
    expect((await call(`/tech/builds/${id}`)).status).toBe(200);
    await call("/tech/member/builds/remove", { id }, a);
    expect((await call(`/tech/builds/${id}`)).status).toBe(404);
    expect((await call("/tech/builds", { title: "x", parts: {} })).status).toBe(
      400,
    );
  });
  it("shows a correction only after staff check it against a source", async () => {
    expect(
      (
        await call("/tech/corrections", {
          product: "test-phone",
          field: "ram",
          value: "12",
        })
      ).status,
    ).toBe(201);
    const id = (
      (await (await admin("")).json()) as { corrections: { id: string }[] }
    ).corrections[0]!.id;
    const shown = async () =>
      (await json<Page>("/tech/products/test-phone")).overrides;
    expect(await shown()).toEqual([]);
    expect(
      (await admin("/corrections", { id, status: "accepted", value: 12 }))
        .status,
    ).toBe(400);
    expect(
      (
        await admin("/corrections", {
          id,
          status: "accepted",
          value: 12,
          source: "https://example.com/specs",
        })
      ).status,
    ).toBe(200);
    expect(await shown()).toMatchObject([{ value: 12 }]);
    await admin("/overrides/remove", { product: "test-phone", field: "ram" });
    expect(await shown()).toEqual([]);
  });
  it("keeps posts closed until the flag is on, and reads each one first", async () => {
    const me = await join();
    const post = {
      product: "test-phone",
      kind: "review",
      rating: 4,
      body: "I have used this phone for a year.",
    };
    expect((await call("/tech/member/posts", post, me)).status).toBe(404);
    await admin("/settings", { flags: { community: true, affiliate: false } });
    expect((await call("/tech/member/posts", post, me)).status).toBe(201);
    expect((await json<Page>("/tech/products/test-phone")).posts).toHaveLength(
      0,
    );
    const id = ((await (await admin("")).json()) as { posts: { id: string }[] })
      .posts[0]!.id;
    await admin("/posts", { id, status: "published" });
    expect((await json<Page>("/tech/products/test-phone")).posts).toHaveLength(
      1,
    );
  });
  it("counts only known kinds and guards the desk", async () => {
    expect(
      (await call("/tech/count", { kind: "view", target: "test-phone" }))
        .status,
    ).toBe(200);
    expect(
      (await call("/tech/count", { kind: "email", target: "a" })).status,
    ).toBe(400);
    expect((await call("/admin/tech")).status).toBe(401);
    expect((await admin("/settings", { home: ["nonsense"] })).status).toBe(400);
  });
});
