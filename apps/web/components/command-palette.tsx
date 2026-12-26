"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  Clock,
  Compass,
  Search,
  Star,
  TrendingUp,
} from "lucide-react";
import {
  getCatalogTool as getTool,
  searchCatalogCategories as searchCategories,
  searchCatalogTools as searchTools,
} from "@utilora/tool-registry/catalog";
import { Dialog } from "@/components/ui/dialog";
import { getCategoryIcon, getToolIcon } from "@/lib/tool-icons";
import { popularTools, quickLinks } from "@/lib/navigation";
import {
  readFavorites,
  readRecentSearches,
  readRecents,
  recordRecentSearch,
  useLocalValue,
} from "@/lib/local-store";
import { highlightParts, toolHref } from "@/lib/format";

type CommandItem = {
  id: string;
  group: string;
  label: string;
  description?: string;
  href?: string;
  search?: string;
  icon: "tool" | "category" | "page" | "recent" | "favorite" | "search";
  iconKey?: string;
};

function Highlight({ text, query }: { text: string; query: string }) {
  return (
    <>
      {highlightParts(text, query).map((part, index) =>
        part.match ? <mark key={index}>{part.text}</mark> : part.text,
      )}
    </>
  );
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const recentIds = useLocalValue(readRecents, []);
  const favoriteIds = useLocalValue(readFavorites, []);
  const recentSearches = useLocalValue(readRecentSearches, []);

  useEffect(() => {
    function openPalette() {
      setQuery("");
      setActiveIndex(0);
      setOpen(true);
    }
    function onKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        if (open) setOpen(false);
        else openPalette();
      }
    }
    window.addEventListener("utilora:open-search", openPalette);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("utilora:open-search", openPalette);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const groups = useMemo<{ label: string; items: CommandItem[] }[]>(() => {
    const trimmed = query.trim();
    const toolItem = (
      id: string,
      group: string,
      icon: CommandItem["icon"],
    ): CommandItem | null => {
      const tool = getTool(id);
      if (!tool) return null;
      return {
        id: `${group}-${tool.id}`,
        group,
        label: tool.name,
        description: tool.description,
        href: toolHref(tool),
        icon,
        iconKey: tool.id,
      };
    };
    if (!trimmed) {
      const recentTools = recentIds
        .map((id) => toolItem(id, "Recent tools", "recent"))
        .filter((item): item is CommandItem => Boolean(item))
        .slice(0, 4);
      const favoriteTools = favoriteIds
        .map((id) => toolItem(id, "Favorites", "favorite"))
        .filter((item): item is CommandItem => Boolean(item))
        .slice(0, 4);
      const popular = popularTools
        .map((id) => toolItem(id, "Editor’s picks", "tool"))
        .filter((item): item is CommandItem => Boolean(item))
        .slice(0, 5);
      const result: { label: string; items: CommandItem[] }[] = [];
      if (recentSearches.length)
        result.push({
          label: "Recent searches",
          items: recentSearches.slice(0, 5).map((text, index) => ({
            id: `recent-search-${index}`,
            group: "Recent searches",
            label: text,
            description: "Search again",
            search: text,
            icon: "search",
          })),
        });
      if (recentTools.length)
        result.push({ label: "Recent tools", items: recentTools });
      if (favoriteTools.length)
        result.push({ label: "Favorites", items: favoriteTools });
      result.push({ label: "Editor’s picks", items: popular });
      result.push({
        label: "Jump to",
        items: quickLinks.slice(0, 6).map((link, index) => ({
          id: `jump-${index}`,
          group: "Jump to",
          label: link.label,
          description: link.description,
          href: link.href,
          icon: "page",
        })),
      });
      return result;
    }

    const q = trimmed.toLowerCase();
    const tools = searchTools(trimmed)
      .slice(0, 8)
      .map((tool) => toolItem(tool.id, "Tools", "tool"))
      .filter((item): item is CommandItem => Boolean(item));
    const categoryItems: CommandItem[] = searchCategories(trimmed)
      .slice(0, 5)
      .map((category) => ({
        id: `category-${category.id}`,
        group: "Categories",
        label: category.name,
        description: category.summary,
        href: `/${category.slug}`,
        icon: "category",
        iconKey: category.id,
      }));
    const pageItems: CommandItem[] = quickLinks
      .filter(
        (link) =>
          link.label.toLowerCase().includes(q) ||
          (link.description ?? "").toLowerCase().includes(q),
      )
      .slice(0, 4)
      .map((link, index) => ({
        id: `page-${index}`,
        group: "Pages",
        label: link.label,
        description: link.description,
        href: link.href,
        icon: "page",
      }));
    const all: { label: string; items: CommandItem[] }[] = [
      { label: "Tools", items: tools },
      { label: "Categories", items: categoryItems },
      { label: "Pages", items: pageItems },
      {
        label: "Search",
        items: [
          {
            id: "see-all",
            group: "Search",
            label: `See all results for “${trimmed}”`,
            description: "Open the full search page with filters",
            href: `/search?q=${encodeURIComponent(trimmed)}`,
            icon: "search",
          },
        ],
      },
    ];
    return all.filter((group) => group.items.length > 0);
  }, [query, recentIds, favoriteIds, recentSearches]);

  const flatItems = useMemo(
    () => groups.flatMap((group) => group.items),
    [groups],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query, open]);

  useEffect(() => {
    if (!open) return;
    const active = document.getElementById(`command-item-${activeIndex}`);
    active?.scrollIntoView({ block: "nearest" });
  }, [activeIndex, open]);

  function choose(item: CommandItem) {
    if (query.trim() && item.icon !== "search") recordRecentSearch(query);
    if (item.search) {
      setQuery(item.search);
      inputRef.current?.focus();
      return;
    }
    if (item.href) {
      setOpen(false);
      router.push(item.href);
    }
  }

  function itemIcon(item: CommandItem) {
    if (item.icon === "category" || item.icon === "page")
      return getCategoryIcon(
        item.icon === "page" ? "explore" : (item.iconKey ?? ""),
      );
    if (item.icon === "recent") return Clock;
    if (item.icon === "favorite") return Star;
    if (item.icon === "search") return Search;
    if (item.iconKey) return getToolIcon(item.iconKey);
    return Compass;
  }

  let runningIndex = -1;

  return (
    <Dialog
      open={open}
      onClose={() => setOpen(false)}
      title="Universal search"
      description="Find tools, categories, collections and workspace pages. Use arrow keys to navigate and Enter to open."
      size="large"
      className="command-dialog"
    >
      <div className="command-input-wrap">
        <Search size={20} aria-hidden="true" />
        <input
          ref={inputRef}
          data-autofocus
          role="combobox"
          aria-expanded="true"
          aria-controls="command-results"
          aria-activedescendant={
            flatItems[activeIndex] ? `command-item-${activeIndex}` : undefined
          }
          aria-label="Search ZappyKit"
          placeholder="Search tools, categories and pages…"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "ArrowDown") {
              event.preventDefault();
              setActiveIndex((index) =>
                flatItems.length ? (index + 1) % flatItems.length : 0,
              );
            } else if (event.key === "ArrowUp") {
              event.preventDefault();
              setActiveIndex((index) =>
                flatItems.length
                  ? (index - 1 + flatItems.length) % flatItems.length
                  : 0,
              );
            } else if (event.key === "Enter") {
              event.preventDefault();
              const item = flatItems[activeIndex];
              if (item) choose(item);
            }
          }}
          autoComplete="off"
          spellCheck={false}
        />
        {query && (
          <button
            type="button"
            className="command-clear"
            onClick={() => {
              setQuery("");
              inputRef.current?.focus();
            }}
          >
            Clear
          </button>
        )}
      </div>

      <div id="command-results" className="command-results" role="listbox">
        {flatItems.length === 0 ? (
          <div className="command-empty">
            <strong>No matches for “{query}”</strong>
            <p>
              Try a task like “JSON”, “image size” or “percentage”, or browse{" "}
              <Link href="/explore">all divisions</Link>.
            </p>
            <div className="command-suggestions">
              {["percentage", "json formatter", "qr code", "word count"].map(
                (suggestion) => (
                  <button
                    type="button"
                    key={suggestion}
                    className="chip"
                    onClick={() => {
                      setQuery(suggestion);
                      inputRef.current?.focus();
                    }}
                  >
                    {suggestion}
                  </button>
                ),
              )}
            </div>
          </div>
        ) : (
          groups.map((group) => (
            <div className="command-group" key={group.label}>
              <div className="command-group-label">
                {group.label === "Editor’s picks" && (
                  <TrendingUp size={13} aria-hidden="true" />
                )}
                {group.label}
              </div>
              {group.items.map((item) => {
                runningIndex += 1;
                const index = runningIndex;
                const Icon = itemIcon(item);
                const active = index === activeIndex;
                return (
                  <button
                    type="button"
                    key={item.id}
                    id={`command-item-${index}`}
                    role="option"
                    aria-selected={active}
                    className={`command-item${active ? " is-active" : ""}`}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => choose(item)}
                  >
                    <span className="command-item-icon" aria-hidden="true">
                      <Icon size={18} />
                    </span>
                    <span className="command-item-copy">
                      <strong>
                        <Highlight text={item.label} query={query} />
                      </strong>
                      {item.description && (
                        <span>
                          <Highlight text={item.description} query={query} />
                        </span>
                      )}
                    </span>
                    <ArrowRight
                      className="command-item-arrow"
                      size={16}
                      aria-hidden="true"
                    />
                  </button>
                );
              })}
            </div>
          ))
        )}
      </div>
      <div className="command-footer" aria-hidden="true">
        <span>
          <kbd className="kbd">↑</kbd>
          <kbd className="kbd">↓</kbd> navigate
        </span>
        <span>
          <kbd className="kbd">Enter</kbd> open
        </span>
        <span>
          <kbd className="kbd">Esc</kbd> close
        </span>
      </div>
    </Dialog>
  );
}
