// Turns facts from an adapter into stored offers: check, match, store, index.
import {
  canonicalUrl,
  classifyCategory,
  classifyType,
  cleanTag,
  clip,
  dealScore,
  digest,
  factualSummary,
  isGenuinelyFree,
  linkFlags,
  plainText,
  priceFlags,
  rootDomain,
  slugify,
  titleKey,
  toMinor,
  minorDigits,
  trendScore,
  DEAL_TYPE_IDS,
  type RawOffer,
  type ScoreWeights,
  type SourceRow,
  type Verification,
  type DealState,
} from "@utilora/deals-engine";
import { all, bulk, DAY, unique, weights } from "./db.ts";

export interface IngestResult {
  created: number;
  updated: number;
  duplicates: number;
  review: number;
  rejected: number;
  records: { external_id: string; outcome: string; detail: string }[];
  ids: string[];
}
interface Existing {
  id: string;
  external_id: string;
  source_id: string;
  fingerprint: string;
  state: DealState;
  state_reason: string | null;
  verification: Verification;
  last_verified: number | null;
  locked: number;
  discovered: number;
  votes_up: number;
  votes_down: number;
  saves: number;
  clicks: number;
  open_reports: number;
}
/** Reasons with this prefix were set by a check and may be cleared by one. */
export const AUTO = "Check: ";
const text = (value: string | null | undefined, max: number) =>
  value ? plainText(value, max) || null : null;
const flag = (value: boolean | null | undefined) =>
  value === null || value === undefined ? null : Number(value);

type Refs = {
  categories: Map<string, string>;
  countries: Set<string>;
  rates: Map<string, number>;
};
async function loadRefs(db: D1Database): Promise<Refs> {
  const [categories, countries, rates] = await Promise.all([
    all<{ id: string; merged_into: string | null }>(
      db,
      "SELECT id,merged_into FROM deal_categories",
    ),
    all<{ code: string }>(db, "SELECT code FROM deal_countries"),
    all<{ currency: string; per_usd: number }>(
      db,
      "SELECT currency,per_usd FROM deal_rates",
    ),
  ]);
  return {
    categories: new Map(categories.map((c) => [c.id, c.merged_into ?? c.id])),
    countries: new Set(countries.map((c) => c.code)),
    rates: new Map([
      ["USD", 1],
      ...rates.map((r): [string, number] => [r.currency, r.per_usd]),
    ]),
  };
}
export const inUsd = (
  minor: number | null,
  currency: string | null,
  rates: Map<string, number>,
) => {
  const rate = currency ? rates.get(currency) : undefined;
  if (minor === 0) return 0;
  return minor === null || !currency || !rate
    ? null
    : Math.round((minor / 10 ** minorDigits(currency) / rate) * 100) / 100;
};

