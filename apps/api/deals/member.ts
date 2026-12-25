// Saved deals, alerts, votes and submissions. A member is a Utilora profile.
import { Hono, type Context } from "hono";
import { deleteCookie } from "hono/cookie";
import { z } from "zod";
import {
  canonicalUrl,
  DEAL_TYPE_IDS,
  linkFlags,
  plainText,
  titleKey,
  slugify,
  digest,
} from "@utilora/deals-engine";
import type { Bindings } from "../index.ts";
import { body, createPlayer, fail, nickname, player } from "../play.ts";
import { all, DAY, first, run } from "./db.ts";
import { sendEmail, siteOrigin } from "./email.ts";
import { human } from "./human.ts";
import { afterCoupon } from "./community.ts";
import { rescore } from "./pipeline.ts";
import { CARD, FROM, listDeals, type Card } from "./queries.ts";

export interface Member {
  member_id: string;
  country: string | null;
  frequency: string;
  max_per_day: number;
  keep_history: number;
  email: string | null;
  email_confirmed: number | null;
  reputation: number;
  role: "administrator" | "editor" | "moderator" | null;
  suspended: number;
}
export type MemberEnv = {
  Bindings: Bindings;
  Variables: { id: string; name: string; member: Member };
};
export const memberDeals = new Hono<MemberEnv>();
type C = Context<MemberEnv>;

