"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import {
  Brain,
  CalendarDays,
  Clock,
  Dice5,
  Flag,
  Gamepad2,
  Heart,
  Joystick,
  PanelLeftClose,
  PanelLeftOpen,
  Puzzle,
  Search,
  Shapes,
  Spade,
  Swords,
  Target,
  Trophy,
  UserRound,
  Users,
  WholeWord,
  Zap,
} from "lucide-react";
import { write, useList } from "@/lib/play/store";

const icons: Record<string, typeof Puzzle> = {
  action: Swords,
  strategy: Zap,
  puzzle: Puzzle,
  brain: Brain,
  board: Dice5,
  card: Spade,
  arcade: Joystick,
  racing: Flag,
  simulation: Shapes,
  word: WholeWord,
  sports: Target,
};

export function PlayNav({
  categories,
}: {
  categories: { id: string; name: string }[];
}) {
  const path = usePathname();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const collapsed = useList("play.nav").includes("collapsed");

  const item = (
    href: string,
    label: string,
    Icon: typeof Puzzle,
    category?: string,
  ) => (
    <Link
      key={href}
      data-cat={category}
      href={href}
      className="pl-tab"
      title={label}
      aria-current={path === href ? "page" : undefined}
    >
      <Icon size={17} aria-hidden />
      <span>{label}</span>
    </Link>
  );
  const main = [
    item("/play", "Home", Joystick),
    item("/play/games", "All games", Gamepad2),
    item("/play/daily", "Daily", CalendarDays),
    item("/play/collection/two-player", "Multiplayer", Users),
    item("/play/profile", "Profile", UserRound),
  ];

  return (
    <>
      <aside className="pl-side" data-collapsed={collapsed}>
        <button
          type="button"
          className="pl-tab pl-collapse"
          aria-expanded={!collapsed}
          onClick={() => write("play.nav", collapsed ? [] : ["collapsed"])}
        >
          {collapsed ? (
            <PanelLeftOpen size={17} aria-hidden />
          ) : (
            <PanelLeftClose size={17} aria-hidden />
          )}
          <span>Play menu</span>
        </button>
        <nav aria-label="Play">
          {main}
          {item("/play/leaderboards", "Leaderboards", Trophy)}
          {item("/play/favorites", "Favorites", Heart)}
          {item("/play/recent", "Recently played", Clock)}
          <p className="pl-side-title">Categories</p>
          {categories.map((c) =>
            item(`/play/category/${c.id}`, c.name, icons[c.id] ?? Puzzle, c.id),
          )}
        </nav>
      </aside>
      <div className="pl-bar">
        <form
          role="search"
          className="pl-search"
          onSubmit={(e) => {
            e.preventDefault();
            router.push(`/play/games?q=${encodeURIComponent(query)}`);
            setTimeout(
              () => window.dispatchEvent(new Event("play-search")),
              50,
            );
          }}
        >
          <Search size={16} aria-hidden />
          <input
            type="search"
            aria-label="Search games"
            placeholder="Search games"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </form>
        <nav className="pl-cats" aria-label="Game categories menu">
          {categories.map((c) =>
            item(`/play/category/${c.id}`, c.name, icons[c.id] ?? Puzzle, c.id),
          )}
        </nav>
      </div>
      <nav className="pl-bottom" aria-label="Play shortcuts">
        {main}
      </nav>
    </>
  );
}
