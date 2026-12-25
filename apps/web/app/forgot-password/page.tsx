import type { Metadata } from "next";
import { AuthPreviewPage, authMeta } from "@/components/auth/auth-preview";

export const metadata: Metadata = {
  title: authMeta.forgot.title,
  description: authMeta.forgot.description,
  robots: { index: false, follow: true },
};

export default function ForgotPasswordPage() {
  return <AuthPreviewPage mode="forgot" />;
}
