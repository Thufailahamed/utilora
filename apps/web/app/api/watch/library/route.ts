import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { ensureDefaultWatchlist } from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";
import { getCurrentUser } from "@/lib/watch/session";

const VALID_STATUSES = new Set([
  "want_to_watch",
  "watching",
  "completed",
  "favorites",
  "on_hold",
  "dropped",
]);

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await getWatchDb();
  const wlId = await ensureDefaultWatchlist(db, user.id);
  const [watchlistMeta, items] = await Promise.all([
    db.get<{ id: string; name: string; slug: string; is_public: number }>(
      `SELECT id, name, slug, is_public FROM watchlists WHERE id = ?`,
      [wlId],
    ),
    db.all<{
      id: string;
      title_id: string;
      slug: string;
      title: string;
      media_type: string;
      runtime_minutes: number | null;
      status: string;
      personal_rating: number | null;
      personal_notes: string | null;
      watched_at: string | null;
      rewatch_count: number;
      updated_at: string;
    }>(
      `SELECT wi.id, wi.title_id, t.slug, t.title, t.media_type, t.runtime_minutes,
              wi.status, wi.personal_rating, wi.personal_notes, wi.watched_at, wi.rewatch_count, wi.updated_at
       FROM watchlist_items wi
       JOIN titles t ON t.id = wi.title_id
       WHERE wi.user_id = ?
       ORDER BY wi.updated_at DESC`,
      [user.id],
    ),
  ]);

  return NextResponse.json({ watchlist: watchlistMeta, items });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    titleId?: string;
    status?: string;
    personalRating?: number | null;
    personalNotes?: string | null;
    watchedAt?: string | null;
    rewatchCount?: number;
  };

  if (!body.titleId) {
    return NextResponse.json({ error: "titleId is required" }, { status: 400 });
  }

  const status =
    body.status && VALID_STATUSES.has(body.status)
      ? body.status
      : "want_to_watch";
  const db = await getWatchDb();
  const watchlistId = await ensureDefaultWatchlist(db, user.id);

  await db.run(
    `INSERT INTO watchlist_items (id, watchlist_id, user_id, title_id, status, personal_rating, personal_notes, watched_at, rewatch_count, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
     ON CONFLICT(watchlist_id, title_id) DO UPDATE SET
       status = excluded.status,
       personal_rating = excluded.personal_rating,
       personal_notes = excluded.personal_notes,
       watched_at = COALESCE(excluded.watched_at, CASE WHEN excluded.status = 'completed' THEN COALESCE(watchlist_items.watched_at, datetime('now')) ELSE watchlist_items.watched_at END),
       rewatch_count = COALESCE(excluded.rewatch_count, watchlist_items.rewatch_count),
       updated_at = datetime('now')`,
    [
      `wli_${crypto.randomUUID()}`,
      watchlistId,
      user.id,
      body.titleId,
      status,
      body.personalRating ?? null,
      body.personalNotes ?? null,
      body.watchedAt ??
        (status === "completed" ? new Date().toISOString() : null),
      typeof body.rewatchCount === "number"
        ? Math.max(0, body.rewatchCount)
        : 0,
    ],
  );

  return NextResponse.json({ ok: true, status });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await req.json().catch(() => ({}))) as {
    titleIds?: string[];
    status?: string;
    isPublic?: boolean;
    incrementRewatchTitleId?: string;
  };

  const db = await getWatchDb();

  if (typeof body.isPublic === "boolean") {
    const wlId = await ensureDefaultWatchlist(db, user.id);
    await db.run(
      `UPDATE watchlists SET is_public = ? WHERE id = ? AND user_id = ?`,
      [body.isPublic ? 1 : 0, wlId, user.id],
    );
    return NextResponse.json({ ok: true, isPublic: body.isPublic });
  }

  if (body.incrementRewatchTitleId) {
    await db.run(
      `UPDATE watchlist_items SET rewatch_count = rewatch_count + 1, updated_at = datetime('now') WHERE user_id = ? AND title_id = ?`,
      [user.id, body.incrementRewatchTitleId],
    );
    return NextResponse.json({ ok: true });
  }

  if (
    Array.isArray(body.titleIds) &&
    body.titleIds.length > 0 &&
    body.status &&
    VALID_STATUSES.has(body.status)
  ) {
    const placeholders = body.titleIds.map(() => "?").join(",");
    await db.run(
      `UPDATE watchlist_items SET status = ?, updated_at = datetime('now') WHERE user_id = ? AND title_id IN (${placeholders})`,
      [body.status, user.id, ...body.titleIds],
    );
    return NextResponse.json({ ok: true, updated: body.titleIds.length });
  }

  return NextResponse.json(
    { error: "Invalid bulk update payload" },
    { status: 400 },
  );
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const titleId = searchParams.get("titleId");
  if (!titleId) {
    return NextResponse.json({ error: "titleId is required" }, { status: 400 });
  }

  const db = await getWatchDb();
  await db.run(
    `DELETE FROM watchlist_items WHERE user_id = ? AND title_id = ?`,
    [user.id, titleId],
  );
  return NextResponse.json({ ok: true });
}
