// Calculators for home projects, grouped by the job. All of them live in the
// shared calculator engine; this file only orders them.
export const HOME_CALCULATORS: { title: string; slugs: string[] }[] = [
  {
    title: "Budget",
    slugs: [
      "calculators/house-construction-cost",
      "calculators/renovation-budget",
      "calculators/construction-contingency",
      "calculators/moving-cost",
    ],
  },
  {
    title: "Structure and masonry",
    slugs: [
      "calculators/concrete-volume",
      "calculators/concrete-slab",
      "calculators/concrete-mix-quantity",
      "calculators/cement-quantity",
      "calculators/sand-quantity",
      "calculators/brick-quantity",
      "calculators/concrete-block",
      "calculators/mortar-quantity",
    ],
  },
  {
    title: "Finishes",
    slugs: [
      "calculators/paint-coverage",
      "calculators/wallpaper",
      "calculators/flooring",
      "calculators/tile-quantity",
      "calculators/carpet-quantity",
      "calculators/material-wastage",
    ],
  },
  {
    title: "Roof",
    slugs: [
      "calculators/roofing-materials",
      "calculators/roofing-area",
      "calculators/roof-pitch",
    ],
  },
  {
    title: "Rooms and furniture",
    slugs: ["calculators/room-dimensions", "calculators/furniture-spacing"],
  },
  {
    title: "Garden",
    slugs: [
      "calculators/garden-soil",
      "calculators/plant-spacing",
      "calculators/gravel-quantity",
    ],
  },
  {
    title: "Energy",
    slugs: [
      "calculators/home-solar-system",
      "calculators/solar-panel-energy-output",
      "daily/electricity-cost-calculator",
      "daily/electricity-consumption-calculator",
    ],
  },
];
