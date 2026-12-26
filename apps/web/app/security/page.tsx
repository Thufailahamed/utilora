import type { Metadata } from "next";
import { LegalDraftPage } from "@/components/content/legal-page";

export const metadata: Metadata = {
  title: "Security overview — draft",
  description:
    "Draft security overview describing the current ZappyKit authentication, quota and local-processing model.",
  alternates: { canonical: "/security" },
};

export default function SecurityPage() {
  return <LegalDraftPage slug="security" />;
}
