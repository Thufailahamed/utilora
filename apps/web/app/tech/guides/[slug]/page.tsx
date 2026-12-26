import Link from "next/link";
import { notFound } from "next/navigation";
import {
  filterRows,
  formatValue,
  sortRows,
  techCategory,
  writeFilters,
  type Row,
} from "@utilora/tech-engine";
import { JsonLd } from "@/components/seo/json-ld";
import { ProductGrid } from "@/components/tech/card";
import { Breadcrumbs } from "@/components/ui/primitives";
import { ShareButton } from "@/components/ui/share-button";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { rowsOf, summary } from "@/lib/tech/data";
import { standing } from "@/lib/tech/describe";
import { guideBySlug, GUIDES, guidesFor } from "@/lib/tech/guides";
import { productPath } from "@/lib/tech/links";
import { listJsonLd, techMeta } from "@/lib/tech/seo";
import { points } from "@/components/tech/bars";
import { PhotoFan } from "@/components/tech/look";
import { photosOf } from "@/lib/tech/examples";

export const dynamicParams = false;
export const generateStaticParams = () => GUIDES.map((g) => ({ slug: g.slug }));
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const g = guideBySlug((await params).slug);
  return g
    ? techMeta({
        title: g.title,
        description: g.description,
        path: `/tech/guides/${g.slug}`,
      })
    : {};
}
const day = (d: string) =>
  new Date(d).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
