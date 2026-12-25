// Which Commons categories feed which part of the library.
import type { HomeCategory } from "../../packages/tool-registry/home/index.ts";

export type Topic = {
  category: HomeCategory;
  kind: string;
  from: string[];
  cap: number;
  styles?: string[];
  tags?: string[];
  /** Also read this many direct subcategories. */
  deep?: number;
  perAuthor?: number;
  not?: RegExp;
  need?: RegExp;
};
const big =
  /apartment|high-rise|skyscraper|hotel|church|castle|palace|museum|office building|housing estate|town hall|school|station|barn\b|interior|staircase/i;
const outdoors =
  /museum|church|castle|palace|chapel|abbey|monaster|temple|ship\b|train|aircraft|hotel|restaurant|dollhouse|prison|shop\b|airport|cathedral|catalog/i;
const h = (
  kind: string,
  from: string[],
  cap: number,
  more: Partial<Topic> = {},
): Topic => ({ category: "houses", kind, from, cap, not: big, ...more });
const i = (
  kind: string,
  from: string[],
  cap: number,
  more: Partial<Topic> = {},
): Topic => ({
  category: "interiors",
  kind,
  from,
  cap,
  not: outdoors,
  ...more,
});
const g = (
  kind: string,
  from: string[],
  cap: number,
  more: Partial<Topic> = {},
): Topic => ({
  category: "gardens",
  kind,
  from,
  cap,
  not: /cemetery|zoo|butterfl|insect|bird\b|aves|lepidoptera|animal/i,
  ...more,
});
const x = (
  kind: string,
  from: string[],
  cap: number,
  more: Partial<Topic> = {},
): Topic => ({
  category: "exteriors",
  kind,
  from,
  cap,
  not: /church|cathedral|castle|temple|mosque|museum|city gate|cemetery|airport|station|parking structure|multi-storey/i,
  ...more,
});
const o = (
  kind: string,
  from: string[],
  cap: number,
  more: Partial<Topic> = {},
): Topic => ({
  category: "organization",
  kind,
  from,
  cap,
  not: /museum|library of|libraries|church|castle|palace|archive|supermarket|warehouse|server|monaster/i,
  ...more,
});
const r = (
  kind: string,
  from: string[],
  cap: number,
  more: Partial<Topic> = {},
): Topic => ({
  category: "renovation",
  kind,
  from,
  cap,
  not: /church|cathedral|castle|temple|mosque|railway|bridge|roman|mosaic|ship/i,
  ...more,
});
const f = (
  kind: string,
  from: string[],
  cap: number,
  more: Partial<Topic> = {},
): Topic => ({
  category: "floor-plans",
  kind,
  from,
  cap,
  not: /church|cathedral|castle|temple|mosque|railway|fort\b|prison|theat|hospital|school|tomb|abbey/i,
  perAuthor: 30,
  ...more,
});

