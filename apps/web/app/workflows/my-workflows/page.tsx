import type { Metadata } from "next";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { WorkflowTabs } from "@/components/workflows/workflow-tabs";
import { WorkspaceWorkflowsView } from "@/components/workspace/workflows-downloads";

export const metadata: Metadata = {
  title: "My workflows",
  description: "Saved local workflows and their execution history.",
  robots: { index: false, follow: false },
};

export default function MyWorkflowsPage() {
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Workflows", href: "/workflows" },
          { label: "My workflows" },
        ]}
      />
      <PageHeader
        eyebrow="Saved locally"
        title="My workflows"
        description="Named workflow instances saved in this browser, plus the built-in reference template. Nothing here syncs to another device."
        actions={
          <Link href="/workflows/new" className="button button-primary">
            <Plus size={16} aria-hidden="true" />
            New workflow
          </Link>
        }
      />
      <WorkflowTabs />
      <WorkspaceWorkflowsView />
    </div>
  );
}
