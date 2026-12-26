import type { Metadata } from "next";
import { LegalDraftPage } from "@/components/content/legal-page";

export const metadata: Metadata = {
  title: "Accessibility — draft",
  description:
    "Draft accessibility statement for the ZappyKit website, native app and administrative dashboard.",
  alternates: { canonical: "/accessibility" },
};

export default function AccessibilityPage() {
  return <LegalDraftPage slug="accessibility" />;
}
