import type { RegisteredTool } from "@utilora/tool-registry";
import { catalogTools } from "@utilora/tool-registry/catalog";

export type DeveloperNavItem = {
  slug: string;
  label: string;
  description?: string;
  hidden?: boolean;
};

export type DeveloperNavGroup = {
  title: string;
  items: DeveloperNavItem[];
};

export const developerNav: DeveloperNavGroup[] = [
  {
    title: "Getting started",
    items: [
      {
        slug: "docs",
        label: "Documentation home",
        description: "How the developer portal is organized and generated.",
      },
      {
        slug: "quickstart",
        label: "Quickstart",
        description: "Make your first authenticated tool execution.",
      },
      {
        slug: "authentication",
        label: "Authentication",
        description: "Bearer API keys, scopes and operator provisioning.",
      },
    ],
  },
  {
    title: "Tools & API",
    items: [
      {
        slug: "tools",
        label: "Tool catalog",
        description: "All published canonical tool contracts.",
      },
      {
        slug: "api",
        label: "REST API overview",
        description: "Versioned routes, public discovery and execution.",
      },
      {
        slug: "api-reference",
        label: "API reference",
        description: "Endpoints and schemas generated from the registry.",
      },
      {
        slug: "playground",
        label: "API playground",
        description: "Send real requests with your own API key.",
      },
    ],
  },
  {
    title: "MCP & agents",
    items: [
      {
        slug: "mcp",
        label: "MCP overview",
        description: "Local stdio and remote Streamable HTTP servers.",
      },
      {
        slug: "mcp/local",
        label: "Local MCP",
        description: "Configure the verified stdio server.",
      },
      {
        slug: "mcp/remote",
        label: "Remote MCP",
        description: "Authenticated Streamable HTTP endpoint.",
      },
      {
        slug: "integrations",
        label: "Integrations",
        description: "Tested surfaces versus unverified clients.",
      },
    ],
  },
  {
    title: "SDKs & CLI",
    items: [
      {
        slug: "sdk",
        label: "SDK overview",
        description: "TypeScript and Python clients.",
      },
      {
        slug: "sdk/typescript",
        label: "TypeScript SDK",
        description: "Typed execution with @utilora/sdk-typescript.",
      },
      {
        slug: "sdk/python",
        label: "Python SDK",
        description: "Standard-library Python client.",
      },
      {
        slug: "cli",
        label: "CLI",
        description: "Local and remote command-line execution.",
      },
    ],
  },
  {
    title: "Operating",
    items: [
      {
        slug: "errors",
        label: "Errors",
        description: "Stable error codes and recovery guidance.",
      },
      {
        slug: "rate-limits",
        label: "Rate limits & quotas",
        description: "Per-account limits, credits and retry behavior.",
      },
      {
        slug: "changelog",
        label: "Changelog",
        description: "Verified product and developer changes.",
      },
    ],
  },
  {
    title: "Developer account",
    items: [
      {
        slug: "dashboard",
        label: "Dashboard",
        description: "Inspect real usage for the account behind your key.",
      },
      {
        slug: "api-keys",
        label: "API keys",
        description: "How keys are provisioned, scoped and rotated.",
      },
      {
        slug: "usage",
        label: "Usage",
        description: "Daily execution counts from the API.",
      },
      {
        slug: "executions",
        label: "Executions",
        description: "Look up an execution by ID.",
      },
      {
        slug: "settings",
        label: "Settings",
        description: "Developer account configuration boundaries.",
      },
    ],
  },
];

export const developerSearchIndex: DeveloperNavItem[] = [
  ...developerNav.flatMap((group) => group.items),
  ...catalogTools.map((tool) => ({
    slug: `tools/${tool.id}`,
    label: `${tool.name} contract`,
    description: tool.description,
  })),
];

export const developerFlatNav = developerNav.flatMap((group) =>
  group.items.filter((item) => !item.hidden),
);

export function findDeveloperNavItem(slug: string) {
  return developerSearchIndex.find((item) => item.slug === slug);
}

export function developerNeighbours(slug: string) {
  const index = developerFlatNav.findIndex((item) => item.slug === slug);
  if (index === -1) return { previous: null, next: null };
  return {
    previous: index > 0 ? (developerFlatNav[index - 1] ?? null) : null,
    next:
      index < developerFlatNav.length - 1
        ? (developerFlatNav[index + 1] ?? null)
        : null,
  };
}

export function registerToolSearchEntries(tools: readonly RegisteredTool[]) {
  return tools.map((tool) => ({
    slug: `tools/${tool.id}`,
    label: `${tool.name} contract`,
    description: tool.description,
  }));
}
