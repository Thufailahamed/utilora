import Link from "next/link";
import { AdSlot } from "@/components/ads/ad-slot";
import { TechLight } from "@/components/tech/look";
import { CompareTray, TechNav } from "@/components/tech/nav";
import "../gradients/gradients.css";
import "./tech.css";
import "./look.css";

export default function TechLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="content-page grad tc">
      <TechLight />
      <TechNav />
      {children}
      <AdSlot
        placement="category_below_content"
        contentLength={1200}
        className="ad-slot-section"
      />
      <AdSlot
        placement="article_end"
        contentLength={1200}
        className="ad-slot-section"
      />
      <CompareTray />
      <nav className="tc-end" aria-label="About Tech">
        <Link href="/tech/about/data-sources">Data sources</Link>
        <Link href="/tech/about/scoring">How we score</Link>
        <Link href="/tech/about/benchmarks">How we use benchmarks</Link>
        <Link href="/tech/about/photos">Photo credits</Link>
        <Link href="/tech/about/corrections">Corrections</Link>
        <Link href="/tech/about/disclosure">Links and advertising</Link>
        <Link href="/tech/about/privacy">Privacy in Tech</Link>
        <Link href="/tech/glossary">Glossary</Link>
        <Link href="/tech/brands">Brands</Link>
      </nav>
      <nav className="tc-end is-more" aria-label="More on ZappyKit">
        <Link href="/deals/category/electronics">Tech deals</Link>
        <Link href="/discover">Sites worth knowing</Link>
        <Link href="/play">Browser games</Link>
        <Link href="/calculators">Calculators</Link>
        <Link href="/converters">Unit converters</Link>
        <Link href="/opensource">Open source</Link>
      </nav>
    </div>
  );
}
