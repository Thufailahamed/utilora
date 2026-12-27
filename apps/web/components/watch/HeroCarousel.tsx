"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  ChevronLeft,
  ChevronRight,
  Info,
  Plus,
  Check,
  Star,
} from "lucide-react";
import type { TitleCard } from "@utilora/watch-core";
import { titleHref } from "./PosterCard";
import { getAuthorizedBackdrop } from "@/lib/watch/artwork";

function SolarDriftWordmark() {
  return (
    <svg
      viewBox="0 0 454 48"
      role="img"
      aria-label="Solar Drift"
      fill="none"
      stroke="currentColor"
      strokeWidth="5.25"
      className="my-1 w-[min(40.2vw,720px)] max-w-full overflow-visible"
    >
      <path d="M36 5H12C-.3 5-.3 24 12 24H26C38 24 38 43 26 43H2" />
      <circle cx="70" cy="24" r="19.4" />
      <path d="M107 2V43H137M148 45 169 5 190 45M207 46V5H227C244 5 244 26 227 26H210M225 26 242 45" />
      <path d="M271 5H284C311 5 311 43 284 43H271ZM322 46V5H342C359 5 359 26 342 26H325M340 26 357 45M372 2V46M392 46V5H420M392 24H416M424 5H454M439 5V46" />
    </svg>
  );
}

function LaurelIcon({ flipped = false }: { flipped?: boolean }) {
  return (
    <svg
      viewBox="0 0 18 26"
      width={18}
      height={26}
      fill="currentColor"
      aria-hidden="true"
      style={flipped ? { transform: "scaleX(-1)" } : undefined}
    >
      <path d="M16 25C6 23 1 13 6 4 2 16 10 22 16 25M5 7Q5 2 10 0Q9 5 5 7M4 12Q0 10 2 5Q5 7 4 12M5 17Q0 16 0 11Q4 12 5 17M8 21Q3 22 2 17Q6 17 8 21M13 24Q9 27 5 23Q9 21 13 24M5 12Q5 7 10 6Q9 10 5 12M6 17Q5 12 9 11Q9 15 6 17M9 21Q7 16 10 15Q12 18 9 21M14 24Q10 21 12 18Q16 20 14 24" />
    </svg>
  );
}

