import { NextResponse } from "next/server";
import {
  DevFixtureAdapter,
  TvmazeAdapter,
  WikidataAdapter,
  WIKIDATA_SLICES,
  runIngestionPipeline,
} from "@utilora/watch-ingestion";
import { getWatchDb } from "@/lib/watch/db";
import { getCurrentUser } from "@/lib/watch/session";

export async function GET() {
  const db = await getWatchDb();
  const [jobs, logs, counts] = await Promise.all([
    db.all(`SELECT * FROM ingestion_jobs ORDER BY started_at DESC LIMIT 15`),
    db.all(
      `SELECT * FROM ingestion_audit_logs ORDER BY created_at DESC LIMIT 20`,
    ),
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
  ]);
  return NextResponse.json({ jobs, logs, counts });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  const db = await getWatchDb();
  const adminCount = await db.get<{ cnt: number }>(
    `SELECT COUNT(*) as cnt FROM users WHERE role = 'admin'`,
  );

  // Enforce admin RBAC once an admin account exists; allow local dev bootstrap if 0 admins exist
  if ((adminCount?.cnt ?? 0) > 0 && user?.role !== "admin") {
    return NextResponse.json(
      { error: "Admin authorization required." },
      { status: 403 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    mode?: "bulk" | "dry_run";
    provider?: "dev_fixture" | "wikidata" | "tvmaze";
  };

  const mode = body.mode === "dry_run" ? "dry_run" : "bulk";
  const provider = body.provider ?? "dev_fixture";

  const adapter =
    provider === "wikidata"
      ? new WikidataAdapter(WIKIDATA_SLICES[0]!)
      : provider === "tvmaze"
        ? new TvmazeAdapter()
        : new DevFixtureAdapter();

  const summary = await runIngestionPipeline(db, adapter, {
    mode,
    maxPages: provider === "dev_fixture" ? 10 : 1,
    pageSize: provider === "dev_fixture" ? 25 : 40,
  });

  return NextResponse.json(summary);
}
