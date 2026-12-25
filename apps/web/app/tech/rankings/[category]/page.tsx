import Link from "next/link";
import { notFound } from "next/navigation";
import {
  inline,
  overall,
  TECH_CATEGORIES,
  techCategory,
  type Params,
} from "@utilora/tech-engine";
import { JsonLd } from "@/components/seo/json-ld";
import { CompareButton } from "@/components/tech/buttons";
import { Breadcrumbs } from "@/components/ui/primitives";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { rowsOf } from "@/lib/tech/data";
import { productPath } from "@/lib/tech/links";
import { listJsonLd, techMeta } from "@/lib/tech/seo";
import { PhotoFan } from "@/components/tech/look";
import { photosOf } from "@/lib/tech/examples";

const RANKED = TECH_CATEGORIES.filter((c) => c.score);
export const dynamicParams = false;
export const generateStaticParams = () =>
  RANKED.map((c) => ({ category: c.slug }));
type Props = {
  params: Promise<{ category: string }>;
  searchParams: Promise<Params>;
};
export async function generateMetadata({ params, searchParams }: Props) {
  const c = techCategory((await params).category);
  if (!c?.score) return {};
  return techMeta({
    title: `${c.name} ranking`,
    description: `The top 50 ${inline(c.name)} by ${c.score.map((g) => g.title.toLowerCase()).join(", ")}. Change the weights to match what you need.`,
    path: `/tech/rankings/${c.slug}`,
    index: !Object.keys(await searchParams).length,
  });
}
export default async function RankingPage({ params, searchParams }: Props) {
  const c = techCategory((await params).category);
  if (!c?.score) notFound();
  const q = await searchParams;
  const own = c.score.some((g) => q[g.key] !== undefined);
  const weights = Object.fromEntries(
    c.score.map((g) => {
      const v = Number(Array.isArray(q[g.key]) ? q[g.key]![0] : q[g.key]);
      return [
        g.key,
        own && Number.isFinite(v) && q[g.key] !== undefined
          ? Math.min(10, Math.max(0, v))
          : g.weight,
      ];
    }),
  );
  const list = (await rowsOf(c.slug))
    .flatMap((r) => {
      const score = r.g ? overall(c, r.g, weights) : undefined;
      return score === undefined ? [] : [{ r, score }];
    })
    .sort((a, b) => b.score - a.score || b.r.c - a.r.c)
    .slice(0, 50);
  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { label: "Tech", href: "/tech" },
            { label: "Rankings", href: "/tech/rankings" },
            { label: c.name, href: `/tech/rankings/${c.slug}` },
          ]),
          listJsonLd(
            `${c.name} ranking`,
            list.slice(0, 20).map((x) => ({
              name: x.r.n,
              url: absoluteUrl(productPath(x.r.s)),
            })),
          ),
        ]}
      />
      <Breadcrumbs
        items={[
          { label: "Tech", href: "/tech" },
          { label: "Rankings", href: "/tech/rankings" },
          { label: c.name },
        ]}
      />
      <header className="tc-head">
        <h1>{c.name} ranking</h1>
        <p className="tc-lead">
          50 is the middle of the category and 100 the best value in it.
          Products with too few known values are left out. Set your own weights
          from 0 to 10.
        </p>
        <PhotoFan photos={photosOf(c.slug)} />
      </header>
      <form className="tc-panel tc-form" style={{ marginBottom: 20 }}>
        <div className="tc-pair">
          {c.score.map((g) => (
            <label key={g.key}>
              {g.title}
              <input
                type="number"
                name={g.key}
                min={0}
                max={10}
                step={1}
                defaultValue={weights[g.key]}
              />
            </label>
          ))}
        </div>
        <div className="tc-actions">
          <button className="grad-cta">Rank again</button>
          {own && (
            <Link className="tc-action" href={`/tech/rankings/${c.slug}`}>
              Use our weights
            </Link>
          )}
        </div>
      </form>
      {list.length ? (
        <div
          className="tc-scroll"
          tabIndex={0}
          role="region"
          aria-label="Ranking"
        >
          <table className="tc-table">
            <thead>
              <tr>
                <th scope="col" className="is-num">
                  Place
                </th>
                <th scope="col">Product</th>
                <th scope="col" className="is-num">
                  Score
                </th>
                {c.score.map((g) => (
                  <th key={g.key} scope="col" className="is-num">
                    {g.title}
                  </th>
                ))}
                <th scope="col">
                  <span className="sr-only">Compare</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map(({ r, score }, i) => (
                <tr key={r.s}>
                  <td className="is-num">{i + 1}</td>
                  <th scope="row">
                    <Link href={productPath(r.s)} prefetch={false}>
                      {r.n}
                    </Link>
                  </th>
                  <td className="is-num">
                    <strong>{score}</strong>
                  </td>
                  {c.score!.map((g) => (
                    <td key={g.key} className="is-num">
                      {r.g![g.key] ?? (
                        <span className="tc-unknown">Unknown</span>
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
        <div className="tc-empty">
          <h2>No ranking with these weights</h2>
          <p>Give at least one group a weight above zero.</p>
        </div>
      )}
    </>
  );
}
