import Link from "next/link";
import { Shuffle } from "lucide-react";
import { getHomePageData, discoverTitles } from "@utilora/watch-core";
import { getWatchDb } from "@/lib/watch/db";
import { HeroCarousel } from "@/components/watch/HeroCarousel";
import { CarouselRow } from "@/components/watch/CarouselRow";
import { RecentlyViewedRow } from "@/components/watch/RecentlyViewedRow";

export const dynamic = "force-dynamic";

const EDITION_COVERS = [
  "/watch-ui/art/hero.webp",
  "/watch-ui/art/harbor.webp",
  "/watch-ui/art/train.webp",
  "/watch-ui/art/race.webp",
];

export default async function WatchHomePage() {
  const db = await getWatchDb();
  const [data, under90, wikidataGlobal] = await Promise.all([
    getHomePageData(db),
    discoverTitles(db, {
      mediaType: "movie",
      maxRuntime: 90,
      sort: "rating",
      limit: 12,
    }),
    discoverTitles(db, { sort: "newest", limit: 12 }),
  ]);

  // Keep shelves distinct by avoiding repeating the exact same items across adjacent rows
  const heroPool = [
    ...data.featured,
    ...data.popularMovies.filter(
      (m) => !data.featured.some((f) => f.id === m.id),
    ),
  ];

  return (
    <div className="space-y-14">
      <HeroCarousel items={heroPool} />

      <div className="uw-wrap space-y-14">
        <RecentlyViewedRow />

        <CarouselRow
          title="Trending now"
          items={data.trendingToday}
          viewAllHref="/watch/discover?sort=trending"
          priority
        />

        {/* Mood Matcher with 3-poster Fan */}
        <section className="uw-matcher" id="moods">
          <div className="max-w-full md:max-w-[57%]">
            <h2 className="text-[clamp(2rem,3.5vw,4.2rem)] font-semibold tracking-[-0.06em] text-white">
              What&apos;s your mood?
            </h2>
            <div className="my-6 flex max-w-[590px] flex-wrap gap-2.5">
              {data.moods.slice(0, 8).map((mood) => (
                <Link
                  key={mood.id}
                  href={`/watch/discover?mood=${mood.slug}`}
                  className="rounded-full border border-white/20 px-4 py-2 text-sm font-medium text-white transition hover:border-[#c2fb55] hover:bg-[#c2fb55] hover:text-[#090c05]"
                >
                  {mood.name}
                </Link>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <Link
                href="/watch/tools/movie-roulette"
                className="inline-flex items-center gap-2 text-sm font-semibold text-[#c2fb55] hover:underline"
              >
                <Shuffle className="h-4 w-4" /> Surprise me
              </Link>
              <Link
                href="/watch/mood"
                className="text-sm font-medium text-[#d0d1d3] hover:text-white"
              >
                Open full mood matcher →
              </Link>
            </div>
          </div>

          <div className="uw-fan" aria-hidden="true">
            <Link href="/watch/movie/velvet-static" className="uw-fanart">
              <img src="/watch-ui/art/p10.webp" alt="" />
            </Link>
            <Link
              href="/watch/movie/beneath-the-pack-ice"
              className="uw-fanart"
            >
              <img src="/watch-ui/art/p9.webp" alt="" />
            </Link>
            <Link href="/watch/movie/clockwork-baker" className="uw-fanart">
              <img src="/watch-ui/art/p11.webp" alt="" />
            </Link>
          </div>
        </section>

        {/* Curated Collections (Landscape Editorial Covers) */}
        <section className="space-y-5">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-[clamp(1.4rem,2.05vw,2.35rem)] font-semibold tracking-[-0.045em] text-white">
              Curated collections
            </h2>
            <Link
              href="/watch/collections"
              className="text-sm font-medium text-[#d0d1d3] transition hover:text-[#c2fb55]"
            >
              View all
            </Link>
          </div>
          <div className="uw-editions">
            {data.collections.slice(0, 2).map((col, idx) => (
              <Link
                key={col.id}
                href={`/watch/collections/${col.slug}`}
                className="uw-edition"
              >
                <img
                  src={EDITION_COVERS[idx % EDITION_COVERS.length]}
                  alt=""
                  loading="lazy"
                />
                <div>
                  <b className="block text-[clamp(1.45rem,2.2vw,2.8rem)] font-semibold tracking-[-0.05em] text-white">
                    {col.title}
                  </b>
                  <p className="mt-1 text-sm text-[#ffffffcf]">
                    {col.description}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </section>

        <CarouselRow
          title="Popular Television Series"
          items={data.popularTv}
          viewAllHref="/watch/tv"
        />

        <CarouselRow
          title="Under 90 minutes"
          items={under90.items}
          viewAllHref="/watch/discover?mediaType=movie&maxRuntime=90"
        />

        <CarouselRow
          title="Global & Regional Archive"
          subtitle="Verified records from Wikidata (CC0) & TVmaze across Sinhala, Tamil, Malayalam, Korean, Japanese & European cinema"
          items={wikidataGlobal.items}
          viewAllHref="/watch/discover?sort=newest"
        />

        {data.upcoming.length > 0 ? (
          <CarouselRow
            title="Upcoming Releases"
            items={data.upcoming}
            viewAllHref="/watch/upcoming"
          />
        ) : null}
      </div>
    </div>
  );
}
