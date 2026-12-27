import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/watch/session";
import { getWatchDb } from "@/lib/watch/db";

export async function GET() {
  const user = await getCurrentUser();
  return NextResponse.json({ user });
}

export async function PATCH(req: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as {
    preferredCountry?: string;
    preferredLanguage?: string;
    displayName?: string;
    isPublicProfile?: boolean;
  };
  const db = await getWatchDb();
  await db.run(
    `UPDATE users SET preferred_country = COALESCE(?, preferred_country), preferred_language = COALESCE(?, preferred_language), display_name = COALESCE(?, display_name), is_public_profile = COALESCE(?, is_public_profile) WHERE id = ?`,
    [
      body.preferredCountry ? body.preferredCountry.toUpperCase() : null,
      body.preferredLanguage ? body.preferredLanguage.toLowerCase() : null,
      body.displayName ? body.displayName.trim() : null,
      typeof body.isPublicProfile === "boolean"
        ? body.isPublicProfile
          ? 1
          : 0
        : null,
      user.id,
    ],
  );
  const updated = await getCurrentUser();
  return NextResponse.json({ user: updated });
}
