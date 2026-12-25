import type { NextRequest } from "next/server";
import { getPublicMonetizationConfigForRequest } from "@/lib/monetization/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const result = await getPublicMonetizationConfigForRequest(request.headers);
  return Response.json(result, {
    headers: {
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
