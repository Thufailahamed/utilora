"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Asterisk,
  Bot,
  Braces,
  ChevronDown,
  ChevronRight,
  Clock,
  Compass,
  Film,
  FolderKanban,
  Gamepad2,
  Tag,
  LayoutGrid,
  Search,
  MonitorSmartphone,
  Settings2,
  Star,
  UserRound,
} from "lucide-react";
import {
  catalogCategoryGroups as categoryGroups,
  catalogTools,
  getCatalogTool as getTool,
} from "@utilora/tool-registry/catalog";
import { primaryNav, liveCategories, popularTools } from "@/lib/navigation";
import { getCategoryIcon } from "@/lib/tool-icons";
import {
  SearchTrigger,
  openCommandPalette,
} from "@/components/ui/search-trigger";
import { Theme } from "@/app/components/theme";
import { CommandPalette } from "./command-palette";
import { MegaPanel, navIcon } from "./header/mega-menu";
import { motionOff } from "./home/motion";
import "./header/header.css";
import { cx } from "@/components/ui/primitives";

// Editor's picks plus the first tool of every live category.
const tickerTools = [
  ...popularTools,
  ...liveCategories.map(
    (category) =>
      catalogTools.find((tool) => tool.category === category.id)?.id,
  ),
]
  .filter((id, i, all) => id && all.indexOf(id) === i)
  .flatMap((id) => getTool(id!) ?? []);

const MORE_LINKS = [
  { label: "Discover", href: "/discover", icon: Compass },
  { label: "All tools", href: "/tools", icon: LayoutGrid },
  { label: "Tech", href: "/tech", icon: MonitorSmartphone },
  { label: "Deals", href: "/deals", icon: Tag },
  { label: "Play games", href: "/play", icon: Gamepad2 },
  { label: "Watch", href: "/watch", icon: Film },
  { label: "Favorites", href: "/workspace/favorites", icon: Star },
  { label: "Recent tools", href: "/workspace/recent", icon: Clock },
  { label: "Developer portal", href: "/developers", icon: Braces },
  { label: "Agent Hub", href: "/agents", icon: Bot },
  { label: "Account", href: "/account", icon: UserRound },
  { label: "Settings", href: "/settings", icon: Settings2 },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/";
  return pathname === href || pathname.startsWith(`${href}/`);
}

