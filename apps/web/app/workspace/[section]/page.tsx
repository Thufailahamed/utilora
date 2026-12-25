import type { Metadata } from "next";
import type { ComponentType } from "react";
import { notFound } from "next/navigation";
import {
  FavoritesView,
  RecentView,
} from "@/components/workspace/library-views";
import { SavedResultsView } from "@/components/workspace/saved-results";
import { CollectionsManager } from "@/components/workspace/collections-manager";
import { LocalFilesManager } from "@/components/workspace/files-manager";
import { ProjectsManager } from "@/components/workspace/projects-manager";
import {
  DownloadsView,
  WorkspaceWorkflowsView,
} from "@/components/workspace/workflows-downloads";
import { WorkspaceSection } from "@/components/workspace/workspace-frame";
import { SettingsPanel } from "@/components/settings/settings-panel";
import {
  getWorkspaceSection,
  type WorkspaceSectionKey,
} from "@/lib/workspace-meta";

type SectionKey = Exclude<WorkspaceSectionKey, "overview">;

const views: Record<Exclude<SectionKey, "settings">, ComponentType> = {
  favorites: FavoritesView,
  recent: RecentView,
  saved: SavedResultsView,
  collections: CollectionsManager,
  files: LocalFilesManager,
  projects: ProjectsManager,
  workflows: WorkspaceWorkflowsView,
  downloads: DownloadsView,
};

const isSection = (value: string): value is SectionKey =>
  value === "settings" || Object.hasOwn(views, value);

export const dynamicParams = false;

export function generateStaticParams() {
  return [...Object.keys(views), "settings"].map((section) => ({ section }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ section: string }>;
}): Promise<Metadata> {
  const { section } = await params;
  if (!isSection(section)) return {};
  const { label, description } = getWorkspaceSection(section)!;
  return {
    title: section === "settings" ? "Workspace settings" : label,
    description,
    robots: { index: false, follow: false },
  };
}

export default async function WorkspaceSectionPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  if (!isSection(section)) notFound();
  if (section === "settings")
    return (
      <WorkspaceSection section="settings">
        <SettingsPanel showNav={false} />
      </WorkspaceSection>
    );
  const View = views[section];
  return (
    <WorkspaceSection section={section}>
      <View />
    </WorkspaceSection>
  );
}
