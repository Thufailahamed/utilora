"use client";

import { useEffect, useRef, useState, type ComponentProps } from "react";
import type { VideoSource } from "@utilora/media-engine/edit";
import { drawStrip, readWave } from "@/lib/video-browser";
import { TrimRail } from "./trim-rail";

const BUCKETS = 240;

/** Frames and sound of the clip, with trim handles and a playhead. */
export function VideoTimeline({
  file,
  source,
  ...rail
}: { file: File; source: VideoSource } & Omit<
  ComponentProps<typeof TrimRail>,
  "total" | "children" | "cut"
>) {
  const strip = useRef<HTMLCanvasElement>(null);
  const [wave, setWave] = useState<number[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    setWave([]);
    void (async () => {
      // The timeline works without either picture, so a failure stays quiet.
      if (strip.current)
        await drawStrip(file, source, strip.current, signal).catch(() => {});
      const peaks = await readWave(file, source, BUCKETS, signal).catch(
        () => [],
      );
      if (!signal.aborted) setWave(peaks);
    })();
    return () => controller.abort();
  }, [file, source]);

  return (
    <TrimRail total={source.durationSec} {...rail}>
      <canvas ref={strip} aria-hidden="true" />
      {wave.length > 0 && (
        <svg
          className="vd-wave"
          viewBox={`0 0 ${BUCKETS} 20`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d={wave
              .map((peak, i) => {
                const h = Math.max(0.6, peak * 18);
                return `M${i + 0.5} ${10 - h / 2}v${h}`;
              })
              .join("")}
          />
        </svg>
      )}
    </TrimRail>
  );
}
