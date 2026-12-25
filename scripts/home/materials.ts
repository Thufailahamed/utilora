// Home materials reuse records and previews of the design library's textures,
// so no file is stored twice.
import { join } from "node:path";
import type { ImageResource } from "../../packages/tool-registry/design/index.ts";
import type { HomeLicense } from "../../packages/tool-registry/home/index.ts";
import { readJson, root, tally } from "../design/lib.ts";
import { publish, type Draft } from "./lib.ts";

const KINDS: [string, string, RegExp][] = [
  // kind, usual use, publisher category
  ["Wood flooring", "Floors", /^(Wood Floor|Planks)$/],
  [
    "Wood",
    "Furniture, joinery and panels",
    /^(Wood|Painted Wood|Chipboard|Bamboo|Cork)$/,
  ],
  ["Siding", "Exterior walls", /^(Wood Siding|Facade)$/],
  ["Tile", "Floors and walls", /^(Tiles|Ceramic|Terrazzo|Porcelain)$/],
  ["Brick", "Walls", /^(Bricks|Brick & Block|Painted Bricks)$/],
  [
    "Stone",
    "Floors, walls and worktops",
    /^(Stone|Marble|Granite|Travertine|Onyx)$/,
  ],
  ["Paving", "Paths and patios", /^(Paving Stones|Gravel|Pathway)$/],
  ["Concrete", "Floors and walls", /^Concrete$/],
  [
    "Plaster and paint",
    "Walls and ceilings",
    /^(Plaster|Painted Plaster|Paint|Wallpaper|Clay|Office Ceiling)$/,
  ],
  [
    "Roofing",
    "Roofs",
    /^(Roofing Tiles|Thatched Roof|Corrugated Steel|Solar Panel)$/,
  ],
  [
    "Textile",
    "Upholstery and curtains",
    /^(Fabric|Textiles & Leather|Leather|Wicker|Tatami)$/,
  ],
  ["Carpet", "Floors", /^Carpet$/],
  ["Metal", "Fittings and trim", /^(Metal|Painted Metal|Sheet Metal)$/],
];
const { rejected, reject } = tally();
const drafts: Draft[] = [];
for (const t of readJson<ImageResource[]>(
  join(root, "scripts/design/data/textures.json"),
)) {
  // Some floor and roof tiles are filed under brick by the publisher.
  const said = /\broof/i.test(t.name)
    ? "Roofing Tiles"
    : /\btiles?\b/i.test(t.name) && /brick/i.test(t.kind)
      ? "Tiles"
      : t.kind;
  const match = KINDS.find(([, , r]) => r.test(said));
  if (!match) {
    reject("Not a building or furnishing material");
    continue;
  }
  if (
    /rust|damage|broken|dirty|ruin|burn|destroy|rubble|mould|mold/i.test(
      `${t.name} ${t.tags.join(" ")}`,
    )
  ) {
    reject("Worn or damaged surface");
    continue;
  }
  const [kind, use] = match;
  const basis = `${t.source === "ambientcg" ? "ambientCG" : "Poly Haven"} asset record`;
  drafts.push({
    key: "m",
    category: "materials",
    type: "hosted",
    name: t.name,
    author: t.author,
    sourceUrl: t.sourceUrl,
    license: t.license as HomeLicense,
    kind,
    styles: [],
    tags: t.tags.slice(0, 8),
    description: t.description,
    width: t.width,
    height: t.height,
    colors: t.colors,
    preview: t.preview,
    facts: [
      { label: "Material", value: t.kind, basis },
      {
        label: "Usual use",
        value: use,
        basis: "Editorial note for this type of material",
      },
      { label: "Repeats without seams", value: "Yes", basis },
      {
        label: "Largest texture",
        value: `${t.width} × ${t.height} pixels`,
        basis,
      },
    ],
    files: t.files,
    image: "",
  });
  drafts.at(-1)!.key = t.id;
}
await publish({
  id: "design-textures",
  name: "ambientCG and Poly Haven, through the design library",
  url: "/design/textures",
  method: "Reuse of verified records",
  license: "CC0",
  evidence: "Each publisher states CC0 for its files; see /design/sources",
  drafts,
  rejected,
});