export const TOPICS: Topic[] = [
  h(
    "Detached house",
    ["Quality images of houses", "Detached houses", "Houses"],
    60,
    { deep: 12 },
  ),
  h(
    "Modernist house",
    [
      "Modernist houses",
      "Modernist houses in the United States",
      "Modernist houses in Germany",
      "International style houses",
    ],
    70,
    { styles: ["Modern"], deep: 14 },
  ),
  h(
    "Contemporary house",
    [
      "Houses completed in 2018",
      "Houses completed in 2016",
      "Houses completed in 2014",
      "Houses completed in 2012",
      "Houses completed in 2010",
      "Houses completed in 2008",
      "Passive houses",
    ],
    50,
    { styles: ["Contemporary"], deep: 14 },
  ),
  h(
    "Bungalow",
    ["Bungalows", "Craftsman bungalows", "Bungalows in the United States"],
    40,
    { deep: 12 },
  ),
  h("Villa", ["Villas", "Villas in Italy", "Villas in Germany"], 40, {
    deep: 12,
  }),
  h("Cottage", ["Cottages", "Cottages in England", "Thatched cottages"], 40, {
    deep: 10,
    styles: ["Traditional"],
  }),
  h(
    "Japanese house",
    ["Minka", "Machiya", "Houses in Japan", "Traditional houses in Japan"],
    40,
    { styles: ["Japanese"], deep: 10 },
  ),
  h(
    "Stilt house",
    [
      "Stilt houses",
      "Traditional houses in Indonesia",
      "Traditional houses in Malaysia",
      "Traditional houses in Thailand",
      "Rumah adat",
    ],
    45,
    { styles: ["Traditional"], tags: ["tropical"], deep: 12 },
  ),
  h(
    "Traditional house",
    [
      "Traditional houses",
      "Vernacular houses",
      "Half-timbered houses",
      "Adobe houses",
      "Courtyard houses",
    ],
    55,
    { styles: ["Traditional"], deep: 16 },
  ),
  h("Log house", ["Log houses", "Log cabins"], 30, {
    deep: 10,
    styles: ["Traditional"],
  }),
  h("Tiny house", ["Tiny houses", "Small houses"], 25, { deep: 6 }),
  h("Art Deco house", ["Art Deco houses", "Streamline Moderne houses"], 25, {
    styles: ["Art Deco"],
    deep: 8,
  }),
  h(
    "Victorian house",
    [
      "Victorian houses",
      "Queen Anne style houses",
      "Victorian houses in the United States",
    ],
    25,
    { styles: ["Victorian"], deep: 8 },
  ),
  h(
    "Mediterranean house",
    [
      "Mediterranean Revival houses",
      "Mediterranean Revival architecture",
      "Houses in Greece",
      "Houses in Santorini",
    ],
    25,
    { styles: ["Mediterranean"], deep: 8 },
  ),
  h(
    "Low-energy house",
    [
      "Passive houses",
      "Low-energy houses",
      "Straw-bale houses",
      "Earth houses",
      "Solar houses",
    ],
    30,
    { deep: 8 },
  ),
  h(
    "Prefabricated house",
    ["Prefabricated houses", "Container houses", "Modular houses"],
    25,
    { deep: 8 },
  ),

  f(
    "House floor plan",
    [
      "Floor plans of houses",
      "House plans",
      "Floor plans of houses in the United States",
    ],
    130,
    { deep: 25 },
  ),
  f(
    "Villa floor plan",
    [
      "Floor plans of villas",
      "Architectural drawings of villas",
      "Floor plans of Palladian villas",
    ],
    40,
    { deep: 8 },
  ),
  f(
    "Apartment floor plan",
    [
      "Floor plans of apartments",
      "Floor plans of apartment buildings",
      "Floor plans of residential buildings",
    ],
    50,
    { deep: 14 },
  ),
  f(
    "Catalogue house plan",
    [
      "Sears Modern Homes",
      "Catalog homes",
      "Kit houses",
      "House plan catalogs",
    ],
    40,
    { deep: 8 },
  ),
  f(
    "Survey plan",
    [
      "Floor plans in the Historic American Buildings Survey",
      "Historic American Buildings Survey drawings",
      "Measured drawings",
    ],
    40,
    { deep: 8, need: /house|cottage|residence|dwelling|cabin|villa|plan/i },
  ),
  f(
    "Architectural plan",
    ["Floor plans", "Architectural floor plans", "Architectural plans"],
    50,
    {
      deep: 16,
      need: /house|cottage|residence|dwelling|home|villa|apartment|flat\b|haus|casa|maison/i,
    },
  ),

  i(
    "Living room",
    [
      "Living rooms",
      "Living room interiors",
      "Sitting rooms",
      "Living rooms in the United States",
      "Living rooms in Germany",
    ],
    100,
    { deep: 16 },
  ),
  i(
    "Kitchen",
    [
      "Kitchens",
      "Domestic kitchens",
      "Kitchen interiors",
      "Modern kitchens",
      "Kitchens in the United States",
      "Kitchens in Germany",
    ],
    95,
    {
      deep: 16,
      not: new RegExp(
        `${outdoors.source}|commercial|field kitchen|soup kitchen|cooking`,
        "i",
      ),
    },
  ),
  i(
    "Bedroom",
    [
      "Bedrooms",
      "Bedrooms in the United States",
      "Bedrooms in Germany",
      "Children's rooms",
    ],
    85,
    { deep: 14 },
  ),
  i(
    "Bathroom",
    [
      "Bathrooms",
      "Residential bathrooms",
      "Bathrooms in Germany",
      "Showers",
      "Bathtubs",
    ],
    75,
    { deep: 12, not: new RegExp(`${outdoors.source}|public toilet`, "i") },
  ),
  i(
    "Dining room",
    ["Dining rooms", "Dining rooms in the United States", "Dining tables"],
    55,
    { deep: 12 },
  ),
  i(
    "Home office",
    ["Home offices", "Studies (rooms)", "Study rooms", "Desks in homes"],
    35,
    { deep: 8 },
  ),
  i(
    "Hallway and stairs",
    [
      "Entrance halls",
      "Hallways",
      "Staircases in houses",
      "Modern staircases",
      "Interior stairs",
    ],
    50,
    { deep: 12 },
  ),
  i(
    "Japanese room",
    ["Washitsu", "Tatami", "Japanese interiors", "Tokonoma"],
    35,
    { styles: ["Japanese"], deep: 6 },
  ),
  i("Loft and attic", ["Lofts", "Attics", "Loft apartments"], 25, { deep: 6 }),
  i(
    "Modern interior",
    [
      "Modern interiors",
      "Interiors of modernist houses",
      "Interiors of houses",
      "Contemporary interior design",
      "Interior design",
    ],
    45,
    { deep: 16 },
  ),
  i(
    "Fireplace",
    ["Fireplaces in houses", "Modern fireplaces", "Fireplaces"],
    25,
    { deep: 8 },
  ),

  g(
    "Japanese garden",
    ["Japanese gardens", "Japanese rock gardens", "Karesansui"],
    40,
    { styles: ["Japanese"], deep: 12 },
  ),
  g(
    "Cottage garden",
    [
      "Cottage gardens",
      "Flower gardens",
      "Private gardens",
      "Home gardens",
      "Gardens of houses",
    ],
    45,
    { deep: 10 },
  ),
  g(
    "Kitchen garden",
    [
      "Vegetable gardens",
      "Kitchen gardens",
      "Herb gardens",
      "Raised beds",
      "Potagers",
    ],
    40,
    { deep: 10 },
  ),
  g("Front garden", ["Front gardens", "Front yards"], 25, { deep: 6 }),
  g(
    "Roof and vertical garden",
    [
      "Roof gardens",
      "Vertical gardens",
      "Green roofs",
      "Green walls",
      "Balcony gardens",
    ],
    40,
    { deep: 10 },
  ),
  g(
    "Rock and dry garden",
    ["Rock gardens", "Xeriscaping", "Cactus gardens", "Gravel gardens"],
    30,
    { deep: 8 },
  ),
  g("Garden path", ["Garden paths", "Garden steps", "Stepping stones"], 25, {
    deep: 6,
  }),
  g(
    "Garden structure",
    ["Pergolas", "Gazebos", "Garden sheds", "Greenhouses", "Garden ponds"],
    40,
    { deep: 8 },
  ),
  g(
    "Courtyard and patio",
    ["Patios", "Courtyard gardens", "Patios in Spain", "Patios de Córdoba"],
    30,
    { deep: 8, styles: [] },
  ),

  x(
    "Front door",
    ["Front doors", "Doors of houses", "House entrances", "Wooden doors"],
    45,
    { deep: 10 },
  ),
  x(
    "Gate and fence",
    ["Garden gates", "Iron gates", "Wooden gates", "Fences", "Driveway gates"],
    40,
    { deep: 10 },
  ),
  x(
    "Garage and carport",
    ["Garages (residential)", "Garages", "Carports", "Garage doors"],
    30,
    { deep: 8 },
  ),
  x(
    "Balcony",
    ["Balconies", "Modern balconies", "Wooden balconies", "Balconies in Italy"],
    40,
    { deep: 10 },
  ),
  x(
    "Terrace and porch",
    [
      "Terraces (architecture)",
      "Porches",
      "Verandas",
      "Decks (buildings)",
      "Porches in the United States",
    ],
    45,
    { deep: 10 },
  ),
  x(
    "Facade and cladding",
    [
      "Facades of houses",
      "House facades",
      "Wood cladding",
      "Wooden facades",
      "Brick facades",
    ],
    35,
    { deep: 10 },
  ),
  x(
    "Window",
    ["Windows of houses", "Bay windows", "Window shutters", "Dormers"],
    30,
    { deep: 8 },
  ),
  x(
    "Swimming pool",
    [
      "Private swimming pools",
      "Residential swimming pools",
      "Swimming pools of houses",
    ],
    15,
    { deep: 4 },
  ),

  o(
    "Shelving",
    ["Shelves", "Bookcases", "Wall shelves", "Home libraries", "Book shelves"],
    50,
    { deep: 10 },
  ),
  o(
    "Wardrobe and closet",
    ["Wardrobes", "Closets", "Walk-in closets", "Clothes hangers"],
    35,
    { deep: 8 },
  ),
  o(
    "Kitchen storage",
    [
      "Kitchen cabinets",
      "Pantries",
      "Spice racks",
      "Kitchen shelves",
      "Larders",
    ],
    35,
    { deep: 8 },
  ),
  o(
    "Drawers and boxes",
    [
      "Drawers",
      "Storage boxes",
      "Baskets",
      "Chests of drawers",
      "Storage containers",
    ],
    30,
    { deep: 6 },
  ),
  o(
    "Tool and utility storage",
    ["Tool storage", "Toolboxes", "Pegboards", "Laundry rooms", "Workbenches"],
    35,
    { deep: 8 },
  ),
  o(
    "Entry storage",
    ["Shoe racks", "Coat racks", "Umbrella stands", "Hat stands"],
    25,
    { deep: 4 },
  ),

  r(
    "Room renovation",
    [
      "Home improvement",
      "Renovation of houses",
      "House renovation",
      "Renovation",
      "Renovated houses",
    ],
    45,
    { deep: 12 },
  ),
  r(
    "Tiling",
    [
      "Tiling",
      "Tile installation",
      "Bathroom tiles",
      "Ceramic tiles",
      "Tilers",
    ],
    25,
    { deep: 6 },
  ),
  r(
    "Flooring",
    [
      "Flooring",
      "Parquetry",
      "Wooden floors",
      "Laminate flooring",
      "Floor installation",
    ],
    30,
    { deep: 6 },
  ),
  r(
    "Painting and plaster",
    [
      "House painting",
      "Plastering",
      "Paint rollers",
      "Drywall",
      "Painting tools",
      "Wallpapering",
    ],
    35,
    { deep: 6 },
  ),
  r(
    "Insulation",
    [
      "Insulation (buildings)",
      "Thermal insulation of buildings",
      "Building insulation materials",
      "Blown-in insulation",
    ],
    25,
    { deep: 6 },
  ),
  r(
    "Roofing",
    [
      "Roofing",
      "Roof construction",
      "Roof tiles",
      "Roofers",
      "Solar panels on roofs of houses",
    ],
    30,
    { deep: 6 },
  ),
  r(
    "Bricklaying and framing",
    [
      "Bricklaying",
      "Timber framing",
      "Wood framing",
      "House construction",
      "Houses under construction",
    ],
    40,
    { deep: 8 },
  ),
  r(
    "Tools",
    [
      "Carpentry tools",
      "Hand tools",
      "Power tools",
      "Cordless drills",
      "Woodworking tools",
    ],
    30,
    { deep: 6 },
  ),
];
