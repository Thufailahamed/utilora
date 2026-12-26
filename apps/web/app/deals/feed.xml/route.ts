import { getDeals } from "@/lib/deals/server";
import { facts, headline } from "@/lib/deals/format";
import { absoluteUrl } from "@/lib/seo";
import type { DealCard } from "@/lib/deals/types";

export const dynamic = "force-dynamic";
const xml = (s: string) =>
  s
    .replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "")
    .replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export async function GET(request: Request) {
  const query = Object.fromEntries(
    [...new URL(request.url).searchParams].filter(([k]) =>
      [
        "category",
        "country",
        "type",
        "free",
        "student",
        "startup",
        "coupon",
      ].includes(k),
    ),
  );
  const deals = await getDeals<DealCard[]>("/feed", query).catch(() => null);
  if (!deals)
    return new Response("Offers are not available right now\n", {
      status: 503,
      headers: { "Retry-After": "300" },
    });
  const items = deals
    .map(
      (d) =>
        `<item><title>${xml(`${headline(d)}: ${d.title}`)}</title><link>${xml(absoluteUrl(`/deals/${d.slug}`))}</link><guid isPermaLink="false">${xml(d.id)}</guid><pubDate>${new Date(d.discovered).toUTCString()}</pubDate><category>${xml(d.category)}</category><description>${xml(`${d.summary} ${facts(d).join(". ")}`)}</description></item>`,
    )
    .join("");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0"><channel><title>ZappyKit Deals</title><link>${xml(absoluteUrl("/deals"))}</link><description>The newest checked offers.</description><language>en</language>${items}</channel></rss>\n`,
    {
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Cache-Control": "public, max-age=600, s-maxage=600",
      },
    },
  );
}