export function HeroCarousel({ items }: { items: TitleCard[] }) {
  // Only feature titles that have authorized hero backdrops
  const heroItems = items.filter(
    (item) =>
      getAuthorizedBackdrop(item.title, item.provenance_source) !== null,
  );
  const [index, setIndex] = useState(0);
  const [savedIds, setSavedIds] = useState<string[]>([]);
  const heroRef = useRef<HTMLElement>(null);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("utilora_library");
      if (raw) {
        setSavedIds(Object.keys(JSON.parse(raw) as Record<string, unknown>));
      }
    } catch {
      // Ignore
    }
  }, []);

  useEffect(() => {
    if (heroItems.length <= 1) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        window.scrollY < 120 &&
        !(
          e.target instanceof HTMLInputElement ||
          e.target instanceof HTMLSelectElement
        ) &&
        (e.key === "ArrowRight" || e.key === "ArrowLeft")
      ) {
        e.preventDefault();
        setIndex(
          (prev) =>
            (prev + (e.key === "ArrowLeft" ? -1 : 1) + heroItems.length) %
            heroItems.length,
        );
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [heroItems.length]);

  if (heroItems.length === 0) return null;
  const current = heroItems[index] ?? heroItems[0]!;
  const isSaved = savedIds.includes(current.id);
  const isSolarDrift = current.title.trim().toLowerCase() === "solar drift";

  function toggleWatchlist(item: TitleCard) {
    try {
      const raw = localStorage.getItem("utilora_library");
      const lib = raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
      if (lib[item.id]) {
        delete lib[item.id];
      } else {
        lib[item.id] = {
          titleId: item.id,
          slug: item.slug,
          title: item.title,
          mediaType: item.media_type,
          runtimeMinutes: item.runtime_minutes,
          status: "want_to_watch",
          updatedAt: new Date().toISOString(),
        };
      }
      localStorage.setItem("utilora_library", JSON.stringify(lib));
      setSavedIds(Object.keys(lib));
    } catch {
      // Ignore
    }
  }

  return (
    <section
      ref={heroRef}
      aria-label="Editor's picks"
      aria-roledescription="carousel"
      className="uw-hero"
      onTouchStart={(e) => {
        const t = e.touches[0];
        if (t) touchStart.current = { x: t.clientX, y: t.clientY };
      }}
      onTouchEnd={(e) => {
        if (!touchStart.current || heroItems.length <= 1) return;
        const t = e.changedTouches[0];
        if (!t) return;
        const dx = t.clientX - touchStart.current.x;
        const dy = t.clientY - touchStart.current.y;
        if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.6) {
          setIndex(
            (prev) =>
              (prev + (dx > 0 ? -1 : 1) + heroItems.length) % heroItems.length,
          );
        }
      }}
      onPointerMove={(e) => {
        if (e.pointerType === "mouse" && heroRef.current) {
          heroRef.current.style.setProperty(
            "--pan",
            `${(e.clientX / window.innerWidth - 0.5) * 12}px`,
          );
        }
      }}
      onPointerLeave={() => {
        heroRef.current?.style.setProperty("--pan", "0px");
      }}
    >
      <div className="uw-scenes">
        {heroItems.map((item, i) => {
          const art = getAuthorizedBackdrop(item.title, item.provenance_source);
          if (!art) return null;
          return (
            <img
              key={item.id}
              alt=""
              src={art.src}
              style={
                art.objectPosition
                  ? { objectPosition: art.objectPosition }
                  : undefined
              }
              fetchPriority={i === index ? "high" : "low"}
              className={`uw-scene ${i === index ? "active" : ""}`}
            />
          );
        })}
      </div>

      <div className="uw-hero-text">
        <div className="uw-laurels">
          <LaurelIcon />
          <span>Editor&apos;s pick</span>
          <LaurelIcon flipped />
        </div>

        <div aria-live="polite">
          <h1
            className={`uw-hero-title ${
              index === 1
                ? "uw-hero-title-serif"
                : index === 2
                  ? "uw-hero-title-italic"
                  : index === 3
                    ? "uw-hero-title-bold"
                    : ""
            }`}
          >
            {isSolarDrift ? <SolarDriftWordmark /> : current.title}
          </h1>

          <div className="uw-meta">
            <b>
              <Star className="h-[17px] w-[17px] fill-current" />{" "}
              {current.vote_average > 0
                ? current.vote_average.toFixed(1)
                : "NR"}
            </b>
            <span>{current.release_year ?? "TBA"}</span>
            {current.runtime_minutes ? (
              <span>
                {current.runtime_minutes >= 60
                  ? `${Math.floor(current.runtime_minutes / 60)}h ${
                      current.runtime_minutes % 60
                        ? `${current.runtime_minutes % 60}m`
                        : ""
                    }`
                  : `${current.runtime_minutes}m`}
              </span>
            ) : null}
            <span>{current.media_type.toUpperCase()}</span>
            {current.certification ? (
              <small>{current.certification}</small>
            ) : null}
          </div>

          {current.tagline ? (
            <p className="uw-hero-synopsis">{current.tagline}</p>
          ) : null}

          <div className="flex flex-wrap items-center gap-3">
            <Link href={titleHref(current)} className="uw-btn uw-btn-primary">
              <Info className="h-5 w-5" /> View details
            </Link>
            <button
              type="button"
              onClick={() => toggleWatchlist(current)}
              className={`uw-btn uw-btn-ghost ${isSaved ? "uw-saved" : ""}`}
            >
              {isSaved ? (
                <Check className="h-5 w-5" />
              ) : (
                <Plus className="h-5 w-5" />
              )}
              {isSaved ? "In watchlist" : "Watchlist"}
            </button>
          </div>
        </div>
      </div>

      {heroItems.length > 1 ? (
        <div className="uw-strip">
          <button
            type="button"
            aria-label="Previous feature"
            onClick={() =>
              setIndex(
                (prev) => (prev - 1 + heroItems.length) % heroItems.length,
              )
            }
            className="hidden h-10 w-7 items-center justify-center rounded-md text-zinc-300 transition hover:bg-white/10 hover:text-white sm:inline-flex"
          >
            <ChevronLeft className="h-5 w-5" />
          </button>
          {heroItems.map((item, i) => {
            const art = getAuthorizedBackdrop(
              item.title,
              item.provenance_source,
            );
            if (!art) return null;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={`Feature ${item.title}`}
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
                className={`uw-thumb ${i === index ? "on" : ""}`}
              >
                <img src={art.src} alt="" />
              </button>
            );
          })}
          <button
            type="button"
            aria-label="Next feature"
            onClick={() => setIndex((prev) => (prev + 1) % heroItems.length)}
            className="hidden h-10 w-7 items-center justify-center rounded-md text-zinc-300 transition hover:bg-white/10 hover:text-white sm:inline-flex"
          >
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      ) : null}
    </section>
  );
}
