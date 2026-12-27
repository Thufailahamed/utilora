import Link from "next/link";
import type { Metadata } from "next";
import {
  Shuffle,
  Scale,
  Clock,
  Users,
  CalendarClock,
  Film,
  Gamepad2,
  Sparkles,
  Calendar,
  Tv,
  ShieldCheck,
  HelpCircle,
  Layers,
  Trophy,
  HeartHandshake,
  ListChecks,
  Star,
  DollarSign,
  CalendarDays,
} from "lucide-react";

export const metadata: Metadata = {
  title: "20 Interactive Entertainment Tools",
  description:
    "20 interactive movie & TV utilities: Roulette, Watch Tonight, Comparison, Watch Party, Marathon, Franchise Order, Binge Calculator, Brackets, Trivia, and more.",
};

const TOOLS = [
  {
    href: "/watch/tools/movie-roulette",
    title: "1. Movie Roulette",
    desc: "Spin for a random verified film or series.",
    icon: Shuffle,
  },
  {
    href: "/watch/tools/tonight",
    title: "2. What Should I Watch Tonight?",
    desc: "3-step guided recommendation questionnaire.",
    icon: Sparkles,
  },
  {
    href: "/watch/tools/compare",
    title: "3. Movie Comparison",
    desc: "Side-by-side ratings, runtime, language & format.",
    icon: Scale,
  },
  {
    href: "/watch/tools/watch-party",
    title: "4. Watch Party Picker",
    desc: "Group voting on shortlisted titles.",
    icon: Users,
  },
  {
    href: "/watch/tools/marathon",
    title: "5. Movie Marathon Planner",
    desc: "Build a timed marathon with intermissions.",
    icon: CalendarClock,
  },
  {
    href: "/watch/tools/franchise-order",
    title: "6. Franchise Watch Order",
    desc: "Verified chronological & release-order guides.",
    icon: Film,
  },
  {
    href: "/watch/tools/binge-calculator",
    title: "7. Binge Time Calculator",
    desc: "Exact hours and days to finish any series.",
    icon: Clock,
  },
  {
    href: "/watch/tools/countdown",
    title: "8. Movie Release Countdown",
    desc: "Live day countdowns for confirmed releases.",
    icon: Calendar,
  },
  {
    href: "/watch/tools/subscriptions",
    title: "9. Streaming Subscription Explorer",
    desc: "Discover titles across your subscriptions.",
    icon: Tv,
  },
  {
    href: "/watch/tools/family-finder",
    title: "10. Family Movie Finder",
    desc: "Filter by verified age classifications.",
    icon: ShieldCheck,
  },
  {
    href: "/watch/tools/trivia",
    title: "11. Movie Trivia",
    desc: "Multi-question trivia from verified metadata.",
    icon: HelpCircle,
  },
  {
    href: "/watch/tools/quiz",
    title: "12. Daily Movie Challenge",
    desc: "Guess today's film from its tagline.",
    icon: Gamepad2,
  },
  {
    href: "/watch/tools/genre-picker",
    title: "13. Random Genre Picker",
    desc: "Spin a genre and view top matching titles.",
    icon: Shuffle,
  },
  {
    href: "/watch/tools/tier-list",
    title: "14. Movie Tier List Maker",
    desc: "Rank titles into S, A, B, C, and D tiers.",
    icon: Layers,
  },
  {
    href: "/watch/tools/bracket",
    title: "15. Movie Bracket Tournament",
    desc: "8-title head-to-head elimination bracket.",
    icon: Trophy,
  },
  {
    href: "/watch/tools/compatibility",
    title: "16. Taste Compatibility Calculator",
    desc: "Compare two viewers' genre overlap.",
    icon: HeartHandshake,
  },
  {
    href: "/watch/tools/watchlist-randomizer",
    title: "17. Watchlist Randomizer",
    desc: "Pick randomly from your Want to Watch queue.",
    icon: ListChecks,
  },
  {
    href: "/watch/tools/rating-guess",
    title: "18. Rating Guessing Challenge",
    desc: "Guess the verified rating within ±0.5.",
    icon: Star,
  },
  {
    href: "/watch/tools/budget-compare",
    title: "19. Budget & Revenue Comparison",
    desc: "Compare verified budgets and box-office.",
    icon: DollarSign,
  },
  {
    href: "/watch/tools/weekend-planner",
    title: "20. Weekend Watch Planner",
    desc: "Plan Friday, Saturday, and Sunday viewing.",
    icon: CalendarDays,
  },
];

export default function ToolsHubPage() {
  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-white sm:text-5xl">
          Watch tools
        </h1>
        <p className="mt-2 text-sm text-[#acadb1]">
          20 interactive utilities to help you decide, plan, compare, and play.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {TOOLS.map((tool) => {
          const Icon = tool.icon;
          return (
            <Link
              key={tool.href}
              href={tool.href}
              className="group rounded-2xl border border-white/10 bg-[#151619] p-5 transition hover:border-[#c2fb55]/60"
            >
              <Icon className="h-5 w-5 text-[#c2fb55]" />
              <h2 className="mt-3.5 text-base font-semibold text-white group-hover:text-[#c2fb55]">
                {tool.title}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-[#acadb1]">
                {tool.desc}
              </p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}
