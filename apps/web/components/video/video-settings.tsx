"use client";

import { useEffect, useRef, type RefObject } from "react";
import {
  FlipHorizontal2,
  RotateCcw,
  RotateCw,
  SkipBack,
  SkipForward,
} from "lucide-react";
import {
  planFrame,
  VIDEO_LOOKS,
  type VideoRecipe,
  type VideoSource,
} from "@utilora/media-engine/edit";
import { createCompositor } from "@/lib/video-browser";
import { clock, megabytes } from "@/lib/format";
import { FORMAT_NAMES, LOOK_NAMES, type EditId } from "./studio-edits";
import { Choice, Range } from "./video-fields";

type Props = {
  edit: EditId;
  source: VideoSource;
  recipe: VideoRecipe;
  base: VideoRecipe;
  video: RefObject<HTMLVideoElement | null>;
  at: number;
  set: (patch: Partial<VideoRecipe>) => void;
};

const LIMITS = [
  [8e6, "8 MB"],
  [10e6, "10 MB"],
  [16e6, "16 MB"],
  [25e6, "25 MB"],
  [50e6, "50 MB"],
  [100e6, "100 MB"],
] as const;

export function VideoSettings({
  edit,
  source,
  recipe,
  base,
  video,
  at,
  set,
}: Props) {
  const short = Math.min(source.width, source.height);
  switch (edit) {
    case "trim":
      return (
        <>
          <p className="vd-length">
            <strong>{clock(recipe.end - recipe.start)}</strong>
            of {clock(source.durationSec)}
          </p>
          <div className="vd-pair">
            <button
              type="button"
              onClick={() => set({ start: Math.min(at, recipe.end - 0.1) })}
            >
              <SkipBack aria-hidden="true" /> Start here
            </button>
            <button
              type="button"
              onClick={() => set({ end: Math.max(at, recipe.start + 0.1) })}
            >
              <SkipForward aria-hidden="true" /> End here
            </button>
          </div>
          <Range
            label="Start"
            text={clock(recipe.start)}
            min={0}
            max={source.durationSec}
            step={0.05}
            value={recipe.start}
            onChange={(value) =>
              set({ start: Math.min(value, recipe.end - 0.1) })
            }
          />
          <Range
            label="End"
            text={clock(recipe.end)}
            min={0}
            max={source.durationSec}
            step={0.05}
            value={recipe.end}
            onChange={(value) =>
              set({
                end: Math.min(
                  source.durationSec,
                  Math.max(value, recipe.start + 0.1),
                ),
              })
            }
          />
        </>
      );
    case "small": {
      const limits = LIMITS.filter(([bytes]) => bytes < source.sizeBytes);
      const percent = Math.round((recipe.target / source.sizeBytes) * 100);
      return (
        <>
          <Range
            label="File size"
            text={
              recipe.target
                ? `${megabytes(recipe.target)}, ${percent}%`
                : "As is"
            }
            min={5}
            max={100}
            value={recipe.target ? percent : 100}
            onChange={(value) =>
              set({
                target:
                  value >= 100
                    ? 0
                    : Math.round((source.sizeBytes * value) / 100),
              })
            }
          />
          {limits.length > 0 && (
            <Choice
              label="Or a common limit"
              options={limits}
              value={recipe.target as (typeof LIMITS)[number][0]}
              onChange={(target) => set({ target })}
            />
          )}
          <p className="vd-tip">
            Bitrate, frame rate and picture size are worked out for you.
          </p>
        </>
      );
    }
    case "shape":
      return (
        <>
          <Choice
            label="Shape"
            options={["original", "9:16", "1:1", "4:5", "16:9", "21:9"].map(
              (shape) => [
                shape,
                <span className="vd-ratio" key={shape}>
                  <i
                    style={{
                      aspectRatio:
                        shape === "original"
                          ? `${source.width} / ${source.height}`
                          : shape.replace(":", " / "),
                    }}
                  />
                  {shape === "original" ? "As is" : shape}
                </span>,
              ],
            )}
            value={recipe.shape}
            onChange={(shape) => set({ shape })}
          />
          {recipe.shape !== "original" && (
            <Choice
              label="Fill"
              options={[
                ["crop", "Crop"],
                ["blur", "Blur"],
                ["black", "Black"],
              ]}
              value={recipe.fit}
              onChange={(fit) => set({ fit })}
            />
          )}
          {recipe.shape !== "original" && recipe.fit === "crop" && (
            <Range
              label="Keep in view"
              text={`${recipe.focus}%`}
              min={0}
              max={100}
              value={recipe.focus}
              onChange={(focus) => set({ focus })}
            />
          )}
        </>
      );
    case "gif":
      return (
        <>
          <Choice
            label="Longest side"
            options={[
              [320, "320 px"],
              [480, "480 px"],
              [640, "640 px"],
            ]}
            value={recipe.gifWidth}
            onChange={(gifWidth) => set({ gifWidth })}
          />
          <Choice
            label="Frames a second"
            options={[
              [8, "8"],
              [12, "12"],
              [20, "20"],
            ]}
            value={recipe.gifFps}
            onChange={(gifFps) => set({ gifFps })}
          />
          <p className="vd-tip">
            GIFs grow fast. Trim to a few seconds for a small file.
          </p>
        </>
      );
    case "speed":
      return (
        <Choice
          label="Speed"
          options={[0.25, 0.5, 0.75, 1, 1.25, 1.5, 2, 3, 4].map((speed) => [
            speed,
            `${speed}×`,
          ])}
          value={recipe.speed}
          onChange={(speed) => set({ speed })}
        />
      );
    case "sound": {
      if (!source.hasAudio)
        return <p className="vd-tip">This video has no sound track.</p>;
      const only = recipe.format === "wav" || recipe.format === "m4a";
      return (
        <Choice
          label="Sound"
          options={[
            ["keep", "Keep"],
            ["mute", "Mute"],
            ["m4a", "Save as M4A"],
            ["wav", "Save as WAV"],
          ]}
          value={only ? recipe.format : recipe.mute ? "mute" : "keep"}
          onChange={(value) =>
            set(
              value === "m4a" || value === "wav"
                ? { mute: false, format: value }
                : {
                    mute: value === "mute",
                    format: only ? base.format : recipe.format,
                  },
            )
          }
        />
      );
    }
    case "look":
      return (
        <>
          <Looks source={source} recipe={recipe} video={video} set={set} />
          {recipe.look !== "none" && (
            <Range
              label="Strength"
              text={`${recipe.strength}%`}
              min={10}
              max={100}
              value={recipe.strength}
              onChange={(strength) => set({ strength })}
            />
          )}
        </>
      );
    case "caption":
      return (
        <>
          <div className="im-field">
            <label htmlFor="vd-caption">Text</label>
            <input
              id="vd-caption"
              className="vd-text"
              type="text"
              maxLength={90}
              value={recipe.caption}
              placeholder="Wait for it…"
              autoComplete="off"
              onChange={(event) => set({ caption: event.target.value })}
            />
          </div>
          <Choice
            label="Place"
            options={[
              ["top", "Top"],
              ["middle", "Middle"],
              ["bottom", "Bottom"],
            ]}
            value={recipe.captionAt}
            onChange={(captionAt) => set({ captionAt })}
          />
        </>
      );
    case "turn": {
      const turn = (by: number) =>
        set({
          rotate: ((recipe.rotate + by + 360) % 360) as VideoRecipe["rotate"],
        });
      return (
        <div className="vd-pair is-three">
          <button type="button" onClick={() => turn(-90)}>
            <RotateCcw aria-hidden="true" /> Left
          </button>
          <button type="button" onClick={() => turn(90)}>
            <RotateCw aria-hidden="true" /> Right
          </button>
          <button
            type="button"
            aria-pressed={recipe.flip}
            onClick={() => set({ flip: !recipe.flip })}
          >
            <FlipHorizontal2 aria-hidden="true" /> Mirror
          </button>
        </div>
      );
    }
    case "size":
      return (
        <Choice
          label="Height of a wide video"
          options={[
            [0, `As is, ${short}p`] as const,
            ...[2160, 1440, 1080, 720, 480, 360]
              .filter((size) => size < short)
              .map((size) => [size, `${size}p`] as const),
          ]}
          value={recipe.short}
          onChange={(value) => set({ short: value })}
        />
      );
    case "format":
      return (
        <>
          <Choice
            label="Convert to"
            options={(["mp4", "webm", "mov"] as const).map((format) => [
              format,
              FORMAT_NAMES[format],
            ])}
            value={recipe.format as "mp4" | "webm" | "mov"}
            onChange={(format) => set({ format })}
          />
          <p className="vd-tip">
            MP4 plays almost everywhere. If only the wrapper changes, the
            picture is copied untouched.
          </p>
        </>
      );
    case "frame":
      return (
        <p className="vd-length">
          <strong>{clock(at)}</strong>
          Move the playhead to pick the frame.
        </p>
      );
  }
}

