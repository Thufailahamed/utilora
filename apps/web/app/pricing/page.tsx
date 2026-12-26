import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Minus } from "lucide-react";
import {
  Badge,
  Breadcrumbs,
  Callout,
  PageHeader,
  SectionHeading,
} from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Pricing & plans",
  description:
    "ZappyKit is free to use today. Compare the available Free guest plan with planned human, developer and business foundations. No payments are active.",
  alternates: { canonical: "/pricing" },
};

const plans = [
  {
    name: "Free",
    audience: "Everyone",
    status: "Available now",
    price: "$0",
    description:
      "Use every published browser tool, save favorites and keep a local workspace without an account.",
    features: [
      "All 12 published browser tools",
      "Local favorites and recent tools",
      "Saved results and local files",
      "Collections, projects and workflow runs",
      "Guest access with no sign-up",
    ],
    action: { label: "Open tools", href: "/tools", enabled: true },
    featured: true,
  },
  {
    name: "Human Premium",
    audience: "Planned · personal",
    status: "Planned",
    price: "Pricing not set",
    description:
      "Foundation for an ad-free personal experience, advanced tools and optional cloud workspace sync.",
    features: [
      "Ad-free experience (future)",
      "Advanced tool families (future)",
      "Optional cloud workspace sync (future)",
      "Priority access to new tools (future)",
    ],
    action: { label: "Not available yet", href: "/roadmap", enabled: false },
    featured: false,
  },
  {
    name: "Developer",
    audience: "Planned · builders",
    status: "Planned",
    price: "Pricing not set",
    description:
      "Foundation for self-service API keys, larger remote execution allowances and usage analytics.",
    features: [
      "Self-service scoped API keys (future)",
      "Higher API credits and quotas (future)",
      "Usage dashboards and alerts (future)",
      "Team-ready MCP access (future)",
    ],
    action: {
      label: "Not available yet",
      href: "/developers/api-keys",
      enabled: false,
    },
    featured: false,
  },
  {
    name: "Business",
    audience: "Planned · teams",
    status: "Planned",
    price: "Pricing not set",
    description:
      "Foundation for shared team workspaces, role-based access and higher-volume automation.",
    features: [
      "Shared team workspaces (future)",
      "Roles and permissions (future)",
      "Higher quotas and credits (future)",
      "Centralized billing and support (future)",
    ],
    action: { label: "Not available yet", href: "/contact", enabled: false },
    featured: false,
  },
];

const comparison = [
  [
    "Published browser tools",
    "Included",
    "Included (planned)",
    "Included (planned)",
    "Included (planned)",
  ],
  ["Local workspace", "Included", "Included", "Included", "Included"],
  [
    "Guest access",
    "Yes",
    "Account optional",
    "Account optional",
    "Account optional",
  ],
  [
    "Live advertising",
    "None configured",
    "Ad-free planned",
    "Not decided",
    "Not decided",
  ],
  ["Cloud workspace sync", "Not available", "Planned", "Planned", "Planned"],
  [
    "REST API / MCP access",
    "Operator-issued keys",
    "Not set",
    "Self-service planned",
    "Team access planned",
  ],
  [
    "Payments / checkout",
    "Not active",
    "Not active",
    "Not active",
    "Not active",
  ],
];

export default function PricingPage() {
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Pricing" }]}
      />
      <PageHeader
        eyebrow="Pricing foundations"
        title="Free today. Paid plans are foundations, not offers."
        description="ZappyKit is free to use while paid infrastructure is being prepared. The plans below describe product direction from the entitlement model; no prices are final and no purchase button is enabled."
        actions={<Badge tone="warning">No payments active</Badge>}
      />

      <div className="pricing-grid">
        {plans.map((plan) => (
          <article
            className={`plan-card${plan.featured ? " is-featured" : ""}`}
            key={plan.name}
          >
            <div className="plan-card-head">
              <span className="eyebrow">{plan.audience}</span>
              <h2>{plan.name}</h2>
              <Badge tone={plan.featured ? "success" : "outline"}>
                {plan.status}
              </Badge>
            </div>
            <div className="plan-price">{plan.price}</div>
            <p>{plan.description}</p>
            <ul className="plan-list">
              {plan.features.map((feature) => (
                <li key={feature}>
                  <Check size={15} aria-hidden="true" />
                  {feature}
                </li>
              ))}
            </ul>
            {plan.action.enabled ? (
              <Link href={plan.action.href} className="button button-primary">
                {plan.action.label}
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            ) : (
              <span
                className="button button-secondary"
                aria-disabled="true"
                style={{ opacity: 0.7 }}
              >
                <Minus size={15} aria-hidden="true" />
                {plan.action.label}
              </span>
            )}
          </article>
        ))}
      </div>

      <div style={{ marginTop: 20 }}>
        <Callout title="Honest commercial state" tone="neutral">
          No payment provider is integrated, no checkout is enabled and no
          subscription can be purchased. Final prices, included limits and
          commercial terms are not set. When plans launch, this page and the
          entitlement enforcement in the API will be updated together.
        </Callout>
      </div>

      <section className="section" aria-labelledby="compare-heading">
        <SectionHeading
          id="compare-heading"
          eyebrow="Compare"
          title="Available functionality vs planned plan foundations"
          description="“Planned” means not implemented or available for purchase. Only the Free column describes working product capability today."
        />
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable data table"
        >
          <table className="data-table comparison-table">
            <thead>
              <tr>
                <th>Capability</th>
                <th>Free</th>
                <th>Human Premium</th>
                <th>Developer</th>
                <th>Business</th>
              </tr>
            </thead>
            <tbody>
              {comparison.map((row) => (
                <tr key={row[0]}>
                  {row.map((cell, index) => (
                    <td key={index}>
                      {index === 0 ? <strong>{cell}</strong> : cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="section" aria-labelledby="pricing-faq-heading">
        <SectionHeading
          id="pricing-faq-heading"
          eyebrow="Questions"
          title="Pricing FAQ"
        />
        <div className="faq-list">
          <details>
            <summary>Do I have to pay to use the tools?</summary>
            <p>
              No. All 12 published browser tools are free to use. Remote API
              access is limited by operator-provisioned quotas and credits, and
              there is no way to buy credits in this phase.
            </p>
          </details>
          <details>
            <summary>When will paid plans be available?</summary>
            <p>
              No date is promised. Plans will only be enabled after accounts,
              billing, entitlements and legal terms are implemented and
              reviewed. See the roadmap for sequencing without dates.
            </p>
          </details>
          <details>
            <summary>Why show plans that cannot be purchased?</summary>
            <p>
              The entitlement model already exists in the product infrastructure
              package. Showing the foundations helps explain the product
              direction while clearly marking everything unavailable until it
              works.
            </p>
          </details>
          <details>
            <summary>Will there be ads on the free plan?</summary>
            <p>
              No advertising provider is configured or active. If ads are ever
              introduced, placement rules, consent requirements and policy
              updates must be completed first.
            </p>
          </details>
        </div>
      </section>
    </div>
  );
}
