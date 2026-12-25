import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Badge, Breadcrumbs } from "@/components/ui/primitives";
import { ContentSections } from "@/components/developer/doc-page";
import { JsonLd } from "@/components/seo/json-ld";
import { articleJsonLd, breadcrumbJsonLd, OG_IMAGE } from "@/lib/seo";
import { blogPosts } from "@/lib/site-content";
import { AdSlot } from "@/components/ads/ad-slot";

export const dynamicParams = false;

export function generateStaticParams() {
  return blogPosts.map((post) => ({ slug: post.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = blogPosts.find((item) => item.slug === slug);
  if (!post) return {};
  return {
    title: post.title,
    description: post.excerpt,
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: "article",
      title: post.title,
      description: post.excerpt,
      url: `/blog/${post.slug}`,
      publishedTime: post.date,
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: post.title,
      description: post.excerpt,
      images: [OG_IMAGE.url],
    },
  };
}

export default async function BlogPostPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = blogPosts.find((item) => item.slug === slug);
  if (!post) notFound();
  const others = blogPosts.filter((item) => item.slug !== slug).slice(0, 2);
  const breadcrumbItems = [
    { label: "Home", href: "/" },
    { label: "Blog", href: "/blog" },
    { label: post.title },
  ];
  const contentLength = [
    post.excerpt,
    ...post.sections.flatMap((section) => [
      section.title,
      ...(section.paragraphs ?? []),
      ...(section.bullets ?? []),
    ]),
  ].join(" ").length;
  const firstSection = post.sections.slice(0, 1);
  const remainingSections = post.sections.slice(1);

  return (
    <div className="content-page">
      <JsonLd
        data={[
          breadcrumbJsonLd(breadcrumbItems),
          articleJsonLd({
            title: post.title,
            description: post.excerpt,
            path: `/blog/${post.slug}`,
            datePublished: post.date,
            section: post.tag,
          }),
        ]}
      />
      <Breadcrumbs items={breadcrumbItems} />
      <article className="content-narrow article-body">
        <div className="row">
          <Badge tone="neutral">{post.tag}</Badge>
          <span className="muted small">
            {post.dateLabel} · {post.readingTime}
          </span>
        </div>
        <h1 style={{ marginTop: 12 }}>{post.title}</h1>
        <p className="page-intro">{post.excerpt}</p>
        <div style={{ marginTop: 22 }}>
          <ContentSections sections={firstSection} />
          {remainingSections.length > 0 && (
            <AdSlot
              placement="article_incontent"
              pageType="article"
              contentLength={contentLength}
            />
          )}
          <ContentSections sections={remainingSections} />
        </div>
        <div
          className="row"
          style={{
            marginTop: 26,
            paddingTop: 18,
            borderTop: "1px solid var(--line)",
          }}
        >
          <Link href="/blog" className="button button-secondary">
            <ArrowLeft size={15} aria-hidden="true" />
            All articles
          </Link>
          <Link href="/tools" className="button button-ghost">
            Explore tools
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        </div>
      </article>
      <div className="content-narrow">
        <AdSlot
          placement="article_end"
          pageType="article"
          contentLength={contentLength}
        />
      </div>
      {others.length > 0 && (
        <section
          className="section content-narrow"
          aria-labelledby="more-posts-heading"
        >
          <h2
            id="more-posts-heading"
            style={{ fontSize: 24, marginBottom: 12 }}
          >
            More from the journal
          </h2>
          <div className="collections-grid">
            {others.map((item) => (
              <Link
                href={`/blog/${item.slug}`}
                className="blog-card"
                key={item.slug}
              >
                <Badge tone="neutral">{item.tag}</Badge>
                <h3 style={{ fontSize: 18 }}>{item.title}</h3>
                <p>{item.excerpt}</p>
                <div className="blog-card-meta">
                  <span>{item.dateLabel}</span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
