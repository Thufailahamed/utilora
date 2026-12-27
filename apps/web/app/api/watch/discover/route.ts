import { NextResponse } from "next/server";
import { discoverTitles } from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const db = await getWatchDb();
  const result = await discoverTitles(db, {
    q: searchParams.get("q") ?? undefined,
    mediaType: searchParams.get("mediaType") ?? undefined,
    genre: searchParams.get("genre") ?? undefined,
    year: searchParams.get("year")
      ? Number(searchParams.get("year"))
      : undefined,
    decade: searchParams.get("decade")
      ? Number(searchParams.get("decade"))
      : undefined,
    maxRuntime: searchParams.get("maxRuntime")
      ? Number(searchParams.get("maxRuntime"))
      : undefined,
    minRating: searchParams.get("minRating")
      ? Number(searchParams.get("minRating"))
      : undefined,
    language: searchParams.get("language") ?? undefined,
    provider: searchParams.get("provider") ?? undefined,
    region: searchParams.get("region") ?? "US",
    mood: searchParams.get("mood") ?? undefined,
    awardWinner: searchParams.get("awardWinner") === "true",
    sort: (searchParams.get("sort") as "popular") ?? "popular",
    page: searchParams.get("page") ? Number(searchParams.get("page")) : 1,
    limit: searchParams.get("limit") ? Number(searchParams.get("limit")) : 24,
  });
  return NextResponse.json(result);
}
