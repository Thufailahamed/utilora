import type { CSSProperties } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  inline,
  compareSlug,
  confidence,
  factValue,
  formatValue,
  releaseText,
  sourceById,
  specGroups,
  techCategory,
  type Product,
} from "@utilora/tech-engine";
import { JsonLd } from "@/components/seo/json-ld";
import { ProductArt } from "@/components/tech/art";
import { ResultBars, ScoreBars } from "@/components/tech/bars";
import { CompareButton, SaveButton } from "@/components/tech/buttons";
import { ProductGrid } from "@/components/tech/card";
import { Community, Corrections } from "@/components/tech/community";
import { CorrectionForm } from "@/components/tech/correction";
import { PricePanel } from "@/components/tech/price-panel";
import { Seen } from "@/components/tech/recent";
import { Breadcrumbs } from "@/components/ui/primitives";
import { ShareButton } from "@/components/ui/share-button";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import {
  benchmarks,
  brands,
  productBySlug,
  rowsOf,
  type Result,
} from "@/lib/tech/data";
import { describe, standing } from "@/lib/tech/describe";
import { GLOSSARY } from "@/lib/tech/glossary";
import {
  facts,
  indexable,
  photoPath,
  productPath,
  rowOf,
  toneOf,
  valuesOf,
} from "@/lib/tech/links";
import { techMeta } from "@/lib/tech/seo";
import { similar } from "@/lib/tech/similar";
import { Photo } from "@/components/tech/look";
import { exampleFor } from "@/lib/tech/examples";

type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const p = await productBySlug((await params).slug);
  if (!p) return {};
  const c = techCategory(p.category)!;
  const about = facts(c, (k) => factValue(p.specs[k]), 4)
    .map((f) => f.text)
    .join(", ");
  return techMeta({
    title: `${p.name} specs`,
    description: `${p.name}: ${about ? `${about}. ` : ""}Full specifications with the source of each value, close alternatives and side by side comparison.`,
    path: productPath(p.slug),
    index: indexable(p.complete),
    image: p.photo ? photoPath(p.slug) : undefined,
  });
}
/** Results around this product, so the bar has something to stand next to. */
function around(list: Result[], slug: string) {
  const i = list.findIndex((r) => r.s === slug);
  if (i < 0) return null;
  const from = Math.max(0, Math.min(i - 4, list.length - 9));
  return {
    rows: list.slice(from, from + 9),
    from: from + 1,
    rank: i + 1,
    of: list.length,
  };
}

