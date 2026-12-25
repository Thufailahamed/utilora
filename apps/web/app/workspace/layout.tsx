import type { Metadata } from "next";
import { WorkspaceFrame } from "@/components/workspace/workspace-frame";

export const metadata: Metadata = {
  title: { default: "Workspace", template: "%s | Utilora" },
  description: "Your local-first Utilora workspace.",
  robots: { index: false, follow: false },
};

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <WorkspaceFrame>{children}</WorkspaceFrame>;
}
