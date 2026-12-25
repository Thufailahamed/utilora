import type { CSSProperties } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { LayoutGrid, Rows3 } from "lucide-react";
import {
  inline,
  activeCount,
  facets,
  FINDERS,
  filterRows,
  formatValue,
  readFilters,
  SORTS,
  sortRows,
  TECH_CATEGORIES,
  techCategory,
  writeFilters,
  type Filters,
  type Params,
} from "@utilora/tech-engine";
import { JsonLd } from "@/components/seo/json-ld";
import { ProductGrid } from "@/components/tech/card";
import { CompareButton } from "@/components/tech/buttons";
import { AutoSelect, ClearIcon, FilterPanel } from "@/components/tech/filters";
import { Breadcrumbs } from "@/components/ui/primitives";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { rowsOf, summary } from "@/lib/tech/data";
import { productPath, toneOf } from "@/lib/tech/links";
import { listJsonLd, techMeta } from "@/lib/tech/seo";
import { CATEGORY_NOTES } from "@/lib/tech/category-notes";
import { PhotoFan } from "@/components/tech/look";
import { photosOf } from "@/lib/tech/examples";

export const dynamicParams = false;
export const generateStaticParams = () =>
  TECH_CATEGORIES.map((c) => ({ category: c.slug }));
const SIZE = 36;
type Props = {
  params: Promise<{ category: string }>;
  searchParams: Promise<Params>;
};
const pageOf = (q: Params) =>
  Math.max(
    1,
    Math.min(
      500,
      Math.floor(Number(Array.isArray(q.page) ? q.page[0] : q.page)) || 1,
    ),
  );

export async function generateMetadata({ params, searchParams }: Props) {
  const c = techCategory((await params).category);
  if (!c) return {};
  const q = await searchParams;
  const page = pageOf(q);
  const plain = Object.keys(q).every((k) => k === "page" || k === "utm_source");
  const n = summary.categories[c.slug]!.count;
  return techMeta({
    title: `${c.name}: specs, filters and comparison${page > 1 ? `, page ${page}` : ""}`,
    description: `Filter ${n.toLocaleString("en")} ${inline(c.name)} by published specifications, compare up to six, and see the source of every value.`,
    path: page > 1 ? `/tech/${c.slug}?page=${page}` : `/tech/${c.slug}`,
    index: plain && n > 20,
  });
}