function MobileDrawer({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const drawerRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        onClose();
        return;
      }
      if (event.key !== "Tab") return;
      const root = drawerRef.current;
      if (!root) return;
      const nodes = Array.from(
        root.querySelectorAll<HTMLElement>(
          "a[href], button:not([disabled]), input, summary, [tabindex]:not([tabindex='-1'])",
        ),
      ).filter((node) => node.offsetParent !== null);
      if (!nodes.length) return;
      const first = nodes[0]!;
      const last = nodes[nodes.length - 1]!;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = overflow;
      previous?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="drawer-layer"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <aside
        ref={drawerRef}
        className="mobile-drawer"
        role="dialog"
        aria-modal="true"
        aria-label="Site navigation"
        tabIndex={-1}
      >
        <div className="drawer-head">
          <Link
            className="brand"
            href="/"
            onClick={onClose}
            aria-label="ZappyKit home"
          >
            <Asterisk
              className="brand-mark"
              size={26}
              strokeWidth={3.4}
              aria-hidden="true"
            />
            <span className="drawer-home">Home</span>
          </Link>
          <Link className="sh-cta" href="/workspace" onClick={onClose}>
            Workspace
          </Link>
          <button
            type="button"
            className="sh-cta is-search"
            onClick={() => {
              onClose();
              openCommandPalette();
            }}
          >
            <Search aria-hidden="true" />
            Search
          </button>
          <button
            ref={closeRef}
            type="button"
            className="sh-burger"
            onClick={onClose}
            aria-label="Close navigation menu"
          >
            <i />
            <i />
          </button>
        </div>
        <div className="drawer-scroll" data-theme="dark">
          {categoryGroups.map((group) => {
            const links = liveCategories.filter(
              (category) => category.group === group.id,
            );
            if (!links.length) return null;
            return (
              <section
                key={group.id}
                className="drawer-section"
                aria-labelledby={`drawer-${group.id}`}
              >
                <h2 id={`drawer-${group.id}`}>{group.name}</h2>
                <div className="drawer-link-list">
                  {links.map((category) => {
                    const Icon = getCategoryIcon(category.id);
                    return (
                      <Link
                        key={category.id}
                        href={`/${category.slug}`}
                        onClick={onClose}
                      >
                        <Icon aria-hidden="true" />
                        {category.name}
                        <ChevronRight aria-hidden="true" />
                      </Link>
                    );
                  })}
                </div>
              </section>
            );
          })}

          {primaryNav
            .filter((menu) => menu.id === "design" || menu.id === "home")
            .map((menu) => (
              <section
                key={menu.id}
                className="drawer-section"
                aria-labelledby={`drawer-${menu.id}`}
              >
                <h2 id={`drawer-${menu.id}`}>{menu.label}</h2>
                <div className="drawer-link-list">
                  {menu.columns
                    .flatMap((column) => column.links)
                    .map((link) => {
                      const Icon = navIcon(link);
                      return (
                        <Link
                          key={link.href}
                          href={link.href}
                          onClick={onClose}
                        >
                          <Icon aria-hidden="true" />
                          {link.label}
                          <ChevronRight aria-hidden="true" />
                        </Link>
                      );
                    })}
                </div>
              </section>
            ))}

          <section className="drawer-section" aria-labelledby="drawer-more">
            <h2 id="drawer-more">More</h2>
            <div className="drawer-link-list">
              {MORE_LINKS.map(({ label, href, icon: Icon }) => (
                <Link key={href} href={href} onClick={onClose}>
                  <Icon aria-hidden="true" />
                  {label}
                  <ChevronRight aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
          <div className="drawer-theme">
            <span>Appearance</span>
            <Theme />
          </div>
        </div>
      </aside>
    </div>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  // The menu that just closed or was swapped out, while it fades.
  const [leaving, setLeaving] = useState<string | null>(null);
  const pending = useRef(0);
  const hoverPreview = useRef<string | null>(null);
  const headerRef = useRef<HTMLElement>(null);
  const accountRef = useRef<HTMLDivElement>(null);
  const triggerRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  useEffect(() => {
    setOpenMenu(null);
    setDrawerOpen(false);
    setAccountOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!openMenu && !accountOpen) return;
    function onPointerDown(event: PointerEvent) {
      const target = event.target as Node;
      if (openMenu && headerRef.current && !headerRef.current.contains(target))
        setOpenMenu(null);
      if (
        accountOpen &&
        accountRef.current &&
        !accountRef.current.contains(target)
      )
        setAccountOpen(false);
    }
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        if (openMenu) {
          const id = openMenu;
          setOpenMenu(null);
          triggerRefs.current[id]?.focus();
        }
        setAccountOpen(false);
      }
    }
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu, accountOpen]);

  const shown = useRef<string | null>(null);
  useEffect(() => {
    const before = shown.current;
    shown.current = openMenu;
    if (!before || before === openMenu || motionOff()) return;
    setLeaving(before);
    const timer = window.setTimeout(() => setLeaving(null), 150);
    return () => {
      window.clearTimeout(timer);
      setLeaving(null);
    };
  }, [openMenu]);
  useEffect(() => () => window.clearTimeout(pending.current), []);
  // One surface at a time.
  useEffect(() => {
    if (openMenu) setAccountOpen(false);
  }, [openMenu]);

  /** Hover waits a moment so the pointer can cross words and small gaps. */
  function aim(id: string | null, delay: number) {
    if (!window.matchMedia("(hover: hover)").matches) return;
    window.clearTimeout(pending.current);
    pending.current = window.setTimeout(() => {
      if (id) hoverPreview.current = id;
      setOpenMenu(id);
    }, delay);
  }
  function settle(id: string | null) {
    window.clearTimeout(pending.current);
    setOpenMenu(id);
  }

  return (
    <>
      <a href="#main-content" className="skip-link">
        Skip to main content
      </a>
      <header
        className="site-header"
        ref={headerRef}
        data-open={openMenu ? "true" : undefined}
        onMouseLeave={() => aim(null, 140)}
      >
        <div className="sh-melt" aria-hidden="true" />
        <div className="sh-sheet" aria-hidden="true" />
        <div className="sh-soft" aria-hidden="true" />
        {/* Decoration: every tool here is linked elsewhere. */}
        <div className="sh-ticker" aria-hidden="true">
          <ul>
            {[0, 1].map((copy) =>
              tickerTools.map((tool) => (
                <li key={`${copy}-${tool.id}`}>
                  @{tool.category} · {tool.name}
                </li>
              )),
            )}
          </ul>
        </div>
        <div className="sh-bar">
          <Link className="brand" href="/" aria-label="ZappyKit home">
            <Asterisk
              className="brand-mark"
              size={26}
              strokeWidth={3.4}
              aria-hidden="true"
            />
            <span>zappykit</span>
          </Link>

          <nav className="sh-nav" aria-label="Primary">
            <ul>
              <li>
                <Link
                  href="/discover"
                  aria-current={
                    isActive(pathname, "/discover") ? "page" : undefined
                  }
                  className={cx(
                    "sh-word",
                    isActive(pathname, "/discover") && "is-active",
                  )}
                  onMouseEnter={() => setOpenMenu(null)}
                >
                  Discover
                </Link>
              </li>
              <li onMouseEnter={() => setOpenMenu(null)}>
                <Link
                  href="/tech"
                  className={cx(
                    "sh-word",
                    isActive(pathname, "/tech") && "is-active",
                  )}
                >
                  Tech
                </Link>
              </li>
              <li onMouseEnter={() => setOpenMenu(null)}>
                <Link
                  href="/deals"
                  className={cx(
                    "sh-word",
                    isActive(pathname, "/deals") && "is-active",
                  )}
                >
                  Deals
                </Link>
              </li>
              <li onMouseEnter={() => setOpenMenu(null)}>
                <Link
                  href="/play"
                  className={cx(
                    "sh-word",
                    isActive(pathname, "/play") && "is-active",
                  )}
                >
                  Play
                </Link>
              </li>
              {primaryNav.map((menu) => (
                <li
                  key={menu.id}
                  onBlur={(event) => {
                    if (!event.currentTarget.contains(event.relatedTarget))
                      setOpenMenu((current) =>
                        current === menu.id ? null : current,
                      );
                  }}
                  onMouseEnter={() => aim(menu.id, openMenu ? 70 : 0)}
                >
                  <button
                    ref={(node) => {
                      triggerRefs.current[menu.id] = node;
                    }}
                    type="button"
                    className={cx(
                      "sh-word",
                      isActive(pathname, menu.href) && "is-active",
                    )}
                    aria-expanded={openMenu === menu.id}
                    aria-controls={
                      openMenu === menu.id ? `nav-panel-${menu.id}` : undefined
                    }
                    onClick={(event) => {
                      // The first pointer click confirms a hover preview.
                      const preview =
                        event.detail > 0 && hoverPreview.current === menu.id;
                      hoverPreview.current = null;
                      settle(openMenu === menu.id && !preview ? null : menu.id);
                    }}
                  >
                    {menu.label}
                    <ChevronDown className="sh-chevron" aria-hidden="true" />
                  </button>
                  {(openMenu === menu.id || leaving === menu.id) && (
                    <MegaPanel
                      menu={menu}
                      leaving={openMenu !== menu.id}
                      sheet={headerRef}
                      onNavigate={() => settle(null)}
                    />
                  )}
                </li>
              ))}
              <li onMouseEnter={() => aim(null, 70)}>
                <Link
                  href="/agents"
                  className={cx(
                    "sh-word",
                    isActive(pathname, "/agents") && "is-active",
                  )}
                  aria-current={
                    isActive(pathname, "/agents") ? "page" : undefined
                  }
                >
                  Agents
                </Link>
              </li>
            </ul>
          </nav>

          <div className="sh-actions" onMouseEnter={() => aim(null, 140)}>
            <SearchTrigger variant="header" placeholder="Search" />
            <div className="account-menu-wrap" ref={accountRef}>
              <button
                type="button"
                className="sh-word"
                aria-label="Account menu"
                aria-haspopup="menu"
                aria-expanded={accountOpen}
                onClick={() => {
                  settle(null);
                  setAccountOpen((value) => !value);
                }}
              >
                <UserRound aria-hidden="true" />
                Account
              </button>
              {accountOpen && (
                <div className="account-menu">
                  <div className="account-menu-head">
                    <span className="badge badge-accent">Guest</span>
                    <strong>Using ZappyKit locally</strong>
                    <p>No account is required for tools or workspace data.</p>
                  </div>
                  <div role="menu" aria-label="Account">
                    <Link href="/workspace" role="menuitem">
                      <FolderKanban size={16} aria-hidden="true" />
                      Workspace
                    </Link>
                    <Link href="/workspace/favorites" role="menuitem">
                      <Star size={16} aria-hidden="true" />
                      Favorites
                    </Link>
                    <Link href="/workspace/recent" role="menuitem">
                      <Clock size={16} aria-hidden="true" />
                      Recent tools
                    </Link>
                    <Link href="/settings" role="menuitem">
                      <Settings2 size={16} aria-hidden="true" />
                      Settings
                    </Link>
                    <Link href="/account" role="menuitem">
                      <UserRound size={16} aria-hidden="true" />
                      Account status
                    </Link>
                    <Link href="/login" role="menuitem">
                      <ArrowUpRight size={16} aria-hidden="true" />
                      Sign in options
                    </Link>
                  </div>
                  <div className="account-theme">
                    <span>Appearance</span>
                    <Theme />
                  </div>
                </div>
              )}
            </div>
            <Link className="sh-cta" href="/workspace">
              Workspace
            </Link>
            <button
              type="button"
              className="sh-cta is-search sh-mobile"
              onClick={openCommandPalette}
            >
              <Search aria-hidden="true" />
              Search
            </button>
            <button
              type="button"
              className="sh-burger sh-mobile"
              aria-label="Open navigation menu"
              aria-expanded={drawerOpen}
              onClick={() => setDrawerOpen(true)}
            >
              <i />
              <i />
              <i />
            </button>
          </div>
        </div>
      </header>
      <MobileDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} />
      <CommandPalette />
    </>
  );
}
