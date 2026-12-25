import { first, run, touch } from "./db.ts";
import { rescore } from "./pipeline.ts";

/** Three separate people reporting the same problem hide an offer until someone looks. */
export async function afterReport(db: D1Database, deal: string) {
  const r = await first<{ n: number; scam: number }>(
    db,
    "SELECT COUNT(DISTINCT reporter) AS n,COUNT(DISTINCT CASE WHEN reason='scam' THEN reporter END) AS scam FROM deal_reports WHERE deal_id=? AND status='open' AND reason!='duplicate'",
    deal,
  );
  if ((r?.n ?? 0) >= 3 || (r?.scam ?? 0) >= 2) {
    await run(
      db,
      "UPDATE deals SET state='review',verification='reported_invalid',state_reason='Several people reported a problem.' WHERE id=? AND state='published' AND locked=0",
      deal,
    );
    await touch(db);
  }
  await rescore(db, [deal]);
}
/** Enough people saying a code works is evidence of its own. */
export async function afterCoupon(db: D1Database, deal: string) {
  const c = await first<{ id: string }>(
    db,
    "SELECT id FROM deal_coupons WHERE deal_id=? LIMIT 1",
    deal,
  );
  if (!c) return;
  const v = await first<{ up: number; down: number }>(
    db,
    "SELECT COALESCE(SUM(value=1),0) AS up,COALESCE(SUM(value=-1),0) AS down FROM deal_votes WHERE deal_id=? AND kind='coupon'",
    deal,
  );
  await run(
    db,
    "UPDATE deal_coupons SET working=?,broken=?,last_reported=? WHERE id=?",
    v!.up,
    v!.down,
    Date.now(),
    c.id,
  );
  if (v!.up >= 5 && v!.up / (v!.up + v!.down) >= 0.8)
    await run(
      db,
      "UPDATE deals SET verification='community_confirmed',last_verified=? WHERE id=? AND verification='pending' AND state='published'",
      Date.now(),
      deal,
    );
  if (v!.down >= 5 && v!.down > v!.up * 2)
    await run(
      db,
      "UPDATE deals SET state='review',verification='reported_invalid',state_reason='Most people say the code does not work.' WHERE id=? AND state='published'",
      deal,
    );
  await rescore(db, [deal]);
}
export const reputation = (
  db: D1Database,
  member: string | null,
  change: number,
) =>
  member
    ? run(
        db,
        "UPDATE deal_members SET reputation=MAX(-20,MIN(1000,reputation+?)) WHERE member_id=?",
        change,
        member,
      )
    : null;
