import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Badge,
  Breadcrumbs,
  Callout,
  PageHeader,
} from "@/components/ui/primitives";
import { SettingsPanel } from "@/components/settings/settings-panel";

const sections = {
  profile: {
    title: "Profile",
    description:
      "Profile details are only meaningful for a signed-in account. End-user accounts are not configured on this deployment.",
  },
  security: {
    title: "Security",
    description:
      "There is no signed-in web session, password or recovery method to manage. Developer API keys are a separate, operator-provisioned mechanism.",
  },
  devices: {
    title: "Devices",
    description:
      "ZappyKit does not track signed-in devices because there are no end-user sessions. Local workspace data is tied to this browser, not an account.",
  },
  preferences: {
    title: "Preferences",
    description:
      "Local preferences work today and persist on this device. Account-level preferences will only be added when accounts exist.",
  },
  privacy: {
    title: "Privacy",
    description:
      "You are in control of the local data stored by the workspace. End-user account data does not exist on this deployment.",
  },
  notifications: {
    title: "Notifications",
    description:
      "No email, browser push or account notifications are configured. ZappyKit does not send messages you did not trigger.",
  },
  subscription: {
    title: "Subscription",
    description:
      "Your current plan is the free guest plan. No payment provider, subscription or purchase flow is active.",
  },
  delete: {
    title: "Delete account",
    description:
      "There is no account record to delete. You can still erase the local workspace data stored in this browser.",
  },
} as const;

type AccountSection = keyof typeof sections;

export const dynamicParams = false;

export function generateStaticParams() {
  return Object.keys(sections).map((section) => ({ section }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  const entry = sections[section as AccountSection];
  if (!entry) return {};
  return {
    title: entry.title,
    description: entry.description,
    robots: { index: false, follow: false },
  };
}

export default async function AccountSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  const key = section as AccountSection;
  const entry = sections[key];
  if (!entry) notFound();

  if (key === "preferences") {
    return (
      <>
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "Account", href: "/account" },
            { label: "Preferences" },
          ]}
        />
        <PageHeader
          eyebrow="Account preferences"
          title={entry.title}
          description={entry.description}
        />
        <div style={{ marginBottom: 18 }}>
          <Callout title="These preferences are local" tone="accent">
            You are not signed in. The settings below affect this device and
            persist in this browser. No account-level preferences exist.
          </Callout>
        </div>
        <SettingsPanel showNav={false} />
      </>
    );
  }

  const content: Record<
    Exclude<AccountSection, "preferences">,
    React.ReactNode
  > = {
    profile: (
      <div className="stack">
        <div className="row">
          <Badge tone="accent">Guest</Badge>
          <Badge tone="outline">Profile service not configured</Badge>
        </div>
        <p className="muted">
          A profile page normally stores a display name, avatar and contact
          email. None of those fields exist for guest users, and this page does
          not present placeholder profile data as if it belonged to you.
        </p>
        <div className="row">
          <Link href="/workspace" className="button button-primary">
            Open local workspace
          </Link>
          <Link href="/register" className="button button-secondary">
            Registration status
          </Link>
        </div>
      </div>
    ),
    security: (
      <div className="stack">
        <div className="row">
          <Badge tone="neutral">No web session</Badge>
          <Badge tone="outline">Auth not configured</Badge>
        </div>
        <ul className="check-list" style={{ gridTemplateColumns: "1fr" }}>
          <li>
            No password, passkey or social login is enabled on this deployment.
          </li>
          <li>No session cookie exists for the public website.</li>
          <li>
            API keys for remote MCP, SDK, CLI and API use are issued by
            operators, not by this account page.
          </li>
          <li>
            The browser playground keeps API keys in component memory only.
          </li>
        </ul>
        <div className="row">
          <Link href="/developers/api-keys" className="button button-secondary">
            API key documentation
          </Link>
          <Link
            href="/settings#settings-security"
            className="button button-ghost"
          >
            Local security details
          </Link>
        </div>
      </div>
    ),
    devices: (
      <div className="stack">
        <div className="row">
          <Badge tone="neutral">0 tracked sessions</Badge>
          <Badge tone="outline">No session service</Badge>
        </div>
        <p className="muted">
          ZappyKit cannot show a list of signed-in devices because no sign-in
          service exists. The local workspace on this browser may contain
          favorites, saved results, collections, projects and local files; those
          are not an account and cannot be remotely revoked from this page.
        </p>
        <div className="row">
          <Link
            href="/settings#settings-storage"
            className="button button-secondary"
          >
            Manage local data
          </Link>
          <Link href="/workspace" className="button button-ghost">
            Workspace overview
          </Link>
        </div>
      </div>
    ),
    privacy: (
      <div className="stack">
        <p className="muted">
          This deployment has no end-user account records, so there is no
          account profile to export or delete. Local browser data is controlled
          in Settings, where you can inspect counts and clear individual stores.
        </p>
        <div className="row">
          <Link
            href="/settings#settings-privacy"
            className="button button-primary"
          >
            Privacy settings
          </Link>
          <Link
            href="/settings#settings-storage"
            className="button button-secondary"
          >
            Local storage & data
          </Link>
          <Link href="/privacy" className="button button-ghost">
            Privacy draft
          </Link>
        </div>
      </div>
    ),
    notifications: (
      <div className="stack">
        <div className="row">
          <Badge tone="outline">Not configured</Badge>
          <Badge tone="neutral">No messages sent</Badge>
        </div>
        <p className="muted">
          There is no notification service for account activity, quota alerts,
          product updates or reminders. This page intentionally has no switches
          that pretend to change notification delivery.
        </p>
        <Link
          href="/contact"
          className="button button-secondary"
          style={{ alignSelf: "flex-start" }}
        >
          Contact options
        </Link>
      </div>
    ),
    subscription: (
      <div className="stack">
        <div className="row">
          <Badge tone="accent">Free guest plan</Badge>
          <Badge tone="outline">Payments not active</Badge>
        </div>
        <p className="muted">
          Browser tools and the local workspace are free. No payment method is
          stored, no subscription is active and no plan can be purchased.
          Planned developer and business foundations are described on the
          pricing page without active checkout buttons.
        </p>
        <div className="row">
          <Link href="/pricing" className="button button-secondary">
            View pricing foundations
          </Link>
          <Link href="/developers/rate-limits" className="button button-ghost">
            API quotas & credits
          </Link>
        </div>
      </div>
    ),
    delete: (
      <div className="stack">
        <Callout title="No account exists to delete" tone="neutral">
          You are using ZappyKit as a guest. Account deletion, export and
          retention workflows will be implemented only when accounts exist. To
          erase local workspace data now, use Settings → Local storage.
        </Callout>
        <div className="row">
          <Link
            href="/settings#settings-storage"
            className="button button-primary"
          >
            Manage local data
          </Link>
          <Link href="/privacy" className="button button-secondary">
            Read privacy draft
          </Link>
        </div>
      </div>
    ),
  };

  return (
    <>
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Account", href: "/account" },
          { label: entry.title },
        ]}
      />
      <PageHeader
        eyebrow="Account"
        title={entry.title}
        description={entry.description}
      />
      <div className="workspace-panel">{content[key]}</div>
    </>
  );
}
