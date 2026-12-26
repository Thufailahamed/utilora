"use client";

import Link from "next/link";
import {
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type RefObject,
} from "react";
import {
  Atom,
  BookOpen,
  Bot,
  Braces,
  ChartColumn,
  Compass,
  DraftingCompass,
  FlaskConical,
  FolderHeart,
  FolderKanban,
  Gauge,
  LayoutGrid,
  Globe,
  LayoutTemplate,
  Network,
  Package,
  PanelsTopLeft,
  Ruler,
  SquareTerminal,
  Wrench,
  Zap,
  Archive,
  Armchair,
  Blend,
  BrickWall,
  Brush,
  Building2,
  Calculator,
  ClipboardList,
  Flower2,
  Grid3x3,
  Hammer,
  House,
  Image as ImageIcon,
  Lamp,
  Layers,
  Map,
  Shapes,
  Smartphone,
  Sparkles,
  Star,
  Type,
  type LucideIcon,
} from "lucide-react";
import type { MegaMenu, NavLinkItem } from "@/lib/navigation";
import { getCategoryIcon } from "@/lib/tool-icons";

/** Icons for links that are not a category. */
const ICONS: Record<string, LucideIcon> = {
  "All tools": LayoutGrid,
  Collections: FolderKanban,
  "Folder icons": FolderHeart,
  "Developer dashboard": Gauge,
  "Developer portal": Braces,
  Quickstart: Zap,
  "API reference": BookOpen,
  "API playground": FlaskConical,
  "MCP overview": Network,
  "Local MCP": SquareTerminal,
  "Remote MCP": Globe,
  "SDKs & CLI": Package,
  "Agent Hub": Bot,
  "Agent tool directory": Wrench,
  "Agent quickstart": Compass,
  "Creative studio": PanelsTopLeft,
  Templates: LayoutTemplate,
  Construction: Ruler,
  Statistics: ChartColumn,
  Science: Atom,
  Engineering: DraftingCompass,
  Icons: Shapes,
  Illustrations: Brush,
  Fonts: Type,
  Mockups: Smartphone,
  Gradients: Blend,
  Textures: Layers,
  Patterns: Grid3x3,
  Wallpapers: ImageIcon,
  Effects: Sparkles,
  "All design resources": LayoutGrid,
  "Design collections": FolderKanban,
  "Saved resources": Star,
  "House designs": House,
  "Floor plans": Map,
  Interiors: Lamp,
  Exteriors: Building2,
  Gardens: Flower2,
  Furniture: Armchair,
  Materials: BrickWall,
  Organization: Archive,
  Renovation: Hammer,
  "Room planner": DraftingCompass,
  "Home calculators": Calculator,
  "Home projects": ClipboardList,
  "ZappyKit Home": House,
  "Home collections": FolderKanban,
};

/** Icon for a menu link, shared with the mobile drawer. */
export const navIcon = (link: NavLinkItem) =>
  ICONS[link.label] ?? getCategoryIcon(link.icon ?? "");

function Row({
  link,
  order,
  onNavigate,
}: {
  link: NavLinkItem;
  order: number;
  onNavigate: () => void;
}) {
  const Icon = navIcon(link);
  return (
    <li style={{ "--n": order } as CSSProperties}>
      <Link href={link.href} className="sh-row" onClick={onNavigate}>
        <Icon className="sh-row-icon" aria-hidden="true" strokeWidth={1.8} />
        <span className="sh-row-title">{link.label}</span>
        {link.meta && <span className="sr-only">{link.meta}</span>}
        {link.description && (
          <span className="sh-row-text">{link.description}</span>
        )}
      </Link>
    </li>
  );
}

export function MegaPanel({
  menu,
  leaving,
  sheet,
  onNavigate,
}: {
  menu: MegaMenu;
  /** Still on screen while it fades, no longer part of the page. */
  leaving: boolean;
  /** Header element whose backdrop grows to this panel's height. */
  sheet: RefObject<HTMLElement | null>;
  onNavigate: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || leaving) return;
    const fit = () =>
      sheet.current?.style.setProperty("--sheet", `${el.offsetHeight}px`);
    fit();
    const watch = new ResizeObserver(fit);
    watch.observe(el);
    return () => watch.disconnect();
  }, [leaving, sheet]);

  let order = 0;
  return (
    <div
      ref={ref}
      className="sh-menu"
      id={leaving ? undefined : `nav-panel-${menu.id}`}
      role="region"
      aria-label={`${menu.label} menu`}
      aria-hidden={leaving || undefined}
      inert={leaving}
    >
      <div className="sh-cols">
        {menu.columns.map((column) => (
          <div className="sh-col" key={column.title}>
            <p className="sh-label">{column.title}</p>
            <ul>
              {column.links.map((link) => (
                <Row
                  key={link.label}
                  link={link}
                  order={order++}
                  onNavigate={onNavigate}
                />
              ))}
            </ul>
          </div>
        ))}
      </div>
    </div>
  );
}
