import type { Metadata } from "next";
import { AdSlot } from "@/components/ads/ad-slot";
import { PlayNav } from "@/components/play/nav";
import { PlayService } from "@/components/play/service";
import { categories, gamesOrigin } from "@/lib/play/games";
import "./play.css";

// Without a games origin nothing can be played, so keep the section unindexed.
export const metadata: Metadata = gamesOrigin
  ? {}
  : { robots: { index: false } };

export default function PlayLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="pl">
      <PlayNav categories={categories.map(({ id, name }) => ({ id, name }))} />
      <div className="pl-main">
        <PlayService />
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
      </div>
    </div>
  );
}
