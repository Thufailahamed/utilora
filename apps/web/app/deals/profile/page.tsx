import type { Metadata } from "next";
import { Suspense } from "react";
import { Profile } from "@/components/deals/profile";

export const metadata: Metadata = {
  title: "Your deals profile",
  robots: { index: false },
};
export default function Page() {
  return (
    <Suspense>
      <Profile />
    </Suspense>
  );
}
