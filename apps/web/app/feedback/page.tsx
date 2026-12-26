import type { Metadata } from "next";
import Link from "next/link";
import { Breadcrumbs, Callout, PageHeader } from "@/components/ui/primitives";
import { Feedback } from "../components/feedback";

export const metadata: Metadata = {
  title: "Send feedback",
  description:
    "Share product feedback or report a problem with ZappyKit. Do not include private files, credentials or sensitive information.",
  alternates: { canonical: "/feedback" },
};

export default function FeedbackPage() {
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Support" },
          { label: "Feedback" },
        ]}
      />
      <PageHeader
        eyebrow="Contact · Feedback"
        title="Tell us what is working — or what is not."
        description="Feedback is sent to the configured ZappyKit feedback endpoint and stored for operator review. If the endpoint is not reachable, the form shows the real error instead of pretending it succeeded."
      />
      <div className="support-grid">
        <Feedback />
        <aside className="stack">
          <Callout title="Keep it safe" tone="warning">
            Do not include passwords, API keys, private documents, financial
            account numbers or other sensitive information. Feedback messages
            are visible to operators and are not encrypted end-to-end.
          </Callout>
          <div className="panel panel-flat">
            <p className="eyebrow">Other ways to get unstuck</p>
            <div className="stack-sm" style={{ marginTop: 12 }}>
              <Link
                href="/help"
                className="related-tool-chip"
                style={{ justifyContent: "space-between" }}
              >
                Help centre
              </Link>
              <Link
                href="/faq"
                className="related-tool-chip"
                style={{ justifyContent: "space-between" }}
              >
                Frequently asked questions
              </Link>
              <Link
                href="/contact"
                className="related-tool-chip"
                style={{ justifyContent: "space-between" }}
              >
                Contact options
              </Link>
              <Link
                href="/status"
                className="related-tool-chip"
                style={{ justifyContent: "space-between" }}
              >
                Service status
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
