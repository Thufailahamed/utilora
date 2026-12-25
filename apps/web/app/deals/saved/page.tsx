import type { Metadata } from "next";
import { Suspense } from "react";
import { Saved } from "@/components/deals/saved";

export const metadata: Metadata = {
  title: "Saved offers",
  robots: { index: false },
};
export default function Page() {
  return (
    <Suspense>
      <Saved />
    </Suspense>
  );
}
