import { NextResponse } from "next/server";
import { getWatchDb } from "@/lib/watch/db";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const titleId = searchParams.get("titleId");
  const region = (searchParams.get("region") ?? "US").toUpperCase();
  if (!titleId) {
    return NextResponse.json({ error: "titleId is required" }, { status: 400 });
  }
  const db = await getWatchDb();
  const items = await db.all<{
    provider_slug: string;
    provider_name: string;
    monetization_type: string;
    deep_link: string;
    is_affiliate: number;
    verified_at: string;
  }>(
    `SELECT sp.slug as provider_slug, sp.name as provider_name, sa.monetization_type, sa.deep_link, sa.is_affiliate, sa.verified_at
     FROM streaming_availability sa
     JOIN streaming_providers sp ON sp.id = sa.provider_id
     WHERE sa.title_id = ? AND sa.country_code = ?
     ORDER BY sp.display_priority ASC`,
    [titleId, region],
  );
  return NextResponse.json({ region, items });
}
