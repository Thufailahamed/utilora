import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BookOpen } from "lucide-react";
import { Breadcrumbs, Callout, PageHeader } from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { helpArticles } from "@/lib/site-content";

export const metadata: Metadata = {
  title: "Help centre",
  description:
    "Guides for using ZappyKit: getting started, search, favorites, local workspace, offline tools, privacy, API and MCP.",
  alternates: { canonical: "/help" },
};

export default function HelpPage() {
  const categories = [
    ...new Set(helpArticles.map((article) => article.category)),
  ];
  return (
    <div className="content-page">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "Help" }]} />
      <PageHeader
        eyebrow="Help centre"
        title="How can we help you use ZappyKit?"
        description="Short, accurate guides based on the current product. For developer specifics, the developer portal and Agent Hub go deeper."
        actions={
          <>
            <Link href="/faq" className="button button-secondary">
              Read the FAQ
            </Link>
            <Link href="/feedback" className="button button-primary">
              Send feedback
            </Link>
          </>
        }
      />
      <div className="stack-lg">
        {categories.map((category) => (
          <section key={category} aria-labelledby={`help-${category}`}>
            <p className="eyebrow" style={{ marginBottom: 8 }}>
              {category}
            </p>
            <h2
              id={`help-${category}`}
              style={{ fontSize: 24, marginBottom: 12 }}
            >
              {category}
            </h2>
            <div
              className="docs-overview-grid"
              style={{
                marginTop: 0,
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              }}
            >
              {helpArticles
                .filter((article) => article.category === category)
                .map((article) => (
                  <Link
                    key={article.slug}
                    href={`/help/${article.slug}`}
                    className="docs-card"
                  >
                    <span className="docs-card-icon" aria-hidden="true">
                      <BookOpen size={18} />
                    </span>
                    <h3>{article.title}</h3>
                    <p>{article.description}</p>
                    <span className="docs-card-link">
                      Read article <ArrowUpRight size={14} aria-hidden="true" />
                    </span>
                  </Link>
                ))}
            </div>
          </section>
        ))}
      </div>
      <div style={{ marginTop: 24 }}>
        <Callout title="Need developer detail?" tone="neutral">
          API endpoints, MCP setup, SDKs and CLI commands live in the{" "}
          <Link href="/developers" style={{ textDecoration: "underline" }}>
            developer portal
          </Link>
          . For agent setup, open the{" "}
          <Link href="/agents" style={{ textDecoration: "underline" }}>
            Agent Hub
          </Link>
          .
        </Callout>
      </div>
      <AdSlot placement="article_end" pageType="docs" contentLength={1200} />
    </div>
  );
}
