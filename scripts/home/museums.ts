// Furniture from museum open-access programmes, with recorded dimensions.
// Run: node --experimental-strip-types scripts/home/museums.ts <met|cleveland>
import { json, plain, pool, tally } from "../design/lib.ts";
import type { HomeFact } from "../../packages/tool-registry/home/index.ts";
import { publish, type Draft } from "./lib.ts";

const KINDS: [string, RegExp][] = [
  ["Sofa", /sofa|settee|couch|daybed|chaise/i],
  ["Bed", /\bbed(stead)?\b|cradle/i],
  ["Stool", /stool|bench|ottoman/i],
  ["Chair", /chair|bergère|fauteuil|throne/i],
  ["Desk", /desk|secretary|bureau|escritoire/i],
  ["Shelving", /bookcase|shel(f|ves)|étagère|whatnot/i],
  ["Dresser", /chest|dresser|commode|drawers/i],
  ["Cabinet", /cabinet|cupboard|wardrobe|armoire|sideboard|kas\b/i],
  ["Mirror", /mirror|looking glass/i],
  ["Lamp", /lamp|chandelier|sconce|candelabr|lantern/i],
  ["Clock", /clock/i],
  ["Table", /table|stand\b/i],
];
const kindOf = (t: string) => KINDS.find(([, r]) => r.test(t))?.[0];
const NOT =
  /fragment|drawer\b|globe|staff|panel|drawing|design for|photograph|miniature|model|lid|element|ornament|mount\b|finial|leg\b|print|page|altar|reliquar|tomb|coffin|garniture/i;
const m = (cm?: number) => (cm ? Math.round(cm) / 100 : 0);
const { rejected, reject } = tally();
const drafts: Draft[] = [];
const push = (d: {
  key: string;
  title: string;
  author: string;
  url: string;
  image: string;
  original: string;
  date: string;
  medium: string;
  culture: string;
  cm?: [number, number, number];
  text?: string;
  museum: string;
}) => {
  const kind = kindOf(d.title);
  if (!kind || NOT.test(d.title))
    return reject("Fragment, study or not furniture");
  const basis = `${d.museum} object record`;
  const facts: HomeFact[] = [];
  const size = d.cm?.every((v) => v > 0)
    ? (d.cm.map(m) as [number, number, number])
    : undefined;
  if (size)
    facts.push({
      label: "Width, depth, height",
      value: `${size[0]} × ${size[1]} × ${size[2]} m`,
      basis,
    });
  if (d.date) facts.push({ label: "Made", value: d.date, basis });
  if (d.medium)
    facts.push({ label: "Material", value: d.medium.slice(0, 160), basis });
  if (d.culture) facts.push({ label: "Origin", value: d.culture, basis });
  drafts.push({
    key: d.key,
    category: "furniture",
    type: "hosted",
    name: d.title.slice(0, 110),
    author: d.author,
    sourceUrl: d.url,
    license: "CC0-1.0",
    kind,
    styles: ["Historic"],
    tags: [
      ...new Set(
        d.medium
          .toLowerCase()
          .split(/[,;]\s*/)
          .filter((x) => x.length > 2 && x.length < 24),
      ),
    ].slice(0, 6),
    description:
      d.text ||
      `${d.title}, ${d.date}. ${d.medium}. ${d.culture ? `${d.culture}. ` : ""}Held by ${d.museum}.`,
    ...(size && { size }),
    facts,
    image: d.image,
    files: [{ label: "Museum photograph", url: d.original, format: "JPEG" }],
  });
};

