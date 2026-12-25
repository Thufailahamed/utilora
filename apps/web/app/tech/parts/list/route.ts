import { readPicks } from "@/lib/tech/build-code";
import { loadBuild } from "@/lib/tech/parts";

/** The parts of one saved build. */
export async function GET(request: Request) {
  const b = new URL(request.url).searchParams.get("b") ?? "";
  return Response.json(
    { parts: await loadBuild(readPicks(b)) },
    {
      headers: {
        "Cache-Control": "public, max-age=300, s-maxage=3600",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}
