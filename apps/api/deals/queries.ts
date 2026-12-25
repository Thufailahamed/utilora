// Read side: listings, search and deal pages.
import { distance, ftsQuery, searchWords } from "@utilora/deals-engine";
import {
  SORTS,
  type DealFilter,
  type SortId,
} from "@utilora/deals-engine/catalog";
import { all, DAY, first } from "./db.ts";

export interface Card {
  id: string;
  slug: string;
  title: string;
  summary: string;
  type: string;
  type_name: string;
  merchant: string;
  merchant_slug: string;
  category: string;
  category_id: string;
  icon: string;
  tone: string;
  image: number;
  original_minor: number | null;
  price_minor: number | null;
  currency: string | null;
  price_usd: number | null;
  discount_pct: number | null;
  expires: number | null;
  discovered: number;
  last_verified: number | null;
  verification: string;
  state: string;
  score: number;
  saves: number;
  votes_up: number;
  votes_down: number;
  is_free: number;
  availability: string;
  countries: string | null;
  student: number;
  startup: number;
  permanent: number | null;
  card_required: number | null;
  subscription_required: number | null;
  coupon: string | null;
  featured: number;
  source: string;
}
export const CARD = `d.id,d.slug,d.title,d.summary,d.type,t.name AS type_name,m.name AS merchant,m.slug AS merchant_slug,c.name AS category,c.id AS category_id,c.icon,c.tone,
 d.image_url IS NOT NULL AS image,d.original_minor,d.price_minor,d.currency,d.price_usd,d.discount_pct,d.expires,d.discovered,d.last_verified,d.verification,d.state,d.score,d.saves,d.votes_up,d.votes_down,
 d.is_free,d.availability,(SELECT group_concat(country) FROM deal_country_map x WHERE x.deal_id=d.id AND x.excluded=0) AS countries,d.student,d.startup,d.permanent,d.card_required,d.subscription_required,
 (SELECT code FROM deal_coupons x WHERE x.deal_id=d.id ORDER BY working-broken DESC LIMIT 1) AS coupon,d.featured,s.name AS source`;
export const FROM =
  "FROM deals d JOIN deal_merchants m ON m.id=d.merchant_id JOIN deal_categories c ON c.id=d.category_id JOIN deal_types t ON t.id=d.type JOIN deal_sources s ON s.id=d.source_id";

const yes = (v: string | undefined) =>
  v === "1" || v === "true" ? true : undefined;
const count = (v: string | undefined, max: number) => {
  const n = Number(v);
  return v !== undefined && v !== "" && Number.isFinite(n) && n >= 0 && n <= max
    ? n
    : undefined;
};
const word = (v: string | undefined) =>
  v && /^[a-z0-9_-]{1,70}$/.test(v) ? v : undefined;
