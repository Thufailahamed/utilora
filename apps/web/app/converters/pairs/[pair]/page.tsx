import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import type { CSSProperties } from "react";
import { getTool, getCategory } from "@utilora/tool-registry";
import {
  capabilityUi,
  getCapability,
} from "@utilora/calculator-engine/conversion";
import { Breadcrumbs, SectionHeading } from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { ConverterWorkspace } from "@/components/tool/converter-workspace";
import { getToolUi } from "@/lib/tool-ui";
import type { ClientTool } from "@/lib/client-tool";
import { JsonLd } from "@/components/seo/json-ld";
import { breadcrumbJsonLd, OG_IMAGE } from "@/lib/seo";
import { CONVERTER_PAIRS as PAIRS } from "@/lib/converter-pairs";

function pairBySlug(slug: string) {
  return PAIRS.find((pair) => pair.slug === slug);
}

export const dynamicParams = false;

export function generateStaticParams() {
  return PAIRS.map((pair) => ({ pair: pair.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ pair: string }>;
}): Promise<Metadata> {
  const { pair: slug } = await params;
  const pair = pairBySlug(slug);
  if (!pair) return {};
  const path = `/converters/pairs/${pair.slug}`;
  return {
    title: pair.title,
    description: pair.description,
    alternates: { canonical: path },
    openGraph: {
      title: `${pair.title} | ZappyKit`,
      description: pair.description,
      url: path,
      type: "website",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `${pair.title} | ZappyKit`,
      description: pair.description,
      images: [OG_IMAGE.url],
    },
    robots: { index: true, follow: true },
  };
}

export default async function ConverterPairPage({
  params,
}: {
  params: Promise<{ pair: string }>;
}) {
  const { pair: slug } = await params;
  const pair = pairBySlug(slug);
  if (!pair) notFound();
  const capability = capabilityUi(getCapability(pair.capability));
  const capabilityTool = getTool(
    pair.capability.startsWith("g_")
      ? "cooking_converter"
      : pair.capability.startsWith("f_")
        ? "digital_converter"
        : "unit_converter",
  );
  if (!capabilityTool) notFound();
  const config = getToolUi(capabilityTool.id);
  if (!config?.converter) notFound();
  const category = getCategory("converters");
  if (!category) notFound();
  const example = {
    ...(capabilityTool.example as Record<string, unknown>),
    capability: pair.capability,
    from: pair.from,
    to: pair.to,
    ...(pair.context ? { context: pair.context } : {}),
  };
  const clientTool = JSON.parse(
    JSON.stringify({
      id: capabilityTool.id,
      name: capabilityTool.name,
      slug: capabilityTool.slug,
      category: capabilityTool.category,
      fields: capabilityTool.fields,
      example,
      processing: capabilityTool.processing,
      timeoutMs: capabilityTool.timeoutMs,
      version: capabilityTool.version,
    }),
  ) as ClientTool;
  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Converters", href: "/converters" },
    { label: pair.title },
  ];
  return (
    <div
      className="content-page tool-page"
      style={{ "--tone": category.color } as CSSProperties}
    >
      <JsonLd data={breadcrumbJsonLd(breadcrumbItems)} />
      <Breadcrumbs items={breadcrumbItems} />
      <header className="tool-page-header">
        <div className="tool-page-identity">
          <div>
            <p className="eyebrow">Conversion pair</p>
            <h1>{pair.title}</h1>
            <p>{pair.description}</p>
          </div>
        </div>
      </header>
      <ConverterWorkspace tool={clientTool} config={config} />

      <section className="support-grid" style={{ marginTop: 32 }}>
        <div className="panel panel-flat">
          <p className="eyebrow">Formula</p>
          <h2 style={{ marginTop: 6, fontSize: 24 }}>
            How this conversion works
          </h2>
          <p style={{ marginTop: 12 }}>{capability.formula}</p>
          <ul
            className="check-list"
            style={{ gridTemplateColumns: "1fr", marginTop: 14 }}
          >
            {capability.assumptions.map((assumption) => (
              <li key={assumption}>{assumption}</li>
            ))}
            <li>
              Swap the units to convert in the other direction; it is the same
              converter, not a separate page.
            </li>
          </ul>
        </div>
        <div className="panel panel-flat">
          <p className="eyebrow">Related</p>
          <h2 style={{ marginTop: 6, fontSize: 24 }}>More conversion pairs</h2>
          <div
            className="row"
            style={{ flexWrap: "wrap", gap: 8, marginTop: 14 }}
          >
            {PAIRS.filter((item) => item.slug !== pair.slug)
              .slice(0, 6)
              .map((item) => (
                <Link
                  key={item.slug}
                  href={`/converters/pairs/${item.slug}`}
                  className="chip"
                >
                  {item.title.replace(/ converter$/, "")}
                </Link>
              ))}
          </div>
          <Link
            href="/converters"
            className="button button-ghost button-small"
            style={{ marginTop: 14 }}
          >
            All converters
          </Link>
        </div>
      </section>
      <div style={{ marginTop: 28 }}>
        <SectionHeading
          eyebrow="Precision"
          title="Factors, not guesses"
          description="The conversion registry stores exact rational factors where the definition is exact, and labels approximate or context-dependent values."
        />
      </div>
      <AdSlot
        placement="tool_below_result"
        pageType="converter"
        categoryId="converters"
        contentLength={1200}
      />
    </div>
  );
}
