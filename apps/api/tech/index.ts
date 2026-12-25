// Utilora Tech: prices, alerts, saved products, shared builds and corrections.
import { Hono, type Context } from "hono";
import { z } from "zod";
import type { Bindings } from "../index.ts";
import { all, DAY, first, run } from "../deals/db.ts";
import { human } from "../deals/human.ts";
import { body, fail, player } from "../play.ts";

export const slug = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/)
  .max(140);
export const field = z.string().regex(/^[a-zA-Z0-9]{1,30}$/);
export const country = z.string().regex(/^[A-Z]{2}$/);
export const currency = z.string().regex(/^[A-Z]{3}$/);
export const minor = z.number().int().positive().max(1e12);
/** Text from people: one paragraph, no markup or control characters. */
const line = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((s) =>
      s
        .replace(/[<>\u0000-\u001f\u007f]+/g, " ")
        .replace(/\s+/g, " ")
        .trim(),
    );
const link = z.url({ protocol: /^https$/ }).max(600);
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const HOUR_LIMIT = 20;

export type Flags = { community: boolean; affiliate: boolean };
export async function setting<T>(
  db: D1Database,
  key: string,
  fallback: T,
): Promise<T> {
  const row = await first<{ value: string }>(
    db,
    "SELECT value FROM tech_settings WHERE key=?",
    key,
  );
  return row ? (JSON.parse(row.value) as T) : fallback;
}
export const flags = (db: D1Database) =>
  setting<Flags>(db, "flags", { community: false, affiliate: false });

export const tech = new Hono<{ Bindings: Bindings }>();
const shared = (c: Context, seconds: number) =>
  c.header("Cache-Control", `public, max-age=${seconds}, s-maxage=${seconds}`);

tech.get("/settings", async (c) => {
  const [home, on, countries, rates] = await Promise.all([
    setting<string[]>(c.env.DB, "home", []),
    flags(c.env.DB),
    all(
      c.env.DB,
      "SELECT code,name,currency FROM deal_countries ORDER BY position,name",
    ),
    all(c.env.DB, "SELECT currency,per_usd,as_of,provider FROM deal_rates"),
  ]);
  shared(c, 300);
  return c.json({ home, flags: on, countries, rates });
});
/** Offers that are still valid, history, checked corrections and, when it is on, community posts. */
tech.get("/products/:slug", async (c) => {
  const id = slug.safeParse(c.req.param("slug"));
  if (!id.success) return fail(c, 404, "NOT_FOUND");
  const now = Date.now();
  const place = country.safeParse(c.req.query("country"));
  const where = place.success ? " AND country=?" : "";
  const more = place.success ? [place.data] : [];
  const on = await flags(c.env.DB);
  const [offers, history, overrides, posts] = await Promise.all([
    all(
      c.env.DB,
      `SELECT o.id,o.country,o.currency,o.price_minor,o.shipping_minor,o.condition,o.stock,o.url,o.coupon,o.checked,m.name AS merchant,m.affiliate FROM tech_offers o JOIN tech_merchants m ON m.id=o.merchant_id WHERE o.product=? AND o.expires>? AND m.enabled=1 AND m.permission='approved'${on.affiliate ? "" : " AND m.affiliate=0"}${where} ORDER BY o.price_minor+COALESCE(o.shipping_minor,0) LIMIT 60`,
      id.data,
      now,
      ...more,
    ),
    all(
      c.env.DB,
      `SELECT country,condition,day,price_minor,currency FROM tech_prices WHERE product=? AND day>?${where} ORDER BY day LIMIT 1500`,
      id.data,
      Math.floor(now / DAY) - 366,
      ...more,
    ),
    all<{ field: string; value: string }>(
      c.env.DB,
      "SELECT field,value,source_url,created FROM tech_overrides WHERE product=?",
      id.data,
    ),
    on.community
      ? all(
          c.env.DB,
          "SELECT p.id,p.kind,p.parent_id,p.rating,p.body,p.created,u.nickname FROM tech_posts p JOIN play_players u ON u.id=p.member_id WHERE p.product=? AND p.status='published' ORDER BY p.created DESC LIMIT 100",
          id.data,
        )
      : [],
  ]);
  shared(c, 120);
  return c.json({
    offers,
    history,
    overrides: overrides.map((o) => ({
      ...o,
      value: JSON.parse(o.value) as unknown,
    })),
    posts,
    community: on.community,
  });
});

