import type { Metadata } from "next";
import { LegalDraftPage } from "@/components/content/legal-page";

export const metadata: Metadata = {
  title: "Cookie policy — draft",
  description:
    "Draft cookie policy describing browser storage and the operator admin session cookie.",
  alternates: { canonical: "/cookies" },
};

export default function CookiesPage() {
  return <LegalDraftPage slug="cookies" />;
}
