import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { AdSlot } from "@/components/ads/ad-slot";
import { AgentNav } from "./agent-nav";

export function AgentShell({ children }: { children: ReactNode }) {
  return (
    <div className="docs-shell docs-shell-agent">
      <aside className="docs-sidebar">
        <AgentNav />
      </aside>
      <div className="docs-main">
        <details className="docs-mobile-nav">
          <summary>
            Agent Hub navigation
            <ChevronDown size={16} aria-hidden="true" />
          </summary>
          <AgentNav />
        </details>
        {children}
        <AdSlot placement="article_end" pageType="docs" contentLength={1200} />
      </div>
    </div>
  );
}
