import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, ArrowRight, ChevronDown } from "lucide-react";
import {
  developerNeighbours,
  type DeveloperNavItem,
} from "@/lib/developer-nav";
import { DeveloperNav } from "./developer-nav";

export type TocItem = { id: string; title: string; level?: 2 | 3 };

export function DocsShell({
  slug,
  toc = [],
  children,
  hidePrevNext = false,
}: {
  slug: string;
  toc?: TocItem[];
  children: ReactNode;
  hidePrevNext?: boolean;
}) {
  const { previous, next } = developerNeighbours(slug);
  return (
    <div
      className={toc.length > 0 ? "docs-shell" : "docs-shell docs-shell-agent"}
    >
      <aside className="docs-sidebar">
        <DeveloperNav />
      </aside>
      <div className="docs-main">
        <details className="docs-mobile-nav">
          <summary>
            Documentation navigation
            <ChevronDown size={16} aria-hidden="true" />
          </summary>
          <DeveloperNav />
        </details>
        {children}
        {!hidePrevNext && (previous || next) && (
          <nav className="docs-prev-next" aria-label="Documentation pages">
            {previous ? (
              <Link href={`/developers/${previous.slug}`}>
                <span>
                  <ArrowLeft size={12} style={{ display: "inline" }} /> Previous
                </span>
                <strong>{previous.label}</strong>
              </Link>
            ) : (
              <span />
            )}
            {next && (
              <Link href={`/developers/${next.slug}`}>
                <span>
                  Next <ArrowRight size={12} style={{ display: "inline" }} />
                </span>
                <strong>{next.label}</strong>
              </Link>
            )}
          </nav>
        )}
      </div>
      {toc.length > 0 && (
        <aside className="docs-toc" aria-label="On this page">
          <h2>On this page</h2>
          <ul>
            {toc.map((item) => (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  style={item.level === 3 ? { paddingLeft: 12 } : undefined}
                >
                  {item.title}
                </a>
              </li>
            ))}
          </ul>
        </aside>
      )}
    </div>
  );
}

export function DocHeader({
  eyebrow = "Developer portal",
  title,
  lead,
}: {
  eyebrow?: string;
  title: string;
  lead?: string;
}) {
  return (
    <header>
      <p className="eyebrow">{eyebrow}</p>
      <h1>{title}</h1>
      {lead && <p className="docs-lead">{lead}</p>}
    </header>
  );
}

export function docNavTitle(slug: string): string {
  const maps: Record<string, string> = {
    docs: "Documentation",
    quickstart: "Quickstart",
    api: "REST API",
    "api-reference": "API reference",
    playground: "API playground",
    mcp: "MCP",
    "mcp/local": "Local MCP",
    "mcp/remote": "Remote MCP",
    sdk: "SDKs",
    "sdk/typescript": "TypeScript SDK",
    "sdk/python": "Python SDK",
    cli: "CLI",
    tools: "Tool catalog",
    integrations: "Integrations",
    authentication: "Authentication",
    errors: "Errors",
    "rate-limits": "Rate limits",
    changelog: "Changelog",
    dashboard: "Developer dashboard",
    "api-keys": "API keys",
    usage: "Usage",
    executions: "Executions",
    settings: "Developer settings",
  };
  return maps[slug] ?? "Developer portal";
}

export function findPrevNext(slug: string): {
  previous: DeveloperNavItem | null;
  next: DeveloperNavItem | null;
} {
  return developerNeighbours(slug);
}
