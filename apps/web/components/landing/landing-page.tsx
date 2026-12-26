import type { CSSProperties } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowUpRight, CheckCircle2, LockKeyhole } from "lucide-react";
import { toolPageTypeForCategory } from "@utilora/product-infrastructure";
import {
  getCategory,
  getTool,
  registry,
  type RegisteredTool,
} from "@utilora/tool-registry";
import {
  Callout,
  Breadcrumbs,
  SectionHeading,
} from "@/components/ui/primitives";
import { JsonLd } from "@/components/seo/json-ld";
import { AdSlot } from "@/components/ads/ad-slot";
import { ToolCard } from "@/components/cards";
import { ToolWorkbench } from "@/components/tool/workbench";
import { GeneratorWorkspace } from "@/components/tool/generator-workspace";
import { ToolSignals } from "@/components/tool/tool-signals";
import { getToolUi } from "@/lib/tool-ui";
import type { ClientTool } from "@/lib/client-tool";
import {
  getLandingPage,
  LANDING_PAGES,
  landingPagePath,
} from "@/lib/landing-pages";
import { getToolIcon } from "@/lib/tool-icons";
import { absoluteUrl, breadcrumbJsonLd } from "@/lib/seo";

function landingJsonLd({
  page,
  tool,
  categoryName,
}: {
  page: NonNullable<ReturnType<typeof getLandingPage>>;
  tool: RegisteredTool;
  categoryName: string;
}) {
  const path = landingPagePath(page.slug);
  const url = absoluteUrl(path);
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebApplication",
      name: page.h1,
      description: page.description,
      url,
      applicationCategory: `${categoryName} tool`,
      applicationSubCategory: "Utility",
      operatingSystem: "Any (web browser)",
      browserRequirements: "Requires JavaScript. Runs locally in the browser.",
      isAccessibleForFree: true,
      softwareVersion: tool.version,
      publisher: {
        "@type": "Organization",
        name: "ZappyKit",
        url: absoluteUrl("/"),
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "FAQPage",
      mainEntity: page.faqs.map((faq) => ({
        "@type": "Question",
        name: faq.q,
        acceptedAnswer: { "@type": "Answer", text: faq.a },
      })),
    },
  ];
}

