import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTool } from "@utilora/tool-registry";
import { AdSlot } from "@/components/ads/ad-slot";
import {
  developerSearchIndex,
  findDeveloperNavItem,
} from "@/lib/developer-nav";
import { developerPages } from "@/lib/developer-content";
import { DeveloperDocView } from "@/components/developer/doc-page";
import {
  ApiReferenceView,
  DeveloperDashboardView,
  DeveloperToolsCatalog,
  ExecutionsView,
  PlaygroundView,
  ToolContractView,
  UsageView,
} from "@/components/developer/custom-pages";

export const dynamicParams = false;

export function generateStaticParams() {
  return developerSearchIndex.map((item) => ({
    slug: item.slug.split("/"),
  }));
}

const noIndexSlugs = new Set([
  "playground",
  "dashboard",
  "api-keys",
  "usage",
  "executions",
  "settings",
]);

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const key = slug.join("/");
  if (key.startsWith("tools/") && slug.length === 2) {
    const tool = getTool(slug[1] ?? "");
    if (!tool) return {};
    return {
      title: `${tool.name} contract`,
      description: `${tool.agentDescription} Input schema, output schema, examples and interfaces.`,
      alternates: { canonical: `/developers/tools/${tool.id}` },
    };
  }
  const item = findDeveloperNavItem(key);
  const page = developerPages[key];
  if (!item || !page) return {};
  return {
    title: page.title,
    description: page.lead,
    alternates: { canonical: `/developers/${key}` },
    robots: noIndexSlugs.has(key)
      ? { index: false, follow: true }
      : { index: true, follow: true },
  };
}

export default async function DeveloperCatchAllPage({
  params,
}: {
  params: Promise<{ slug: string[] }>;
}) {
  const { slug } = await params;
  const key = slug.join("/");

  if (key === "tools") return <DeveloperToolsCatalog />;
  if (key.startsWith("tools/") && slug.length === 2) {
    const tool = getTool(slug[1] ?? "");
    if (!tool) notFound();
    return (
      <>
        <ToolContractView tool={tool} />
        <AdSlot placement="article_end" pageType="docs" contentLength={4000} />
      </>
    );
  }
  if (key === "api-reference") return <ApiReferenceView />;
  if (key === "playground") return <PlaygroundView />;
  if (key === "dashboard") return <DeveloperDashboardView />;
  if (key === "usage") return <UsageView />;
  if (key === "executions") return <ExecutionsView />;

  if (developerPages[key]) {
    const page = developerPages[key]!;
    const contentLength = [
      page.lead,
      ...page.sections.flatMap((section) => [
        section.title,
        ...(section.paragraphs ?? []),
        ...(section.bullets ?? []),
      ]),
    ].join(" ").length;
    return (
      <>
        <DeveloperDocView slug={key} />
        <AdSlot
          placement="article_end"
          pageType="docs"
          contentLength={contentLength}
        />
      </>
    );
  }
  notFound();
}
