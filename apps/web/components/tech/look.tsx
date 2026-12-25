import type { CSSProperties } from "react";
import { PointerLight } from "@/components/home/pointer-light";
import { EXAMPLES, type Example } from "@/lib/tech/examples";

/** Pointer light, tilt and the glow behind the heading, for every Tech page. */
export const TechLight = () => (
  <>
    <PointerLight
      tiles=".tc-card, .tc-kinds a, .tc-duels a, .tc-rows > li > a, .tc-shot, .tc-feature"
      groups=".tc-grid, .tc-kinds, .tc-duels, .tc-rows"
      glow=".tc-glow"
    />
    <span className="tc-glow" aria-hidden="true">
      <i />
      <i />
      <b />
    </span>
  </>
);

export function Photo({
  photo,
  eager,
  alt = "",
}: {
  photo: Example;
  eager?: boolean;
  alt?: string;
}) {
  return (
    <img
      src={photo.file}
      alt={alt}
      width={photo.w}
      height={photo.h}
      loading={eager ? "eager" : "lazy"}
      decoding="async"
    />
  );
}

/** One photo of a kind of product, for the start of a list row. */
export function Thumb({
  category,
  nth = 0,
}: {
  category: string;
  nth?: number;
}) {
  const all = EXAMPLES[category];
  return all?.length ? <Photo photo={all[nth % all.length]!} /> : null;
}

/** Photos held like cards beside a page heading. Decoration only. */
export function PhotoFan({ photos }: { photos: Example[] }) {
  const shown = photos.slice(0, 4);
  if (shown.length < 3) return null;
  return (
    <div className="tc-fan" aria-hidden="true">
      {shown.map((photo, i) => (
        <span
          key={photo.id}
          style={{ "--i": i - (shown.length - 1) / 2 } as CSSProperties}
        >
          <Photo photo={photo} eager />
        </span>
      ))}
    </div>
  );
}
