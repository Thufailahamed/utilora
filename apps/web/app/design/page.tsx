import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import {
  DESIGN_CATEGORIES,
  type DesignCategory,
  type ListedCategory,
} from "@utilora/tool-registry/design";
import { effectPoster } from "@utilora/tool-registry/effects";
import { AdSlot } from "@/components/ads/ad-slot";
import { ListedArt, VectorArt } from "@/components/design/art";
import { DesignSky, DesignTiles } from "@/components/design/home-motion";
import { HubSearch, Recent } from "@/components/design/hub";
import { GradientArt } from "@/components/gradients/art";
import { WeightText } from "@/components/home/weight-text";
import { Breadcrumbs } from "@/components/ui/primitives";
import { DESIGN_COLLECTIONS } from "@/lib/design-collections";
import {
  designSummary,
  featured,
  total,
  vectorSamples,
  vectorSets,
} from "@/lib/design-data";
import { effects } from "@/lib/effect-data";
import { gradients } from "@/lib/gradient-data";
import "../gradients/gradients.css";
import "./design.css";
import "./home.css";

export const metadata = {
  title: "Free design resources: icons, fonts, effects and wallpapers",
  description:
    "Search openly licensed icons, fonts, illustrations, textures, patterns, mockups and wallpapers. Every file names its author and licence.",
  alternates: { canonical: "/design" },
};

const BLURB: Record<DesignCategory, string> = {
  icons: "Lucide, Tabler, Phosphor and more, as SVG or code",
  fonts: "Type your own words, then download the originals",
  illustrations: "Emoji, science art and spot drawings",
  textures: "Seamless wood, stone and fabric with material maps",
  patterns: "Recolour vector tiles, or browse historic silks",
  mockups: "Put your screenshot inside a real device frame",
  wallpapers: "Museum paintings, space and landscapes",
};

function Cover({ category }: { category: DesignCategory }) {
  if (category === "icons" || category === "illustrations") {
    const vectors = vectorSets
      .filter((s) => s.category === category)
      .slice(0, category === "icons" ? 12 : 9)
      .flatMap((s) => Object.entries(vectorSamples[s.id] ?? {}).slice(2, 5))
      .slice(0, category === "icons" ? 20 : 9);
    return (
      <span className={`dsn-cover is-${category}`}>
        {vectors.map(([name, v], i) => (
          <VectorArt key={`${name}${i}`} vector={v} />
        ))}
      </span>
    );
  }
  const items = featured[category as ListedCategory] ?? [];
  return (
    <span className={`dsn-cover is-${category}`}>
      {items.slice(0, category === "fonts" ? 3 : 4).map((r) => (
        <ListedArt
          key={r.id}
          category={category as ListedCategory}
          item={r}
          text={category === "fonts" ? "Aa" : undefined}
        />
      ))}
    </span>
  );
}

type Place = {
  /** Distance from the hero's edges, size, resting angle and depth. */
  style: Record<string, string>;
  depth: number;
  bare?: boolean;
};
const PLACES: Record<string, Place> = {
  wallpaper: {
    style: {
      left: "0",
      top: "9%",
      "--w": "188px",
      "--h": "128px",
      "--turn": "-8deg",
    },
    depth: 46,
  },
  guitar: {
    style: { left: "15%", top: "1%", "--w": "76px", "--turn": "12deg" },
    depth: 90,
    bare: true,
  },
  font: {
    style: { left: "5%", top: "47%", "--w": "104px", "--turn": "7deg" },
    depth: 70,
  },
  texture: {
    style: { left: "-1%", top: "76%", "--w": "128px", "--turn": "-6deg" },
    depth: 34,
  },
  pattern: {
    style: { right: "1%", top: "6%", "--w": "150px", "--turn": "9deg" },
    depth: 50,
  },
  cat: {
    style: { right: "14%", top: "3%", "--w": "76px", "--turn": "-10deg" },
    depth: 84,
  },
  jeans: {
    style: { right: "4%", top: "46%", "--w": "88px", "--turn": "-9deg" },
    depth: 96,
    bare: true,
  },
  gradient: {
    style: {
      right: "0",
      top: "72%",
      "--w": "176px",
      "--h": "120px",
      "--turn": "6deg",
    },
    depth: 38,
  },
};

