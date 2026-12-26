import type { Metadata } from "next";
import { Breadcrumbs } from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { WorkflowTabs } from "@/components/workflows/workflow-tabs";
import { WorkflowDetail } from "@/components/workflows/workflow-local";
import { BUILT_IN_WORKFLOW_ID } from "@/lib/local-store";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  return {
    title:
      id === BUILT_IN_WORKFLOW_ID
        ? "JSON format & SHA-256 checksum workflow"
        : "Workflow",
    description:
      "Run a local ZappyKit workflow and review its formatted output and checksum.",
    robots: { index: id === BUILT_IN_WORKFLOW_ID, follow: true },
  };
}

export default async function WorkflowDetailPage({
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
          { label: "Workflow" },
        ]}
      />
      <WorkflowTabs />
      <WorkflowDetail id={id} />
      <AdSlot placement="tool_below_result" pageType="tool" />
    </div>
  );
}
