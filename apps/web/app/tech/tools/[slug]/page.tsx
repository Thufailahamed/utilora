import Link from "next/link";
import { notFound } from "next/navigation";
import { TECH_TOOLS, techTool } from "@utilora/calculator-engine/tech";
import {
  inline,
  techCategory,
  type Params,
  type Row,
} from "@utilora/tech-engine";
import { JsonLd } from "@/components/seo/json-ld";
import { Calculator } from "@/components/tech/calculator";
import { ProductGrid } from "@/components/tech/card";
import { Counted } from "@/components/tech/recent";
import {
  AiCost,
  ChipCompare,
  LlmMemory,
  Upgrade,
} from "@/components/tech/tools/data";
import {
  DeviceSize,
  Resolution,
  ScreenSize,
  SensorSize,
} from "@/components/tech/tools/visual";
import { Breadcrumbs } from "@/components/ui/primitives";
import { ShareButton } from "@/components/ui/share-button";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";
import { homeData } from "@/lib/tech/data";
import { GLOSSARY } from "@/lib/tech/glossary";
import { techMeta } from "@/lib/tech/seo";
import { SPECIAL_TOOLS, specialTool } from "@/lib/tech/special-tools";

export const dynamicParams = false;
export const generateStaticParams = () =>
  [...SPECIAL_TOOLS, ...TECH_TOOLS].map((t) => ({ slug: t.slug }));
type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Params>;
};
export async function generateMetadata({ params, searchParams }: Props) {
  const { slug } = await params;
  const t = specialTool(slug) ?? techTool(slug);
  return t
    ? techMeta({
        title: t.name,
        description: t.description,
        path: `/tech/tools/${slug}`,
        index: !Object.keys(await searchParams).length,
      })
    : {};
}
export default async function ToolPage({ params, searchParams }: Props) {
  const { slug } = await params;
  const q = await searchParams;
  const special = specialTool(slug);
  const plain = techTool(slug);
  const t = special ?? plain;
  if (!t) notFound();
  const formula = special
    ? {
        expression: special.formula,
        assumptions: special.assumptions,
        variables: undefined,
        source: undefined,
      }
    : plain!.formula;
  const c = t.category ? techCategory(t.category) : undefined;
  const term = t.term ? GLOSSARY[t.term] : undefined;
  const home = c ? await homeData() : null;
  const products: Row[] = c
    ? (home!.samples[c.slug] ?? home!.newest[c.slug] ?? []).slice(0, 4)
    : [];
  const more = [...SPECIAL_TOOLS, ...TECH_TOOLS]
    .filter((x) => x.group === t.group && x.slug !== slug)
    .slice(0, 8);
  return (
    <>
      <Counted kind="tool" target={slug} />
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { label: "Tech", href: "/tech" },
            { label: "Calculators", href: "/tech/tools" },
            { label: t.name, href: `/tech/tools/${slug}` },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "WebApplication",
            name: t.name,
            description: t.description,
            url: absoluteUrl(`/tech/tools/${slug}`),
            applicationCategory: "UtilitiesApplication",
            operatingSystem: "Any",
            offers: { "@type": "Offer", price: 0, priceCurrency: "USD" },
          },
        ]}
      />
      <Breadcrumbs
        items={[
          { label: "Tech", href: "/tech" },
          { label: "Calculators", href: "/tech/tools" },
          { label: t.name },
        ]}
      />
      <header className="tc-head">
        <h1>{t.name}</h1>
        <p className="tc-lead">{t.description}</p>
      </header>
      <div className="tc-tool">
        {plain && !special && <Calculator slug={slug} />}
        {slug === "llm-vram-calculator" && <LlmMemory q={q} />}
        {slug === "ai-cost-calculator" && <AiCost q={q} />}
        {slug === "device-size-comparison" && <DeviceSize q={q} />}
        {slug === "screen-size-comparison" && <ScreenSize q={q} />}
        {slug === "resolution-comparison" && <Resolution q={q} />}
        {slug === "sensor-size-comparison" && <SensorSize q={q} />}
        {slug === "cpu-comparison" && <ChipCompare q={q} kind="cpu" />}
        {slug === "gpu-comparison" && <ChipCompare q={q} kind="gpu" />}
        {slug === "pc-upgrade" && <Upgrade q={q} />}
        {special && <ShareButton title={t.name} className="tc-action" />}
      </div>
      <section className="tc-section tc-prose" aria-labelledby="how">
        <h2 id="how">How it works</h2>
        <p className="tc-code">{formula.expression}</p>
        {formula.variables && <p>{formula.variables}</p>}
        {formula.assumptions && (
          <ul>
            {formula.assumptions.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        )}
        {formula.source && <p className="tc-small">{formula.source}</p>}
        {term && (
          <p>
            <Link href={`/tech/glossary/${t.term}`}>{term.name}</Link>:{" "}
            {term.short}
          </p>
        )}
      </section>
      {c && products.length > 0 && (
        <section className="tc-section" aria-labelledby="products">
          <div className="grad-head">
            <h2 id="products">{c.name} to check next</h2>
            <Link href={`/tech/${c.slug}`}>All {inline(c.name)}</Link>
          </div>
          <ProductGrid rows={products} category={c.slug} />
        </section>
      )}
      <section className="tc-section" aria-labelledby="more">
        <div className="grad-head">
          <h2 id="more">Related calculators</h2>
          <Link href="/tech/tools">All calculators</Link>
        </div>
        <ul className="tc-chips">
          {more.map((x) => (
            <li key={x.slug}>
              <Link href={`/tech/tools/${x.slug}`} prefetch={false}>
                {x.name}
              </Link>
            </li>
          ))}
        </ul>
      </section>
    </>
  );
}
