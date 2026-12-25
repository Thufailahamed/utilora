// Everything a visitor can read without a profile.
import { Hono, type Context } from "hono";
import { z } from "zod";
import {
  COUNTRIES,
  DISCLOSURE,
  SORTS,
  TYPES,
} from "@utilora/deals-engine/catalog";
import { isPublicHost, searchWords } from "@utilora/deals-engine";
import type { Bindings } from "../index.ts";
import { body, fail, hash, player } from "../play.ts";
import { all, audit, DAY, first, run, setting } from "./db.ts";
import { sendEmail, siteOrigin } from "./email.ts";
import * as q from "./queries.ts";
import { human } from "./human.ts";
import { afterReport } from "./community.ts";

export type Env = { Bindings: Bindings };
export const publicDeals = new Hono<Env>();

/** Answers from the data centre's cache until the data version changes. */
async function cached(
  c: Context<Env>,
  seconds: number,
  make: () => Promise<unknown>,
) {
  const store = (globalThis as { caches?: { default?: Cache } }).caches
    ?.default;
  let key: Request | null = null;
  if (store) {
    const url = new URL(c.req.url);
    url.searchParams.sort();
    url.searchParams.set("_v", String(await setting(c.env.DB, "version", 1)));
    key = new Request(url.href);
    const hit = await store.match(key);
    if (hit) return new Response(hit.body, hit);
  }
  const data = await make();
  if (data === null) return fail(c, 404, "NOT_FOUND");
  const answer = c.json(data as object, 200, {
    "Cache-Control": `public, max-age=0, s-maxage=${seconds}`,
  });
  if (store && key) {
    const copy = answer.clone();
    const save = store.put(key, copy);
    try {
      c.executionCtx.waitUntil(save);
    } catch {
      await save;
    }
  }
  return answer;
}
const pageOf = (c: Context) =>
  Math.min(200, Math.max(1, Math.trunc(Number(c.req.query("page"))) || 1));
const slugOf = (c: Context) => (c.req.param("slug") ?? "").slice(0, 120);

publicDeals.get("/config", (c) =>
  cached(c, 300, async () => ({
    types: TYPES,
    sorts: SORTS,
    disclosure: DISCLOSURE,
    countries: COUNTRIES.map(([code, name, currency]) => ({
      code,
      name,
      currency,
    })),
    rates: await all(
      c.env.DB,
      "SELECT currency,per_usd,as_of,provider FROM deal_rates ORDER BY currency",
    ),
    email: Boolean(c.env.EMAIL && c.env.DEALS_EMAIL_FROM),
    turnstile: c.env.TURNSTILE_SECRET
      ? (c.env.TURNSTILE_SITE_KEY ?? null)
      : null,
  })),
);
publicDeals.get("/home", (c) =>
  cached(c, 120, async () => {
    const country = q.readFilter(c.req.query()).country;
    const [home, categories, trending, ads] = await Promise.all([
      q.home(c.env.DB, country),
      q.categories(c.env.DB),
      q.trendingSearches(c.env.DB),
      q.sponsored(c.env.DB, "home", ""),
    ]);
    return { ...home, categories, trending, sponsored: ads };
  }),
);
publicDeals.get("/list", (c) =>
  cached(c, 60, async () => {
    const f = q.readFilter(c.req.query());
    const [list, ads] = await Promise.all([
      q.listDeals(c.env.DB, f, pageOf(c)),
      q.sponsored(
        c.env.DB,
        f.category ? "category" : f.merchant ? "merchant" : "listing",
        f.category ?? f.merchant ?? "",
      ),
    ]);
    return { ...list, sponsored: ads };
  }),
);
/** Totals only. Long or number-heavy text may be personal, so it is never kept. */
const loggable = (text: string) =>
  text.length >= 3 && text.length <= 40 && !/[@\d]{4,}|@|https?:/.test(text);
