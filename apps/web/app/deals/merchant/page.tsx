import type { Metadata } from "next";
import { Suspense } from "react";
import { MerchantPortal } from "@/components/deals/merchant";

export const metadata: Metadata = {
  title: "Merchant portal",
  robots: { index: false },
};
export default function Page() {
  return (
    <Suspense>
      <MerchantPortal />
    </Suspense>
  );
}
