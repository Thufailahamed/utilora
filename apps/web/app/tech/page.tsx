import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import {
  inline,
  releaseText,
  TECH_CATEGORIES,
  techCategory,
} from "@utilora/tech-engine";
import { TECH_TOOLS } from "@utilora/calculator-engine/tech";
import { AdSlot } from "@/components/ads/ad-slot";
import { DesignSky } from "@/components/design/home-motion";
import { WeightText } from "@/components/home/weight-text";
import { JsonLd } from "@/components/seo/json-ld";
import { ResultBars } from "@/components/tech/bars";
import { Picture } from "@/components/tech/card";
import { Photo, Thumb } from "@/components/tech/look";
import { RecentProducts } from "@/components/tech/recent";
import { TechSearch } from "@/components/tech/search-box";
import { absoluteUrl } from "@/lib/seo";
import {
  benchmarks,
  homeData,
  models,
  productsBySlug,
  summary,
} from "@/lib/tech/data";
import { TERMS } from "@/lib/tech/glossary";
import { GUIDES } from "@/lib/tech/guides";
import { coversOf, photosOf } from "@/lib/tech/examples";
import { productPath, rowOf, toneOf } from "@/lib/tech/links";
import { pairs } from "@/lib/tech/pairs";
import { HOME_PARTS, techSettings } from "@/lib/tech/remote";
import { listJsonLd, techMeta } from "@/lib/tech/seo";
import "../design/design.css";
import "../design/home.css";
import "./home.css";

const TITLE = "Tech: compare electronics by their real specifications";
const TEXT =
  "Search phones, laptops, PC parts, screens and cameras. Compare up to six products, plan a PC and see the source of every value.";
export const metadata = techMeta({
  title: TITLE,
  description: TEXT,
  path: "/tech",
});
export const dynamic = "force-dynamic";

const TILES = ["gpus", "smartphones", "laptops", "cpus", "monitors", "cameras"];
const LATEST = ["smartphones", "laptops", "gpus", "cpus"];
/** Photos around the headline. Each one opens its category. */
const FLOATS: {
  c: string;
  style: Record<string, string>;
  depth: number;
}[] = [
  {
    c: "gpus",
    style: {
      left: "0",
      top: "8%",
      "--w": "206px",
      "--h": "148px",
      "--turn": "-8deg",
    },
    depth: 46,
  },
  {
    c: "case-fans",
    style: { left: "14.5%", top: "1%", "--w": "112px", "--turn": "10deg" },
    depth: 84,
  },
  {
    c: "keyboards",
    style: {
      left: "3%",
      top: "46%",
      "--w": "172px",
      "--h": "124px",
      "--turn": "7deg",
    },
    depth: 66,
  },
  {
    c: "headphones",
    style: { left: "0", top: "77%", "--w": "128px", "--turn": "-6deg" },
    depth: 34,
  },
  {
    c: "motherboards",
    style: {
      right: "1%",
      top: "6%",
      "--w": "180px",
      "--h": "140px",
      "--turn": "8deg",
    },
    depth: 52,
  },
  {
    c: "smartphones",
    style: {
      right: "14.5%",
      top: "2%",
      "--w": "112px",
      "--h": "132px",
      "--turn": "-9deg",
    },
    depth: 88,
  },
  {
    c: "monitors",
    style: {
      right: "2%",
      top: "46%",
      "--w": "172px",
      "--h": "128px",
      "--turn": "-7deg",
    },
    depth: 72,
  },
  {
    c: "lenses",
    style: {
      right: "0",
      top: "76%",
      "--w": "166px",
      "--h": "116px",
      "--turn": "6deg",
    },
    depth: 38,
  },
];
const Head = ({
  id,
  title,
  href,
  link,
}: {
  id: string;
  title: string;
  href: string;
  link: string;
}) => (
  <div className="grad-head">
    <h2 id={id}>{title}</h2>
    <Link href={href}>{link}</Link>
  </div>
);

