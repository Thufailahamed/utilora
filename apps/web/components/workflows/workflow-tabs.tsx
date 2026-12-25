"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const tabs = [
  { href: "/workflows", label: "Discover" },
  { href: "/workflows/templates", label: "Templates" },
  { href: "/workflows/my-workflows", label: "My workflows" },
  { href: "/workflows/new", label: "New workflow" },
];

export function WorkflowTabs() {
  const pathname = usePathname();
  return (
    <nav
      className="chip-row"
      aria-label="Workflow sections"
      style={{ marginBottom: 22 }}
    >
      {tabs.map((tab) => {
        const active =
          tab.href === "/workflows"
            ? pathname === "/workflows"
            : tab.href === "/workflows/templates"
              ? pathname === tab.href ||
                pathname.startsWith(`${tab.href}/`) ||
                pathname.startsWith("/workflows/run/")
              : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`chip${active ? " is-active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
