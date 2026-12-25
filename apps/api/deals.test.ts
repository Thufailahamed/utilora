import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RawOffer } from "@utilora/deals-engine";
import { app, type Bindings } from "./index";
import { ingest } from "./deals/pipeline";
import { expireDue, startJob, stepJob } from "./deals/jobs";
import { notify } from "./deals/notify";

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
const operator = { Authorization: "Bearer deals-test-operator" };
function call(
  path: string,
  body?: unknown,
  headers: Record<string, string> = {},
) {
  return app.request(
    `/api/v1${path}`,
    {
      method: body === undefined ? "GET" : "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    },
    env,
  );
}
async function read<T = Record<string, never>>(
  path: string,
  headers?: Record<string, string>,
) {
  const r = await call(path, undefined, headers);
  expect(r.status, path).toBe(200);
  return (await r.json()) as T;
}
async function join(nickname = "Ada") {
  const r = await call("/deals/member/join", { nickname });
  expect(r.status).toBe(201);
  return { Cookie: r.headers.get("set-cookie")!.split(";")[0]! };
}
const offer = (more: Partial<RawOffer> = {}): RawOffer => ({
  externalId: "a1",
  title: "Orbit Notes yearly plan",
  merchant: { name: "Orbit Notes", url: "https://orbitnotes.com" },
  url: "https://orbitnotes.com/pricing",
  summary: "A note app for teams with a lower price for the first year.",
  type: "percentage",
  category: "productivity",
  price: "30",
  originalPrice: "60",
  currency: "USD",
  evidence: { method: "test", text: "Test evidence" },
  verification: "source_checked",
  ...more,
});
const source = { id: "official", trust: 90 };
const add = (...offers: RawOffer[]) => ingest(env.DB, source, offers);
const row = (id: string) =>
  db.prepare("SELECT * FROM deals WHERE id=?").get(id) as Record<
    string,
    string | number | null
  >;
type List = {
  items: { id: string; slug: string; title: string; price_minor: number }[];
  total: number;
  corrected?: string | null;
};

beforeEach(() => {
  db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys=ON");
  const root = new URL("./migrations/", import.meta.url);
  for (const f of readdirSync(root)
    .filter((f) => f.endsWith(".sql"))
    .sort())
    db.exec(readFileSync(new URL(f, root), "utf8"));
  env = { DB: d1(db), ADMIN_ACCESS_TOKEN: "deals-test-operator" };
});
afterEach(() => {
  vi.unstubAllGlobals();
  db.close();
});

describe("ingestion", () => {
  it("stores facts, works out only what the prices prove and keeps the rest unknown", async () => {
    const r = await add(
      offer(),
      offer({
        externalId: "a2",
        title: "Mystery sale",
        price: null,
        originalPrice: null,
        currency: null,
      }),
    );
    expect(r).toMatchObject({ created: 2, review: 0, rejected: 0 });
    expect(row(r.ids[0]!)).toMatchObject({
      price_minor: 3000,
      original_minor: 6000,
      discount_pct: 50,
      state: "published",
      expires: null,
      availability: "unknown",
      card_required: null,
    });
    expect(row(r.ids[1]!)).toMatchObject({
      price_minor: null,
      discount_pct: null,
      currency: null,
    });
  });
  it("is idempotent, refuses bad records and holds suspicious ones", async () => {
    await add(offer());
    expect(await add(offer())).toMatchObject({ created: 0, updated: 1 });
    const r = await add(
      offer({ externalId: "b", title: "Local", url: "http://127.0.0.1/x" }),
      offer({ externalId: "c", title: "Old", expires: Date.now() - 1 }),
      offer({ externalId: "d", title: "Short link", url: "https://bit.ly/x" }),
      offer({
        externalId: "e",
        title: "Wrong maths",
        url: "https://orbitnotes.com/e",
        discountPct: 90,
      }),
    );
    expect(r).toMatchObject({ rejected: 2, review: 2 });
    expect((await read<List>("/deals/list")).total).toBe(1);
  });
  it("merges the same offer from two sources and keeps an editor's changes", async () => {
    const first = await add(offer());
    const id = first.ids[0]!;
    const twin = await ingest(env.DB, { id: "gamerpower", trust: 50 }, [
      offer({ externalId: "other" }),
    ]);
    expect(twin).toMatchObject({ created: 0, duplicates: 1 });
    const r = await call(
      `/admin/deals/deals/${id}`,
      { title: "Orbit Notes, edited", price: "25" },
      operator,
    );
    expect(r.status).toBe(200);
    await add(offer({ price: "10" }));
    expect(row(id)).toMatchObject({
      title: "Orbit Notes, edited",
      price_minor: 2500,
      locked: 1,
    });
  });
  it("does not bring back what staff rejected", async () => {
    const id = (await add(offer())).ids[0]!;
    await call(
      "/admin/deals/deals/bulk",
      { ids: [id], action: "reject", reason: "Not real" },
      operator,
    );
    await add(offer());
    expect(row(id).state).toBe("rejected");
  });
  it("shows only the cheapest store of a product and records prices", async () => {
    const product = { ref: "game:1", name: "Star Game" };
    await add(
      offer({
        externalId: "s1",
        title: "Star Game",
        merchant: { name: "Shop One" },
        price: "10",
        product,
      }),
      offer({
        externalId: "s2",
        title: "Star Game",
        merchant: { name: "Shop Two" },
        price: "8",
        product,
      }),
    );
    const list = await read<List>("/deals/list");
    expect(list.items.map((i) => i.price_minor)).toEqual([800]);
    const page = await read<{ offers: unknown[]; prices: unknown[] }>(
      `/deals/item/${list.items[0]!.slug}`,
    );
    expect(page.offers).toHaveLength(2);
    expect(page.prices).toHaveLength(1);
  });
  it("expires offers on their end date and when a source drops them", async () => {
    const r = await add(
      offer({ expires: Date.now() + DAY }),
      offer({ externalId: "stay", title: "No end date" }),
    );
    expect(await expireDue(env.DB, Date.now() + 2 * DAY)).toBe(1);
    expect(row(r.ids[0]!)).toMatchObject({
      state: "expired",
      verification: "expired",
    });
    const later = Date.now() + 60 * DAY;
    db.prepare(
      "UPDATE deal_sources SET last_success=? WHERE id='official'",
    ).run(later);
    expect(await expireDue(env.DB, later)).toBe(1);
    expect((await call(`/deals/out/${r.ids[1]}`)).status).toBe(410);
  });
});

describe("jobs", () => {
  const gp = (n: number) =>
    JSON.stringify([
      {
        id: n,
        title: `Game ${n} (Steam) Giveaway`,
        worth: "$9.99",
        description: "A game that is free to claim on Steam for a short time.",
        status: "Active",
        type: "Game",
        platforms: "PC, Steam",
        end_date: "N/A",
        users: 10,
        open_giveaway_url: `https://www.gamerpower.com/open/${n}`,
        gamerpower_url: `https://www.gamerpower.com/${n}`,
      },
    ]);
  const answer =
    (status: number, text = "") =>
    async (url: string) => ({
      status,
      url,
      headers: new Headers(),
      redirects: [],
      text,
    });
  it("runs a source once and never twice at the same time", async () => {
    const job = await startJob(env.DB, "gamerpower", "test");
    expect(await startJob(env.DB, "gamerpower", "test")).toEqual({
      id: job.id,
      started: false,
    });
    expect(
      await stepJob(env, job.id, { fetcher: answer(200, gp(1)) }),
    ).toBeNull();
    expect(
      db.prepare("SELECT state,created_count FROM deal_jobs").get(),
    ).toEqual({ state: "done", created_count: 1 });
    expect(await stepJob(env, job.id)).toBeNull();
  });
  it("backs off, gives up after five tries and can be retried by hand", async () => {
    const job = await startJob(env.DB, "gamerpower", "test");
    const waits = [];
    for (let i = 0; i < 5; i++)
      waits.push(await stepJob(env, job.id, { fetcher: answer(500) }));
    expect(waits).toEqual([30, 120, 480, 1920, null]);
    expect(db.prepare("SELECT state,error FROM deal_jobs").get()).toEqual({
      state: "failed",
      error: "BAD_STATUS: Source answered 500",
    });
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(gp(2))),
    );
    const r = await call(`/admin/deals/jobs/${job.id}/retry`, {}, operator);
    expect(r.status).toBe(200);
    expect(db.prepare("SELECT state FROM deal_jobs").get()).toEqual({
      state: "done",
    });
  });
  it("sends an offer to review when its proof is gone but not when the page is blocked", async () => {
    const [a, b] = (
      await add(
        offer({ externalId: "github-education-pack" }),
        offer({ externalId: "azure-students", title: "Second" }),
      )
    ).ids;
    const job = await startJob(env.DB, "official", "test");
    await stepJob(env, job.id, {
      fetcher: async (url) =>
        answer(url.includes("github") ? 200 : 403, "Nothing here")(url),
    });
    expect(row(a!).state).toBe("review");
    expect(row(b!).state).toBe("published");
  });
  it("refuses sources without permission", async () => {
    expect(
      (await call("/admin/deals/sources/awin/run", {}, operator)).status,
    ).toBe(409);
    expect(
      (await call("/admin/deals/sources/awin", { enabled: true }, operator))
        .status,
    ).toBe(409);
  });
});

