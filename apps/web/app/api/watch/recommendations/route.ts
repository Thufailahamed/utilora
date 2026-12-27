import { NextResponse } from "next/server";
import {
  dismissRecommendation,
  getPersonalizedRecommendations,
  resetRecommendationHistory,
} from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";
import { getCurrentUser } from "@/lib/watch/session";

export async function GET(req: Request) {
  const user = await getCurrentUser();
  const { searchParams } = new URL(req.url);
  const hideWatched = searchParams.get("hideWatched") === "true";
  const mood = searchParams.get("mood") ?? undefined;

  const db = await getWatchDb();
  const shelves = await getPersonalizedRecommendations(db, user?.id ?? null, {
    hideWatched,
    mood,
    country: user?.preferred_country ?? "US",
  });

  return NextResponse.json(shelves);
}

export async function POST(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json(
      { error: "Sign in to manage recommendation history." },
      { status: 401 },
    );
  }

  const body = (await req.json().catch(() => ({}))) as {
    action?: "dismiss" | "reset";
    titleId?: string;
  };

  const db = await getWatchDb();
  if (body.action === "reset") {
    await resetRecommendationHistory(db, user.id);
    return NextResponse.json({ ok: true });
  }
  if (body.action === "dismiss" && body.titleId) {
    await dismissRecommendation(db, user.id, body.titleId);
    return NextResponse.json({ ok: true });
  }

  return NextResponse.json({ error: "Invalid action" }, { status: 400 });
}
