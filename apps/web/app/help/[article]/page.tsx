import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Breadcrumbs, Badge } from "@/components/ui/primitives";
import { ContentSections } from "@/components/developer/doc-page";
import { JsonLd } from "@/components/seo/json-ld";
import { articleJsonLd, breadcrumbJsonLd, OG_IMAGE } from "@/lib/seo";
import { helpArticles } from "@/lib/site-content";
import { AdSlot } from "@/components/ads/ad-slot";

export const dynamicParams = false;

export function generateStaticParams() {
  return helpArticles.map((article) => ({ article: article.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ article: string }>;
}): Promise<Metadata> {
  const { article } = await params;
  const entry = helpArticles.find((item) => item.slug === article);
  if (!entry) return {};
  return {
    title: entry.title,
    description: entry.description,
    alternates: { canonical: `/help/${entry.slug}` },
    openGraph: {
      title: `${entry.title} — ZappyKit Help`,
      description: entry.description,
      url: `/help/${entry.slug}`,
      type: "website",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `${entry.title} — ZappyKit Help`,
      description: entry.description,
      images: [OG_IMAGE.url],
    },
  };
}

export default async function HelpArticlePage({
  params,
}: {
  params: Promise<{ article: string }>;
}) {
  const { article } = await params;
  const entry = helpArticles.find((item) => item.slug === article);
  if (!entry) notFound();
  const index = helpArticles.findIndex((item) => item.slug === article);
  const previous = index > 0 ? helpArticles[index - 1] : null;
  const next = index < helpArticles.length - 1 ? helpArticles[index + 1] : null;
  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Help", href: "/help" },
    { label: entry.title },
  ];
  const contentLength = [
    entry.description,
    ...entry.sections.flatMap((section) => [
      section.title,
      ...(section.paragraphs ?? []),
      ...(section.bullets ?? []),
    ]),
  ].join(" ").length;
  const firstSection = entry.sections.slice(0, 1);
  const remainingSections = entry.sections.slice(1);

  return (
    <div className="content-page">
      <JsonLd
        data={[
          breadcrumbJsonLd(breadcrumbItems),
          articleJsonLd({
            title: entry.title,
            description: entry.description,
            path: `/help/${entry.slug}`,
            datePublished: entry.updated,
            section: entry.category,
          }),
        ]}
      />
      <Breadcrumbs items={breadcrumbItems} />
      <div className="help-layout">
        <nav className="help-article-list" aria-label="Help articles">
          <p className="eyebrow" style={{ padding: "4px 10px 8px" }}>
            Help articles
          </p>
          {helpArticles.map((item) => (
            <Link
              key={item.slug}
              href={`/help/${item.slug}`}
              aria-current={item.slug === entry.slug ? "page" : undefined}
            >
              {item.title}
            </Link>
          ))}
        </nav>
        <article className="article-body">
          <p className="eyebrow">{entry.category}</p>
          <h1>{entry.title}</h1>
          <p className="page-intro" style={{ marginTop: 12 }}>
            {entry.description}
          </p>
          <div className="article-meta">
            <Badge tone="neutral">Updated {entry.updated}</Badge>
            <Badge tone="outline">Help article</Badge>
          </div>
          <div style={{ marginTop: 22 }}>
            <ContentSections sections={firstSection} />
            {remainingSections.length > 0 && (
              <AdSlot
                placement="article_incontent"
                pageType="help"
                contentLength={contentLength}
              />
            )}
            <ContentSections sections={remainingSections} />
            <AdSlot
              placement="article_end"
              pageType="help"
              contentLength={contentLength}
            />
          </div>
          <nav className="docs-prev-next" aria-label="More help articles">
            {previous ? (
              <Link href={`/help/${previous.slug}`}>
                <span>
                  <ArrowLeft size={12} style={{ display: "inline" }} /> Previous
                </span>
                <strong>{previous.title}</strong>
              </Link>
            ) : (
              <Link href="/help">
                <span>Back</span>
                <strong>Help centre</strong>
              </Link>
            )}
            {next ? (
              <Link href={`/help/${next.slug}`}>
                <span>
                  Next <ArrowRight size={12} style={{ display: "inline" }} />
                </span>
                <strong>{next.title}</strong>
              </Link>
            ) : (
              <Link href="/faq">
                <span>More answers</span>
                <strong>Read the FAQ</strong>
              </Link>
            )}
          </nav>
        </article>
      </div>
    </div>
  );
}
