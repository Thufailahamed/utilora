// Desk for staff. The operator token is an administrator; members can hold a role.
import { Hono, type Context } from "hono";
import { z } from "zod";
import {
  canonicalUrl,
  DEAL_TYPE_IDS,
  DEFAULT_WEIGHTS,
  linkFlags,
  plainText,
  rootDomain,
  slugify,
  toMinor,
  type RawOffer,
  type SourceRow,
} from "@utilora/deals-engine";
import {
  CHEAPSHARK_STORES,
  parseRows,
  rowToOffer,
  safeFetch,
} from "@utilora/deals-engine/server";
import type { Bindings } from "../index.ts";
import { body, fail } from "../play.ts";
import {
  all,
  audit,
  bulk,
  DAY,
  first,
  run,
  saveSetting,
  setting,
  touch,
  weights,
} from "./db.ts";
import { reputation } from "./community.ts";
import { signedIn, type Submission, type MemberEnv } from "./member.ts";
import { dispatch, startJob, stepJob } from "./jobs.ts";
import { bestOffer, ingest, inUsd, rescore } from "./pipeline.ts";

const RANK = { moderator: 1, editor: 2, administrator: 3 } as const;
type Role = keyof typeof RANK;
type Env = { Bindings: Bindings; Variables: { role: Role; actor: string } };
type C = Context<Env>;
const desk = new Hono<Env>();
const need = (role: Role) => async (c: C, next: () => Promise<void>) =>
  RANK[c.get("role")] >= RANK[role]
    ? next()
    : c.json({ error: { code: "FORBIDDEN" } }, 403);
const log = (c: C, action: string, target: string) =>
  audit(c.env.DB, c.get("actor"), action, target);
const ok = async (c: C, action: string, target: string) => {
  await Promise.all([log(c, action, target), touch(c.env.DB)]);
  return c.json({ ok: true });
};
/** Handlers with a guard in front lose the route type, so the parameter is read here. */
const param = (c: Context, name: string) => c.req.param(name) ?? "";
const page = (c: C) =>
  Math.max(0, (Math.trunc(Number(c.req.query("page"))) || 1) - 1) * 50;
const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(70);

desk.get("/overview", async (c) => {
  const db = c.env.DB;
  const now = Date.now();
  const [states, bySource, counts, clicks, topSearches, empty] =
    await Promise.all([
      all(db, "SELECT state,COUNT(*) AS n FROM deals GROUP BY state"),
      all(
        db,
        "SELECT s.name,COUNT(*) AS n FROM deals d JOIN deal_sources s ON s.id=d.source_id WHERE d.state='published' GROUP BY s.id ORDER BY n DESC",
      ),
      first(
        db,
        `SELECT (SELECT COUNT(*) FROM deal_submissions WHERE status='pending') AS submissions,(SELECT COUNT(*) FROM deal_reports WHERE status='open') AS reports,(SELECT COUNT(*) FROM deal_comments WHERE status='pending') AS comments,
      (SELECT COUNT(*) FROM deal_claims WHERE status='pending') AS claims,(SELECT COUNT(*) FROM deal_members) AS members,(SELECT COUNT(*) FROM deal_merchants WHERE status='active') AS merchants,(SELECT COUNT(*) FROM deal_newsletter WHERE confirmed IS NOT NULL) AS readers,
      (SELECT COUNT(*) FROM deals WHERE state='published' AND expires BETWEEN ? AND ?) AS ending,(SELECT COUNT(*) FROM deals WHERE discovered>?) AS added`,
        now,
        now + 7 * DAY,
        now - 7 * DAY,
      ),
      all(
        db,
        "SELECT created/86400000 AS day,COUNT(*) AS n FROM deal_clicks WHERE created>? GROUP BY day ORDER BY day",
        now - 14 * DAY,
      ),
      all(
        db,
        "SELECT term,SUM(hits) AS n FROM deal_searches WHERE day>? GROUP BY term ORDER BY n DESC LIMIT 10",
        Math.floor(now / DAY) - 7,
      ),
      all(
        db,
        "SELECT term,SUM(hits) AS n FROM deal_searches WHERE day>? AND results=0 GROUP BY term ORDER BY n DESC LIMIT 10",
        Math.floor(now / DAY) - 7,
      ),
    ]);
  return c.json({
    role: c.get("role"),
    states,
    bySource,
    counts,
    clicks,
    topSearches,
    emptySearches: empty,
  });
});
desk.get("/health", async (c) => {
  const db = c.env.DB;
  const now = Date.now();
  const [sources, jobs, stale] = await Promise.all([
    all(
      db,
      "SELECT id,name,enabled,permission,failures,last_error,last_success,next_run FROM deal_sources WHERE adapter!='none' ORDER BY failures DESC,name",
    ),
    all(
      db,
      "SELECT state,COUNT(*) AS n FROM deal_jobs WHERE created>? GROUP BY state",
      now - 7 * DAY,
    ),
    first<{ n: number }>(
      db,
      "SELECT COUNT(*) AS n FROM deals WHERE state='published' AND (last_verified IS NULL OR last_verified<?)",
      now - 30 * DAY,
    ),
  ]);
  return c.json({
    sources,
    jobs,
    notCheckedFor30Days: stale?.n ?? 0,
    services: {
      queue: Boolean(c.env.DEALS_QUEUE),
      images: Boolean(c.env.DEAL_IMAGES),
      email: Boolean(c.env.EMAIL && c.env.DEALS_EMAIL_FROM),
      turnstile: Boolean(c.env.TURNSTILE_SECRET),
      rates:
        (
          await first<{ as_of: string }>(
            db,
            "SELECT as_of FROM deal_rates LIMIT 1",
          )
        )?.as_of ?? null,
    },
  });
});

// Deals
desk.get("/deals", async (c) => {
  const q = c.req.query();
  const parts = ["1=1"];
  const values: unknown[] = [];
  for (const [key, column] of [
    ["state", "d.state"],
    ["source", "d.source_id"],
    ["verification", "d.verification"],
    ["category", "d.category_id"],
    ["merchant", "d.merchant_id"],
  ] as const)
    if (q[key]) {
      parts.push(`${column}=?`);
      values.push(q[key]);
    }
  if (q.q) {
    parts.push("d.title LIKE ?");
    values.push(`%${q.q.slice(0, 80).replace(/[%_]/g, "")}%`);
  }
  const sql = parts.join(" AND ");
  const [items, total] = await Promise.all([
    all(
      c.env.DB,
      `SELECT d.id,d.slug,d.title,d.state,d.state_reason,d.verification,d.type,d.price_minor,d.currency,d.discount_pct,d.expires,d.last_verified,d.score,d.clicks,d.featured,d.locked,m.name AS merchant,s.name AS source,d.url FROM deals d JOIN deal_merchants m ON m.id=d.merchant_id JOIN deal_sources s ON s.id=d.source_id WHERE ${sql} ORDER BY d.updated DESC,d.id LIMIT 50 OFFSET ?`,
      ...values,
      page(c),
    ),
    first<{ n: number }>(
      c.env.DB,
      `SELECT COUNT(*) AS n FROM deals d WHERE ${sql}`,
      ...values,
    ),
  ]);
  return c.json({ items, total: total?.n ?? 0 });
});
desk.get("/deals/:id", async (c) => {
  const id = param(c, "id");
  const deal = await first(c.env.DB, "SELECT * FROM deals WHERE id=?", id);
  if (!deal) return fail(c, 404, "NOT_FOUND");
  return c.json({
    deal,
    coupons: await all(
      c.env.DB,
      "SELECT * FROM deal_coupons WHERE deal_id=?",
      id,
    ),
    countries: await all(
      c.env.DB,
      "SELECT country,excluded FROM deal_country_map WHERE deal_id=?",
      id,
    ),
    checks: await all(
      c.env.DB,
      "SELECT * FROM deal_verifications WHERE deal_id=? ORDER BY created DESC LIMIT 20",
      id,
    ),
    reports: await all(
      c.env.DB,
      "SELECT reason,note,status,created FROM deal_reports WHERE deal_id=? ORDER BY created DESC LIMIT 20",
      id,
    ),
    links: await all(
      c.env.DB,
      "SELECT l.*,p.network_id FROM deal_affiliate_links l JOIN deal_programs p ON p.id=l.program_id WHERE l.deal_id=?",
      id,
    ),
  });
});
const nullable = (max: number) =>
  z.string().trim().max(max).nullable().optional();
