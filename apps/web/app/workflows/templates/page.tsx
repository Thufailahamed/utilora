import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Clock3,
  Workflow as WorkflowIcon,
} from "lucide-react";
import {
  Badge,
  Breadcrumbs,
  PageHeader,
  SectionHeading,
} from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { WorkflowTabs } from "@/components/workflows/workflow-tabs";
import { BUILT_IN_WORKFLOW_ID } from "@/lib/local-store";
import { IMAGE_WORKFLOW_UI } from "@/lib/image-workflow-ui";
import { GENERATOR_WORKFLOW_UI } from "@/lib/generator-workflow-ui";
import { FINANCE_WORKFLOW_UI } from "@/lib/finance-workflow-ui";
import { DAILY_WORKFLOW_UI } from "@/lib/daily-workflow-ui";
import { MEDIA_WORKFLOW_UI } from "@/lib/media-workflow-ui";
import {
  DAILY_WORKFLOWS,
  MEDIA_WORKFLOWS,
  FINANCE_WORKFLOWS,
  GENERATOR_WORKFLOWS,
  IMAGE_WORKFLOWS,
  PDF_WORKFLOWS,
} from "@utilora/workflow-engine";

export const metadata: Metadata = {
  title: "Workflow templates",
  description:
    "Implemented workflow templates available in ZappyKit, with planned workflows clearly separated.",
  alternates: { canonical: "/workflows/templates" },
};

const planned = [
  "Website runner for the engine-tested PDF workflows",
  "Visual multi-step workflow editor with branching",
  "CSV cleanup and summary report",
  "Text diff and release-notes draft",
];

