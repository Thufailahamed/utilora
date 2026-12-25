import Link from "next/link";
import { AdSlot } from "@/components/ads/ad-slot";
import { DealsNav } from "@/components/deals/nav";
import { DealsProvider } from "@/components/deals/provider";
import { DealsMotion } from "@/components/deals/motion";
import "./deals.css";
import "./look.css";

export default function DealsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <DealsProvider>
      <div className="dl">
        <DealsMotion />
        <DealsNav />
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
        <nav className="dl-end" aria-label="About deals">
          <Link href="/deals/how-it-works">How we check offers</Link>
          <Link href="/deals/how-it-works#money">How we earn money</Link>
          <Link href="/deals/guides">Guides</Link>
          <Link href="/deals/countries">Countries</Link>
          <Link href="/deals/submit">Submit an offer</Link>
          <Link href="/deals/merchant">For merchants</Link>
          <Link href="/deals/how-it-works#removal">Removal requests</Link>
          <Link href="/deals/newsletter">Newsletter</Link>
          <a href="/deals/feed.xml">RSS</a>
        </nav>
      </div>
    </DealsProvider>
  );
}
