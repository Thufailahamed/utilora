"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const groups = [
  {
    title: "Start",
    items: [
      { href: "/agents", label: "Agent Hub overview" },
      { href: "/agents/get-started", label: "Get started" },
      { href: "/agents/tools", label: "Agent tool directory" },
    ],
  },
  {
    title: "Connect",
    items: [
      { href: "/agents/mcp", label: "MCP overview" },
      { href: "/agents/local", label: "Local MCP" },
      { href: "/agents/remote", label: "Remote MCP" },
      { href: "/agents/integrations", label: "Integrations" },
    ],
  },
  {
    title: "Automation",
    items: [{ href: "/agents/workflows", label: "Workflows & agents" }],
  },
  {
    title: "Developers",
    items: [
      { href: "/developers", label: "Developer portal" },
      { href: "/developers/api-reference", label: "API reference" },
      { href: "/developers/playground", label: "API playground" },
    ],
  },
];

export function AgentNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  return (
    <div>
      {groups.map((group) => (
        <div className="docs-nav-group" key={group.title}>
          <h2>{group.title}</h2>
          <ul>
            {group.items.map((item) => {
              const active =
                item.href === "/agents"
                  ? pathname === "/agents"
                  : pathname === item.href ||
                    (item.href === "/agents/tools" &&
                      pathname.startsWith("/agents/tools/"));
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    onClick={onNavigate}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}