export default function WorkflowTemplatesPage() {
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Workflows", href: "/workflows" },
          { label: "Templates" },
        ]}
      />
      <PageHeader
        eyebrow="Workflow templates"
        title="Start from a workflow that really runs."
        description="Templates are only listed as actionable when their underlying tools and workflow logic are implemented and validated."
        actions={
          <Link
            href={`/workflows/${BUILT_IN_WORKFLOW_ID}`}
            className="button button-primary"
          >
            <WorkflowIcon size={16} aria-hidden="true" />
            Open the implemented template
          </Link>
        }
      />
      <WorkflowTabs />

      <SectionHeading
        eyebrow="Available now"
        title="1 implemented template"
        description="The template runs entirely in the browser and can be used to create named local workflow instances."
      />
      <article className="workspace-panel">
        <div className="row-between" style={{ alignItems: "flex-start" }}>
          <div style={{ maxWidth: "66ch" }}>
            <div className="row" style={{ marginBottom: 10 }}>
              <Badge tone="success">Implemented</Badge>
              <Badge tone="neutral">2 steps</Badge>
              <Badge tone="neutral">
                <Clock3 size={12} aria-hidden="true" />
                Synchronous local run
              </Badge>
            </div>
            <h2 style={{ fontSize: 26 }}>JSON format &amp; SHA-256 checksum</h2>
            <p className="muted" style={{ marginTop: 8, lineHeight: 1.6 }}>
              Takes JSON text, formats it using the canonical JSON formatter,
              then hashes the formatted result with SHA-256. If the JSON is
              invalid, the workflow stops before checksum generation.
            </p>
            <div
              className="table-wrap"
              style={{ marginTop: 16 }}
              tabIndex={0}
              role="region"
              aria-label="Scrollable data table"
            >
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Step</th>
                    <th>Canonical tool</th>
                    <th>Output passed on</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>1</td>
                    <td>
                      <code>json_formatter</code> · format
                    </td>
                    <td>Formatted JSON string</td>
                  </tr>
                  <tr>
                    <td>2</td>
                    <td>
                      <code>sha256_checksum</code>
                    </td>
                    <td>64-character hexadecimal digest</td>
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
          <div className="stack" style={{ flex: "0 0 auto" }}>
            <Link
              href={`/workflows/${BUILT_IN_WORKFLOW_ID}`}
              className="button button-primary"
            >
              Open template
              <ArrowRight size={15} aria-hidden="true" />
            </Link>
            <Link href="/workflows/new" className="button button-secondary">
              Save a named workflow
            </Link>
          </div>
        </div>
      </article>

      <section className="section" aria-labelledby="image-workflows-heading">
        <SectionHeading
          id="image-workflows-heading"
          eyebrow="Image workflow runner"
          title="6 image workflows runnable in your browser"
          description="These validated workflows run locally on this website through the shared workflow engine: upload an image, adjust typed options, run the real tool steps, watch progress, and download the real output. Intermediate temporary files are cleaned up automatically."
        />
        <div className="pdf-home-workflow-grid">
          {IMAGE_WORKFLOWS.map((workflow) => {
            const ui = IMAGE_WORKFLOW_UI[workflow.id];
            return (
              <article
                key={workflow.id}
                className="panel panel-flat pdf-home-workflow"
              >
                <p className="eyebrow">{workflow.id}</p>
                <h3>{ui?.title ?? workflow.name}</h3>
                <p className="muted small">{workflow.description}</p>
                <ol className="pdf-home-workflow-steps">
                  {workflow.steps.map((step) => (
                    <li key={step.id}>
                      <code>{step.toolId}</code>
                    </li>
                  ))}
                </ol>
                <span className="muted small">
                  Up to {workflow.steps.length} steps · budget{" "}
                  {Math.round((workflow.budget?.maxDurationMs ?? 0) / 1000)} s
                </span>
                <div className="row" style={{ marginTop: 12 }}>
                  <Link
                    href={`/workflows/run/${workflow.id}`}
                    className="button button-primary button-small"
                  >
                    Run workflow
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section
        className="section"
        aria-labelledby="generator-workflows-heading"
      >
        <SectionHeading
          id="generator-workflows-heading"
          eyebrow="Generator workflow runner"
          title="2 generator workflows runnable in your browser"
          description="These workflows chain real generator and developer tools through the shared workflow engine: typed bindings, budgets and permission allow-lists. Run them on this website and inspect each step."
        />
        <div className="pdf-home-workflow-grid">
          {GENERATOR_WORKFLOWS.map((workflow) => {
            const ui = GENERATOR_WORKFLOW_UI[workflow.id];
            return (
              <article
                key={workflow.id}
                className="panel panel-flat pdf-home-workflow"
              >
                <p className="eyebrow">{workflow.id}</p>
                <h3>{ui?.title ?? workflow.name}</h3>
                <p className="muted small">{workflow.description}</p>
                <ol className="pdf-home-workflow-steps">
                  {workflow.steps.map((step) => (
                    <li key={step.id}>
                      <code>{step.toolId}</code>
                    </li>
                  ))}
                </ol>
                <span className="muted small">
                  {workflow.steps.length} steps · budget{" "}
                  {Math.round((workflow.budget?.maxDurationMs ?? 0) / 1000)} s
                </span>
                <div className="row" style={{ marginTop: 12 }}>
                  <Link
                    href={`/workflows/run/${workflow.id}`}
                    className="button button-primary button-small"
                  >
                    Run workflow
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="section" aria-labelledby="finance-workflows-heading">
        <SectionHeading
          id="finance-workflows-heading"
          eyebrow="Finance workflow runner"
          title="7 finance workflows runnable in your browser"
          description="These workflows chain real Finance calculators through the shared workflow engine: typed bindings, budgets and permission allow-lists. Run them on this website and inspect each step."
        />
        <div className="pdf-home-workflow-grid">
          {FINANCE_WORKFLOWS.map((workflow) => {
            const ui = FINANCE_WORKFLOW_UI[workflow.id];
            return (
              <article
                key={workflow.id}
                className="panel panel-flat pdf-home-workflow"
              >
                <p className="eyebrow">{workflow.id}</p>
                <h3>{ui?.title ?? workflow.name}</h3>
                <p className="muted small">{workflow.description}</p>
                <ol className="pdf-home-workflow-steps">
                  {workflow.steps.map((step) => (
                    <li key={step.id}>
                      <code>{step.toolId}</code>
                    </li>
                  ))}
                </ol>
                <span className="muted small">
                  {workflow.steps.length} steps · budget{" "}
                  {Math.round((workflow.budget?.maxDurationMs ?? 0) / 1000)} s
                </span>
                <div className="row" style={{ marginTop: 12 }}>
                  <Link
                    href={`/workflows/run/${workflow.id}`}
                    className="button button-primary button-small"
                  >
                    Run workflow
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="section" aria-labelledby="daily-workflows-heading">
        <SectionHeading
          id="daily-workflows-heading"
          eyebrow="Daily workflow runner"
          title="8 everyday workflows runnable in your browser"
          description="These workflows chain real everyday utilities through the shared workflow engine: typed bindings, budgets and permission allow-lists. Run them on this website and inspect each step."
        />
        <div className="pdf-home-workflow-grid">
          {DAILY_WORKFLOWS.map((workflow) => {
            const ui = DAILY_WORKFLOW_UI[workflow.id];
            return (
              <article
                key={workflow.id}
                className="panel panel-flat pdf-home-workflow"
              >
                <p className="eyebrow">{workflow.id}</p>
                <h3>{ui?.title ?? workflow.name}</h3>
                <p className="muted small">{workflow.description}</p>
                <ol className="pdf-home-workflow-steps">
                  {workflow.steps.map((step) => (
                    <li key={step.id}>
                      <code>{step.toolId}</code>
                    </li>
                  ))}
                </ol>
                <span className="muted small">
                  {workflow.steps.length} steps · budget{" "}
                  {Math.round((workflow.budget?.maxDurationMs ?? 0) / 1000)} s
                </span>
                <div className="row" style={{ marginTop: 12 }}>
                  <Link
                    href={`/workflows/run/${workflow.id}`}
                    className="button button-primary button-small"
                  >
                    Run workflow
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="section" aria-labelledby="media-workflows-heading">
        <SectionHeading
          id="media-workflows-heading"
          eyebrow="Media workflow runner"
          title="3 media workflows runnable in your browser"
          description="These workflows chain real media tools through the shared workflow engine: typed bindings, budgets and permission allow-lists. Run them on this website and inspect each step."
        />
        <div className="pdf-home-workflow-grid">
          {MEDIA_WORKFLOWS.map((workflow) => {
            const ui = MEDIA_WORKFLOW_UI[workflow.id];
            return (
              <article
                key={workflow.id}
                className="panel panel-flat pdf-home-workflow"
              >
                <p className="eyebrow">{workflow.id}</p>
                <h3>{ui?.title ?? workflow.name}</h3>
                <p className="muted small">{workflow.description}</p>
                <ol className="pdf-home-workflow-steps">
                  {workflow.steps.map((step) => (
                    <li key={step.id}>
                      <code>{step.toolId}</code>
                    </li>
                  ))}
                </ol>
                <span className="muted small">
                  {workflow.steps.length} steps · budget{" "}
                  {Math.round((workflow.budget?.maxDurationMs ?? 0) / 1000)} s
                </span>
                <div className="row" style={{ marginTop: 12 }}>
                  <Link
                    href={`/workflows/run/${workflow.id}`}
                    className="button button-primary button-small"
                  >
                    Run workflow
                    <ArrowRight size={14} aria-hidden="true" />
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section className="section" aria-labelledby="pdf-workflows-heading">
        <SectionHeading
          id="pdf-workflows-heading"
          eyebrow="Workflow engine templates"
          title="5 PDF workflows implemented and tested in the engine"
          description="These templates are validated by the shared workflow engine with typed bindings, budgets, permission allow-lists and intermediate temp-file cleanup. They run through the workflow engine, API, SDK and CLI; the website runner currently offers the JSON checksum template and the six image workflows above, so no fake PDF Run button is shown here."
        />
        <div className="pdf-home-workflow-grid">
          {PDF_WORKFLOWS.map((workflow) => (
            <article
              key={workflow.id}
              className="panel panel-flat pdf-home-workflow"
            >
              <p className="eyebrow">{workflow.id}</p>
              <h3>{workflow.name}</h3>
              <p className="muted small">{workflow.description}</p>
              <ol className="pdf-home-workflow-steps">
                {workflow.steps.map((step) => (
                  <li key={step.id}>
                    <code>{step.toolId}</code>
                  </li>
                ))}
              </ol>
              <span className="muted small">
                Up to {workflow.steps.length} steps · budget{" "}
                {Math.round((workflow.budget?.maxDurationMs ?? 0) / 1000)} s ·{" "}
                <code>runWorkflow()</code>
              </span>
            </article>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="planned-workflows-heading">
        <SectionHeading
          id="planned-workflows-heading"
          eyebrow="Planned"
          title="Not implemented yet"
          description="These are listed as roadmap text only — there are no fake template cards or working controls for them."
        />
        <div className="callout" style={{ display: "block" }}>
          <ul
            className="check-list"
            style={{
              gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
              margin: 0,
            }}
          >
            {planned.map((item) => (
              <li key={item}>
                <CheckCircle2 size={16} aria-hidden="true" />
                {item}
              </li>
            ))}
          </ul>
          <p className="muted small" style={{ marginTop: 12 }}>
            See the{" "}
            <Link href="/roadmap" style={{ textDecoration: "underline" }}>
              roadmap
            </Link>{" "}
            for sequencing.
          </p>
        </div>
      </section>
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
