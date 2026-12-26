"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  cssSvg,
  cssText,
  type Gradient,
} from "@utilora/tool-registry/gradients";
import {
  canvasBlob,
  countUse,
  drawGradient,
  readList,
  remember,
  saveFile,
  toggleList,
} from "@/lib/gradient-browser";
import { writeJSON } from "@/lib/local-store";
import { recordWorkspaceDownload } from "@/lib/workspace-db";
import { Dialog } from "@/components/ui/dialog";
import { CopyButton } from "@/components/ui/copy-button";
import { GradientArt } from "./art";
import { LiveGradient } from "./live";

const SIZES: [string, number, number][] = [
  ["HD 1920×1080", 1920, 1080],
  ["2K 2560×1440", 2560, 1440],
  ["4K 3840×2160", 3840, 2160],
  ["Square 2048×2048", 2048, 2048],
  ["Story 1080×1920", 1080, 1920],
  ["Poster 2480×3508", 2480, 3508],
];

function sizes(g: Gradient): [string, number, number][] {
  // Studio designs are redrawn at the chosen size, so none is an enlargement.
  if (g.source === "utilora")
    return [
      [
        `Original ${g.file!.width}×${g.file!.height}`,
        g.file!.width,
        g.file!.height,
      ],
      ...SIZES,
    ];
  if (g.file) {
    const { width, height } = g.file;
    return [
      [`Original ${width}×${height}`, width, height],
      ["1080×1080", 1080, 1080],
    ].filter(
      ([, w, h]) => (w as number) <= width && (h as number) <= height,
    ) as [string, number, number][];
  }
  return SIZES;
}

export function GradientActions({ gradient: g }: { gradient: Gradient }) {
  const options = sizes(g);
  const [size, setSize] = useState(0);
  const [status, say] = useState("");
  const [full, setFull] = useState(false);
  const [motion, setMotion] = useState(false);
  const close = useCallback(() => setFull(false), []);
  const [favorite, setFavorite] = useState(false);
  const [saved, setSaved] = useState(false);
  const code = cssText(g);

  useEffect(() => {
    remember(g.id);
    setFavorite(readList("favorites").includes(g.id));
    setSaved(readList("collection").includes(g.id));
  }, [g.id]);

  async function download(format: "png" | "webp" | "svg" | "css" | "json") {
    const [, width, height] = options[size]!;
    say("Preparing…");
    try {
      let blob: Blob;
      if (format === "css") blob = new Blob([code!], { type: "text/css" });
      else if (format === "json")
        blob = new Blob([JSON.stringify(g, null, 2)], {
          type: "application/json",
        });
      else if (format === "svg")
        blob = new Blob([cssSvg(g.css!, width, height)], {
          type: "image/svg+xml",
        });
      else if (
        g.file?.path.endsWith(`.${format}`) &&
        width === g.file.width &&
        height === g.file.height
      )
        blob = await (await fetch(g.file.path)).blob();
      else
        blob = await canvasBlob(
          await drawGradient(g, width, height),
          `image/${format}`,
        );
      const name = `${g.id}${format === "css" || format === "json" ? "" : `-${width}x${height}`}.${format}`;
      saveFile(blob, name);
      countUse(g.id);
      recordWorkspaceDownload({
        toolId: "gradients",
        toolName: "ZappyKit Gradients",
        filename: name,
      });
      say(`Downloaded ${name}.`);
    } catch {
      say(
        "This browser cannot rasterise the definition. Download SVG or CSS instead.",
      );
    }
  }

  return (
    <div className="grad-actions">
      <div className="grad-hero grad-frame">
        <GradientArt
          gradient={g}
          alt={`${g.name} preview`}
          width={1280}
          height={720}
          full
        />
        {motion && <LiveGradient id={g.id} />}
      </div>
      <div className="grad-bar">
        {g.source === "utilora" && (
          <button aria-pressed={motion} onClick={() => setMotion(!motion)}>
            {motion ? "Pause motion" : "Play motion"}
          </button>
        )}
        <button onClick={() => setFull(true)}>Fullscreen preview</button>
        <button
          aria-pressed={favorite}
          onClick={() =>
            setFavorite(toggleList("favorites", g.id).includes(g.id))
          }
        >
          {favorite ? "Favorited" : "Save to favorites"}
        </button>
        <button
          aria-pressed={saved}
          onClick={() =>
            setSaved(toggleList("collection", g.id).includes(g.id))
          }
        >
          {saved ? "In your collection" : "Add to collection"}
        </button>
        <Link
          href="/templates"
          onClick={() => writeJSON("gradient-selected", g.id)}
        >
          Use in ZappyKit Templates
        </Link>
      </div>
      <div className="grad-bar">
        <label>
          Size
          <select
            value={size}
            onChange={(e) => setSize(Number(e.target.value))}
          >
            {options.map(([label], i) => (
              <option key={label} value={i}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <button onClick={() => download("png")}>PNG</button>
        {g.file ? (
          <button onClick={() => download("webp")}>WebP</button>
        ) : (
          <>
            <button onClick={() => download("svg")}>SVG</button>
            <button onClick={() => download("css")}>CSS</button>
          </>
        )}
        <button onClick={() => download("json")}>JSON</button>
      </div>
      <p role="status">{status}</p>
      {code && (
        <details>
          <summary>CSS definition</summary>
          <CopyButton text={code} label="Copy CSS" />
          <pre tabIndex={0}>{code}</pre>
        </details>
      )}
      {full && (
        <Dialog open onClose={close} title={g.name} className="grad-viewer">
          <GradientArt
            gradient={g}
            alt={`${g.name} fullscreen preview`}
            width={1600}
            height={900}
            full
          />
          <button onClick={close}>Close</button>
        </Dialog>
      )}
    </div>
  );
}
