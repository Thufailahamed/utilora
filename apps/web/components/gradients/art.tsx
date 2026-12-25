import { cssSvg, type Gradient } from "@utilora/tool-registry/gradients";

/**
 * A definition is shown as an SVG image: the browser renders the original CSS
 * with no script access and nothing is injected into the page DOM.
 */
export function GradientArt({
  gradient,
  width = 400,
  height = 280,
  alt,
  full = false,
  eager = false,
}: {
  gradient: Gradient;
  width?: number;
  height?: number;
  alt: string;
  full?: boolean;
  eager?: boolean;
}) {
  const file = gradient.file;
  return (
    <img
      className="grad-art"
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      alt={alt}
      width={width}
      height={height}
      src={
        file
          ? full
            ? file.path
            : file.preview
          : `data:image/svg+xml;charset=utf-8,${encodeURIComponent(cssSvg(gradient.css!, width, height))}`
      }
    />
  );
}
