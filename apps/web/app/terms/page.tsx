import type { Metadata } from "next";
import { LegalDraftPage } from "@/components/content/legal-page";

export const metadata: Metadata = {
  title: "Terms of service — draft",
  description:
    "Draft terms of service for the development-stage ZappyKit product.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return <LegalDraftPage slug="terms" />;
}
