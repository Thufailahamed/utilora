// Tech desk. admin.ts has already checked the operator token.
import { Hono, type Context } from "hono";
import { z } from "zod";
import { parseRows } from "@utilora/deals-engine/server";
import type { Bindings } from "../index.ts";
import { all, bulk, DAY, first, run } from "../deals/db.ts";
import { siteOrigin } from "../deals/email.ts";
import { body, fail } from "../play.ts";
import { country, currency, field, flags, setting, slug } from "./index.ts";

export const techAdmin = new Hono<{ Bindings: Bindings }>();
type C = Context<{ Bindings: Bindings }>;
const log = (c: C, action: string, target: string) =>
  run(
    c.env.DB,
    "INSERT INTO audit_log(id,actor,action,target,created_at) VALUES (?,?,?,?,?)",
    crypto.randomUUID(),
    "operator",
    `tech.${action}`,
    target,
    Date.now(),
  );
const done = async (c: C, action: string, target: string) => {
  await log(c, action, target);
  return c.json({ ok: true });
};
const https = z.url({ protocol: /^https$/ }).max(600);
export const HOME_PARTS = [
  "categories",
  "latest",
  "compare",
  "benchmarks",
  "builder",
  "ai",
  "tools",
  "guides",
  "recent",
  "glossary",
  "newsletter",
] as const;

