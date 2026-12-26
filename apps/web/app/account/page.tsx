import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  Bell,
  Laptop,
  Receipt,
  Settings2,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import {
  Badge,
  Breadcrumbs,
  Callout,
  PageHeader,
} from "@/components/ui/primitives";

export const metadata: Metadata = {
  title: "Account overview",
  description: "Your ZappyKit account status.",
  robots: { index: false, follow: false },
};

const cards = [
  {
    href: "/account/profile",
    title: "Profile",
    description: "No account profile exists because sign-in is not configured.",
    Icon: UserRound,
    status: "Not configured",
  },
  {
    href: "/account/security",
    title: "Security",
    description:
      "No web session exists. API keys are operator-provisioned and never stored here.",
    Icon: ShieldCheck,
    status: "Guest mode",
  },
  {
    href: "/account/devices",
    title: "Devices",
    description:
      "No tracked sessions. Local data is tied to this browser, not an account.",
    Icon: Laptop,
    status: "No sessions",
  },
  {
    href: "/account/preferences",
    title: "Preferences",
    description:
      "Local appearance, privacy and data settings work today and persist on this device.",
    Icon: Settings2,
    status: "Local settings work",
  },
  {
    href: "/account/privacy",
    title: "Privacy",
    description: "Review what is stored locally and how to clear it.",
    Icon: ShieldCheck,
    status: "Local data",
  },
  {
    href: "/account/notifications",
    title: "Notifications",
    description: "No email, browser or push notifications are configured.",
    Icon: Bell,
    status: "Not configured",
  },
  {
    href: "/account/subscription",
    title: "Subscription",
    description:
      "You are on the free guest plan. No payment provider is active.",
    Icon: Receipt,
    status: "Free guest",
  },
  {
    href: "/account/delete",
    title: "Delete account",
    description:
      "There is no account to delete. Local data can be reset in Settings.",
    Icon: Trash2,
    status: "Guest data",
  },
];

export default function AccountPage() {
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Account" }]}
      />
      <PageHeader
        eyebrow="Account status"
        title="You are using ZappyKit as a guest."
        description="Every published browser tool and the local workspace work without an account. End-user authentication is not configured on this deployment, so no profile, session or cloud sync is shown as active."
        actions={
          <>
            <Link href="/workspace" className="button button-primary">
              Open local workspace
            </Link>
            <Link href="/settings" className="button button-secondary">
              <Settings2 size={16} aria-hidden="true" />
              Settings
            </Link>
          </>
        }
      />
      <div className="row" style={{ marginBottom: 18 }}>
        <Badge tone="accent">Guest mode</Badge>
        <Badge tone="outline">Accounts not configured</Badge>
        <Badge tone="neutral">No cloud sync</Badge>
      </div>
      <div
        className="docs-overview-grid"
        style={{
          marginTop: 0,
          gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
        }}
      >
        {cards.map(({ href, title, description, Icon, status }) => (
          <Link href={href} key={href} className="docs-card">
            <div className="row-between">
              <span className="docs-card-icon" aria-hidden="true">
                <Icon size={18} />
              </span>
              <Badge tone="outline">{status}</Badge>
            </div>
            <h2>{title}</h2>
            <p>{description}</p>
            <span className="docs-card-link">
              Open <ArrowRight size={14} aria-hidden="true" />
            </span>
          </Link>
        ))}
      </div>
      <div style={{ marginTop: 20 }}>
        <Callout title="Guest-first, not guest-only" tone="neutral">
          The product is structured so accounts can be added later for sync,
          notifications and paid plans. Until an authentication service is
          actually configured, sign-in pages stay disabled and local guest
          features remain fully available.
        </Callout>
      </div>
    </>
  );
}