/**
 * Offers across products. With `drops=1` only prices at least 5% under the
 * average of the last 30 days, and only when 14 of those days were recorded.
 */
tech.get("/offers", async (c) => {
  const q = z
    .object({
      country,
      category: slug.optional(),
      max: z.coerce.number().int().positive().optional(),
      condition: z.enum(["new", "refurbished", "used"]).optional(),
      drops: z.literal("1").optional(),
    })
    .safeParse(c.req.query());
  if (!q.success) return fail(c, 400, "INVALID_INPUT");
  const v = q.data;
  const now = Date.now();
  const today = Math.floor(now / DAY);
  const args: (string | number)[] = [today - 30, today, now, v.country];
  let where = "";
  for (const [sql, value] of [
    [" AND o.category=?", v.category],
    [" AND o.price_minor<=?", v.max],
    [" AND o.condition=?", v.condition],
  ] as const)
    if (value !== undefined) {
      where += sql;
      args.push(value);
    }
  const on = await flags(c.env.DB);
  if (v.drops) where += " AND h.days>=14 AND o.price_minor<=h.usual*0.95";
  const offers = await all(
    c.env.DB,
    `SELECT o.product,o.category,o.currency,o.price_minor,o.shipping_minor,o.condition,o.stock,o.url,o.coupon,o.checked,m.name AS merchant,m.affiliate,CASE WHEN h.days>=14 THEN CAST(h.usual AS INTEGER) END AS usual_minor
     FROM tech_offers o JOIN tech_merchants m ON m.id=o.merchant_id
     LEFT JOIN (SELECT product,country,condition,currency,AVG(price_minor) AS usual,COUNT(*) AS days FROM tech_prices WHERE day>=? AND day<? GROUP BY 1,2,3,4) h ON h.product=o.product AND h.country=o.country AND h.condition=o.condition AND h.currency=o.currency
     WHERE o.expires>? AND o.country=? AND o.stock<>'out' AND m.enabled=1 AND m.permission='approved'${on.affiliate ? "" : " AND m.affiliate=0"}${where}
     ORDER BY ${v.drops ? "o.price_minor/h.usual" : "o.price_minor"} LIMIT 60`,
    ...args,
  );
  shared(c, 120);
  return c.json({ offers });
});

/* Anonymous daily totals. Unknown kinds are refused, so nothing personal can be stored. */
const KINDS = [
  "view",
  "compare",
  "search",
  "tool",
  "finder",
  "offer",
  "build",
] as const;
tech.post("/count", async (c) => {
  const v = await body(c, z.object({ kind: z.enum(KINDS), target: slug }));
  if (!v) return fail(c, 400, "INVALID_INPUT");
  await run(
    c.env.DB,
    "INSERT INTO tech_counts(day,kind,target) VALUES (?,?,?) ON CONFLICT DO UPDATE SET n=n+1",
    Math.floor(Date.now() / DAY),
    v.kind,
    v.target,
  );
  return c.json({ ok: true });
});

const Parts = z
  .record(
    z.string().regex(/^[a-z-]{2,20}$/),
    z
      .array(
        z.object({
          slug,
          count: z.number().int().min(1).max(16).optional(),
          price: z.number().min(0).max(1e9).optional(),
        }),
      )
      .max(12),
  )
  .refine((p) => Object.keys(p).length > 0 && Object.keys(p).length <= 16);
const busy = async (
  db: D1Database,
  table: "tech_builds" | "tech_corrections",
  limit: number,
) =>
  ((
    await first<{ n: number }>(
      db,
      `SELECT COUNT(*) AS n FROM ${table} WHERE created>?`,
      Date.now() - 3_600_000,
    )
  )?.n ?? 0) >= limit;
