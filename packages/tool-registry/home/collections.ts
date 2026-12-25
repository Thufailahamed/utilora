// Groups for browsing by mood or job. Each rule reads recorded values only.
import type { HomeBrief } from "./index.ts";

const text = (r: HomeBrief) =>
  `${r.name} ${r.kind} ${r.styles.join(" ")} ${r.tags.join(" ")}`.toLowerCase();
const is = (r: HomeBrief, category: string, kind?: RegExp) =>
  r.category === category && (!kind || kind.test(r.kind));

export type HomeCollection = {
  slug: string;
  title: string;
  blurb: string;
  match: (r: HomeBrief) => boolean;
};
export const HOME_COLLECTIONS: readonly HomeCollection[] = [
  {
    slug: "modern-houses",
    title: "Modern houses",
    blurb: "Flat roofs, long windows and clean lines.",
    match: (r) =>
      is(r, "houses") && /modern|contemporary/i.test(r.styles.join()),
  },
  {
    slug: "small-houses",
    title: "Small houses",
    blurb: "Cabins, cottages, bungalows and tiny homes.",
    match: (r) => is(r, "houses", /tiny|cottage|log house|bungalow/i),
  },
  {
    slug: "japanese-homes",
    title: "Japanese homes",
    blurb: "Rooms, houses and gardens with a quiet order.",
    match: (r) =>
      /japan/i.test(`${r.kind} ${r.styles.join()} ${r.country ?? ""}`) &&
      /houses|interiors|gardens/.test(r.category),
  },
  {
    slug: "traditional-houses",
    title: "Traditional houses",
    blurb: "Local building methods from many countries.",
    match: (r) => is(r, "houses", /traditional|stilt|japanese|mediterranean/i),
  },
  {
    slug: "kitchens",
    title: "Kitchens",
    blurb: "Layouts, worktops and storage in real kitchens.",
    match: (r) => is(r, "interiors", /kitchen/i),
  },
  {
    slug: "living-rooms",
    title: "Living rooms",
    blurb: "Seating, light and focal points.",
    match: (r) => is(r, "interiors", /living/i),
  },
  {
    slug: "bedrooms-and-bathrooms",
    title: "Bedrooms and bathrooms",
    blurb: "Private rooms, plain and grand.",
    match: (r) => is(r, "interiors", /bedroom|bathroom/i),
  },
  {
    slug: "work-from-home",
    title: "Work from home",
    blurb: "Desks and rooms for focused work.",
    match: (r) =>
      is(r, "interiors", /office|study/i) || is(r, "furniture", /desk/i),
  },
  {
    slug: "courtyards-and-terraces",
    title: "Courtyards and terraces",
    blurb: "Outdoor rooms next to the house.",
    match: (r) =>
      is(r, "gardens", /courtyard|patio/i) ||
      is(r, "exteriors", /terrace|porch|balcony/i),
  },
  {
    slug: "water-wise-plants",
    title: "Plants for dry gardens",
    blurb: "Low water needs, as recorded by the USDA.",
    match: (r) => is(r, "gardens") && r.tags.includes("low water"),
  },
  {
    slug: "shade-plants",
    title: "Plants for shade",
    blurb: "Shade tolerance recorded by the USDA.",
    match: (r) => is(r, "gardens") && r.tags.some((t) => t.includes("shade")),
  },
  {
    slug: "planner-furniture",
    title: "Furniture for the planner",
    blurb: "3D models with real sizes. Place them in your room.",
    match: (r) => is(r, "furniture") && Boolean(r.model),
  },
  {
    slug: "wood-floors",
    title: "Wood floors",
    blurb: "Planks and parquet to try in the planner.",
    match: (r) => is(r, "materials", /wood flooring/i),
  },
  {
    slug: "stone-and-tile",
    title: "Stone and tile",
    blurb: "Marble, slate, terrazzo and ceramic.",
    match: (r) => is(r, "materials", /^(stone|tile)$/i),
  },
  {
    slug: "historic-chairs",
    title: "Historic chairs",
    blurb: "Museum pieces with recorded sizes.",
    match: (r) =>
      is(r, "furniture", /chair|stool/i) &&
      !r.model &&
      /historic/i.test(text(r)),
  },
];
