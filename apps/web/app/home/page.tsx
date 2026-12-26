import Link from "next/link";
import { HOME_CATEGORIES } from "@utilora/tool-registry/home";
import { AdSlot } from "@/components/ads/ad-slot";
import { HomeArt, HomeTiles } from "@/components/home/art";
import { HomeSearchBox, RecentHome } from "@/components/home/hub";
import { Breadcrumbs } from "@/components/ui/primitives";
import { HOME_COPY } from "@/lib/home-copy";
import {
  externalTotal,
  homeCollections,
  homeCount,
  homeFeatured,
  hostedTotal,
} from "@/lib/home-data";
import "../gradients/gradients.css";
import "../design/design.css";
import "./home.css";

export const metadata = {
  title: "House plans, interior ideas and a free room planner",
  description:
    "Collect ideas with clear licences, draw your rooms in 2D, walk through them in 3D and estimate costs with your own prices.",
  alternates: { canonical: "/home" },
};

export default function Page() {
  const lead = [
    homeFeatured.interiors,
    homeFeatured.houses,
    homeFeatured.gardens,
    homeFeatured.exteriors,
  ].flatMap((l) => l.filter((r) => r.type === "hosted").slice(0, 3));
  return (
    <div className="content-page grad dsn hom">
      <Breadcrumbs
        items={[{ label: "Home", href: "/" }, { label: "ZappyKit Home" }]}
      />
      <header className="dsn-hero">
        <h1>Plan the home you want to live in</h1>
        <p>
          {hostedTotal.toLocaleString("en")} ideas, plants, materials and models
          you can reuse, and {externalTotal.toLocaleString("en")} links to
          trusted guides. No account needed.
        </p>
        <HomeSearchBox />
      </header>
      <ul className="hom-tools">
        <li>
          <Link href="/home/planner">
            <strong>Room planner</strong>
            <span>
              Draw walls to scale, place furniture, then walk through in 3D.
            </span>
          </Link>
        </li>
        <li>
          <Link href="/home/calculators">
            <strong>Cost and material calculators</strong>
            <span>Your prices, your units, every formula shown.</span>
          </Link>
        </li>
        <li>
          <Link href="/home/projects">
            <strong>Projects</strong>
            <span>Mood board, budget, tasks and plans in one place.</span>
          </Link>
        </li>
      </ul>
      <ul className="dsn-hub">
        {HOME_CATEGORIES.map((c) => {
          const cover = homeFeatured[c.slug]
            .filter((r) => r.type === "hosted")
            .slice(0, 4);
          return (
            <li key={c.slug}>
              <Link href={`/home/${c.slug}`}>
                <span className={`dsn-cover hom-cover is-${c.slug}`}>
                  {cover.map((r) => (
                    <HomeArt key={r.id} item={r} alt="" />
                  ))}
                </span>
                <strong>{c.title}</strong>
                <span>{HOME_COPY[c.slug].blurb}</span>
                <small>{homeCount(c.slug).toLocaleString("en")}</small>
              </Link>
            </li>
          );
        })}
      </ul>
      <RecentHome />
      <div className="grad-head">
        <h2>Collections</h2>
        <Link href="/home/collections">All collections</Link>
      </div>
      <ul className="grad-links">
        {homeCollections.map((c) => (
          <li key={c.slug}>
            <Link href={`/home/collections/${c.slug}`}>{c.title}</Link>
          </li>
        ))}
      </ul>
      {lead.length > 5 && (
        <>
          <div className="grad-head">
            <h2>From the library</h2>
            <Link href="/home/interiors">All interiors</Link>
          </div>
          <HomeTiles items={lead} />
        </>
      )}
      <p className="dsn-note">
        <Link href="/home/sources">Sources, licences and takedowns</Link>
      </p>
      <AdSlot placement="category_below_content" pageType="directory" />
    </div>
  );
}
