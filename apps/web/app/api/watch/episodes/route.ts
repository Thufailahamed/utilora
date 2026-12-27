import { NextResponse } from "next/server";
import { getWatchDb } from "@/lib/watch/db";
import { getCurrentUser } from "@/lib/watch/session";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ watchedEpisodeIds: [] });
  }
  const { searchParams } = new URL(req.url);
  const titleId = searchParams.get("titleId");
  if (!titleId) {
    return NextResponse.json({ error: "titleId is required" }, { status: 400 });
  }
  const db = await getWatchDb();
  const rows = await db.all<{ episode_id: string }>(
    `SELECT episode_id FROM episode_progress WHERE user_id = ? AND title_id = ?`,
    [user.id, titleId],
  );
  return NextResponse.json({
    watchedEpisodeIds: rows.map((r) => r.episode_id),
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    titleId?: string;
    episodeId?: string;
    watched?: boolean;
  };
  if (!body.titleId || !body.episodeId) {
    return NextResponse.json(
      { error: "titleId and episodeId are required" },
      { status: 400 },
    );
  }
  const db = await getWatchDb();
  if (body.watched) {
    await db.run(
      `INSERT OR IGNORE INTO episode_progress (user_id, title_id, episode_id) VALUES (?, ?, ?)`,
      [user.id, body.titleId, body.episodeId],
    );
  } else {
    await db.run(
      `DELETE FROM episode_progress WHERE user_id = ? AND episode_id = ?`,
      [user.id, body.episodeId],
    );
  }
  return NextResponse.json({ ok: true });
}
