import type { Metadata } from "next";
import { OG_IMAGE } from "@/lib/seo";
import { notFound } from "next/navigation";
import { getTool, registry } from "@utilora/tool-registry";
import { Breadcrumbs } from "@/components/ui/primitives";
import { DocHeader } from "@/components/developer/docs-shell";
import { agentPages } from "@/lib/agent-content";
import { AgentShell } from "@/components/agents/agent-shell";
import { AgentToolDirectory } from "@/components/agents/agent-tool-directory";
import {
  AgentDocView,
  AgentToolDetailView,
} from "@/components/agents/agent-views";

export const dynamicParams = false;

export function generateStaticParams() {
  return [
    { slug: ["tools"] },
    ...registry.map((tool) => ({ slug: ["tools", tool.id] })),
    ...Object.keys(agentPages).map((key) => ({ slug: [key] })),
  ];
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const key = slug.join("/");
  if (key === "tools")
    return {
      title: "Agent tool directory",
      description:
        "Searchable directory of ZappyKit tools for AI agents with canonical names, schemas and examples.",
      alternates: { canonical: "/agents/tools" },
      openGraph: {
        title: "Agent tool directory | ZappyKit",
        description:
          "Searchable directory of ZappyKit tools for AI agents with canonical names, schemas and examples.",
        url: "/agents/tools",
        images: [OG_IMAGE],
      },
    };
  if (slug[0] === "tools" && slug.length === 2) {
    const tool = getTool(slug[1] ?? "");
    if (!tool) return {};
    const description = `Agent/MCP reference for ${tool.name}: ${tool.agentDescription}`;
    return {
      title: `${tool.name} — agent tool`,
      description,
      alternates: { canonical: `/agents/tools/${tool.id}` },
      openGraph: {
        title: `${tool.name} — agent tool | ZappyKit`,
        description,
        url: `/agents/tools/${tool.id}`,
        images: [OG_IMAGE],
      },
      twitter: {
        card: "summary_large_image",
        title: `${tool.name} — agent tool | ZappyKit`,
        description,
        images: [OG_IMAGE.url],
      },
    };
  }
  const page = agentPages[key];
  if (!page) return {};
  return {
    title: `${page.title} — Agent Hub`,
    description: page.lead,
    alternates: { canonical: `/agents/${key}` },
    openGraph: {
      title: `${page.title} — Agent Hub | ZappyKit`,
      description: page.lead,
      url: `/agents/${key}`,
      images: [OG_IMAGE],
    },
  };
}

export default async function AgentCatchAllPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const key = slug.join("/");

  if (key === "tools") {
    return (
      <AgentShell>
        <Breadcrumbs
          items={[
            { label: "Home", href: "/" },
            { label: "Agent Hub", href: "/agents" },
            { label: "Agent tools" },
          ]}
        />
        <DocHeader
          eyebrow="Agent Hub"
          title="Agent tool directory"
          lead="Every published tool is available to agents with the same canonical ID over MCP and REST. Search by task, filter by environment and open a tool to inspect schemas, examples, permissions and limitations."
        />
        <div style={{ marginTop: 24 }}>
          <AgentToolDirectory />
        </div>
      </AgentShell>
    );
  }

  if (slug[0] === "tools" && slug.length === 2) {
    const tool = getTool(slug[1] ?? "");
    if (!tool) notFound();
    return <AgentToolDetailView tool={tool} />;
  }

  if (agentPages[key]) return <AgentDocView slug={key} />;
  notFound();
}