/** One checked record, or the reason it cannot be listed. */
async function prepare(
  o: RawOffer,
  source: Pick<SourceRow, "id" | "trust">,
  refs: Refs,
  now: number,
) {
  const title = plainText(o.title, 160);
  const merchantName = plainText(o.merchant.name, 80);
  const url = canonicalUrl(o.url);
  if (title.length < 2) return "The title is missing.";
  if (!slugify(merchantName)) return "The merchant is missing.";
  if (!url) return "The link is not a public web address.";
  if (o.expires && o.expires <= now) return "The offer has already ended.";
  if (o.type && !DEAL_TYPE_IDS.includes(o.type))
    return "The offer type is not known.";
  const currency = /^[A-Z]{3}$/.test(o.currency ?? "") ? o.currency! : null;
  const price = currency ? toMinor(o.price, currency) : null;
  const original = currency ? toMinor(o.originalPrice, currency) : null;
  let pct = o.discountPct ?? null;
  // A percentage is only worked out when both prices are known and one is lower.
  if (pct === null && price !== null && original && price < original)
    pct = Math.round((1 - price / original) * 1000) / 10;
  if (pct !== null && !(pct > 0 && pct <= 100)) pct = null;
  const type = classifyType(o);
  const free = isGenuinelyFree(type, price);
  const merchantUrl = canonicalUrl(o.merchant.url ?? "");
  const countries = unique(
    (o.countries ?? []).filter((c) => refs.countries.has(c)),
    String,
  );
  const excluded = unique(
    (o.excludedCountries ?? []).filter((c) => refs.countries.has(c)),
    String,
  );
  const category = (id: string) => refs.categories.get(id);
  const main = category(classifyCategory(o)) ?? category("other") ?? "other";
  const extra = [
    ...(o.categories ?? []),
    ...(o.student ? ["students"] : []),
    ...(o.startup ? ["startups"] : []),
    ...(free ? ["freebies"] : []),
    ...(type === "giveaway" ? ["giveaways"] : []),
  ].flatMap((id) => category(id) ?? []);
  const flags = [...linkFlags(url), ...priceFlags({ original, price, pct })];
  const id = await digest(`${source.id}|${o.externalId}`);
  const merchantSlug = slugify(merchantName, 60);
  const key = titleKey(title) || title.toLowerCase();
  const brand = text(o.brand, 80);
  const ref =
    o.product?.ref ?? (price && pct ? `${source.id}:${o.externalId}` : null);
  const productName = plainText(o.product?.name ?? title, 160);
  return {
    id,
    slug: `${slugify(title)}-${id.slice(0, 6)}`.replace(/^-/, ""),
    external_id: o.externalId.slice(0, 300),
    source_id: source.id,
    fingerprint: await digest(`${merchantSlug}|${key}`, 24),
    title,
    summary: clip(factualSummary(o), 220),
    // Only a short extract is kept; the source has the full text.
    body:
      text(o.body, 1200) ??
      (o.summary && plainText(o.summary, 700).length > 120
        ? plainText(o.summary, 700)
        : ""),
    merchant: {
      slug: merchantSlug,
      name: merchantName,
      url: merchantUrl,
      domain: rootDomain(merchantUrl),
    },
    merchant_id: "",
    brand_id: brand ? slugify(brand, 60) : null,
    brand,
    category_id: main,
    categories: unique([main, ...extra], String),
    product: ref
      ? {
          id: await digest(`product|${ref}`),
          ref,
          name: productName,
          slug: `${slugify(productName)}-${(await digest(`product|${ref}`)).slice(0, 5)}`,
          low: o.product?.reportedLow ?? null,
        }
      : null,
    product_id: ref ? await digest(`product|${ref}`) : null,
    type,
    image_url: canonicalUrl(o.image ?? ""),
    image_rights: text(o.imageRights, 160),
    original_minor:
      original !== null && price !== null && original <= price
        ? null
        : original,
    price_minor: price,
    currency: price === null && original === null ? null : currency,
    price_usd: inUsd(price, currency, refs.rates),
    discount_pct: free && pct === 100 ? 100 : pct,
    discount_minor:
      price !== null && original !== null && original > price
        ? original - price
        : null,
    price_evidence: text(o.priceEvidence, 300),
    url,
    source_url: canonicalUrl(o.sourceUrl ?? ""),
    availability:
      o.availability ?? (countries.length ? "countries" : "unknown"),
    countries,
    excluded,
    starts: o.starts ?? null,
    expires: o.expires ?? null,
    is_free: Number(free),
    permanent: flag(o.permanent),
    card_required: flag(o.cardRequired),
    subscription_required: flag(o.subscriptionRequired),
    auto_renews: flag(o.autoRenews),
    student: Number(o.student ?? false),
    startup: Number(o.startup ?? false),
    eligibility: text(o.eligibility, 400),
    subscription_note: text(o.subscriptionNote, 300),
    shipping: text(o.shipping, 200),
    redemption: text(o.redemption, 1500),
    terms: text(o.terms, 800),
    popularity: Math.min(1, Math.max(0, o.popularity ?? 0)),
    tags: unique(
      (o.tags ?? []).map(cleanTag).filter((t) => t.length > 1),
      String,
    ).slice(0, 8),
    coupon:
      o.coupon && /^[\x21-\x7e]{2,40}$/.test(o.coupon.trim())
        ? o.coupon.trim()
        : null,
    coupon_note: text(o.couponNote, 160),
    evidence: {
      method: o.evidence.method,
      text: clip(plainText(o.evidence.text, 400), 400),
      url: canonicalUrl(o.evidence.url ?? ""),
    },
    checked: o.verification ?? "pending",
    flags,
    needsReview: Boolean(o.needsReview),
  };
}
type Prepared = Exclude<Awaited<ReturnType<typeof prepare>>, string>;

const DEAL_COLUMNS =
  "id,slug,title,summary,body,merchant_id,brand_id,category_id,product_id,type,image_url,image_rights,original_minor,price_minor,currency,price_usd,discount_pct,discount_minor,price_evidence,url,source_url,source_id,external_id,fingerprint,availability,starts,expires,discovered,updated,last_seen,last_verified,verification,state,state_reason,is_free,permanent,card_required,subscription_required,auto_renews,student,startup,eligibility,subscription_note,shipping,redemption,terms,score,trend,popularity".split(
    ",",
  );
