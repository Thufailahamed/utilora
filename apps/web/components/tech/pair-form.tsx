"use client";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { TechSearch } from "./search-box";

type Side = { slug: string; name: string } | null;
/** Two product pickers whose choice lives in the address. */
export function PairForm({
  path,
  a,
  b,
  category,
  labels = ["First part", "Second part"],
}: {
  path: string;
  a: Side;
  b: Side;
  category?: string;
  labels?: [string, string];
}) {
  const router = useRouter();
  const go = (x: string | undefined, y: string | undefined) => {
    const p = new URLSearchParams({ ...(x && { a: x }), ...(y && { b: y }) });
    router.push(`${path}${p.size ? `?${p}` : ""}`, { scroll: false });
  };
  return (
    <div className="tc-split tc-pairs">
      {([a, b] as const).map((side, i) => (
        <div key={i} className="tc-panel tc-form">
          <strong>{labels[i]}</strong>
          {side ? (
            <span className="tc-picked">
              {side.name}
              <button
                type="button"
                className="tc-round"
                aria-label={`Remove ${side.name}`}
                onClick={() =>
                  i ? go(a?.slug, undefined) : go(undefined, b?.slug)
                }
              >
                <X size={17} aria-hidden />
              </button>
            </span>
          ) : (
            <TechSearch
              category={category}
              label="Search by name"
              onPick={(h) => (i ? go(a?.slug, h.slug) : go(h.slug, b?.slug))}
            />
          )}
        </div>
      ))}
    </div>
  );
}
