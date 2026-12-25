"use client";

import { useEffect, useRef } from "react";
import { motionOff } from "./motion";

/** Muted decorative loop: loads near the viewport, pauses off screen.
    Stays still inside `[data-paused]`. */
export function LoopVideo({ src, poster }: { src: string; poster: string }) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const video = ref.current;
    if (!video || motionOff()) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry?.isIntersecting) {
        if (!video.src) video.src = src;
        if (!video.closest("[data-paused]")) video.play().catch(() => {});
      } else video.pause();
    });
    observer.observe(video);
    return () => {
      observer.disconnect();
      video.pause();
    };
  }, [src]);
  return (
    <video
      ref={ref}
      poster={poster}
      muted
      loop
      playsInline
      preload="none"
      tabIndex={-1}
      aria-hidden="true"
    />
  );
}
