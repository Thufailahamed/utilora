import type { NextRequest } from "next/server";
import { adsTxtRecord } from "@/lib/ads";
import { getPublicMonetizationConfigForRequest } from "@/lib/monetization/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const { config } = await getPublicMonetizationConfigForRequest(
    request.headers,
  );
  const authorized =
    config.provider.enabled &&
    Boolean(config.provider.publisherId) &&
    (config.enabled || config.managed);
  const record = authorized ? adsTxtRecord(config.provider.publisherId) : null;
  if (!record) {
    return new Response("Not found\n", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(record, {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