publicDeals.get("/search", async (c) => {
  const text = (c.req.query("q") ?? "").trim().slice(0, 100);
  const f = q.readFilter(c.req.query());
  if (!text)
    return c.json({
      ...(await q.listDeals(c.env.DB, f, pageOf(c))),
      corrected: null,
      sponsored: [],
    });
  const found = await q.searchDeals(c.env.DB, text, f, pageOf(c));
  const term = searchWords(text).join(" ");
  if (found.page === 1 && loggable(text) && term)
    await run(
      c.env.DB,
      "INSERT INTO deal_searches VALUES (?,?,1,?) ON CONFLICT(day,term) DO UPDATE SET hits=hits+1,results=excluded.results",
      Math.floor(Date.now() / DAY),
      term,
      found.total,
    );
  return c.json(
    { ...found, sponsored: await q.sponsored(c.env.DB, "search", "") },
    200,
    { "Cache-Control": "no-store" },
  );
});
publicDeals.get("/suggest", (c) =>
  cached(c, 300, () =>
    q.suggest(c.env.DB, (c.req.query("q") ?? "").trim().slice(0, 60)),
  ),
);
publicDeals.get("/trending-searches", (c) =>
  cached(c, 600, () => q.trendingSearches(c.env.DB)),
);
publicDeals.get("/categories", (c) =>
  cached(c, 300, () => q.categories(c.env.DB)),
);
publicDeals.get("/merchants", (c) =>
  cached(c, 300, () => q.merchants(c.env.DB)),
);
publicDeals.get("/merchant/:slug", (c) =>
  cached(c, 120, async () => {
    const m = await first<{ id: string }>(
      c.env.DB,
      "SELECT id,slug,name,url,domain,description,owner_id IS NOT NULL AS claimed,created FROM deal_merchants WHERE slug=? AND status='active'",
      slugOf(c),
    );
    if (!m) return null;
    const f = { ...q.readFilter(c.req.query()), merchant: slugOf(c) };
    const [list, ended, facts] = await Promise.all([
      q.listDeals(c.env.DB, f, pageOf(c)),
      all<q.Card>(
        c.env.DB,
        `SELECT ${q.CARD} ${q.FROM} WHERE d.merchant_id=? AND d.state='expired' ORDER BY d.updated DESC LIMIT 6`,
        m.id,
      ),
      first(
        c.env.DB,
        "SELECT COUNT(*) AS deals,SUM(is_free) AS free,MAX(discount_pct) AS top,MAX(last_verified) AS checked FROM deals WHERE merchant_id=? AND state='published'",
        m.id,
      ),
    ]);
    return { merchant: { ...m, id: undefined }, ...list, ended, facts };
  }),
);
publicDeals.get("/collections", (c) =>
  cached(c, 300, () => q.collections(c.env.DB)),
);
publicDeals.get("/collection/:slug", (c) =>
  cached(c, 120, () => q.collection(c.env.DB, slugOf(c), pageOf(c))),
);
publicDeals.get("/item/:slug", (c) =>
  cached(c, 60, () => q.dealBySlug(c.env.DB, slugOf(c))),
);
publicDeals.get("/product/:slug", (c) =>
  cached(c, 120, () => q.product(c.env.DB, slugOf(c))),
);
/** Only countries with offers that name them get a landing page. */
publicDeals.get("/countries", (c) =>
  cached(c, 600, () =>
    all(
      c.env.DB,
      "SELECT k.code,k.name,k.currency,COUNT(DISTINCT d.id) AS deals FROM deal_countries k JOIN deal_country_map x ON x.country=k.code AND x.excluded=0 JOIN deals d ON d.id=x.deal_id AND d.state='published' GROUP BY k.code ORDER BY deals DESC,k.position",
    ),
  ),
);
publicDeals.get("/sources", (c) =>
  cached(c, 600, () =>
    all(
      c.env.DB,
      "SELECT s.id,s.name,s.homepage,s.terms_url,s.attribution,s.permission_note,s.last_success,(SELECT COUNT(*) FROM deals d WHERE d.source_id=s.id AND d.state='published') AS deals FROM deal_sources s WHERE s.permission='approved' ORDER BY deals DESC",
    ),
  ),
);
publicDeals.get("/sitemap", (c) =>
  cached(c, 3600, async () => ({
    deals: await all(
      c.env.DB,
      "SELECT slug,updated FROM deals WHERE state='published' AND best_offer=1 AND verification!='pending' ORDER BY score DESC LIMIT 45000",
    ),
    merchants: await all(
      c.env.DB,
      "SELECT m.slug,MAX(d.updated) AS updated FROM deal_merchants m JOIN deals d ON d.merchant_id=m.id AND d.state='published' WHERE m.status='active' GROUP BY m.id HAVING COUNT(*)>=3",
    ),
    categories: (
      (await q.categories(c.env.DB)) as { slug: string; deals: number }[]
    )
      .filter((k) => k.deals >= 3)
      .map((k) => k.slug),
    collections: (await q.collections(c.env.DB))
      .filter((k) => k.deals >= 3)
      .map((k) => k.slug),
    countries: (
      await all<{ code: string }>(
        c.env.DB,
        "SELECT x.country AS code FROM deal_country_map x JOIN deals d ON d.id=x.deal_id AND d.state='published' WHERE x.excluded=0 GROUP BY x.country HAVING COUNT(*)>=3",
      )
    ).map((k) => k.code),
  })),
);
publicDeals.get("/feed", (c) =>
  cached(
    c,
    600,
    async () =>
      (
        await q.listDeals(
          c.env.DB,
          { ...q.readFilter(c.req.query()), sort: "latest" },
          1,
          50,
        )
      ).items,
  ),
);