/** Unknown or malformed filters are ignored instead of failing the page. */
export function readFilter(q: Record<string, string>): DealFilter {
  return {
    category: word(q.category),
    merchant: word(q.merchant),
    type: word(q.type),
    country: /^[A-Z]{2}$/.test(q.country ?? "") ? q.country : undefined,
    confirmed: yes(q.confirmed),
    free: yes(q.free),
    student: yes(q.student),
    startup: yes(q.startup),
    noCard: yes(q.noCard),
    noSubscription: yes(q.noSubscription),
    permanent: yes(q.permanent),
    limited: yes(q.limited),
    verified: yes(q.verified),
    coupon: yes(q.coupon),
    tag: q.tag && q.tag.length <= 40 ? q.tag.toLowerCase() : undefined,
    min: count(q.min, 1e6),
    max: count(q.max, 1e6),
    minDiscount: count(q.minDiscount, 100),
    maxDiscount: count(q.maxDiscount, 100),
    endsIn: count(q.endsIn, 366),
    addedIn: count(q.addedIn, 366),
    minSaves: count(q.minSaves, 1e6),
    sort: SORTS.some((s) => s.id === q.sort) ? (q.sort as SortId) : undefined,
  };
}
const ORDER: Record<SortId, string> = {
  trending: "d.trend DESC",
  latest: "d.discovered DESC,d.trend DESC",
  discount: "d.discount_pct IS NULL,d.discount_pct DESC",
  price: "d.price_usd IS NULL,d.price_usd",
  ending: "d.expires IS NULL,d.expires",
  saved: "d.saves DESC,d.trend DESC",
  score: "d.score DESC",
};
export function where(f: DealFilter, now: number) {
  const parts = ["d.state='published'"];
  const values: unknown[] = [];
  const add = (sql: string, ...v: unknown[]) => {
    parts.push(sql);
    values.push(...v);
  };
  if (!f.merchant) parts.push("d.best_offer=1");
  if (f.category)
    add(
      "d.id IN (SELECT deal_id FROM deal_category_map WHERE category_id IN (SELECT id FROM deal_categories WHERE slug=? OR parent_id=(SELECT id FROM deal_categories WHERE slug=?)))",
      f.category,
      f.category,
    );
  if (f.merchant)
    add(
      "d.merchant_id=(SELECT id FROM deal_merchants WHERE slug=?)",
      f.merchant,
    );
  if (f.type) add("d.type=?", f.type);
  if (f.tag) add("d.id IN (SELECT deal_id FROM deal_tags WHERE tag=?)", f.tag);
  if (f.country) {
    add(
      "NOT EXISTS (SELECT 1 FROM deal_country_map x WHERE x.deal_id=d.id AND x.country=? AND x.excluded=1)",
      f.country,
    );
    add(
      `(d.availability='global'${f.confirmed ? "" : " OR d.availability='unknown'"} OR EXISTS (SELECT 1 FROM deal_country_map x WHERE x.deal_id=d.id AND x.country=? AND x.excluded=0))`,
      f.country,
    );
  }
  // Free offers for one group only (students, startups) are kept out of plain "free" lists.
  if (f.free)
    add(
      f.student || f.startup
        ? "(d.is_free=1 OR (d.price_minor=0 AND d.type NOT IN ('free_trial','free_with_purchase')))"
        : "d.is_free=1",
    );
  if (f.student) add("d.student=1");
  if (f.startup) add("d.startup=1");
  if (f.noCard) add("d.card_required=0");
  if (f.noSubscription) add("d.subscription_required=0");
  if (f.permanent) add("d.permanent=1");
  if (f.limited) add("(d.expires IS NOT NULL OR d.type='giveaway')");
  if (f.verified)
    add(
      "d.verification IN ('merchant_confirmed','source_checked','community_confirmed')",
    );
  if (f.coupon)
    add("EXISTS (SELECT 1 FROM deal_coupons x WHERE x.deal_id=d.id)");
  if (f.min !== undefined) add("d.price_usd>=?", f.min);
  if (f.max !== undefined) add("d.price_usd<=?", f.max);
  if (f.minDiscount !== undefined) add("d.discount_pct>=?", f.minDiscount);
  if (f.maxDiscount !== undefined) add("d.discount_pct<=?", f.maxDiscount);
  if (f.endsIn !== undefined)
    add("d.expires BETWEEN ? AND ?", now, now + f.endsIn * DAY);
  if (f.addedIn !== undefined) add("d.discovered>=?", now - f.addedIn * DAY);
  if (f.minSaves !== undefined) add("d.saves>=?", f.minSaves);
  return { sql: parts.join(" AND "), values };
}
export async function listDeals(
  db: D1Database,
  f: DealFilter,
  page = 1,
  size = 24,
  now = Date.now(),
) {
  const w = where(f, now);
  const [items, total] = await Promise.all([
    all<Card>(
      db,
      `SELECT ${CARD} ${FROM} WHERE ${w.sql} ORDER BY ${ORDER[f.sort ?? "trending"]},d.id LIMIT ? OFFSET ?`,
      ...w.values,
      size,
      (page - 1) * size,
    ),
    first<{ n: number }>(
      db,
      `SELECT COUNT(*) AS n FROM (SELECT 1 FROM deals d WHERE ${w.sql} LIMIT 5000)`,
      ...w.values,
    ),
  ]);
  return { items, total: total?.n ?? 0, page, size };
}
/** Closest known words for a query that found nothing. */
async function correct(db: D1Database, words: string[]) {
  const fixed: string[] = [];
  for (const w of words) {
    if (w.length < 4) {
      fixed.push(w);
      continue;
    }
    const near = await all<{ term: string; uses: number }>(
      db,
      "SELECT term,uses FROM deal_terms WHERE length(term) BETWEEN ? AND ? AND (substr(term,1,1)=? OR substr(term,2,2)=?) ORDER BY uses DESC LIMIT 4000",
      w.length - 2,
      w.length + 2,
      w[0],
      w.slice(1, 3),
    );
    const limit = w.length > 6 ? 2 : 1;
    const best = near
      .map((n) => ({ ...n, d: distance(w, n.term, limit) }))
      .filter((n) => n.d <= limit)
      .sort((a, b) => a.d - b.d || b.uses - a.uses)[0];
    fixed.push(best?.term ?? w);
  }
  return fixed.join(" ");
}
export async function searchDeals(
  db: D1Database,
  q: string,
  f: DealFilter,
  page = 1,
  size = 24,
  now = Date.now(),
) {
  const find = async (text: string) => {
    const match = ftsQuery(text);
    if (!match) return { items: [] as Card[], total: 0 };
    const w = where(f, now);
    const hits =
      "WITH hits AS MATERIALIZED (SELECT deal_id,bm25(deal_search,0,8,5,3,1) AS rank FROM deal_search WHERE deal_search MATCH ? LIMIT 5000)";
    const order = f.sort ? ORDER[f.sort] : "h.rank*(1+d.score/100.0)";
    const [items, total] = await Promise.all([
      all<Card>(
        db,
        `${hits} SELECT ${CARD} ${FROM} JOIN hits h ON h.deal_id=d.id WHERE ${w.sql} ORDER BY ${order},d.id LIMIT ? OFFSET ?`,
        match,
        ...w.values,
        size,
        (page - 1) * size,
      ),
      first<{ n: number }>(
        db,
        `${hits} SELECT COUNT(*) AS n FROM deals d JOIN hits h ON h.deal_id=d.id WHERE ${w.sql}`,
        match,
        ...w.values,
      ),
    ]);
    return { items, total: total?.n ?? 0 };
  };
  let found = await find(q);
  let corrected: string | null = null;
  if (!found.total && page === 1) {
    const guess = await correct(db, searchWords(q));
    if (guess && guess !== searchWords(q).join(" ")) {
      const again = await find(guess);
      if (again.total) {
        found = again;
        corrected = guess;
      }
    }
  }
  return { ...found, page, size, corrected };
}
export async function suggest(db: D1Database, q: string) {
  const match = ftsQuery(q);
  const words = searchWords(q);
  if (!match || !words.length)
    return { deals: [], merchants: [], categories: [], terms: [] };
  const last = words.at(-1)!;
  const like = `${q.toLowerCase().replace(/[%_\\]/g, "")}%`;
  const [deals, merchants, categories, terms] = await Promise.all([
    all(
      db,
      "SELECT d.title,d.slug,m.name AS merchant FROM deal_search f JOIN deals d ON d.id=f.deal_id JOIN deal_merchants m ON m.id=d.merchant_id WHERE deal_search MATCH ? AND d.state='published' AND d.best_offer=1 ORDER BY bm25(deal_search,0,8,5,3,1) LIMIT 5",
      match,
    ),
    all(
      db,
      "SELECT m.name,m.slug,COUNT(*) AS deals FROM deal_merchants m JOIN deals d ON d.merchant_id=m.id AND d.state='published' WHERE lower(m.name) LIKE ? GROUP BY m.id ORDER BY deals DESC LIMIT 3",
      like,
    ),
    all(
      db,
      "SELECT name,slug FROM deal_categories WHERE enabled=1 AND merged_into IS NULL AND lower(name) LIKE ? LIMIT 3",
      like,
    ),
    all<{ term: string }>(
      db,
      "SELECT term FROM deal_terms WHERE term>=? AND term<? ORDER BY uses DESC LIMIT 4",
      last,
      `${last}\uffff`,
    ),
  ]);
  return {
    deals,
    merchants,
    categories,
    terms: terms.map((t) => [...words.slice(0, -1), t.term].join(" ")),
  };
}
export const trendingSearches = (db: D1Database, now = Date.now()) =>
  all<{ term: string }>(
    db,
    "SELECT term FROM deal_searches WHERE day>=? AND results>0 GROUP BY term HAVING SUM(hits)>=3 ORDER BY SUM(hits) DESC LIMIT 8",
    Math.floor(now / DAY) - 7,
  ).then((r) => r.map((x) => x.term));

