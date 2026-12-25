import type { CSSProperties } from "react";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { X } from "lucide-react";
import {
  inline,
  compare,
  COMPARE_MAX,
  COMPARE_MIN,
  compareSlug,
  differences,
  factValue,
  splitCompare,
  techCategory,
  worthIndexing,
  type Params,
  type Product,
} from "@utilora/tech-engine";
import { JsonLd } from "@/components/seo/json-ld";
import { ResultBars } from "@/components/tech/bars";
import { Picture } from "@/components/tech/card";
import { AddToCompare } from "@/components/tech/compare-start";
import { Counted } from "@/components/tech/recent";
import {
  SERIES,
  SizeOverlay,
  type Sized,
} from "@/components/tech/size-overlay";
import { Breadcrumbs } from "@/components/ui/primitives";
import { ShareButton } from "@/components/ui/share-button";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { productsBySlug } from "@/lib/tech/data";
import { GLOSSARY } from "@/lib/tech/glossary";
import { productPath, rowOf } from "@/lib/tech/links";
import { listJsonLd, techMeta } from "@/lib/tech/seo";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Params>;
};
async function load(slug: string): Promise<Product[] | null> {
  const slugs = splitCompare(slug);
  if (
    slugs.length < COMPARE_MIN ||
    slugs.length > COMPARE_MAX ||
    new Set(slugs).size !== slugs.length
  )
    return null;
  const list = await productsBySlug(slugs);
  return list.length === slugs.length &&
    list.every((p) => p.category === list[0]!.category)
    ? list
    : null;
}
const title = (list: Product[]) => list.map((p) => p.name).join(" vs ");
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const list = await load(slug);
  if (!list) return {};
  const c = techCategory(list[0]!.category)!;
  const top = differences(c, list, 1)[0];
  return techMeta({
    title: title(list),
    description: `${top ? `${top.text} ` : ""}Compare ${list.length} ${inline(c.name)} by published specifications${list[0]!.bench ? " and measured results" : ""}.`,
    path: `/tech/compare/${compareSlug(list.map((p) => p.slug))}`,
    index: worthIndexing(list),
  });
}
const size = (p: Product): Sized | null => {
  const read = (k: string) => factValue(p.specs[k]);
  const [w, h, d] = [read("width"), read("height"), read("depth")];
  return typeof w === "number" && typeof h === "number"
    ? { name: p.name, w, h, ...(typeof d === "number" && { d }) }
    : null;
};

