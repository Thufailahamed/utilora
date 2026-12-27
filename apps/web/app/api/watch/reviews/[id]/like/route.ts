import { NextResponse } from "next/server";
import { getWatchDb } from "@/lib/watch/db";
import { getCurrentUser } from "@/lib/watch/session";

export async function POST(
  _req: Request,
  context: { params: Promise<{ id: string }> },
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to like reviews." },
      { status: 401 },
    );
  }

  const { id } = await context.params;
  const db = await getWatchDb();
  const existing = await db.get<{ review_id: string }>(
    `SELECT review_id FROM review_likes WHERE review_id = ? AND user_id = ?`,
    [id, user.id],
  );

  if (existing) {
    await db.run(
      `DELETE FROM review_likes WHERE review_id = ? AND user_id = ?`,
      [id, user.id],
    );
    await db.run(
      `UPDATE reviews SET likes_count = MAX(0, likes_count - 1) WHERE id = ?`,
      [id],
    );
    return NextResponse.json({ liked: false });
  }

  await db.run(`INSERT INTO review_likes (review_id, user_id) VALUES (?, ?)`, [
    id,
    user.id,
  ]);
  await db.run(
    `UPDATE reviews SET likes_count = likes_count + 1 WHERE id = ?`,
    [id],
  );
  return NextResponse.json({ liked: true });
}
