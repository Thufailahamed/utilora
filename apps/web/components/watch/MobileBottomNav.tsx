"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Compass, Search, Bookmark, MoreHorizontal } from "lucide-react";

export function MobileBottomNav() {
  const pathname = usePathname();

  return (
    <nav
      id="dock"
      aria-label="Mobile"
      className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t border-white/15 bg-[#101113]/95 py-2.5 backdrop-blur-xl md:hidden"
    >
      <Link
        href="/watch"
        aria-current={pathname === "/watch" ? "page" : undefined}
        className={`flex flex-1 flex-col items-center gap-1 text-[11px] font-medium ${
          pathname === "/watch" ? "text-[#c2fb55]" : "text-[#b9babe]"
        }`}
      >
        <Home className="h-5 w-5" />
        <span>Home</span>
      </Link>

      <Link
        href="/watch/discover"
        aria-current={
          pathname.startsWith("/watch/discover") ? "page" : undefined
        }
        className={`flex flex-1 flex-col items-center gap-1 text-[11px] font-medium ${
          pathname.startsWith("/watch/discover")
            ? "text-[#c2fb55]"
            : "text-[#b9babe]"
        }`}
      >
        <Compass className="h-5 w-5" />
        <span>Discover</span>
      </Link>

      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent("uw:open-search"))}
        className="flex flex-1 flex-col items-center gap-1 text-[11px] font-medium text-[#b9babe]"
      >
        <Search className="h-5 w-5" />
        <span>Search</span>
      </button>

      <Link
        href="/watch/library"
        aria-current={
          pathname.startsWith("/watch/library") ? "page" : undefined
        }
        className={`flex flex-1 flex-col items-center gap-1 text-[11px] font-medium ${
          pathname.startsWith("/watch/library")
            ? "text-[#c2fb55]"
            : "text-[#b9babe]"
        }`}
      >
        <Bookmark className="h-5 w-5" />
        <span>Watchlist</span>
      </Link>

      <button
        type="button"
        onClick={() => window.dispatchEvent(new CustomEvent("uw:open-more"))}
        className="flex flex-1 flex-col items-center gap-1 text-[11px] font-medium text-[#b9babe]"
      >
        <MoreHorizontal className="h-5 w-5" />
        <span>More</span>
      </button>
    </nav>
  );
}
