import Link from "next/link";
import {
  Badge,
  Breadcrumbs,
  Callout,
  PageHeader,
} from "@/components/ui/primitives";
import { ContentSections } from "@/components/developer/doc-page";
import { legalDrafts, type LegalDraft } from "@/lib/site-content";

export function LegalDraftPage({ slug }: { slug: LegalDraft["slug"] }) {
  const draft = legalDrafts[slug];
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Legal" },
          { label: draft.title.replace(" — draft", "") },
        ]}
      />
      <PageHeader
        eyebrow={`Legal · Updated ${draft.updated}`}
        title={draft.title}
        description={draft.intro}
        actions={
          <>
            <Badge tone="warning">Draft · legal review required</Badge>
          </>
        }
      />
      <div style={{ marginBottom: 24 }}>
        <Callout title="Not a finalized legal policy" tone="warning">
          This page accurately describes the current implementation, but it is a
          draft prepared for counsel. It is not legal advice and does not claim
          legal compliance. Do not rely on it as a final published policy.
        </Callout>
      </div>
      <article
        className="article-body content-narrow"
        style={{ marginInline: 0 }}
      >
        <ContentSections sections={draft.sections} />
        <div
          className="row"
          style={{
            marginTop: 24,
            paddingTop: 20,
            borderTop: "1px solid var(--line)",
          }}
        >
          <Link href="/privacy" className="button button-ghost button-small">
            Privacy draft
          </Link>
          <Link href="/terms" className="button button-ghost button-small">
            Terms draft
          </Link>
          <Link href="/cookies" className="button button-ghost button-small">
            Cookie draft
          </Link>
          <Link
            href="/accessibility"
            className="button button-ghost button-small"
          >
            Accessibility
          </Link>
          <Link href="/security" className="button button-ghost button-small">
            Security
          </Link>
        </div>
      </article>
    </div>
  );
}
