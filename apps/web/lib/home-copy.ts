// Editorial copy for the library pages. No figures here: counts and facts come
// from the catalogue.
import type { HomeCategory } from "@utilora/tool-registry/home";

type Copy = {
  title: string;
  description: string;
  blurb: string;
  /** Practical notes under the gallery. */
  notes: [heading: string, text: string][];
};
export const HOME_COPY: Record<HomeCategory, Copy> = {
  houses: {
    title: "House design ideas",
    description:
      "Browse modern, traditional, small and low-energy houses from many countries, each with its photographer, source and licence.",
    blurb: "Modern, traditional, small and low-energy",
    notes: [
      [
        "Read the site first",
        "Look at how a house meets its slope, sun and street before you copy its shape. A roof that suits one climate can fail in another.",
      ],
      [
        "Photos are inspiration",
        "Room counts and areas appear only when the source states them. We never estimate them from a picture.",
      ],
    ],
  },
  "floor-plans": {
    title: "Floor plans for inspiration",
    description:
      "House, villa and apartment floor plans that are free to view and reuse, with stated dimensions where the source gives them.",
    blurb: "Houses, villas and apartments",
    notes: [
      [
        "For ideas, not for building",
        "These drawings show layouts. They are not construction documents. A build needs drawings by a qualified designer who knows your site and local code.",
      ],
      [
        "Trace what you like",
        "Open the planner, set the room sizes you need and see if the layout still works with your furniture.",
      ],
    ],
  },
  interiors: {
    title: "Interior design ideas",
    description:
      "Real kitchens, living rooms, bedrooms, bathrooms and workspaces. Filter by room, style, country or main colour.",
    blurb: "Kitchens, living rooms, bedrooms and more",
    notes: [
      [
        "Start with one colour",
        "Pick a colour above to find rooms that share it. Open a room to copy its palette, then look for materials in the same tones.",
      ],
      [
        "Check the light",
        "A dark wall works best where daylight falls on it. Note the window side before you copy a scheme.",
      ],
    ],
  },
  gardens: {
    title: "Garden and planting ideas",
    description:
      "Garden photographs and plant profiles with sun, water, height and hardiness from USDA PLANTS, checked against GBIF names.",
    blurb: "Layouts, paths and plant profiles",
    notes: [
      [
        "Plant for your region",
        "Hardiness and native range describe North America. A plant that behaves there can be invasive elsewhere, so check your national list.",
      ],
      [
        "Space for the grown plant",
        "Use the mature spread, not the pot size. The plant spacing calculator does the counting.",
      ],
    ],
  },
  furniture: {
    title: "Furniture library",
    description:
      "Chairs, tables, storage and lighting: free 3D models for the room planner, and museum pieces with recorded dimensions.",
    blurb: "3D models and museum pieces with sizes",
    notes: [
      [
        "Sizes are measured",
        "Model sizes come from the 3D file and museum sizes from the collection record. These are not products, so there are no prices or stock.",
      ],
      [
        "Try before you buy",
        "Place a model in the planner, then resize it to match the piece you want to buy.",
      ],
    ],
  },
  materials: {
    title: "Building and finish materials",
    description:
      "Wood, stone, tile, brick, concrete, plaster and fabric textures, free of copyright and ready for the 3D planner.",
    blurb: "Wood, stone, tile, brick and fabric",
    notes: [
      [
        "Look, not performance",
        "These textures show appearance. Slip rating, fire rating and strength depend on the product you buy. Ask the maker for a data sheet.",
      ],
      [
        "Order with waste",
        "Measure the area, then add an allowance for cuts. The wastage calculator rounds up to whole packs.",
      ],
    ],
  },
  organization: {
    title: "Home organization ideas",
    description:
      "Shelves, pantries, wardrobes, laundry corners and entryways, photographed in real homes.",
    blurb: "Pantries, wardrobes, shelves and laundry",
    notes: [
      [
        "Measure the contents",
        "Count what you store before you buy storage. Shelf depth should match the largest item you use every week.",
      ],
      [
        "Fix tall units",
        "Anchor tall shelves and wardrobes to the wall, above all in homes with children.",
      ],
    ],
  },
  renovation: {
    title: "Renovation and repair",
    description:
      "Photos of building work, plus links to official repair guides and planning rules from public bodies.",
    blurb: "Repair guides, planning rules and work in progress",
    notes: [
      [
        "Know when to stop",
        "Structural changes, gas, mains electricity, asbestos and work at height need a licensed professional. Photos here show work in progress. They are not instructions.",
      ],
      [
        "Rules are local",
        "The planning links cover England and Wales, and the repair guides cover historic buildings in the United States. Ask your local authority about your home.",
      ],
    ],
  },
  exteriors: {
    title: "Exterior ideas",
    description:
      "Front doors, facades, balconies, terraces, fences and garages from many places, with verified licences.",
    blurb: "Doors, facades, balconies and fences",
    notes: [
      [
        "Match the street",
        "Many towns control facades, fence heights and front doors. Check the rules before you order.",
      ],
      [
        "Plan for weather",
        "South and west sides fade faster. Ask for finish ratings that suit your exposure.",
      ],
    ],
  },
};
