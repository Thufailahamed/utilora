import data from "./images.json" with { type: "json" };

/**
 * Logos and covers saved by scripts/capture-opensource-images.mjs.
 * Plate: 0 no logo, 1 opaque, 2 transparent, 3 transparent and light.
 */
export type RepoImages = {
  plate: number;
  color: string;
  width?: number;
  height?: number;
  /** 1 when a crop should keep the top edge. */
  top?: number;
};
const entries = data as unknown as Record<
  string,
  [plate: number, color: string, width?: number, height?: number, top?: number]
>;
export function images(id: number): RepoImages {
  const [plate, color, width, height, top] = entries[id] ?? [0, ""];
  return { plate, color, width, height, top };
}
