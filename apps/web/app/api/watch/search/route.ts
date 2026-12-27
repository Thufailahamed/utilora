import { NextResponse } from "next/server";
import { searchTitlesFts } from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") ?? "").trim();
  if (!q) {
    return NextResponse.json({ titles: [], people: [] });
  }

  const db = await getWatchDb();
  const [titles, people] = await Promise.all([
    searchTitlesFts(db, q, 8),
    db.all<{
      id: string;
      slug: string;
      name: string;
      known_for_department: string | null;
    }>(
      `SELECT id, slug, name, known_for_department FROM people WHERE name LIKE ? ORDER BY popularity_score DESC LIMIT 4`,
      [`%${q}%`],
    ),
  ]);

  return NextResponse.json({ titles, people });
}