const edit = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  summary: z.string().trim().min(10).max(300).optional(),
  body: z.string().trim().max(3000).optional(),
  url: z.string().max(1000).optional(),
  type: z.enum(DEAL_TYPE_IDS).optional(),
  category: z.string().max(60).optional(),
  price: nullable(12),
  original: nullable(12),
  currency: z
    .string()
    .regex(/^[A-Z]{3}$/)
    .nullable()
    .optional(),
  expires: z
    .string()
    .regex(/^\d{4}-\d\d-\d\d$/)
    .nullable()
    .optional(),
  countries: z
    .array(z.string().regex(/^[A-Z]{2}$/))
    .max(80)
    .optional(),
  availability: z.enum(["global", "countries", "unknown"]).optional(),
  eligibility: nullable(400),
  terms: nullable(800),
  redemption: nullable(1500),
  subscription_note: nullable(300),
  shipping: nullable(200),
  seo_title: nullable(70),
  seo_description: nullable(170),
  permanent: z.boolean().nullable().optional(),
  card_required: z.boolean().nullable().optional(),
  subscription_required: z.boolean().nullable().optional(),
  auto_renews: z.boolean().nullable().optional(),
  student: z.boolean().optional(),
  startup: z.boolean().optional(),
  featured: z.boolean().optional(),
  locked: z.boolean().optional(),
  coupon: z.string().trim().max(40).nullable().optional(),
});
desk.post("/deals/:id", need("editor"), async (c) => {
  const id = param(c, "id");
  if (id === "bulk") return bulkDeals(c);
  const v = await body(c, edit);
  const old = await first<{
    currency: string | null;
    price_minor: number | null;
    original_minor: number | null;
    product_id: string | null;
  }>(
    c.env.DB,
    "SELECT currency,price_minor,original_minor,product_id FROM deals WHERE id=?",
    id,
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (!old) return fail(c, 404, "NOT_FOUND");
  const set: Record<string, unknown> = {};
  const TEXT = [
    "title",
    "summary",
    "body",
    "eligibility",
    "terms",
    "redemption",
    "subscription_note",
    "shipping",
    "seo_title",
    "seo_description",
  ] as const;
  for (const key of TEXT)
    if (v[key] !== undefined)
      set[key] = v[key] === null ? null : plainText(v[key], 3000);
  for (const key of [
    "permanent",
    "card_required",
    "subscription_required",
    "auto_renews",
    "student",
    "startup",
    "featured",
  ] as const)
    if (v[key] !== undefined)
      set[key] = v[key] === null ? null : Number(v[key]);
  if (v.url !== undefined) {
    const url = canonicalUrl(v.url);
    if (!url || linkFlags(url).length) return fail(c, 400, "INVALID_LINK");
    set.url = url;
  }
  if (v.type) set.type = v.type;
  if (v.category) {
    if (
      !(await first(
        c.env.DB,
        "SELECT 1 FROM deal_categories WHERE id=? AND merged_into IS NULL",
        v.category,
      ))
    )
      return fail(c, 400, "UNKNOWN_CATEGORY");
    set.category_id = v.category;
  }
  if (v.expires !== undefined)
    set.expires = v.expires ? Date.parse(`${v.expires}T23:59:59Z`) : null;
  if (
    v.price !== undefined ||
    v.original !== undefined ||
    v.currency !== undefined
  ) {
    const currency = v.currency === undefined ? old.currency : v.currency;
    const minor = (given: string | null | undefined, kept: number | null) =>
      given === undefined
        ? kept
        : given && currency
          ? toMinor(given, currency)
          : null;
    const price = minor(v.price, old.price_minor);
    const original = minor(v.original, old.original_minor);
    if (
      (v.price && price === null) ||
      (v.original && original === null) ||
      (price !== null && original !== null && price > original)
    )
      return fail(c, 400, "INVALID_PRICE");
    const rate =
      currency === "USD"
        ? 1
        : (
            await first<{ per_usd: number }>(
              c.env.DB,
              "SELECT per_usd FROM deal_rates WHERE currency=?",
              currency,
            )
          )?.per_usd;
    Object.assign(set, {
      currency,
      price_minor: price,
      original_minor: original,
      price_usd: inUsd(
        price,
        currency,
        new Map(currency && rate ? [[currency, rate]] : []),
      ),
      discount_pct:
        price !== null && original
          ? Math.round((1 - price / original) * 1000) / 10
          : null,
      discount_minor:
        price !== null && original !== null ? original - price : null,
    });
  }
  if (v.availability) set.availability = v.availability;
  if (v.countries)
    set.availability = v.countries.length
      ? "countries"
      : (v.availability ?? "unknown");
  // Edited offers are locked, so the next feed run does not undo the change.
  set.locked = Number(v.locked ?? true);
  set.updated = Date.now();
  const names = Object.keys(set);
  await run(
    c.env.DB,
    `UPDATE deals SET ${names.map((n) => `${n}=?`).join(",")} WHERE id=?`,
    ...names.map((n) => set[n]),
    id,
  );
  if (v.countries)
    await c.env.DB.batch([
      c.env.DB.prepare("DELETE FROM deal_country_map WHERE deal_id=?").bind(id),
      ...(v.countries.length
        ? [
            bulk(
              c.env.DB,
              "deal_country_map",
              ["deal_id", "country"],
              v.countries.map((country) => ({ deal_id: id, country })),
              "ON CONFLICT DO NOTHING",
            ),
          ]
        : []),
    ]);
  if (v.category)
    await run(
      c.env.DB,
      "INSERT INTO deal_category_map VALUES (?,?) ON CONFLICT DO NOTHING",
      id,
      v.category,
    );
  if (v.coupon !== undefined) {
    await run(
      c.env.DB,
      "DELETE FROM deal_coupons WHERE deal_id=? AND code!=?",
      id,
      v.coupon ?? "",
    );
    if (v.coupon)
      await run(
        c.env.DB,
        "INSERT INTO deal_coupons(id,deal_id,code) VALUES (?,?,?) ON CONFLICT DO NOTHING",
        crypto.randomUUID(),
        id,
        v.coupon,
      );
  }
  await c.env.DB.batch([
    c.env.DB.prepare("DELETE FROM deal_search WHERE deal_id=?").bind(id),
    c.env.DB.prepare(
      "INSERT INTO deal_search SELECT d.id,d.title,m.name,COALESCE((SELECT group_concat(tag,' ') FROM deal_tags WHERE deal_id=d.id),'')||' '||COALESCE((SELECT group_concat(category_id,' ') FROM deal_category_map WHERE deal_id=d.id),''),d.summary FROM deals d JOIN deal_merchants m ON m.id=d.merchant_id WHERE d.id=?",
    ).bind(id),
    ...(old.product_id ? [bestOffer(c.env.DB, [old.product_id])] : []),
  ]);
  await rescore(c.env.DB, [id]);
  return ok(c, "deal.edit", id);
});
const ACTIONS = {
  publish:
    "state='published',state_reason=NULL,verification=CASE WHEN verification IN ('reported_invalid','rejected','expired') THEN 'source_checked' ELSE verification END",
  reject: "state='rejected',verification='rejected'",
  disable: "state='disabled'",
  expire:
    "state='expired',verification='expired',state_reason='An editor ended this offer.'",
  feature: "featured=1",
  unfeature: "featured=0",
  unlock: "locked=0",
  verify: "verification='source_checked'",
  unverify: "verification='pending',last_verified=NULL",
} as const;
async function bulkDeals(c: C) {
  const v = await body(
    c,
    z.object({
      ids: z.array(z.string().max(40)).min(1).max(500),
      action: z.enum(["category", ...Object.keys(ACTIONS)]),
      reason: z.string().trim().max(300).optional(),
      category: z.string().max(60).optional(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const ids = JSON.stringify(v.ids);
  const now = Date.now();
  if (v.action === "category") {
    if (
      !v.category ||
      !(await first(
        c.env.DB,
        "SELECT 1 FROM deal_categories WHERE id=?",
        v.category,
      ))
    )
      return fail(c, 400, "UNKNOWN_CATEGORY");
    await run(
      c.env.DB,
      "UPDATE deals SET category_id=?,locked=1,updated=? WHERE id IN (SELECT value FROM json_each(?))",
      v.category,
      now,
      ids,
    );
    await run(
      c.env.DB,
      "INSERT INTO deal_category_map SELECT value,? FROM json_each(?) WHERE 1 ON CONFLICT DO NOTHING",
      v.category,
      ids,
    );
  } else {
    // An ended offer needs a new end date before it can come back.
    const guard =
      v.action === "publish" ? `AND (expires IS NULL OR expires>${now})` : "";
    await run(
      c.env.DB,
      `UPDATE deals SET ${ACTIONS[v.action as keyof typeof ACTIONS]},updated=? WHERE id IN (SELECT value FROM json_each(?)) ${guard}`,
      now,
      ids,
    );
    if (v.reason && ["reject", "disable"].includes(v.action))
      await run(
        c.env.DB,
        "UPDATE deals SET state_reason=? WHERE id IN (SELECT value FROM json_each(?))",
        v.reason,
        ids,
      );
    if (v.action === "verify" || v.action === "publish") {
      await run(
        c.env.DB,
        "UPDATE deals SET last_verified=? WHERE id IN (SELECT value FROM json_each(?)) AND state='published'",
        now,
        ids,
      );
      await run(
        c.env.DB,
        "UPDATE deal_reports SET status='dismissed' WHERE status='open' AND deal_id IN (SELECT value FROM json_each(?))",
        ids,
      );
      await bulk(
        c.env.DB,
        "deal_verifications",
        ["id", "deal_id", "method", "outcome", "evidence", "actor", "created"],
        v.ids.map((deal_id) => ({
          id: crypto.randomUUID(),
          deal_id,
          method: "manual",
          outcome: "source_checked",
          evidence: v.reason || "Checked by a member of staff.",
          actor: c.get("actor"),
          created: now,
        })),
      )
        .run()
        .catch(() => null);
    }
    await bestOffer(
      c.env.DB,
      (
        await all<{ p: string }>(
          c.env.DB,
          "SELECT DISTINCT product_id AS p FROM deals WHERE product_id IS NOT NULL AND id IN (SELECT value FROM json_each(?))",
          ids,
        )
      ).map((r) => r.p),
    ).run();
  }
  await rescore(c.env.DB, v.ids);
  return ok(
    c,
    `deals.${v.action}`,
    `${v.ids.length}: ${v.ids.slice(0, 5).join(",")}`,
  );
}
const sourceRow = (db: D1Database, id: string) =>
  first<SourceRow>(db, "SELECT * FROM deal_sources WHERE id=?", id);
desk.post("/create", need("editor"), async (c) => {
  const v = await body(
    c,
    z.object({ offer: z.record(z.string(), z.unknown()) }),
  );
  const offer = v && rowToOffer(v.offer, {}, false);
  if (!offer) return fail(c, 400, "INVALID_INPUT");
  offer.evidence = {
    method: "manual",
    text:
      plainText(v.offer.evidence ?? "", 300) ||
      "Entered and checked by an editor.",
    url: offer.url,
  };
  const r = await ingest(
    c.env.DB,
    (await sourceRow(c.env.DB, "editor"))!,
    [offer],
    Date.now(),
    { publish: true },
  );
  await log(c, "deal.create", r.ids[0] ?? offer.title);
  await touch(c.env.DB);
  return r.ids.length
    ? c.json({ id: r.ids[0], review: r.review > 0 }, 201)
    : c.json(
        { error: { code: "NOT_STORED", detail: r.records[0]?.detail } },
        409,
      );
});
desk.post("/import", need("editor"), async (c) => {
  const v = await body(
    c,
    z.object({
      format: z.enum(["csv", "json", "rss"]),
      text: z.string().min(2).max(3_500_000),
      map: z.record(z.string(), z.string()).optional(),
      publish: z.boolean().default(false),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  let rows;
  try {
    rows = parseRows(v.text, v.format).slice(0, 1000);
  } catch {
    return fail(c, 400, "UNREADABLE_FILE");
  }
  const offers = rows
    .map((r) => rowToOffer(r, v.map, !v.publish))
    .filter((o): o is RawOffer => o !== null);
  const r = await ingest(
    c.env.DB,
    (await sourceRow(c.env.DB, "editor"))!,
    offers,
    Date.now(),
    { publish: v.publish },
  );
  await log(c, "import", `${v.format}: ${offers.length}`);
  await touch(c.env.DB);
  return c.json({
    rows: rows.length,
    unreadable: rows.length - offers.length,
    created: r.created,
    updated: r.updated,
    duplicates: r.duplicates,
    review: r.review,
    rejected: r.rejected,
    records: r.records.slice(0, 50),
  });
});

// Queues for people
desk.get("/queue", async (c) => {
  const db = c.env.DB;
  const [deals, submissions, reports, comments, claims, images] =
    await Promise.all([
      all(
        db,
        "SELECT d.id,d.slug,d.title,d.url,d.state_reason,d.verification,m.name AS merchant,s.name AS source FROM deals d JOIN deal_merchants m ON m.id=d.merchant_id JOIN deal_sources s ON s.id=d.source_id WHERE d.state='review' ORDER BY d.updated DESC LIMIT 100",
      ),
      all<{ payload: string; flags: string }>(
        db,
        "SELECT s.id,s.kind,s.payload,s.url,s.flags,s.created,p.nickname,COALESCE(m.reputation,0) AS reputation FROM deal_submissions s LEFT JOIN play_players p ON p.id=s.member_id LEFT JOIN deal_members m ON m.member_id=s.member_id WHERE s.status='pending' ORDER BY s.created LIMIT 100",
      ),
      all(
        db,
        "SELECT r.id,r.reason,r.note,r.created,d.id AS deal,d.slug,d.title,d.state,(SELECT COUNT(*) FROM deal_reports x WHERE x.deal_id=d.id AND x.status='open') AS open FROM deal_reports r JOIN deals d ON d.id=r.deal_id WHERE r.status='open' ORDER BY r.reason='rights' DESC,r.reason='scam' DESC,open DESC,r.created LIMIT 200",
      ),
      all(
        db,
        "SELECT k.id,k.text,k.created,p.nickname,d.title,d.slug FROM deal_comments k JOIN play_players p ON p.id=k.member_id JOIN deals d ON d.id=k.deal_id WHERE k.status='pending' ORDER BY k.created LIMIT 100",
      ),
      all(
        db,
        "SELECT k.id,k.created,m.name,m.domain,p.nickname FROM deal_claims k JOIN deal_merchants m ON m.id=k.merchant_id JOIN play_players p ON p.id=k.member_id WHERE k.status='pending' ORDER BY k.created LIMIT 100",
      ),
      all(
        db,
        "SELECT i.id,i.mime,i.size,i.created,m.name FROM deal_images i JOIN deal_merchants m ON m.id=i.merchant_id WHERE i.status='pending' ORDER BY i.created LIMIT 100",
      ),
    ]);
  return c.json({
    deals,
    submissions: submissions.map((s) => ({
      ...s,
      payload: JSON.parse(s.payload) as unknown,
      flags: JSON.parse(s.flags) as unknown,
    })),
    reports,
    comments,
    claims,
    images,
  });
});
/** Moderators may publish, reject, verify and end offers in the review queue. */
desk.post("/review", need("moderator"), async (c) => {
  const copy = (await c.req.raw
    .clone()
    .json()
    .catch(() => null)) as { action?: string } | null;
  return ["publish", "reject", "verify", "expire"].includes(copy?.action ?? "")
    ? bulkDeals(c)
    : c.json({ error: { code: "FORBIDDEN" } }, 403);
});
const decision = z.object({
  approve: z.boolean(),
  note: z.string().trim().max(300).default(""),
});
desk.post("/submissions/:id", need("moderator"), async (c) => {
  const v = await body(c, decision);
  const s = await first<{
    id: string;
    member_id: string | null;
    merchant_id: string | null;
    kind: string;
    payload: string;
    url: string;
  }>(
    c.env.DB,
    "SELECT * FROM deal_submissions WHERE id=? AND status='pending'",
    param(c, "id"),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (!s) return fail(c, 404, "NOT_FOUND");
  // Staff cannot decide about their own offers.
  if (c.get("actor") === `member:${s.member_id}`)
    return fail(c, 409, "OWN_OFFER");
  let deal: string | null = null;
  if (v.approve) {
    const p = JSON.parse(s.payload) as Submission;
    const image = p.image
      ? await first<{ id: string; rights: string }>(
          c.env.DB,
          "SELECT id,rights FROM deal_images WHERE id=? AND merchant_id=?",
          p.image,
          s.merchant_id,
        )
      : null;
    if (image)
      await run(
        c.env.DB,
        "UPDATE deal_images SET status='approved' WHERE id=?",
        image.id,
      );
    const offer: RawOffer = {
      externalId: s.url,
      title: p.title,
      merchant: {
        name: p.merchant,
        url: s.kind === "merchant" ? new URL(s.url).origin : null,
      },
      url: s.url,
      sourceUrl: s.url,
      summary: p.summary,
      type: p.type,
      category: p.category,
      price: p.price,
      originalPrice: p.original,
      currency: p.currency,
      coupon: p.coupon,
      countries: p.countries,
      expires: p.expires ? Date.parse(`${p.expires}T23:59:59Z`) : null,
      cardRequired: p.cardRequired,
      subscriptionRequired: p.subscriptionRequired,
      student: p.student,
      startup: p.startup,
      eligibility: p.eligibility,
      redemption: p.redemption,
      terms: p.terms,
      image: image ? `https://r2.invalid/${image.id}` : null,
      imageRights: image?.rights,
      evidence: {
        method: "manual",
        text: v.note || "A moderator opened the page and compared the details.",
        url: s.url,
      },
      verification:
        s.kind === "merchant" ? "merchant_confirmed" : "source_checked",
    };
    const r = await ingest(
      c.env.DB,
      (await sourceRow(
        c.env.DB,
        s.kind === "merchant" ? "merchant" : "community",
      ))!,
      [offer],
      Date.now(),
      { publish: true },
    );
    deal = r.ids[0] ?? null;
    if (!deal)
      return c.json(
        { error: { code: "NOT_STORED", detail: r.records[0]?.detail } },
        409,
      );
    if (image)
      await run(
        c.env.DB,
        "UPDATE deals SET image_url=? WHERE id=?",
        `https://r2.invalid/${image.id}`,
        deal,
      );
  }
  await run(
    c.env.DB,
    "UPDATE deal_submissions SET status=?,decision=?,deal_id=? WHERE id=?",
    v.approve ? "approved" : "rejected",
    v.note || null,
    deal,
    s.id,
  );
  await reputation(c.env.DB, s.member_id, v.approve ? 3 : -1);
  return ok(c, v.approve ? "submission.approve" : "submission.reject", s.id);
});
desk.post("/reports/:id", need("moderator"), async (c) => {
  const v = await body(
    c,
    z.object({ action: z.enum(["dismiss", "expire", "disable", "resolve"]) }),
  );
  const r = await first<{ deal_id: string; member_id: string | null }>(
    c.env.DB,
    "SELECT deal_id,member_id FROM deal_reports WHERE id=? AND status='open'",
    param(c, "id"),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (!r) return fail(c, 404, "NOT_FOUND");
  if (v.action === "expire")
    await run(
      c.env.DB,
      "UPDATE deals SET state='expired',verification='expired',state_reason='Reported as ended and confirmed by staff.',updated=? WHERE id=?",
      Date.now(),
      r.deal_id,
    );
  if (v.action === "disable")
    await run(
      c.env.DB,
      "UPDATE deals SET state='disabled',updated=? WHERE id=?",
      Date.now(),
      r.deal_id,
    );
  if (v.action === "expire" || v.action === "disable")
    await run(
      c.env.DB,
      "UPDATE deal_reports SET status='resolved' WHERE deal_id=? AND status='open'",
      r.deal_id,
    );
  else
    await run(
      c.env.DB,
      "UPDATE deal_reports SET status=? WHERE id=?",
      v.action === "dismiss" ? "dismissed" : "resolved",
      param(c, "id"),
    );
  await reputation(c.env.DB, r.member_id, v.action === "dismiss" ? -1 : 1);
  await rescore(c.env.DB, [r.deal_id]);
  return ok(c, `report.${v.action}`, r.deal_id);
});
desk.post("/comments/:id", need("moderator"), async (c) => {
  const v = await body(c, decision);
  const k = await first<{ member_id: string }>(
    c.env.DB,
    "SELECT member_id FROM deal_comments WHERE id=?",
    param(c, "id"),
  );
  if (!v || !k) return fail(c, 404, "NOT_FOUND");
  await run(
    c.env.DB,
    "UPDATE deal_comments SET status=? WHERE id=?",
    v.approve ? "published" : "rejected",
    param(c, "id"),
  );
  await reputation(c.env.DB, k.member_id, v.approve ? 1 : -2);
  return ok(
    c,
    v.approve ? "comment.approve" : "comment.reject",
    param(c, "id"),
  );
});
desk.post("/claims/:id", need("administrator"), async (c) => {
  const v = await body(c, decision);
  const k = await first<{ merchant_id: string; member_id: string }>(
    c.env.DB,
    "SELECT merchant_id,member_id FROM deal_claims WHERE id=? AND status='pending'",
    param(c, "id"),
  );
  if (!v || !k) return fail(c, 404, "NOT_FOUND");
  if (v.approve && v.note.length < 5) return fail(c, 400, "NOTE_NEEDED");
  await run(
    c.env.DB,
    "UPDATE deal_claims SET status=?,proof=? WHERE id=?",
    v.approve ? "approved" : "rejected",
    v.note || null,
    param(c, "id"),
  );
  if (v.approve)
    await run(
      c.env.DB,
      "UPDATE deal_merchants SET owner_id=?,status='active' WHERE id=? AND owner_id IS NULL",
      k.member_id,
      k.merchant_id,
    );
  return ok(c, v.approve ? "claim.approve" : "claim.reject", k.merchant_id);
});

// Catalogue
desk.get("/categories", async (c) =>
  c.json(
    await all(
      c.env.DB,
      "SELECT c.*,(SELECT COUNT(*) FROM deal_category_map x JOIN deals d ON d.id=x.deal_id AND d.state='published' WHERE x.category_id=c.id) AS deals FROM deal_categories c ORDER BY position,name",
    ),
  ),
);
desk.post("/categories", need("editor"), async (c) => {
  const v = await body(
    c,
    z.object({
      id: slug.optional(),
      name: z.string().trim().min(2).max(60),
      slug,
      parent: slug.nullable().default(null),
      description: z.string().trim().max(300).default(""),
      icon: slug.default("tag"),
      tone: z
        .string()
        .regex(/^#[0-9a-f]{6}$/i)
        .default("#242424"),
      enabled: z.boolean().default(true),
    }),
  );
  if (
    !v ||
    (v.parent &&
      (v.parent === v.id ||
        !(await first(
          c.env.DB,
          "SELECT 1 FROM deal_categories WHERE id=? AND parent_id IS NULL",
          v.parent,
        ))))
  )
    return fail(c, 400, "INVALID_INPUT");
  if (
    await first(
      c.env.DB,
      "SELECT 1 FROM deal_categories WHERE slug=? AND id!=?",
      v.slug,
      v.id ?? "",
    )
  )
    return fail(c, 409, "ALREADY_EXISTS");
  const id = v.id ?? v.slug;
  await run(
    c.env.DB,
    "INSERT INTO deal_categories(id,slug,name,parent_id,description,icon,tone,enabled,position) VALUES (?,?,?,?,?,?,?,?,(SELECT COALESCE(MAX(position),0)+1 FROM deal_categories)) ON CONFLICT(id) DO UPDATE SET slug=excluded.slug,name=excluded.name,parent_id=excluded.parent_id,description=excluded.description,icon=excluded.icon,tone=excluded.tone,enabled=excluded.enabled",
    id,
    v.slug,
    v.name,
    v.parent,
    v.description,
    v.icon,
    v.tone,
    Number(v.enabled),
  );
  return ok(c, "category.save", id);
});
desk.post("/categories/order", need("editor"), async (c) => {
  const v = await body(c, z.object({ ids: z.array(slug).min(1).max(200) }));
  if (!v) return fail(c, 400, "INVALID_INPUT");
  await run(
    c.env.DB,
    "UPDATE deal_categories SET position=j.key FROM json_each(?) j WHERE deal_categories.id=j.value",
    JSON.stringify(v.ids),
  );
  return ok(c, "category.order", String(v.ids.length));
});
desk.post("/categories/merge", need("editor"), async (c) => {
  const v = await body(c, z.object({ from: slug, into: slug }));
  if (!v || v.from === v.into) return fail(c, 400, "INVALID_INPUT");
  if (
    !(await first(
      c.env.DB,
      "SELECT 1 FROM deal_categories WHERE id=? AND merged_into IS NULL AND COALESCE(parent_id,'')!=?",
      v.into,
      v.from,
    ))
  )
    return fail(c, 404, "NOT_FOUND");
  await c.env.DB.batch([
    c.env.DB.prepare("UPDATE deals SET category_id=? WHERE category_id=?").bind(
      v.into,
      v.from,
    ),
    c.env.DB.prepare(
      "INSERT INTO deal_category_map SELECT deal_id,? FROM deal_category_map WHERE category_id=? ON CONFLICT DO NOTHING",
    ).bind(v.into, v.from),
    c.env.DB.prepare("DELETE FROM deal_category_map WHERE category_id=?").bind(
      v.from,
    ),
    c.env.DB.prepare(
      "UPDATE deal_categories SET parent_id=? WHERE parent_id=?",
    ).bind(v.into, v.from),
    c.env.DB.prepare(
      "UPDATE deal_products SET category_id=? WHERE category_id=?",
    ).bind(v.into, v.from),
    c.env.DB.prepare(
      "UPDATE deal_categories SET merged_into=?,enabled=0 WHERE id=? OR merged_into=?",
    ).bind(v.into, v.from, v.from),
  ]);
  return ok(c, "category.merge", `${v.from}>${v.into}`);
});
desk.get("/merchants", async (c) =>
  c.json(
    await all(
      c.env.DB,
      "SELECT m.*,p.nickname AS owner,(SELECT COUNT(*) FROM deals d WHERE d.merchant_id=m.id AND d.state='published') AS deals FROM deal_merchants m LEFT JOIN play_players p ON p.id=m.owner_id WHERE m.name LIKE ? ORDER BY m.status='review' DESC,deals DESC LIMIT 200",
      `%${(c.req.query("q") ?? "").replace(/[%_]/g, "")}%`,
    ),
  ),
);
desk.post("/merchants", need("editor"), async (c) => {
  const v = await body(
    c,
    z.object({
      id: z.string().max(70),
      name: z.string().trim().min(2).max(80),
      url: z.string().max(300).nullable(),
      description: z.string().trim().max(600).default(""),
      trust: z.number().int().min(0).max(100),
      status: z.enum(["active", "review", "blocked"]),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const r = await run(
    c.env.DB,
    "UPDATE deal_merchants SET name=?,url=?,description=?,trust=?,status=?,updated=? WHERE id=?",
    v.name,
    v.url ? canonicalUrl(v.url) : null,
    v.description,
    v.trust,
    v.status,
    Date.now(),
    v.id,
  );
  if (!r.meta.changes) return fail(c, 404, "NOT_FOUND");
  if (v.status === "blocked")
    await run(
      c.env.DB,
      "UPDATE deals SET state='disabled',state_reason='The merchant is blocked.' WHERE merchant_id=? AND state='published'",
      v.id,
    );
  return ok(c, "merchant.save", v.id);
});
desk.get("/brands", async (c) =>
  c.json(
    await all(
      c.env.DB,
      "SELECT b.*,(SELECT COUNT(*) FROM deals d WHERE d.brand_id=b.id AND d.state='published') AS deals FROM deal_brands b ORDER BY name LIMIT 500",
    ),
  ),
);
desk.post("/brands", need("editor"), async (c) => {
  const v = await body(
    c,
    z.object({
      name: z.string().trim().min(2).max(80),
      url: z.string().max(300).nullable().default(null),
    }),
  );
  if (!v || !slugify(v.name)) return fail(c, 400, "INVALID_INPUT");
  const id = slugify(v.name, 60);
  await run(
    c.env.DB,
    "INSERT INTO deal_brands VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,url=excluded.url",
    id,
    id,
    v.name,
    v.url ? canonicalUrl(v.url) : null,
  );
  return ok(c, "brand.save", id);
});

// Sources and jobs
desk.get("/sources", async (c) =>
  c.json(
    await all(
      c.env.DB,
      "SELECT s.*,(SELECT COUNT(*) FROM deals d WHERE d.source_id=s.id AND d.state='published') AS deals FROM deal_sources s ORDER BY s.permission='approved' DESC,s.name",
    ),
  ),
);
desk.post("/sources/:id", need("administrator"), async (c) => {
  const v = await body(
    c,
    z.object({
      enabled: z.boolean().optional(),
      permission: z
        .enum([
          "approved",
          "needs_key",
          "needs_approval",
          "research",
          "refused",
        ])
        .optional(),
      permission_note: z.string().trim().min(10).max(600).optional(),
      trust: z.number().int().min(0).max(100).optional(),
      every_minutes: z.number().int().min(60).max(525_600).optional(),
      max_pages: z.number().int().min(1).max(200).optional(),
    }),
  );
  const s = await first<{ permission: string; enabled: number }>(
    c.env.DB,
    "SELECT permission,enabled FROM deal_sources WHERE id=?",
    param(c, "id"),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (!s) return fail(c, 404, "NOT_FOUND");
  // Permission changes need a written reason, and nothing runs without permission.
  if (v.permission && v.permission !== s.permission && !v.permission_note)
    return fail(c, 400, "NOTE_NEEDED");
  if (
    (v.enabled ?? Boolean(s.enabled)) &&
    (v.permission ?? s.permission) !== "approved"
  )
    return fail(c, 409, "NOT_PERMITTED");
  const names = Object.keys(v) as (keyof typeof v)[];
  if (names.length)
    await run(
      c.env.DB,
      `UPDATE deal_sources SET ${names.map((n) => `${n}=?`).join(",")} WHERE id=?`,
      ...names.map((n) => (typeof v[n] === "boolean" ? Number(v[n]) : v[n])),
      param(c, "id"),
    );
  return ok(c, "source.save", param(c, "id"));
});
desk.post("/sources/:id/run", need("editor"), async (c) => {
  const s = await first<{ permission: string; adapter: string }>(
    c.env.DB,
    "SELECT permission,adapter FROM deal_sources WHERE id=?",
    param(c, "id"),
  );
  if (!s || s.adapter === "none") return fail(c, 404, "NOT_FOUND");
  if (s.permission !== "approved") return fail(c, 409, "NOT_PERMITTED");
  const job = await startJob(c.env.DB, param(c, "id"), "manual");
  // The first page runs now; the queue or the timer takes the rest.
  if (c.env.DEALS_QUEUE) await dispatch(c.env, job.id);
  else await stepJob(c.env, job.id);
  await log(c, "source.run", param(c, "id"));
  return c.json(job, 202);
});
desk.get("/jobs", async (c) =>
  c.json(
    await all(
      c.env.DB,
      "SELECT j.*,s.name AS source FROM deal_jobs j JOIN deal_sources s ON s.id=j.source_id ORDER BY j.created DESC LIMIT 100",
    ),
  ),
);
desk.get("/jobs/:id", async (c) => {
  const job = await first(
    c.env.DB,
    "SELECT j.*,s.name AS source FROM deal_jobs j JOIN deal_sources s ON s.id=j.source_id WHERE j.id=?",
    param(c, "id"),
  );
  return job
    ? c.json({
        job,
        records: await all(
          c.env.DB,
          "SELECT external_id,outcome,detail,created FROM deal_records WHERE job_id=? ORDER BY created DESC LIMIT 300",
          param(c, "id"),
        ),
      })
    : fail(c, 404, "NOT_FOUND");
});
desk.post("/jobs/:id/:action", need("editor"), async (c) => {
  const id = param(c, "id");
  if (param(c, "action") === "cancel") {
    const r = await run(
      c.env.DB,
      "UPDATE deal_jobs SET state='cancelled',finished=? WHERE id=? AND state IN ('queued','running')",
      Date.now(),
      id,
    );
    return r.meta.changes ? ok(c, "job.cancel", id) : fail(c, 409, "NOT_OPEN");
  }
  if (param(c, "action") !== "retry") return fail(c, 404, "NOT_FOUND");
  // Goes on from the page that failed instead of from the start.
  const r = await run(
    c.env.DB,
    "UPDATE deal_jobs SET state='queued',attempts=0,error=NULL,finished=NULL WHERE id=? AND state IN ('failed','cancelled') AND NOT EXISTS (SELECT 1 FROM deal_jobs x WHERE x.source_id=deal_jobs.source_id AND x.state IN ('queued','running'))",
    id,
  );
  if (!r.meta.changes) return fail(c, 409, "NOT_OPEN");
  if (c.env.DEALS_QUEUE) await dispatch(c.env, id);
  else await stepJob(c.env, id);
  return ok(c, "job.retry", id);
});

// People
desk.get("/members", need("administrator"), async (c) =>
  c.json(
    await all(
      c.env.DB,
      "SELECT m.member_id AS id,p.nickname,m.reputation,m.role,m.suspended,m.created,(SELECT COUNT(*) FROM deal_submissions s WHERE s.member_id=m.member_id) AS submissions,(SELECT COUNT(*) FROM deal_comments k WHERE k.member_id=m.member_id) AS comments FROM deal_members m JOIN play_players p ON p.id=m.member_id WHERE p.nickname LIKE ? ORDER BY m.role IS NULL,m.reputation DESC LIMIT 200",
      `%${(c.req.query("q") ?? "").replace(/[%_]/g, "")}%`,
    ),
  ),
);
desk.post("/members/:id", need("administrator"), async (c) => {
  const v = await body(
    c,
    z.object({
      role: z
        .enum(["administrator", "editor", "moderator"])
        .nullable()
        .optional(),
      suspended: z.boolean().optional(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const m = await first<{ role: string | null; suspended: number }>(
    c.env.DB,
    "SELECT role,suspended FROM deal_members WHERE member_id=?",
    param(c, "id"),
  );
  if (!m) return fail(c, 404, "NOT_FOUND");
  await run(
    c.env.DB,
    "UPDATE deal_members SET role=?,suspended=? WHERE member_id=?",
    v.role === undefined ? m.role : v.role,
    Number(v.suspended ?? Boolean(m.suspended)),
    param(c, "id"),
  );
  return ok(c, "member.save", param(c, "id"));
});

// Affiliate programmes and campaigns
desk.get("/affiliate", need("administrator"), async (c) => {
  const since = Date.now() - 30 * DAY;
  const [networks, programs, clicks, conversions, links] = await Promise.all([
    all(c.env.DB, "SELECT * FROM deal_networks ORDER BY name"),
    all(
      c.env.DB,
      "SELECT p.*,m.name AS merchant,(SELECT COUNT(*) FROM deal_affiliate_links l WHERE l.program_id=p.id) AS links FROM deal_programs p JOIN deal_merchants m ON m.id=p.merchant_id ORDER BY m.name",
    ),
    all(
      c.env.DB,
      "SELECT m.name AS merchant,COUNT(*) AS clicks,SUM(k.program_id IS NOT NULL) AS affiliate FROM deal_clicks k JOIN deal_merchants m ON m.id=k.merchant_id WHERE k.created>? GROUP BY m.id ORDER BY clicks DESC LIMIT 30",
      since,
    ),
    all(
      c.env.DB,
      "SELECT network_id,status,currency,COUNT(*) AS n,SUM(commission_minor) AS commission FROM deal_conversions WHERE created>? GROUP BY network_id,status,currency",
      since,
    ),
    all(
      c.env.DB,
      "SELECT l.deal_id,l.country,l.url,l.checked,l.ok,d.title FROM deal_affiliate_links l JOIN deals d ON d.id=l.deal_id ORDER BY l.ok,l.checked LIMIT 100",
    ),
  ]);
  return c.json({ networks, programs, clicks, conversions, links });
});
desk.post("/networks/:id", need("administrator"), async (c) => {
  const v = await body(
    c,
    z.object({
      status: z.enum(["not_configured", "applied", "active", "disabled"]),
      publisher_id: z
        .string()
        .trim()
        .regex(/^[\w-]{0,80}$/)
        .default(""),
      template: z.string().trim().max(500).default(""),
      click_param: z
        .string()
        .regex(/^\w{0,30}$/)
        .default(""),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (v.status === "active" && !v.publisher_id)
    return fail(c, 400, "PUBLISHER_ID_NEEDED");
  if (
    v.template &&
    (!v.template.includes("{url}") ||
      !canonicalUrl(v.template.replace(/\{\w+\}/g, "x")))
  )
    return fail(c, 400, "INVALID_TEMPLATE");
  const r = await run(
    c.env.DB,
    "UPDATE deal_networks SET status=?,publisher_id=?,template=?,click_param=? WHERE id=?",
    v.status,
    v.publisher_id || null,
    v.template || null,
    v.click_param || null,
    param(c, "id"),
  );
  return r.meta.changes
    ? ok(c, "network.save", param(c, "id"))
    : fail(c, 404, "NOT_FOUND");
});
const TRACKED = new Set(
  Object.values(CHEAPSHARK_STORES).map(([name]) => slugify(name, 60)),
);
desk.post("/programs", need("administrator"), async (c) => {
  const v = await body(
    c,
    z.object({
      network: slug,
      merchant: z.string().max(70),
      advertiser_id: z
        .string()
        .trim()
        .regex(/^[\w-]{0,80}$/)
        .default(""),
      country: z
        .string()
        .regex(/^([A-Z]{2})?$/)
        .default(""),
      commission: z.string().trim().max(100).default(""),
      status: z.enum(["draft", "active", "disabled"]),
    }),
  );
  if (
    !v ||
    !(await first(
      c.env.DB,
      "SELECT 1 FROM deal_merchants WHERE id=?",
      v.merchant,
    ))
  )
    return fail(c, 400, "INVALID_INPUT");
  // CheapShark's terms end our access if we use our own links for a store it tracks.
  if (
    v.status === "active" &&
    TRACKED.has(v.merchant) &&
    (await first(
      c.env.DB,
      "SELECT 1 FROM deal_sources WHERE id='cheapshark' AND enabled=1",
    ))
  )
    return fail(c, 409, "CONFLICTS_WITH_CHEAPSHARK");
  const network = await first<{
    status: string;
    template: string | null;
    publisher_id: string | null;
  }>(
    c.env.DB,
    "SELECT status,template,publisher_id FROM deal_networks WHERE id=?",
    v.network,
  );
  if (!network || (v.status === "active" && network.status !== "active"))
    return fail(c, 409, "NETWORK_NOT_ACTIVE");
  const old = await first<{ id: string }>(
    c.env.DB,
    "SELECT id FROM deal_programs WHERE network_id=? AND merchant_id=? AND country=?",
    v.network,
    v.merchant,
    v.country,
  );
  const id = old?.id ?? crypto.randomUUID();
  await run(
    c.env.DB,
    "INSERT INTO deal_programs VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET advertiser_id=excluded.advertiser_id,status=excluded.status,commission=excluded.commission",
    id,
    v.network,
    v.merchant,
    v.advertiser_id || null,
    v.country,
    v.status,
    v.commission || null,
    Date.now(),
  );
  let links = 0;
  if (v.status === "active" && network.template) {
    // Links are built from the approved template and stay unused until checked.
    const deals = await all<{ id: string; url: string }>(
      c.env.DB,
      "SELECT d.id,d.url FROM deals d JOIN deal_sources s ON s.id=d.source_id AND s.affiliate_allowed=1 WHERE d.merchant_id=? AND d.state='published' LIMIT 1000",
      v.merchant,
    );
    const rows = deals.map((d) => ({
      deal_id: d.id,
      country: v.country,
      program_id: id,
      url: network
        .template!.replaceAll("{url}", encodeURIComponent(d.url))
        .replaceAll("{publisher}", network.publisher_id ?? "")
        .replaceAll("{advertiser}", v.advertiser_id),
    }));
    if (rows.length)
      await bulk(
        c.env.DB,
        "deal_affiliate_links",
        ["deal_id", "country", "program_id", "url"],
        rows,
        "ON CONFLICT(deal_id,country) DO UPDATE SET program_id=excluded.program_id,url=excluded.url,checked=NULL,ok=NULL",
      ).run();
    links = rows.length;
  }
  await log(c, "program.save", id);
  return c.json({ id, links }, 201);
});
/** Follows a few links and accepts those that end on the merchant's own site. */
desk.post("/affiliate/check", need("administrator"), async (c) => {
  const rows = await all<{
    deal_id: string;
    country: string;
    url: string;
    domain: string | null;
  }>(
    c.env.DB,
    "SELECT l.deal_id,l.country,l.url,m.domain FROM deal_affiliate_links l JOIN deals d ON d.id=l.deal_id JOIN deal_merchants m ON m.id=d.merchant_id ORDER BY l.checked IS NOT NULL,l.checked LIMIT 10",
  );
  const results = await Promise.all(
    rows.map(async (l) => {
      const end = await safeFetch(l.url, {
        maxBytes: 3_000_000,
        timeoutMs: 10_000,
      }).catch(() => null);
      const good = Boolean(
        end && end.status < 400 && l.domain && rootDomain(end.url) === l.domain,
      );
      await run(
        c.env.DB,
        "UPDATE deal_affiliate_links SET checked=?,ok=? WHERE deal_id=? AND country=?",
        Date.now(),
        Number(good),
        l.deal_id,
        l.country,
      );
      return good;
    }),
  );
  await log(c, "affiliate.check", String(rows.length));
  return c.json({ checked: rows.length, ok: results.filter(Boolean).length });
});
desk.get("/campaigns", need("administrator"), async (c) =>
  c.json(
    await all(
      c.env.DB,
      "SELECT k.*,m.name AS merchant,d.title,d.slug FROM deal_campaigns k JOIN deal_merchants m ON m.id=k.merchant_id LEFT JOIN deals d ON d.id=k.deal_id ORDER BY k.status='requested' DESC,k.created DESC LIMIT 100",
    ),
  ),
);
desk.post("/campaigns", need("administrator"), async (c) => {
  const v = await body(
    c,
    z.object({
      id: z.string().uuid().optional(),
      deal: z.string().max(40).optional(),
      placement: z
        .enum([
          "home",
          "listing",
          "category",
          "search",
          "merchant",
          "collection",
        ])
        .optional(),
      target: z
        .string()
        .regex(/^[a-z0-9-]{0,70}$/)
        .default(""),
      status: z.enum(["requested", "active", "paused", "ended", "rejected"]),
      starts: z.number().int().nullable().default(null),
      ends: z.number().int().nullable().default(null),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (v.id) {
    const r = await run(
      c.env.DB,
      "UPDATE deal_campaigns SET status=?,target=?,starts=?,ends=? WHERE id=?",
      v.status,
      v.target,
      v.starts,
      v.ends,
      v.id,
    );
    return r.meta.changes
      ? ok(c, "campaign.save", v.id)
      : fail(c, 404, "NOT_FOUND");
  }
  const d = await first<{ merchant_id: string }>(
    c.env.DB,
    "SELECT merchant_id FROM deals WHERE id=? AND state='published'",
    v.deal ?? "",
  );
  if (!d || !v.placement) return fail(c, 400, "INVALID_INPUT");
  const id = crypto.randomUUID();
  await run(
    c.env.DB,
    "INSERT INTO deal_campaigns(id,merchant_id,deal_id,placement,target,status,starts,ends,created) VALUES (?,?,?,?,?,?,?,?,?)",
    id,
    d.merchant_id,
    v.deal,
    v.placement,
    v.target,
    v.status,
    v.starts,
    v.ends,
    Date.now(),
  );
  return ok(c, "campaign.create", id);
});

// Site: sections, collections, settings
const filterJson = z.record(
  z.string().regex(/^\w{1,20}$/),
  z.union([z.string().max(70), z.number(), z.boolean()]),
);
desk.get("/sections", async (c) =>
  c.json(await all(c.env.DB, "SELECT * FROM deal_sections ORDER BY position")),
);
desk.post("/sections", need("editor"), async (c) => {
  const v = await body(
    c,
    z.object({
      id: slug,
      title: z.string().trim().min(2).max(60),
      note: z.string().trim().max(160).default(""),
      layout: z.enum([
        "feature",
        "grid",
        "rail",
        "list",
        "stores",
        "collections",
      ]),
      query: filterJson.default({}),
      href: z
        .string()
        .regex(/^\/deals[\w/?=&-]*$/)
        .nullable()
        .default(null),
      size: z.number().int().min(2).max(24),
      position: z.number().int().min(0).max(100),
      enabled: z.boolean(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  await run(
    c.env.DB,
    "INSERT INTO deal_sections(id,title,note,layout,query,href,size,position,enabled) VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET title=excluded.title,note=excluded.note,layout=excluded.layout,query=excluded.query,href=excluded.href,size=excluded.size,position=excluded.position,enabled=excluded.enabled",
    v.id,
    v.title,
    v.note,
    v.layout,
    JSON.stringify(v.query),
    v.href,
    v.size,
    v.position,
    Number(v.enabled),
  );
  return ok(c, "section.save", v.id);
});
desk.get("/collections", async (c) =>
  c.json(
    await all(
      c.env.DB,
      "SELECT k.*,(SELECT group_concat(deal_id) FROM deal_collection_items i WHERE i.collection_id=k.id) AS deals FROM deal_collections k WHERE owner_id IS NULL ORDER BY position,name",
    ),
  ),
);
desk.post("/collections", need("editor"), async (c) => {
  const v = await body(
    c,
    z.object({
      slug,
      name: z.string().trim().min(3).max(80),
      description: z.string().trim().max(200),
      intro: z.string().trim().max(1500).default(""),
      rules: filterJson.nullable().default(null),
      deals: z.array(z.string().max(40)).max(100).default([]),
      published: z.boolean(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const old = await first<{ id: string }>(
    c.env.DB,
    "SELECT id FROM deal_collections WHERE slug=? AND owner_id IS NULL",
    v.slug,
  );
  const id = old?.id ?? v.slug;
  await run(
    c.env.DB,
    "INSERT INTO deal_collections(id,slug,name,description,intro,rules,published,created) VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,description=excluded.description,intro=excluded.intro,rules=excluded.rules,published=excluded.published",
    id,
    v.slug,
    v.name,
    v.description,
    v.intro,
    v.rules ? JSON.stringify(v.rules) : null,
    Number(v.published),
    Date.now(),
  );
  await run(
    c.env.DB,
    "DELETE FROM deal_collection_items WHERE collection_id=?",
    id,
  );
  if (v.deals.length)
    await run(
      c.env.DB,
      "INSERT INTO deal_collection_items SELECT ?,j.value,j.key FROM json_each(?) j JOIN deals d ON d.id=j.value WHERE 1 ON CONFLICT DO NOTHING",
      id,
      JSON.stringify(v.deals),
    );
  return ok(c, "collection.save", id);
});
desk.get("/settings", need("administrator"), async (c) =>
  c.json({
    weights: await weights(c.env.DB),
    defaults: DEFAULT_WEIGHTS,
    version: await setting(c.env.DB, "version", 1),
  }),
);
desk.post("/settings", need("administrator"), async (c) => {
  const v = await body(
    c,
    z.object({
      weights: z.record(
        z.enum(Object.keys(DEFAULT_WEIGHTS) as [string, ...string[]]),
        z.number().min(0).max(100),
      ),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  await saveSetting(c.env.DB, "weights", v.weights);
  await saveSetting(c.env.DB, "score_cursor", "");
  return ok(c, "settings.weights", "score");
});
desk.get("/newsletter", need("administrator"), async (c) =>
  c.json({
    configured: Boolean(c.env.EMAIL && c.env.DEALS_EMAIL_FROM),
    counts: await all(
      c.env.DB,
      "SELECT frequency,confirmed IS NOT NULL AS confirmed,COUNT(*) AS n FROM deal_newsletter GROUP BY 1,2",
    ),
  }),
);
desk.get("/audit", need("administrator"), async (c) =>
  c.json(
    await all(
      c.env.DB,
      "SELECT actor,action,target,created_at FROM audit_log WHERE action LIKE 'deals.%' ORDER BY created_at DESC LIMIT 200",
    ),
  ),
);

/** Behind the operator token, which admin.ts checks. */
export const dealsAdmin = new Hono<Env>();
dealsAdmin.use("*", async (c, next) => {
  c.set("role", "administrator");
  c.set("actor", "operator");
  c.header("Cache-Control", "no-store");
  await next();
});
dealsAdmin.route("/", desk);
/** The same desk for members with a role. */
export const staffDeals = new Hono<MemberEnv & Env>();
staffDeals.use("*", signedIn as never);
staffDeals.use("*", async (c, next) => {
  const m = c.get("member");
  if (!m.role || m.suspended)
    return c.json({ error: { code: "FORBIDDEN" } }, 403);
  c.set("role", m.role);
  c.set("actor", `member:${m.member_id}`);
  await next();
});
staffDeals.route("/", desk as never);
