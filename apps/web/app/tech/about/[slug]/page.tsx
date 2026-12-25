import Link from "next/link";
import { notFound } from "next/navigation";
import {
  POWER_ALLOWANCE,
  SCORE_VERSION,
  SOURCES,
  TECH_CATEGORIES,
} from "@utilora/tech-engine";
import { Breadcrumbs, Callout } from "@/components/ui/primitives";
import { models, summary } from "@/lib/tech/data";
import { techMeta } from "@/lib/tech/seo";

const n = (v: number) => v.toLocaleString("en");
const KIND = {
  official: "Official",
  community: "Community",
  measured: "Measured",
  derived: "Worked out",
} as const;
type Page = {
  title: string;
  description: string;
  legal?: boolean;
  body: () => React.ReactNode;
};
const PAGES: Record<string, Page> = {
  "data-sources": {
    title: "Where the data comes from",
    description:
      "Every source behind the Tech catalogue, its licence, and how records are checked before they are published.",
    body: () => (
      <>
        <p>
          The catalogue holds {n(summary.total)} products, built on{" "}
          {summary.built.slice(0, 10)}. Every value on a product page links to
          the source it came from. A value we do not have is shown as unknown.
        </p>
        <h2>Sources</h2>
        <div
          className="tc-scroll"
          tabIndex={0}
          role="region"
          aria-label="Sources"
        >
          <table className="tc-table">
            <thead>
              <tr>
                <th scope="col">Source</th>
                <th scope="col">Kind</th>
                <th scope="col">Used for</th>
                <th scope="col">Licence</th>
                <th scope="col" className="is-num">
                  Products
                </th>
              </tr>
            </thead>
            <tbody>
              {SOURCES.map((s) => (
                <tr key={s.id}>
                  <th scope="row">
                    <a href={s.url} rel="noopener">
                      {s.name}
                    </a>
                  </th>
                  <td>{KIND[s.kind]}</td>
                  <td>{s.use}</td>
                  <td>
                    <a href={s.licenseUrl} rel="noopener">
                      {s.license}
                    </a>
                  </td>
                  <td className="is-num">
                    {summary.sources[s.id] ? n(summary.sources[s.id]!) : ""}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h2>What a record must pass</h2>
        <ul>
          <li>
            It comes from an approved source with a licence that allows reuse.
          </li>
          <li>
            It has a brand, a model name and a minimum number of facts for its
            category. Records that fail stay out:{" "}
            {n(
              Object.values(summary.held).reduce(
                (a, h) => a + Object.values(h).reduce((x, y) => x + y, 0),
                0,
              ),
            )}{" "}
            were held back in this build.
          </li>
          <li>
            Numbers must fall inside a sensible range for their unit, or they
            are dropped.
          </li>
          <li>
            Two records of the same product become one. Colours and part numbers
            are listed as variants, not as extra products.
          </li>
          <li>
            When sources disagree, a public body wins over a community, and the
            page shows both values.
          </li>
        </ul>
        <h2>What we leave out</h2>
        <p>
          We do not copy private databases or review sites, and we do not go
          around access limits. Where no open source exists, the category stays
          small. Smartwatches are an example.
        </p>
        <p>
          Facts about {models.total} AI models come from their public pages,
          checked {models.checked}. Game requirements come from each
          maker&rsquo;s own support page.
        </p>
        <h2>Names and pictures</h2>
        <p>
          Product names belong to their owners, who do not endorse this site.
          Photos are from Wikimedia Commons, with the author and licence under
          each one. When we have no photo of a product, we show one of a similar
          model or of the same kind of product, with a label that says so. The{" "}
          <Link href="/tech/about/photos">photo credits</Link> list every one.
          Drawings are made from the product&rsquo;s dimensions.
        </p>
      </>
    ),
  },
  scoring: {
    title: "How products are scored",
    description:
      "The formula, weights and limits behind every Tech score. No maker can pay for a better one.",
    body: () => (
      <>
        <p>
          A score answers one question: how do this product&rsquo;s published
          values compare with the rest of its category? It is not a test and not
          an opinion.
        </p>
        <h2>The formula</h2>
        <p className="tc-code">
          field = share of products with a worse value, ties count half, from 0
          to 100{"\n"}group = mean of its known fields{"\n"}score = weighted
          mean of the known groups
        </p>
        <ul>
          <li>
            50 is the middle of the category. 100 is the best value in it.
          </li>
          <li>
            Unknown fields never count as zero. If too few are known, there is
            no score.
          </li>
          <li>
            Price is not part of the score, because we do not hold prices for
            every product.
          </li>
          <li>Shops, makers and advertisers cannot change a score.</li>
          <li>
            You can set your own weights on every{" "}
            <Link href="/tech/rankings">ranking page</Link>.
          </li>
        </ul>
        <h2>Our weights, version {SCORE_VERSION}</h2>
        <div
          className="tc-scroll"
          tabIndex={0}
          role="region"
          aria-label="Weights"
        >
          <table className="tc-table">
            <thead>
              <tr>
                <th scope="col">Category</th>
                <th scope="col">Groups and weights</th>
              </tr>
            </thead>
            <tbody>
              {TECH_CATEGORIES.map((c) => (
                <tr key={c.slug}>
                  <th scope="row">{c.name}</th>
                  <td>
                    {c.score
                      ? c.score.map((g) => `${g.title} ${g.weight}`).join(", ")
                      : "No score. The known values do not support a fair one."}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h2>Compatibility and power</h2>
        <p>
          Compatibility checks compare published values such as sockets, sizes
          and slots. They give one of four answers, and &ldquo;not enough
          information&rdquo; is one of them. The power estimate adds the rated
          power of the processor and graphics card to fixed allowances:{" "}
          {POWER_ALLOWANCE.board} W for the board, {POWER_ALLOWANCE.ram} W for
          each memory stick, {POWER_ALLOWANCE.ssd} W for an SSD,{" "}
          {POWER_ALLOWANCE.hdd} W for a hard drive and {POWER_ALLOWANCE.fan} W
          for a fan.
        </p>
      </>
    ),
  },
  benchmarks: {
    title: "How we use benchmarks",
    description:
      "One licensed source of measured results, medians instead of records, and a minimum number of runs.",
    body: () => (
      <>
        <p>
          We show one benchmark: Blender Open Data. Its results are public
          domain, and anyone can repeat the test. This build uses{" "}
          {n(summary.benchmarks.runs)} runs for {summary.benchmarks.cpu}{" "}
          processors and {summary.benchmarks.gpu} graphics chips.
        </p>
        <h2>Rules</h2>
        <ul>
          <li>Only one version of the test is used, so results compare.</li>
          <li>
            We show the median. The thin line on a chart covers the middle 80%
            of runs.
          </li>
          <li>A device needs at least five runs.</li>
          <li>
            For graphics chips we use the fastest software path the chip
            supports, and name it.
          </li>
        </ul>
        <h2>What a result does not say</h2>
        <p>
          Blender measures rendering. It uses every core and fits steady work.
          It does not predict frame rates in games, battery life or how fast a
          program starts. We show no frame rate estimates and no
          &ldquo;bottleneck&rdquo; percentages, because we have no licensed
          measurements that would support them.
        </p>
        <p>
          Results from other tests are not copied here. They belong to their
          publishers.
        </p>
      </>
    ),
  },
  corrections: {
    title: "Corrections",
    description: "How to report a wrong value and what happens to the report.",
    body: () => (
      <>
        <p>
          Open the product, then &ldquo;Report a wrong value&rdquo; near its
          sources. A link to the maker&rsquo;s page or manual helps most.
        </p>
        <h2>What happens next</h2>
        <ol>
          <li>
            A person compares the report with its source. A report never changes
            a page by itself.
          </li>
          <li>
            An accepted value appears on the product page, marked as a checked
            correction with its source.
          </li>
          <li>
            Values that change a score or a compatibility rule are added at the
            next catalogue build.
          </li>
          <li>
            If the error comes from an open source, we tell that project where
            we can.
          </li>
        </ol>
        <p>
          Makers can ask for a correction in the same way. They get the same
          check as everyone else. For anything else, use the{" "}
          <Link href="/contact">contact page</Link>.
        </p>
      </>
    ),
  },
  disclosure: {
    title: "Links and advertising",
    description:
      "What paid links and adverts are, how they are marked, and what they cannot influence.",
    legal: true,
    body: () => (
      <>
        <h2>Today</h2>
        <p>
          Tech has no paid links and no adverts from makers or shops. No shop
          has a partnership with this section.
        </p>
        <h2>If that changes</h2>
        <ul>
          <li>
            A paid link carries the words &ldquo;paid link&rdquo; beside it and
            a &ldquo;sponsored&rdquo; mark for search engines. We may earn a
            commission when you buy. Your price stays the same.
          </li>
          <li>
            Links open the shop directly after your click. We never open one for
            you, hide where it goes, or set a shop&rsquo;s cookie without a
            click.
          </li>
          <li>
            Adverts are labelled and stay away from comparison tables and
            results.
          </li>
          <li>
            Payment never changes a score, a ranking, a pick or the order of a
            list.
          </li>
        </ul>
        <h2>Prices</h2>
        <p>
          A price appears only when a shop has allowed it, together with the
          time of checking. Prices change, so the shop&rsquo;s page decides. We
          call something a price drop only against at least 14 recorded days.
        </p>
      </>
    ),
  },
  privacy: {
    title: "Privacy in Tech",
    description:
      "What Tech keeps in your browser, what a profile stores, and how to delete it.",
    legal: true,
    body: () => (
      <>
        <h2>In your browser</h2>
        <p>
          Saved products, devices, comparisons, builds and recently viewed
          products stay in this browser. You can download or delete them on the{" "}
          <Link href="/tech/saved">saved page</Link>. Calculators run in your
          browser or read their values from the address. We do not store them.
        </p>
        <h2>In a profile</h2>
        <p>
          A profile is optional and needs no email address. If you use one, it
          holds the price alerts, lists and shared builds that you add. You can
          export or delete all of it on the saved page.
        </p>
        <h2>Shared links</h2>
        <p>
          Sharing a build stores its parts and title under a random address.
          Anyone with the link can read it. It never includes the prices you
          typed.
        </p>
        <h2>Counts</h2>
        <p>
          We count how often a page or tool is used each day. The count has no
          name, address or device identifier.
        </p>
        <p>
          The site-wide <Link href="/privacy">privacy policy</Link> and{" "}
          <Link href="/terms">terms</Link> apply as well.
        </p>
      </>
    ),
  },
};
export const dynamicParams = false;
export const generateStaticParams = () =>
  Object.keys(PAGES).map((slug) => ({ slug }));
type Props = { params: Promise<{ slug: string }> };
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const p = PAGES[slug];
  return p
    ? techMeta({
        title: p.title,
        description: p.description,
        path: `/tech/about/${slug}`,
        index: !p.legal,
      })
    : {};
}
export default async function AboutPage({ params }: Props) {
  const p = PAGES[(await params).slug];
  if (!p) notFound();
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Tech", href: "/tech" }, { label: p.title }]}
      />
      <article className="tc-prose tc-policy">
        <h1>{p.title}</h1>
        <p className="tc-lead">{p.description}</p>
        {p.legal && (
          <Callout title="Draft for legal review" tone="warning">
            This page describes how Tech works today. A lawyer must review it
            before launch.
          </Callout>
        )}
        {p.body()}
      </article>
    </>
  );
}
