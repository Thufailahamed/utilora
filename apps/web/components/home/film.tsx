"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Pause, Play } from "lucide-react";
import { motionOff } from "./motion";

// One title per two-second shot in /home/film.mp4, in order.
const SHOTS = [
  ["From", "a photo"],
  ["To", "one PDF"],
  ["To", "the sum"],
  ["To", "a lucky roll"],
  ["To", "on time"],
  ["All", "in a tab"],
] as const;

export function Film() {
  const section = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const wants = useRef(true);
  const [shot, setShot] = useState(0);
  const [playing, setPlaying] = useState(false);

  useEffect(() => {
    const el = video.current!;
    if (motionOff()) wants.current = false;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          if (wants.current) el.play().catch(() => {});
        } else el.pause();
      },
      { threshold: 0.2 },
    );
    observer.observe(section.current!);
    return () => observer.disconnect();
  }, []);

  const toggle = () => {
    const el = video.current!;
    wants.current = el.paused;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  };
  const [before, after] = SHOTS[shot]!;

  return (
    <section ref={section} className="hm-film" aria-labelledby="film-title">
      <h2 id="film-title" className="sr-only">
        One place for the small jobs
      </h2>
      <div className="hm-film-screen">
        <video
          ref={video}
          src="/home/film.mp4"
          poster="/home/film.webp"
          muted
          loop
          playsInline
          preload="metadata"
          aria-label="Animated objects: a camera, a PDF, a calculator, dice, an alarm clock and headphones"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(event) =>
            setShot(
              Math.min(
                SHOTS.length - 1,
                Math.floor(event.currentTarget.currentTime / 2),
              ),
            )
          }
        />
        <p aria-hidden="true">
          <span key={shot}>
            {before} {after}
          </span>
        </p>
        <Link className="hm-film-more" href="/about">
          How Utilora works <ArrowRight size={17} aria-hidden="true" />
        </Link>
        <button
          type="button"
          className="hm-film-toggle"
          data-cur={playing ? "Pause" : "Play"}
          aria-label={playing ? "Pause the film" : "Play the film"}
          onClick={toggle}
        >
          <span>
            {playing ? (
              <Pause aria-hidden="true" />
            ) : (
              <Play aria-hidden="true" />
            )}
          </span>
        </button>
      </div>
    </section>
  );
}
