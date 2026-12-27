import Link from "next/link";

export function WatchFooter() {
  return (
    <footer className="mx-[var(--pad)] mt-16 flex flex-wrap items-center gap-6 border-t border-white/15 py-9 pb-28 text-sm text-[#a7aaaf] md:pb-10">
      <Link
        href="/watch"
        className="uw-brand text-white"
        aria-label="ZappyKit Watch home"
      >
        <img alt="" width={24} height={24} src="/watch-ui/mark.svg" />
        <b>zappykit</b>
        <span>watch</span>
      </Link>

      <nav className="flex flex-wrap gap-5 text-xs">
        <Link href="/watch/movies" className="hover:text-[#c2fb55]">
          Movies
        </Link>
        <Link href="/watch/tv" className="hover:text-[#c2fb55]">
          TV Shows
        </Link>
        <Link href="/watch/mood" className="hover:text-[#c2fb55]">
          Mood Matcher
        </Link>
        <Link href="/watch/collections" className="hover:text-[#c2fb55]">
          Collections
        </Link>
        <Link href="/watch/upcoming" className="hover:text-[#c2fb55]">
          Calendar
        </Link>
        <Link href="/watch/tools" className="hover:text-[#c2fb55]">
          Tools
        </Link>
        <Link href="/watch/auth" className="hover:text-[#c2fb55]">
          Preferences
        </Link>
        <Link href="/sitemap.xml" className="hover:text-[#c2fb55]">
          Sitemap
        </Link>
      </nav>

      <p className="ml-auto text-xs text-zinc-500">
        Metadata via Wikidata (CC0), TVmaze &amp; local fixtures · No
        unauthorized streams
      </p>
    </footer>
  );
}