describe("reading", () => {
  beforeEach(async () => {
    await add(
      offer(),
      offer({
        externalId: "free",
        title: "Pixel Painter",
        merchant: { name: "Pixel" },
        type: "free_product",
        price: "0",
        originalPrice: null,
        category: "design",
        cardRequired: false,
        permanent: true,
      }),
      offer({
        externalId: "trial",
        title: "Cloud trial",
        merchant: { name: "Cloudy" },
        type: "free_trial",
        price: "0",
        originalPrice: null,
        category: "cloud",
        countries: ["GB"],
      }),
    );
  });
  it("filters by price, category, country and genuinely free", async () => {
    const titles = async (q: string) =>
      (await read<List>(`/deals/list?${q}`)).items.map((i) => i.title).sort();
    expect(await titles("free=1")).toEqual(["Pixel Painter"]);
    expect(await titles("noCard=1&permanent=1")).toEqual(["Pixel Painter"]);
    expect(await titles("min=1&max=40")).toEqual(["Orbit Notes yearly plan"]);
    expect(await titles("category=freebies")).toEqual(["Pixel Painter"]);
    expect(await titles("country=US")).not.toContain("Cloud trial");
    expect(await titles("country=GB&confirmed=1")).toEqual(["Cloud trial"]);
    expect(await titles("country=x&sort=nope&min=abc")).toHaveLength(3);
  });
  it("searches with prefixes and typing mistakes, and survives odd input", async () => {
    const find = (q: string) =>
      read<List>(`/deals/search?q=${encodeURIComponent(q)}`);
    expect((await find("orbit no")).items[0]!.title).toContain("Orbit");
    const typo = await find("paintre");
    expect(typo.corrected).toBe("painter");
    expect(typo.total).toBe(1);
    for (const q of ['"', "a OR (", "NEAR/2 *", "'; DROP TABLE deals"])
      expect(
        (await call(`/deals/search?q=${encodeURIComponent(q)}`)).status,
      ).toBe(200);
    const s = await read<{ deals: unknown[]; merchants: unknown[] }>(
      "/deals/suggest?q=pix",
    );
    expect(s.deals).toHaveLength(1);
    expect(s.merchants).toHaveLength(1);
  });
  it("answers every public page and 404 for unknown ones", async () => {
    for (const p of [
      "home",
      "config",
      "categories",
      "merchants",
      "merchant/pixel",
      "collections",
      "collection/free-forever-tools",
      "countries",
      "sources",
      "sitemap",
      "feed",
      "trending-searches",
    ])
      expect((await call(`/deals/${p}`)).status, p).toBe(200);
    for (const p of [
      "item/none",
      "merchant/none",
      "collection/none",
      "product/none",
      "out/none",
      "img/nonenone",
    ])
      expect((await call(`/deals/${p}`)).status, p).toBe(404);
  });
  it("mixes categories in the featured offers", async () => {
    const more = (n: number, category: string) =>
      offer({
        externalId: `f${category}${n}`,
        title: `${category} museum number ${n}`,
        merchant: { name: `Maker ${category}${n}`, url: null },
        url: `https://maker${n}.com/${category}`,
        category,
      });
    await add(
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => more(n, "travel")),
      more(1, "food"),
      more(1, "beauty"),
    );
    const { sections } = await read<{
      sections: { layout: string; items?: { category_id: string }[] }[];
    }>("/deals/home");
    const featured = sections.find((s) => s.layout === "feature")!.items!;
    const first = featured.map((d) => d.category_id);
    expect(first).toHaveLength(6);
    expect(first).toEqual(expect.arrayContaining(["travel", "food", "beauty"]));
  });
  it("sends visitors only to the stored address and counts people, not crawlers", async () => {
    const id = (await read<List>("/deals/list?category=design")).items[0]!.id;
    const go = await call(`/deals/out/${id}?url=https://evil.com`);
    expect(go.status).toBe(302);
    expect(go.headers.get("location")).toBe("https://orbitnotes.com/pricing");
    await call(`/deals/out/${id}`, undefined, { "User-Agent": "Googlebot" });
    expect(row(id).clicks).toBe(1);
    expect(db.prepare("SELECT * FROM deal_clicks").all()).toHaveLength(1);
  });
});

