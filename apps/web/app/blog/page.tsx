import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import {
  Badge,
  Breadcrumbs,
  Callout,
  PageHeader,
} from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { blogPosts } from "@/lib/site-content";

export const metadata: Metadata = {
  title: "Blog",
  description:
    "Product, privacy and engineering notes from the ZappyKit team about building a unified utility ecosystem.",
  alternates: { canonical: "/blog" },
};

export default function BlogPage() {
  return (
    <div className="content-page">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Blog" }]} />
      <PageHeader
        eyebrow="ZappyKit journal"
        title="Notes on building a calmer toolkit."
        description="Product decisions, privacy choices and engineering notes from the repository. Every article describes work that actually exists in this codebase."
      />
      <div className="blog-grid">
        {blogPosts.map((post) => (
          <Link
            href={`/blog/${post.slug}`}
            className="blog-card"
            key={post.slug}
          >
            <div className="row">
              <Badge tone="neutral">{post.tag}</Badge>
              <span className="muted small">{post.readingTime}</span>
            </div>
            <h2>{post.title}</h2>
            <p>{post.excerpt}</p>
            <div className="blog-card-meta">
              <span>{post.dateLabel}</span>
              <span
                style={{
                  marginLeft: "auto",
                  color: "var(--text)",
                  fontWeight: 560,
                }}
              >
                Read article{" "}
                <ArrowUpRight size={14} style={{ display: "inline" }} />
              </span>
            </div>
          </Link>
        ))}
      </div>
      <div style={{ marginTop: 24 }}>
        <Callout title="No invented announcements" tone="neutral">
          This blog does not contain fake customer stories, funding
          announcements, partnership claims or product statistics. When those
          exist and are approved for publication, they can be added here.
        </Callout>
      </div>
      <AdSlot placement="article_end" pageType="blog" contentLength={1200} />
    </div>
  );
}
