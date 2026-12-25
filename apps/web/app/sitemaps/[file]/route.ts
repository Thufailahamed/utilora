import { designSitemap } from "@/lib/design-data";
import { homeSitemap } from "@/lib/home-data";
import { renderUrlset, sitemapEntries, sitemapFiles } from "@/lib/sitemap-data";

export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return sitemapFiles().map((file) => ({ file }));
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ file: string }> },
) {
  const { file } = await context.params;
  const entries = file.startsWith("design")
    ? await designSitemap(file)
    : file.startsWith("home")
      ? await homeSitemap(file)
      : sitemapEntries(file);
  if (entries.length === 0) {
    return new Response("Not found\n", {
      status: 404,
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }
  return new Response(renderUrlset(entries), {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
    },
  });
}
