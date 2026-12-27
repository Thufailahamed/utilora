"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Search,
  Bookmark,
  ChevronDown,
  User,
  Sun,
  Moon,
  X,
  Sparkles,
  Calendar,
  Wrench,
  BarChart3,
  Shield,
} from "lucide-react";
import { SearchOverlay } from "./SearchOverlay";

const PRIMARY_NAV = [
  { href: "/watch", label: "Home" },
  { href: "/watch/movies", label: "Movies" },
  { href: "/watch/tv", label: "TV Shows" },
  { href: "/watch/discover", label: "Discover" },
  { href: "/watch/collections", label: "Collections" },
];

export function WatchHeader() {
  const pathname = usePathname();
  const [searchOpen, setSearchOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [stuck, setStuck] = useState(false);
  const [isLight, setIsLight] = useState(false);
  const [username, setUsername] = useState<string | null>(null);

  const isHome = pathname === "/watch";

  useEffect(() => {
    setIsLight(document.documentElement.classList.contains("light"));
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d: { user?: { username: string } | null }) => {
        if (d.user?.username) setUsername(d.user.username);
      })
      .catch(() => {});

    const onScroll = () => setStuck(window.scrollY > 30);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      } else if (
        e.key === "/" &&
        !searchOpen &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLTextAreaElement ||
          e.target instanceof HTMLSelectElement
        )
      ) {
        e.preventDefault();
        setSearchOpen(true);
      } else if (e.key === "Escape") {
        setSearchOpen(false);
        setMoreOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);

    const onOpenSearch = () => setSearchOpen(true);
    const onOpenMore = () => setMoreOpen(true);
    window.addEventListener("uw:open-search", onOpenSearch);
    window.addEventListener("uw:open-more", onOpenMore);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("uw:open-search", onOpenSearch);
      window.removeEventListener("uw:open-more", onOpenMore);
    };
  }, [searchOpen]);

  function toggleTheme() {
    const next = !isLight;
    document.documentElement.classList.toggle("light", next);
    setIsLight(next);
  }

  return (
    <>
      <header
        className={`uw-header ${stuck ? "uw-stuck" : ""} ${!isHome ? "uw-inner" : ""}`}
      >
        <Link
          href="/watch"
          className="uw-brand"
          aria-label="ZappyKit Watch home"
        >
          <img alt="" width={30} height={30} src="/watch-ui/mark.svg" />
          <b>zappykit</b>
          <span>watch</span>
        </Link>

        <nav className="uw-nav" aria-label="Main">
          {PRIMARY_NAV.map((item) => {
            const active =
              item.href === "/watch"
                ? pathname === "/watch"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
              >
                {item.label}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMoreOpen(true)}
            className="uw-more-btn"
            aria-expanded={moreOpen}
          >
            More <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </nav>

        <div className="uw-account">
          <button
            type="button"
            onClick={() => setSearchOpen(true)}
            aria-label="Search titles (Ctrl or Command + K)"
            title="Search titles (Ctrl or Command + K)"
            className="inline-flex min-h-[42px] items-center gap-2 text-zinc-200 transition hover:text-[#c2fb55]"
          >
            <Search className="h-5 w-5" />
          </button>

          <Link
            href="/watch/library"
            aria-current={
              pathname.startsWith("/watch/library") ? "page" : undefined
            }
            className="hidden items-center gap-2 text-sm font-medium text-zinc-200 transition hover:text-[#c2fb55] sm:inline-flex"
          >
            <Bookmark className="h-4 w-4" />
            <span className="hidden xl:inline">Watchlist</span>
          </Link>

          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
            className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-white/5 text-zinc-200 transition hover:border-[#c2fb55] hover:text-[#c2fb55]"
          >
            {isLight ? (
              <Moon className="h-4 w-4" />
            ) : (
              <Sun className="h-4 w-4" />
            )}
          </button>

          <Link
            href="/watch/auth"
            aria-label={
              username
                ? `Account @${username}`
                : "Sign in or viewing preferences"
            }
            title={username ? `@${username}` : "Sign in / Account"}
            className="uw-avatar text-zinc-200"
          >
            {username ? (
              <span className="text-xs font-bold uppercase text-[#c2fb55]">
                {username.slice(0, 2)}
              </span>
            ) : (
              <User className="h-4 w-4" />
            )}
          </Link>
        </div>
      </header>

      {moreOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Explore more"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 px-4 backdrop-blur-md"
          onClick={() => setMoreOpen(false)}
        >
          <div
            className="relative w-full max-w-[445px] rounded-[22px] border border-white/15 bg-[#151619] p-8 text-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setMoreOpen(false)}
              aria-label="Close"
              className="absolute right-5 top-5 rounded-full bg-[#101114]/80 p-2 text-zinc-300 hover:bg-zinc-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
            <h2 className="mb-6 text-2xl font-semibold tracking-tight">
              Explore
            </h2>
            <nav className="grid divide-y divide-white/10 text-sm font-medium">
              <Link
                href="/watch/recommendations"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-3 py-4 transition hover:text-[#c2fb55]"
              >
                <Sparkles className="h-4 w-4 text-[#c2fb55]" /> For you
                (Recommendations)
              </Link>
              <Link
                href="/watch/mood"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-3 py-4 transition hover:text-[#c2fb55]"
              >
                <Sparkles className="h-4 w-4 text-[#c2fb55]" /> Mood matcher
              </Link>
              <Link
                href="/watch/upcoming"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-3 py-4 transition hover:text-[#c2fb55]"
              >
                <Calendar className="h-4 w-4" /> Release calendar
              </Link>
              <Link
                href="/watch/tools"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-3 py-4 transition hover:text-[#c2fb55]"
              >
                <Wrench className="h-4 w-4" /> Watch tools
              </Link>
              <Link
                href="/watch/stats"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-3 py-4 transition hover:text-[#c2fb55]"
              >
                <BarChart3 className="h-4 w-4" /> Entertainment stats
              </Link>
              <Link
                href="/watch/admin"
                onClick={() => setMoreOpen(false)}
                className="flex items-center gap-3 py-4 transition hover:text-[#c2fb55]"
              >
                <Shield className="h-4 w-4" /> Admin & ingestion
              </Link>
            </nav>
          </div>
        </div>
      ) : null}

      <SearchOverlay open={searchOpen} onClose={() => setSearchOpen(false)} />
    </>
  );
}
