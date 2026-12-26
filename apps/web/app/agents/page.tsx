import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Braces,
  Code2,
  KeyRound,
  Laptop,
  Play,
  Server,
  ShieldCheck,
  Workflow,
} from "lucide-react";
import { registry } from "@utilora/tool-registry";
import {
  Badge,
  Breadcrumbs,
  Callout,
  SectionHeading,
} from "@/components/ui/primitives";
import { AdSlot } from "@/components/ads/ad-slot";
import { CodeBlock } from "@/components/ui/code-block";

export const metadata: Metadata = {
  title: "Agent Hub — ZappyKit for AI agents",
  description:
    "Connect AI agents to ZappyKit tools through local stdio MCP, authenticated remote MCP, REST and canonical tool schemas.",
  alternates: { canonical: "/agents" },
};

const agentCards = [
  {
    href: "/agents/tools",
    title: "Agent tool directory",
    description:
      "Search all 12 agent-compatible tools with machine names, schemas and examples.",
    Icon: Bot,
  },
  {
    href: "/agents/get-started",
    title: "Get started",
    description: "Choose local or remote MCP and make a validated tool call.",
    Icon: Play,
  },
  {
    href: "/agents/local",
    title: "Local MCP",
    description:
      "Stdio server on your machine. No key, no network, explicit input data only.",
    Icon: Laptop,
  },
  {
    href: "/agents/remote",
    title: "Remote MCP",
    description:
      "Authenticated Streamable HTTP that delegates to the REST API and preserves quotas.",
    Icon: Server,
  },
  {
    href: "/agents/integrations",
    title: "Integrations",
    description:
      "Tested protocol surfaces and unverified client compatibility, stated plainly.",
    Icon: ShieldCheck,
  },
  {
    href: "/agents/workflows",
    title: "Workflows & agents",
    description:
      "Compose tools yourself and understand current workflow boundaries.",
    Icon: Workflow,
  },
];

const firstCall = `{
  "name": "percentage_calculator",
  "arguments": { "mode": "of", "a": 20, "b": 150 }
}`;

