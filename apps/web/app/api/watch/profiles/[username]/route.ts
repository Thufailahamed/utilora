import { NextResponse } from "next/server";
import { getWatchDb } from "@/lib/watch/db";

export async function GET(
  _req: Request,
  context: { params: Promise<{ username: string }> },
) {
  const { username } = await context.params;
  const db = await getWatchDb();
  const user = await db.get<{
    id: string;
    username: string;
    display_name: string;
    is_public_profile: number;
    created_at: string;
  }>(
    `SELECT id, username, display_name, is_public_profile, created_at FROM users WHERE username = ? LIMIT 1`,
    [username.toLowerCase()],
  );

  if (!user || user.is_public_profile !== 1) {
    return NextResponse.json(
      { error: "Profile not found or private." },
      { status: 404 },
    );
  }

  const [publicItems, reviews] = await Promise.all([
    db.all<{
      slug: string;
      title: string;
      media_type: string;
      status: string;
      personal_rating: number | null;
    }>(
      `SELECT t.slug, t.title, t.media_type, wi.status, wi.personal_rating
       FROM watchlist_items wi
       JOIN watchlists w ON w.id = wi.watchlist_id
       JOIN titles t ON t.id = wi.title_id
       WHERE wi.user_id = ? AND w.is_public = 1
       ORDER BY wi.updated_at DESC LIMIT 30`,
      [user.id],
    ),
    db.all<{
      id: string;
      title_slug: string;
      title: string;
      rating: number;
      headline: string | null;
      body: string;
      created_at: string;
    }>(
      `SELECT r.id, t.slug as title_slug, t.title, r.rating, r.headline, r.body, r.created_at
       FROM reviews r
       JOIN titles t ON t.id = r.title_id
       WHERE r.user_id = ? AND r.status = 'published'
       ORDER BY r.created_at DESC LIMIT 20`,
      [user.id],
    ),
  ]);

  return NextResponse.json({
    profile: {
      username: user.username,
      display_name: user.display_name,
      created_at: user.created_at,
    },
    publicItems,
    reviews,
  });
}
