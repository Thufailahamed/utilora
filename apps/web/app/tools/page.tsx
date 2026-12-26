import type { Metadata } from "next";
import { AdSlot } from "@/components/ads/ad-slot";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { ToolsDirectory } from "@/components/tools-directory";
import { parseDirectoryFilters } from "@/lib/filters";
import { registry } from "@utilora/tool-registry";

export const metadata: Metadata = {
  title: "All tools",
  description:
    "Search and filter every published ZappyKit tool by category, task, platform, offline availability and favorites.",
  alternates: { canonical: "/tools" },
};

export default async function ToolsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const initialFilters = parseDirectoryFilters(params);
  return (
    <>
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "All tools" }]}
      />
      <PageHeader
        eyebrow="Tools directory"
        title="Find the right tool for the task."
        description={`Search ${registry.length} published tools across ${new Set(registry.map((tool) => tool.category)).size} live categories. Filter by subcategory, platform, local availability and favorites — the filter state stays in the URL.`}
      />
      <ToolsDirectory initialFilters={initialFilters} />
      <AdSlot
        placement="category_below_content"
        pageType="directory"
        contentLength={5000}
      />
    </>
  );
}
