import type { Metadata } from "next";
import { Suspense } from "react";
import { Newsletter } from "@/components/deals/newsletter";

import { Head } from "@/components/deals/look";
export const metadata: Metadata = {
  title: "Deals newsletter",
  description: "The best new checked offers once a week or every day.",
  alternates: { canonical: "/deals/newsletter" },
};
export default function NewsletterPage() {
  return (
    <div className="dl-narrow">
      <Head title="Newsletter" tone="#0eac81">
        <p>The best new offers, once a week or every day.</p>
      </Head>
      <Suspense>
        <Newsletter />
      </Suspense>
    </div>
  );
}
