import Link from "next/link";
import { ArrowLeft, ArrowRight, SearchX } from "lucide-react";
import type { ReactNode } from "react";
import { AdSlot } from "@/components/ads/ad-slot";
import { EmptyState } from "@/components/ui/primitives";
import type { Query } from "@/lib/deals/server";
import type { Category, Listing } from "@/lib/deals/types";
import { DealGrid, Sponsored } from "./card";
import { Filters } from "./filters";

export const flat = (query: Query) =>
  Object.fromEntries(
    Object.entries(query).filter(
      (e): e is [string, string] =>
        typeof e[1] === "string" && e[1] !== "" && e[1].length <= 200,
    ),
  );
/** Filtered and later pages repeat other pages, so search engines skip them. */
export const isPlain = (query: Query) =>
  Object.keys(flat(query)).filter((k) => k !== "page").length === 0;

export function DealListing({
  data,
  query,
  path,
  categories,
  hide,
  empty,
  aside,
}: {
  data: Listing;
  query: Query;
  path: string;
  categories: Category[];
  hide?: string[];
  empty?: ReactNode;
  aside?: ReactNode;
}) {
  const current = flat(query);
  const pages = Math.ceil(Math.min(data.total, 4800) / data.size);
  const to = (page: number) => {
    const params = new URLSearchParams(current);
    if (page > 1) params.set("page", String(page));
    else params.delete("page");
    return `${path}${params.size ? `?${params}` : ""}`;
  };
  return (
    <div className="dl-listing">
      <Filters
        current={current}
        categories={categories.map(({ slug, name, parent }) => ({
          slug,
          name,
          parent,
        }))}
        hide={hide}
        total={data.total}
      />
      <div className="dl-results">
        <h2 className="sr-only">Offers</h2>
        <Sponsored deals={data.sponsored} />
        {data.items.length ? (
          <>
            <DealGrid deals={data.items.slice(0, 12)} />
            <AdSlot placement="category_infeed" pageType="category" />
            {data.items.length > 12 && (
              <DealGrid deals={data.items.slice(12)} />
            )}
          </>
        ) : (
          (empty ?? (
            <EmptyState
              icon={<SearchX size={26} />}
              title="No offers match"
              description="Remove a filter, or choose any country."
              actions={
                <Link href="/deals/browse" className="button button-primary">
                  See all offers
                </Link>
              }
            />
          ))
        )}
        {pages > 1 && (
          <nav className="dl-pages" aria-label="Pages">
            {data.page > 1 ? (
              <Link
                href={to(data.page - 1)}
                rel="prev"
                className="button button-secondary"
              >
                <ArrowLeft size={16} aria-hidden="true" />
                Previous
              </Link>
            ) : (
              <span />
            )}
            <span>
              Page {data.page} of {pages}
            </span>
            {data.page < pages ? (
              <Link
                href={to(data.page + 1)}
                rel="next"
                className="button button-secondary"
              >
                Next
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
            ) : (
              <span />
            )}
          </nav>
        )}
        {aside}
      </div>
    </div>
  );
}