tech.post("/builds", async (c) => {
  const v = await body(c, z.object({ title: line(80), parts: Parts }));
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (await busy(c.env.DB, "tech_builds", 500)) return fail(c, 429, "BUSY");
  const id = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
  await run(
    c.env.DB,
    "INSERT INTO tech_builds VALUES (?,?,?,?,?)",
    id,
    (await player(c))?.id ?? null,
    v.title || "PC build",
    JSON.stringify(v.parts),
    Date.now(),
  );
  return c.json({ id }, 201);
});
tech.get("/builds/:id", async (c) => {
  const id = c.req.param("id");
  const b = /^[0-9a-f]{16}$/.test(id)
    ? await first<{ title: string; parts: string; created: number }>(
        c.env.DB,
        "SELECT title,parts,created FROM tech_builds WHERE id=?",
        id,
      )
    : null;
  if (!b) return fail(c, 404, "NOT_FOUND");
  return c.json({
    title: b.title,
    parts: JSON.parse(b.parts) as unknown,
    created: b.created,
  });
});
tech.post("/corrections", async (c) => {
  const v = await body(
    c,
    z.object({
      product: slug,
      field,
      value: line(300).pipe(z.string().min(1)),
      source: link.optional(),
      note: line(600).optional(),
      token: z.string().max(3000).optional(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (!(await human(c, v.token))) return fail(c, 400, "HUMAN_CHECK_FAILED");
  if (await busy(c.env.DB, "tech_corrections", 200))
    return fail(c, 429, "BUSY");
  await run(
    c.env.DB,
    "INSERT INTO tech_corrections(id,product,field,value,source_url,note,member_id,created) VALUES (?,?,?,?,?,?,?,?)",
    crypto.randomUUID(),
    v.product,
    v.field,
    v.value,
    v.source ?? null,
    v.note ?? "",
    (await player(c))?.id ?? null,
    Date.now(),
  );
  return c.json({ ok: true }, 201);
});

/* ---------- Things that belong to one profile ---------- */
const member = new Hono<{ Bindings: Bindings; Variables: { id: string } }>();
member.use("*", async (c, next) => {
  c.header("Cache-Control", "no-store");
  const p = await player(c);
  if (!p) return fail(c, 401, "SIGNED_OUT");
  c.set("id", p.id);
  await next();
});
const everything = async (db: D1Database, id: string) => {
  const [library, alerts, builds, posts, corrections] = await Promise.all([
    all(
      db,
      "SELECT kind,ref,name,note,bought,warranty,created FROM tech_library WHERE member_id=? ORDER BY created DESC",
      id,
    ),
    all(
      db,
      "SELECT id,product,name,country,currency,target_minor,created,fired,fired_minor FROM tech_alerts WHERE member_id=? ORDER BY created DESC",
      id,
    ),
    all(
      db,
      "SELECT id,title,created FROM tech_builds WHERE member_id=? ORDER BY created DESC",
      id,
    ),
    all(
      db,
      "SELECT product,kind,rating,body,status,created FROM tech_posts WHERE member_id=? ORDER BY created DESC",
      id,
    ),
    all(
      db,
      "SELECT product,field,value,source_url,status,created FROM tech_corrections WHERE member_id=? ORDER BY created DESC",
      id,
    ),
  ]);
  return { library, alerts, builds, posts, corrections };
};
member.get("/", async (c) => c.json(await everything(c.env.DB, c.get("id"))));
member.get("/export", async (c) => {
  c.header("Content-Disposition", 'attachment; filename="utilora-tech.json"');
  return c.json(await everything(c.env.DB, c.get("id")));
});
member.post("/library", async (c) => {
  const v = await body(
    c,
    z.object({
      kind: z.enum(["saved", "device", "search", "comparison"]),
      ref: z.string().regex(/^[\w=&%.~+*-]{1,600}$/),
      name: line(160),
      note: line(300).optional(),
      bought: day.optional(),
      warranty: day.optional(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const n = await first<{ n: number }>(
    c.env.DB,
    "SELECT COUNT(*) AS n FROM tech_library WHERE member_id=?",
    c.get("id"),
  );
  if ((n?.n ?? 0) >= 500) return fail(c, 409, "LIMIT_REACHED");
  await run(
    c.env.DB,
    "INSERT INTO tech_library VALUES (?,?,?,?,?,?,?,?) ON CONFLICT DO UPDATE SET name=excluded.name,note=excluded.note,bought=excluded.bought,warranty=excluded.warranty",
    c.get("id"),
    v.kind,
    v.ref,
    v.name,
    v.note ?? "",
    v.bought ?? null,
    v.warranty ?? null,
    Date.now(),
  );
  return c.json({ ok: true }, 201);
});
member.post("/library/remove", async (c) => {
  const v = await body(
    c,
    z.object({ kind: z.string().max(20), ref: z.string().max(600) }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  await run(
    c.env.DB,
    "DELETE FROM tech_library WHERE member_id=? AND kind=? AND ref=?",
    c.get("id"),
    v.kind,
    v.ref,
  );
  return c.json({ ok: true });
});
member.post("/alerts", async (c) => {
  const v = await body(
    c,
    z.object({
      product: slug,
      name: line(160).pipe(z.string().min(1)),
      country,
      currency,
      target: minor,
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const n = await first<{ n: number }>(
    c.env.DB,
    "SELECT COUNT(*) AS n FROM tech_alerts WHERE member_id=?",
    c.get("id"),
  );
  if ((n?.n ?? 0) >= 100) return fail(c, 409, "LIMIT_REACHED");
  await run(
    c.env.DB,
    "INSERT INTO tech_alerts(id,member_id,product,name,country,currency,target_minor,created) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(member_id,product,country) DO UPDATE SET target_minor=excluded.target_minor,currency=excluded.currency,fired=NULL,fired_minor=NULL,emailed=NULL",
    crypto.randomUUID(),
    c.get("id"),
    v.product,
    v.name,
    v.country,
    v.currency,
    v.target,
    Date.now(),
  );
  return c.json({ ok: true }, 201);
});
member.post("/alerts/remove", async (c) => {
  const v = await body(c, z.object({ id: z.uuid() }));
  if (!v) return fail(c, 400, "INVALID_INPUT");
  await run(
    c.env.DB,
    "DELETE FROM tech_alerts WHERE id=? AND member_id=?",
    v.id,
    c.get("id"),
  );
  return c.json({ ok: true });
});
member.post("/builds/remove", async (c) => {
  const v = await body(c, z.object({ id: z.string().regex(/^[0-9a-f]{16}$/) }));
  if (!v) return fail(c, 400, "INVALID_INPUT");
  await run(
    c.env.DB,
    "DELETE FROM tech_builds WHERE id=? AND member_id=?",
    v.id,
    c.get("id"),
  );
  return c.json({ ok: true });
});
member.post("/posts", async (c) => {
  const v = await body(
    c,
    z.object({
      product: slug,
      kind: z.enum(["review", "question", "answer"]),
      parent: z.uuid().optional(),
      rating: z.number().int().min(1).max(5).optional(),
      body: line(2000).pipe(z.string().min(20)),
    }),
  );
  if (
    !v ||
    (v.kind === "answer") !== Boolean(v.parent) ||
    (v.kind === "review") !== Boolean(v.rating)
  )
    return fail(c, 400, "INVALID_INPUT");
  if (!(await flags(c.env.DB)).community) return fail(c, 404, "COMMUNITY_OFF");
  const n = await first<{ n: number }>(
    c.env.DB,
    "SELECT COUNT(*) AS n FROM tech_posts WHERE member_id=? AND created>?",
    c.get("id"),
    Date.now() - DAY,
  );
  if ((n?.n ?? 0) >= HOUR_LIMIT) return fail(c, 429, "LIMIT_REACHED");
  if (
    v.parent &&
    !(await first(
      c.env.DB,
      "SELECT id FROM tech_posts WHERE id=? AND product=? AND kind='question' AND status='published'",
      v.parent,
      v.product,
    ))
  )
    return fail(c, 404, "NOT_FOUND");
  await run(
    c.env.DB,
    "INSERT INTO tech_posts(id,product,member_id,kind,parent_id,rating,body,created) VALUES (?,?,?,?,?,?,?,?)",
    crypto.randomUUID(),
    v.product,
    c.get("id"),
    v.kind,
    v.parent ?? null,
    v.rating ?? null,
    v.body,
    Date.now(),
  );
  return c.json({ ok: true, status: "pending" }, 201);
});
/** Removes everything Tech holds about this profile. The profile itself stays. */
member.post("/erase", async (c) => {
  const id = c.get("id");
  await c.env.DB.batch([
    ...["tech_library", "tech_alerts", "tech_builds", "tech_posts"].map((t) =>
      c.env.DB.prepare(`DELETE FROM ${t} WHERE member_id=?`).bind(id),
    ),
    c.env.DB.prepare(
      "UPDATE tech_corrections SET member_id=NULL WHERE member_id=?",
    ).bind(id),
  ]);
  return c.json({ ok: true });
});
tech.route("/member", member);