const KEEP = new Set(["id", "slug", "discovered", "source_id", "external_id"]);
/** An editor's wording and prices stay; only the "seen" times move. */
const FREE_WHEN_LOCKED = new Set([
  "last_seen",
  "last_verified",
  "updated",
  "score",
  "trend",
  "popularity",
]);
const UPSERT = `ON CONFLICT(id) DO UPDATE SET ${DEAL_COLUMNS.filter(
  (c) => !KEEP.has(c),
)
  .map((c) =>
    FREE_WHEN_LOCKED.has(c)
      ? `${c}=excluded.${c}`
      : `${c}=CASE WHEN locked=1 THEN ${c} ELSE excluded.${c} END`,
  )
  .join(",")}`;

export async function ingest(
  db: D1Database,
  source: Pick<SourceRow, "id" | "trust">,
  offers: RawOffer[],
  now = Date.now(),
  options: { publish?: boolean } = {},
): Promise<IngestResult> {
  const result: IngestResult = {
    created: 0,
    updated: 0,
    duplicates: 0,
    review: 0,
    rejected: 0,
    records: [],
    ids: [],
  };
  const note = (external_id: string, outcome: string, detail: string) =>
    result.records.push({
      external_id: external_id.slice(0, 300),
      outcome,
      detail,
    });
  const [refs, w] = await Promise.all([loadRefs(db), weights(db)]);
  const ready: Prepared[] = [];
  for (const offer of offers) {
    const p = await prepare(offer, source, refs, now);
    if (typeof p === "string") {
      result.rejected++;
      note(offer.externalId, "rejected", p);
    } else ready.push(p);
  }
  if (!ready.length) return result;

  const keys = JSON.stringify(ready.map((p) => p.external_id));
  const [known, aliases, merchants] = await Promise.all([
    all<Existing>(
      db,
      `SELECT d.id,d.external_id,d.source_id,d.fingerprint,d.state,d.state_reason,d.verification,d.last_verified,d.locked,d.discovered,d.votes_up,d.votes_down,d.saves,d.clicks,
       (SELECT COUNT(*) FROM deal_reports r WHERE r.deal_id=d.id AND r.status='open') AS open_reports
       FROM deals d WHERE (d.source_id=? AND d.external_id IN (SELECT value FROM json_each(?))) OR d.fingerprint IN (SELECT value FROM json_each(?))`,
      source.id,
      keys,
      JSON.stringify(ready.map((p) => p.fingerprint)),
    ),
    all<{ external_id: string; deal_id: string; state: DealState }>(
      db,
      "SELECT a.external_id,a.deal_id,d.state FROM deal_aliases a JOIN deals d ON d.id=a.deal_id WHERE a.source_id=? AND a.external_id IN (SELECT value FROM json_each(?))",
      source.id,
      keys,
    ),
    all<{ id: string; slug: string; trust: number; status: string }>(
      db,
      "SELECT id,slug,trust,status FROM deal_merchants WHERE slug IN (SELECT value FROM json_each(?))",
      JSON.stringify(ready.map((p) => p.merchant.slug)),
    ),
  ]);
  const own = new Map(
    known
      .filter((k) => k.source_id === source.id)
      .map((k) => [k.external_id, k]),
  );
  const live = (s: DealState) => s === "published" || s === "review";
  const prints = new Map(
    known.filter((k) => live(k.state)).map((k) => [k.fingerprint, k.id]),
  );
  const aliasOf = new Map(
    aliases.filter((a) => live(a.state)).map((a) => [a.external_id, a.deal_id]),
  );
  const shop = new Map(merchants.map((m) => [m.slug, m]));

  const keep: (Prepared & Record<string, unknown>)[] = [];
  const twins: {
    source_id: string;
    external_id: string;
    deal_id: string;
    reason: string;
  }[] = [];
  const checks: object[] = [];
  for (const p of ready) {
    const old = own.get(p.external_id);
    const twin = old
      ? undefined
      : (aliasOf.get(p.external_id) ?? prints.get(p.fingerprint));
    if (twin && twin !== p.id) {
      result.duplicates++;
      twins.push({
        source_id: source.id,
        external_id: p.external_id,
        deal_id: twin,
        reason: "Same merchant and title",
      });
      if (!aliasOf.has(p.external_id))
        note(p.external_id, "duplicate", `Same offer as ${twin}.`);
      continue;
    }
    prints.set(p.fingerprint, p.id);
    const merchant = shop.get(p.merchant.slug);
    p.merchant_id = merchant?.id ?? p.merchant.slug;
    const reasons = [...p.flags];
    if (merchant && merchant.status !== "active")
      reasons.push("the merchant is not approved");
    if (p.needsReview && !options.publish)
      reasons.push("needs a person to check it");
    let state: DealState = reasons.length ? "review" : "published";
    let reason: string | null = reasons.length
      ? `${AUTO}${reasons.join("; ")}.`
      : null;
    let verification: Verification = p.checked;
    let verified: number | null = p.checked === "pending" ? null : now;
    if (old) {
      // People's decisions outlast anything a feed says.
      const manual =
        old.state === "review" && !old.state_reason?.startsWith(AUTO);
      if (["rejected", "disabled"].includes(old.state) || manual) {
        state = old.state;
        reason = old.state_reason;
        verification = old.verification;
        verified = old.last_verified;
      } else if (
        old.verification === "community_confirmed" &&
        p.checked === "source_checked"
      )
        verification = "community_confirmed";
      result.updated++;
    } else result.created++;
    if (state === "review") {
      result.review++;
      if (!old)
        note(p.external_id, "review", reason ?? "Waiting for a person.");
    }
    const score = dealScore(
      {
        verification,
        sourceTrust: source.trust,
        merchantTrust: merchant?.trust ?? 50,
        discovered: old?.discovered ?? now,
        lastVerified: verified,
        expires: p.expires,
        discountPct: p.discount_pct,
        isFree: Boolean(p.is_free),
        up: old?.votes_up ?? 0,
        down: old?.votes_down ?? 0,
        saves: old?.saves ?? 0,
        clicks: old?.clicks ?? 0,
        openReports: old?.open_reports ?? 0,
        misleading:
          priceFlags({
            original: p.original_minor,
            price: p.price_minor,
            pct: p.discount_pct,
          }).length > 0,
        duplicates: 0,
        availability: p.availability,
        popularity: p.popularity,
      },
      now,
      w,
    );
    keep.push({
      ...p,
      state,
      state_reason: reason,
      verification,
      last_verified: verified,
      last_seen: now,
      updated: now,
      discovered: old?.discovered ?? now,
      score,
      trend: trendScore(
        score,
        { clicks: 0, saves: 0, votes: 0 },
        old?.discovered ?? now,
        now,
      ),
    });
    if (
      !old ||
      !old.last_verified ||
      now - old.last_verified > 7 * DAY ||
      old.verification !== verification
    )
      checks.push({
        id: crypto.randomUUID(),
        deal_id: p.id,
        method: p.evidence.method,
        outcome: verification,
        evidence: p.evidence.text,
        url: p.evidence.url,
        actor: `source:${source.id}`,
        created: now,
      });
    result.ids.push(p.id);
  }

  const statements: D1PreparedStatement[] = [];
  const put = (
    table: string,
    columns: string,
    rows: object[],
    conflict = "ON CONFLICT DO NOTHING",
  ) => {
    if (rows.length)
      statements.push(bulk(db, table, columns.split(","), rows, conflict));
  };
  const ids = JSON.stringify(keep.map((k) => k.id));
  const fresh = keep.filter((k) => !own.get(k.external_id)?.locked);
  const freshIds = JSON.stringify(fresh.map((k) => k.id));
  put(
    "deal_merchants",
    "id,slug,name,url,domain,trust,created,updated",
    unique(
      keep.filter((k) => !shop.has(k.merchant.slug)),
      (k) => k.merchant.slug,
    ).map((k) => ({
      id: k.merchant.slug,
      ...k.merchant,
      trust: Math.min(80, source.trust),
      created: now,
      updated: now,
    })),
  );
  put(
    "deal_brands",
    "id,slug,name",
    unique(
      keep.filter((k) => k.brand_id),
      (k) => k.brand_id!,
    ).map((k) => ({ id: k.brand_id, slug: k.brand_id, name: k.brand })),
  );
  const products = unique(
    keep.filter((k) => k.product),
    (k) => k.product!.id,
  );
  put(
    "deal_products",
    "id,slug,name,brand_id,category_id,image_url,image_rights,external_ref,created,updated",
    products.map((k) => ({
      ...k.product,
      external_ref: k.product!.ref,
      brand_id: k.brand_id,
      category_id: k.category_id,
      image_url: k.image_url,
      image_rights: k.image_rights,
      created: now,
      updated: now,
    })),
    "ON CONFLICT(id) DO UPDATE SET name=excluded.name,image_url=COALESCE(excluded.image_url,image_url),image_rights=COALESCE(excluded.image_rights,image_rights),updated=excluded.updated",
  );
  put("deals", DEAL_COLUMNS.join(","), keep, UPSERT);
  put(
    "deal_aliases",
    "source_id,external_id,deal_id,reason",
    twins,
    "ON CONFLICT(source_id,external_id) DO UPDATE SET deal_id=excluded.deal_id",
  );
  if (fresh.length) {
    for (const table of ["deal_category_map", "deal_tags", "deal_country_map"])
      statements.push(
        db
          .prepare(
            `DELETE FROM ${table} WHERE deal_id IN (SELECT value FROM json_each(?))`,
          )
          .bind(freshIds),
      );
    statements.push(
      db
        .prepare(
          "DELETE FROM deal_search WHERE deal_id IN (SELECT value FROM json_each(?))",
        )
        .bind(freshIds),
    );
    put(
      "deal_category_map",
      "deal_id,category_id",
      fresh.flatMap((k) =>
        k.categories.map((category_id) => ({ deal_id: k.id, category_id })),
      ),
    );
    put(
      "deal_tags",
      "deal_id,tag",
      fresh.flatMap((k) => k.tags.map((tag) => ({ deal_id: k.id, tag }))),
    );
    put(
      "deal_country_map",
      "deal_id,country,excluded",
      fresh.flatMap((k) => [
        ...k.countries.map((country) => ({
          deal_id: k.id,
          country,
          excluded: 0,
        })),
        ...k.excluded.map((country) => ({
          deal_id: k.id,
          country,
          excluded: 1,
        })),
      ]),
    );
    put(
      "deal_coupons",
      "id,deal_id,code,note",
      fresh
        .filter((k) => k.coupon)
        .map((k) => ({
          id: crypto.randomUUID(),
          deal_id: k.id,
          code: k.coupon,
          note: k.coupon_note,
        })),
    );
    put(
      "deal_search",
      "deal_id,title,merchant,tags,body",
      fresh.map((k) => ({
        deal_id: k.id,
        title: k.title,
        merchant: k.merchant.name,
        tags: [...k.tags, ...k.categories].join(" "),
        body: k.summary,
      })),
      "",
    );
  }
  put(
    "deal_verifications",
    "id,deal_id,method,outcome,evidence,url,actor,created",
    checks,
  );
  const priced = keep
    .filter(
      (k) =>
        k.product &&
        k.price_minor !== null &&
        k.currency &&
        k.state === "published",
    )
    .map((k) => ({
      product_id: k.product!.id,
      merchant_id: k.merchant_id,
      deal_id: k.id,
      price_minor: k.price_minor,
      original_minor: k.original_minor,
      currency: k.currency,
      url: k.url,
      source_id: source.id,
      last_seen: now,
      day: Math.floor(now / DAY),
    }));
  put(
    "deal_offers",
    "product_id,merchant_id,deal_id,price_minor,original_minor,currency,url,source_id,last_seen",
    priced,
    "ON CONFLICT(product_id,merchant_id,currency) DO UPDATE SET deal_id=excluded.deal_id,price_minor=excluded.price_minor,original_minor=excluded.original_minor,url=excluded.url,source_id=excluded.source_id,last_seen=excluded.last_seen",
  );
  put(
    "deal_prices",
    "product_id,merchant_id,currency,day,price_minor,source_id",
    priced,
    "ON CONFLICT DO UPDATE SET price_minor=MIN(price_minor,excluded.price_minor)",
  );
  if (result.created) {
    const words = new Map<string, number>();
    for (const k of keep.filter((k) => !own.has(k.external_id)))
      for (const word of new Set(
        `${k.title} ${k.merchant.name}`.toLowerCase().match(/\p{L}{3,24}/gu) ??
          [],
      ))
        words.set(word, (words.get(word) ?? 0) + 1);
    put(
      "deal_terms",
      "term,uses",
      [...words].map(([term, uses]) => ({ term, uses })),
      "ON CONFLICT(term) DO UPDATE SET uses=uses+excluded.uses",
    );
  }
  if (keep.some((k) => k.product))
    statements.push(
      bestOffer(
        db,
        keep.flatMap((k) => k.product_id ?? []),
      ),
    );
  if (keep.length)
    statements.push(
      db
        .prepare(
          "DELETE FROM deal_aliases WHERE source_id=? AND external_id IN (SELECT external_id FROM deals WHERE id IN (SELECT value FROM json_each(?)))",
        )
        .bind(source.id, ids),
    );
  if (statements.length) await db.batch(statements);
  // Their place among the merchant's other offers is only known now.
  await rescore(db, result.ids, now, w);
  return result;
}
/** Listings show one card per product: the cheapest live offer. */
export const bestOffer = (db: D1Database, products: string[]) =>
  db
    .prepare(
      `UPDATE deals SET best_offer=(state!='published' OR id=(SELECT x.id FROM deals x WHERE x.product_id=deals.product_id AND x.state='published' ORDER BY x.price_usd IS NULL,x.price_usd,x.score DESC,x.id LIMIT 1))
     WHERE product_id IN (SELECT value FROM json_each(?))`,
    )
    .bind(JSON.stringify(unique(products, String)));

