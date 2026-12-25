import type { Metadata } from "next";
import { RecentView } from "@/components/workspace/library-views";
import {
  WorkspaceFrame,
  WorkspaceSection,
} from "@/components/workspace/workspace-frame";

export const metadata: Metadata = {
  title: "Recent tools",
  description: "Recently opened tools on this device.",
  robots: { index: false, follow: false },
};

export default function RecentPage() {
  return (
    <WorkspaceFrame>
      <WorkspaceSection section="recent">
        <RecentView />
      </WorkspaceSection>
    </WorkspaceFrame>
  );
}
