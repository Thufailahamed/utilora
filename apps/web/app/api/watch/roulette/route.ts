import { NextResponse } from "next/server";
import { discoverTitles } from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const db = await getWatchDb();
  const result = await discoverTitles(db, {
    mediaType: searchParams.get("mediaType") ?? undefined,
    genre: searchParams.get("genre") ?? undefined,
    mood: searchParams.get("mood") ?? undefined,
    maxRuntime: searchParams.get("maxRuntime")
      ? Number(searchParams.get("maxRuntime"))
      : undefined,
    minRating: searchParams.get("minRating")
      ? Number(searchParams.get("minRating"))
      : undefined,
    sort: "random",
    limit: 1,
  });
  return NextResponse.json({ pick: result.items[0] ?? null });
}
