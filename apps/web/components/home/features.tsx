"use client";

import { useEffect, useRef, useState, type CSSProperties } from "react";
import Link from "next/link";
import { ArrowRight, Pause, Play, Volume2, VolumeX } from "lucide-react";
import { WeightText } from "./weight-text";
import { motionOff } from "./motion";

/** Films are drawn by scripts/tour. `seconds` drives the progress line. */
const SLIDES = [
  {
    film: "search",
    seconds: 13.6,
    about:
      "On a phone, typing compress opens the image compressor, which halves a photo of a lake.",
    title: "Every tool sits one search away",
    line: "Type what you need and press Enter",
    cta: "Browse tools",
    href: "/tools",
    tone: "violet",
  },
  {
    film: "cutout",
    seconds: 13.4,
    about:
      "A corgi is cut out of a photo and stands on a beach, a snowy road, a terrace and a lawn.",
    title: "Edit photos without uploading them",
    line: "Cut out the subject and drop it on anything",
    cta: "Open Image",
    href: "/image",
    tone: "lilac",
  },
  {
    film: "merge",
    seconds: 13.8,
    about:
      "Papers on a desk line up and merge into one four page PDF, then its pages turn.",
    title: "Put loose pages into one PDF",
    line: "Merge, split, reorder and rotate in the browser",
    cta: "Open PDF",
    href: "/pdf",
    tone: "orange",
  },
  {
    film: "number",
    seconds: 13.6,
    about:
      "A restaurant tip, a marathon in kilometres and ten years of savings are worked out.",
    title: "Get the number and move on",
    line: "Units, percentages, dates and money",
    cta: "Open Calculators",
    href: "/calculators",
    tone: "lime",
  },
  {
    film: "agent",
    seconds: 13.8,
    about:
      "On a laptop, an agent calls the image compressor to shrink a photo.",
    title: "Hand the same tools to your agent",
    line: "Connect through MCP, the API, SDKs or the CLI",
    cta: "Open Agent Hub",
    href: "/agents",
    tone: "sky",
  },
] as const;

export function Features() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [muted, setMuted] = useState(true);
  const [visible, setVisible] = useState(false);
  const [playing, setPlaying] = useState(false);
  const ref = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const slide = SLIDES[index]!;
  const running = visible && !paused;
  const src = `/home/tour/${slide.film}.mp4`;

  useEffect(() => {
    if (motionOff()) setPaused(true);
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(Boolean(entry?.isIntersecting)),
      { threshold: 0.25 },
    );
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);

  // One element plays every film, so a browser that allowed sound once keeps
  // allowing it. A film is only fetched when it is about to play.
  useEffect(() => {
    const el = video.current!;
    if (!running) {
      el.pause();
      if (el.getAttribute("src") !== src && el.hasAttribute("src")) {
        el.removeAttribute("src");
        el.load();
      }
      return;
    }
    if (el.getAttribute("src") !== src) el.src = src;
    el.play().catch((error: DOMException) => {
      if (error.name === "NotAllowedError") setPaused(true);
    });
  }, [running, src]);

  return (
    <section
      ref={ref}
      className="hm-tour"
      aria-labelledby="tour-title"
      data-running={running && playing}
      style={{ "--seconds": `${slide.seconds}s` } as CSSProperties}
    >
      <div className="hm-tour-list">
        <h2 id="tour-title">
          <WeightText>See it work.</WeightText>
        </h2>
        <ol>
          {SLIDES.map((entry, i) => (
            <li key={entry.title} data-now={i === index}>
              <button
                type="button"
                aria-current={i === index ? "true" : undefined}
                onClick={() => setIndex(i)}
              >
                {entry.title}
              </button>
              <div inert={i !== index}>
                <p>
                  {entry.line}.{" "}
                  <Link href={entry.href}>
                    {entry.cta} <ArrowRight size={15} aria-hidden="true" />
                  </Link>
                </p>
              </div>
              {i === index && <i aria-hidden="true" />}
            </li>
          ))}
        </ol>
      </div>
      <div className="hm-screening">
        <div className="hm-screen" data-tone={slide.tone}>
          <video
            ref={video}
            poster={running ? undefined : `/home/tour/${slide.film}.webp`}
            muted={muted}
            playsInline
            preload="none"
            aria-label={slide.about}
            onPlaying={() => setPlaying(true)}
            onPause={() => setPlaying(false)}
            onWaiting={() => setPlaying(false)}
            onEnded={() => setIndex((now) => (now + 1) % SLIDES.length)}
          />
        </div>
        <div className="hm-screen-controls">
          <button
            type="button"
            aria-label={muted ? "Turn sound on" : "Turn sound off"}
            data-cur={muted ? "Sound on" : "Sound off"}
            onClick={() => setMuted((value) => !value)}
          >
            {muted ? (
              <VolumeX aria-hidden="true" />
            ) : (
              <Volume2 aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            aria-label={paused ? "Play the tour" : "Pause the tour"}
            data-cur={paused ? "Play" : "Pause"}
            onClick={() => setPaused((value) => !value)}
          >
            {paused ? (
              <Play aria-hidden="true" />
            ) : (
              <Pause aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </section>
  );
}
