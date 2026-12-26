import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  Bot,
  Boxes,
  Braces,
  Code2,
  Play,
  Terminal,
} from "lucide-react";
import { registry } from "@utilora/tool-registry";
import { AdSlot } from "@/components/ads/ad-slot";
import { CodeBlock } from "@/components/ui/code-block";
import {
  Badge,
  Breadcrumbs,
  Callout,
  SectionHeading,
} from "@/components/ui/primitives";
import { developerNav } from "@/lib/developer-nav";

export const metadata: Metadata = {
  title: "Developer portal",
  description:
    "Build with ZappyKit through the REST API, local and remote MCP servers, TypeScript and Python SDKs, CLI and the real API playground.",
  alternates: { canonical: "/developers" },
};

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8787";

const quickstartSnippet = `# 1. Inspect a public contract
curl "${API_BASE}/api/v1/tools/percentage_calculator"

# 2. Execute with your scoped API key
curl -X POST "${API_BASE}/api/v1/tools/percentage_calculator/execute" \\
  -H "Authorization: Bearer $UTILORA_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"mode":"of","a":20,"b":150}'`;

const agentSnippet = `{
  "mcpServers": {
    "utilora-local": {
      "command": "node",
      "args": ["/absolute/path/to/utilora/apps/mcp-server/index.ts"]
    }
  }
}`;

const cards = [
  {
    href: "/developers/quickstart",
    title: "Quickstart",
    description:
      "Discover a tool, inspect its schema and make your first authenticated call.",
    Icon: ArrowRight,
  },
  {
    href: "/developers/api-reference",
    title: "API reference",
    description:
      "Every v1 endpoint and one generated execution endpoint per published tool.",
    Icon: Code2,
  },
  {
    href: "/developers/mcp",
    title: "MCP servers",
    description:
      "Local stdio and authenticated remote Streamable HTTP with canonical tool names.",
    Icon: Bot,
  },
  {
    href: "/developers/sdk",
    title: "SDKs",
    description:
      "TypeScript and Python workspace clients with typed execution and error mapping.",
    Icon: Braces,
  },
  {
    href: "/developers/cli",
    title: "CLI",
    description:
      "Discover and execute tools locally or remotely from the command line.",
    Icon: Terminal,
  },
  {
    href: "/developers/playground",
    title: "API playground",
    description:
      "Send real requests with your scoped key, inspect status and copy examples.",
    Icon: Play,
  },
];

const remoteToolCount = registry.filter((tool) =>
  tool.platforms.includes("api"),
).length;
const localMcpToolCount = registry.filter((tool) =>
  tool.platforms.includes("local-mcp"),
).length;
const interfaceRows = [
  [
    "REST API",
    `${remoteToolCount} tools`,
    "Verified locally with D1; production unverified",
  ],
  [
    "Local stdio MCP",
    `${localMcpToolCount} tools + 3 discovery`,
    "Verified with official SDK; client UIs unverified",
  ],
  [
    "Remote HTTP MCP",
    `${remoteToolCount} tools + 3 discovery`,
    "Verified with local API Worker; production unverified",
  ],
  ["TypeScript SDK", "Workspace source", "Unit tested; not published"],
  ["Python SDK", "Workspace source", "Unit tested; not published"],
  ["CLI", "Local + remote", "Unit tested; not published"],
];