const IMAGE = /^image\/(png|jpeg|webp|gif|avif)$/;
/** Pictures pass through here: the store never sees the visitor's address. */
publicDeals.get("/img/:id", async (c) => {
  const id = c.req.param("id");
  if (!/^[\w-]{8,40}$/.test(id)) return fail(c, 404, "NOT_FOUND");
  const row = await first<{ image_url: string | null }>(
    c.env.DB,
    "SELECT image_url FROM deals WHERE id=? AND state IN ('published','expired')",
    id,
  );
  if (!row?.image_url) return fail(c, 404, "NOT_FOUND");
  const own = /^https:\/\/r2\.invalid\/([\w-]+)$/.exec(row.image_url);
  const headers = {
    "Cache-Control": "public, max-age=86400, s-maxage=2592000",
    "Content-Security-Policy": "default-src 'none'",
    "X-Content-Type-Options": "nosniff",
  };
  if (own) {
    const image = await first<{ r2_key: string; mime: string }>(
      c.env.DB,
      "SELECT r2_key,mime FROM deal_images WHERE id=? AND status='approved'",
      own[1],
    );
    const object = image && (await c.env.DEAL_IMAGES?.get(image.r2_key));
    return object
      ? new Response(object.body as ReadableStream, {
          headers: { ...headers, "Content-Type": image.mime },
        })
      : fail(c, 404, "NOT_FOUND");
  }
  let url = row.image_url;
  try {
    for (let hop = 0; hop < 3; hop++) {
      const at = new URL(url);
      if (at.protocol !== "https:" || !isPublicHost(at.hostname)) break;
      const r = await fetch(at, {
        redirect: "manual",
        signal: AbortSignal.timeout(8000),
        headers: { Accept: "image/avif,image/webp,image/*" },
      });
      const next = r.headers.get("location");
      if (r.status >= 300 && r.status < 400 && next) {
        url = new URL(next, at).href;
        continue;
      }
      const mime = r.headers.get("content-type")?.split(";")[0]?.trim() ?? "";
      if (
        r.status !== 200 ||
        !IMAGE.test(mime) ||
        Number(r.headers.get("content-length") ?? 0) > 5_000_000
      )
        break;
      const bytes = await r.arrayBuffer();
      if (bytes.byteLength > 5_000_000) break;
      return new Response(bytes, {
        headers: { ...headers, "Content-Type": mime },
      });
    }
  } catch {
    // Falls through: the page then shows the category tile.
  }
  return c.json({ error: { code: "IMAGE_UNAVAILABLE" } }, 404, {
    "Cache-Control": "public, max-age=3600",
  });
});

