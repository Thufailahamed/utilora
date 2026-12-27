import Link from "next/link";

export default function WatchNotFound() {
  return (
    <div className="mx-auto max-w-lg rounded-2xl border border-white/10 bg-[#151619] p-10 text-center space-y-4">
      <span className="text-xs font-semibold uppercase tracking-widest text-[#c2fb55]">
        404
      </span>
      <h1 className="text-3xl font-bold text-white">Title or page not found</h1>
      <p className="text-sm text-[#acadb1]">
        The requested film, series, profile, or collection could not be found.
      </p>
      <div className="flex justify-center gap-3 pt-2">
        <Link href="/watch" className="uw-btn uw-btn-primary">
          Explore ZappyKit Watch
        </Link>
        <Link href="/watch/discover" className="uw-btn uw-btn-ghost">
          Search Catalog
        </Link>
      </div>
    </div>
  );
}