/** Works out scores again from what is stored. */
export async function rescore(
  db: D1Database,
  ids: string[],
  now = Date.now(),
  w?: ScoreWeights,
) {
  if (!ids.length) return;
  w ??= await weights(db);
  const list = JSON.stringify(ids);
  const rows = await all<{
    id: string;
    verification: Verification;
    source_trust: number;
    merchant_trust: number;
    discovered: number;
    last_verified: number | null;
    expires: number | null;
    discount_pct: number | null;
    is_free: number;
    votes_up: number;
    votes_down: number;
    saves: number;
    clicks: number;
    reports: number;
    duplicates: number;
    availability: "global" | "countries" | "unknown";
    popularity: number;
    original_minor: number | null;
    price_minor: number | null;
    c7: number;
    s7: number;
    v7: number;
    ahead: number;
  }>(
    db,
    `SELECT d.*,s.trust AS source_trust,m.trust AS merchant_trust,
     (SELECT COUNT(*) FROM deal_reports r WHERE r.deal_id=d.id AND r.status='open') AS reports,(SELECT COUNT(*) FROM deal_reports r WHERE r.deal_id=d.id AND r.status='open' AND r.reason='duplicate') AS duplicates,
     (SELECT COUNT(*) FROM deal_clicks c WHERE c.deal_id=d.id AND c.created>?1) AS c7,(SELECT COUNT(*) FROM deal_saves v WHERE v.deal_id=d.id AND v.created>?1) AS s7,
     (SELECT COALESCE(SUM(value),0) FROM deal_votes v WHERE v.deal_id=d.id AND v.kind='vote' AND v.created>?1) AS v7,
     (SELECT COUNT(*) FROM (SELECT 1 FROM deals x WHERE x.merchant_id=d.merchant_id AND x.state='published' AND (x.score,x.id)>(d.score,d.id) LIMIT 60)) AS ahead
     FROM deals d JOIN deal_sources s ON s.id=d.source_id JOIN deal_merchants m ON m.id=d.merchant_id WHERE d.id IN (SELECT value FROM json_each(?2))`,
    now - 7 * DAY,
    list,
  );
  const next = rows.map((r) => {
    const score = dealScore(
      {
        verification: r.verification,
        sourceTrust: r.source_trust,
        merchantTrust: r.merchant_trust,
        discovered: r.discovered,
        lastVerified: r.last_verified,
        expires: r.expires,
        discountPct: r.discount_pct,
        isFree: Boolean(r.is_free),
        up: r.votes_up,
        down: r.votes_down,
        saves: r.saves,
        clicks: r.clicks,
        openReports: r.reports,
        duplicates: r.duplicates,
        misleading:
          priceFlags({
            original: r.original_minor,
            price: r.price_minor,
            pct: r.discount_pct,
          }).length > 0,
        availability: r.availability,
        popularity: r.popularity,
      },
      now,
      w,
    );
    return {
      id: r.id,
      score,
      trend: trendScore(
        score,
        { clicks: r.c7, saves: r.s7, votes: r.v7 },
        r.discovered,
        now,
        r.ahead,
      ),
    };
  });
  await db
    .prepare(
      "UPDATE deals SET score=j.score,trend=j.trend FROM (SELECT json_extract(value,'$.id') AS id,json_extract(value,'$.score') AS score,json_extract(value,'$.trend') AS trend FROM json_each(?)) j WHERE deals.id=j.id",
    )
    .bind(JSON.stringify(next))
    .run();
}
