"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { useDeferredValue, useEffect, useState } from "react";
import {
  HOME_CATEGORIES,
  searchHome,
  type HomeBrief,
  type HomeCategory,
} from "@utilora/tool-registry/home";
import { loadHomeList, readViewed, resolveHome } from "@/lib/home-browser";
import { HomeTiles } from "./art";

export function HomeSearchBox() {
  const router = useRouter();
  return (
    <form
      role="search"
      className="grad-tools"
      action="/home/search"
      onSubmit={(e) => {
        e.preventDefault();
        const q = String(new FormData(e.currentTarget).get("q") ?? "").trim();
        router.push(`/home/search${q ? `?q=${encodeURIComponent(q)}` : ""}`);
      }}
    >
      <label className="grad-search">
        <span className="sr-only">Search ZappyKit Home</span>
        <Search size={20} aria-hidden />
        <input
          type="search"
          name="q"
          placeholder="Search modern kitchen, oak floor, courtyard"
        />
      </label>
    </form>
  );
}

export function RecentHome() {
  const [items, setItems] = useState<HomeBrief[]>([]);
  useEffect(() => {
    resolveHome(readViewed().slice(0, 6)).then(setItems);
  }, []);
  if (!items.length) return null;
  return (
    <section aria-labelledby="hom-recent">
      <div className="grad-head">
        <h2 id="hom-recent">Recently viewed</h2>
        <Link href="/home/projects">Saved ideas and projects</Link>
      </div>
      <HomeTiles items={items} small />
    </section>
  );
}

type Group = { slug: HomeCategory; title: string; found: HomeBrief[] };
export function HomeSearchAll() {
  const [q, setQ] = useState("");
  const [groups, setGroups] = useState<Group[]>();
  const [failed, setFailed] = useState(false);
  const query = useDeferredValue(q.trim());
  useEffect(() => {
    setQ((new URLSearchParams(location.search).get("q") ?? "").slice(0, 160));
  }, []);
  useEffect(() => {
    if (query.length < 2) return void setGroups(undefined);
    let live = true;
    Promise.all(
      HOME_CATEGORIES.map(async (c) => ({
        slug: c.slug,
        title: c.title,
        found: searchHome(await loadHomeList(c.slug), query),
      })),
    ).then(
      (g) => live && setGroups(g),
      () => live && setFailed(true),
    );
    return () => {
      live = false;
    };
  }, [query]);
  const total = groups?.reduce((n, g) => n + g.found.length, 0) ?? 0;
  return (
    <>
      <div className="grad-tools">
        <label className="grad-search">
          <span className="sr-only">Search all of ZappyKit Home</span>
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
          : query.length < 2
            ? "Type two letters or more."
            : !groups
              ? "Searching…"
              : `${total.toLocaleString("en")} results`}
      </p>
      {groups && !total && (
        <p className="grad-empty">
          Nothing matches. Bedrooms, storeys and floor area only match entries
          whose source states them. Try fewer words, or{" "}
          <Link href="/home/planner">draw the layout yourself</Link>.
        </p>
      )}
      {groups
        ?.filter((g) => g.found.length)
        .sort((a, b) => b.found.length - a.found.length)
        .map((g) => (
          <section key={g.slug}>
            <div className="grad-head">
              <h2>{g.title}</h2>
              <Link href={`/home/${g.slug}?q=${encodeURIComponent(query)}`}>
                See all {g.found.length.toLocaleString("en")}
              </Link>
            </div>
            <HomeTiles items={g.found.slice(0, 6)} small />
          </section>
        ))}
    </>
  );
}
