import type { Metadata } from "next";
import { WorkspaceFrame } from "@/components/workspace/workspace-frame";

export const metadata: Metadata = {
  title: { default: "Workspace", template: "%s | ZappyKit" },
  description: "Your local-first ZappyKit workspace.",
  robots: { index: false, follow: false },
};

export default function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <WorkspaceFrame>{children}</WorkspaceFrame>;
}
