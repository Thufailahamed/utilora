import type { Metadata } from "next";
import { Suspense } from "react";
import { Submit } from "@/components/deals/submit";

export const metadata: Metadata = {
  title: "Submit an offer",
  description:
    "Tell us about an offer. A moderator checks it before it is listed.",
  alternates: { canonical: "/deals/submit" },
  robots: { index: false, follow: true },
};
export default function Page() {
  return (
    <Suspense>
      <Submit />
    </Suspense>
  );
}