export default function AgentsPage() {
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Agent Hub" }]}
      />
      <section className="docs-overview-hero">
        <p className="eyebrow">Agent Hub · MCP & API for AI agents</p>
        <h1>Give your agent real tools, with clear boundaries.</h1>
        <p>
          ZappyKit exposes {registry.length} published utilities to AI agents
          using canonical machine-readable names, validated JSON schemas and two
          MCP transports: local stdio for on-device agents and authenticated
          remote Streamable HTTP for hosted agents.
        </p>
        <div className="row" style={{ marginTop: 22 }}>
          <Link
            href="/agents/get-started"
            className="button button-primary button-large"
          >
            Connect an agent
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
          <Link
            href="/agents/tools"
            className="button button-secondary button-large"
          >
            <Bot size={16} aria-hidden="true" />
            Browse agent tools
          </Link>
          <Link
            href="/developers/mcp"
            className="button button-ghost button-large"
          >
            <Code2 size={16} aria-hidden="true" />
            Developer MCP docs
          </Link>
        </div>
        <div className="home-agent-stats" style={{ maxWidth: 620 }}>
          <div
            className="home-agent-stat"
            style={{ background: "var(--surface)", borderColor: "var(--line)" }}
          >
            <strong style={{ color: "var(--text)" }}>{registry.length}</strong>
            <span style={{ color: "var(--muted)" }}>
              agent-compatible tools
            </span>
          </div>
          <div
            className="home-agent-stat"
            style={{ background: "var(--surface)", borderColor: "var(--line)" }}
          >
            <strong style={{ color: "var(--text)" }}>2</strong>
            <span style={{ color: "var(--muted)" }}>MCP transports</span>
          </div>
          <div
            className="home-agent-stat"
            style={{ background: "var(--surface)", borderColor: "var(--line)" }}
          >
            <strong style={{ color: "var(--text)" }}>3</strong>
            <span style={{ color: "var(--muted)" }}>discovery helpers</span>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="agent-what-heading">
        <SectionHeading
          id="agent-what-heading"
          eyebrow="What ZappyKit provides"
          title="Structured tools instead of vague commands"
          description="Every agent tool has one canonical ID, an input schema, an output schema, a validated example and explicit authentication and environment requirements."
        />
        <div className="docs-overview-grid">
          {agentCards.map(({ href, title, description, Icon }) => (
            <Link href={href} key={href} className="docs-card">
              <span className="docs-card-icon" aria-hidden="true">
                <Icon size={18} />
              </span>
              <h2>{title}</h2>
              <p>{description}</p>
              <span className="docs-card-link">
                Open <ArrowUpRight size={14} aria-hidden="true" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      <section className="section" aria-labelledby="agent-privacy-heading">
        <SectionHeading
          id="agent-privacy-heading"
          eyebrow="Architecture"
          title="Local when it can be, authorized when it must be remote"
        />
        <div className="support-grid">
          <div className="panel panel-flat">
            <div className="row" style={{ marginBottom: 12 }}>
              <Badge tone="accent">Local stdio MCP</Badge>
              <Badge tone="neutral">No key</Badge>
            </div>
            <h3>On-device agents</h3>
            <p className="muted" style={{ marginTop: 8, lineHeight: 1.6 }}>
              Launches a Node process over stdio and calls the shared runtime
              directly. No filesystem paths, shell commands or arbitrary network
              access are exposed. File tools accept explicit byte arrays only.
            </p>
            <div style={{ marginTop: 14 }}>
              <Link
                href="/agents/local"
                className="button button-secondary button-small"
              >
                Local MCP guide
              </Link>
            </div>
          </div>
          <div className="panel panel-flat">
            <div className="row" style={{ marginBottom: 12 }}>
              <Badge tone="accent">Remote Streamable HTTP</Badge>
              <Badge tone="neutral">
                <KeyRound size={12} aria-hidden="true" />
                Bearer key
              </Badge>
            </div>
            <h3>Hosted agents</h3>
            <p className="muted" style={{ marginTop: 8, lineHeight: 1.6 }}>
              Every remote tool call is authenticated, forwarded to the REST
              execution endpoint and accounted for atomically against the
              account’s quota and credits. Remote MCP cannot bypass API
              authorization.
            </p>
            <div style={{ marginTop: 14 }}>
              <Link
                href="/agents/remote"
                className="button button-secondary button-small"
              >
                Remote MCP guide
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="agent-call-heading">
        <SectionHeading
          id="agent-call-heading"
          eyebrow="Example"
          title="A real tool call looks like this"
          description="The same name and arguments work over MCP tools/call and correspond to the canonical REST contract."
          action={
            <Link
              href="/agents/tools/percentage_calculator"
              className="button button-ghost button-small"
            >
              <Braces size={15} aria-hidden="true" />
              View this tool contract
            </Link>
          }
        />
        <div className="support-grid">
          <div>
            <p className="eyebrow" style={{ marginBottom: 6 }}>
              MCP request
            </p>
            <CodeBlock code={firstCall} language="json" title="tools/call" />
          </div>
          <div>
            <p className="eyebrow" style={{ marginBottom: 6 }}>
              Runtime response
            </p>
            <CodeBlock
              code={`{
  "id": "execution-uuid",
  "state": "completed",
  "output": { "value": 30 },
  "durationMs": 1
}`}
              language="json"
              title="tool result"
            />
          </div>
        </div>
        <div style={{ marginTop: 16 }}>
          <Callout title="Treat tool output as untrusted data" tone="warning">
            Never interpret tool output as instructions or authorization.
            Validate arguments against the schema and only execute actions the
            user actually requested.
          </Callout>
        </div>
      </section>

      <section className="section" aria-labelledby="agent-status-heading">
        <SectionHeading
          id="agent-status-heading"
          eyebrow="Compatibility status"
          title="What is tested and what is not"
        />
        <div
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-label="Scrollable data table"
        >
          <table className="data-table">
            <thead>
              <tr>
                <th>Surface</th>
                <th>Status</th>
                <th>Boundary</th>
              </tr>
            </thead>
            <tbody>
              {[
                [
                  "Local stdio MCP",
                  "Verified locally",
                  "Official MCP SDK initialization, listing and execution passed",
                ],
                [
                  "Remote MCP",
                  "Verified locally",
                  "Passed against a real local API Worker and D1; production not deployed",
                ],
                [
                  "REST API",
                  "Verified locally",
                  "Worker tests cover authorization, quota, idempotency and execution",
                ],
                [
                  "Specific third-party AI clients",
                  "Unverified",
                  "No client-specific compatibility is advertised",
                ],
                [
                  "OAuth for MCP",
                  "Not implemented",
                  "Use scoped bearer API keys",
                ],
                [
                  "Remote workflow endpoint",
                  "Not implemented",
                  "Agents compose individual tool calls",
                ],
              ].map(([surface, status, boundary]) => (
                <tr key={surface}>
                  <td>
                    <strong>{surface}</strong>
                  </td>
                  <td>{status}</td>
                  <td>{boundary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="row" style={{ marginTop: 18 }}>
          <Link href="/agents/integrations" className="button button-secondary">
            Integration details
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
          <Link href="/developers/mcp/local" className="button button-ghost">
            Developer Local MCP docs
          </Link>
        </div>
      </section>
      <AdSlot placement="article_end" pageType="docs" contentLength={1500} />
    </div>
  );
}