/** Real library pieces beside the headline, each linked to its page. */
function Floats({ gradient }: { gradient?: (typeof gradients)[number] }) {
  const pick = (category: ListedCategory, id: string) =>
    featured[category].find((r) => r.id === id);
  const listed = (
    key: string,
    category: ListedCategory,
    id: string,
    text?: string,
  ) => {
    const item = pick(category, id);
    return (
      item && {
        key,
        href: `/design/${category}/${id}`,
        name: item.name,
        art: <ListedArt category={category} item={item} text={text} eager />,
      }
    );
  };
  const vector = (
    key: string,
    category: "icons" | "illustrations",
    set: string,
    name: string,
    size: number,
  ) => {
    const found = vectorSamples[set]?.[name];
    return (
      found && {
        key,
        href: `/design/${category}/${set}`,
        name: vectorSets.find((s) => s.id === set)?.name ?? set,
        art: <VectorArt vector={found} size={size} />,
      }
    );
  };
  const pieces: (
    { key: string; href: string; name: string; art: ReactNode } | undefined
  )[] = [
    listed("wallpaper", "wallpapers", "2007-matterhorn-3rnwb"),
    vector("guitar", "illustrations", "noto", "guitar", 76),
    listed("font", "fonts", "abhaya-libre", "Aa"),
    listed("texture", "textures", "fabric-087-fabric087"),
    listed("pattern", "patterns", "waves-1-pattern-monster"),
    vector("cat", "icons", "lucide", "cat", 40),
    vector("jeans", "illustrations", "fluent-emoji-flat", "jeans", 88),
    gradient && {
      key: "gradient",
      href: `/gradients/${gradient.id}`,
      name: gradient.name,
      art: <GradientArt gradient={gradient} alt="" eager />,
    },
  ];
  return pieces.map((piece, i) => {
    if (!piece) return null;
    const { style, depth, bare } = PLACES[piece.key]!;
    return (
      <span
        key={piece.key}
        className={bare ? "dsn-float is-bare" : "dsn-float"}
        data-depth={depth}
        style={{ ...style, "--i": i } as CSSProperties}
      >
        <Link href={piece.href} prefetch={false} aria-label={piece.name}>
          {piece.art}
        </Link>
      </span>
    );
  });
}

/** Interface parts live in the effects library and get a tile of their own. */
const components = effects.filter((e) => e.subject === "components");
const motion = effects.filter((e) => e.subject !== "components");

export default function Page() {
  const gradient = gradients.find((g) => g.id === "orchid-horizon");
  const walls = (featured.wallpapers ?? []).slice(0, 8);
  return (
    <div className="content-page grad dsn dsn-home">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "Design" }]}
      />
      <header className="dsn-hero">
        <h1>
          <WeightText rest={540}>Design resources, with</WeightText>{" "}
          <WeightText rest={540}>the licence attached</WeightText>
        </h1>
        <p>
          {(total + gradients.length + effects.length).toLocaleString("en")}{" "}
          resources from{" "}
          {designSummary.sources.filter((s) => s.published).length + 1} open
          sources. Free to use, no account needed.
        </p>
        <HubSearch />
        <Floats gradient={gradient} />
      </header>
      <DesignSky />
      <DesignTiles />
      <ul className="dsn-hub">
        {DESIGN_CATEGORIES.map((c) => (
          <li key={c.slug} className={`is-${c.slug}`}>
            <Link href={`/design/${c.slug}`}>
              <Cover category={c.slug} />
              <strong>{c.title}</strong>
              <span>{BLURB[c.slug]}</span>
              <small>{designSummary.counts[c.slug].toLocaleString("en")}</small>
            </Link>
          </li>
        ))}
        <li className="is-effects">
          <Link href="/design/effects">
            <span className="dsn-cover is-effects">
              {motion.slice(0, 4).map((e) => (
                <img
                  key={e.id}
                  className="dsn-image"
                  src={effectPoster(e.id)}
                  alt=""
                  width={720}
                  height={450}
                  loading="lazy"
                />
              ))}
            </span>
            <strong>Effects</strong>
            <span>Buttons, loaders, cards and scroll scenes with code</span>
            <small>{motion.length.toLocaleString("en")}</small>
          </Link>
        </li>
        <li className="is-effects">
          <Link href="/design/effects?kind=components">
            <span className="dsn-cover is-effects">
              {components.slice(0, 4).map((e) => (
                <img
                  key={e.id}
                  className="dsn-image"
                  src={effectPoster(e.id)}
                  alt=""
                  width={720}
                  height={450}
                  loading="lazy"
                />
              ))}
            </span>
            <strong>UI components</strong>
            <span>Docks, tabs, menus and switches with code</span>
            <small>{components.length.toLocaleString("en")}</small>
          </Link>
        </li>
        <li className="is-gradients">
          <Link href="/gradients">
            <span className="dsn-cover is-gradients">
              {gradient && <GradientArt gradient={gradient} alt="" />}
            </span>
            <strong>Gradients</strong>
            <span>Animated originals and open backgrounds</span>
            <small>{gradients.length.toLocaleString("en")}</small>
          </Link>
        </li>
      </ul>
      <Recent />
      <div className="grad-head">
        <h2>Collections</h2>
        <Link href="/design/collections">All collections</Link>
      </div>
      <ul className="grad-links">
        {DESIGN_COLLECTIONS.map((c) => (
          <li key={c.slug}>
            <Link href={`/design/collections/${c.slug}`}>{c.title}</Link>
          </li>
        ))}
      </ul>
      <div className="grad-head">
        <h2>From the wallpaper library</h2>
        <Link href="/design/wallpapers">All wallpapers</Link>
      </div>
      <ul className="grad-grid is-masonry dsn-grid is-wallpapers">
        {walls.map((r) => (
          <li key={r.id}>
            <Link href={`/design/wallpapers/${r.id}`} prefetch={false}>
              <ListedArt category="wallpapers" item={r} />
              <span>{r.name}</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="dsn-note">
        <Link href="/design/sources">Sources, licences and takedowns</Link>
      </p>
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