export default async function CategoryPage({ params, searchParams }: Props) {
  const c = techCategory((await params).category);
  if (!c) notFound();
  const query = await searchParams;
  const all = await rowsOf(c.slug);
  const f = readFilters(query, c);
  const kinds = [...new Set(all.map((r) => r.k))].filter(
    (k): k is string => !!k,
  );
  if (kinds.length && !kinds.includes(f.kind ?? ""))
    f.kind = kinds.includes("chip") ? "chip" : kinds[0];
  const table = query.view === "table";
  const pool = f.kind ? all.filter((r) => r.k === f.kind) : all;
  const found = sortRows(filterRows(pool, f), f.sort, f.q);
  const pages = Math.max(1, Math.ceil(found.length / SIZE));
  const page = Math.min(pageOf(query), pages);
  const rows = found.slice((page - 1) * SIZE, page * SIZE);
  const link = (
    next: Filters,
    extra: { page?: number; view?: boolean } = {},
  ) => {
    const p = writeFilters({
      ...next,
      kind: next.kind === "chip" ? undefined : next.kind,
    });
    if (extra.view ?? table) p.set("view", "table");
    if (extra.page && extra.page > 1) p.set("page", String(extra.page));
    const s = p.toString();
    return s ? `/tech/${c.slug}?${s}` : `/tech/${c.slug}`;
  };
  const here = link(f);
  const picked: Record<string, string[]> = {};
  for (const [k, v] of writeFilters(f)) picked[k] = v.split("~");
  if (picked.kind?.[0] === "chip") delete picked.kind;
  if (table) picked.view = ["table"];
  const chips: { text: string; href: string }[] = [
    ...(f.brands ?? []).map((b) => ({
      text: b,
      href: link({ ...f, brands: f.brands!.filter((x) => x !== b) }),
    })),
    ...Object.entries(f.options ?? {}).flatMap(([k, list]) =>
      list.map((v) => ({
        text: v,
        href: link({
          ...f,
          options: { ...f.options, [k]: list.filter((x) => x !== v) },
        }),
      })),
    ),
    ...Object.entries(f.flags ?? {}).map(([k, on]) => ({
      text: `${c.specs.find((s) => s.key === k)!.label}${on ? "" : ": no"}`,
      href: link({
        ...f,
        flags: Object.fromEntries(
          Object.entries(f.flags!).filter(([x]) => x !== k),
        ),
      }),
    })),
    ...Object.entries(f.numbers ?? {}).map(([k, r]) => {
      const def = c.specs.find((s) => s.key === k)!;
      const say = (v: number) => formatValue(def, v);
      return {
        text: `${def.label}: ${r.min !== undefined && r.max !== undefined ? `${say(r.min)} to ${say(r.max)}` : r.min !== undefined ? `${say(r.min)} or more` : `up to ${say(r.max!)}`}`,
        href: link({
          ...f,
          numbers: Object.fromEntries(
            Object.entries(f.numbers!).filter(([x]) => x !== k),
          ),
        }),
      };
    }),
    ...(f.year
      ? [
          {
            text: `Released ${f.year.min ?? "until"} ${f.year.max ? `to ${f.year.max}` : "or later"}`,
            href: link({ ...f, year: undefined }),
          },
        ]
      : []),
    ...(f.q ? [{ text: `“${f.q}”`, href: link({ ...f, q: undefined }) }] : []),
  ];
  const sorts = [
    ...SORTS.filter((s) => s.id !== "score" || c.score),
    ...(pool.some((r) => r.r)
      ? [{ id: "bench", label: "Fastest measured" }]
      : []),
    ...c.specs
      .filter((s) => s.card && s.kind === "n")
      .map((s) =>
        s.better === "low"
          ? { id: `${s.key}.up`, label: `${s.label}: low to high` }
          : { id: `${s.key}.down`, label: `${s.label}: high to low` },
      ),
  ].map((s) => (s.id === "relevance" ? { ...s, id: "" } : s));
  const columns = c.specs.filter((s) => s.card || s.filter).slice(0, 7);
  const notes = CATEGORY_NOTES[c.slug];
  const crumbs = [{ label: "Tech", href: "/tech" }, { label: c.name }];
  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { label: "Tech", href: "/tech" },
            { label: c.name, href: `/tech/${c.slug}` },
          ]),
          listJsonLd(
            c.name,
            rows.map((r) => ({
              name: r.n,
              url: absoluteUrl(productPath(r.s)),
            })),
          ),
        ]}
      />
      <Breadcrumbs items={crumbs} />
      <header className="tc-head">
        <h1>{c.name}</h1>
        <p className="tc-lead">{notes?.intro ?? c.blurb}</p>
        {kinds.length > 1 && (
          <ul className="tc-chips">
            {kinds.map((k) => (
              <li key={k}>
                <Link
                  href={link({ kind: k })}
                  aria-current={k === f.kind ? "page" : undefined}
                >
                  {k === "chip" ? "Graphics chips" : "Graphics cards"}{" "}
                  <small>
                    {all.filter((r) => r.k === k).length.toLocaleString("en")}
                  </small>
                </Link>
              </li>
            ))}
          </ul>
        )}
        <PhotoFan photos={photosOf(c.slug)} />
      </header>
      <div
        className="tc-browse"
        style={{ "--tone": toneOf(c) } as CSSProperties}
      >
        <FilterPanel
          path={`/tech/${c.slug}`}
          query={here.split("?")[1] ?? ""}
          facets={facets(pool, c, f)}
          picked={picked}
          active={activeCount(f)}
          found={found.length}
        />
        <section aria-label="Products">
          <div className="tc-bar">
            <p role="status">
              <strong>{found.length.toLocaleString("en")}</strong>{" "}
              {found.length === 1 ? c.one : inline(c.name)}
            </p>
            <AutoSelect
              name="sort"
              label="Sort"
              value={f.sort ?? ""}
              options={sorts}
              base={here}
            />
            <Link
              className="tc-action"
              href={link(f, { view: !table, page })}
              scroll={false}
            >
              {table ? (
                <LayoutGrid size={17} aria-hidden />
              ) : (
                <Rows3 size={17} aria-hidden />
              )}
              {table ? "Cards" : "Table"}
            </Link>
          </div>
          {chips.length > 0 && (
            <ul className="tc-chips" style={{ marginBottom: 16 }}>
              {chips.map((x) => (
                <li key={x.text}>
                  <Link
                    href={x.href}
                    scroll={false}
                    aria-label={`Remove ${x.text}`}
                  >
                    {x.text} <ClearIcon />
                  </Link>
                </li>
              ))}
              <li>
                <Link
                  href={link({ kind: f.kind, sort: f.sort })}
                  scroll={false}
                >
                  Clear all
                </Link>
              </li>
            </ul>
          )}
          {!rows.length ? (
            <div className="tc-empty">
              <h2>Nothing matches all of that</h2>
              <p>
                Remove one filter at a time. A product also drops out when its
                source does not state the value you filter on.
              </p>
              <Link className="grad-cta" href={`/tech/${c.slug}`}>
                Clear filters
              </Link>
            </div>
          ) : table ? (
            <div
              className="tc-scroll"
              tabIndex={0}
              role="region"
              aria-label={`${c.name} table`}
            >
              <table className="tc-table">
                <thead>
                  <tr>
                    <th scope="col">Product</th>
                    {columns.map((s) => (
                      <th
                        key={s.key}
                        scope="col"
                        className={s.kind === "n" ? "is-num" : undefined}
                      >
                        {s.label}
                      </th>
                    ))}
                    <th scope="col">
                      <span className="sr-only">Compare</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.s}>
                      <th scope="row">
                        <Link href={productPath(r.s)} prefetch={false}>
                          {r.n}
                        </Link>
                      </th>
                      {columns.map((s) => (
                        <td
                          key={s.key}
                          className={s.kind === "n" ? "is-num" : undefined}
                        >
                          {formatValue(s, r.v[s.key]) ?? (
                            <span className="tc-unknown">Not stated</span>
                          )}
                        </td>
                      ))}
                      <td>
                        <CompareButton item={{ s: r.s, n: r.n, c: c.slug }} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <ProductGrid rows={rows} category={c.slug} />
          )}
          {pages > 1 && (
            <nav className="tc-pages" aria-label="Pages">
              {page > 1 && (
                <Link
                  className="tc-action"
                  rel="prev"
                  href={link(f, { page: page - 1 })}
                >
                  Previous
                </Link>
              )}
              <span>
                Page {page} of {pages}
              </span>
              {page < pages && (
                <Link
                  className="tc-action"
                  rel="next"
                  href={link(f, { page: page + 1 })}
                >
                  Next
                </Link>
              )}
            </nav>
          )}
        </section>
      </div>
      {notes && (
        <section className="tc-section" aria-labelledby="how">
          <div className="grad-head">
            <h2 id="how">
              What to check in {/^(a|e|i|o|u)/i.test(c.one) ? "an" : "a"}{" "}
              {c.one}
            </h2>
          </div>
          <div className="tc-two">
            {notes.checks.map(([title, text]) => (
              <div key={title} className="tc-check">
                <h3>{title}</h3>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>
      )}
      <ul className="tc-chips tc-section">
        {FINDERS[c.slug] && (
          <li>
            <Link href={`/tech/finder?for=${c.slug}`}>
              Answer a few questions instead
            </Link>
          </li>
        )}
        {c.score && (
          <li>
            <Link href={`/tech/rankings/${c.slug}`}>{c.name} ranking</Link>
          </li>
        )}
        {(c.slug === "cpus" || c.slug === "gpus") && (
          <li>
            <Link href={`/tech/benchmarks/${c.slug.slice(0, 3)}`}>
              Measured results
            </Link>
          </li>
        )}
        <li>
          <Link href="/tech/about/data-sources">
            Where this data comes from
          </Link>
        </li>
      </ul>
    </>
  );
}
