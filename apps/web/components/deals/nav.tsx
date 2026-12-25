"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { Bell, Bookmark, MapPin, Search, UserRound } from "lucide-react";
import { COUNTRIES } from "@utilora/deals-engine/catalog";
import { cx } from "@/components/ui/primitives";
import { dealsApi } from "@/lib/deals/client";
import { useDeals } from "./provider";

const RECENT = "utilora.deals.searches";
const LINKS = [
  ["/deals", "Home"],
  ["/deals/browse", "All offers"],
  ["/deals/free", "Free"],
  ["/deals/browse?coupon=1", "Codes"],
  ["/deals/stores", "Stores"],
  ["/deals/collections", "Collections"],
  ["/deals/pc-games", "Game prices"],
] as const;
interface Suggestions {
  deals: { title: string; slug: string; merchant: string }[];
  merchants: { name: string; slug: string; deals: number }[];
  categories: { name: string; slug: string }[];
  terms: string[];
}
const recentSearches = (): string[] => {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(RECENT) ?? "[]");
    return Array.isArray(list)
      ? list.filter((x) => typeof x === "string").slice(0, 6)
      : [];
  } catch {
    return [];
  }
};
function SearchBox() {
  const [trending, setTrending] = useState<string[] | null>(null);
  const router = useRouter();
  const { country } = useDeals();
  const [text, setText] = useState("");
  const [open, setOpen] = useState(false);
  const [found, setFound] = useState<Suggestions | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const box = useRef<HTMLFormElement>(null);
  const listId = useId();

  useEffect(() => {
    const word = text.trim();
    if (word.length < 2) return setFound(null);
    let live = true;
    const timer = setTimeout(() => {
      dealsApi<Suggestions>(`/suggest?q=${encodeURIComponent(word)}`)
        .then((s) => live && setFound(s))
        .catch(() => {});
    }, 160);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [text]);
  useEffect(() => {
    const shut = (e: PointerEvent) =>
      !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("pointerdown", shut);
    return () => document.removeEventListener("pointerdown", shut);
  }, []);
  const find = (word: string) => {
    const q = word.trim();
    if (!q) return;
    try {
      localStorage.setItem(
        RECENT,
        JSON.stringify(
          [q, ...recentSearches().filter((r) => r !== q)].slice(0, 6),
        ),
      );
    } catch {}
    setOpen(false);
    router.push(
      `/deals/search?q=${encodeURIComponent(q)}${country ? `&country=${country}` : ""}`,
    );
  };
  const rows: { group: string; label: string; note?: string; go(): void }[] =
    found
      ? [
          ...found.terms.map((t) => ({
            group: "Search for",
            label: t,
            go: () => {
              setText(t);
              find(t);
            },
          })),
          ...found.deals.map((d) => ({
            group: "Offers",
            label: d.title,
            note: d.merchant,
            go: () => router.push(`/deals/${d.slug}`),
          })),
          ...found.merchants.map((m) => ({
            group: "Stores",
            label: m.name,
            note: `${m.deals}`,
            go: () => router.push(`/deals/store/${m.slug}`),
          })),
          ...found.categories.map((c) => ({
            group: "Categories",
            label: c.name,
            go: () => router.push(`/deals/category/${c.slug}`),
          })),
        ]
      : [
          ...recent.map((r) => ({
            group: "Recent searches",
            label: r,
            go: () => {
              setText(r);
              find(r);
            },
          })),
          ...(trending ?? []).map((t) => ({
            group: "Often searched",
            label: t,
            go: () => {
              setText(t);
              find(t);
            },
          })),
        ];
  const shown = open && rows.length > 0;
  return (
    <form
      ref={box}
      className="dl-search"
      role="search"
      action="/deals/search"
      onSubmit={(e) => {
        e.preventDefault();
        if (shown && rows[active]) {
          setOpen(false);
          rows[active].go();
        } else find(text);
      }}
    >
      <Search size={18} aria-hidden="true" />
      <input
        type="search"
        name="q"
        value={text}
        maxLength={100}
        autoComplete="off"
        placeholder="Search offers, stores and codes"
        aria-label="Search offers"
        role="combobox"
        aria-expanded={shown}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={
          shown && active >= 0 ? `${listId}-${active}` : undefined
        }
        onChange={(e) => {
          setText(e.target.value);
          setActive(-1);
          setOpen(true);
        }}
        onFocus={() => {
          setRecent(recentSearches());
          setOpen(true);
          if (trending) return;
          setTrending([]);
          dealsApi<string[]>("/trending-searches")
            .then(setTrending)
            .catch(() => {});
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") setOpen(false);
          if (e.key === "Tab") setOpen(false);
          if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
          e.preventDefault();
          setOpen(true);
          setActive(
            (a) =>
              (e.key === "ArrowDown"
                ? (a + 1) % rows.length
                : (a <= 0 ? rows.length : a) - 1) || 0,
          );
        }}
      />
      <div
        id={listId}
        role="listbox"
        aria-label="Suggestions"
        className="dl-suggest"
        hidden={!shown}
      >
        {rows.map((r, i) => (
          <div
            key={`${r.group}${r.label}${i}`}
            id={`${listId}-${i}`}
            role="option"
            aria-selected={i === active}
            className="dl-suggest-row"
            onPointerDown={(e) => {
              e.preventDefault();
              setOpen(false);
              r.go();
            }}
          >
            {r.group !== rows[i - 1]?.group && (
              <span className="dl-suggest-group">{r.group}</span>
            )}
            <span className="dl-suggest-text">
              {r.label}
              {r.note && <small>{r.note}</small>}
            </span>
          </div>
        ))}
      </div>
    </form>
  );
}
export function DealsNav() {
  const path = usePathname();
  const { me, country, setCountry, openJoin } = useDeals();
  const tabs = useRef<HTMLElement>(null);
  // On a phone the row scrolls: bring the open page's tab into view.
  useEffect(() => {
    const row = tabs.current!;
    const tab = row.querySelector<HTMLElement>("[aria-current]");
    if (tab)
      row.scrollLeft =
        tab.offsetLeft -
        row.offsetLeft -
        (row.clientWidth - tab.offsetWidth) / 2;
  }, [path]);
  return (
    <div className="dl-bar">
      <nav ref={tabs} className="dl-tabs" aria-label="Deals">
        {LINKS.map(([href, label]) => (
          <Link
            key={href}
            href={
              country && !href.includes("?")
                ? /(browse|free)$/.test(href) || href === "/deals"
                  ? `${href}?country=${country}`
                  : href
                : href
            }
            className="dl-tab"
            aria-current={path === href ? "page" : undefined}
          >
            {label}
          </Link>
        ))}
      </nav>
      <SearchBox />
      <label className="dl-country">
        <MapPin size={16} aria-hidden="true" />
        <span className="sr-only">Show offers for</span>
        <select value={country} onChange={(e) => setCountry(e.target.value)}>
          <option value="">Any country</option>
          {COUNTRIES.map(([code, name]) => (
            <option key={code} value={code}>
              {name}
            </option>
          ))}
        </select>
      </label>
      <div className="dl-me">
        <Link
          href="/deals/saved"
          className="icon-button"
          aria-label="Saved offers"
        >
          <Bookmark size={18} aria-hidden="true" />
        </Link>
        <Link
          href="/deals/alerts"
          className={cx("icon-button", "dl-bell")}
          aria-label={me?.unread ? `Alerts, ${me.unread} unread` : "Alerts"}
        >
          <Bell size={18} aria-hidden="true" />
          {me?.unread ? (
            <span className="dl-count">{Math.min(99, me.unread)}</span>
          ) : null}
        </Link>
        {me ? (
          <Link href="/deals/profile" className="button button-ghost">
            <UserRound size={16} aria-hidden="true" />
            {me.nickname}
          </Link>
        ) : (
          <button
            type="button"
            className="button button-ghost"
            onClick={openJoin}
          >
            <UserRound size={16} aria-hidden="true" />
            Profile
          </button>
        )}
      </div>
    </div>
  );
}
