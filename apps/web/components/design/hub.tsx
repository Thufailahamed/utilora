"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";
import {
  creditLine,
  DESIGN_CATEGORIES,
  LISTED,
  PACKED,
  searchListed,
  searchNames,
  type DesignCategory,
  type ListedCategory,
} from "@utilora/tool-registry/design";
import { searchEffects } from "@utilora/tool-registry/effects";
import { loadEffects } from "@/lib/effect-browser";
import { CopyButton } from "@/components/ui/copy-button";
import {
  loadIndex,
  loadList,
  readDesignList,
  resolveEffect,
  resolveKeys,
  toggleFavorite,
  type Resolved,
} from "@/lib/design-browser";
import { ListedArt, VectorArt } from "./art";

export function HubSearch() {
  const router = useRouter();
  const [q, setQ] = useState("");
  return (
    <form
      className="grad-tools"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        router.push(`/design/search?q=${encodeURIComponent(q)}`);
      }}
    >
      <label className="grad-search">
        <span className="sr-only">Search all design resources</span>
        <Search size={20} aria-hidden />
        <input
          type="search"
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="Search everything"
        />
      </label>
      <button className="grad-cta">Search</button>
    </form>
  );
}

export function ResolvedCard({ item }: { item: Resolved }) {
  const category = item.key.split("/")[0] as ListedCategory;
  return (
    <Link href={item.href} prefetch={false}>
      {item.vector ? (
        <span className="dsn-saved-vector">
          <VectorArt vector={item.vector} size={72} />
        </span>
      ) : item.poster ? (
        <img
          className="dsn-image"
          src={item.poster}
          alt=""
          width={720}
          height={450}
          loading="lazy"
        />
      ) : (
        item.item && <ListedArt category={category} item={item.item} />
      )}
      <span>{item.name}</span>
    </Link>
  );
}

export function Recent() {
  const [items, setItems] = useState<Resolved[]>([]);
  useEffect(() => {
    resolveKeys(readDesignList("recent").slice(0, 8)).then(setItems);
  }, []);
  if (!items.length) return null;
  return (
    <section aria-labelledby="dsn-recent">
      <div className="grad-head">
        <h2 id="dsn-recent">Recently viewed</h2>
        <Link href="/design/favorites">Saved resources</Link>
      </div>
      <ul className="grad-grid dsn-grid is-small">
        {items.map((r) => (
          <li key={r.key}>
            <ResolvedCard item={r} />
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Favorites() {
  const [items, setItems] = useState<Resolved[]>();
  useEffect(() => {
    resolveKeys(readDesignList("favorites")).then(setItems);
  }, []);
  if (!items) return <p role="status">Loading…</p>;
  if (!items.length)
    return (
      <p className="grad-empty">
        Nothing saved yet. Use the heart on any resource.{" "}
        <Link href="/design">Browse the library</Link>
      </p>
    );
  const credits = items
    .map((r) =>
      creditLine({
        name: r.name,
        author: r.author,
        license: r.license,
        sourceUrl: r.set?.sourceUrl ?? `${location.origin}${r.href}`,
      }),
    )
    .join("\n");
  return (
    <>
      <div className="grad-bar">
        <CopyButton text={credits} label="Copy all credits" />
      </div>
      <ul className="grad-grid dsn-grid is-small">
        {items.map((r) => (
          <li key={r.key}>
            <ResolvedCard item={r} />
            <button
              onClick={() => {
                toggleFavorite(r.key);
                setItems(items.filter((x) => x.key !== r.key));
              }}
              aria-label={`Remove ${r.name}`}
            >
              Remove
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}

const GROUPS: { slug: DesignCategory | "effects"; title: string }[] = [
  ...DESIGN_CATEGORIES,
  { slug: "effects", title: "Effects" },
];
type Group = {
  category: DesignCategory | "effects";
  total: number;
  top: Resolved[];
};
export function SearchAll() {
  const [q, setQ] = useState("");
  const [groups, setGroups] = useState<Group[]>();
  const [failed, setFailed] = useState(false);
  const query = useDeferredValue(q);
  useEffect(() => {
    setQ(new URLSearchParams(location.search).get("q") ?? "");
  }, []);
  useEffect(() => {
    if (query.trim().length < 2) {
      setGroups(undefined);
      return;
    }
    let live = true;
    const run = async (): Promise<Group[]> =>
      Promise.all([
        ...LISTED.map(async (category) => {
          const hits = searchListed(await loadList(category), query);
          return {
            category,
            total: hits.length,
            top: hits.slice(0, 6).map((item) => ({
              key: `${category}/${item.id}`,
              name: item.name,
              author: item.author,
              license: item.license,
              href: `/design/${category}/${item.id}`,
              item,
            })),
          };
        }),
        ...PACKED.map(async (category) => {
          const hits = searchNames(await loadIndex(category), query);
          return {
            category,
            total: hits.length,
            top: await resolveKeys(
              hits.slice(0, 6).map((h) => `${category}/${h.set}/${h.name}`),
            ),
          };
        }),
        loadEffects().then((all): Group => {
          const hits = searchEffects(all, { q: query });
          return {
            category: "effects",
            total: hits.length,
            top: hits.slice(0, 6).map(resolveEffect),
          };
        }),
      ]);
    run().then(
      (g) => live && setGroups(g),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [query]);
  const found = groups?.filter((g) => g.total);
  return (
    <>
      <div className="grad-tools">
        <label className="grad-search">
          <span className="sr-only">Search all design resources</span>
          <Search size={20} aria-hidden />
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search everything"
          />
        </label>
      </div>
      <p role="status" className="dsn-count">
        {failed
          ? "Search did not load. Check your connection."
          : query.trim().length < 2
            ? "Type two letters or more."
            : !groups
              ? "Searching…"
              : `${groups.reduce((n, g) => n + g.total, 0).toLocaleString("en")} results`}
      </p>
      {GROUPS.map((c) => {
        const group = found?.find((g) => g.category === c.slug);
        return (
          group && (
            <section key={c.slug}>
              <div className="grad-head">
                <h2>{c.title}</h2>
                <Link href={`/design/${c.slug}?q=${encodeURIComponent(query)}`}>
                  See all {group.total.toLocaleString("en")}
                </Link>
              </div>
              <ul className="grad-grid dsn-grid is-small">
                {group.top.map((r) => (
                  <li key={r.key}>
                    <ResolvedCard item={r} />
                  </li>
                ))}
              </ul>
            </section>
          )
        );
      })}
    </>
  );
}