export default function DevelopersPage() {
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Developers" }]}
      />
      <section className="docs-overview-hero">
        <p className="eyebrow">ZappyKit developers</p>
        <h1>Build with ZappyKit.</h1>
        <p>
          One canonical registry of validated tools, exposed through the
          versioned REST API, local and remote MCP servers, TypeScript and
          Python SDKs, CLI and a real browser playground.
        </p>
        <div className="row" style={{ marginTop: 22 }}>
          <Link
            href="/developers/quickstart"
            className="button button-primary button-large"
          >
            Start the quickstart
            <ArrowRight size={17} aria-hidden="true" />
          </Link>
          <Link
            href="/developers/playground"
            className="button button-secondary button-large"
          >
            <Play size={16} aria-hidden="true" />
            Open API playground
          </Link>
          <Link href="/agents" className="button button-ghost button-large">
            <Bot size={16} aria-hidden="true" />
            Agent Hub
          </Link>
        </div>
        <div className="row" style={{ marginTop: 20 }}>
          <Badge tone="accent">{registry.length} published tools</Badge>
          <Badge tone="neutral">API v1</Badge>
          <Badge tone="neutral">Scoped bearer keys</Badge>
          <Badge tone="neutral">OpenAPI 3.1 generated</Badge>
          <Badge tone="outline">No production deployment claimed</Badge>
        </div>
      </section>

      <section className="section" aria-labelledby="dev-start-heading">
        <SectionHeading
          id="dev-start-heading"
          eyebrow="Start here"
          title="Documentation that matches the code"
          description="Contracts, schemas, limits and examples are generated from the registry. Integration status separates verified surfaces from unverified clients."
        />
        <div className="docs-overview-grid">
          {cards.map(({ href, title, description, Icon }) => (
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

      <section className="section" aria-labelledby="dev-examples-heading">
        <SectionHeading
          id="dev-examples-heading"
          eyebrow="First request and first connection"
          title="REST in one terminal, MCP in one config block"
          action={
            <Link
              href="/developers/tools"
              className="button button-ghost button-small"
            >
              <Boxes size={15} aria-hidden="true" />
              Inspect all contracts
            </Link>
          }
        />
        <div className="support-grid">
          <div>
            <p className="eyebrow" style={{ marginBottom: 6 }}>
              REST API
            </p>
            <CodeBlock
              code={quickstartSnippet}
              language="bash"
              title="quickstart.sh"
            />
            <p className="muted small" style={{ marginTop: 8 }}>
              Keys are operator-provisioned in this phase. See{" "}
              <Link
                href="/developers/authentication"
                style={{ textDecoration: "underline" }}
              >
                Authentication
              </Link>
              .
            </p>
          </div>
          <div>
            <p className="eyebrow" style={{ marginBottom: 6 }}>
              Local MCP
            </p>
            <CodeBlock code={agentSnippet} language="json" title="mcp.json" />
            <p className="muted small" style={{ marginTop: 8 }}>
              Verified stdio server path. See{" "}
              <Link
                href="/developers/mcp/local"
                style={{ textDecoration: "underline" }}
              >
                Local MCP
              </Link>{" "}
              and{" "}
              <Link
                href="/developers/mcp/remote"
                style={{ textDecoration: "underline" }}
              >
                Remote MCP
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="dev-interfaces-heading">
        <SectionHeading
          id="dev-interfaces-heading"
          eyebrow="Interface status"
          title="What works today and how it was verified"
          description="Local verification is not the same as a production deployment. These are the actual tested surfaces in this repository."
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
                <th>Interface</th>
                <th>Coverage</th>
                <th>Verification / boundary</th>
              </tr>
            </thead>
            <tbody>
              {interfaceRows.map(([surface, coverage, status]) => (
                <tr key={surface}>
                  <td>
                    <strong>{surface}</strong>
                  </td>
                  <td>{coverage}</td>
                  <td>{status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div style={{ marginTop: 16 }}>
          <Callout title="Not configured in this repository" tone="warning">
            OAuth for MCP, self-service developer accounts, published npm/PyPI
            packages, production API URLs, billing and customer dashboards are
            not configured. This portal does not present them as available.
          </Callout>
        </div>
      </section>

      <section className="section" aria-labelledby="dev-agents-heading">
        <div className="home-agent-panel">
          <div>
            <p className="eyebrow">AI agents & MCP</p>
            <h2 id="dev-agents-heading">Give agents tools they can trust.</h2>
            <p>
              Every published tool exposes a machine-readable name, JSON input
              schema, validated output, example request and clear environment
              and authentication requirements. Start with the Agent Hub or jump
              straight into a tool contract.
            </p>
            <div className="row" style={{ marginTop: 20 }}>
              <Link href="/agents" className="button button-primary">
                <Bot size={16} aria-hidden="true" />
                Open Agent Hub
              </Link>
              <Link href="/agents/tools" className="button button-secondary">
                Agent tool directory
              </Link>
            </div>
          </div>
          <div className="agent-link-grid">
            <Link href="/agents/get-started" className="agent-link-card">
              <strong>
                Get started <ArrowUpRight size={15} aria-hidden="true" />
              </strong>
              <span>
                Choose local MCP or remote MCP and run a first tool call.
              </span>
            </Link>
            <Link href="/developers/integrations" className="agent-link-card">
              <strong>
                Integration matrix <ArrowUpRight size={15} aria-hidden="true" />
              </strong>
              <span>Tested surfaces versus unverified AI clients.</span>
            </Link>
            <Link href="/developers/rate-limits" className="agent-link-card">
              <strong>
                Quotas & credits <ArrowUpRight size={15} aria-hidden="true" />
              </strong>
              <span>Atomic reservation, refunds and retry guidance.</span>
            </Link>
            <Link href="/developers/errors" className="agent-link-card">
              <strong>
                Error reference <ArrowUpRight size={15} aria-hidden="true" />
              </strong>
              <span>Stable error codes and recovery steps.</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="dev-all-docs-heading">
        <SectionHeading
          id="dev-all-docs-heading"
          eyebrow="Documentation map"
          title="All developer guides"
        />
        <div className="support-grid">
          {developerNav.map((group) => (
            <div className="panel panel-flat" key={group.title}>
              <p className="eyebrow">{group.title}</p>
              <ul className="stack-sm" style={{ marginTop: 10 }}>
                {group.items.map((item) => (
                  <li key={item.slug}>
                    <Link
                      href={`/developers/${item.slug}`}
                      className="related-tool-chip"
                      style={{ width: "100%", justifyContent: "space-between" }}
                    >
                      {item.label}
                      <ArrowUpRight size={14} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </section>
      <AdSlot placement="article_end" pageType="docs" contentLength={2000} />
    </div>
  );
}