export default async function ComparisonPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const list = await load(slug);
  if (!list) notFound();
  const slugs = list.map((p) => p.slug);
  const canonical = compareSlug(slugs);
  if (canonical !== slug) permanentRedirect(`/tech/compare/${canonical}`);
  const q = await searchParams;
  const only = q.show === "differences";
  const units = q.units === "imperial" ? "imperial" : "metric";
  const link = (o: { only?: boolean; units?: string }) => {
    const p = new URLSearchParams();
    if (o.only ?? only) p.set("show", "differences");
    if ((o.units ?? units) === "imperial") p.set("units", "imperial");
    return `/tech/compare/${canonical}${p.size ? `?${p}` : ""}`;
  };
  const c = techCategory(list[0]!.category)!;
  const table = compare(c, list, units)
    .map((g) => ({
      ...g,
      lines: g.lines.filter((l) => l.known > 0 && (!only || !l.same)),
    }))
    .filter((g) => g.lines.length);
  const gaps = differences(c, list);
  const measured = list.filter((p) => p.bench);
  const flat = [
    "smartphones",
    "tablets",
    "cameras",
    "cases",
    "ups-systems",
  ].includes(c.slug)
    ? list.map(size).filter((x) => x !== null)
    : [];
  const cols = { "--cols": list.length } as CSSProperties;
  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { label: "Tech", href: "/tech" },
            { label: "Compare", href: "/tech/compare" },
            { label: title(list), href: `/tech/compare/${canonical}` },
          ]),
          listJsonLd(
            title(list),
            list.map((p) => ({
              name: p.name,
              url: absoluteUrl(productPath(p.slug)),
            })),
          ),
        ]}
      />
      <Counted kind="compare" target={canonical.slice(0, 140)} />
      <Breadcrumbs
        items={[
          { label: "Tech", href: "/tech" },
          { label: "Compare", href: "/tech/compare" },
          { label: c.name },
        ]}
      />
      <header className="tc-head">
        <h1
          style={
            list.length > 2
              ? { fontSize: "clamp(1.75rem, 3vw, 2.5rem)" }
              : undefined
          }
        >
          {title(list)}
        </h1>
      </header>
      <div className="tc-top" style={cols}>
        {list.map((p) => (
          <div key={p.slug}>
            <span className="tc-pic">
              <Picture row={rowOf(p)} category={c.slug} eager />
            </span>
            <Link href={productPath(p.slug)}>{p.name}</Link>
            {list.length > COMPARE_MIN && (
              <Link
                className="tc-drop"
                href={`/tech/compare/${compareSlug(slugs.filter((s) => s !== p.slug))}`}
                aria-label={`Remove ${p.name}`}
              >
                <X size={17} aria-hidden />
              </Link>
            )}
          </div>
        ))}
      </div>
      <div className="tc-body">
        <section aria-labelledby="gaps">
          <h2 id="gaps">
            {gaps.length
              ? "Largest differences"
              : "No large measurable difference"}
          </h2>
          {gaps.length ? (
            <ul className="tc-differences">
              {gaps.map((d) => {
                const [name, rest] = d.text.split(/: (.*)/s);
                return (
                  <li key={d.key}>
                    <strong>{name}</strong>
                    {rest!.charAt(0).toUpperCase() + rest!.slice(1)}
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="tc-lead">
              The values we can compare lie within 5% of each other. Decide on
              price, warranty and looks.
            </p>
          )}
        </section>
        {measured.length > 1 && (
          <section aria-labelledby="speed">
            <h2 id="speed">Measured results</h2>
            <ResultBars
              results={measured
                .map((p) => ({
                  n: p.name,
                  s: p.slug,
                  m: p.bench![0]!.median,
                  lo: p.bench![0]!.low,
                  hi: p.bench![0]!.high,
                  c: p.bench![0]!.samples,
                  a: p.bench![0]!.api,
                }))
                .sort((a, b) => b.m - a.m)}
            />
            <p className="tc-small" style={{ marginTop: 10 }}>
              Blender 4.5 rendering, median of owner runs. Higher is faster. It
              does not predict games.
            </p>
          </section>
        )}
        {flat.length > 1 && (
          <section aria-labelledby="size">
            <h2 id="size">Real size</h2>
            <SizeOverlay items={flat} label="Front view to scale" />
          </section>
        )}
        <section aria-labelledby="table">
          <div className="grad-head">
            <h2 id="table">All specifications</h2>
            <div className="tc-toolbar">
              <Link
                className="tc-action"
                scroll={false}
                href={link({ only: !only })}
              >
                {only ? "Show all rows" : "Only differences"}
              </Link>
              <Link
                className="tc-action"
                scroll={false}
                href={link({
                  units: units === "metric" ? "imperial" : "metric",
                })}
              >
                {units === "metric"
                  ? "Use inches and pounds"
                  : "Use metric units"}
              </Link>
              <ShareButton title={title(list)} className="tc-action" />
            </div>
          </div>
          <div
            className="tc-scroll"
            tabIndex={0}
            role="region"
            aria-label="Comparison table"
          >
            <table className="tc-table tc-compare" style={cols}>
              <thead>
                <tr>
                  <th scope="col">
                    <span className="sr-only">Specification</span>
                  </th>
                  {list.map((p, i) => (
                    <th
                      key={p.slug}
                      scope="col"
                      style={{ boxShadow: `inset 0 3px ${SERIES[i]}` }}
                    >
                      {p.name}
                    </th>
                  ))}
                </tr>
              </thead>
              {table.map((g) => (
                <tbody key={g.group}>
                  <tr className="is-group">
                    <th scope="rowgroup" colSpan={list.length + 1}>
                      {g.group}
                    </th>
                  </tr>
                  {g.lines.map((l) => (
                    <tr key={l.def.key}>
                      <th scope="row">
                        {l.def.term && GLOSSARY[l.def.term] ? (
                          <Link
                            href={`/tech/glossary/${l.def.term}`}
                            title={GLOSSARY[l.def.term]!.short}
                          >
                            {l.def.label}
                          </Link>
                        ) : (
                          l.def.label
                        )}
                      </th>
                      {l.cells.map((x, i) => (
                        <td
                          key={slugs[i]}
                          className={x.best ? "is-best" : undefined}
                        >
                          {x.text ?? (
                            <span className="tc-unknown">Not stated</span>
                          )}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
          <p className="tc-small" style={{ marginTop: 12 }}>
            “Best” appears only where more or less is better for every buyer.
            Sources are on each product page.
          </p>
        </section>
        {list.length < COMPARE_MAX && (
          <section aria-labelledby="add">
            <h2 id="add">Add another</h2>
            <AddToCompare slugs={slugs} category={c.slug} />
          </section>
        )}
      </div>
    </>
  );
}