/** The current frame in every look. */
function Looks({
  source,
  recipe,
  video,
  set,
}: Pick<Props, "source" | "recipe" | "video" | "set">) {
  const root = useRef<HTMLDivElement>(null);
  const { shape, fit, focus, rotate, flip } = recipe;
  useEffect(() => {
    const player = video.current;
    if (!player || !root.current) return;
    // One compositor paints all swatches: browsers allow few WebGL contexts.
    const work = document.createElement("canvas");
    const compose = createCompositor(work);
    const paint = () => {
      if (player.readyState < 2) return;
      for (const canvas of root.current?.querySelectorAll("canvas") ?? []) {
        const swatch: VideoRecipe = {
          ...recipe,
          caption: "",
          strength: 100,
          look: canvas.dataset.look as VideoRecipe["look"],
        };
        compose(
          (ctx, ...box) => ctx.drawImage(player, ...box),
          swatch,
          planFrame(source, swatch, 120),
        );
        canvas.width = work.width;
        canvas.height = work.height;
        canvas.getContext("2d")?.drawImage(work, 0, 0);
      }
    };
    paint();
    player.addEventListener("seeked", paint);
    return () => player.removeEventListener("seeked", paint);
    // Swatches follow the frame and its shape, not the look that is picked.
  }, [source, video, shape, fit, focus, rotate, flip]);
  return (
    <div className="vd-looks" role="group" aria-label="Looks" ref={root}>
      {VIDEO_LOOKS.map((look) => (
        <button
          key={look}
          type="button"
          aria-pressed={recipe.look === look}
          onClick={() => set({ look })}
        >
          <canvas data-look={look} aria-hidden="true" />
          {LOOK_NAMES[look]}
        </button>
      ))}
    </div>
  );
}