export const categories = (db: D1Database) =>
  all(
    db,
    `SELECT c.id,c.slug,c.name,c.parent_id AS parent,c.description,c.icon,c.tone,
   COALESCE(n.deals,0) AS deals FROM deal_categories c LEFT JOIN (SELECT a.id,COUNT(DISTINCT x.deal_id) AS deals FROM deal_category_map x CROSS JOIN deals d ON d.id=x.deal_id AND d.state='published' AND d.best_offer=1 JOIN deal_categories k ON k.id=x.category_id JOIN deal_categories a ON a.id IN (k.id,k.parent_id) GROUP BY a.id) n ON n.id=c.id WHERE c.enabled=1 AND c.merged_into IS NULL ORDER BY c.position,c.name`,
  );
export const merchants = (db: D1Database, limit = 2000) =>
  all(
    db,
    "SELECT m.slug,m.name,m.url,m.description,m.owner_id IS NOT NULL AS claimed,COUNT(d.id) AS deals,MAX(d.discount_pct) AS top FROM deal_merchants m JOIN deals d ON d.merchant_id=m.id AND d.state='published' WHERE m.status='active' GROUP BY m.id ORDER BY deals DESC,m.name LIMIT ?",
    limit,
  );
export async function collections(db: D1Database, now = Date.now()) {
  const rows = await all<{
    slug: string;
    name: string;
    description: string;
    rules: string | null;
    items: number;
  }>(
    db,
    "SELECT slug,name,description,rules,(SELECT COUNT(*) FROM deal_collection_items i JOIN deals d ON d.id=i.deal_id AND d.state='published' WHERE i.collection_id=deal_collections.id) AS items FROM deal_collections WHERE owner_id IS NULL AND published=1 ORDER BY position,name",
  );
  return Promise.all(
    rows.map(async ({ rules, items, ...r }) => {
      if (!rules) return { ...r, deals: items };
      const w = where(JSON.parse(rules) as DealFilter, now);
      return {
        ...r,
        deals:
          ((
            await first<{ n: number }>(
              db,
              `SELECT COUNT(*) AS n FROM deals d WHERE ${w.sql}`,
              ...w.values,
            )
          )?.n ?? 0) + items,
      };
    }),
  );
}
export async function collection(
  db: D1Database,
  slug: string,
  page: number,
  now = Date.now(),
) {
  const row = await first<{
    id: string;
    name: string;
    slug: string;
    description: string;
    intro: string;
    rules: string | null;
  }>(
    db,
    "SELECT * FROM deal_collections WHERE slug=? AND owner_id IS NULL AND published=1",
    slug,
  );
  if (!row) return null;
  const picked =
    page === 1
      ? await all<Card>(
          db,
          `SELECT ${CARD} ${FROM} JOIN deal_collection_items i ON i.deal_id=d.id WHERE i.collection_id=? AND d.state='published' ORDER BY i.position LIMIT 60`,
          row.id,
        )
      : [];
  const ruled = row.rules
    ? await listDeals(db, JSON.parse(row.rules) as DealFilter, page, 24, now)
    : { items: [], total: 0, page, size: 24 };
  const seen = new Set(picked.map((p) => p.id));
  return {
    name: row.name,
    slug: row.slug,
    description: row.description,
    intro: row.intro,
    page,
    size: 24,
    total: Math.max(ruled.total, picked.length),
    items: [...picked, ...ruled.items.filter((i) => !seen.has(i.id))],
  };
}
export async function home(
  db: D1Database,
  country: string | undefined,
  now = Date.now(),
) {
  const rows = await all<{
    id: string;
    title: string;
    note: string;
    layout: string;
    query: string;
    href: string | null;
    size: number;
  }>(db, "SELECT * FROM deal_sections WHERE enabled=1 ORDER BY position");
  const sections = await Promise.all(
    rows.map(async (s) => {
      const base = {
        id: s.id,
        title: s.title,
        note: s.note,
        layout: s.layout,
        href: s.href,
      };
      if (s.layout === "stores")
        return { ...base, stores: await merchants(db, s.size) };
      if (s.layout === "collections")
        return {
          ...base,
          collections: (await collections(db, now))
            .filter((c) => c.deals > 0)
            .slice(0, s.size),
        };
      const f: DealFilter = { ...(JSON.parse(s.query) as DealFilter), country };
      if (s.layout === "feature") {
        const w = where(f, now);
        const chosen = await all<Card>(
          db,
          `SELECT ${CARD} ${FROM} WHERE ${w.sql} AND d.featured=1 ORDER BY d.score DESC LIMIT ?`,
          ...w.values,
          s.size,
        );
        if (chosen.length) return { ...base, items: chosen };
      }
      // Spare rows, so one store cannot fill a section and one category cannot fill the featured offers.
      const wide = s.layout === "feature";
      const found = (await listDeals(db, f, 1, s.size * (wide ? 20 : 6), now))
        .items;
      const per = new Map<string, number>();
      const mixed = found.filter((d) => {
        const group = wide ? d.category_id : d.merchant;
        const n = (per.get(group) ?? 0) + 1;
        per.set(group, n);
        return n <= (wide ? 1 : Math.max(2, Math.ceil(s.size / 3)));
      });
      return {
        ...base,
        items: [...mixed, ...found.filter((d) => !mixed.includes(d))].slice(
          0,
          s.size + (s.query.includes("trending") ? 6 : 0),
        ),
      };
    }),
  );
  // The featured offers are often the trending ones too; show them once.
  const shown = new Set(
    sections
      .filter((s) => s.layout === "feature")
      .flatMap((s) => ("items" in s ? s.items!.map((d) => d.id) : [])),
  );
  sections.forEach((s, i) => {
    if (
      "items" in s &&
      s.layout !== "feature" &&
      rows[i]!.query.includes("trending")
    )
      s.items = s
        .items!.filter((d) => !shown.has(d.id))
        .slice(0, rows[i]!.size);
  });
  const stats = await first(
    db,
    "SELECT COUNT(*) AS deals,SUM(is_free) AS free,COUNT(DISTINCT merchant_id) AS stores,MAX(last_verified) AS checked FROM deals WHERE state='published'",
  );
  return {
    sections: sections.filter(
      (s) =>
        ("items" in s
          ? s.items!.length
          : "stores" in s
            ? s.stores!.length
            : s.collections!.length) > 0,
    ),
    stats,
  };
}
/** Active paid placements. They are returned apart from the results and always labelled. */
export const sponsored = (
  db: D1Database,
  placement: string,
  target: string,
  now = Date.now(),
) =>
  all<Card & { campaign: string }>(
    db,
    `SELECT ${CARD},k.id AS campaign ${FROM} JOIN deal_campaigns k ON k.deal_id=d.id WHERE k.status='active' AND k.placement=? AND k.target IN ('',?) AND (k.starts IS NULL OR k.starts<=?) AND (k.ends IS NULL OR k.ends>?) AND d.state='published' ORDER BY k.created LIMIT 2`,
    placement,
    target,
    now,
    now,
  );

