import { NextResponse } from "next/server";
import { getUserEntertainmentStats } from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";
import { getCurrentUser } from "@/lib/watch/session";

export async function GET() {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const db = await getWatchDb();
  const stats = await getUserEntertainmentStats(db, user.id);
  return NextResponse.json({ stats });
}
