/**
 * Title-based artwork map for the 12 demo/fixture showcase titles.
 * Never maps by numeric production ID and never relabels real Wikidata/TVmaze
 * records with fictional artwork.
 */
const TITLE_POSTER_MAP: Record<string, string> = {
  "solar drift": "/watch-ui/art/p0.webp",
  "harbor of ash": "/watch-ui/art/p1.webp",
  "monsoon tracks": "/watch-ui/art/p2.webp",
  redline: "/watch-ui/art/p3.webp",
  "glass meridian": "/watch-ui/art/p4.webp",
  "chronicle of the silent orbit": "/watch-ui/art/p5.webp",
  "silent orbit": "/watch-ui/art/p5.webp",
  "kaveri echoes": "/watch-ui/art/p6.webp",
  "lanterns of kyoto": "/watch-ui/art/p7.webp",
  "midnight at the conservatory": "/watch-ui/art/p8.webp",
  "the conservatory": "/watch-ui/art/p8.webp",
  "beneath the pack ice": "/watch-ui/art/p9.webp",
  northline: "/watch-ui/art/p9.webp",
  "velvet static": "/watch-ui/art/p10.webp",
  "after hours": "/watch-ui/art/p10.webp",
  "the clockwork baker": "/watch-ui/art/p11.webp",
  "the last summer": "/watch-ui/art/p11.webp",
  "the ledger of steel": "/watch-ui/art/p4.webp",
};

const TITLE_BACKDROP_MAP: Record<
  string,
  { src: string; objectPosition?: string }
> = {
  "solar drift": { src: "/watch-ui/art/hero.webp", objectPosition: "68% 0%" },
  "chronicle of the silent orbit": {
    src: "/watch-ui/art/hero.webp",
    objectPosition: "68% 0%",
  },
  "harbor of ash": {
    src: "/watch-ui/art/harbor.webp",
    objectPosition: "73% center",
  },
  "monsoon tracks": {
    src: "/watch-ui/art/train.webp",
    objectPosition: "68% center",
  },
  "glass meridian": {
    src: "/watch-ui/art/race.webp",
    objectPosition: "68% center",
  },
  redline: { src: "/watch-ui/art/race.webp", objectPosition: "68% center" },
};

export function getAuthorizedPoster(
  title: string,
  provenanceSource?: string | null,
): string | null {
  if (provenanceSource && provenanceSource !== "dev_fixture") {
    return null;
  }
  return TITLE_POSTER_MAP[title.trim().toLowerCase()] ?? null;
}

export function getAuthorizedBackdrop(
  title: string,
  provenanceSource?: string | null,
): { src: string; objectPosition?: string } | null {
  if (provenanceSource && provenanceSource !== "dev_fixture") {
    return null;
  }
  return TITLE_BACKDROP_MAP[title.trim().toLowerCase()] ?? null;
}
