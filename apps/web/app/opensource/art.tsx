import type { CSSProperties } from "react";
import type { RepoImages } from "@utilora/tool-registry/opensource/images";
import { cx } from "@/components/ui/primitives";

/** Colours by language, from the homepage card tones. */
type Tone = [
  name: string,
  ground: string,
  ink: string,
  second: string,
  third: string,
  /** Readable on the ground colour at small sizes. */
  text: string,
];
const lime: Tone = [
  "lime",
  "#d3fa72",
  "#1c2408",
  "#0eac81",
  "#ffffff",
  "#1c2408",
];
const sky: Tone = [
  "sky",
  "#8cc6ff",
  "#10243a",
  "#ffffff",
  "#8656f5",
  "#10243a",
];
const violet: Tone = [
  "violet",
  "#8656f5",
  "#d3fa72",
  "#23104f",
  "#efe7ff",
  "#ffffff",
];
const orange: Tone = [
  "orange",
  "#ff6937",
  "#3a1206",
  "#ffe3d6",
  "#ffc62e",
  "#3a1206",
];
const green: Tone = [
  "green",
  "#0eac81",
  "#d3fa72",
  "#05392b",
  "#e4fff5",
  "#03241b",
];
const yellow: Tone = [
  "yellow",
  "#ffc62e",
  "#33260a",
  "#ffffff",
  "#ff6937",
  "#33260a",
];
const cream: Tone = [
  "cream",
  "#efe9de",
  "#242424",
  "#ff6937",
  "#8656f5",
  "#242424",
];
const night: Tone = [
  "night",
  "#2c2c2a",
  "#d3fa72",
  "#f4f4f0",
  "#6b6b64",
  "#f4f4f0",
];
const tones: Record<string, Tone> = {
  Python: sky,
  TypeScript: violet,
  Rust: orange,
  Go: green,
  JavaScript: yellow,
  "C++": cream,
  C: cream,
  Java: lime,
  Kotlin: violet,
  Swift: orange,
  "C#": green,
  HTML: yellow,
  Shell: lime,
  PHP: violet,
  Dart: sky,
  Ruby: orange,
  "Jupyter Notebook": lime,
  Vue: green,
  Svelte: orange,
};
export const tone = (language: string): Tone =>
  Object.hasOwn(tones, language) ? tones[language]! : night;

export function paint(language: string) {
  const [, background, , , , color] = tone(language);
  return { background, color };
}

/** The project's own mark, or its owner's picture. Decorative beside a name. */
export function RepoLogo({
  id,
  name,
  art,
  size = 56,
  eager,
}: {
  id: number;
  name: string;
  art: RepoImages;
  size?: number;
  eager?: boolean;
}) {
  return (
    <span
      className={cx(
        "os-logo",
        art.plate > 1 && "is-clear",
        !art.plate && "is-letter",
        art.plate === 3 && "is-light",
      )}
      style={{ "--logo": size + "px" } as CSSProperties}
      aria-hidden="true"
    >
      {art.plate ? (
        <img
          src={"/opensource/logo/" + id + ".webp"}
          alt=""
          width={size}
          height={size}
          loading={eager ? "eager" : "lazy"}
          decoding="async"
        />
      ) : (
        name.split("/")[1]![0]!.toUpperCase()
      )}
    </span>
  );
}

/** The project's own picture. Without one, its logo over a blurred copy of itself. */
export function RepoCover({
  id,
  name,
  art,
  alt = "",
  eager,
}: {
  id: number;
  name: string;
  art: RepoImages;
  alt?: string;
  eager?: boolean;
}) {
  const loading = eager ? "eager" : "lazy";
  if (!art.width || !art.height)
    return (
      <span
        className={cx("os-shot is-title", !art.color && "is-plain")}
        style={{ "--tint": art.color || "#33332f" } as CSSProperties}
        aria-hidden="true"
      >
        {art.plate ? (
          <>
            <img
              className="os-shot-blur"
              src={"/opensource/logo/" + id + ".webp"}
              alt=""
              loading={loading}
              decoding="async"
            />
            <RepoLogo id={id} name={name} art={art} size={112} eager={eager} />
          </>
        ) : (
          <span className="os-shot-name">{name.split("/")[1]}</span>
        )}
      </span>
    );
  return (
    <span className={cx("os-shot", !!art.top && "is-top")}>
      <img
        src={"/opensource/cover/" + id + ".webp"}
        alt={alt}
        width={art.width}
        height={art.height}
        loading={loading}
        decoding="async"
      />
    </span>
  );
}
