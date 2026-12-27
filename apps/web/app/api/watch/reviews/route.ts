import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { getWatchDb } from "@/lib/watch/db";
import { getCurrentUser } from "@/lib/watch/session";

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to post a review." },
      { status: 401 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    titleId?: string;
    rating?: number;
    headline?: string;
    body?: string;
    containsSpoilers?: boolean;
  };

  if (!body.titleId || !body.body?.trim() || typeof body.rating !== "number") {
    return NextResponse.json(
      { error: "titleId, rating, and review body are required." },
      { status: 400 },
    );
  }

  const rating = Math.min(10, Math.max(0.5, body.rating));
  const db = await getWatchDb();
  const id = `rev_${crypto.randomUUID()}`;

  await db.run(
    `INSERT INTO reviews (id, title_id, user_id, rating, headline, body, contains_spoilers)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      body.titleId,
      user.id,
      rating,
      body.headline?.trim() || null,
      body.body.trim(),
      body.containsSpoilers ? 1 : 0,
    ],
  );

  return NextResponse.json({
    review: {
      id,
      rating,
      headline: body.headline?.trim() || null,
      body: body.body.trim(),
      contains_spoilers: body.containsSpoilers ? 1 : 0,
      likes_count: 0,
      created_at: new Date().toISOString(),
      username: user.username,
      display_name: user.display_name,
    },
  });
}
