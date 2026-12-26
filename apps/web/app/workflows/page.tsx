import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Plus,
  ShieldCheck,
  Workflow as WorkflowIcon,
} from "lucide-react";
import {
  Badge,
  Breadcrumbs,
  Callout,
  PageHeader,
  SectionHeading,
} from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { WorkflowTabs } from "@/components/workflows/workflow-tabs";
import { WorkflowsOverviewLocal } from "@/components/workflows/workflow-local";
import { BUILT_IN_WORKFLOW_ID } from "@/lib/local-store";

export const metadata: Metadata = {
  title: "Workflows",
  description:
    "Run sequential ZappyKit tool workflows locally, including six image workflows and the JSON format and SHA-256 checksum reference workflow.",
  alternates: { canonical: "/workflows" },
};

export default function WorkflowsPage() {
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Workflows" }]}
      />
      <PageHeader
        eyebrow="Workflow automation"
        title="Chain tools into one repeatable run."
        description="Workflows run multiple validated tools in sequence. On this website you can run the JSON checksum reference workflow and six image workflows (website optimization, e-commerce product, social prep, scanned document → PDF, privacy protection, bulk web conversion) from the Templates page. PDF workflow templates remain engine/CLI-only and are clearly labelled."
        actions={
          <>
            <Link
              href={`/workflows/${BUILT_IN_WORKFLOW_ID}`}
              className="button button-primary"
            >
              <WorkflowIcon size={16} aria-hidden="true" />
              Open reference workflow
            </Link>
            <Link href="/workflows/new" className="button button-secondary">
              <Plus size={16} aria-hidden="true" />
              New workflow
            </Link>
          </>
        }
      />
      <WorkflowTabs />

      <section
        className="panel panel-dark"
        aria-labelledby="featured-workflow-heading"
      >
        <div className="row-between" style={{ alignItems: "flex-start" }}>
          <div style={{ maxWidth: "62ch" }}>
            <div className="row" style={{ marginBottom: 12 }}>
              <Badge tone="accent">Implemented template</Badge>
              <Badge tone="neutral">2 steps</Badge>
              <Badge tone="neutral">Local execution</Badge>
            </div>
            <h2
              id="featured-workflow-heading"
              style={{ color: "#fff", fontSize: "clamp(28px, 3.4vw, 40px)" }}
            >
              JSON format → SHA-256 checksum
            </h2>
            <p style={{ color: "#c6c6c0", marginTop: 12, lineHeight: 1.6 }}>
              Clean up JSON text and produce a deterministic checksum of the
              formatted output. Both steps use the same shared execution engine
              and schemas as the standalone tools, API, MCP, SDKs and CLI.
            </p>
            <div className="row" style={{ marginTop: 20 }}>
              <Link
                href={`/workflows/${BUILT_IN_WORKFLOW_ID}`}
                className="button button-primary"
              >
                Run workflow
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <Link
                href="/workflows/templates"
                className="button button-secondary"
              >
                Template details
              </Link>
            </div>
          </div>
          <div
            className="agent-link-grid"
            style={{ flex: "1 1 280px", maxWidth: 420 }}
          >
            <div className="agent-link-card">
              <strong>
                1 · Format JSON
                <CheckCircle2 size={15} aria-hidden="true" />
              </strong>
              <span>
                Uses the canonical JSON formatter in format mode and validates
                the input first.
              </span>
            </div>
            <div className="agent-link-card">
              <strong>
                2 · SHA-256 checksum
                <ShieldCheck size={15} aria-hidden="true" />
              </strong>
              <span>
                Hashes the exact formatted UTF-8 result and returns both outputs
                together.
              </span>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="workflow-local-heading">
        <WorkflowsOverviewLocal />
      </section>

      <section className="section" aria-labelledby="workflow-how-heading">
        <SectionHeading
          id="workflow-how-heading"
          eyebrow="How it works"
          title="Local-first, with explicit limits"
        />
        <div className="support-grid">
          <div className="panel panel-flat">
            <ol className="steps-list">
              <li>
                <span>
                  <strong>Choose a workflow.</strong> Run the JSON checksum
                  reference workflow or any of the six image workflows from the
                  Templates page.
                </span>
              </li>
              <li>
                <span>
                  <strong>Run it in your browser.</strong> Results are produced
                  locally by the shared workflow engine.
                </span>
              </li>
              <li>
                <span>
                  <strong>Keep lightweight history.</strong> State, duration and
                  time are stored locally. Inputs and outputs are not retained
                  in history.
                </span>
              </li>
            </ol>
          </div>
          <Callout title="What is not here yet" tone="neutral">
            A visual multi-step workflow editor, arbitrary branching, team
            sharing, cloud-synced workflows and third-party triggers are not
            part of Phase 1. No placeholder workflow cards are shown for them.
          </Callout>
        </div>
      </section>
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