const DETAIL = `${CARD},d.body,d.image_rights,d.price_evidence,d.url,d.source_url,d.starts,d.updated,d.state_reason,d.auto_renews,d.eligibility,d.subscription_note,d.shipping,d.redemption,d.terms,d.seo_title,d.seo_description,d.discount_minor,d.product_id,
 m.url AS merchant_url,m.trust AS merchant_trust,s.id AS source_id,s.homepage AS source_home,s.attribution,s.affiliate_allowed,b.name AS brand,(SELECT slug FROM deal_products p WHERE p.id=d.product_id) AS product_slug,(SELECT external_ref FROM deal_products p WHERE p.id=d.product_id) AS product_ref`;
export async function dealBySlug(
  db: D1Database,
  slug: string,
  now = Date.now(),
) {
  const deal = await first<
    Card & {
      product_id: string | null;
      affiliate_allowed: number;
      source_id: string;
    }
  >(
    db,
    `SELECT ${DETAIL} ${FROM} LEFT JOIN deal_brands b ON b.id=d.brand_id WHERE d.slug=? AND d.state IN ('published','expired')`,
    slug,
  );
  if (!deal) return null;
  const [
    coupons,
    blocked,
    tags,
    checks,
    comments,
    offers,
    prices,
    related,
    store,
    affiliate,
  ] = await Promise.all([
    all(
      db,
      "SELECT code,note,working,broken,last_reported FROM deal_coupons WHERE deal_id=? ORDER BY working-broken DESC",
      deal.id,
    ),
    all<{ country: string }>(
      db,
      "SELECT country FROM deal_country_map WHERE deal_id=? AND excluded=1",
      deal.id,
    ),
    all<{ tag: string }>(
      db,
      "SELECT tag FROM deal_tags WHERE deal_id=?",
      deal.id,
    ),
    all(
      db,
      "SELECT method,outcome,evidence,url,created FROM deal_verifications WHERE deal_id=? ORDER BY created DESC LIMIT 5",
      deal.id,
    ),
    all(
      db,
      "SELECT k.id,k.text,k.helpful,k.created,p.nickname FROM deal_comments k JOIN play_players p ON p.id=k.member_id WHERE k.deal_id=? AND k.status='published' ORDER BY k.helpful DESC,k.created DESC LIMIT 50",
      deal.id,
    ),
    deal.product_id ? productOffers(db, deal.product_id) : [],
    deal.product_id ? priceHistory(db, deal.product_id) : [],
    all<Card>(
      db,
      `SELECT ${CARD} ${FROM} WHERE d.state='published' AND d.best_offer=1 AND d.category_id=? AND d.id!=? AND m.id!=(SELECT merchant_id FROM deals WHERE id=?) ORDER BY d.trend DESC LIMIT 4`,
      deal.category_id,
      deal.id,
      deal.id,
    ),
    all<Card>(
      db,
      `SELECT ${CARD} ${FROM} WHERE d.state='published' AND d.merchant_id=(SELECT merchant_id FROM deals WHERE id=?) AND d.id!=? ORDER BY d.category_id=? DESC,d.trend DESC LIMIT 4`,
      deal.id,
      deal.id,
      deal.category_id,
    ),
    first(
      db,
      "SELECT 1 FROM deal_affiliate_links l JOIN deal_programs p ON p.id=l.program_id AND p.status='active' WHERE l.deal_id=? AND l.ok=1",
      deal.id,
    ),
  ]);
  // Free or cheaper offers of the same kind from other stores.
  const alternatives = await all<Card>(
    db,
    `SELECT ${CARD} ${FROM} WHERE d.state='published' AND d.best_offer=1 AND d.id!=? AND d.id NOT IN (SELECT value FROM json_each(?)) AND d.category_id=? AND (d.is_free=1 OR d.price_usd=0 OR d.price_usd<?) ORDER BY d.score DESC LIMIT 4`,
    deal.id,
    JSON.stringify([...related, ...store].map((r) => r.id)),
    deal.category_id,
    deal.price_usd ?? 0,
  );
  return {
    deal: { ...deal, product_id: undefined, affiliate_allowed: undefined },
    coupons,
    excluded: blocked.map((b) => b.country),
    tags: tags.map((t) => t.tag),
    checks,
    comments,
    offers,
    prices,
    related,
    store,
    alternatives,
    affiliate: Boolean(affiliate && deal.affiliate_allowed),
    now,
  };
}
const productOffers = (db: D1Database, id: string) =>
  all(
    db,
    "SELECT o.price_minor,o.original_minor,o.currency,o.last_seen,m.name AS merchant,m.slug AS merchant_slug,d.id,d.slug FROM deal_offers o JOIN deal_merchants m ON m.id=o.merchant_id JOIN deals d ON d.id=o.deal_id AND d.state='published' WHERE o.product_id=? ORDER BY o.currency,o.price_minor",
    id,
  );
const priceHistory = (db: D1Database, id: string) =>
  all(
    db,
    "SELECT day,currency,kind,MIN(price_minor) AS price_minor FROM deal_prices WHERE product_id=? GROUP BY currency,kind,day ORDER BY day DESC LIMIT 400",
    id,
  );
export async function product(db: D1Database, slug: string) {
  const p = await first<{ id: string; name: string }>(
    db,
    "SELECT id,name,slug,external_ref AS ref,image_url IS NOT NULL AS image FROM deal_products WHERE slug=?",
    slug,
  );
  if (!p) return null;
  const [offers, prices, deals] = await Promise.all([
    productOffers(db, p.id),
    priceHistory(db, p.id),
    all<Card>(
      db,
      `SELECT ${CARD} ${FROM} WHERE d.product_id=? AND d.state IN ('published','expired') ORDER BY d.state='published' DESC,d.price_usd LIMIT 12`,
      p.id,
    ),
  ]);
  return { ...p, offers, prices, deals };
}
