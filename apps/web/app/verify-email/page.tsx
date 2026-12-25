import type { Metadata } from "next";
import { AuthPreviewPage, authMeta } from "@/components/auth/auth-preview";

export const metadata: Metadata = {
  title: authMeta.verify.title,
  description: authMeta.verify.description,
  robots: { index: false, follow: true },
};

export default function VerifyEmailPage() {
  return <AuthPreviewPage mode="verify" />;
}
