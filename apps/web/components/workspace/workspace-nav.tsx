"use client";

import { useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Calculator,
  Clock,
  Download,
  Files,
  FolderKanban,
  LayoutGrid,
  Layers,
  Settings2,
  Star,
  Workflow,
} from "lucide-react";
import { WORKSPACE_SECTIONS } from "@/lib/workspace-meta";

const icons = {
  "layout-grid": LayoutGrid,
  star: Star,
  clock: Clock,
  calculator: Calculator,
  layers: Layers,
  files: Files,
  "folder-kanban": FolderKanban,
  workflow: Workflow,
  download: Download,
  settings: Settings2,
};

export function WorkspaceNav() {
  const pathname = usePathname();
  const ref = useRef<HTMLElement>(null);

  // Keep the open section in view where the row scrolls sideways.
  useEffect(() => {
    const row = ref.current;
    const open = row?.querySelector<HTMLElement>("[aria-current]");
    if (row && open)
      row.scrollLeft =
        open.offsetLeft - (row.clientWidth - open.offsetWidth) / 2;
  }, [pathname]);

  return (
    <nav className="wk-nav" aria-label="Workspace sections" ref={ref}>
      <div>
        {WORKSPACE_SECTIONS.map(({ key, href, shortLabel, icon }) => {
          const Icon = icons[icon];
          // /favorites and /recent show the same sections.
          const open = pathname === href || pathname === `/${key}`;
          return (
            <Link
              key={key}
              href={href}
              data-section={key}
              aria-current={open ? "page" : undefined}
            >
              <Icon aria-hidden="true" />
              {shortLabel}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
