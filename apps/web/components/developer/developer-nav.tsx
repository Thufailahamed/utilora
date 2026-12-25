"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Search } from "lucide-react";
import { developerNav, developerSearchIndex } from "@/lib/developer-nav";

export function DeveloperNav({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const current = pathname.replace(/^\/developers\/?/, "").replace(/\/$/, "");
  const [query, setQuery] = useState("");
  const trimmed = query.trim().toLowerCase();
  const results = useMemo(() => {
    if (!trimmed) return [];
    return developerSearchIndex
      .filter(
        (item) =>
          item.label.toLowerCase().includes(trimmed) ||
          item.slug.toLowerCase().includes(trimmed) ||
          (item.description ?? "").toLowerCase().includes(trimmed),
      )
      .slice(0, 8);
  }, [trimmed]);

  return (
    <div>
      <div className="docs-search">
        <Search size={15} aria-hidden="true" />
        <input
          type="search"
          aria-label="Search documentation"
          placeholder="Search docs & tools…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
        {trimmed && (
          <div
            className="docs-search-results"
            role="listbox"
            aria-label="Documentation search results"
          >
            {results.length === 0 ? (
              <div className="docs-search-empty">No matching docs.</div>
            ) : (
              results.map((item) => (
                <Link
                  key={item.slug}
                  href={`/developers/${item.slug}`}
                  onClick={() => {
                    setQuery("");
                    onNavigate?.();
                  }}
                >
                  {item.label}
                  <span>/{item.slug}</span>
                </Link>
              ))
            )}
          </div>
        )}
      </div>

      {!trimmed &&
        developerNav.map((group) => (
          <div className="docs-nav-group" key={group.title}>
            <h2>{group.title}</h2>
            <ul>
              {group.items.map((item) => (
                <li key={item.slug}>
                  <Link
                    href={`/developers/${item.slug}`}
                    aria-current={current === item.slug ? "page" : undefined}
                    onClick={onNavigate}
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
    </div>
  );
}
