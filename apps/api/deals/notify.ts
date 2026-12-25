// Matches alerts with new offers. In-app notices always; email only when set up and confirmed.
import { ftsQuery, minorDigits } from "@utilora/deals-engine";
import type { Bindings } from "../index.ts";
import { all, bulk, DAY, first, HOUR, run } from "./db.ts";
import { sendEmail, siteOrigin } from "./email.ts";

interface Alert {
  id: string;
  member_id: string;
  kind: string;
  target: string;
  target_minor: number | null;
  currency: string | null;
  last_checked: number;
  max_per_day: number;
  country: string | null;
}
interface Hit {
  id: string;
  title: string;
  note?: string;
  key?: string;
}
export const money = (minor: number, currency: string) =>
  new Intl.NumberFormat("en", { style: "currency", currency }).format(
    minor / 10 ** minorDigits(currency),
  );

async function matches(db: D1Database, a: Alert, now: number): Promise<Hit[]> {
  const place = a.country
    ? `AND (d.availability!='countries' OR EXISTS (SELECT 1 FROM deal_country_map x WHERE x.deal_id=d.id AND x.country='${a.country.replace(/[^A-Z]/g, "")}' AND x.excluded=0))`
    : "";
  const fresh = (condition: string, ...values: unknown[]) =>
    all<Hit>(
      db,
      `SELECT d.id,d.title FROM deals d WHERE d.state='published' AND d.best_offer=1 AND d.discovered>? ${place} AND ${condition} ORDER BY d.score DESC LIMIT 5`,
      a.last_checked,
      ...values,
    );
  switch (a.kind) {
    case "keyword":
      return ftsQuery(a.target)
        ? fresh(
            "d.id IN (SELECT deal_id FROM deal_search WHERE deal_search MATCH ?)",
            ftsQuery(a.target),
          )
        : [];
    case "merchant":
      return fresh(
        "d.merchant_id=(SELECT id FROM deal_merchants WHERE slug=?)",
        a.target,
      );
    case "brand":
      return fresh("d.brand_id=?", a.target);
    case "category":
      return fresh(
        "d.id IN (SELECT deal_id FROM deal_category_map WHERE category_id IN (SELECT id FROM deal_categories WHERE slug=? OR parent_id=(SELECT id FROM deal_categories WHERE slug=?)))",
        a.target,
        a.target,
      );
    case "product":
      return fresh(
        "d.product_id=(SELECT id FROM deal_products WHERE slug=?)",
        a.target,
      );
    case "free":
      return fresh(
        "d.is_free=1 AND (d.expires IS NOT NULL OR d.type='giveaway')",
      );
    case "software":
      return fresh(
        "d.category_id IN ('software','productivity','developer','ai','design')",
      );
    case "saved_expiring":
      return (
        await all<Hit & { expires: number }>(
          db,
          "SELECT d.id,d.title,d.expires FROM deals d JOIN deal_saves s ON s.deal_id=d.id WHERE s.member_id=? AND d.state='published' AND d.expires BETWEEN ? AND ?",
          a.member_id,
          now,
          now + 2 * DAY,
        )
      ).map((d) => ({
        ...d,
        note: "Ends soon:",
        key: `ending:${d.id}:${d.expires}`,
      }));
    case "price_drop":
    case "target_price": {
      // Compares today's lowest price with the lowest seen before the last check.
      const p = await first<{
        id: string;
        title: string;
        price_minor: number;
        currency: string;
        before: number | null;
      }>(
        db,
        `SELECT d.id,d.title,o.price_minor,o.currency,(SELECT MIN(h.price_minor) FROM deal_prices h WHERE h.product_id=o.product_id AND h.currency=o.currency AND h.kind='observed' AND h.day<?) AS before
         FROM deal_offers o JOIN deals d ON d.id=o.deal_id AND d.state='published' WHERE o.product_id=(SELECT id FROM deal_products WHERE slug=?) AND (?='' OR o.currency=?) ORDER BY o.price_minor LIMIT 1`,
        Math.floor(now / DAY),
        a.target,
        a.kind === "target_price" ? (a.currency ?? "") : "",
        a.currency ?? "",
      );
      if (!p) return [];
      const hit =
        a.kind === "target_price"
          ? p.price_minor <= (a.target_minor ?? 0)
          : p.before !== null && p.price_minor < p.before;
      return hit
        ? [
            {
              id: p.id,
              title: p.title,
              note: `Now ${money(p.price_minor, p.currency)}:`,
              key: `price:${a.id}:${p.currency}:${p.price_minor}`,
            },
          ]
        : [];
    }
    default:
      return [];
  }
}
export async function notify(env: Bindings, now = Date.now()) {
  const db = env.DB;
  if (
    !(await first(db, "SELECT 1 FROM sqlite_master WHERE name='deal_alerts'"))
  )
    return;
  const due = await all<Alert>(
    db,
    "SELECT a.*,m.max_per_day,m.country FROM deal_alerts a JOIN deal_members m ON m.member_id=a.member_id WHERE a.active=1 AND m.frequency!='off' AND a.last_checked<? ORDER BY a.last_checked LIMIT 200",
    now - HOUR / 2,
  );
  const used = new Map(
    (
      await all<{ member_id: string; n: number }>(
        db,
        "SELECT member_id,COUNT(*) AS n FROM deal_notifications WHERE created>? GROUP BY member_id",
        now - DAY,
      )
    ).map((r) => [r.member_id, r.n]),
  );
  const rows: object[] = [];
  for (const a of due)
    for (const hit of await matches(db, a, now)) {
      const n = used.get(a.member_id) ?? 0;
      if (n >= a.max_per_day) break;
      used.set(a.member_id, n + 1);
      // One notice per offer and member, even when several alerts match it.
      rows.push({
        id: crypto.randomUUID(),
        member_id: a.member_id,
        dedupe: hit.key ?? `deal:${hit.id}`,
        title: [hit.note, hit.title].filter(Boolean).join(" "),
        deal_id: hit.id,
        created: now,
      });
    }
  if (rows.length)
    await bulk(
      db,
      "deal_notifications",
      ["id", "member_id", "dedupe", "title", "deal_id", "created"],
      rows,
      "ON CONFLICT DO NOTHING",
    ).run();
  if (due.length)
    await run(
      db,
      "UPDATE deal_alerts SET last_checked=? WHERE id IN (SELECT value FROM json_each(?))",
      now,
      JSON.stringify(due.map((a) => a.id)),
    );
  if (env.EMAIL && env.DEALS_EMAIL_FROM) await digests(env, now);
}
async function digests(env: Bindings, now: number) {
  const db = env.DB;
  const site = siteOrigin(env);
  const people = await all<{ member_id: string; email: string }>(
    db,
    `SELECT member_id,email FROM deal_members m WHERE email IS NOT NULL AND email_confirmed IS NOT NULL AND suspended=0 AND COALESCE(last_digest,0)<=CASE frequency WHEN 'instant' THEN ?1-900000 WHEN 'daily' THEN ?1-82800000 WHEN 'weekly' THEN ?1-601200000 ELSE -1 END
     AND EXISTS (SELECT 1 FROM deal_notifications n WHERE n.member_id=m.member_id AND n.emailed=0) LIMIT 50`,
    now,
  );
  for (const p of people) {
    const items = await all<{ id: string; title: string; slug: string | null }>(
      db,
      "SELECT n.id,n.title,d.slug FROM deal_notifications n LEFT JOIN deals d ON d.id=n.deal_id WHERE n.member_id=? AND n.emailed=0 ORDER BY n.created DESC LIMIT 20",
      p.member_id,
    );
    const sent = await sendEmail(
      env,
      p.email,
      items.length === 1
        ? items[0]!.title
        : `${items.length} new deals for your alerts`,
      items.map((i) => `${i.title}${i.slug ? ` ${site}/deals/${i.slug}` : ""}`),
      `${site}/deals/alerts`,
    );
    if (sent)
      await db.batch([
        db
          .prepare(
            "UPDATE deal_notifications SET emailed=1 WHERE member_id=? AND created<=?",
          )
          .bind(p.member_id, now),
        db
          .prepare("UPDATE deal_members SET last_digest=? WHERE member_id=?")
          .bind(now, p.member_id),
      ]);
  }
  const readers = await all<{
    id: string;
    email: string;
    token: string;
    frequency: string;
  }>(
    db,
    "SELECT id,email,token,frequency FROM deal_newsletter WHERE confirmed IS NOT NULL AND COALESCE(last_sent,0)<CASE frequency WHEN 'daily' THEN ?1-82800000 ELSE ?1-601200000 END LIMIT 50",
    now,
  );
  if (!readers.length) return;
  const top = await all<{ title: string; merchant: string; slug: string }>(
    db,
    "SELECT d.title,m.name AS merchant,d.slug FROM deals d JOIN deal_merchants m ON m.id=d.merchant_id WHERE d.state='published' AND d.best_offer=1 AND d.discovered>? ORDER BY d.score DESC LIMIT 10",
    now - 7 * DAY,
  );
  if (top.length < 3) return;
  for (const r of readers)
    if (
      await sendEmail(
        env,
        r.email,
        `This ${r.frequency === "daily" ? "day" : "week"} on Utilora Deals`,
        top.map((d) => `${d.title} (${d.merchant}) ${site}/deals/${d.slug}`),
        `${site}/deals/newsletter?unsubscribe=${r.token}`,
      )
    )
      await run(
        db,
        "UPDATE deal_newsletter SET last_sent=? WHERE id=?",
        now,
        r.id,
      );
}