describe("members", () => {
  let id: string;
  beforeEach(async () => {
    id = (await add(offer())).ids[0]!;
  });
  it("needs a profile, then saves, collects, follows and exports", async () => {
    expect(
      (await call("/deals/member/save", { deal: id, saved: true })).status,
    ).toBe(401);
    const me = await join();
    expect(
      (await call("/deals/member/save", { deal: id, saved: true }, me)).status,
    ).toBe(200);
    expect(row(id).saves).toBe(1);
    const c = (await (
      await call("/deals/member/collections", { name: "Work" }, me)
    ).json()) as { id: string };
    await call(`/deals/member/collections/${c.id}`, { add: id }, me);
    const other = await join("Bob");
    expect(
      (await call(`/deals/member/collections/${c.id}`, { delete: true }, other))
        .status,
    ).toBe(404);
    await call(
      "/deals/member/follow",
      { kind: "merchant", target: "orbit-notes", on: true },
      me,
    );
    expect((await read<List>("/deals/member/feed", me)).items).toHaveLength(1);
    expect(await read("/deals/member/export", me)).toMatchObject({
      saves: [{ deal_id: id }],
    });
    await call("/deals/member/delete", { everything: true }, me);
    expect(row(id).saves).toBe(0);
    expect(db.prepare("SELECT COUNT(*) AS n FROM play_players").get()).toEqual({
      n: 1,
    });
  });
  it("counts one vote per person and hides an offer after three reports", async () => {
    const people = [await join("Ann"), await join("Ben"), await join("Cat")];
    await call(
      "/deals/member/vote",
      { deal: id, kind: "vote", value: 1 },
      people[0],
    );
    await call(
      "/deals/member/vote",
      { deal: id, kind: "vote", value: 1 },
      people[0],
    );
    expect(row(id).votes_up).toBe(1);
    const before = Number(row(id).score);
    for (const p of people)
      await call("/deals/report", { deal: id, reason: "expired" }, p);
    await call("/deals/report", { deal: id, reason: "expired" }, people[0]);
    expect(row(id)).toMatchObject({
      state: "review",
      verification: "reported_invalid",
    });
    expect(Number(row(id).score)).toBeLessThan(before);
  });
  it("moderates comments and submissions before they are public", async () => {
    const me = await join();
    await call(
      "/deals/member/comment",
      { deal: id, text: "Worked for me <b>today</b>" },
      me,
    );
    const slug = String(row(id).slug);
    const page = () =>
      read<{ comments: { text: string }[] }>(`/deals/item/${slug}`);
    expect((await page()).comments).toHaveLength(0);
    const queue = await read<{ comments: { id: string }[] }>(
      "/admin/deals/queue",
      operator,
    );
    await call(
      `/admin/deals/comments/${queue.comments[0]!.id}`,
      { approve: true },
      operator,
    );
    expect((await page()).comments[0]!.text).toBe("Worked for me today");
    const sent = {
      title: "Half price tea set",
      url: "https://teahouse.com/set",
      merchant: "Tea House",
      summary: "A tea set at half price until the end of the year.",
      type: "percentage",
      category: "food",
      price: "10",
      original: "20",
      currency: "GBP",
    };
    expect((await call("/deals/member/submit", sent, me)).status).toBe(201);
    expect((await call("/deals/member/submit", sent, me)).status).toBe(409);
    expect((await read<List>("/deals/search?q=tea+set")).total).toBe(0);
    const q2 = await read<{ submissions: { id: string }[] }>(
      "/admin/deals/queue",
      operator,
    );
    db.exec("UPDATE deal_members SET role='moderator'");
    expect(
      (
        await call(
          `/deals/staff/submissions/${q2.submissions[0]!.id}`,
          { approve: true },
          me,
        )
      ).status,
    ).toBe(409);
    const done = await call(
      `/admin/deals/submissions/${q2.submissions[0]!.id}`,
      { approve: true },
      operator,
    );
    expect(done.status).toBe(200);
    expect((await read<List>("/deals/search?q=tea+set")).total).toBe(1);
  });
  it("tells people once about matching offers and lower prices", async () => {
    const me = await join();
    await call(
      "/deals/member/alerts",
      { kind: "keyword", target: "telescope" },
      me,
    );
    await call(
      "/deals/member/alerts",
      { kind: "category", target: "electronics" },
      me,
    );
    const product = String(
      db.prepare("SELECT slug FROM deal_products").get()!.slug,
    );
    await call(
      "/deals/member/alerts",
      {
        kind: "target_price",
        target: product,
        targetMinor: 2000,
        currency: "USD",
      },
      me,
    );
    db.exec("UPDATE deal_alerts SET last_checked=last_checked-3600000");
    await add(
      offer({
        externalId: "t",
        title: "Small telescope",
        category: "electronics",
        url: "https://orbitnotes.com/t",
      }),
      offer({ price: "15" }),
    );
    await notify(env);
    db.exec("UPDATE deal_alerts SET last_checked=0");
    await notify(env);
    const { notifications } = await read<{
      notifications: { title: string }[];
    }>("/deals/member/alerts", me);
    expect(notifications.map((n) => n.title).sort()).toEqual([
      "Now $15.00: Orbit Notes yearly plan",
      "Small telescope",
    ]);
  });
  it("says so when email is not set up and confirms before sending when it is", async () => {
    const ask = { email: "reader@orbitnotes.com" };
    expect((await call("/deals/newsletter", ask)).status).toBe(503);
    const send = vi.fn(async (mail: { text: string }) => void mail);
    env.EMAIL = { send };
    env.DEALS_EMAIL_FROM = "deals@utilora.app";
    expect((await call("/deals/newsletter", ask)).status).toBe(202);
    const token = /confirm=([\w-]+)/.exec(send.mock.calls[0]![0].text)![1];
    expect((await call("/deals/newsletter/confirm", { token })).status).toBe(
      200,
    );
    expect(
      (await call("/deals/newsletter/unsubscribe", { token })).status,
    ).toBe(200);
    expect(
      (await call("/deals/newsletter/unsubscribe", { token })).status,
    ).toBe(404);
  });
});

