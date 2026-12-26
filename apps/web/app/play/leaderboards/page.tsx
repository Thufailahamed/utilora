import type { Metadata } from "next";
import Link from "next/link";
import { FoldedLeaderboard } from "@/components/play/leaderboard";
import { hasPlayApi } from "@/lib/play/api";
import { games } from "@/lib/play/games";

export const metadata: Metadata = {
  title: "Game leaderboards",
  description:
    "Daily, weekly, monthly and all-time score tables for ZappyKit Play.",
  alternates: { canonical: "/play/leaderboards" },
  ...(hasPlayApi ? {} : { robots: { index: false } }),
};

export default function LeaderboardsPage() {
  const ranked = games.filter((g) => g.capabilities.highScore);
  return (
    <>
      <h1>Leaderboards</h1>
      <p className="pl-lead">
        {ranked.length} games keep scores.{" "}
        <Link href="/play/profile">Create a profile</Link> to appear.
      </p>
      {hasPlayApi ? (
        ranked.map((g) => (
          <FoldedLeaderboard key={g.slug} slug={g.slug} title={g.title}>
            <p>
              <Link href={`/play/${g.slug}`}>Play {g.title}</Link>
            </p>
          </FoldedLeaderboard>
        ))
      ) : (
        <p className="pl-muted">
          Leaderboards are not switched on for this site. Your best scores are
          on your <Link href="/play/profile">profile</Link>.
        </p>
      )}
    </>
  );
}
