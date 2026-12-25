import type { Bindings } from "../index.ts";
import { all, DAY, run } from "../deals/db.ts";
import { sendEmail, siteOrigin } from "../deals/email.ts";

type Hit = {
  id: string;
  member_id: string;
  product: string;
  name: string;
  currency: string;
  target_minor: number;
  price: number;
  email: string | null;
};
/**
 * Runs on the timer. An alert fires once, only on a current offer in the same
 * country and currency. Email needs a confirmed address and a set-up sender.
 */
export async function runTech(env: Bindings, now = Date.now()) {
  const hits = await all<Hit>(
    env.DB,
    `SELECT a.id,a.member_id,a.product,a.name,a.currency,a.target_minor,MIN(o.price_minor) AS price,CASE WHEN d.email_confirmed IS NOT NULL THEN d.email END AS email
     FROM tech_alerts a JOIN tech_offers o ON o.product=a.product AND o.country=a.country AND o.currency=a.currency AND o.condition='new' AND o.stock<>'out' AND o.expires>?
     JOIN tech_merchants m ON m.id=o.merchant_id AND m.enabled=1 AND m.permission='approved' LEFT JOIN deal_members d ON d.member_id=a.member_id
     WHERE a.fired IS NULL GROUP BY a.id HAVING price<=a.target_minor LIMIT 100`,
    now,
  );
  for (const h of hits) {
    await run(
      env.DB,
      "UPDATE tech_alerts SET fired=?,fired_minor=? WHERE id=? AND fired IS NULL",
      now,
      h.price,
      h.id,
    );
    if (!h.email) continue;
    const price = new Intl.NumberFormat("en", {
      style: "currency",
      currency: h.currency,
    }).format(
      h.price /
        10 **
          (new Intl.NumberFormat("en", {
            style: "currency",
            currency: h.currency,
          }).resolvedOptions().maximumFractionDigits ?? 2),
    );
    if (
      await sendEmail(
        env,
        h.email,
        `Price alert: ${h.name}`,
        [
          `${h.name} is now ${price}, at or below the price you chose.`,
          `${siteOrigin(env)}/tech/products/${h.product}`,
          "Prices can change at any moment. Check the shop before you buy.",
        ],
        `${siteOrigin(env)}/tech/saved`,
      )
    )
      await run(
        env.DB,
        "UPDATE tech_alerts SET emailed=? WHERE id=?",
        now,
        h.id,
      );
  }
  // Old offers disappear by themselves; the rows follow after a month.
  await run(env.DB, "DELETE FROM tech_offers WHERE expires<?", now - 30 * DAY);
  await run(
    env.DB,
    "DELETE FROM tech_counts WHERE day<?",
    Math.floor(now / DAY) - 400,
  );
  return hits.length;
}
