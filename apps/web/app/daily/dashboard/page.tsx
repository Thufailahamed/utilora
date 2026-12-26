import type { Metadata } from "next";
import Link from "next/link";
import { PageHeader } from "@/components/ui/primitives";
import { DailyDashboard } from "@/components/daily/daily-dashboard";
import { DAILY_CAPABILITIES } from "@utilora/calculator-engine/daily/catalog";

export const metadata: Metadata = {
  title: "Daily dashboard",
  description:
    "Your personal dashboard for everyday utilities: time, tasks, events, focus, habits, notes and shopping lists, saved on your device.",
  alternates: { canonical: "/daily/dashboard" },
  // A personal, locally stored board has no indexable content of its own.
  robots: { index: false, follow: true },
};

export default function DailyDashboardPage() {
  return (
    <div className="content-page daily-dashboard-page">
      <PageHeader
        eyebrow="ZappyKit Daily"
        title="Your daily dashboard"
        description="Add, remove and rearrange widgets for the things you check every day. Everything is stored in this browser; no account is needed."
        actions={
          <Link href="/daily" className="button button-secondary">
            Browse all daily utilities
          </Link>
        }
      />
      <DailyDashboard
        links={DAILY_CAPABILITIES.map((capability) => ({
          id: capability.specId,
          label: capability.label,
          href: capability.href,
        }))}
      />
    </div>
  );
}
