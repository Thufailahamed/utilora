// Flickr photographs found through Openverse. Flickr's own oEmbed answer has to
// confirm the licence before a photograph is accepted.
// Run: node --experimental-strip-types scripts/home/openverse.ts
import { json, tally } from "../design/lib.ts";
import type {
  HomeCategory,
  HomeLicense,
} from "../../packages/tool-registry/home/index.ts";
import { publish, type Draft } from "./lib.ts";

const QUERIES: [HomeCategory, string, string, RegExp][] = [
  [
    "organization",
    "Wardrobe and closet",
    "organized closet",
    /closet|wardrobe/i,
  ],
  [
    "organization",
    "Wardrobe and closet",
    "closet organization",
    /closet|wardrobe/i,
  ],
  ["organization", "Kitchen storage", "pantry shelves", /pantry|shel(f|v)/i],
  [
    "organization",
    "Kitchen storage",
    "kitchen organization",
    /kitchen|spice|drawer|pantry/i,
  ],
  ["organization", "Kitchen storage", "spice rack", /spice/i],
  ["organization", "Shelving", "bookshelf living room", /shel(f|v)|bookcase/i],
  [
    "organization",
    "Tool and utility storage",
    "pegboard tools",
    /pegboard|tool|garage/i,
  ],
  ["organization", "Tool and utility storage", "laundry room", /laundry/i],
  [
    "organization",
    "Tool and utility storage",
    "craft room storage",
    /craft|storage|sewing/i,
  ],
  ["organization", "Entry storage", "mudroom", /mud ?room|entry|bench/i],
  [
    "organization",
    "Drawers and boxes",
    "storage boxes shelf",
    /box|storage|basket|bin/i,
  ],
  [
    "organization",
    "Home office",
    "organized desk workspace",
    /desk|workspace|office/i,
  ],
  [
    "renovation",
    "Room renovation",
    "kitchen remodel",
    /remodel|renovat|kitchen/i,
  ],
  [
    "renovation",
    "Room renovation",
    "bathroom remodel",
    /remodel|renovat|bath/i,
  ],
  ["renovation", "Flooring", "installing hardwood floor", /floor/i],
  ["renovation", "Tiling", "tile backsplash", /tile|backsplash/i],
  ["renovation", "Painting and plaster", "painting walls room", /paint|wall/i],
  ["interiors", "Living room", "modern living room", /living|lounge|sofa/i],
  ["interiors", "Living room", "small living room", /living|lounge/i],
  ["interiors", "Kitchen", "modern kitchen interior", /kitchen/i],
  ["interiors", "Bedroom", "minimalist bedroom", /bedroom|bed\b/i],
  ["interiors", "Bathroom", "modern bathroom", /bath/i],
  ["exteriors", "Terrace and porch", "backyard deck", /deck|patio|porch/i],
];
const BAD =
  /cat\b|dog\b|kitten|puppy|baby|wedding|girl|boy|woman|\bme\b|selfie|birthday|party|cupcake|army|military|museum|store|shop|ikea|hotel|joint task force/i;
type Hit = {
  id: string;
  title: string;
  foreign_landing_url: string;
  url: string;
  creator: string;
  license: string;
  license_version: string;
  width: number;
  height: number;
  mature: boolean;
  tags?: { name: string }[];
};
const { rejected, reject } = tally();
const drafts: Draft[] = [];
const seen = new Set<string>();
const authors = new Map<string, number>();
for (const [category, kind, q, need] of QUERIES) {
  let n = 0;
  for (const page of [1, 2]) {
    const r = await json<{ results: Hit[] }>(
      `https://api.openverse.org/v1/images/?${new URLSearchParams({ q, license: "by,by-sa,cc0,pdm", source: "flickr", page_size: "20", page: String(page), mature: "false" })}`,
    ).catch(() => ({ results: [] }));
    await new Promise((x) => setTimeout(x, 3500));
    for (const h of r.results) {
      if (seen.has(h.id)) continue;
      seen.add(h.id);
      const text = `${h.title} ${(h.tags ?? []).map((t) => t.name).join(" ")}`;
      if (n >= 16) {
        reject("Over the limit for this topic");
        continue;
      }
      if (h.mature || BAD.test(text) || !need.test(h.title)) {
        reject("Outside the topic");
        continue;
      }
      if (Math.max(h.width, h.height) < 900) {
        reject("Too small");
        continue;
      }
      if ((authors.get(h.creator) ?? 0) >= 4) {
        reject("Too many from one author or subject");
        continue;
      }
      const o = await json<{
        license?: string;
        license_url?: string;
        web_page?: string;
        author_name?: string;
      }>(
        `https://www.flickr.com/services/oembed?format=json&url=${encodeURIComponent(h.foreign_landing_url)}`,
      ).catch(() => null);
      await new Promise((x) => setTimeout(x, 250));
      const m = o?.license_url?.match(
        /creativecommons\.org\/(?:licenses\/(by|by-sa)\/(2\.0|4\.0)|publicdomain\/(zero|mark))/,
      );
      if (!m) {
        reject("Licence not confirmed by Flickr");
        continue;
      }
      const license = (
        m[3] === "zero"
          ? "CC0-1.0"
          : m[3]
            ? "PD"
            : `CC-${m[1]!.toUpperCase()}-${m[2]}`
      ) as HomeLicense;
      authors.set(h.creator, (authors.get(h.creator) ?? 0) + 1);
      n++;
      const styles = [
        /modern/i.test(h.title) && "Modern",
        /minimal/i.test(h.title) && "Minimalist",
        /scandinav/i.test(h.title) && "Scandinavian",
      ].filter((s) => s !== false);
      drafts.push({
        key: h.id.slice(0, 8),
        category,
        type: "hosted",
        name:
          h.title
            .replace(/#\w+/g, "")
            .replace(/\s+/g, " ")
            .trim()
            .slice(0, 100) || kind,
        author: o!.author_name ?? h.creator,
        sourceUrl: o!.web_page ?? h.foreign_landing_url,
        license,
        kind,
        styles,
        tags: [
          ...new Set(
            (h.tags ?? [])
              .map((t) => t.name.toLowerCase())
              .filter(
                (t) =>
                  t.length > 2 &&
                  t.length < 24 &&
                  !/\d|iphone|canon|nikon|flickr/.test(t),
              ),
          ),
        ].slice(0, 8),
        width: h.width,
        height: h.height,
        facts: [
          { label: "Type", value: kind, basis: "Photographer's title" },
          ...styles.map((s) => ({
            label: "Style",
            value: s,
            basis: "Photographer's title",
          })),
          {
            label: "Licence check",
            value: o!.license ?? license,
            basis: "Flickr oEmbed, on import",
          },
        ],
        image: h.url,
        files: [
          {
            label: "Original on Flickr",
            url: o!.web_page ?? h.foreign_landing_url,
            format: "JPEG",
          },
        ],
      });
    }
  }
  console.log(category, q, n);
}
await publish({
  id: "flickr-openverse",
  name: "Flickr, found through Openverse",
  url: "https://openverse.org",
  method: "Openverse API and Flickr oEmbed",
  license: "CC0, public domain, CC BY or CC BY-SA, per file",
  evidence:
    "Licence returned by Flickr for each photograph on the day of import",
  drafts,
  rejected,
});
