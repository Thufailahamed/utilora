"use client";

import Link from "next/link";
import { ArrowRight, Clock } from "lucide-react";
import {
  getCatalogTool as getTool,
  type CatalogTool as RegisteredTool,
} from "@utilora/tool-registry/catalog";
import { readRecents, useLocalValue } from "@/lib/local-store";
import { ToolCard } from "@/components/cards";
import { SectionHeading } from "@/components/ui/primitives";

export function HomeRecentlyUsed() {
  const recentIds = useLocalValue(readRecents, []);
  const tools = recentIds
    .map((id) => getTool(id))
    .filter((tool): tool is RegisteredTool => Boolean(tool))
    .slice(0, 4);
  if (tools.length === 0) return null;
  return (
    <section
      className="home-section home-section-compact"
      aria-labelledby="recent-heading"
    >
      <SectionHeading
        id="recent-heading"
        eyebrow="On this device"
        title="Recently used tools"
        action={
          <Link
            href="/workspace/recent"
            className="button button-ghost button-small"
          >
            <Clock size={15} aria-hidden="true" />
            View all recent
            <ArrowRight size={15} aria-hidden="true" />
          </Link>
        }
      />
      <div className="quick-tools-grid">
        {tools.map((tool) => (
          <ToolCard key={tool.id} tool={tool} />
        ))}
      </div>
    </section>
  );
}
