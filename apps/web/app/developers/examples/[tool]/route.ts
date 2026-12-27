import { getTool, metadata, registry } from "@utilora/tool-registry";
import { shorten } from "@/lib/example-text";

// Example input and output of one API tool. The API reference loads this file
// when a reader opens the tool, because all examples together are megabytes.
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return registry
    .filter((tool) => tool.platforms.includes("api"))
    .map((tool) => ({ tool: tool.id }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ tool: string }> },
) {
  const tool = getTool((await params).tool);
  if (!tool) return new Response(null, { status: 404 });
  return Response.json(
    {
      input: shorten(tool.example),
      output: shorten(metadata(tool).exampleOutput),
    },
    {
      headers: {
        "Cache-Control": "public, max-age=3600",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}
