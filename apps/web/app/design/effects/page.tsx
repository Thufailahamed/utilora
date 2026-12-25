import Link from "next/link";
import {
  EFFECT_TRIGGERS,
  type EffectTrigger,
} from "@utilora/tool-registry/effects";
import { AdSlot } from "@/components/ads/ad-slot";
import { DesignSky, DesignTiles } from "@/components/design/home-motion";
import { EffectGallery } from "@/components/effects/gallery";
import { EffectRing } from "@/components/effects/ring";
import { WeightText } from "@/components/home/weight-text";
import { Breadcrumbs } from "@/components/ui/primitives";
import { effects } from "@/lib/effect-data";
import "../../gradients/gradients.css";
import "../design.css";
import "../home.css";
import "./effects.css";
import "./gallery.css";

export const metadata = {
  title: "Free web effects and UI components with code",
  description: `${effects.length.toLocaleString("en")} animations and UI components you can try, copy and download: buttons, loaders, cards, scroll scenes, text, backgrounds and WebGL transitions. HTML, CSS and React, all MIT licensed.`,
  alternates: { canonical: "/design/effects" },
};

/** Originals whose still picture already shows what they do. */
const WALL = [
  "mercury-drops",
  "spring-dock",
  "picture-planet",
  "foil-card",
  "kaleidoscope",
  "card-wallet",
  "barrel-type",
  "water-glass",
  "gooey-menu",
  "north-sky",
  "ring-system",
  "year-in-squares",
  "light-speed",
  "fairground-ring",
  "island-navbar",
  "settling-cards",
];

export default function Page() {
  const wall = WALL.flatMap((id) => {
    const e = effects.find((x) => x.id === id);
    return e ? [{ id: e.id, name: e.name }] : [];
  });
  const counts = Object.fromEntries(
    EFFECT_TRIGGERS.map((t) => [
      t.slug,
      effects.filter((e) => e.triggers.includes(t.slug)).length,
    ]),
  ) as Record<EffectTrigger, number>;
  return (
    <div className="content-page grad dsn dsn-home fx fx-home">
      <Breadcrumbs
        items={[
          { label: "Home", href: "/" },
          { label: "Design", href: "/design" },
          { label: "Effects" },
        ]}
      />
      <header className="dsn-hero">
        <h1>
          <WeightText rest={540}>Effects</WeightText>
        </h1>
        <p>
          {effects.length.toLocaleString("en")} animations and UI components, in
          plain HTML and CSS or in React. Copy the code or download it, free for
          any project.
        </p>
        <EffectRing items={wall} />
      </header>
      <DesignSky control={false} />
      <EffectGallery initial={effects.slice(0, 24)} counts={counts} />
      <DesignTiles />
      <p className="dsn-note">
        <Link href="/design/sources">Sources, licences and takedowns</Link>
      </p>
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
