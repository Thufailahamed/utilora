"use client";

import type { CSSProperties } from "react";
import { Upload } from "lucide-react";
import { LoopVideo } from "@/components/home/loop-video";
import { askStudio, type Preset } from "./studio-edits";

const SCREENS: [shape: string, use: string, at: number][] = [
  ["9:16", "Reels, Shorts, TikTok", 9],
  ["4:5", "Feed posts", 1],
  ["1:1", "Square posts", 7],
  ["16:9", "YouTube, slides", 11],
];

/** The same clip in four shapes, on one floor line. */
export function VideoScreens() {
  return (
    <div className="vd-screens">
      {SCREENS.map(([shape, use, at]) => (
        <button
          key={shape}
          type="button"
          style={{ "--shape": shape.replace(":", " / ") } as CSSProperties}
          data-shape={shape}
          onClick={() =>
            askStudio({
              sample: true,
              edit: "shape",
              patch: { shape, fit: shape === "16:9" ? "blur" : "crop" },
            })
          }
        >
          <span aria-hidden="true">
            <LoopVideo
              src={`/video-studio/sample.mp4#t=${at}`}
              poster={`/video-studio/frame-${at}.webp`}
            />
          </span>
          <strong>{shape}</strong> <small>{use}</small>
          <em className="sr-only">, try it on the sample clip</em>
        </button>
      ))}
    </div>
  );
}

const JOBS: (Preset & { title: string; spec: string })[] = [
  {
    title: "Send it on Discord",
    spec: "Under 10 MB",
    edit: "small",
    patch: { target: 10e6 },
  },
  {
    title: "Attach it to an email",
    spec: "Under 25 MB",
    edit: "small",
    patch: { target: 25e6 },
  },
  {
    title: "Post it as a Reel",
    spec: "9:16, blurred edges",
    edit: "shape",
    patch: { shape: "9:16", fit: "blur" },
  },
  {
    title: "Loop it in a README",
    spec: "GIF, 640 px, 12 fps",
    edit: "gif",
    patch: { format: "gif", gifWidth: 640, gifFps: 12 },
  },
  {
    title: "Keep only the voice",
    spec: "M4A sound file",
    edit: "sound",
    patch: { format: "m4a" },
  },
];

/** Whole jobs: pick a file and the settings are already in place. */
export function VideoJobs() {
  return (
    <ul className="vd-jobs">
      {JOBS.map(({ title, spec, edit, patch }) => (
        <li key={title}>
          <button
            type="button"
            onClick={() => askStudio({ sample: false, edit, patch })}
          >
            <strong>{title}</strong>
            <span>{spec}</span>
            <Upload aria-hidden="true" />
          </button>
        </li>
      ))}
    </ul>
  );
}
