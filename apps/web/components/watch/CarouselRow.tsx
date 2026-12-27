"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";
import { PosterCard } from "./PosterCard";

export function CarouselRow({
  title,
  subtitle,
  items,
  viewAllHref,
  priority = false,
}: {
  title: string;
  subtitle?: string;
  items: TitleCard[];
  viewAllHref?: string;
  priority?: boolean;
}) {
  const railRef = useRef<HTMLDivElement>(null);
  const [canPrev, setCanPrev] = useState(false);
  const [canNext, setCanNext] = useState(false);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;

    const update = () => {
      setCanPrev(rail.scrollLeft > 3);
      setCanNext(rail.scrollLeft + rail.clientWidth < rail.scrollWidth - 3);
    };
    update();

    rail.addEventListener("scroll", update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(rail);
    return () => {
      rail.removeEventListener("scroll", update);
      ro.disconnect();
    };
  }, [items.length]);

  if (items.length === 0) return null;

  function scrollRail(dir: -1 | 1) {
    const rail = railRef.current;
    if (!rail) return;
    rail.scrollBy({
      left: dir * rail.clientWidth * 0.78,
      behavior: "smooth",
    });
  }

  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="text-[clamp(1.4rem,2.05vw,2.35rem)] font-semibold tracking-[-0.045em] text-white">
            {title}
          </h2>
          {subtitle ? (
            <p className="mt-0.5 text-xs text-[#acadb1] sm:text-sm">
              {subtitle}
            </p>
          ) : null}
        </div>

        <div className="flex items-center gap-2.5">
          {viewAllHref ? (
            <Link
              href={viewAllHref}
              className="mr-1 text-sm font-medium text-[#d0d1d3] transition hover:text-[#c2fb55]"
            >
              View all
            </Link>
          ) : null}
          <button
            type="button"
            aria-label={`Scroll ${title} back`}
            disabled={!canPrev}
            onClick={() => scrollRail(-1)}
            className="hidden h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/[0.03] text-white backdrop-blur-md transition hover:border-white/50 hover:bg-white/15 disabled:opacity-35 sm:inline-flex"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button
            type="button"
            aria-label={`Scroll ${title} forward`}
            disabled={!canNext}
            onClick={() => scrollRail(1)}
            className="hidden h-9 w-9 items-center justify-center rounded-full border border-white/20 bg-white/[0.03] text-white backdrop-blur-md transition hover:border-white/50 hover:bg-white/15 disabled:opacity-35 sm:inline-flex"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div ref={railRef} className="uw-rail">
        {items.map((item, idx) => (
          <PosterCard
            key={item.id}
            item={item}
            priority={priority && idx < 6}
          />
        ))}
      </div>
    </section>
  );
}
