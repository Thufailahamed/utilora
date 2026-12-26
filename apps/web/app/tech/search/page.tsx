import Link from "next/link";
import {
  inline,
  filterRows,
  readQuery,
  sortRows,
  techCategory,
  writeFilters,
  type Params,
} from "@utilora/tech-engine";
import { SPECIAL_TOOLS } from "@/lib/tech/special-tools";
import { TECH_TOOLS } from "@utilora/calculator-engine/tech";
import { ProductGrid } from "@/components/tech/card";
import { Counted } from "@/components/tech/recent";
import { TechSearch } from "@/components/tech/search-box";
import { Breadcrumbs } from "@/components/ui/primitives";
import { models, rowsOf, searchProducts } from "@/lib/tech/data";
import { GLOSSARY } from "@/lib/tech/glossary";
import { GUIDES } from "@/lib/tech/guides";
import { productPath } from "@/lib/tech/links";
import { techMeta } from "@/lib/tech/seo";

export const metadata = techMeta({
  title: "Search Tech",
  description:
    "Search products, calculators, guides and terms in ZappyKit Tech.",
  path: "/tech/search",
  index: false,
});

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, 120) ?? "";
  const read = q ? readQuery(q) : null;
  const c = read?.category ? techCategory(read.category) : undefined;
  const parsed = !!read && !!c && read.understood.length > 0;
  let rows = null;
  let count = 0;
  if (parsed) {
    const all = await rowsOf(c!.slug);
    const pool =
      c!.slug === "gpus" && !read!.filters.q
        ? all.filter((r) => r.k === "chip")
        : all;
    const found = sortRows(
      filterRows(pool, read!.filters),
      read!.filters.sort,
      read!.filters.q,
    );
    count = found.length;
    rows = found.slice(0, 12);
  }
  // A name search still answers when the plain sentence finds nothing.
  const names =
    q && !rows?.length ? await searchProducts(q, { limit: 40 }) : null;
  const word = q.toLowerCase();
  const others =
    word.length < 2
      ? []
      : [
          ...[...SPECIAL_TOOLS, ...TECH_TOOLS]
            .filter((t) => t.name.toLowerCase().includes(word))
            .slice(0, 4)
            .map((t) => ({
              href: `/tech/tools/${t.slug}`,
              name: t.name,
              kind: "Calculator",
            })),
          ...Object.entries(GLOSSARY)
            .filter(([, g]) => g.name.toLowerCase().includes(word))
            .slice(0, 4)
            .map(([id, g]) => ({
              href: `/tech/glossary/${id}`,
              name: g.name,
              kind: "Glossary",
            })),
          ...GUIDES.filter((g) => g.title.toLowerCase().includes(word))
            .slice(0, 4)
            .map((g) => ({
              href: `/tech/guides/${g.slug}`,
              name: g.title,
              kind: "Guide",
            })),
          ...models.models
            .filter((m) => m.name.toLowerCase().includes(word))
            .slice(0, 6)
            .map((m) => ({
              href: `/tech/ai-models/${m.slug}`,
              name: m.name,
              kind: "AI model",
            })),
        ];
  const nothing = q && !rows?.length && !names?.hits.length && !others.length;
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: "Search" }]}
      />
      <header className="tc-head">
        <h1>{q ? `Results for “${q}”` : "Search Tech"}</h1>
        <TechSearch big />
      </header>
      {nothing && <Counted kind="search" target="no-results" />}
      {read &&
        read.notes.map((n) => (
          <p key={n} className="tc-note" style={{ marginBottom: 12 }}>
            {n}
          </p>
        ))}
      {read?.tool && (
        <p className="tc-note" style={{ marginBottom: 12 }}>
          <Link href={read.tool.href}>{read.tool.label}</Link>
        </p>
      )}
      {rows && rows.length > 0 && (
        <section aria-labelledby="matches">
          <div className="grad-head">
            <h2 id="matches">
              {count.toLocaleString("en")} {inline(c!.name)}
            </h2>
            <Link href={`/tech/${c!.slug}?${writeFilters(read!.filters)}`}>
              Refine with filters
            </Link>
          </div>
          <p className="tc-lead" style={{ marginBottom: 16 }}>
            Understood as: {read!.understood.join(", ")}.
          </p>
          <ProductGrid rows={rows} category={c!.slug} />
        </section>
      )}
      {names && names.hits.length > 0 && (
        <section aria-labelledby="names">
          <div className="grad-head">
            <h2 id="names">Products</h2>
            <span className="tc-small">
              {names.total.toLocaleString("en")} found
            </span>
          </div>
          <ul className="tc-rows">
            {names.hits.map((h) => (
              <li key={h.slug}>
                <Link href={productPath(h.slug)} prefetch={false}>
                  <strong>{h.name}</strong>
                  <small>
                    {techCategory(h.category)!.name}
                    {h.year ? `, ${h.year}` : ""}
                  </small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {others.length > 0 && (
        <section className="tc-section" aria-labelledby="more">
          <div className="grad-head">
            <h2 id="more">Also in Tech</h2>
          </div>
          <ul className="tc-chips">
            {others.map((o) => (
              <li key={o.href}>
                <Link href={o.href}>
                  {o.name} <small>{o.kind}</small>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {nothing && (
        <div className="tc-empty">
          <h2>No match</h2>
          <p>
            Try the model name or part number alone, such as “RTX 4070” or
            “CT1000P3SSD8”. The catalogue holds only products from openly
            licensed sources, so some are missing.
          </p>
          <Link className="grad-cta" href="/tech">
            Browse categories
          </Link>
        </div>
      )}
      {!q && (
        <p className="tc-lead">
          Names, part numbers and plain sentences all work, such as “27 inch 4K
          monitor 144Hz” or “laptop with 32GB RAM under 14 inch”.
        </p>
      )}
    </>
  );
}