describe("staff, merchants and affiliate links", () => {
  it("limits visitors but not the website's own page views", async () => {
    const limit = vi.fn(async () => ({ success: false }));
    const ask = async (url: string, headers = {}) =>
      (
        await app.request(
          url,
          { headers },
          { ...env, PUBLIC_RATE_LIMIT: { limit } },
        )
      ).status;
    const inside = "https://utilora-api.internal/api/v1/deals";
    const visitor = { "CF-Connecting-IP": "203.0.113.9" };
    expect(await ask(`${inside}/categories`)).toBe(200);
    expect(await ask(`${inside}/categories`, visitor)).toBe(429);
    expect(await ask(`${inside}/member/me`)).toBe(429);
    expect(await ask("https://api.test/api/v1/deals/categories")).toBe(429);
  });
  it("gives each role only its own powers", async () => {
    const id = (await add(offer())).ids[0]!;
    const me = await join("Moe");
    await read("/deals/member/me", me);
    expect((await call("/deals/staff/queue", undefined, me)).status).toBe(403);
    expect((await call("/admin/deals/queue")).status).toBe(401);
    db.exec("UPDATE deal_members SET role='moderator'");
    expect((await call("/deals/staff/queue", undefined, me)).status).toBe(200);
    expect(
      (await call("/deals/staff/review", { ids: [id], action: "verify" }, me))
        .status,
    ).toBe(200);
    expect(
      (await call("/deals/staff/review", { ids: [id], action: "feature" }, me))
        .status,
    ).toBe(403);
    expect(
      (await call(`/deals/staff/deals/${id}`, { title: "Changed" }, me)).status,
    ).toBe(403);
    expect((await call("/deals/staff/members", undefined, me)).status).toBe(
      403,
    );
    db.exec("UPDATE deal_members SET role='editor'");
    expect(
      (await call(`/deals/staff/deals/${id}`, { title: "Changed" }, me)).status,
    ).toBe(200);
    expect(
      (await call("/deals/staff/settings", { weights: {} }, me)).status,
    ).toBe(403);
  });
  it("answers every desk page and imports a file", async () => {
    for (const p of [
      "overview",
      "health",
      "deals",
      "queue",
      "categories",
      "merchants",
      "brands",
      "sources",
      "jobs",
      "members",
      "affiliate",
      "campaigns",
      "sections",
      "collections",
      "settings",
      "newsletter",
      "audit",
    ])
      expect(
        (await call(`/admin/deals/${p}`, undefined, operator)).status,
        p,
      ).toBe(200);
    const text =
      'title,merchant,url,price,original,currency\n"Lamp, brass",Lumen,https://lumen.com/lamp,20,40,EUR\n,,\n';
    const r = await call(
      "/admin/deals/import",
      { format: "csv", text, publish: true },
      operator,
    );
    expect(await r.json()).toMatchObject({ rows: 1, created: 1, review: 0 });
    expect((await read<List>("/deals/search?q=brass+lamp")).total).toBe(1);
  });
  it("merges categories without losing offers", async () => {
    await add(offer());
    await call(
      "/admin/deals/categories/merge",
      { from: "productivity", into: "software" },
      operator,
    );
    expect((await read<List>("/deals/list?category=software")).total).toBe(1);
    await add(offer({ externalId: "n", title: "Another" }));
    expect((await read<List>("/deals/list?category=software")).total).toBe(2);
  });
  it("hands a store over only after proof on the store's own site", async () => {
    await add(offer());
    const me = await join("Owner");
    const claim = (await (
      await call(
        "/deals/merchant-portal/claim",
        { name: "Orbit Notes", url: "https://www.orbitnotes.com" },
        me,
      )
    ).json()) as { id: string; token: string };
    let page: Response = new Response("nothing");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => page.clone()),
    );
    expect(
      (await call(`/deals/merchant-portal/claim/${claim.id}/check`, {}, me))
        .status,
    ).toBe(409);
    expect(
      (
        await call(
          "/deals/merchant-portal/orbit-notes/analytics",
          undefined,
          me,
        )
      ).status,
    ).toBe(404);
    page = new Response(claim.token);
    expect(
      (await call(`/deals/merchant-portal/claim/${claim.id}/check`, {}, me))
        .status,
    ).toBe(200);
    expect(
      (
        await call(
          "/deals/merchant-portal/orbit-notes/analytics",
          undefined,
          me,
        )
      ).status,
    ).toBe(200);
    const thief = await join("Thief");
    expect(
      (
        await call(
          "/deals/merchant-portal/claim",
          { name: "Orbit Notes", url: "https://orbitnotes.com" },
          thief,
        )
      ).status,
    ).toBe(409);
    expect(
      (
        await call(
          "/deals/merchant-portal/orbit-notes/analytics",
          undefined,
          thief,
        )
      ).status,
    ).toBe(404);
  });
  it("uses an affiliate link only when approved and checked, and never for tracked stores", async () => {
    const id = (await add(offer())).ids[0]!;
    await ingest(env.DB, { id: "cheapshark", trust: 85 }, [
      offer({ externalId: "g", title: "Game", merchant: { name: "GOG" } }),
    ]);
    const program = (merchant: string) =>
      call(
        "/admin/deals/programs",
        { network: "awin", merchant, advertiser_id: "9", status: "active" },
        operator,
      );
    expect((await program("orbit-notes")).status).toBe(409);
    await call(
      "/admin/deals/networks/awin",
      {
        status: "active",
        publisher_id: "77",
        template:
          "https://www.awin1.com/cread.php?awinmid={advertiser}&awinaffid={publisher}&ued={url}",
        click_param: "clickref",
      },
      operator,
    );
    expect((await program("gog")).status).toBe(409);
    expect((await program("orbit-notes")).status).toBe(201);
    const where = async () =>
      (await call(`/deals/out/${id}`)).headers.get("location")!;
    expect(await where()).toBe("https://orbitnotes.com/pricing");
    db.exec("UPDATE deal_affiliate_links SET ok=1");
    const url = new URL(await where());
    expect(url.hostname).toBe("www.awin1.com");
    expect(url.searchParams.get("ued")).toBe("https://orbitnotes.com/pricing");
    expect(url.searchParams.get("clickref")).toMatch(/^[\w-]{36}$/);
  });
  it("accepts sales only with a valid signature", async () => {
    const e = env as unknown as Record<string, string>;
    expect((await call("/deals/hooks/awin", { id: "1" })).status).toBe(503);
    e.DEALS_HOOK_AWIN = "secret-for-test";
    db.exec("UPDATE deal_networks SET status='active' WHERE id='awin'");
    const at = String(Date.now());
    const sale = {
      id: "1",
      sale: 1000,
      commission: 50,
      currency: "USD",
      status: "pending",
    };
    const key = await crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode("secret-for-test"),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"],
    );
    const sign = async (text: string) =>
      Buffer.from(
        await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(text)),
      ).toString("hex");
    const good = {
      "X-Utilora-Time": at,
      "X-Utilora-Signature": await sign(`${at}.${JSON.stringify(sale)}`),
    };
    expect(
      (await call("/deals/hooks/awin", { ...sale, commission: 5000 }, good))
        .status,
    ).toBe(401);
    expect((await call("/deals/hooks/awin", sale, good)).status).toBe(200);
    expect((await call("/deals/hooks/awin", sale, good)).status).toBe(200);
    expect(
      db.prepare("SELECT COUNT(*) AS n FROM deal_conversions").get(),
    ).toEqual({ n: 1 });
  });
  it("never lets a paid campaign change score or order", async () => {
    const ids = (
      await add(
        offer(),
        offer({
          externalId: "z",
          title: "Weak offer",
          merchant: { name: "Weak" },
          verification: "pending",
        }),
      )
    ).ids;
    const before = (await read<List>("/deals/list?sort=score")).items.map(
      (i) => i.id,
    );
    await call(
      "/admin/deals/campaigns",
      { deal: ids[1], placement: "listing", status: "active" },
      operator,
    );
    const list = await read<List & { sponsored: { id: string }[] }>(
      "/deals/list?sort=score",
    );
    expect(list.items.map((i) => i.id)).toEqual(before);
    expect(list.sponsored.map((i) => i.id)).toEqual([ids[1]]);
  });
});
