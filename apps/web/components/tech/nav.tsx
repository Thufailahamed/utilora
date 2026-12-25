"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronDown, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { TECH_CATEGORIES } from "@utilora/tech-engine/categories";
import { compareSlug } from "@utilora/tech-engine/compare";
import { useList, writeList } from "@/lib/tech/store";
import { TechSearch } from "./search-box";

const LINKS = [
  ["/tech/compare", "Compare"],
  ["/tech/benchmarks", "Benchmarks"],
  ["/tech/finder", "Finder"],
  ["/tech/pc-builder", "PC builder"],
  ["/tech/ai-hardware", "AI hardware"],
  ["/tech/tools", "Calculators"],
  ["/tech/guides", "Guides"],
  ["/tech/saved", "Saved"],
] as const;
const GROUPS = [...new Set(TECH_CATEGORIES.map((c) => c.group))];

export function TechNav() {
  const path = usePathname();
  const menu = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    if (menu.current) menu.current.open = false;
  }, [path]);
  useEffect(() => {
    const close = (e: Event) => {
      const m = menu.current;
      if (!m?.open) return;
      if (
        e instanceof KeyboardEvent
          ? e.key === "Escape"
          : !m.contains(e.target as Node)
      ) {
        m.open = false;
        if (e instanceof KeyboardEvent) m.querySelector("summary")?.focus();
      }
    };
    addEventListener("keydown", close);
    addEventListener("pointerdown", close);
    return () => {
      removeEventListener("keydown", close);
      removeEventListener("pointerdown", close);
    };
  }, []);
  return (
    <div className="tc-nav">
      <nav aria-label="Tech">
        <Link href="/tech" aria-current={path === "/tech" ? "page" : undefined}>
          Tech
        </Link>
        <details ref={menu}>
          <summary>
            Products <ChevronDown size={15} aria-hidden />
          </summary>
          <div className="tc-menu">
            {GROUPS.map((g) => (
              <div key={g}>
                <p>{g}</p>
                <ul>
                  {TECH_CATEGORIES.filter((c) => c.group === g).map((c) => (
                    <li key={c.slug}>
                      <Link href={`/tech/${c.slug}`} prefetch={false}>
                        {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </details>
        {LINKS.map(([href, label]) => (
          <Link
            key={href}
            href={href}
            aria-current={path.startsWith(href) ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      {path !== "/tech" && path !== "/tech/search" && <TechSearch />}
    </div>
  );
}

/** Follows the reader until the comparison is opened or cleared. */
export function CompareTray() {
  const list = useList("compare");
  const path = usePathname();
  if (
    !list.length ||
    path.startsWith("/tech/compare") ||
    path.startsWith("/tech/embed")
  )
    return null;
  return (
    <aside className="tc-tray" aria-label="Comparison">
      <ul>
        {list.map((x) => (
          <li key={x.s}>
            <span>{x.n}</span>
            <button
              type="button"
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
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => writeList("compare", [])}>
        Clear
      </button>
      {list.length > 1 ? (
        <Link
          className="grad-cta"
          href={`/tech/compare/${compareSlug(list.map((x) => x.s))}`}
        >
          Compare {list.length}
        </Link>
      ) : (
        <Link className="grad-cta" href="/tech/compare">
          Add another
        </Link>
      )}
    </aside>
  );
}
