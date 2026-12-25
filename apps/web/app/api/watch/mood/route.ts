import { NextResponse } from "next/server";
import { recommendForMood, type MoodQuizInput } from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";

export async function POST(req: Request) {
  const body = (await req.json()) as MoodQuizInput;
  const db = await getWatchDb();
  const items = await recommendForMood(db, body, 12);
  return NextResponse.json({ items });
}
