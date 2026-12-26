import type { Metadata } from "next";
import { AccountNav } from "@/components/account/account-nav";

export const metadata: Metadata = {
  title: "Account",
  description: "ZappyKit guest account status and account settings boundaries.",
  robots: { index: false, follow: false },
};

export default function AccountLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="account-layout">
      <AccountNav />
      <div className="workspace-main">{children}</div>
    </div>
  );
}
