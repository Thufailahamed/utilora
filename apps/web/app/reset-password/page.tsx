import type { Metadata } from "next";
import { AuthPreviewPage, authMeta } from "@/components/auth/auth-preview";

export const metadata: Metadata = {
  title: authMeta.reset.title,
  description: authMeta.reset.description,
  robots: { index: false, follow: true },
};

export default function ResetPasswordPage() {
  return <AuthPreviewPage mode="reset" />;
}
