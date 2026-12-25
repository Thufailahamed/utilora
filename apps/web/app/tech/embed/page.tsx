import Link from "next/link";
import type { Params } from "@utilora/tech-engine";
import { CopyButton } from "@/components/ui/copy-button";
import { Breadcrumbs } from "@/components/ui/primitives";
import { absoluteUrl } from "@/lib/seo";
import { productBySlug } from "@/lib/tech/data";
import { productPath } from "@/lib/tech/links";
import { techMeta } from "@/lib/tech/seo";

export const metadata = techMeta({
  title: "Embed a specification table",
  description:
    "Show a product's specifications on your own site, with its sources.",
  path: "/tech/embed",
  index: false,
});
export default async function EmbedPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const slug = (await searchParams).product;
  const p = typeof slug === "string" ? await productBySlug(slug) : null;
  const code =
    p &&
    `<iframe src="${absoluteUrl(`/tech/embed/${p.slug}`)}" title="${p.name.replace(/[&"<>]/g, " ")} specifications" width="100%" height="460" style="border:0" loading="lazy"></iframe>`;
  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Tech", href: "/tech" },
          ...(p ? [{ label: p.name, href: productPath(p.slug) }] : []),
          { label: "Embed" },
        ]}
      />
      <header className="tc-head">
        <h1>Show this table on your site</h1>
        <p className="tc-lead">
          Free to use. The table names its sources and links back here. It sets
          no cookies and runs no scripts.
        </p>
      </header>
      {p && code ? (
        <div className="tc-tool">
          <div className="tc-panel tc-form">
            <strong>{p.name}</strong>
            <pre className="tc-code" tabIndex={0}>
              {code}
            </pre>
            <CopyButton text={code} />
          </div>
          <iframe
            className="tc-embed"
            src={`/tech/embed/${p.slug}`}
            title={`${p.name} specifications`}
            height={460}
          />
        </div>
      ) : (
        <div className="tc-empty">
          <h2>Choose a product first</h2>
          <p>Open any product, then use the embed link near its sources.</p>
          <Link className="grad-cta" href="/tech">
            Browse products
          </Link>
        </div>
      )}
    </>
  );
}
