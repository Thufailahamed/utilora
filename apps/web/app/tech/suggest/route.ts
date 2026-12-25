import { techCategory } from "@utilora/tech-engine";
import { searchProducts } from "@/lib/tech/data";

export async function GET(request: Request) {
  const p = new URL(request.url).searchParams;
  const category = p.get("category") ?? "";
  const found = await searchProducts(p.get("q") ?? "", {
    limit: 8,
    ...(techCategory(category) && { category }),
  });
  return Response.json(found, {
    headers: {
      "Cache-Control": "public, max-age=300, s-maxage=3600",
      "X-Robots-Tag": "noindex",
    },
  });
}
