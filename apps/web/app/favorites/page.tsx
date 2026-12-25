import type { Metadata } from "next";
import { FavoritesView } from "@/components/workspace/library-views";
import {
  WorkspaceFrame,
  WorkspaceSection,
} from "@/components/workspace/workspace-frame";

export const metadata: Metadata = {
  title: "Favorites",
  description: "Tools you starred on this device.",
  robots: { index: false, follow: false },
};

export default function FavoritesPage() {
  return (
    <WorkspaceFrame>
      <WorkspaceSection section="favorites">
        <FavoritesView />
      </WorkspaceSection>
    </WorkspaceFrame>
  );
}
