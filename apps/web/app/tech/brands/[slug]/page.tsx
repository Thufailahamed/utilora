import Link from "next/link";
import { notFound } from "next/navigation";
import { inline, releaseText, techCategory } from "@utilora/tech-engine";
import { JsonLd } from "@/components/seo/json-ld";
import { ProductGrid } from "@/components/tech/card";
import { Breadcrumbs } from "@/components/ui/primitives";
import { breadcrumbJsonLd } from "@/lib/seo";
import { brandPage, brands } from "@/lib/tech/data";
import { productPath } from "@/lib/tech/links";
import { techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { coversOf, photosOf } from "@/lib/tech/examples";

type Props = { params: Promise<{ slug: string }> };
const load = async (slug: string) =>
  (await brands()).find((b) => b.slug === slug);
export async function generateMetadata({ params }: Props) {
  const b = await load((await params).slug);
  if (!b) return {};
  const kinds = Object.keys(b.categories).map((c) =>
    inline(techCategory(c)!.name),
  );
  return techMeta({
    title: `${b.name} products and release timeline`,
    description: `${b.total.toLocaleString("en")} ${b.name} products in ${kinds.slice(0, 4).join(", ")}, with specifications and release dates.`,
    path: `/tech/brands/${b.slug}`,
    index: b.total >= 8,
  });
}
export default async function BrandPage({ params }: Props) {
  const b = await load((await params).slug);
  if (!b) notFound();
  const page = (await brandPage(b.slug)) ?? { by: {}, years: {} };
  const kinds = Object.entries(b.categories).sort((x, y) => y[1] - x[1]);
  const years = Object.entries(page.years)
    .sort((x, y) => Number(y[0]) - Number(x[0]))
    .slice(0, 12);
  const main = kinds[0]![0];
  const related = (await brands())
    .filter((x) => x.slug !== b.slug && x.categories[main])
    .sort((x, y) => y.categories[main]! - x.categories[main]!)
    .slice(0, 10);
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { label: "Tech", href: "/tech" },
          { label: "Brands", href: "/tech/brands" },
          { label: b.name, href: `/tech/brands/${b.slug}` },
        ])}
      />
      <Breadcrumbs
        items={[
          { label: "Tech", href: "/tech" },
          { label: "Brands", href: "/tech/brands" },
          { label: b.name },
        ]}
      />
      <header className="tc-head">
        <h1>{b.name}</h1>
        <p className="tc-lead">
          {b.total.toLocaleString("en")}{" "}
          {b.total === 1 ? "product" : "products"} in {kinds.length}{" "}
          {kinds.length === 1 ? "category" : "categories"}
          {years.length
            ? `, released from ${Math.min(...Object.keys(page.years).map(Number))} to ${years[0]![0]}`
            : ""}
          .
        </p>
        <ul className="tc-chips">
          {kinds.map(([c, n]) => (
            <li key={c}>
              <Link
                href={`/tech/${c}?${c === "gpus" && !page.by.gpus?.some((r) => r.k === "chip") ? "kind=card&" : ""}brand=${encodeURIComponent(b.name)}`}
                prefetch={false}
              >
                {techCategory(c)!.name} <small>{n.toLocaleString("en")}</small>
              </Link>
            </li>
          ))}
        </ul>
        <PhotoFan
          photos={
            kinds.length > 3
              ? coversOf(...kinds.slice(0, 4).map(([k]) => k))
              : photosOf(kinds[0]![0])
          }
        />
      </header>
      {kinds.slice(0, 5).map(([c]) =>
        page.by[c]?.length ? (
          <section key={c} className="tc-section" aria-labelledby={c}>
            <div className="grad-head">
              <h2 id={c}>{techCategory(c)!.name}</h2>
            </div>
            <ProductGrid rows={page.by[c]} category={c} />
          </section>
        ) : null,
      )}
      {years.length > 1 && (
        <section className="tc-section" aria-labelledby="time">
          <div className="grad-head">
            <h2 id="time">Release timeline</h2>
          </div>
          <ol className="tc-time">
            {years.map(([y, list]) => (
              <li key={y}>
                <strong>{y}</strong>
                <ul>
                  {list.map(([s, n, d]) => (
                    <li key={s}>
                      <Link href={productPath(s)} prefetch={false}>
                        {n}
                      </Link>
                      {d && d.length > 4 && <small>{releaseText(d)}</small>}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>
      )}
      <section className="tc-section" aria-labelledby="also">
        <div className="grad-head">
          <h2 id="also">Other makers of {inline(techCategory(main)!.name)}</h2>
        </div>
        <ul className="tc-chips">
          {related.map((x) => (
            <li key={x.slug}>
              <Link href={`/tech/brands/${x.slug}`} prefetch={false}>
                {x.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
