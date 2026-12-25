"use client";
import { useRouter } from "next/navigation";
import { X } from "lucide-react";
import { compareSlug } from "@utilora/tech-engine/compare";
import { techCategory } from "@utilora/tech-engine/categories";
import { useList, writeList } from "@/lib/tech/store";
import { TechSearch } from "./search-box";

/** Picks two to six products of one kind. */
export function CompareStart() {
  const list = useList("compare");
  const router = useRouter();
  const kind = list[0]?.c;
  const open = () =>
    router.push(`/tech/compare/${compareSlug(list.map((x) => x.s))}`);
  return (
    <div className="tc-panel tc-form">
      <TechSearch
        key={list.length}
        category={kind}
        label={
          kind
            ? `Add another ${techCategory(kind)!.one}`
            : "Add the first product"
        }
        onPick={(h) => {
          if (list.length < 6 && !list.some((x) => x.s === h.slug))
            writeList("compare", [
              ...list,
              { s: h.slug, n: h.name, c: h.category },
            ]);
        }}
      />
      {list.length > 0 ? (
        <ol className="tc-chips">
          {list.map((x) => (
            <li key={x.s}>
              <span>
                {x.n}
                <button
                  type="button"
                  className="tc-x"
                  aria-label={`Remove ${x.n}`}
                  onClick={() =>
                    writeList(
                      "compare",
                      list.filter((y) => y.s !== x.s),
                    )
                  }
                >
                  <X size={15} aria-hidden />
                </button>
              </span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="tc-small">
          Search for a name or a part number. You can also press the compare
          button on any product.
        </p>
      )}
      <div className="tc-actions">
        <button
          type="button"
          className="grad-cta"
          disabled={list.length < 2}
          onClick={open}
        >
          Compare {list.length > 1 ? list.length : ""}
        </button>
        {list.length > 0 && (
          <button type="button" onClick={() => writeList("compare", [])}>
            Clear
          </button>
        )}
      </div>
    </div>
  );
}
export function AddToCompare({
  slugs,
  category,
}: {
  slugs: string[];
  category: string;
}) {
  const router = useRouter();
  return (
    <TechSearch
      category={category}
      label={`Add a ${techCategory(category)!.one}`}
      onPick={(h) =>
        router.push(`/tech/compare/${compareSlug([...slugs, h.slug])}`)
      }
    />
  );
}
