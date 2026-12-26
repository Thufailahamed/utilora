import type { Metadata } from "next";
import Link from "next/link";
import { GameSearch } from "@/components/deals/game-prices";

import { Head } from "@/components/deals/look";
export const metadata: Metadata = {
  title: "Compare PC game prices",
  description:
    "Look up any PC game and see today's price in each store that CheapShark tracks, and the lowest price it ever recorded.",
  alternates: { canonical: "/deals/pc-games" },
};
export default function GamePrices() {
  return (
    <>
      <Head title="Compare PC game prices" tone="#8656f5" icon="gamepad">
        <p>
          Type a title to see today’s price in every store that CheapShark
          tracks. Your search goes from your browser straight to CheapShark;
          ZappyKit does not see it.
        </p>
        <p>
          <Link className="dl-link" href="/deals/category/pc-games">
            See the games on sale now
          </Link>
        </p>
      </Head>
      <GameSearch />
    </>
  );
}