export default async function GuidePage({ params }: Props) {
  const g = guideBySlug((await params).slug);
  if (!g) notFound();
  const c = techCategory(g.category)!;
  const rows = await rowsOf(g.category);
  const bench = g.sort === "bench";
  const found = sortRows(filterRows(rows, g.filters), g.sort).filter(
    (r) => !bench || r.r,
  );
  // At most three from one brand near the top, so one maker cannot fill the list. Measured lists stay in order.
  const seen = new Map<string, number>();
  const picks = found
    .filter((r) => {
      const n = (seen.get(r.b) ?? 0) + 1;
      seen.set(r.b, n);
      return bench || n <= 3;
    })
    .slice(0, 10);
  const query = writeFilters(g.filters);
  if (g.sort !== "relevance") query.set("sort", g.sort);
  const notes = (r: Row) => standing(c, rows, r);
  const updated = summary.built > g.published ? summary.built : g.published;
  const others = [
    ...guidesFor(g.category),
    ...GUIDES.filter((x) => x.group === g.group),
  ]
    .filter((x, i, all) => x.slug !== g.slug && all.indexOf(x) === i)
    .slice(0, 6);
  const defs = g.columns.flatMap((k) => c.specs.filter((s) => s.key === k));
  return (
    <article>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { label: "Tech", href: "/tech" },
            { label: "Guides", href: "/tech/guides" },
            { label: g.title, href: `/tech/guides/${g.slug}` },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "Article",
            headline: g.title,
            description: g.description,
            datePublished: g.published,
            dateModified: updated.slice(0, 10),
            author: {
              "@type": "Organization",
              name: "ZappyKit",
              url: absoluteUrl("/about"),
            },
            publisher: { "@type": "Organization", name: "ZappyKit" },
            mainEntityOfPage: absoluteUrl(`/tech/guides/${g.slug}`),
          },
          listJsonLd(
            g.title,
            picks.map((r) => ({
              name: r.n,
              url: absoluteUrl(productPath(r.s)),
            })),
          ),
        ]}
      />
      <Breadcrumbs
        items={[
          { label: "Tech", href: "/tech" },
          { label: "Guides", href: "/tech/guides" },
          { label: g.title },
        ]}
      />
      <header className="tc-head">
        <h1>{g.title}</h1>
        <p className="tc-small">
          By ZappyKit. Published {day(g.published)}, data updated {day(updated)}
          . Specification-based analysis, not a hands-on test.
        </p>
        <div className="tc-actions">
          <ShareButton title={g.title} className="tc-action" />
        </div>
        <PhotoFan photos={photosOf(c.slug)} />
      </header>
      <div className="tc-body">
        <section className="tc-prose">
          {g.intro.map((p) => (
            <p key={p}>{p}</p>
          ))}
        </section>
        <section aria-labelledby="points">
          <h2 id="points">What to check</h2>
          <ul className="tc-points">
            {g.points.map(([t, x]) => (
              <li key={t}>
                <strong>{t}</strong>
                <p>{x}</p>
              </li>
            ))}
          </ul>
        </section>
        <section aria-labelledby="picks">
          <div className="grad-head">
            <h2 id="picks">The list</h2>
            <Link href={`/tech/${c.slug}${query.size ? `?${query}` : ""}`}>
              All {found.length.toLocaleString("en")} matches
            </Link>
          </div>
          <p className="tc-small" style={{ margin: "0 0 14px" }}>
            Rule: {g.rule}
            {!bench && " At most three from one brand."}
          </p>
          <ProductGrid rows={picks.slice(0, 4)} category={c.slug} />
        </section>
        <section aria-labelledby="table">
          <h2 id="table">Side by side</h2>
          <div
            className="tc-scroll"
            tabIndex={0}
            role="region"
            aria-label="Comparison"
          >
            <table className="tc-table">
              <thead>
                <tr>
                  <th scope="col">Product</th>
                  {bench && (
                    <th scope="col" className="is-num">
                      Blender median
                    </th>
                  )}
                  {defs.map((d) => (
                    <th key={d.key} scope="col">
                      {d.label}
                    </th>
                  ))}
                  <th scope="col">Strong</th>
                  <th scope="col">Weak</th>
                </tr>
              </thead>
              <tbody>
                {picks.map((r) => {
                  const s = notes(r);
                  return (
                    <tr key={r.s}>
                      <th scope="row">
                        <Link href={productPath(r.s)} prefetch={false}>
                          {r.n}
                        </Link>
                      </th>
                      {bench && <td className="is-num">{points(r.r!)}</td>}
                      {defs.map((d) => (
                        <td key={d.key}>
                          {formatValue(d, r.v[d.key]) ?? (
                            <span className="tc-unknown">Unknown</span>
                          )}
                        </td>
                      ))}
                      <td>
                        {s.high
                          .slice(0, 2)
                          .map((x) => x.label.toLowerCase())
                          .join(", ") || "Average"}
                      </td>
                      <td>
                        {s.low
                          .slice(0, 2)
                          .map((x) => x.label.toLowerCase())
                          .join(", ") || "None known"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="tc-small" style={{ marginTop: 12 }}>
            Strong and weak compare one published value with the whole category.
            Prices appear on a product page once a shop has allowed us to show
            them.
          </p>
        </section>
        {g.tools && (
          <section aria-labelledby="tools">
            <h2 id="tools">Work it out for yourself</h2>
            <ul className="tc-chips">
              {g.tools.map(([href, label]) => (
                <li key={href}>
                  <Link href={href}>{label}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section aria-labelledby="faq" className="tc-prose">
          <h2 id="faq">Questions</h2>
          {g.faq.map(([q, a]) => (
            <div key={q}>
              <h3>{q}</h3>
              <p>{a}</p>
            </div>
          ))}
        </section>
        <section className="tc-prose">
          <h2>Sources and money</h2>
          <p>
            Each product page names the source of every value.{" "}
            <Link href="/tech/about/data-sources">See all sources</Link>. This
            guide holds no paid links, and no maker or shop paid for a place in
            it. <Link href="/tech/about/disclosure">How links work here</Link>.
          </p>
        </section>
        <section aria-labelledby="next">
          <h2 id="next">More guides</h2>
          <ul className="tc-chips">
            {others.map((x) => (
              <li key={x.slug}>
                <Link href={`/tech/guides/${x.slug}`} prefetch={false}>
                  {x.title}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </article>
  );
}
