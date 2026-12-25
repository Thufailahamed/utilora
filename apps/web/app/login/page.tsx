import type { Metadata } from "next";
import { AuthPreviewPage, authMeta } from "@/components/auth/auth-preview";

export const metadata: Metadata = {
  title: authMeta.login.title,
  description: authMeta.login.description,
  robots: { index: false, follow: true },
};

export default function LoginPage() {
  return <AuthPreviewPage mode="login" />;
}