const which = process.argv[2];
if (which === "met") {
  type Met = {
    objectID: number;
    isPublicDomain: boolean;
    primaryImage: string;
    primaryImageSmall: string;
    title: string;
    artistDisplayName: string;
    culture: string;
    objectDate: string;
    medium: string;
    objectURL: string;
    measurements?: {
      elementName: string;
      elementMeasurements: Record<string, number>;
    }[];
  };
  const ids = new Set<number>();
  for (const q of [
    "chair",
    "table",
    "desk",
    "cabinet",
    "sofa",
    "bookcase",
    "chest of drawers",
    "bed",
    "mirror",
    "stool",
    "lamp",
    "sideboard",
  ]) {
    const r = await json<{ objectIDs: number[] | null }>(
      `https://collectionapi.metmuseum.org/public/collection/v1.1/search?hasImages=true&isPublicDomain=true&medium=Furniture&q=${encodeURIComponent(q)}&limit=60`,
    );
    for (const id of r.objectIDs ?? []) ids.add(id);
  }
  await pool([...ids], 1, async (id) => {
    await new Promise((r) => setTimeout(r, 180));
    const o = await json<Met>(
      `https://collectionapi.metmuseum.org/public/collection/v1/objects/${id}`,
    ).catch(() => null);
    if (!o) return reject("Record unavailable");
    if (!o.isPublicDomain || !o.primaryImageSmall)
      return reject("Not marked public domain");
    const s = o.measurements?.find((x) =>
      /overall/i.test(x.elementName),
    )?.elementMeasurements;
    push({
      key: `met${id}`,
      title: plain(o.title),
      author:
        plain(o.artistDisplayName) ||
        `Unknown maker, ${o.culture || "The Met"}`,
      url: o.objectURL,
      image: encodeURI(decodeURI(o.primaryImageSmall)),
      original: encodeURI(decodeURI(o.primaryImage)),
      date: o.objectDate,
      medium: plain(o.medium),
      culture: o.culture,
      cm: s && [s.Width ?? 0, s.Depth ?? s.Diameter ?? 0, s.Height ?? 0],
      museum: "The Metropolitan Museum of Art",
    });
  });
  drafts.splice(230);
} else if (which === "cleveland") {
  type C = {
    id: number;
    title: string;
    share_license_status: string;
    copyright?: string | null;
    technique?: string;
    culture?: string[];
    creation_date?: string;
    url: string;
    description?: string;
    creators: { description: string }[];
    dimensions?: Record<
      string,
      { height?: number; width?: number; depth?: number }
    >;
    images?: { web?: { url: string }; print?: { url: string } };
  };
  const page = await json<{ data: C[] }>(
    "https://openaccess-api.clevelandart.org/api/artworks/?type=Furniture%20and%20woodwork&cc0=1&has_image=1&limit=500",
  );
  for (const c of page.data) {
    if (c.share_license_status !== "CC0" || c.copyright || !c.images?.web) {
      reject("Not marked CC0");
      continue;
    }
    const s = Object.values(c.dimensions ?? {})[0];
    push({
      key: `cma${c.id}`,
      title: plain(c.title),
      author:
        plain(c.creators[0]?.description ?? "").slice(0, 100) ||
        `Unknown maker, ${c.culture?.[0] ?? "Cleveland Museum of Art"}`,
      url: c.url,
      image: c.images.web.url,
      original: c.images.print?.url ?? c.images.web.url,
      date: c.creation_date ?? "",
      medium: plain(c.technique ?? ""),
      culture: c.culture?.[0] ?? "",
      cm: s && [
        (s.width ?? 0) * 100,
        (s.depth ?? 0) * 100,
        (s.height ?? 0) * 100,
      ],
      text: plain(c.description ?? "").slice(0, 400),
      museum: "The Cleveland Museum of Art",
    });
  }
  drafts.splice(90);
} else throw Error("Usage: museums.ts <met|cleveland>");
await publish({
  id: which,
  name:
    which === "met"
      ? "The Metropolitan Museum of Art"
      : "The Cleveland Museum of Art",
  url:
    which === "met"
      ? "https://www.metmuseum.org/about-the-met/policies-and-documents/open-access"
      : "https://www.clevelandart.org/open-access",
  method: "Open Access API",
  license: "CC0",
  evidence:
    which === "met"
      ? "isPublicDomain = true on each record"
      : "share_license_status = CC0 on each record",
  drafts,
  rejected,
});