export default async function ProductPage({ params }: Props) {
  const p = await productBySlug((await params).slug);
  if (!p) notFound();
  const c = techCategory(p.category)!;
  const me = rowOf(p);
  const [rows, bench, makers, parent, before, after] = await Promise.all([
    rowsOf(c.slug),
    c.slug === "cpus" || c.slug === "gpus" ? benchmarks() : null,
    brands(),
    p.parent ? productBySlug(p.parent) : null,
    p.before ? productBySlug(p.before) : null,
    p.after ? productBySlug(p.after) : null,
  ]);
  const near = similar(c, rows, me);
  const example = p.photo ? null : exampleFor(c.slug, p);
  const where = standing(c, rows, me);
  const cards =
    p.kind === "chip"
      ? rows.filter((r) => r.k === "card" && r.v.chip === me.v.chip).slice(0, 8)
      : [];
  const tested = c.slug === "gpus" ? (parent ?? p) : p;
  const list = bench
    ? around(c.slug === "cpus" ? bench.cpu : bench.gpu, tested.slug)
    : null;
  const maker = makers.find((b) => b.name === p.brand);
  const groups = specGroups(c)
    .map((g) => ({
      g,
      specs: c.specs.filter((s) => s.group === g && p.specs[s.key]),
    }))
    .filter((x) => x.specs.length);
  const missing = c.specs.filter((s) => !p.specs[s.key]);
  const when = releaseText(p.released, p.year);
  const item = { s: p.slug, n: p.name, c: c.slug };
  const tone = toneOf(c);
  const score = c.score?.filter((g) => p.scores?.[g.key] !== undefined) ?? [];
  const jump = [
    ["#specs", "Specifications"],
    ...(score.length ? [["#score", "Score"]] : []),
    ...(list ? [["#results", "Measured results"]] : []),
    ["#prices", "Prices"],
    ...(cards.length ? [["#cards", "Cards"]] : []),
    ...(near.length ? [["#similar", "Alternatives"]] : []),
    ["#sources", "Sources"],
  ] as [string, string][];
  return (
    <article style={{ "--tone": tone } as CSSProperties}>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { label: "Tech", href: "/tech" },
            { label: c.name, href: `/tech/${c.slug}` },
            { label: p.name, href: productPath(p.slug) },
          ]),
          productJsonLd(p),
        ]}
      />
      <Seen item={item} />
      <Breadcrumbs
        items={[
          { label: "Tech", href: "/tech" },
          { label: c.name, href: `/tech/${c.slug}` },
          { label: p.name },
        ]}
      />
      <header className="tc-product">
        <figure className="tc-shot is-photo">
          <div>
            {p.photo ? (
              <img
                src={photoPath(p.slug)}
                alt={p.name}
                width={p.photo.w}
                height={p.photo.h}
                fetchPriority="high"
              />
            ) : (
              example && (
                <Photo
                  photo={example.photo}
                  alt={`Example: ${example.photo.title}`}
                  eager
                />
              )
            )}
            {!p.photo && (
              <span className={example ? "tc-inset" : undefined}>
                <ProductArt
                  category={c.slug}
                  v={valuesOf(p)}
                  kind={p.kind}
                  tone={tone}
                />
              </span>
            )}
            {example && (
              <span className="tc-example">
                {example.similar ? "Similar model" : "Example photo"}
              </span>
            )}
          </div>
          <figcaption>
            {p.photo ? (
              <>
                Photo: {p.photo.author},{" "}
                <a href={p.photo.url} rel="noopener">
                  {p.photo.license}
                </a>
                , resized
              </>
            ) : example ? (
              <>
                The photo shows another product: {example.photo.title}. Photo:{" "}
                {example.photo.author},{" "}
                <a href={example.photo.url} rel="noopener">
                  {example.photo.license}
                </a>
                , resized. The small drawing uses this product&rsquo;s published
                specifications.
              </>
            ) : (
              "Drawing made from the published specifications. It is not a photo of the product."
            )}
          </figcaption>
        </figure>
        <div className="tc-intro">
          <p className="tc-small">
            {maker ? (
              <Link href={`/tech/brands/${maker.slug}`}>{p.brand}</Link>
            ) : (
              p.brand
            )}
            {when && `, ${when}`}
          </p>
          <h1>{p.name}</h1>
          <p>{describe(c, p)}</p>
          <dl className="tc-glance">
            {facts(c, (k) => factValue(p.specs[k]), 6).map((f) => (
              <div key={f.key}>
                <dt>{f.label}</dt>
                <dd>{f.text}</dd>
              </div>
            ))}
          </dl>
          <div className="tc-actions">
            <CompareButton item={item} label />
            <SaveButton item={item} label />
            <ShareButton title={p.name} className="tc-action" />
          </div>
          {parent && (
            <p className="tc-small">
              Performance comes from the chip:{" "}
              <Link href={productPath(parent.slug)}>{parent.name}</Link>
            </p>
          )}
          {(before || after) && (
            <p className="tc-small">
              {before && (
                <>
                  Before it:{" "}
                  <Link href={productPath(before.slug)}>{before.name}</Link>
                  .{" "}
                </>
              )}
              {after && (
                <>
                  After it:{" "}
                  <Link href={productPath(after.slug)}>{after.name}</Link>.
                </>
              )}
            </p>
          )}
        </div>
      </header>
      <nav className="tc-jump" aria-label="On this page">
        {jump.map(([href, label]) => (
          <a key={href} href={href}>
            {label}
          </a>
        ))}
      </nav>
      <div className="tc-body">
        {(where.high.length > 0 || where.low.length > 0) && (
          <section aria-label="In short">
            <div className="tc-two">
              {where.high.length > 0 && (
                <div>
                  <h2>Stands out</h2>
                  <ul className="tc-points">
                    {where.high.map((x) => (
                      <li key={x.key}>
                        <strong>
                          {x.label}, {x.text}.
                        </strong>{" "}
                        Better than {x.share}% of the {inline(c.name)} here.
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {where.low.length > 0 && (
                <div>
                  <h2>Falls behind</h2>
                  <ul className="tc-points">
                    {where.low.map((x) => (
                      <li key={x.key}>
                        <strong>
                          {x.label}, {x.text}.
                        </strong>{" "}
                        {100 - x.share}% of the {inline(c.name)} here do better.
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          </section>
        )}
        <section id="specs">
          <h2>Specifications</h2>
          <div className="tc-specs">
            {groups.map(({ g, specs }) => (
              <section key={g} aria-label={g}>
                <h3>{g}</h3>
                <dl>
                  {specs.map((s) => {
                    const [value, source, original] = p.specs[s.key]!;
                    return (
                      <div key={s.key}>
                        <dt>
                          {s.term && GLOSSARY[s.term] ? (
                            <Link
                              href={`/tech/glossary/${s.term}`}
                              title={GLOSSARY[s.term]!.short}
                            >
                              {s.label}
                            </Link>
                          ) : (
                            s.label
                          )}
                        </dt>
                        <dd>
                          {formatValue(s, value)}
                          {p.sources.length > 1 && (
                            <a
                              className="tc-ref"
                              href={`#source-${source}`}
                              aria-label={`Source ${source + 1}`}
                            >
                              {source + 1}
                            </a>
                          )}
                          {original && <small>Source says: {original}</small>}
                        </dd>
                      </div>
                    );
                  })}
                </dl>
              </section>
            ))}
          </div>
          {missing.length > 0 && (
            <p className="tc-small" style={{ marginTop: 16 }}>
              Not stated by our sources:{" "}
              {missing.map((s) => s.label.toLowerCase()).join(", ")}. We leave a
              value out when we cannot confirm it.
            </p>
          )}
        </section>
        {score.length > 0 && (
          <section id="score">
            <h2>Score</h2>
            <div className="tc-scorecard">
              {p.overall !== undefined ? (
                <p className="tc-big">
                  {p.overall}
                  <small>
                    of 100, {confidence(c, p.scores!).toLowerCase()}
                  </small>
                </p>
              ) : (
                <p className="tc-small" style={{ maxWidth: 200 }}>
                  No overall score: too few of the weighted values are known.
                </p>
              )}
              <ScoreBars
                items={score.map((g) => ({
                  label: g.title,
                  value: p.scores![g.key]!,
                }))}
              />
            </div>
            <p className="tc-small" style={{ marginTop: 12 }}>
              50 is the middle of the {inline(c.name)} in this catalogue. The
              score uses only numbers on this page and includes no opinion.{" "}
              <Link href="/tech/about/scoring">See the method</Link>
            </p>
          </section>
        )}
        {list && (
          <section id="results">
            <h2>Measured results</h2>
            <p className="tc-lead" style={{ marginBottom: 16 }}>
              Blender {bench!.version} rendering, median of the runs that owners
              submitted. {tested.name} is number {list.rank} of {list.of}.
              Higher is faster.
            </p>
            <ResultBars
              results={list.rows}
              me={tested.slug}
              start={list.from}
            />
            <p className="tc-small" style={{ marginTop: 12 }}>
              The thin line covers the middle 80% of runs. This is one rendering
              test and does not predict games.{" "}
              <Link href={`/tech/benchmarks/${c.slug.slice(0, 3)}`}>
                All results
              </Link>
            </p>
          </section>
        )}
        <section id="prices">
          <h2>Prices</h2>
          <PricePanel item={item} />
        </section>
        {cards.length > 0 && (
          <section id="cards">
            <div className="grad-head">
              <h2>Cards with this chip</h2>
              <Link
                href={`/tech/gpus?kind=card&chip=${encodeURIComponent(String(me.v.chip))}`}
              >
                All cards
              </Link>
            </div>
            <ProductGrid rows={cards} category="gpus" />
          </section>
        )}
        {near.length > 0 && (
          <section id="similar">
            <div className="grad-head">
              <h2>Closest alternatives</h2>
              <Link
                href={`/tech/compare/${compareSlug([p.slug, ...near.slice(0, 2).map((r) => r.s)])}`}
                prefetch={false}
              >
                Compare the first three
              </Link>
            </div>
            <ProductGrid rows={near} category={c.slug} />
          </section>
        )}
        <Community product={p.slug} />
        <section id="sources">
          <h2>Sources</h2>
          <ol className="tc-sources">
            {p.sources.map((s, i) => {
              const from = sourceById(s.id);
              return (
                <li key={s.id} id={`source-${i}`}>
                  <a href={s.url ?? from?.url} rel="noopener">
                    {from?.name ?? s.id}
                  </a>
                  , {from?.license}. {from?.credit}
                </li>
              );
            })}
          </ol>
          <p className="tc-small">
            {p.official && (
              <>
                <a href={p.official} rel="nofollow noopener">
                  Maker&apos;s page
                </a>
                .{" "}
              </>
            )}
            Data read {releaseText(p.checked)}. {p.complete}% of the fields for
            this category are known.
            {p.mpn?.length
              ? ` Part number: ${p.mpn.slice(0, 6).join(", ")}.`
              : ""}
          </p>
          {p.variants && p.variants.length > 0 && (
            <p className="tc-small">
              Also sold as: {p.variants.slice(0, 12).join(", ")}.
            </p>
          )}
          <Corrections
            product={p.slug}
            fields={Object.fromEntries(c.specs.map((s) => [s.key, s.label]))}
          />
          <CorrectionForm
            product={p.slug}
            fields={c.specs.map((s) => ({ key: s.key, label: s.label }))}
          />
          <p className="tc-small">
            Show this table on your own site:{" "}
            <Link href={`/tech/embed?product=${p.slug}`} rel="nofollow">
              get the embed code
            </Link>
          </p>
        </section>
      </div>
    </article>
  );
}
function productJsonLd(p: Product) {
  const c = techCategory(p.category)!;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    category: c.name,
    url: absoluteUrl(productPath(p.slug)),
    brand: { "@type": "Brand", name: p.brand },
    ...(p.mpn?.[0] && { mpn: p.mpn[0] }),
    ...(p.photo && { image: absoluteUrl(photoPath(p.slug)) }),
    additionalProperty: c.specs.flatMap((s) => {
      const text = formatValue(s, factValue(p.specs[s.key]));
      return text
        ? [{ "@type": "PropertyValue", name: s.label, value: text }]
        : [];
    }),
  };
}