/** The only way out. It can only lead to an address stored with the offer. */
publicDeals.get("/out/:id", async (c) => {
  const id = c.req.param("id");
  const deal = await first<{
    url: string;
    state: string;
    merchant_id: string;
    slug: string;
    affiliate_allowed: number;
  }>(
    c.env.DB,
    "SELECT d.url,d.state,d.merchant_id,d.slug,s.affiliate_allowed FROM deals d JOIN deal_sources s ON s.id=d.source_id WHERE d.id=?",
    id,
  );
  if (!deal) return fail(c, 404, "NOT_FOUND");
  if (deal.state !== "published")
    return c.json({ error: { code: "DEAL_ENDED" } }, 410);
  const country = /^[A-Z]{2}$/.test(c.req.header("CF-IPCountry") ?? "")
    ? c.req.header("CF-IPCountry")!
    : "";
  const placement = /^[a-z-]{1,20}$/.test(c.req.query("p") ?? "")
    ? c.req.query("p")!
    : "";
  const link = deal.affiliate_allowed
    ? await first<{
        url: string;
        program_id: string;
        click_param: string | null;
      }>(
        c.env.DB,
        "SELECT l.url,l.program_id,n.click_param FROM deal_affiliate_links l JOIN deal_programs p ON p.id=l.program_id AND p.status='active' JOIN deal_networks n ON n.id=p.network_id AND n.status='active' WHERE l.deal_id=? AND l.ok=1 AND l.country IN ('',?) ORDER BY l.country DESC LIMIT 1",
        id,
        country,
      )
    : null;
  const campaign = /^[\w-]{36}$/.test(c.req.query("k") ?? "")
    ? await first<{ id: string }>(
        c.env.DB,
        "SELECT id FROM deal_campaigns WHERE id=? AND deal_id=? AND status='active'",
        c.req.query("k"),
        id,
      )
    : null;
  const click = crypto.randomUUID();
  const target = new URL(link?.url ?? deal.url);
  if (link?.click_param) target.searchParams.set(link.click_param, click);
  // Known crawlers and prefetches are sent on without being counted.
  const counted =
    !/bot|crawl|spider|preview|slurp/i.test(c.req.header("User-Agent") ?? "") &&
    !/prefetch/i.test(
      c.req.header("Sec-Purpose") ?? c.req.header("Purpose") ?? "",
    );
  if (counted)
    await c.env.DB.batch([
      c.env.DB.prepare("INSERT INTO deal_clicks VALUES (?,?,?,?,?,?,?,?)").bind(
        click,
        id,
        deal.merchant_id,
        link?.program_id ?? null,
        campaign?.id ?? null,
        placement,
        country,
        Date.now(),
      ),
      c.env.DB.prepare("UPDATE deals SET clicks=clicks+1 WHERE id=?").bind(id),
      ...(campaign
        ? [
            c.env.DB.prepare(
              "UPDATE deal_campaigns SET clicks=clicks+1 WHERE id=?",
            ).bind(campaign.id),
          ]
        : []),
    ]);
  return c.body(null, 302, {
    Location: target.href,
    "Cache-Control": "no-store",
    "Referrer-Policy": "strict-origin",
    "X-Robots-Tag": "noindex, nofollow",
  });
});

