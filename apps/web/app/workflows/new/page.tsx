import type { Metadata } from "next";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { WorkflowTabs } from "@/components/workflows/workflow-tabs";
import { NewWorkflowForm } from "@/components/workflows/workflow-local";

export const metadata: Metadata = {
  title: "New workflow",
  description: "Create a named local workflow from the implemented template.",
  robots: { index: false, follow: false },
};

export default function NewWorkflowPage() {
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Workflows", href: "/workflows" },
          { label: "New workflow" },
        ]}
      />
      <PageHeader
        eyebrow="Workflow builder foundation"
        title="Create a workflow."
        description="Save a named local workflow using the implemented JSON format and checksum template. The advanced visual workflow editor is intentionally deferred beyond Phase 1."
      />
      <WorkflowTabs />
      <NewWorkflowForm />
    </div>
  );
}
