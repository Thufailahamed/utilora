import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { AdSlot } from "@/components/ads/ad-slot";
import { Breadcrumbs, Callout, PageHeader } from "@/components/ui/primitives";
import { faqItems } from "@/lib/site-content";

export const metadata: Metadata = {
  title: "Frequently asked questions",
  description:
    "Answers about using ZappyKit tools, local privacy, workspace storage, search, offline behavior, developers and AI agents.",
  alternates: { canonical: "/faq" },
};

export default function FaqPage() {
  const categories = [...new Set(faqItems.map((item) => item.category))];
  return (
    <div className="content-page">
      <Breadcrumbs items={[{ label: "Home", href: "/" }, { label: "FAQ" }]} />
      <PageHeader
        eyebrow="Frequently asked questions"
        title="Straight answers about how ZappyKit works."
        description="These answers describe the current implementation, including what is not configured yet. If something is not available, it is labelled that way."
        actions={
          <Link href="/help" className="button button-secondary">
            Help centre
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        }
      />
      <div className="stack-lg">
        {categories.map((category) => (
          <section key={category} aria-labelledby={`faq-${category}`}>
            <p className="eyebrow" style={{ marginBottom: 8 }}>
              {category}
            </p>
            <h2
              id={`faq-${category}`}
              style={{ fontSize: 24, marginBottom: 10 }}
            >
              {category}
            </h2>
            <div className="faq-list">
              {faqItems
                .filter((item) => item.category === category)
                .map((item) => (
                  <details key={item.question}>
                    <summary>{item.question}</summary>
                    <p>{item.answer}</p>
                  </details>
                ))}
            </div>
          </section>
        ))}
      </div>
      <div style={{ marginTop: 24 }}>
        <Callout title="Still have a question?" tone="neutral">
          Read the{" "}
          <Link href="/help" style={{ textDecoration: "underline" }}>
            help articles
          </Link>
          , browse the{" "}
          <Link href="/developers" style={{ textDecoration: "underline" }}>
            developer portal
          </Link>{" "}
          or send a message through the{" "}
          <Link href="/feedback" style={{ textDecoration: "underline" }}>
            feedback page
          </Link>
          .
        </Callout>
      </div>
      <AdSlot placement="article_end" pageType="help" contentLength={1500} />
    </div>
  );
}
