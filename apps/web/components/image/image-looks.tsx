"use client";

import type { CSSProperties } from "react";
import { openSample } from "./studio-actions";

const LOOKS: [label: string, action: string, filter: string][] = [
  ["Enhance", "image_auto_enhance", "contrast(1.12) saturate(1.16)"],
  ["Black and white", "image_grayscale", "grayscale(1)"],
  ["Sepia", "image_sepia", "sepia(1)"],
  ["Invert", "image_invert", "invert(1)"],
  ["Brighter", "image_brightness", "brightness(1.25)"],
  ["Vivid", "image_saturation", "saturate(1.6)"],
  ["Blur", "image_blur", "blur(6px)"],
];

/** One photo cut into strips, each strip wearing a different edit. */
export function ImageLooks() {
  return (
    <div className="im-looks">
      {LOOKS.map(([label, action, filter], i) => (
        <button
          key={action}
          type="button"
          style={{ "--i": i, "--count": LOOKS.length } as CSSProperties}
          aria-label={`${label}: try it on this photo`}
          onClick={() =>
            openSample({
              src: "/gallery/files.webp",
              name: "meadow.webp",
              action,
            })
          }
        >
          <img
            src="/gallery/files.webp"
            alt=""
            loading="lazy"
            draggable={false}
            style={{ filter }}
          />
          <span>{label}</span>
        </button>
      ))}
    </div>
  );
}
