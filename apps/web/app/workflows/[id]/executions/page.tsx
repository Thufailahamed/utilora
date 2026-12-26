import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/primitives";
import { WorkflowTabs } from "@/components/workflows/workflow-tabs";
import { WorkflowExecutions } from "@/components/workflows/workflow-local";

export const metadata: Metadata = {
  title: "Workflow executions",
  description: "Local execution history for a ZappyKit workflow.",
  robots: { index: false, follow: false },
};

export default async function WorkflowExecutionsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Workflows", href: "/workflows" },
          { label: "Executions" },
        ]}
      />
      <WorkflowTabs />
      <WorkflowExecutions id={id} />
    </div>
  );
}