export function LandingPage({ slug }: { slug: string }) {
  const page = getLandingPage(slug);
  if (!page) notFound();
  const tool = getTool(page.toolId);
  const category = tool ? getCategory(tool.category) : undefined;
  const baseConfig = tool ? getToolUi(tool.id) : undefined;
  if (!tool || !category || !baseConfig) notFound();

  const Icon = getToolIcon(tool.id);
  const mergedExample = {
    ...(tool.example as Record<string, unknown>),
    ...(page.preset ?? {}),
    ...(page.generator
      ? {
          capability: page.generator.capabilityId,
          ...(page.generator.initialInputs ?? {}),
        }
      : {}),
  };
  const clientTool = JSON.parse(
    JSON.stringify({
      id: tool.id,
      name: tool.name,
      slug: tool.slug,
      category: tool.category,
      fields: tool.fields,
      example: mergedExample,
      processing: tool.processing,
      timeoutMs: tool.timeoutMs,
      version: tool.version,
    }),
  ) as ClientTool;
  const config = {
    ...baseConfig,
    examples: [
      {
        label: page.h1,
        inputs: mergedExample,
      },
      ...baseConfig.examples.filter(
        (example) =>
          JSON.stringify(example.inputs) !== JSON.stringify(mergedExample),
      ),
    ],
  };
  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: category.name, href: `/${category.slug}` },
    { label: page.h1 },
  ];
  const relatedTools = page.relatedToolIds
    .map((id) => registry.find((item) => item.id === id))
    .filter((item): item is RegisteredTool => Boolean(item))
    .slice(0, 4);
  const relatedLandings = page.relatedSlugs
    .map((itemSlug) => LANDING_PAGES.find((item) => item.slug === itemSlug))
    .filter((item): item is NonNullable<typeof item> => Boolean(item));
  const faqText = page.faqs.flatMap((faq) => [faq.q, faq.a]);
  const contentLength = [
    page.lede,
    ...page.steps,
    ...page.useCases.flatMap((useCase) => [useCase.title, useCase.body]),
    ...page.details,
    ...faqText,
  ]
    .join(" ")
    .trim().length;
  const adPageType = toolPageTypeForCategory(tool.category);
  const canonicalToolPath = `/${tool.category}/${tool.slug}`;

  return (
    <div
      className="content-page tool-page landing-page"
      style={{ "--tone": category.color } as CSSProperties}
    >
      <JsonLd
        data={[
          breadcrumbJsonLd(breadcrumbItems),
          ...landingJsonLd({ page, tool, categoryName: category.name }),
        ]}
      />
      <Breadcrumbs items={breadcrumbItems} />
      <ToolSignals toolId={tool.id} categoryId={tool.category} />

      <header className="tool-page-header">
        <div className="tool-page-identity">
          <span className="tool-icon" aria-hidden="true">
            <Icon size={28} />
          </span>
          <div>
            <p className="eyebrow">{page.eyebrow}</p>
            <h1>{page.h1}</h1>
            <p>{page.lede}</p>
          </div>
        </div>
      </header>

      {page.generator ? (
        <GeneratorWorkspace
          tool={clientTool}
          config={config}
          initialCapabilityId={page.generator.capabilityId}
          initialInputs={page.generator.initialInputs}
        />
      ) : (
        <ToolWorkbench tool={clientTool} config={config} />
      )}

      <div className="tool-supporting">
        <Callout title="Private by default" tone="accent">
          <span
            style={{ display: "inline-flex", alignItems: "center", gap: 8 }}
          >
            <LockKeyhole size={16} aria-hidden="true" /> {page.privacy}
          </span>
        </Callout>

        <section className="support-grid" aria-label="How it works">
          <div className="panel panel-flat">
            <p className="eyebrow">Step by step</p>
            <h2 style={{ marginTop: 6, fontSize: 24 }}>
              How to {page.h1.toLowerCase()}
            </h2>
            <ol className="steps-list" style={{ marginTop: 16 }}>
              {page.steps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>
          <div className="panel panel-flat">
            <p className="eyebrow">Good to know</p>
            <h2 style={{ marginTop: 6, fontSize: 24 }}>{page.detailsTitle}</h2>
            <ul
              className="check-list"
              style={{ gridTemplateColumns: "1fr", marginTop: 14 }}
            >
              {page.details.map((detail) => (
                <li key={detail}>{detail}</li>
              ))}
            </ul>
          </div>
        </section>

        <section aria-labelledby="landing-use-cases">
          <SectionHeading
            id="landing-use-cases"
            eyebrow="Practical uses"
            title="When this is useful"
          />
          <div className="support-grid">
            {page.useCases.map((useCase) => (
              <div key={useCase.title} className="panel panel-flat">
                <h3 style={{ fontSize: 18, display: "flex", gap: 8 }}>
                  <CheckCircle2
                    size={18}
                    aria-hidden="true"
                    style={{ flexShrink: 0, marginTop: 3 }}
                  />
                  {useCase.title}
                </h3>
                <p className="muted" style={{ marginTop: 8 }}>
                  {useCase.body}
                </p>
              </div>
            ))}
          </div>
        </section>

        <section className="panel panel-flat" aria-label="Tool page link">
          <p className="eyebrow">Full tool page</p>
          <h2 style={{ marginTop: 6, fontSize: 22 }}>
            Need all options, the API contract or MCP tool schema?
          </h2>
          <p className="muted" style={{ marginTop: 8 }}>
            This page uses the same canonical{" "}
            <Link href={canonicalToolPath}>{tool.name}</Link> engine. The full
            tool page lists every field, limitations, developer contract and
            related tools.
          </p>
          <div className="row" style={{ marginTop: 14, flexWrap: "wrap" }}>
            <Link
              href={canonicalToolPath}
              className="button button-secondary landing-open-tool"
            >
              Open {tool.name} <ArrowUpRight size={16} aria-hidden="true" />
            </Link>
            <Link href={`/${category.slug}`} className="button button-ghost">
              All {category.name} tools
            </Link>
          </div>
        </section>

        <section aria-labelledby="landing-faq">
          <SectionHeading
            id="landing-faq"
            eyebrow="Questions"
            title={`${page.h1} FAQ`}
          />
          <div className="faq-list">
            {page.faqs.map((faq) => (
              <details key={faq.q}>
                <summary>{faq.q}</summary>
                <p>{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        <AdSlot
          placement="tool_related_content"
          pageType={adPageType}
          categoryId={tool.category}
          contentLength={contentLength}
        />

        {relatedLandings.length > 0 && (
          <section aria-labelledby="landing-related">
            <SectionHeading
              id="landing-related"
              eyebrow="Related guide"
              title="Related tools and guides"
            />
            <div className="row" style={{ flexWrap: "wrap", gap: 8 }}>
              {relatedLandings.map((item) => (
                <Link
                  key={item.slug}
                  href={landingPagePath(item.slug)}
                  className="chip"
                >
                  {item.h1}
                </Link>
              ))}
            </div>
          </section>
        )}

        {relatedTools.length > 0 && (
          <section aria-labelledby="landing-related-tools">
            <SectionHeading
              id="landing-related-tools"
              eyebrow="Keep going"
              title="Related tools"
              action={
                <Link
                  href={`/${category.slug}`}
                  className="button button-ghost button-small"
                >
                  All {category.name} tools
                </Link>
              }
            />
            <div className="tool-grid">
              {relatedTools.map((item) => (
                <ToolCard key={item.id} tool={item} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
