// Merchant portal. Nothing here can change verification, score or order.
import { Hono } from "hono";
import { z } from "zod";
import {
  canonicalUrl,
  isPublicHost,
  plainText,
  rootDomain,
  sameSite,
  slugify,
} from "@utilora/deals-engine";
import { safeFetch } from "@utilora/deals-engine/server";
import { body, fail } from "../play.ts";
import { all, audit, DAY, first, run, touch } from "./db.ts";
import {
  signedIn,
  submission,
  submissionFlags,
  type MemberEnv,
} from "./member.ts";

export const merchantDeals = new Hono<MemberEnv>();
merchantDeals.use("*", signedIn);
merchantDeals.use("*", async (c, next) =>
  c.get("member").suspended ? fail(c, 401, "SUSPENDED") : next(),
);
const PROOF_PATH = "/.well-known/utilora-deals.txt";
interface Shop {
  id: string;
  slug: string;
  name: string;
  url: string | null;
  domain: string | null;
  description: string;
}
const mine = (db: D1Database, owner: string, slug: string) =>
  first<Shop>(
    db,
    "SELECT id,slug,name,url,domain,description FROM deal_merchants WHERE slug=? AND owner_id=? AND status!='blocked'",
    slug,
    owner,
  );

merchantDeals.get("/", async (c) => {
  const id = c.get("id");
  const [merchants, claims, submissions, campaigns] = await Promise.all([
    all(
      c.env.DB,
      `SELECT m.slug,m.name,m.url,m.description,m.status,(SELECT COUNT(*) FROM deals d WHERE d.merchant_id=m.id AND d.state='published') AS deals,(SELECT COALESCE(SUM(saves),0) FROM deals d WHERE d.merchant_id=m.id) AS saves,
      (SELECT COUNT(*) FROM deal_clicks k WHERE k.merchant_id=m.id AND k.created>?) AS clicks FROM deal_merchants m WHERE m.owner_id=?`,
      Date.now() - 30 * DAY,
      id,
    ),
    all(
      c.env.DB,
      "SELECT k.id,k.token,k.status,k.created,m.name,m.domain FROM deal_claims k JOIN deal_merchants m ON m.id=k.merchant_id WHERE k.member_id=? ORDER BY k.created DESC",
      id,
    ),
    all(
      c.env.DB,
      "SELECT json_extract(s.payload,'$.title') AS title,s.status,s.decision,s.created,m.name AS merchant,d.id AS deal,d.slug,d.state FROM deal_submissions s JOIN deal_merchants m ON m.id=s.merchant_id LEFT JOIN deals d ON d.id=s.deal_id WHERE m.owner_id=? AND s.kind='merchant' ORDER BY s.created DESC LIMIT 100",
      id,
    ),
    all(
      c.env.DB,
      "SELECT k.id,k.placement,k.target,k.status,k.starts,k.ends,k.clicks,d.title FROM deal_campaigns k JOIN deal_merchants m ON m.id=k.merchant_id LEFT JOIN deals d ON d.id=k.deal_id WHERE m.owner_id=? ORDER BY k.created DESC LIMIT 50",
      id,
    ),
  ]);
  return c.json({
    merchants,
    claims,
    submissions,
    campaigns,
    proofPath: PROOF_PATH,
    images: Boolean(c.env.DEAL_IMAGES),
  });
});
merchantDeals.post("/claim", async (c) => {
  const v = await body(
    c,
    z.object({
      name: z.string().trim().min(2).max(80),
      url: z.string().max(300),
    }),
  );
  const url = v && canonicalUrl(v.url);
  const domain = rootDomain(url);
  if (!v || !url || !domain) return fail(c, 400, "INVALID_INPUT");
  const open = await first<{ n: number }>(
    c.env.DB,
    "SELECT COUNT(*) AS n FROM deal_claims WHERE member_id=? AND status='pending'",
    c.get("id"),
  );
  if ((open?.n ?? 0) >= 5) return fail(c, 429, "RATE_LIMITED");
  // The proof is always asked from the domain on file, never from the one typed in.
  let shop = await first<{
    id: string;
    domain: string | null;
    owner_id: string | null;
    status: string;
  }>(
    c.env.DB,
    "SELECT id,domain,owner_id,status FROM deal_merchants WHERE domain=? OR slug=? ORDER BY domain=? DESC LIMIT 1",
    domain,
    slugify(v.name, 60),
    domain,
  );
  if (shop && shop.domain !== domain) return fail(c, 409, "NAME_TAKEN");
  if (shop?.owner_id || shop?.status === "blocked")
    return fail(c, 409, "ALREADY_CLAIMED");
  if (!shop) {
    const slug = slugify(v.name, 60);
    await run(
      c.env.DB,
      "INSERT INTO deal_merchants(id,slug,name,url,domain,trust,status,created,updated) VALUES (?,?,?,?,?,40,'review',?,?)",
      slug,
      slug,
      plainText(v.name, 80),
      new URL(url).origin,
      domain,
      Date.now(),
      Date.now(),
    );
    shop = { id: slug, domain, owner_id: null, status: "review" };
  }
  const token = `utilora-${crypto.randomUUID()}`;
  await run(
    c.env.DB,
    "INSERT INTO deal_claims(id,merchant_id,member_id,token,created) VALUES (?,?,?,?,?) ON CONFLICT(merchant_id,member_id) DO UPDATE SET status='pending'",
    crypto.randomUUID(),
    shop.id,
    c.get("id"),
    token,
    Date.now(),
  );
  return c.json(
    (await first(
      c.env.DB,
      "SELECT id,token FROM deal_claims WHERE merchant_id=? AND member_id=?",
      shop.id,
      c.get("id"),
    ))!,
    201,
  );
});
merchantDeals.post("/claim/:id/check", async (c) => {
  const claim = await first<{
    id: string;
    token: string;
    merchant_id: string;
    domain: string;
    owner_id: string | null;
  }>(
    c.env.DB,
    "SELECT k.id,k.token,k.merchant_id,m.domain,m.owner_id FROM deal_claims k JOIN deal_merchants m ON m.id=k.merchant_id WHERE k.id=? AND k.member_id=? AND k.status='pending'",
    c.req.param("id"),
    c.get("id"),
  );
  if (!claim || !isPublicHost(claim.domain)) return fail(c, 404, "NOT_FOUND");
  if (claim.owner_id) return fail(c, 409, "ALREADY_CLAIMED");
  const found = await Promise.all(
    [claim.domain, `www.${claim.domain}`].map(async (host) => {
      const page = await safeFetch(`https://${host}${PROOF_PATH}`, {
        maxBytes: 5000,
        timeoutMs: 8000,
      }).catch(() => null);
      // A redirect to another site would prove control of that site instead.
      return (
        page?.status === 200 &&
        sameSite(page.url, `https://${claim.domain}`) &&
        page.text.split(/\s+/).includes(claim.token)
      );
    }),
  );
  const proof = found.includes(true);
  if (!proof) return fail(c, 409, "PROOF_NOT_FOUND");
  await c.env.DB.batch([
    c.env.DB.prepare(
      "UPDATE deal_claims SET status='approved',proof=? WHERE id=?",
    ).bind(`Token found at ${claim.domain}${PROOF_PATH}`, claim.id),
    c.env.DB.prepare(
      "UPDATE deal_merchants SET owner_id=?,status='active',updated=? WHERE id=? AND owner_id IS NULL",
    ).bind(c.get("id"), Date.now(), claim.merchant_id),
  ]);
  await audit(
    c.env.DB,
    `member:${c.get("id")}`,
    "merchant.claimed",
    claim.merchant_id,
  );
  return c.json({ ok: true });
});
merchantDeals.post("/:slug/profile", async (c) => {
  const shop = await mine(c.env.DB, c.get("id"), c.req.param("slug"));
  const v = await body(
    c,
    z.object({ description: z.string().trim().max(600) }),
  );
  if (!shop) return fail(c, 404, "NOT_FOUND");
  if (!v) return fail(c, 400, "INVALID_INPUT");
  await run(
    c.env.DB,
    "UPDATE deal_merchants SET description=?,updated=? WHERE id=?",
    plainText(v.description, 600),
    Date.now(),
    shop.id,
  );
  await touch(c.env.DB);
  return c.json({ ok: true });
});
merchantDeals.post("/:slug/offers", async (c) => {
  const shop = await mine(c.env.DB, c.get("id"), c.req.param("slug"));
  const v = await body(c, submission);
  if (!shop) return fail(c, 404, "NOT_FOUND");
  const url = v && canonicalUrl(v.url);
  if (!v || !url) return fail(c, 400, "INVALID_INPUT");
  const n = await first<{ n: number }>(
    c.env.DB,
    "SELECT COUNT(*) AS n FROM deal_submissions WHERE member_id=? AND created>?",
    c.get("id"),
    Date.now() - DAY,
  );
  if ((n?.n ?? 0) >= 50) return fail(c, 429, "RATE_LIMITED");
  if (
    await first(
      c.env.DB,
      "SELECT 1 FROM deal_submissions WHERE url=? AND status='pending'",
      url,
    )
  )
    return fail(c, 409, "ALREADY_EXISTS");
  if (
    v.image &&
    !(await first(
      c.env.DB,
      "SELECT 1 FROM deal_images WHERE id=? AND merchant_id=?",
      v.image,
      shop.id,
    ))
  )
    return fail(c, 400, "INVALID_INPUT");
  const flags = await submissionFlags(c.env.DB, v, url);
  if (shop.domain && rootDomain(url) !== shop.domain)
    flags.push("the link leaves the merchant's own website");
  await run(
    c.env.DB,
    "INSERT INTO deal_submissions(id,member_id,merchant_id,kind,payload,url,flags,created) VALUES (?,?,?,'merchant',?,?,?,?)",
    crypto.randomUUID(),
    c.get("id"),
    shop.id,
    JSON.stringify({ ...v, token: undefined, merchant: shop.name }),
    url,
    JSON.stringify(flags),
    Date.now(),
  );
  return c.json({ status: "pending" }, 201);
});
merchantDeals.post("/:slug/offers/:deal/end", async (c) => {
  const shop = await mine(c.env.DB, c.get("id"), c.req.param("slug"));
  const r =
    shop &&
    (await run(
      c.env.DB,
      "UPDATE deals SET state='expired',verification='expired',state_reason='The merchant ended this offer.',updated=?,locked=1 WHERE id=? AND merchant_id=? AND state='published'",
      Date.now(),
      c.req.param("deal"),
      shop.id,
    ));
  if (!r || !r.meta.changes) return fail(c, 404, "NOT_FOUND");
  await audit(
    c.env.DB,
    `member:${c.get("id")}`,
    "deal.ended",
    c.req.param("deal"),
  );
  await touch(c.env.DB);
  return c.json({ ok: true });
});
merchantDeals.get("/:slug/analytics", async (c) => {
  const shop = await mine(c.env.DB, c.get("id"), c.req.param("slug"));
  if (!shop) return fail(c, 404, "NOT_FOUND");
  const since = Date.now() - 30 * DAY;
  const [days, countries, deals] = await Promise.all([
    all(
      c.env.DB,
      "SELECT created/86400000 AS day,COUNT(*) AS clicks FROM deal_clicks WHERE merchant_id=? AND created>? GROUP BY day ORDER BY day",
      shop.id,
      since,
    ),
    all(
      c.env.DB,
      "SELECT country,COUNT(*) AS clicks FROM deal_clicks WHERE merchant_id=? AND created>? GROUP BY country ORDER BY clicks DESC LIMIT 10",
      shop.id,
      since,
    ),
    all(
      c.env.DB,
      "SELECT id,title,slug,state,clicks,saves,votes_up,votes_down,expires FROM deals WHERE merchant_id=? AND state IN ('published','expired') ORDER BY state='published' DESC,clicks DESC LIMIT 50",
      shop.id,
    ),
  ]);
  return c.json({ since, days, countries, deals });
});
/** A request only. An administrator agrees terms and switches a campaign on. */
merchantDeals.post("/:slug/campaigns", async (c) => {
  const shop = await mine(c.env.DB, c.get("id"), c.req.param("slug"));
  const v = await body(
    c,
    z.object({
      deal: z.string().max(40),
      placement: z.enum([
        "home",
        "listing",
        "category",
        "search",
        "merchant",
        "collection",
      ]),
      note: z.string().trim().max(500).default(""),
    }),
  );
  if (!shop) return fail(c, 404, "NOT_FOUND");
  if (
    !v ||
    !(await first(
      c.env.DB,
      "SELECT 1 FROM deals WHERE id=? AND merchant_id=? AND state='published'",
      v.deal,
      shop.id,
    ))
  )
    return fail(c, 400, "INVALID_INPUT");
  await run(
    c.env.DB,
    "INSERT INTO deal_campaigns(id,merchant_id,deal_id,placement,note,created) VALUES (?,?,?,?,?,?)",
    crypto.randomUUID(),
    shop.id,
    v.deal,
    v.placement,
    plainText(v.note, 500),
    Date.now(),
  );
  return c.json({ status: "requested" }, 201);
});
const MAGIC: [string, (b: Uint8Array) => boolean][] = [
  [
    "image/png",
    (b) => b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47,
  ],
  ["image/jpeg", (b) => b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff],
  [
    "image/webp",
    (b) =>
      String.fromCharCode(...b.slice(0, 4)) === "RIFF" &&
      String.fromCharCode(...b.slice(8, 12)) === "WEBP",
  ],
];
merchantDeals.post("/:slug/images", async (c) => {
  if (!c.env.DEAL_IMAGES)
    return c.json({ error: { code: "STORAGE_NOT_CONFIGURED" } }, 503);
  const shop = await mine(c.env.DB, c.get("id"), c.req.param("slug"));
  if (!shop) return fail(c, 404, "NOT_FOUND");
  if (c.req.header("X-Rights") !== "owner")
    return fail(c, 400, "RIGHTS_NOT_CONFIRMED");
  const bytes = new Uint8Array(await c.req.arrayBuffer());
  const mime = MAGIC.find(([, test]) => test(bytes))?.[0];
  if (!mime || bytes.length > 2_000_000) return fail(c, 400, "INVALID_IMAGE");
  const id = crypto.randomUUID();
  const key = `deals/${shop.id}/${id}`;
  await c.env.DEAL_IMAGES.put(key, bytes, {
    httpMetadata: { contentType: mime },
  });
  await run(
    c.env.DB,
    "INSERT INTO deal_images(id,merchant_id,r2_key,mime,size,rights,created) VALUES (?,?,?,?,?,?,?)",
    id,
    shop.id,
    key,
    mime,
    bytes.length,
    "The merchant confirmed that it owns this image.",
    Date.now(),
  );
  return c.json({ id }, 201);
});
