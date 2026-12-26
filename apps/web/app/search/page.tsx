import type { Metadata } from "next";
import { Breadcrumbs, PageHeader } from "@/components/ui/primitives";
import { SearchExperience } from "@/components/search-experience";
import { parseSearchFilters } from "@/lib/filters";

export const metadata: Metadata = {
  title: "Search",
  description:
    "Search published ZappyKit tools by name, task, alias or category.",
  robots: { index: false, follow: true },
};

export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const initialFilters = parseSearchFilters(params);
  return (
    <div className="content-page">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Search" }]}
      />
      <PageHeader
        eyebrow="Universal search"
        title="Search ZappyKit."
        description="Search every published tool by name, task, format or alias. Use category and platform filters to narrow results. Unfinished or unpublished tools never appear."
      />
      <SearchExperience initialFilters={initialFilters} />
    </div>
  );
}