async function load(db: D1Database, id: string) {
  const row = await first<Member>(
    db,
    "SELECT * FROM deal_members WHERE member_id=?",
    id,
  );
  if (row) return row;
  await run(
    db,
    "INSERT INTO deal_members(member_id,created) VALUES (?,?) ON CONFLICT DO NOTHING",
    id,
    Date.now(),
  );
  return (await first<Member>(
    db,
    "SELECT * FROM deal_members WHERE member_id=?",
    id,
  ))!;
}
memberDeals.post("/join", async (c) => {
  const v = await body(
    c,
    z.object({ nickname, token: z.string().max(3000).optional() }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (!(await human(c, v.token))) return fail(c, 400, "HUMAN_CHECK_FAILED");
  return c.json(
    { key: await createPlayer(c, v.nickname), nickname: v.nickname },
    201,
  );
});
memberDeals.get("/me", async (c) => {
  const p = await player(c);
  if (!p) return c.json({ member: null });
  const m = await load(c.env.DB, p.id);
  const [saved, unread, follows, owned] = await Promise.all([
    all<{ deal_id: string }>(
      c.env.DB,
      "SELECT deal_id FROM deal_saves WHERE member_id=? ORDER BY created DESC LIMIT 1000",
      p.id,
    ),
    first<{ n: number }>(
      c.env.DB,
      "SELECT COUNT(*) AS n FROM deal_notifications WHERE member_id=? AND read=0",
      p.id,
    ),
    all<{ kind: string; target: string }>(
      c.env.DB,
      "SELECT kind,target FROM deal_follows WHERE member_id=?",
      p.id,
    ),
    first<{ n: number }>(
      c.env.DB,
      "SELECT COUNT(*) AS n FROM deal_merchants WHERE owner_id=?",
      p.id,
    ),
  ]);
  return c.json({
    member: {
      ...view(m),
      nickname: p.nickname,
      saved: saved.map((s) => s.deal_id),
      unread: unread?.n ?? 0,
      follows,
      merchant: Boolean(owned?.n),
    },
  });
});
const view = (m: Member) => ({
  country: m.country,
  frequency: m.frequency,
  maxPerDay: m.max_per_day,
  keepHistory: Boolean(m.keep_history),
  email: m.email,
  emailConfirmed: Boolean(m.email_confirmed),
  reputation: m.reputation,
  role: m.role,
  suspended: Boolean(m.suspended),
});

/** Everything below needs a profile. */
export const signedIn = async (c: C, next: () => Promise<void>) => {
  const p = await player(c);
  if (!p) return fail(c, 401, "SIGNED_OUT");
  c.set("id", p.id);
  c.set("name", p.nickname);
  c.set("member", await load(c.env.DB, p.id));
  await next();
};
memberDeals.use("*", signedIn);
/** Public contributions stop for suspended members; their own data stays usable. */
async function mayPost(
  c: C,
  table: "deal_votes" | "deal_comments" | "deal_submissions",
  limit: number,
) {
  if (c.get("member").suspended) return fail(c, 401, "SUSPENDED");
  const n = await first<{ n: number }>(
    c.env.DB,
    `SELECT COUNT(*) AS n FROM ${table} WHERE member_id=? AND created>?`,
    c.get("id"),
    Date.now() - DAY,
  );
  return (n?.n ?? 0) >= limit ? fail(c, 429, "RATE_LIMITED") : null;
}
const dealId = z.string().regex(/^[\w-]{8,40}$/);
const liveDeal = (db: D1Database, id: string) =>
  first<{ id: string }>(
    db,
    "SELECT id FROM deals WHERE id=? AND state='published'",
    id,
  );

memberDeals.post("/prefs", async (c) => {
  const v = await body(
    c,
    z.object({
      country: z
        .string()
        .regex(/^[A-Z]{2}$/)
        .nullable()
        .optional(),
      frequency: z.enum(["instant", "daily", "weekly", "off"]).optional(),
      maxPerDay: z.number().int().min(1).max(50).optional(),
      keepHistory: z.boolean().optional(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const m = c.get("member");
  if (
    v.country &&
    !(await first(
      c.env.DB,
      "SELECT 1 FROM deal_countries WHERE code=?",
      v.country,
    ))
  )
    return fail(c, 400, "INVALID_INPUT");
  await run(
    c.env.DB,
    "UPDATE deal_members SET country=?,frequency=?,max_per_day=?,keep_history=? WHERE member_id=?",
    v.country === undefined ? m.country : v.country,
    v.frequency ?? m.frequency,
    v.maxPerDay ?? m.max_per_day,
    Number(v.keepHistory ?? Boolean(m.keep_history)),
    c.get("id"),
  );
  if (v.keepHistory === false)
    await run(
      c.env.DB,
      "DELETE FROM deal_views WHERE member_id=?",
      c.get("id"),
    );
  return c.json({ ok: true });
});
memberDeals.post("/email", async (c) => {
  if (!c.env.EMAIL || !c.env.DEALS_EMAIL_FROM)
    return c.json({ error: { code: "EMAIL_NOT_CONFIGURED" } }, 503);
  const v = await body(
    c,
    z.object({
      email: z.string().trim().toLowerCase().email().max(200).nullable(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (!v.email) {
    await run(
      c.env.DB,
      "UPDATE deal_members SET email=NULL,email_confirmed=NULL,email_token=NULL WHERE member_id=?",
      c.get("id"),
    );
    return c.json({ ok: true });
  }
  const sent = await first<{ email_sent: number | null }>(
    c.env.DB,
    "SELECT email_sent FROM deal_members WHERE member_id=?",
    c.get("id"),
  );
  if (Date.now() - (sent?.email_sent ?? 0) < 600_000)
    return fail(c, 429, "RATE_LIMITED");
  const token = crypto.randomUUID();
  await run(
    c.env.DB,
    "UPDATE deal_members SET email=?,email_confirmed=NULL,email_token=?,email_sent=? WHERE member_id=?",
    v.email,
    token,
    Date.now(),
    c.get("id"),
  );
  await sendEmail(c.env, v.email, "Confirm your address for deal alerts", [
    "Confirm this address to get your Utilora deal alerts by email:",
    `${siteOrigin(c.env)}/deals/alerts?confirm=${token}`,
  ]);
  return c.json({ ok: true }, 202);
});
memberDeals.post("/email/confirm", async (c) => {
  const v = await body(c, z.object({ token: z.string().uuid() }));
  const r =
    v &&
    (await run(
      c.env.DB,
      "UPDATE deal_members SET email_confirmed=? WHERE member_id=? AND email_token=?",
      Date.now(),
      c.get("id"),
      v.token,
    ));
  return r && r.meta.changes
    ? c.json({ ok: true })
    : fail(c, 404, "UNKNOWN_LINK");
});

// Saved deals and personal collections
memberDeals.get("/saves", async (c) => {
  const [items, collections] = await Promise.all([
    all<Card>(
      c.env.DB,
      `SELECT ${CARD} ${FROM} JOIN deal_saves v ON v.deal_id=d.id WHERE v.member_id=? AND d.state IN ('published','expired') ORDER BY v.created DESC LIMIT 200`,
      c.get("id"),
    ),
    all<{ id: string; name: string; deals: string | null }>(
      c.env.DB,
      "SELECT id,name,(SELECT group_concat(deal_id) FROM deal_collection_items i WHERE i.collection_id=k.id) AS deals FROM deal_collections k WHERE owner_id=? ORDER BY created",
      c.get("id"),
    ),
  ]);
  return c.json({
    items,
    collections: collections.map((k) => ({
      ...k,
      deals: k.deals?.split(",") ?? [],
    })),
  });
});
memberDeals.post("/save", async (c) => {
  const v = await body(c, z.object({ deal: dealId, saved: z.boolean() }));
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (v.saved) {
    if (!(await liveDeal(c.env.DB, v.deal))) return fail(c, 404, "NOT_FOUND");
    const n = await first<{ n: number }>(
      c.env.DB,
      "SELECT COUNT(*) AS n FROM deal_saves WHERE member_id=?",
      c.get("id"),
    );
    if ((n?.n ?? 0) >= 1000) return fail(c, 409, "TOO_MANY");
    await run(
      c.env.DB,
      "INSERT INTO deal_saves VALUES (?,?,?) ON CONFLICT DO NOTHING",
      c.get("id"),
      v.deal,
      Date.now(),
    );
  } else
    await run(
      c.env.DB,
      "DELETE FROM deal_saves WHERE member_id=? AND deal_id=?",
      c.get("id"),
      v.deal,
    );
  await run(
    c.env.DB,
    "UPDATE deals SET saves=(SELECT COUNT(*) FROM deal_saves WHERE deal_id=deals.id) WHERE id=?",
    v.deal,
  );
  await rescore(c.env.DB, [v.deal]);
  return c.json({ ok: true });
});
memberDeals.post("/collections", async (c) => {
  const v = await body(c, z.object({ name: z.string().trim().min(1).max(60) }));
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const n = await first<{ n: number }>(
    c.env.DB,
    "SELECT COUNT(*) AS n FROM deal_collections WHERE owner_id=?",
    c.get("id"),
  );
  if ((n?.n ?? 0) >= 50) return fail(c, 409, "TOO_MANY");
  const id = crypto.randomUUID();
  await run(
    c.env.DB,
    "INSERT INTO deal_collections(id,owner_id,name,created) VALUES (?,?,?,?)",
    id,
    c.get("id"),
    plainText(v.name, 60),
    Date.now(),
  );
  return c.json({ id }, 201);
});
memberDeals.post("/collections/:id", async (c) => {
  const v = await body(
    c,
    z.object({
      name: z.string().trim().min(1).max(60).optional(),
      add: dealId.optional(),
      remove: dealId.optional(),
      delete: z.literal(true).optional(),
    }),
  );
  const own = await first(
    c.env.DB,
    "SELECT 1 FROM deal_collections WHERE id=? AND owner_id=?",
    c.req.param("id"),
    c.get("id"),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (!own) return fail(c, 404, "NOT_FOUND");
  const id = c.req.param("id");
  if (v.delete)
    await run(c.env.DB, "DELETE FROM deal_collections WHERE id=?", id);
  if (v.name)
    await run(
      c.env.DB,
      "UPDATE deal_collections SET name=? WHERE id=?",
      plainText(v.name, 60),
      id,
    );
  if (v.add) {
    if (
      !(await first(
        c.env.DB,
        "SELECT 1 FROM deals WHERE id=? AND state IN ('published','expired')",
        v.add,
      ))
    )
      return fail(c, 404, "NOT_FOUND");
    await run(
      c.env.DB,
      "INSERT INTO deal_collection_items(collection_id,deal_id) VALUES (?,?) ON CONFLICT DO NOTHING",
      id,
      v.add,
    );
  }
  if (v.remove)
    await run(
      c.env.DB,
      "DELETE FROM deal_collection_items WHERE collection_id=? AND deal_id=?",
      id,
      v.remove,
    );
  return c.json({ ok: true });
});

// Follows, feed and recently viewed
memberDeals.post("/follow", async (c) => {
  const v = await body(
    c,
    z.object({
      kind: z.enum(["merchant", "brand", "category"]),
      target: z.string().regex(/^[a-z0-9-]{1,70}$/),
      on: z.boolean(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (v.on) {
    if (
      !(await first(
        c.env.DB,
        `SELECT 1 FROM ${{ merchant: "deal_merchants", brand: "deal_brands", category: "deal_categories" }[v.kind]} WHERE slug=?`,
        v.target,
      ))
    )
      return fail(c, 404, "NOT_FOUND");
    await run(
      c.env.DB,
      "INSERT INTO deal_follows SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM deal_follows WHERE member_id=?)<200 ON CONFLICT DO NOTHING",
      c.get("id"),
      v.kind,
      v.target,
      Date.now(),
      c.get("id"),
    );
  } else
    await run(
      c.env.DB,
      "DELETE FROM deal_follows WHERE member_id=? AND kind=? AND target=?",
      c.get("id"),
      v.kind,
      v.target,
    );
  return c.json({ ok: true });
});
memberDeals.get("/feed", async (c) => {
  const id = c.get("id");
  const country = c.get("member").country;
  const place = country
    ? "AND (d.availability!='countries' OR EXISTS (SELECT 1 FROM deal_country_map x WHERE x.deal_id=d.id AND x.country=? AND x.excluded=0))"
    : "";
  const items = await all<Card>(
    c.env.DB,
    `SELECT ${CARD} ${FROM} WHERE d.state='published' AND d.best_offer=1 AND (m.slug IN (SELECT target FROM deal_follows WHERE member_id=? AND kind='merchant') OR d.brand_id IN (SELECT target FROM deal_follows WHERE member_id=? AND kind='brand')
    OR d.id IN (SELECT deal_id FROM deal_category_map WHERE category_id IN (SELECT k.id FROM deal_categories k JOIN deal_follows f ON f.member_id=? AND f.kind='category' AND (k.slug=f.target OR k.parent_id=(SELECT id FROM deal_categories WHERE slug=f.target))))) ${place} ORDER BY d.discovered DESC,d.trend DESC LIMIT 48`,
    id,
    id,
    id,
    ...(country ? [country] : []),
  );
  return c.json({
    items,
    personal: items.length > 0,
    fallback: items.length
      ? []
      : (await listDeals(c.env.DB, { country: country ?? undefined }, 1, 12))
          .items,
  });
});
memberDeals.post("/view", async (c) => {
  const v = await body(c, z.object({ deal: dealId }));
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (c.get("member").keep_history)
    await run(
      c.env.DB,
      "INSERT INTO deal_views SELECT ?,id,? FROM deals WHERE id=? ON CONFLICT(member_id,deal_id) DO UPDATE SET seen=excluded.seen",
      c.get("id"),
      Date.now(),
      v.deal,
    );
  return c.json({ ok: true });
});
memberDeals.get("/history", async (c) => {
  const id = c.get("id");
  const [viewed, votes, submissions, comments] = await Promise.all([
    all<Card>(
      c.env.DB,
      `SELECT ${CARD} ${FROM} JOIN deal_views v ON v.deal_id=d.id WHERE v.member_id=? AND d.state IN ('published','expired') ORDER BY v.seen DESC LIMIT 24`,
      id,
    ),
    all(
      c.env.DB,
      "SELECT v.kind,v.value,v.created,d.title,d.slug FROM deal_votes v JOIN deals d ON d.id=v.deal_id WHERE v.member_id=? ORDER BY v.created DESC LIMIT 50",
      id,
    ),
    all(
      c.env.DB,
      "SELECT json_extract(s.payload,'$.title') AS title,s.status,s.decision,s.created,d.slug FROM deal_submissions s LEFT JOIN deals d ON d.id=s.deal_id AND d.state='published' WHERE s.member_id=? ORDER BY s.created DESC LIMIT 50",
      id,
    ),
    all(
      c.env.DB,
      "SELECT k.text,k.status,k.created,d.title,d.slug FROM deal_comments k JOIN deals d ON d.id=k.deal_id WHERE k.member_id=? ORDER BY k.created DESC LIMIT 50",
      id,
    ),
  ]);
  return c.json({ viewed, votes, submissions, comments });
});
memberDeals.post("/history/clear", async (c) => {
  await run(c.env.DB, "DELETE FROM deal_views WHERE member_id=?", c.get("id"));
  return c.json({ ok: true });
});

// Alerts and notifications
memberDeals.get("/alerts", async (c) => {
  const [alerts, notifications] = await Promise.all([
    all(
      c.env.DB,
      "SELECT a.id,a.kind,a.target,a.target_minor,a.currency,a.active,a.created,COALESCE((SELECT name FROM deal_products WHERE slug=a.target AND a.kind IN ('product','price_drop','target_price')),(SELECT name FROM deal_merchants WHERE slug=a.target AND a.kind='merchant'),(SELECT name FROM deal_categories WHERE slug=a.target AND a.kind='category')) AS name FROM deal_alerts a WHERE a.member_id=? ORDER BY a.created DESC",
      c.get("id"),
    ),
    all(
      c.env.DB,
      "SELECT n.id,n.title,n.read,n.created,d.slug FROM deal_notifications n LEFT JOIN deals d ON d.id=n.deal_id WHERE n.member_id=? ORDER BY n.created DESC LIMIT 100",
      c.get("id"),
    ),
  ]);
  return c.json({ alerts, notifications });
});
const KINDS = [
  "keyword",
  "merchant",
  "brand",
  "category",
  "product",
  "free",
  "software",
  "price_drop",
  "target_price",
  "saved_expiring",
] as const;
const TARGETS: Partial<Record<(typeof KINDS)[number], string>> = {
  merchant: "deal_merchants",
  brand: "deal_brands",
  category: "deal_categories",
  product: "deal_products",
  price_drop: "deal_products",
  target_price: "deal_products",
};
memberDeals.post("/alerts", async (c) => {
  const v = await body(
    c,
    z.object({
      kind: z.enum(KINDS),
      target: z.string().trim().max(100).default(""),
      targetMinor: z.number().int().positive().max(1e10).optional(),
      currency: z
        .string()
        .regex(/^[A-Z]{3}$/)
        .optional(),
    }),
  );
  if (
    !v ||
    (v.kind === "keyword" && v.target.length < 3) ||
    (v.kind === "target_price" && !(v.targetMinor && v.currency))
  )
    return fail(c, 400, "INVALID_INPUT");
  const table = TARGETS[v.kind];
  if (
    table &&
    !(await first(c.env.DB, `SELECT 1 FROM ${table} WHERE slug=?`, v.target))
  )
    return fail(c, 404, "NOT_FOUND");
  const target = table || v.kind === "keyword" ? v.target : "";
  if (
    await first(
      c.env.DB,
      "SELECT 1 FROM deal_alerts WHERE member_id=? AND kind=? AND target=?",
      c.get("id"),
      v.kind,
      target,
    )
  )
    return fail(c, 409, "ALREADY_EXISTS");
  const n = await first<{ n: number }>(
    c.env.DB,
    "SELECT COUNT(*) AS n FROM deal_alerts WHERE member_id=?",
    c.get("id"),
  );
  if ((n?.n ?? 0) >= 30) return fail(c, 409, "TOO_MANY");
  const id = crypto.randomUUID();
  await run(
    c.env.DB,
    "INSERT INTO deal_alerts(id,member_id,kind,target,target_minor,currency,last_checked,created) VALUES (?,?,?,?,?,?,?,?)",
    id,
    c.get("id"),
    v.kind,
    target,
    v.targetMinor ?? null,
    v.currency ?? null,
    Date.now(),
    Date.now(),
  );
  return c.json({ id }, 201);
});
memberDeals.post("/alerts/:id", async (c) => {
  const v = await body(
    c,
    z.object({
      active: z.boolean().optional(),
      delete: z.literal(true).optional(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const r = v.delete
    ? await run(
        c.env.DB,
        "DELETE FROM deal_alerts WHERE id=? AND member_id=?",
        c.req.param("id"),
        c.get("id"),
      )
    : await run(
        c.env.DB,
        "UPDATE deal_alerts SET active=?,last_checked=? WHERE id=? AND member_id=?",
        Number(v.active ?? true),
        Date.now(),
        c.req.param("id"),
        c.get("id"),
      );
  return r.meta.changes ? c.json({ ok: true }) : fail(c, 404, "NOT_FOUND");
});
memberDeals.post("/notifications/read", async (c) => {
  await run(
    c.env.DB,
    "UPDATE deal_notifications SET read=1 WHERE member_id=?",
    c.get("id"),
  );
  return c.json({ ok: true });
});

// Votes, comments and submissions
memberDeals.get("/votes/:deal", async (c) =>
  c.json(
    await all(
      c.env.DB,
      "SELECT kind,value FROM deal_votes WHERE member_id=? AND deal_id=?",
      c.get("id"),
      c.req.param("deal"),
    ),
  ),
);
memberDeals.post("/vote", async (c) => {
  const v = await body(
    c,
    z.object({
      deal: dealId,
      kind: z.enum(["vote", "coupon"]),
      value: z.union([z.literal(-1), z.literal(0), z.literal(1)]),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const stop = await mayPost(c, "deal_votes", 100);
  if (stop) return stop;
  if (!(await liveDeal(c.env.DB, v.deal))) return fail(c, 404, "NOT_FOUND");
  if (v.value === 0)
    await run(
      c.env.DB,
      "DELETE FROM deal_votes WHERE deal_id=? AND member_id=? AND kind=?",
      v.deal,
      c.get("id"),
      v.kind,
    );
  else
    await run(
      c.env.DB,
      "INSERT INTO deal_votes VALUES (?,?,?,?,?) ON CONFLICT(deal_id,member_id,kind) DO UPDATE SET value=excluded.value,created=excluded.created",
      v.deal,
      c.get("id"),
      v.kind,
      v.value,
      Date.now(),
    );
  if (v.kind === "coupon") await afterCoupon(c.env.DB, v.deal);
  else {
    await run(
      c.env.DB,
      "UPDATE deals SET votes_up=(SELECT COUNT(*) FROM deal_votes WHERE deal_id=deals.id AND kind='vote' AND value=1),votes_down=(SELECT COUNT(*) FROM deal_votes WHERE deal_id=deals.id AND kind='vote' AND value=-1) WHERE id=?",
      v.deal,
    );
    await rescore(c.env.DB, [v.deal]);
  }
  return c.json(
    (await first(
      c.env.DB,
      "SELECT votes_up,votes_down FROM deals WHERE id=?",
      v.deal,
    ))!,
  );
});
memberDeals.post("/comment", async (c) => {
  const v = await body(
    c,
    z.object({ deal: dealId, text: z.string().trim().min(3).max(800) }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const stop = await mayPost(c, "deal_comments", 20);
  if (stop) return stop;
  if (!(await liveDeal(c.env.DB, v.deal))) return fail(c, 404, "NOT_FOUND");
  const text = plainText(v.text, 800);
  if (
    await first(
      c.env.DB,
      "SELECT 1 FROM deal_comments WHERE member_id=? AND text=?",
      c.get("id"),
      text,
    )
  )
    return fail(c, 409, "ALREADY_EXISTS");
  // Links and first comments wait for a moderator.
  const status =
    c.get("member").reputation >= 3 &&
    !/https?:|www\.|\.(com|net|io|xyz)\b/i.test(text)
      ? "published"
      : "pending";
  await run(
    c.env.DB,
    "INSERT INTO deal_comments(id,deal_id,member_id,text,status,created) VALUES (?,?,?,?,?,?)",
    crypto.randomUUID(),
    v.deal,
    c.get("id"),
    text,
    status,
    Date.now(),
  );
  return c.json({ status }, 201);
});
memberDeals.post("/comments/:id/helpful", async (c) => {
  const k = await first<{ member_id: string }>(
    c.env.DB,
    "SELECT member_id FROM deal_comments WHERE id=? AND status='published'",
    c.req.param("id"),
  );
  if (!k) return fail(c, 404, "NOT_FOUND");
  if (k.member_id === c.get("id")) return fail(c, 409, "OWN_COMMENT");
  await run(
    c.env.DB,
    "INSERT INTO deal_helpful VALUES (?,?) ON CONFLICT DO NOTHING",
    c.req.param("id"),
    c.get("id"),
  );
  await run(
    c.env.DB,
    "UPDATE deal_comments SET helpful=(SELECT COUNT(*) FROM deal_helpful WHERE comment_id=deal_comments.id) WHERE id=?",
    c.req.param("id"),
  );
  return c.json(
    (await first(
      c.env.DB,
      "SELECT helpful FROM deal_comments WHERE id=?",
      c.req.param("id"),
    ))!,
  );
});
const price = z
  .string()
  .trim()
  .regex(/^\d{1,9}(\.\d{1,2})?$/)
  .optional();
export const submission = z
  .object({
    title: z.string().trim().min(5).max(160),
    url: z.string().max(1000),
    merchant: z.string().trim().min(2).max(80),
    summary: z.string().trim().min(10).max(800),
    type: z.enum(DEAL_TYPE_IDS),
    category: z.string().regex(/^[a-z0-9-]{1,60}$/),
    price,
    original: price,
    currency: z
      .string()
      .regex(/^[A-Z]{3}$/)
      .optional(),
    coupon: z.string().trim().max(40).optional(),
    expires: z
      .string()
      .regex(/^\d{4}-\d\d-\d\d$/)
      .optional(),
    countries: z
      .array(z.string().regex(/^[A-Z]{2}$/))
      .max(60)
      .optional(),
    cardRequired: z.boolean().optional(),
    subscriptionRequired: z.boolean().optional(),
    student: z.boolean().optional(),
    startup: z.boolean().optional(),
    eligibility: z.string().trim().max(400).optional(),
    redemption: z.string().trim().max(1000).optional(),
    terms: z.string().trim().max(800).optional(),
    image: z.string().uuid().optional(),
    token: z.string().max(3000).optional(),
  })
  .strict();
export type Submission = z.infer<typeof submission>;
/** Automatic checks that a moderator sees next to the submission. */
export async function submissionFlags(
  db: D1Database,
  v: Submission,
  url: string,
) {
  const flags = linkFlags(url);
  const twin = await first<{ slug: string }>(
    db,
    "SELECT slug FROM deals WHERE (url=? OR fingerprint=?) AND state IN ('published','review')",
    url,
    await digest(`${slugify(v.merchant, 60)}|${titleKey(v.title)}`, 24),
  );
  if (twin) flags.push(`looks like the existing offer ${twin.slug}`);
  const blocked = await first(
    db,
    "SELECT 1 FROM deal_merchants WHERE slug=? AND status='blocked'",
    slugify(v.merchant, 60),
  );
  if (blocked) flags.push("the merchant is blocked");
  if (v.expires && Date.parse(`${v.expires}T23:59:59Z`) < Date.now())
    flags.push("the end date has passed");
  return flags;
}
memberDeals.post("/submit", async (c) => {
  const v = await body(c, submission);
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const { token, ...offer } = v;
  if (!(await human(c, token))) return fail(c, 400, "HUMAN_CHECK_FAILED");
  const url = canonicalUrl(v.url);
  if (!url) return fail(c, 400, "INVALID_LINK");
  const stop = await mayPost(
    c,
    "deal_submissions",
    c.get("member").reputation >= 10 ? 30 : 5,
  );
  if (stop) return stop;
  if (
    await first(
      c.env.DB,
      "SELECT 1 FROM deal_submissions WHERE url=? AND status='pending'",
      url,
    )
  )
    return fail(c, 409, "ALREADY_EXISTS");
  await run(
    c.env.DB,
    "INSERT INTO deal_submissions(id,member_id,kind,payload,url,flags,created) VALUES (?,?,'community',?,?,?,?)",
    crypto.randomUUID(),
    c.get("id"),
    JSON.stringify({ ...offer, image: undefined }),
    url,
    JSON.stringify(await submissionFlags(c.env.DB, v, url)),
    Date.now(),
  );
  return c.json({ status: "pending" }, 201);
});

// Privacy
memberDeals.get("/export", async (c) => {
  const id = c.get("id");
  const table = (name: string, columns: string) =>
    all(c.env.DB, `SELECT ${columns} FROM ${name} WHERE member_id=?`, id);
  return c.json(
    {
      profile: { nickname: c.get("name"), ...view(c.get("member")) },
      saves: await table("deal_saves", "deal_id,created"),
      follows: await table("deal_follows", "kind,target,created"),
      alerts: await table(
        "deal_alerts",
        "kind,target,target_minor,currency,active,created",
      ),
      views: await table("deal_views", "deal_id,seen"),
      votes: await table("deal_votes", "deal_id,kind,value,created"),
      comments: await table("deal_comments", "deal_id,text,status,created"),
      submissions: await table("deal_submissions", "payload,status,created"),
      notifications: await table("deal_notifications", "title,read,created"),
      collections: await all(
        c.env.DB,
        "SELECT name,(SELECT group_concat(deal_id) FROM deal_collection_items i WHERE i.collection_id=k.id) AS deals FROM deal_collections k WHERE owner_id=?",
        id,
      ),
    },
    200,
    { "Content-Disposition": 'attachment; filename="utilora-deals.json"' },
  );
});
/** Removes the deals data, or with `everything` the whole Utilora profile. */
memberDeals.post("/delete", async (c) => {
  const v = await body(c, z.object({ everything: z.boolean() }));
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const id = c.get("id");
  const saved = await all<{ id: string }>(
    c.env.DB,
    "SELECT DISTINCT deal_id AS id FROM deal_saves WHERE member_id=? UNION SELECT deal_id FROM deal_votes WHERE member_id=?",
    id,
    id,
  );
  await c.env.DB.batch([
    ...[
      "deal_saves",
      "deal_views",
      "deal_follows",
      "deal_alerts",
      "deal_notifications",
      "deal_votes",
      "deal_helpful",
      "deal_comments",
      "deal_claims",
    ].map((t) =>
      c.env.DB.prepare(`DELETE FROM ${t} WHERE member_id=?`).bind(id),
    ),
    c.env.DB.prepare("DELETE FROM deal_collections WHERE owner_id=?").bind(id),
    c.env.DB.prepare(
      "DELETE FROM deal_submissions WHERE member_id=? AND status!='approved'",
    ).bind(id),
    c.env.DB.prepare(
      "UPDATE deal_submissions SET member_id=NULL WHERE member_id=?",
    ).bind(id),
    c.env.DB.prepare(
      "UPDATE deal_reports SET member_id=NULL,reporter='removed:'||id WHERE member_id=?",
    ).bind(id),
    c.env.DB.prepare(
      "UPDATE deal_merchants SET owner_id=NULL WHERE owner_id=?",
    ).bind(id),
    c.env.DB.prepare("DELETE FROM deal_members WHERE member_id=?").bind(id),
    c.env.DB.prepare(
      "UPDATE deals SET saves=(SELECT COUNT(*) FROM deal_saves WHERE deal_id=deals.id),votes_up=(SELECT COUNT(*) FROM deal_votes WHERE deal_id=deals.id AND kind='vote' AND value=1),votes_down=(SELECT COUNT(*) FROM deal_votes WHERE deal_id=deals.id AND kind='vote' AND value=-1) WHERE id IN (SELECT value FROM json_each(?))",
    ).bind(JSON.stringify(saved.map((s) => s.id))),
    ...(v.everything
      ? [
          "DELETE FROM play_scores WHERE player_id=?",
          "DELETE FROM play_runs WHERE player_id=?",
          "DELETE FROM play_players WHERE id=?",
        ].map((sql) => c.env.DB.prepare(sql).bind(id))
      : []),
  ]);
  if (v.everything) deleteCookie(c, "utilora_play", { path: "/" });
  return c.json({ ok: true });
});
