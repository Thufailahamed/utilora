import type { Metadata } from "next";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { SettingsPanel } from "@/components/settings/settings-panel";

export const metadata: Metadata = {
  title: "Settings",
  description:
    "Manage ZappyKit appearance, privacy, local storage, offline tools and data.",
  robots: { index: false, follow: false },
};

export default function SettingsPage() {
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Settings" }]}
      />
      <PageHeader
        eyebrow="Settings"
        title="Preferences that actually persist."
        description="Only controls backed by real behavior are enabled. Settings marked unavailable or “not configured” describe product boundaries honestly and do not pretend to work."
      />
      <SettingsPanel />
    </div>
  );
}
