"use client";

import { useEffect, useRef, useState } from "react";
import {
  isVectorPattern,
  patternSvg,
  previewUrl,
  svgUri,
  vectorSvg,
  type FontBrief,
  type ListedBrief,
  type ListedCategory,
  type Vector,
} from "@utilora/tool-registry/design";
import { loadFont } from "@/lib/design-browser";

export function VectorArt({
  vector,
  color,
  stroke,
  size = 48,
  alt = "",
}: {
  vector: Vector;
  color?: string;
  stroke?: number;
  size?: number;
  alt?: string;
}) {
  // Data URI images keep ids apart and never run scripts.
  return (
    <img
      src={svgUri(vectorSvg(vector, { color, stroke }))}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      className={
        // currentColor falls back to black, which dark mode inverts.
        !color && /currentColor/.test(vector.b)
          ? "dsn-vector is-mono"
          : "dsn-vector"
      }
    />
  );
}

export function FontSample({
  font,
  text,
  size = 34,
  style,
}: {
  font: FontBrief;
  text: string;
  size?: number;
  style?: React.CSSProperties;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const [family, setFamily] = useState<string>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    let live = true;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (!entry?.isIntersecting) return;
        watch.disconnect();
        loadFont(font).then(
          (name) => live && setFamily(name),
          () => live && setFailed(true),
        );
      },
      { rootMargin: "300px" },
    );
    watch.observe(node);
    return () => {
      live = false;
      watch.disconnect();
    };
  }, [font]);
  return (
    <span
      ref={ref}
      className="dsn-font"
      data-ready={family ? "" : undefined}
      style={{
        fontFamily: family ? `"${family}", sans-serif` : undefined,
        fontSize: size,
        ...style,
      }}
    >
      {failed ? "Preview unavailable" : text}
    </span>
  );
}

export function ListedArt({
  category,
  item,
  text,
  eager,
}: {
  category: ListedCategory;
  item: ListedBrief;
  text?: string;
  eager?: boolean;
}) {
  if ("weights" in item)
    return (
      <span className="dsn-font-card">
        <FontSample font={item} text={text || item.name} />
      </span>
    );
  if (isVectorPattern(item))
    return (
      <span
        className="dsn-tile"
        style={{
          backgroundImage: `url("${svgUri(patternSvg(item, item.colors, Math.max(1, 48 / item.width)))}")`,
        }}
      />
    );
  return (
    <img
      src={previewUrl(category, item, 500)}
      srcSet={
        item.link?.startsWith("w:") && item.width > 960
          ? `${previewUrl(category, item, 500)} 500w, ${previewUrl(category, item, 960)} 960w`
          : undefined
      }
      sizes="(max-width: 700px) 92vw, 420px"
      alt=""
      width={category === "textures" ? 512 : 640}
      height={
        category === "textures"
          ? 512
          : Math.round((640 * item.height) / item.width)
      }
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      className={category === "mockups" ? "dsn-image is-whole" : "dsn-image"}
      style={{
        backgroundColor: category === "mockups" ? undefined : item.colors[0],
      }}
    />
  );
}