export const REASONS = [
  "expired",
  "coupon_invalid",
  "price_wrong",
  "duplicate",
  "scam",
  "country",
  "rights",
  "other",
] as const;
publicDeals.post("/report", async (c) => {
  const v = await body(
    c,
    z.object({
      deal: z.string().max(40),
      reason: z.enum(REASONS),
      note: z.string().trim().max(500).default(""),
      token: z.string().max(3000).optional(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const p = await player(c);
  if (!p && !(await human(c, v.token)))
    return fail(c, 400, "HUMAN_CHECK_FAILED");
  if (
    !(await first(
      c.env.DB,
      "SELECT 1 FROM deals WHERE id=? AND state='published'",
      v.deal,
    ))
  )
    return fail(c, 404, "NOT_FOUND");
  // Without a profile a day-limited hash stops repeats; the address is not stored.
  const reporter =
    p?.id ??
    `guest:${(await hash(`${Math.floor(Date.now() / DAY)}|${c.req.header("CF-Connecting-IP") ?? "local"}|${c.env.ADMIN_ACCESS_TOKEN ?? ""}`)).slice(0, 24)}`;
  const recent = await first<{ n: number }>(
    c.env.DB,
    "SELECT COUNT(*) AS n FROM deal_reports WHERE reporter=? AND created>?",
    reporter,
    Date.now() - DAY,
  );
  if ((recent?.n ?? 0) >= 20) return fail(c, 429, "RATE_LIMITED");
  await run(
    c.env.DB,
    "INSERT INTO deal_reports(id,deal_id,member_id,reporter,reason,note,created) VALUES (?,?,?,?,?,?,?) ON CONFLICT DO NOTHING",
    crypto.randomUUID(),
    v.deal,
    p?.id ?? null,
    reporter,
    v.reason,
    v.note,
    Date.now(),
  );
  await afterReport(c.env.DB, v.deal);
  return c.json({ ok: true }, 201);
});

const email = z.string().trim().toLowerCase().email().max(200);
publicDeals.post("/newsletter", async (c) => {
  if (!c.env.EMAIL || !c.env.DEALS_EMAIL_FROM)
    return c.json({ error: { code: "EMAIL_NOT_CONFIGURED" } }, 503);
  const v = await body(
    c,
    z.object({
      email,
      frequency: z.enum(["daily", "weekly"]).default("weekly"),
      token: z.string().max(3000).optional(),
    }),
  );
  if (!v) return fail(c, 400, "INVALID_INPUT");
  if (!(await human(c, v.token))) return fail(c, 400, "HUMAN_CHECK_FAILED");
  const old = await first<{ confirmed: number | null; created: number }>(
    c.env.DB,
    "SELECT confirmed,created FROM deal_newsletter WHERE email=?",
    v.email,
  );
  // The answer is the same for every address, so nobody can probe the list.
  if (!old?.confirmed && !(old && Date.now() - old.created < DAY)) {
    const token = crypto.randomUUID();
    await run(
      c.env.DB,
      "INSERT INTO deal_newsletter(id,email,token,frequency,created) VALUES (?,?,?,?,?) ON CONFLICT(email) DO UPDATE SET token=excluded.token,frequency=excluded.frequency,created=excluded.created",
      crypto.randomUUID(),
      v.email,
      token,
      v.frequency,
      Date.now(),
    );
    await sendEmail(c.env, v.email, "Confirm your Utilora Deals newsletter", [
      "Someone asked for the Utilora Deals newsletter at this address. If that was you, confirm it here:",
      `${siteOrigin(c.env)}/deals/newsletter?confirm=${token}`,
      "If it was not you, ignore this message and nothing will be sent.",
    ]);
  }
  return c.json({ ok: true }, 202);
});
publicDeals.post("/newsletter/:action", async (c) => {
  const v = await body(c, z.object({ token: z.string().uuid() }));
  if (!v) return fail(c, 400, "INVALID_INPUT");
  const done =
    c.req.param("action") === "confirm"
      ? await run(
          c.env.DB,
          "UPDATE deal_newsletter SET confirmed=COALESCE(confirmed,?) WHERE token=?",
          Date.now(),
          v.token,
        )
      : c.req.param("action") === "unsubscribe"
        ? await run(
            c.env.DB,
            "DELETE FROM deal_newsletter WHERE token=?",
            v.token,
          )
        : null;
  return done?.meta.changes
    ? c.json({ ok: true })
    : fail(c, 404, "UNKNOWN_LINK");
});

/** Sales reported by an affiliate network, signed with a shared secret. */
publicDeals.post("/hooks/:network", async (c) => {
  const network = c.req.param("network");
  const secret = (c.env as unknown as Record<string, unknown>)[
    `DEALS_HOOK_${network.toUpperCase()}`
  ];
  if (!/^[a-z]{2,20}$/.test(network) || typeof secret !== "string")
    return c.json({ error: { code: "HOOK_NOT_CONFIGURED" } }, 503);
  const raw = await c.req.text();
  const at = Number(c.req.header("X-Utilora-Time"));
  const given = /^[0-9a-f]{64}$/.exec(
    c.req.header("X-Utilora-Signature") ?? "",
  )?.[0];
  if (!given || Math.abs(Date.now() - at) > 300_000)
    return fail(c, 401, "BAD_SIGNATURE");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const good = await crypto.subtle.verify(
    "HMAC",
    key,
    Uint8Array.from(given.match(/../g)!, (h) => parseInt(h, 16)),
    new TextEncoder().encode(`${at}.${raw}`),
  );
  if (!good) return fail(c, 401, "BAD_SIGNATURE");
  const parsed = z
    .object({
      id: z.string().min(1).max(120),
      click: z.string().uuid().nullish(),
      sale: z.number().int().nonnegative().nullish(),
      commission: z.number().int().nullish(),
      currency: z
        .string()
        .regex(/^[A-Z]{3}$/)
        .nullish(),
      status: z.enum(["pending", "approved", "declined"]),
    })
    .safeParse(JSON.parse(raw || "null"));
  if (!parsed.success) return fail(c, 400, "INVALID_INPUT");
  const s = parsed.data;
  if (
    !(await first(
      c.env.DB,
      "SELECT 1 FROM deal_networks WHERE id=? AND status='active'",
      network,
    ))
  )
    return fail(c, 404, "NOT_FOUND");
  await run(
    c.env.DB,
    "INSERT INTO deal_conversions VALUES (?,?,?,?,?,?,?,?,?) ON CONFLICT(network_id,external_id) DO UPDATE SET status=excluded.status,sale_minor=excluded.sale_minor,commission_minor=excluded.commission_minor",
    crypto.randomUUID(),
    network,
    s.id,
    s.click ?? null,
    s.sale ?? null,
    s.commission ?? null,
    s.currency ?? null,
    s.status,
    Date.now(),
  );
  await audit(c.env.DB, `hook:${network}`, "conversion", s.id);
  return c.json({ ok: true });
});
