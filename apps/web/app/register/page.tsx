import type { Metadata } from "next";
import { AuthPreviewPage, authMeta } from "@/components/auth/auth-preview";

export const metadata: Metadata = {
  title: authMeta.register.title,
  description: authMeta.register.description,
  robots: { index: false, follow: true },
};

export default function RegisterPage() {
  return <AuthPreviewPage mode="register" />;
}