export default async function TechHome() {
  const [data, bench, settings, duelists] = await Promise.all([
    homeData(),
    benchmarks(),
    techSettings(),
    productsBySlug(
      pairs
        .filter((_, i) => [0, 1, 5, 6, 10, 14].includes(i))
        .flatMap((p) => [p.a, p.b]),
    ),
  ]);
  const byslug = new Map(duelists.map((p) => [p.slug, p]));
  const top = bench.gpu.filter((r) => r.s).slice(0, 8);
  const rest = TECH_CATEGORIES.filter((c) => !TILES.includes(c.slug));
  const parts: Record<string, ReactNode> = {
    categories: (
      <>
        <ul className="tc-kinds">
          {[...TILES.map((t) => techCategory(t)!), ...rest].map((c, i) => {
            const [photo] = photosOf(c.slug, 1);
            return (
              <li
                key={c.slug}
                className={i < TILES.length ? "is-big" : undefined}
                style={{ "--tone": toneOf(c) } as CSSProperties}
              >
                <Link href={`/tech/${c.slug}`} prefetch={false}>
                  {photo && <Photo photo={photo} />}
                  <span>
                    <strong>{c.name}</strong>
                    {i < TILES.length && <span>{c.blurb}</span>}
                    <small>
                      {summary.categories[c.slug]!.count.toLocaleString("en")}{" "}
                      products
                    </small>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="tc-small" style={{ marginTop: 14 }}>
          Photos from Wikimedia Commons.{" "}
          <Link href="/tech/about/photos">See who took them</Link>
        </p>
      </>
    ),
    latest: (
      <section className="tc-section" aria-labelledby="latest">
        <Head
          id="latest"
          title="Newest in the catalogue"
          href="/tech/smartphones?sort=new"
          link="All new phones"
        />
        <div className="tc-latest">
          {LATEST.map((slug) => {
            const c = techCategory(slug)!;
            return (
              <section key={slug} aria-label={`New ${c.name}`}>
                <header>
                  <h3>{c.name}</h3>
                  <Link
                    href={`/tech/${slug}?sort=new`}
                    aria-label={`All new ${inline(c.name)}`}
                  >
                    All
                  </Link>
                </header>
                <ul>
                  {data.newest[slug]!.slice(0, 5).map((r) => (
                    <li key={r.s}>
                      <Link href={productPath(r.s)} prefetch={false}>
                        <span className="tc-pic">
                          <Picture row={r} category={slug} />
                        </span>
                        <strong>{r.n}</strong>
                        <small>{releaseText(r.d, r.y)}</small>
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
        <p className="tc-note">
          Where we have no photo of a new product, the picture shows a similar
          model or another product of the same kind.
        </p>
      </section>
    ),
    compare: (
      <section className="tc-section" aria-labelledby="duels">
        <Head
          id="duels"
          title="Start with a comparison"
          href="/tech/compare"
          link="Choose your own"
        />
        <ul className="tc-duels">
          {pairs
            .filter((p) => byslug.has(p.a) && byslug.has(p.b))
            .slice(0, 6)
            .map((p) => {
              const [a, b] = [byslug.get(p.a)!, byslug.get(p.b)!];
              const side = (x: typeof a) => (
                <span>
                  <span className="tc-pic" aria-hidden="true">
                    <Picture row={rowOf(x)} category={p.category} />
                  </span>
                  {x.name.replace(
                    /^(NVIDIA GeForce|AMD Radeon|AMD|Intel|Samsung) /,
                    "",
                  )}
                </span>
              );
              return (
                <li key={p.href}>
                  <Link href={p.href} prefetch={false}>
                    {side(a)}
                    <i>vs</i>
                    {side(b)}
                  </Link>
                </li>
              );
            })}
        </ul>
      </section>
    ),
    benchmarks: (
      <section className="tc-section tc-feature is-ink" aria-labelledby="bench">
        <div>
          <h2 id="bench">Measured, not promised</h2>
          <p className="tc-lead">
            {summary.benchmarks.runs.toLocaleString("en")} rendering runs that
            owners submitted to Blender, reduced to one median for each chip.
            The thin line shows how far the runs spread.
          </p>
          <div className="tc-actions">
            <Link className="grad-cta" href="/tech/benchmarks/gpu">
              Graphics results
            </Link>
            <Link className="tc-action" href="/tech/benchmarks/cpu">
              Processor results
            </Link>
          </div>
        </div>
        <ResultBars results={top} />
      </section>
    ),
    builder: (
      <section className="tc-section tc-feature" aria-labelledby="builder">
        <div>
          <h2 id="builder">Plan a PC that fits together</h2>
          <p className="tc-lead">
            Pick parts and see sockets, clearances, power and plugs checked as
            you go. When a record lacks a value, we say so instead of guessing.
          </p>
          <div className="tc-actions">
            <Link className="grad-cta" href="/tech/pc-builder">
              Open the builder
            </Link>
            <Link className="tc-action" href="/tech/compatibility">
              Check two parts
            </Link>
          </div>
        </div>
        <div className="tc-parts" aria-hidden="true">
          {[
            "cases",
            "gpus",
            "motherboards",
            "cpus",
            "power-supplies",
            "ram",
          ].map((c) => (
            <span key={c} className="tc-pic">
              {coversOf(c).map((p) => (
                <Photo key={p.id} photo={p} />
              ))}
            </span>
          ))}
        </div>
      </section>
    ),
    ai: (
      <section className="tc-section" aria-labelledby="ai">
        <Head
          id="ai"
          title="Run AI models at home"
          href="/tech/ai-models"
          link={`All ${models.total} models`}
        />
        <ul className="tc-rows tc-three">
          {[
            [
              "/tech/ai-hardware",
              "Which models fit my PC?",
              "Enter video memory and main memory, and see what runs and at which precision",
            ],
            [
              "/tech/tools/llm-vram-calculator",
              "LLM memory calculator",
              "Weights, conversation cache and working space, with the formula",
            ],
            [
              "/tech/tools/ai-cost-calculator",
              "Own or rent",
              "Cost per million tokens on your own card against an hourly rate",
            ],
          ].map(([href, name, text]) => (
            <li key={href}>
              <Link href={href!}>
                <strong>{name}</strong>
                <span>{text}</span>
              </Link>
            </li>
          ))}
        </ul>
      </section>
    ),
    tools: (
      <section className="tc-section" aria-labelledby="tools">
        <Head
          id="tools"
          title="Calculators"
          href="/tech/tools"
          link="All calculators"
        />
        <ul className="tc-chips">
          {[
            "psu-calculator",
            "pixel-density",
            "viewing-distance",
            "raid-capacity",
            "download-time",
            "depth-of-field",
            "ups-runtime",
            "charging-time",
            "network-band-check",
            "pc-running-cost",
          ].map((slug) => (
            <li key={slug}>
              <Link href={`/tech/tools/${slug}`}>
                {TECH_TOOLS.find((t) => t.slug === slug)!.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    ),
    guides: (
      <section className="tc-section" aria-labelledby="guides">
        <Head
          id="guides"
          title="Buying guides"
          href="/tech/guides"
          link={`All ${GUIDES.length} guides`}
        />
        <ul className="tc-rows tc-two">
          {GUIDES.filter((_, i) => i % 4 === 0)
            .slice(0, 6)
            .map((g, i) => (
              <li key={g.slug}>
                <Link href={`/tech/guides/${g.slug}`}>
                  <Thumb category={g.category} nth={i} />
                  <strong>{g.title}</strong>
                  <span>{g.description}</span>
                </Link>
              </li>
            ))}
        </ul>
      </section>
    ),
    recent: <RecentProducts />,
    glossary: (
      <section className="tc-section" aria-labelledby="terms">
        <Head
          id="terms"
          title="What does that mean?"
          href="/tech/glossary"
          link={`All ${TERMS.length} terms`}
        />
        <ul className="tc-chips">
          {[
            "vram",
            "tdp",
            "nvme",
            "refresh-rate",
            "cas-latency",
            "oled",
            "crop-factor",
            "watt-hour",
            "pcie",
            "80-plus",
            "hdr",
            "wifi-6",
          ].map((id) => (
            <li key={id}>
              <Link href={`/tech/glossary/${id}`}>
                {TERMS.find((t) => t.id === id)!.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    ),
    newsletter: (
      <section className="tc-section tc-mail" aria-labelledby="mail">
        <h2 id="mail">Price drops by email</h2>
        <p>
          Tech price drops go out with the ZappyKit Deals newsletter, once shops
          share their prices with us.
        </p>
        <Link className="grad-cta" href="/deals/newsletter">
          Open the newsletter
        </Link>
      </section>
    ),
  };
  const order = settings?.home?.length ? settings.home : HOME_PARTS;
  return (
    <div className="dsn dsn-home tc-home">
      <JsonLd
        data={listJsonLd(
          TITLE,
          TECH_CATEGORIES.map((c) => ({
            name: c.name,
            url: absoluteUrl(`/tech/${c.slug}`),
          })),
        )}
      />
      <header className="dsn-hero">
        <h1>
          <WeightText rest={540}>Know the hardware</WeightText>{" "}
          <WeightText rest={540}>before you buy</WeightText>
        </h1>
        <p>
          {summary.total.toLocaleString("en")} products from{" "}
          {TECH_CATEGORIES.length} categories, with the source of every value.
        </p>
        <TechSearch big />
        {FLOATS.map((f, i) => {
          const [photo] = photosOf(f.c, 1);
          const name = techCategory(f.c)!.name;
          return (
            photo && (
              <span
                key={f.c}
                className="dsn-float"
                data-depth={f.depth}
                style={{ ...f.style, "--i": i } as CSSProperties}
              >
                <Link
                  href={`/tech/${f.c}`}
                  prefetch={false}
                  aria-label={name}
                  title={name}
                >
                  <Photo photo={photo} eager />
                </Link>
              </span>
            )
          );
        })}
      </header>
      <DesignSky />
      {order.map((k) => parts[k] && <div key={k}>{parts[k]}</div>)}
      <AdSlot placement="category_infeed" pageType="directory" />
    </div>
  );
}