techAdmin.get("/", async (c) => {
  const db = c.env.DB;
  const week = Math.floor(Date.now() / DAY) - 7;
  const [
    corrections,
    posts,
    merchants,
    overrides,
    imports,
    totals,
    counts,
    home,
    on,
  ] = await Promise.all([
    all(
      db,
      "SELECT id,product,field,value,source_url,note,created FROM tech_corrections WHERE status='pending' ORDER BY created LIMIT 100",
    ),
    all(
      db,
      "SELECT id,product,kind,rating,body,created FROM tech_posts WHERE status='pending' ORDER BY created LIMIT 100",
    ),
    all(
      db,
      "SELECT m.*,(SELECT COUNT(*) FROM tech_offers o WHERE o.merchant_id=m.id AND o.expires>?) AS offers FROM tech_merchants m ORDER BY name",
      Date.now(),
    ),
    all(
      db,
      "SELECT product,field,value,source_url,created FROM tech_overrides ORDER BY created DESC LIMIT 100",
    ),
    all(
      db,
      "SELECT id,merchant_id,received,accepted,problems,created FROM tech_imports ORDER BY created DESC LIMIT 20",
    ),
    first(
      db,
      "SELECT (SELECT COUNT(*) FROM tech_offers WHERE expires>?) AS offers,(SELECT COUNT(*) FROM tech_alerts WHERE fired IS NULL) AS alerts,(SELECT COUNT(*) FROM tech_builds) AS builds,(SELECT COUNT(DISTINCT member_id) FROM tech_library) AS members",
      Date.now(),
    ),
    all(
      db,
      "SELECT kind,target,SUM(n) AS n FROM tech_counts WHERE day>? GROUP BY kind,target ORDER BY n DESC LIMIT 40",
      week,
    ),
    setting<string[]>(db, "home", []),
    flags(db),
  ]);
  return c.json({
    corrections,
    posts,
    merchants,
    overrides,
    imports,
    totals,
    counts,
    home,
    flags: on,
  });
});
techAdmin.post("/settings", async (c) => {
  const v = await body(
    c,
    z.object({
      home: z.array(z.enum(HOME_PARTS)).max(12).optional(),
      flags: z
        .object({ community: z.boolean(), affiliate: z.boolean() })
        .optional(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  for (const [k, value] of Object.entries(v))
    if (value)
      await run(
        c.env.DB,
        "INSERT INTO tech_settings VALUES (?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        k,
        JSON.stringify(k === "home" ? [...new Set(value as string[])] : value),
      );
  return done(c, "settings", Object.keys(v).join(","));
});
/** Accepting a correction needs a source, and the checked value is typed by staff. */
techAdmin.post("/corrections", async (c) => {
  const v = await body(
    c,
    z.object({
      id: z.uuid(),
      status: z.enum(["accepted", "rejected"]),
      value: z
        .union([
          z.string().max(400),
          z.number(),
          z.boolean(),
          z.array(z.string().max(120)).max(40),
        ])
        .optional(),
      source: https.optional(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const row = await first<{ product: string; field: string }>(
    c.env.DB,
    "SELECT product,field FROM tech_corrections WHERE id=? AND status='pending'",
    v.id,
  );
  if (!row) return fail(c, 404, "NOT_FOUND");
  if (v.status === "accepted") {
    if (v.value === undefined || !v.source)
      return fail(c, 400, "SOURCE_REQUIRED");
    await run(
      c.env.DB,
      "INSERT INTO tech_overrides VALUES (?,?,?,?,?,?) ON CONFLICT DO UPDATE SET value=excluded.value,source_url=excluded.source_url,created=excluded.created",
      row.product,
      row.field,
      JSON.stringify(v.value),
      v.source,
      "operator",
      Date.now(),
    );
  }
  await run(
    c.env.DB,
    "UPDATE tech_corrections SET status=?,reviewed=? WHERE id=?",
    v.status,
    Date.now(),
    v.id,
  );
  return done(c, `correction.${v.status}`, `${row.product}/${row.field}`);
});
techAdmin.post("/overrides/remove", async (c) => {
  const v = await body(c, z.object({ product: slug, field }));
  if (!v) return fail(c, 400, "INVALID_INPUT");
  await run(
    c.env.DB,
    "DELETE FROM tech_overrides WHERE product=? AND field=?",
    v.product,
    v.field,
  );
  return done(c, "override.remove", `${v.product}/${v.field}`);
});
techAdmin.post("/posts", async (c) => {
  const v = await body(
    c,
    z.object({ id: z.uuid(), status: z.enum(["published", "rejected"]) }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  await run(
    c.env.DB,
    "UPDATE tech_posts SET status=? WHERE id=?",
    v.status,
    v.id,
  );
  return done(c, `post.${v.status}`, v.id);
});
techAdmin.post("/merchants", async (c) => {
  const v = await body(
    c,
    z.object({
      id: slug,
      name: z.string().trim().min(2).max(80),
      url: https,
      permission: z.enum([
        "approved",
        "needs_key",
        "needs_approval",
        "refused",
      ]),
      note: z.string().trim().min(10).max(600),
      affiliate: z.boolean(),
      enabled: z.boolean(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (v.enabled && v.permission !== "approved")
    return fail(c, 409, "PERMISSION_REQUIRED");
  await run(
    c.env.DB,
    "INSERT INTO tech_merchants VALUES (?,?,?,?,?,?,?,?) ON CONFLICT(id) DO UPDATE SET name=excluded.name,url=excluded.url,permission=excluded.permission,permission_note=excluded.permission_note,affiliate=excluded.affiliate,enabled=excluded.enabled,updated=excluded.updated",
    v.id,
    v.name,
    v.url,
    v.permission,
    v.note,
    Number(v.affiliate),
    Number(v.enabled),
    Date.now(),
  );
  return done(c, "merchant", v.id);
});

const Row = z.object({
  product: slug,
  country,
  currency,
  price: z.coerce.number().positive().max(1e9),
  shipping: z.preprocess(
    (x) => (x === "" ? undefined : x),
    z.coerce.number().min(0).max(1e8).optional(),
  ),
  condition: z.enum(["new", "refurbished", "used"]).default("new"),
  stock: z.enum(["in", "out", "unknown"]).default("unknown"),
  url: https,
  coupon: z.string().max(40).optional(),
  hours: z.coerce.number().min(1).max(168).default(48),
});
/** Flat XML only: <offer><product>…</product>…</offer>. Declarations and entities are refused. */
export function xmlRows(text: string) {
  if (/<!(DOCTYPE|ENTITY)/i.test(text))
    throw new Error("Declarations are not allowed");
  const plain = (s: string) =>
    s
      .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, "$1")
      .replace(/&lt;/g, "<")
      .replace(/&gt;/g, ">")
      .replace(/&quot;/g, '"')
      .replace(/&apos;/g, "'")
      .replace(/&amp;/g, "&")
      .trim();
  return text
    .split(/<offer>/i)
    .slice(1, 5001)
    .map((block) =>
      Object.fromEntries(
        [
          ...block
            .split(/<\/offer>/i)[0]!
            .matchAll(/<([a-z]{2,20})>([^<]*|<!\[CDATA\[[^\]]*\]\]>)<\/\1>/g),
        ].map((m) => [m[1]!, plain(m[2]!)]),
      ),
    );
}
const digits = (code: string) =>
  new Intl.NumberFormat("en", {
    style: "currency",
    currency: code,
  }).resolvedOptions().maximumFractionDigits ?? 2;
/** Prices from an approved merchant's CSV, JSON or XML. Unknown products are refused. */
techAdmin.post("/offers", async (c) => {
  const v = await body(
    c,
    z.object({
      merchant: slug,
      format: z.enum(["csv", "json", "xml"]),
      text: z.string().min(2).max(2_000_000),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const m = await first<{ url: string; permission: string }>(
    c.env.DB,
    "SELECT url,permission FROM tech_merchants WHERE id=?",
    v.merchant,
  );
  if (!m) return fail(c, 404, "NOT_FOUND");
  if (m.permission !== "approved") return fail(c, 409, "PERMISSION_REQUIRED");
  let rows: Record<string, unknown>[];
  try {
    rows = (
      v.format === "xml" ? xmlRows(v.text) : parseRows(v.text, v.format)
    ).slice(0, 5000);
  } catch {
    return fail(c, 400, "UNREADABLE_FILE");
  }
  const known = await fetch(`${siteOrigin(c.env)}/tech/data/slugs.txt`, {
    signal: AbortSignal.timeout(10_000),
  })
    .then((r) => (r.ok ? r.text() : null))
    .catch(() => null);
  if (!known) return fail(c, 409, "CATALOGUE_UNREACHABLE");
  const slugs = new Map(
    known.split("\n").map((l) => l.split(" ") as [string, string]),
  );
  const host = new URL(m.url).hostname.replace(/^www\./, "");
  const now = Date.now();
  const good = new Map<string, Record<string, unknown>>();
  const problems: string[] = [];
  rows.forEach((raw, i) => {
    const p = Row.safeParse(raw);
    const bad = !p.success
      ? `${p.error.issues[0]?.path.join(".")}: ${p.error.issues[0]?.message}`
      : !slugs.has(p.data.product)
        ? "product is not in the catalogue"
        : !(
              new URL(p.data.url).hostname === host ||
              new URL(p.data.url).hostname.endsWith(`.${host}`)
            )
          ? "link leaves the merchant's site"
          : null;
    if (bad || !p.success)
      return void (
        problems.length < 50 && problems.push(`Row ${i + 1}: ${bad}`)
      );
    const o = p.data;
    const unit = 10 ** digits(o.currency);
    good.set(`${o.product}|${o.country}|${o.condition}`, {
      id: crypto.randomUUID(),
      product: o.product,
      category: slugs.get(o.product)!,
      merchant_id: v.merchant,
      country: o.country,
      currency: o.currency,
      price_minor: Math.round(o.price * unit),
      shipping_minor:
        o.shipping === undefined ? null : Math.round(o.shipping * unit),
      condition: o.condition,
      stock: o.stock,
      url: o.url,
      coupon: o.coupon ?? null,
      checked: now,
      expires: now + o.hours * 3_600_000,
      day: Math.floor(now / DAY),
    });
  });
  const list = [...good.values()];
  const set = (names: string[]) =>
    names.map((n) => `${n}=excluded.${n}`).join(",");
  const work: D1PreparedStatement[] = [];
  for (let i = 0; i < list.length; i += 400) {
    const part = list.slice(i, i + 400);
    const cols = [
      "id",
      "product",
      "category",
      "merchant_id",
      "country",
      "currency",
      "price_minor",
      "shipping_minor",
      "condition",
      "stock",
      "url",
      "coupon",
      "checked",
      "expires",
    ];
    work.push(
      bulk(
        c.env.DB,
        "tech_offers",
        cols,
        part,
        `ON CONFLICT(product,merchant_id,country,condition) DO UPDATE SET ${set(cols.slice(5).filter((x) => x !== "condition"))}`,
      ),
    );
    work.push(
      bulk(
        c.env.DB,
        "tech_prices",
        [
          "product",
          "country",
          "condition",
          "day",
          "price_minor",
          "currency",
          "merchant_id",
        ],
        part.filter((o) => o.stock !== "out"),
        "ON CONFLICT DO UPDATE SET price_minor=excluded.price_minor,currency=excluded.currency,merchant_id=excluded.merchant_id WHERE excluded.currency=tech_prices.currency AND excluded.price_minor<tech_prices.price_minor",
      ),
    );
  }
  if (work.length) await c.env.DB.batch(work);
  await run(
    c.env.DB,
    "INSERT INTO tech_imports VALUES (?,?,?,?,?,?,?)",
    crypto.randomUUID(),
    "operator",
    v.merchant,
    rows.length,
    list.length,
    JSON.stringify(problems),
    now,
  );
  await log(c, "offers.import", v.merchant);
  return c.json({ received: rows.length, accepted: list.length, problems });
});
