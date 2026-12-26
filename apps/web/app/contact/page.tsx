import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowUpRight,
  LifeBuoy,
  MessageSquare,
  ShieldCheck,
} from "lucide-react";
import { Breadcrumbs, Callout, PageHeader } from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Contact",
  description:
    "How to reach the ZappyKit team today and what contact channels are not yet configured.",
  alternates: { canonical: "/contact" },
};

const channels = [
  {
    href: "/feedback",
    title: "Product feedback",
    description:
      "Send a message to the configured feedback endpoint for product issues, ideas or bug reports.",
    status: "Available when API is configured",
    Icon: MessageSquare,
  },
  {
    href: "/help",
    title: "Help centre",
    description:
      "Step-by-step articles for search, favorites, workspace data, offline behavior and developer tools.",
    status: "Available now",
    Icon: LifeBuoy,
  },
  {
    href: "/security",
    title: "Security concerns",
    description:
      "Read the security overview. A dedicated private disclosure channel is not configured yet.",
    status: "Boundary documented",
    Icon: ShieldCheck,
  },
];

export default function ContactPage() {
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Contact" }]}
      />
      <PageHeader
        eyebrow="Company · Contact"
        title="Get in touch with ZappyKit."
        description="ZappyKit is in active development. A public support email address, phone number and live chat channel are not configured, so none are invented here. Use the available channels below."
      />
      <div className="docs-overview-grid">
        {channels.map(({ href, title, description, status, Icon }) => (
          <Link href={href} key={href} className="docs-card">
            <div className="row-between">
              <span className="docs-card-icon" aria-hidden="true">
                <Icon size={18} />
              </span>
              <span className="badge badge-outline">{status}</span>
            </div>
            <h2>{title}</h2>
            <p>{description}</p>
            <span className="docs-card-link">
              Open <ArrowUpRight size={14} aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>
      <div style={{ marginTop: 22 }}>
        <Callout title="What is not configured" tone="warning">
          There is no monitored inbox, postal address, phone line or guaranteed
          response time published in this build. Before launch, a verified
          support contact, privacy contact and security disclosure process must
          be configured and reviewed.
        </Callout>
      </div>
    </div>
  );
}
