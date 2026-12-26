import type { Metadata } from "next";
import { LegalDraftPage } from "@/components/content/legal-page";

export const metadata: Metadata = {
  title: "Privacy policy — draft",
  description:
    "Draft privacy policy describing what the current ZappyKit implementation stores locally and when remote requests occur.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return <LegalDraftPage slug="privacy" />;
}
