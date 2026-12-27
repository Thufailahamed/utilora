import Link from "next/link";
import { ArrowLeft } from "lucide-react";

const RELATED_TOOLS = [
  { href: "/watch/tools/movie-roulette", label: "Movie Roulette" },
  { href: "/watch/tools/tonight", label: "Watch Tonight" },
  { href: "/watch/tools/compare", label: "Compare Titles" },
  { href: "/watch/tools/bracket", label: "Bracket Tournament" },
  { href: "/watch/tools/weekend-planner", label: "Weekend Planner" },
];

export function ToolShell({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-8">
      <div>
        <Link
          href="/watch/tools"
          className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-[#acadb1] transition hover:text-[#c2fb55]"
        >
          <ArrowLeft className="h-3.5 w-3.5" /> All 20 Watch Tools
        </Link>
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
          {title}
        </h1>
        <p className="mt-1.5 max-w-2xl text-sm text-[#acadb1]">{description}</p>
      </div>

      {children}

      <section className="border-t border-white/10 pt-6">
        <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-[#acadb1]">
          Related Tools
        </p>
        <div className="flex flex-wrap gap-2">
          {RELATED_TOOLS.map((t) => (
            <Link
              key={t.href}
              href={t.href}
              className="rounded-full border border-white/15 px-3.5 py-1.5 text-xs font-medium text-zinc-300 transition hover:border-[#c2fb55] hover:text-[#c2fb55]"
            >
              {t.label}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
