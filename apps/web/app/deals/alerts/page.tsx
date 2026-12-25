import type { Metadata } from "next";
import { Suspense } from "react";
import { Alerts } from "@/components/deals/alerts";

export const metadata: Metadata = { title: "Alerts", robots: { index: false } };
export default function Page() {
  return (
    <Suspense>
      <Alerts />
    </Suspense>
  );
}
