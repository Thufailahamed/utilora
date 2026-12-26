// A small, script-free table that other sites may show in a frame.
import {
  factValue,
  formatValue,
  sourceById,
  techCategory,
} from "@utilora/tech-engine";
import { absoluteUrl } from "@/lib/seo";
import { productBySlug } from "@/lib/tech/data";
import { productPath } from "@/lib/tech/links";

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
export async function GET(
  _: Request,
  { params }: { params: Promise<{ slug: string }> },
) {
  const p = await productBySlug((await params).slug);
  if (!p)
    return new Response("Not found", {
      status: 404,
      headers: { "X-Robots-Tag": "noindex" },
    });
  const c = techCategory(p.category)!;
  const rows = c.specs.flatMap((s) => {
    const text = formatValue(s, factValue(p.specs[s.key]));
    return text
      ? [`<tr><th scope="row">${esc(s.label)}</th><td>${esc(text)}</td></tr>`]
      : [];
  });
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${esc(p.name)}</title>
<style>:root{color-scheme:light dark}body{margin:0;padding:16px;font:15px/1.45 system-ui,sans-serif;background:light-dark(#fff,#242424);color:light-dark(#111,#f5f5f2)}h1{margin:0 0 10px;font-size:18px;font-weight:560}table{width:100%;border-collapse:collapse}th,td{padding:8px 0;border-top:1px solid light-dark(#e6e6e3,#3a3a38);text-align:left;vertical-align:top;font-weight:400}th{width:42%;color:light-dark(#5c5c58,#b4b4ae)}p{margin:12px 0 0;font-size:13px;color:light-dark(#5c5c58,#b4b4ae)}a{color:inherit}</style>
<h1><a href="${absoluteUrl(productPath(p.slug))}" target="_blank" rel="noopener">${esc(p.name)}</a></h1><table>${rows.join("")}</table>
<p>From <a href="${absoluteUrl(productPath(p.slug))}" target="_blank" rel="noopener">ZappyKit Tech</a>. Sources: ${p.sources.map((s) => esc(`${sourceById(s.id)?.name ?? s.id} (${sourceById(s.id)?.license ?? ""})`)).join(", ")}. Read ${esc(p.checked)}.</p></html>`;
  return new Response(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
      "Content-Security-Policy":
        "default-src 'none'; style-src 'unsafe-inline'; frame-ancestors *",
      "X-Robots-Tag": "noindex",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
