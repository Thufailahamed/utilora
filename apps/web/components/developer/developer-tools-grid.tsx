"use client";

import Link from "next/link";
import { ArrowUpRight, Braces } from "lucide-react";
import { Badge } from "@/components/ui/primitives";

export type DeveloperToolCard = {
  id: string;
  categoryName: string;
  version: string;
  name: string;
  description: string;
  fieldsSummary: string;
  hasInputSchema: boolean;
};

export function DeveloperToolsGrid({ tools }: { tools: DeveloperToolCard[] }) {
  return (
    <div className="docs-overview-grid" style={{ marginTop: 16 }}>
      {tools.map((tool) => (
        <Link
          key={tool.id}
          href={`/developers/tools/${tool.id}`}
          prefetch={false}
          className="docs-card"
        >
          <div className="row-between">
            <span className="badge badge-neutral">{tool.categoryName}</span>
            <Badge tone="outline">v{tool.version}</Badge>
          </div>
          <h2>{tool.name}</h2>
          <p>{tool.description}</p>
          <p className="mono" style={{ fontSize: 11.5 }}>
            {tool.fieldsSummary}
          </p>
          <span className="docs-card-link">
            <Braces size={13} aria-hidden="true" />
            {tool.hasInputSchema ? "View contract" : "View tool"}
            <ArrowUpRight size={14} aria-hidden="true" />
          </span>
        </Link>
      ))}
    </div>
  );
}
