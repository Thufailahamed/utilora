import { NextResponse } from "next/server";
import { getWatchDb } from "@/lib/watch/db";
import { getCurrentUser } from "@/lib/watch/session";

export async function GET() {
  const user = await getCurrentUser();
  const db = await getWatchDb();
  const adminCount = await db.get<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'`,
  );
  if ((adminCount?.cnt ?? 0) > 0 && user?.role !== "admin") {
    return NextResponse.json(
      { error: "Admin authorization required." },
      { status: 403 },
    );
  }

  const [
    counts,
    completeness,
    jobs,
    ingestionLogs,
    reports,
    reviews,
    adPlacements,
    auditLogs,
    usersCount,
    collectionsCount,
    peopleCount,
  ] = await Promise.all([
    db.get<{
      total: number;
      wikidata: number;
      tvmaze: number;
      dev_fixture: number;
    }>(`
      SELECT
        COUNT(*) as total,
        SUM(CASE WHEN provenance_source = 'wikidata' THEN 1 ELSE 0 END) as wikidata,
        SUM(CASE WHEN provenance_source = 'tvmaze' THEN 1 ELSE 0 END) as tvmaze,
        SUM(CASE WHEN provenance_source = 'dev_fixture' THEN 1 ELSE 0 END) as dev_fixture
      FROM titles
    `),
    db.get<{ with_year: number; with_synopsis: number; with_runtime: number }>(`
      SELECT
        SUM(CASE WHEN release_year IS NOT NULL THEN 1 ELSE 0 END) as with_year,
        SUM(CASE WHEN synopsis IS NOT NULL AND synopsis != '' THEN 1 ELSE 0 END) as with_synopsis,
        SUM(CASE WHEN runtime_minutes IS NOT NULL THEN 1 ELSE 0 END) as with_runtime
      FROM titles
    `),
    db.all(`SELECT * FROM ingestion_jobs ORDER BY started_at DESC LIMIT 12`),
    db.all(
      `SELECT * FROM ingestion_audit_logs ORDER BY created_at DESC LIMIT 20`,
    ),
    db.all(`SELECT * FROM reports ORDER BY created_at DESC LIMIT 20`),
    db.all(
      `SELECT r.id, r.title_id, r.rating, r.body, r.status, r.created_at, u.username FROM reviews r JOIN users u ON u.id = r.user_id ORDER BY r.created_at DESC LIMIT 20`,
    ),
    db.all(`SELECT * FROM ad_placements`),
    db.all(`SELECT * FROM admin_audit_logs ORDER BY created_at DESC LIMIT 20`),
    db.get<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM users`),
    db.get<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM collections`),
    db.get<{ cnt: number }>(`SELECT COUNT(*) as cnt FROM people`),
  ]);

  return NextResponse.json({
    counts: {
      ...counts,
      users: usersCount?.cnt ?? 0,
      collections: collectionsCount?.cnt ?? 0,
      people: peopleCount?.cnt ?? 0,
    },
    completeness,
    jobs,
    ingestionLogs,
    reports,
    reviews,
    adPlacements,
    auditLogs,
  });
}
