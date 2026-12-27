import { NextResponse } from "next/server";
import { getWatchDb } from "@/lib/watch/db";
import { getCurrentUser } from "@/lib/watch/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ blockedUserIds: [] });
  const db = await getWatchDb();
  const rows = await db.all<{ blocked_user_id: string }>(
    `SELECT blocked_user_id FROM user_blocks WHERE blocker_user_id = ?`,
    [user.id],
  );
  return NextResponse.json({
    blockedUserIds: rows.map((r) => r.blocked_user_id),
  });
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const body = (await req.json().catch(() => ({}))) as {
    blockedUserId?: string;
  };
  if (!body.blockedUserId || body.blockedUserId === user.id) {
    return NextResponse.json(
      { error: "Invalid blockedUserId" },
      { status: 400 },
    );
  }
  const db = await getWatchDb();
  await db.run(
    `INSERT OR IGNORE INTO user_blocks (blocker_user_id, blocked_user_id) VALUES (?, ?)`,
    [user.id, body.blockedUserId],
  );
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const user = await getCurrentUser();
  if (!user)
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { searchParams } = new URL(req.url);
  const blockedUserId = searchParams.get("blockedUserId");
  if (!blockedUserId)
    return NextResponse.json(
      { error: "blockedUserId required" },
      { status: 400 },
    );
  const db = await getWatchDb();
  await db.run(
    `DELETE FROM user_blocks WHERE blocker_user_id = ? AND blocked_user_id = ?`,
    [user.id, blockedUserId],
  );
  return NextResponse.json({ ok: true });
}
