import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock3, ShieldCheck } from "lucide-react";
import { Badge, Breadcrumbs } from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { WorkflowTabs } from "@/components/workflows/workflow-tabs";
import { ImageWorkflowRunner } from "@/components/workflows/image-workflow-runner";
import { GeneratorWorkflowRunner } from "@/components/workflows/generator-workflow-runner";
import {
  DAILY_WORKFLOWS,
  FINANCE_WORKFLOWS,
  GENERATOR_WORKFLOWS,
  IMAGE_WORKFLOWS,
  MEDIA_WORKFLOWS,
} from "@utilora/workflow-engine";
import { IMAGE_WORKFLOW_UI } from "@/lib/image-workflow-ui";
import { GENERATOR_WORKFLOW_UI } from "@/lib/generator-workflow-ui";
import { FINANCE_WORKFLOW_UI } from "@/lib/finance-workflow-ui";
import { DAILY_WORKFLOW_UI } from "@/lib/daily-workflow-ui";
import { MEDIA_WORKFLOW_UI } from "@/lib/media-workflow-ui";
import { OG_IMAGE } from "@/lib/seo";

const RUNNER_WORKFLOWS = [
  ...IMAGE_WORKFLOWS,
  ...GENERATOR_WORKFLOWS,
  ...FINANCE_WORKFLOWS,
  ...DAILY_WORKFLOWS,
  ...MEDIA_WORKFLOWS,
];

export const dynamicParams = false;

export function generateStaticParams() {
  return RUNNER_WORKFLOWS.map((workflow) => ({ workflowId: workflow.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ workflowId: string }>;
}): Promise<Metadata> {
  const { workflowId } = await params;
  const workflow = RUNNER_WORKFLOWS.find((item) => item.id === workflowId);
  const ui =
    IMAGE_WORKFLOW_UI[workflowId] ??
    GENERATOR_WORKFLOW_UI[workflowId] ??
    FINANCE_WORKFLOW_UI[workflowId] ??
    DAILY_WORKFLOW_UI[workflowId] ??
    MEDIA_WORKFLOW_UI[workflowId];
  if (!workflow || !ui) return {};
  return {
    title: `${ui.title} workflow`,
    description: ui.description,
    alternates: { canonical: `/workflows/run/${workflow.id}` },
    openGraph: {
      title: `${ui.title} workflow | ZappyKit`,
      description: ui.description,
      url: `/workflows/run/${workflow.id}`,
      type: "website",
      images: [OG_IMAGE],
    },
    twitter: {
      card: "summary_large_image",
      title: `${ui.title} workflow | ZappyKit`,
      description: ui.description,
      images: [OG_IMAGE.url],
    },
  };
}

export default async function ImageWorkflowRunPage({
  params,
}: {
  params: Promise<{ workflowId: string }>;
}) {
  const { workflowId } = await params;
  const definition = RUNNER_WORKFLOWS.find((item) => item.id === workflowId);
  const generatorUi = GENERATOR_WORKFLOW_UI[workflowId];
  const financeUi = FINANCE_WORKFLOW_UI[workflowId];
  const dailyUi = DAILY_WORKFLOW_UI[workflowId];
  const mediaUi = MEDIA_WORKFLOW_UI[workflowId];
  const ui =
    IMAGE_WORKFLOW_UI[workflowId] ??
    generatorUi ??
    financeUi ??
    dailyUi ??
    mediaUi;
  if (!definition || !ui) notFound();
  const workflow = JSON.parse(JSON.stringify(definition)) as typeof definition;
  const budgetSeconds = Math.round(
    (definition.budget?.maxDurationMs ?? 60_000) / 1000,
  );
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Workflows", href: "/workflows" },
          { label: "Templates", href: "/workflows/templates" },
          { label: ui.title },
        ]}
      />
      <WorkflowTabs />
      <header className="page-header" style={{ paddingTop: 4 }}>
        <div className="page-header-copy">
          <p className="eyebrow">
            {generatorUi
              ? "Generator workflow"
              : financeUi
                ? "Finance workflow"
                : dailyUi
                  ? "Daily workflow"
                  : mediaUi
                    ? "Media workflow"
                    : "Image workflow"}{" "}
            · local execution
          </p>
          <h1 style={{ fontSize: "clamp(32px, 4.2vw, 48px)" }}>{ui.title}</h1>
          <p className="page-intro">{ui.description}</p>
          <div className="row" style={{ marginTop: 14 }}>
            <Badge tone="accent">{workflow.steps.length} steps</Badge>
            <Badge tone="neutral">
              <ShieldCheck size={13} aria-hidden="true" />
              Runs locally in your browser
            </Badge>
            <Badge tone="neutral">
              <Clock3 size={13} aria-hidden="true" />
              Budget {budgetSeconds} s
            </Badge>
          </div>
        </div>
        <div className="page-header-actions">
          <Link href="/workflows/templates" className="button button-secondary">
            <ArrowLeft size={15} aria-hidden="true" />
            All templates
          </Link>
        </div>
      </header>
      {generatorUi || financeUi || dailyUi || mediaUi ? (
        <GeneratorWorkflowRunner
          workflow={workflow}
          ui={(generatorUi ?? financeUi ?? dailyUi ?? mediaUi)!}
        />
      ) : (
        <ImageWorkflowRunner
          workflow={workflow}
          ui={IMAGE_WORKFLOW_UI[workflowId]!}
        />
      )}
      <div className="callout callout-accent" style={{ marginTop: 18 }}>
        <ShieldCheck size={18} aria-hidden="true" />
        <div>
          <strong>Local files and real outputs</strong>
          <div>
            {generatorUi || financeUi || dailyUi || mediaUi
              ? "Inputs run in this browser through the shared workflow engine. Only the engine-tested steps above execute, and metadata about the run (not the inputs or outputs) is recorded in this browser's workflow history."
              : "The selected image is read in this browser and stored only in a temporary owner-scoped reference while the workflow runs. Only the engine-tested steps above execute; intermediate temporary files are cleaned up automatically and the final result is downloadable. Metadata about the run (not the image or output bytes) is recorded in this browser's workflow history."}
          </div>
        </div>
      </div>
      <AdSlot
        placement="tool_below_result"
        pageType="tool"
        contentLength={1000}
      />
    </div>
  );
}
