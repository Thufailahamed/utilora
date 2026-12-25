// Hands a museum or NASA picture to the template editor, whose canvas may only
// read same-origin files. Records decide the address, never the request.
import { previewUrl } from "@utilora/tool-registry/design";
import { getListed } from "@/lib/design-data";

const LIMIT = 8_000_000;
const missing = () => new Response("Not found", { status: 404 });

export async function GET(
  _: Request,
  { params }: { params: Promise<{ category: string; id: string }> },
) {
  const { category, id } = await params;
  if (category !== "wallpapers" && category !== "patterns") return missing();
  const item = await getListed(category, id);
  if (!item || !("link" in item) || !item.link || "file" in item)
    return missing();
  const upstream = await fetch(previewUrl(category, item), {
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  }).catch(() => null);
  const type = upstream?.headers.get("content-type") ?? "";
  const size = Number(upstream?.headers.get("content-length") ?? 0);
  if (!upstream?.ok || !/^image\/(jpeg|png|webp)$/.test(type) || size > LIMIT)
    return new Response("Picture unavailable", { status: 502 });
  return new Response(upstream.body, {
    headers: {
      "content-type": type,
      "cache-control": "public, max-age=86400",
      "x-content-type-options": "nosniff",
      "x-robots-tag": "noindex",
    },
  });
}
