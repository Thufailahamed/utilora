// Raster categories: textures, historic textiles and wallpapers.
// Run: node --experimental-strip-types scripts/design/images.ts <source> [limit]
// Every finished item is stored on its own, so an interrupted run resumes.
import {
  existsSync,
  mkdirSync,
  readdirSync,
  renameSync,
  rmSync,
} from "node:fs";
import { dirname, join } from "node:path";
import {
  isLink,
  previewUrl,
  type DesignLicense,
  type ImageResource,
  type ListedCategory,
} from "../../packages/tool-registry/design/index.ts";
import {
  omit,
  cache,
  distance,
  download,
  type Hash,
  imageHash,
  json,
  listPath,
  palette,
  plain,
  pool,
  preview,
  publicDir,
  readJson,
  record,
  review,
  save,
  saveList,
  slug,
  tally,
  thumbPath,
} from "./lib.ts";
import { subject } from "./nasa-names.ts";

type Draft = Omit<
  ImageResource,
  "id" | "source" | "preview" | "colors" | "width" | "height"
> & {
  key: string;
  image: string;
  width?: number;
  height?: number;
  /** Fills fields that need one more request. */
  finish?: (d: Draft) => Promise<void>;
};
type Source = {
  category: ListedCategory;
  name: string;
  url: string;
  method: string;
  license: string;
  evidence: string;
  long: number;
  parallel: number;
  /** Bits two images may differ by and still count as the same picture. */
  near: number;
  collect: (reject: (reason: string, n?: number) => void) => Promise<Draft[]>;
};
const CC0: DesignLicense = "CC0-1.0";
const minimum = (w = 0, h = 0) =>
  Math.max(w, h) >= 1920 && Math.min(w, h) >= 1000;
const shape = (w: number, h: number) =>
  (w / h >= 1.2 && w / h <= 3.6) || (w / h >= 0.4 && w / h <= 0.82);
const SENSITIVE =
  /nud(e|ity)|naked|erotic|genital|corpse|cadaver|execution|lynch|wounded|holocaust|swastika|nazi|surgery|autopsy|penis|vulva|breast|slaughter/i;
const NOT_SCENIC =
  /\b(maps?|banknotes?|coins?|diagrams?|charts?|logos?|flags?|coats? of arms|stamps?|posters?|newspapers?|manuscripts?|documents?|portraits?|x-ray|skulls?)\b/i;

const PERSON =
  /\b(portraits?|people|persons?|m[ae]n|wom[ae]n|girls?|boys?|child(ren)?|actors?|actress|singers?|musicians?|politicians?|presidents?|ministers?|chancellor|soldiers?|troops|crew|army|navy|air force|military|warship|uss|tank|fighter|missile|athletes?|players?|dancers?|model|photographer unknown|births|deaths|sculptures?|statues?|busts?|paintings?|posters?|cartoons?|caricatures?|engravings?|lithographs?|drawings?|illustrations?|magazine|museum|fresco|altarpiece|manuscripts?|banknotes?|coins?|stamps?)\b/i;
async function commons(
  generator: Record<string, string>,
  reject: (reason: string, n?: number) => void,
  /** Stops a search early; categories are read to the end. */
  most = Infinity,
  seen = new Set<string>(),
) {
  type Page = {
    pageid: number;
    title: string;
    imageinfo?: {
      size: number;
      width: number;
      height: number;
      url: string;
      thumburl: string;
      descriptionurl: string;
      mime: string;
      extmetadata: Record<string, { value: string }>;
    }[];
  };
  const drafts: Draft[] = [];
  let next: Record<string, string> = {};
  let read = 0;
  do {
    const query = new URLSearchParams({
      action: "query",
      format: "json",
      maxlag: "5",
      ...generator,
      prop: "imageinfo",
      iiprop: "url|size|mime|extmetadata",
      iiurlwidth: "500",
      iiextmetadatafilter:
        "ObjectName|Categories|ImageDescription|Artist|License|LicenseShortName|Restrictions|LicenseUrl",
      ...next,
    });
    type Reply = {
      continue?: Record<string, string>;
      query?: { pages: Record<string, Page> };
      error?: { info: string };
    };
    const address = `https://commons.wikimedia.org/w/api.php?${query}`;
    let page = await json<Reply>(address);
    // Busy servers answer 200 with an error, which must not stay cached.
    for (let i = 1; page.error; i++) {
      if (i > 12) throw Error(page.error.info);
      await new Promise((done) =>
        setTimeout(done, Math.min(60, 10 * i) * 1000),
      );
      page = await json<Reply>(address, true);
    }
    for (const p of Object.values(page.query?.pages ?? {})) {
      read++;
      const info = p.imageinfo?.[0];
      if (!info || seen.has(info.descriptionurl)) continue;
      seen.add(info.descriptionurl);
      const meta = (k: string) => plain(info.extmetadata[k]?.value ?? "");
      const code = meta("License").toLowerCase();
      const license: DesignLicense | undefined =
        code === "cc0"
          ? "CC0-1.0"
          : code === "pd" && meta("LicenseShortName") === "Public domain"
            ? "PD"
            : /^cc-by-(4\.0|3\.0|2\.5|2\.0)$/.test(code)
              ? (`CC-BY-${code.slice(6)}` as DesignLicense)
              : undefined;
      const about = `${p.title} ${meta("Categories")} ${meta("ImageDescription")}`;
      const author = meta("Artist").slice(0, 120);
      if (info.mime !== "image/jpeg" && info.mime !== "image/png")
        reject("Not a JPEG or PNG photograph");
      else if (!license)
        reject(
          /-sa/.test(code)
            ? "Share-alike licence, needs individual review"
            : "Other or unclear licence",
        );
      else if (!author && license !== "PD" && license !== "CC0-1.0")
        reject("Author missing");
      else if (meta("Restrictions"))
        reject("Personality, trademark or other restriction");
      else if (!minimum(info.width, info.height)) reject("Below 1920 pixels");
      else if (!shape(info.width, info.height)) reject("Not a wallpaper shape");
      else if (!/\/500px-[^/]+$/.test(info.thumburl.split("?")[0]!))
        reject("No standard preview");
      else if (SENSITIVE.test(about)) reject("Sensitive subject");
      else if (NOT_SCENIC.test(`${p.title} ${meta("Categories")}`))
        reject("Document, map, portrait or similar");
      else if (/^(Photography|Art)$/.test(kindOf(about)) || PERSON.test(about))
        // A free licence does not settle personality rights.
        reject("People, artwork or no clear scenic subject");
      else {
        const name = p.title
          .replace(/^File:|\.\w+$/g, "")
          .replace(/_/g, " ")
          .trim();
        const tags = [
          ...new Set(
            meta("Categories")
              .split("|")
              .filter(
                (c) =>
                  c.length < 40 &&
                  !/PD|CC|Featured|Quality|Images|Files|Photo|Pages|by |Taken|Self|\d{4}|Wiki|Uploaded|Valued|licen[cs]e|Media|template/i.test(
                    c,
                  ),
              ),
          ),
        ].slice(0, 8);
        drafts.push({
          key: p.pageid.toString(36),
          name: name.slice(0, 120),
          author: author || "Unknown author",
          sourceUrl: info.descriptionurl,
          license,
          tags,
          kind: kindOf(about),
          description: meta("ImageDescription").slice(0, 280) || undefined,
          image: info.thumburl.split("?")[0]!,
          width: info.width,
          height: info.height,
          files: [
            {
              label: "Original",
              url: info.url.split("?")[0]!,
              format: info.mime === "image/png" ? "PNG" : "JPEG",
              bytes: info.size,
            },
          ],
        });
      }
    }
    next = page.continue ?? {};
  } while (Object.keys(next).length && read < most);
  return drafts;
}
/** Reads a NASA picture's real size and its preview address. */
const nasaFiles = (href: string) => async (draft: Draft) => {
  const listed = (await json<string[]>(href.replace(/^http:/, "https:"))).map(
    (u) => encodeURI(decodeURI(u.replace(/^http:/, "https:"))),
  );
  const original = listed.find((u) => /~orig\.jpe?g$/i.test(u));
  if (!original) throw Error("No JPEG original");
  const size = jpegSize(
    await download(original, { range: 262_144, max: 60_000_000 }),
  );
  if (!size) throw Error("No JPEG original");
  [draft.width, draft.height] = size;
  if (!minimum(...size)) throw Error("Below 1920 pixels");
  if (!shape(...size)) throw Error("Not a wallpaper shape");
  draft.image =
    listed.find((u) => /~medium\.jpe?g$/i.test(u)) ??
    listed.find((u) => /~large\.jpe?g$/i.test(u)) ??
    original;
  draft.files = [{ label: "Original", url: original, format: "JPEG" }];
};
const FEATURED = {
  generator: "categorymembers",
  gcmtitle: "Category:Featured pictures on Wikimedia Commons",
  gcmtype: "file",
  gcmlimit: "50",
};
/** Subjects that suit a screen. Results still pass every check above. */
const SUBJECTS =
  "landscape,mountain,lake,sunset,sunrise,beach,coast,forest,waterfall,river,autumn,winter snow,desert,valley,island,sea,glacier,volcano,clouds sky,night city,skyline,bridge,castle,lighthouse,cathedral,church interior,palace,garden,flower,blossom,butterfly,bird,deer,fox,squirrel,dragonfly,mushroom,tree,meadow,vineyard,harbour,temple,mosque,ruins,architecture facade,staircase,canyon,cliff,fog mist,rainforest,coral reef,owl,duck,horse,cat,lizard,leaf,orchid,park,road".split(
    ",",
  );
const KINDS: [string, RegExp][] = [
  [
    "Space",
    /\b(space|nasa|galax|nebula|planet|moon|milky way|astronom|orbit)/i,
  ],
  [
    "Wildlife",
    /\b(bird|animal|insect|butterfl|mammal|fish|fauna|wildlife|reptile|aves|lepidoptera|frog|spider)/i,
  ],
  ["Plants", /\b(flower|plant|flora|leaf|leaves|fungi|mushroom|orchid|botan)/i],
  [
    "Water",
    /\b(sea|ocean|beach|coast|lake|waterfall|river|island|bay|harbou?r)\b/i,
  ],
  ["Mountains", /\b(mountain|alps|peak|glacier|valley|canyon|volcano|summit)/i],
  [
    "Landscape",
    /\b(landscape|forest|sunset|sunrise|desert|field|national park|sky|cloud|tree)/i,
  ],
  [
    "Architecture",
    /\b(architecture|building|church|bridge|tower|castle|cathedral|palace|mosque|temple|interior|skyline|city|street)/i,
  ],
  ["Art", /\b(painting|oil on|print|engraving|illustration|watercolou?r)/i],
];
const kindOf = (text: string) =>
  KINDS.find(([, test]) => test.test(text))?.[0] ?? "Photography";

type Cleveland = {
  data: {
    id: number;
    accession_number: string;
    title: string;
    share_license_status: string;
    technique?: string;
    culture?: string[];
    creation_date?: string;
    type: string;
    url: string;
    copyright?: string | null;
    creators: { description: string }[];
    images?: Record<
      string,
      { url: string; width: string; height: string; filesize: string }
    > | null;
  }[];
  info: { total: number };
};
const NOT_CLOTH =
  /garment|costume|robe|shoe|sandal|\bhat\b|\bbags?\b|\bcaps?\b|bonnet|\bfan\b|apparatus|book|spindle|figurine|sleeve|collar|cuff|lappet|\bmasks?\b|tunic|chasuble|handkerchief|kerchief|saddle|edging|insertion|clavus|shirt|dress|glove|\bbelt|\bsash|purse|\bdoll|needle|\bloom|\bcomb\b|\bspool|umbrella|button|tassel|fringe|bobbin|bracelet|apron|\bcope\b|dalmatic|\bstole|maniple|\bsling|trouser|\bvest\b|jacket|\bcoat|cloak|headband|\bhood|feather|mummy|flounce|lace|\bboot|\btents?\b|\balbum|object/i;
const NOT_WALL_ART =
  /portrait|crucifi|christ|virgin|madonna|saint|\bst\. |martyr|folio|page|leaf from|tuti-nama|calligraph|album|buddha|kannon|bodhisattva|shiva|vishnu|krishna|\brama\b|inscription|poem|sutra|\bdoors?\b|altar|predella|self-|colophon|manuscript/i;
const SCENIC =
  /landscape|mountain|river|\bsea\b|seascape|coast|shore|beach|harbou?r|\bbay\b|lake|water|garden|forest|wood|tree|pine|bamboo|field|meadow|valley|hill|cliff|rock|snow|winter|spring|summer|autumn|\bfall\b|sunset|sunrise|moon|night|morning|evening|cloud|storm|rain|flower|blossom|peon|lotus|\biris|\brose|bird|crane|geese|heron|still life|fruit|village|bridge|canal|street|view of|road|pavilion|temple|ruins|island|waterfall|stream|pond|grass|orchid|plum|sky|boat|ship/i;
async function cleveland(
  query: string,
  accept: (d: Cleveland["data"][number]) => string | null,
  kind: (d: Cleveland["data"][number]) => string,
  reject: (reason: string, n?: number) => void,
) {
  const drafts: Draft[] = [];
  for (let skip = 0, total = 1; skip < total; skip += 500) {
    const page = await json<Cleveland>(
      `https://openaccess-api.clevelandart.org/api/artworks/?${query}&cc0=1&has_image=1&limit=500&skip=${skip}&fields=id,accession_number,title,share_license_status,technique,culture,creation_date,type,url,copyright,creators,images`,
    );
    total = page.info.total;
    for (const d of page.data) {
      const best = d.images?.full ?? d.images?.print;
      if (d.share_license_status !== "CC0" || d.copyright)
        reject("Not marked CC0");
      else if (!best || !d.images?.web) reject("No full-size image");
      else if (SENSITIVE.test(d.title)) reject("Sensitive subject");
      else {
        const reason = accept(d);
        if (reason) {
          reject(reason);
          continue;
        }
        drafts.push({
          key: d.id.toString(36),
          name: plain(d.title).slice(0, 120),
          author: d.creators[0]?.description
            ? plain(d.creators[0].description).slice(0, 120)
            : `Unknown maker, ${d.culture?.[0] ?? "Cleveland Museum of Art"}`,
          sourceUrl: d.url,
          license: CC0,
          tags: [
            d.type.toLowerCase(),
            ...(d.culture?.[0]?.split(",").slice(0, 1) ?? []),
          ],
          kind: kind(d),
          description: plain(
            [d.creation_date, d.technique, "The Cleveland Museum of Art"]
              .filter(Boolean)
              .join(". "),
          ).slice(0, 280),
          image: d.images.web.url,
          width: Number(best.width),
          height: Number(best.height),
          files: [
            {
              label: "Original",
              url: best.url,
              format: /\.tiff?$/i.test(best.url) ? "TIFF" : "JPEG",
              bytes: Number(best.filesize) || undefined,
            },
            {
              label: "Web size",
              url: d.images.web.url,
              format: "JPEG",
              bytes: Number(d.images.web.filesize) || undefined,
            },
          ],
        });
      }
    }
  }
  return drafts;
}

/** Observatory pictures that would not work as a background. */
const NOT_VIEW =
  /\b(charts?|maps?|diagrams?|annotated|compass|spectr(um|a|al|ograph)|graph(ic)?s?|plots?|infographics?|logos?|posters?|banners?|covers?|comparisons?|labels?|labelled|scale bar|pointers|finder|locator|timeline|schematics?|illustrated guide|season.?s greetings|calendar|book|brochure|magazine|stickers?|screenshots?|slides?|video|animation|still|simulations?|models?|cad|drawings?|sketch|blueprint|render(s|ings?|ed)?|(under )?construction|constructing|build(ing)? (up|of|the)|assembl\w+|install\w*|maintenance|repairs?|instruments?|mirrors?|m[1-5]|segments?|cutaway|properties|compared|programme|facade|inside|interior|control room|works?|working|mounted|transport\w*|arriv\w+|deliver\w+|unload\w*|lift\w*|truck|office|headquarters|garching|hq|why|how|concept|programme|supercomputer|correlator|receiver|camera|cryostat|vacuum|tests?|prototype|milestone|foundation|roads?work|container|crane|installation|assembly|laborator(y|ies)|clean ?room|detector|chip|cable|electronics|before and after|light curves?|orbits?|trajectory|clean|raw|test|single filter|grayscale|black and white|x-ray image)\b/i;
const ATTENDED =
  /\b(people|persons?|staff|teams?|groups?|visit(s|ors?|ing)?|director|president|minister|ambassador|astronomers?|scientists?|engineers?|technicians?|students?|teachers?|child(ren)?|kids|family|wom[ae]n|m[ae]n|girls?|boys?|portraits?|selfie|headshot|speakers?|talks?|lectures?|conference|workshop|meeting|ceremony|awards?|winners?|prize|delegation|delegates|interns?|fellows?|dr|prof(essor)?|observers?|crowd|tour(s|ists?)?|guests?|press|media|exhibit(ion)?|booth|stand|event|celebrat\w+|anniversary|inauguration|signing|hand(s|shake)|poses?|posing|smil\w+|ambassadors?|participants?|colleagues?|presenting|training|open day|open house|marathon|volunteers?|photographer)\b/i;
const VIEW =
  /\b(galax(y|ies)|nebulae?|star(s|birth)?|star cluster|globular|cluster|milky way|night sky|sky|skies|airglow|aurora|comets?|planets?|moon|lunar|solar|eclipse|jupiter|saturn|mars|venus|neptune|uranus|pluto|supernovae?|quasar|black hole|exoplanets?|deep field|cosmic|universe|telescopes?|observator(y|ies)|domes?|antennas?|paranal|la silla|chajnantor|atacama|desert|vlt|alma|cerro|kitt peak|mauna ?kea|maunakea|gemini|rubin|sunset|sunrise|dawn|dusk|twilight|clouds?|mountains?|andes|volcano|landscape|panorama|horizon|laser|zodiacal|meteors?|startrails?|messier|ngc|ic|sh2)\b/i;
/** Observatories publish every picture with its rights in a public feed. */
async function observatory(
  feed: string,
  letter: string,
  reject: (reason: string, n?: number) => void,
): Promise<Draft[]> {
  type Entry = {
    ID: string;
    Title: string;
    Description?: string;
    Credit?: string;
    Rights?: string;
    ReferenceURL: string;
    Subject?: { Category?: string[]; Name?: string[] };
    Assets: {
      MediaType: string;
      Resources: {
        ResourceType: string;
        URL: string;
        FileSize?: number;
        Dimensions?: [number, number];
      }[];
    }[];
  };
  type Page = { Count: number; Collections: Entry[] };
  const drafts = new Map<string, Draft>();
  let pages = 1;
  for (let at = 1; at <= pages; at++) {
    const page = await json<Page>(`${feed}?page=${at}`);
    pages = Math.ceil(page.Count / 100);
    for (const entry of page.Collections) {
      const files = entry.Assets[0]?.Resources ?? [];
      const screen = files.find((f) => f.ResourceType === "Small")?.URL;
      const large = files.find((f) => f.ResourceType === "Large");
      const key = screen?.match(/\/screen\/([^/?#]+)\.jpg$/)?.[1];
      const [width, height] = (large?.Dimensions ?? [0, 0]).map(Math.round) as [
        number,
        number,
      ];
      const title = plain(entry.Title);
      const subject = [
        ...(entry.Subject?.Category ?? []),
        ...(entry.Subject?.Name ?? []),
      ].join(" ");
      const words = `${title} ${subject}`;
      if (!/^Creative Commons Attribution 4\.0/.test(entry.Rights ?? ""))
        reject("Other or unclear licence");
      else if (!entry.Credit) reject("Author missing");
      else if (!key || !large || !isLink(`${letter}:${key}`))
        reject("No standard preview");
      else if (drafts.has(key)) reject("Same file under another entry");
      else if (!minimum(width, height)) reject("Below 1920 pixels");
      else if (!shape(width, height)) reject("Not a wallpaper shape");
      else if (/People/.test(subject) || ATTENDED.test(title))
        reject("People or events");
      else if (NOT_VIEW.test(title))
        reject("Diagram, print or work in progress");
      else if (
        // Picks of the week are chosen for their looks, whatever the title.
        !/^pot[wm]/.test(key) &&
        !VIEW.test(title) &&
        !/^(?!Unspecified)\w/.test(subject)
      )
        reject("No clear scenic subject");
      else
        drafts.set(key, {
          key,
          link: `${letter}:${key}`,
          name: title.slice(0, 120),
          author: plain(entry.Credit).slice(0, 300),
          sourceUrl: entry.ReferenceURL,
          license: "CC-BY-4.0",
          tags: [
            ...new Set(
              subject
                ? [
                    ...(entry.Subject?.Name ?? []),
                    ...(entry.Subject?.Category ?? []).map((c) =>
                      c.split(" : ").at(-1)!.toLowerCase(),
                    ),
                  ].filter((t) => t !== "unspecified")
                : ["astronomy"],
            ),
          ].slice(0, 8),
          kind: /\b(telescopes?|observator\w+|domes?|antennas?|paranal|la silla|chajnantor|vlt|alma|cerro|kitt peak|mauna ?kea|gemini (north|south)|rubin)\b/i.test(
            words,
          )
            ? "Observatories"
            : "Space",
          description:
            plain(entry.Description ?? "").slice(0, 280) || undefined,
          image: previewUrl(
            "wallpapers",
            { id: "", link: `${letter}:${key}` },
            500,
          ),
          width,
          height,
          files: [
            {
              label: "Large",
              url: large.URL,
              format: "JPEG",
              bytes: large.FileSize || undefined,
            },
          ],
        });
    }
  }
  return [...drafts.values()];
}
const feedSource = (
  name: string,
  url: string,
  feed: string,
  letter: string,
  terms: string,
): Source => ({
  category: "wallpapers",
  name,
  url,
  method: "Public image feed; pictures linked on the publisher's CDN",
  license: "CC BY 4.0",
  evidence: `Rights field of each feed entry and ${terms}`,
  long: 330,
  parallel: 10,
  near: 3,
  collect: (reject) => observatory(feed, letter, reject),
});

/** Pixel size from the first bytes of a JPEG. */
function jpegSize(data: Buffer): [number, number] | null {
  for (let i = 2; i + 9 < data.length;) {
    if (data[i] !== 0xff) return null;
    const marker = data[i + 1]!;
    if (
      marker >= 0xc0 &&
      marker <= 0xcf &&
      ![0xc4, 0xc8, 0xcc].includes(marker)
    )
      return [data.readUInt16BE(i + 7), data.readUInt16BE(i + 5)];
    i += 2 + data.readUInt16BE(i + 2);
  }
  return null;
}
const KB = { label: (n: number) => `${n}K` };

const SOURCES: Record<string, Source> = {
  eso: feedSource(
    "European Southern Observatory",
    "https://www.eso.org/public/images/",
    "https://www.eso.org/public/images/d2d/",
    "e",
    "eso.org/public/outreach/copyright",
  ),
  "esa-hubble": feedSource(
    "ESA/Hubble",
    "https://esahubble.org/images/",
    "https://esahubble.org/images/d2d/",
    "h",
    "esahubble.org/copyright",
  ),
  "esa-webb": feedSource(
    "ESA/Webb",
    "https://esawebb.org/images/",
    "https://esawebb.org/images/d2d/",
    "b",
    "esawebb.org/copyright",
  ),
  ambientcg: {
    category: "textures",
    name: "ambientCG",
    url: "https://ambientcg.com",
    method: "Public API v2",
    license: CC0,
    evidence: "docs.ambientcg.com/license: files and preview renders are CC0",
    long: 512,
    parallel: 6,
    near: 1,
    async collect(reject) {
      type Asset = {
        assetId: string;
        displayName: string;
        displayCategory: string;
        dataType: string;
        tags: string[];
        creationMethodName: string;
        previewLinks: { url: string }[];
        downloadFolders: Record<
          string,
          {
            downloadFiletypeCategories: Record<
              string,
              {
                downloads: {
                  attribute: string;
                  size: number;
                  downloadLink: string;
                }[];
              }
            >;
          }
        >;
      };
      const drafts: Draft[] = [];
      for (let at = 0, total = 1; at < total; at += 100) {
        const page = await json<{
          numberOfResults: number;
          foundAssets: Asset[];
        }>(
          `https://ambientcg.com/api/v2/full_json?type=Material&limit=100&offset=${at}&include=downloadData,tagData,displayData,imageData`,
        );
        total = page.numberOfResults;
        for (const a of page.foundAssets) {
          const color = a.previewLinks
            .map((l) => l.url.match(/color_url=([^&?]+)/)?.[1])
            .find(Boolean);
          const files = Object.values(a.downloadFolders ?? {})
            .flatMap((f) => Object.values(f.downloadFiletypeCategories))
            .flatMap((c) => c.downloads)
            .filter((d) => /^\d+K-JPG$/.test(d.attribute))
            .sort((x, y) => parseInt(x.attribute) - parseInt(y.attribute));
          if (!color) reject("No flat colour preview");
          else if (!files.length) reject("No JPG download");
          else {
            const side = parseInt(files.at(-1)!.attribute) * 1024;
            drafts.push({
              key: a.assetId.toLowerCase(),
              name: a.displayName,
              author: "ambientCG",
              sourceUrl: `https://ambientcg.com/a/${a.assetId}`,
              license: CC0,
              tags: a.tags.filter(
                (t) => !/\d/.test(t) && t !== a.assetId.toLowerCase(),
              ),
              kind: a.displayCategory || "Material",
              description: `Seamless ${a.displayCategory.toLowerCase()} material with colour, normal, roughness and displacement maps. ${a.creationMethodName}.`,
              // The publisher's CDN serves the same path faster.
              image: color.replace(
                "https://f003.backblazeb2.com/",
                "https://acg-media.struffelproductions.com/",
              ),
              width: side,
              height: side,
              seamless: true,
              files: files.map((f) => ({
                label: f.attribute.split("-")[0]!,
                url: f.downloadLink,
                format: "ZIP of JPG maps",
                bytes: f.size,
              })),
            });
          }
        }
      }
      return drafts;
    },
  },
  polyhaven: {
    category: "textures",
    name: "Poly Haven",
    url: "https://polyhaven.com/textures",
    method: "Public API",
    license: CC0,
    evidence:
      "polyhaven.com/license: assets are CC0 and may be redistributed; API terms allow commercial use",
    long: 512,
    parallel: 6,
    near: 1,
    async collect() {
      type Asset = {
        name: string;
        tags: string[];
        authors: Record<string, string>;
        category?: string;
        max_resolution: [number, number];
        description?: string;
      };
      type File = { url: string; size: number };
      const all = await json<Record<string, Asset>>(
        "https://api.polyhaven.com/assets?type=textures",
      );
      return Object.entries(all).map(([key, a]) => ({
        key,
        name: a.name,
        author: Object.keys(a.authors).join(", ") || "Poly Haven",
        sourceUrl: `https://polyhaven.com/a/${key}`,
        license: CC0,
        tags: a.tags.map((t) => t.trim()).slice(0, 10),
        kind: a.category?.split("/")[0] ?? "Material",
        description: undefined,
        seamless: true,
        image: "",
        width: a.max_resolution[0],
        height: a.max_resolution[1],
        files: [],
        finish: async (d) => {
          const maps = await json<
            Record<string, Record<string, Record<string, File>>>
          >(`https://api.polyhaven.com/files/${key}`);
          const map =
            maps.Diffuse ??
            Object.entries(maps).find(([n]) => /diff|col/i.test(n))?.[1];
          if (!map?.["1k"]?.jpg) throw Error("No colour map");
          // Same map at 512 pixels, from the preview server the site uses.
          d.image = `https://cdn.polyhaven.com/asset_img/map_previews/${key}/${map["1k"].jpg.url.split("/").pop()}?width=512`;
          d.files = ["1k", "2k", "4k", "8k"]
            .filter((r) => map[r]?.jpg)
            .map((r) => ({
              label: KB.label(parseInt(r)),
              url: map[r]!.jpg!.url,
              format: "JPG colour map",
              bytes: map[r]!.jpg!.size,
            }));
        },
      }));
    },
  },
  "cleveland-textiles": {
    category: "patterns",
    name: "Cleveland Museum of Art, textiles",
    url: "https://www.clevelandart.org/open-access",
    method: "Open Access API",
    license: CC0,
    evidence: "share_license_status = CC0 on each record",
    long: 640,
    parallel: 8,
    near: 2,
    collect: (reject) =>
      cleveland(
        "department=Textiles",
        (d) => {
          // Lists of things a textile department keeps that are not cloth.
          const f = d.images?.full ?? d.images?.print;
          const [w, h] = [Number(f?.width), Number(f?.height)];
          return NOT_CLOTH.test(`${d.type} ${d.title}`)
            ? "Garment or object, not a pattern"
            : !(Math.min(w, h) >= 900)
              ? "Low resolution"
              : Math.max(w / h, h / w) > 2.5
                ? "Narrow strip, not a pattern"
                : null;
        },
        () => "Historic textile",
        reject,
      ),
  },
  "cleveland-paintings": {
    category: "wallpapers",
    name: "Cleveland Museum of Art, paintings",
    url: "https://www.clevelandart.org/open-access",
    method: "Open Access API",
    license: CC0,
    evidence: "share_license_status = CC0 on each record",
    long: 720,
    parallel: 8,
    near: 2,
    collect: (reject) =>
      cleveland(
        "type=Painting",
        (d) => {
          const f = d.images?.full ?? d.images?.print;
          const [w, h] = [Number(f?.width), Number(f?.height)];
          return !minimum(w, h)
            ? "Below 1920 pixels"
            : !shape(w, h)
              ? "Not a wallpaper shape"
              : NOT_WALL_ART.test(d.title) ||
                  !(
                    SCENIC.test(d.title) ||
                    (w > h && /\boil\b/i.test(d.technique ?? ""))
                  )
                ? "Portrait, page or devotional image"
                : null;
        },
        () => "Art",
        reject,
      ),
  },
  "wikimedia-featured": {
    category: "wallpapers",
    name: "Wikimedia Commons, featured pictures",
    url: "https://commons.wikimedia.org/wiki/Commons:Featured_pictures",
    method: "MediaWiki API",
    license: "CC0, public domain or CC BY, per file",
    evidence: "extmetadata License and Artist fields of each file",
    long: 720,
    parallel: 4,
    near: 3,
    collect: (reject) => commons(FEATURED, reject),
  },
  "wikimedia-quality": {
    category: "wallpapers",
    name: "Wikimedia Commons, quality images",
    url: "https://commons.wikimedia.org/wiki/Commons:Quality_images",
    method: "MediaWiki API",
    license: "CC0, public domain or CC BY, per file",
    evidence: "extmetadata License and Artist fields of each file",
    long: 330,
    parallel: 4,
    near: 3,
    async collect(reject) {
      const seen = new Set(
        readJson<ImageResource[]>(listPath("wallpapers"), [])
          .filter((r) => r.source === "wikimedia-featured")
          .map((r) => r.sourceUrl),
      );
      const authors = new Map<string, number>();
      const drafts: Draft[] = [];
      // Quality images carry a reviewed mark; the licence is a file statement.
      const search = async (licence: string, words: string, most: number) => {
        const found = await commons(
          {
            generator: "search",
            gsrnamespace: "6",
            gsrlimit: "50",
            gsrsearch:
              `haswbstatement:P6731=Q63348069 haswbstatement:P275=${licence} filew:>1999 ${words}`.trim(),
          },
          reject,
          most,
          seen,
        );
        for (const d of found) {
          const n = authors.get(d.author) ?? 0;
          authors.set(d.author, n + 1);
          // One prolific photographer must not fill the library.
          if (n >= 400) reject("Enough by this photographer");
          else drafts.push(d);
        }
      };
      for (const words of SUBJECTS) {
        await search("Q20007257", words, 400); // CC BY 4.0
        await search("Q6938433", words, 250); // CC0
        console.log("quality", words, drafts.length);
        if (drafts.length >= 9_500) break;
      }
      for (const licence of ["Q14947546", "Q19125117"])
        // CC BY 3.0, 2.0
        if (drafts.length < 9_500) await search(licence, "", 3_000);
      return drafts;
    },
  },
  nasa: {
    category: "wallpapers",
    name: "NASA Image and Video Library",
    url: "https://images.nasa.gov",
    method: "Public API",
    license: "PD-NASA",
    evidence:
      "NASA media guidelines: NASA content is generally not subject to copyright in the United States; third-party credits are filtered out",
    long: 720,
    parallel: 6,
    near: 3,
    async collect(reject) {
      type Hit = {
        href: string;
        data: {
          nasa_id: string;
          title: string;
          center?: string;
          description?: string;
          keywords?: string[];
          photographer?: string;
          secondary_creator?: string;
        }[];
      };
      const drafts = new Map<string, Draft>();
      for (const q of "nebula,galaxy,earth from space,aurora,mars surface,jupiter,saturn,moon surface,star cluster,hubble,ocean from space,hurricane from space,milky way,pluto,comet,sun solar flare,supernova,glacier landsat,desert landsat,titan".split(
        ",",
      )) {
        const page = await json<{ collection: { items: Hit[] } }>(
          `https://images-api.nasa.gov/search?q=${encodeURIComponent(q)}&media_type=image&page_size=100`,
        );
        for (const hit of page.collection.items) {
          const d = hit.data[0]!;
          if (drafts.has(d.nasa_id)) continue;
          const credit = `${d.photographer ?? ""} ${d.secondary_creator ?? ""}`;
          const text = `${d.title} ${d.description ?? ""} ${credit}`;
          if (
            /©|copyright|courtesy|ESO\b|NOIRLab|all rights|licen[cs]e/i.test(
              text,
            )
          )
            reject("Possible third-party rights");
          else if (d.photographer && !/nasa/i.test(d.photographer))
            reject("Possible third-party rights");
          else if (
            /\bKSC|kennedy space|technician|worker|facility|hangar|payload|launch pad|clean room|cleanroom|workshop|mock-?up|model of|models|\bmap\b|side by side|side-by-side|montage|collage|panels|comparison|series of images|sequence of|composite of|three views|four images|two images|three images|spectr|astronaut|crew|president|portrait|engineer|employee|visitor|ceremony|artist|concept|logo|people|director|student|spacesuit|chart|graph|diagram|illustration/i.test(
              text,
            )
          )
            reject("People, artwork or diagram");
          else
            drafts.set(d.nasa_id, {
              key: slug(d.nasa_id),
              name: plain(d.title).slice(0, 120),
              author: credit.trim() || `NASA ${d.center ?? ""}`.trim(),
              sourceUrl: `https://images.nasa.gov/details/${encodeURIComponent(d.nasa_id)}`,
              license: "PD-NASA",
              tags: (d.keywords ?? []).slice(0, 8),
              kind: "Space",
              description:
                plain(d.description ?? "").slice(0, 280) || undefined,
              image: "",
              files: [],
              finish: nasaFiles(hit.href),
            });
        }
      }
      return [...drafts.values()];
    },
  },
  "nasa-earth": {
    category: "wallpapers",
    name: "NASA, Earth from the International Space Station",
    url: "https://images.nasa.gov",
    method: "Public API",
    license: "PD-NASA",
    evidence:
      "NASA media guidelines: NASA content is generally not subject to copyright in the United States; only crew photographs with a station frame number are read",
    long: 330,
    parallel: 16,
    // Crews shoot long runs of nearly equal frames.
    near: 6,
    async collect(reject) {
      type Hit = {
        href: string;
        data: {
          nasa_id: string;
          title: string;
          description?: string;
          keywords?: string[];
          date_created?: string;
        }[];
      };
      const named: Draft[] = [];
      const plainViews: Draft[] = [];
      const seen = new Set<string>();
      const queries =
        "pictured from the space station,city lights,aurora,night view,coast,island,mountains,desert,river,lake,clouds,storm,volcano,glacier,sunrise,sunset,moon,atmosphere,earth observation,earth observations expedition,earth observation taken by crew,nighttime earth observation".split(
          ",",
        );
      type Found = {
        collection: { items: Hit[]; metadata: { total_hits: number } };
      };
      const read = (q: string, page: number) =>
        json<Found>(
          `https://images-api.nasa.gov/search?q=${encodeURIComponent(q)}&center=JSC&media_type=image&page_size=100&page=${page}`,
        );
      const wanted = queries.map((q) => ({ q, page: 1 }));
      const pages = new Map<string, Hit[]>();
      const worker = async () => {
        for (let next = wanted.shift(); next; next = wanted.shift()) {
          const { q, page } = next;
          const { collection } = await read(q, page);
          pages.set(`${q} ${page}`, collection.items);
          if (page === 1)
            for (
              let p = 2;
              p <=
              Math.min(40, Math.ceil(collection.metadata.total_hits / 100));
              p++
            )
              wanted.push({ q, page: p });
        }
      };
      await Promise.all(Array.from({ length: 6 }, worker));
      // The same order on every run, whichever page answered first.
      for (const q of queries)
        for (let page = 1; pages.has(`${q} ${page}`); page++)
          for (const hit of pages.get(`${q} ${page}`)!) {
            const d = hit.data[0]!;
            const frame = d.nasa_id.match(/^iss(\d{3})e\d+$/i);
            if (!frame || seen.has(d.nasa_id)) continue;
            seen.add(d.nasa_id);
            const about = plain(d.description ?? "")
              .replace(/^\S+\s*\([^)]*\)\s*[-–—]*\s*/, "")
              .trim();
            const text = `${d.title} ${about}`;
            if (/©|copyright|courtesy|\besa\b|jaxa|roscosmos/i.test(text)) {
              reject("Possible third-party rights");
              continue;
            }
            if (
              /dragon|soyuz|progress|cygnus|starliner|spacewalk|spacesuit|robotic|canadarm|airlock|cupola|module|solar arrays?|dock(ed|ing)|laborator|experiment|\bposes?\b|portrait|flight engineers?|commander|cosmonaut|glovebox|hardware|research|spacecraft|satellite|cubesat|treadmill|exercise|galley|node [123]|truss|undock|capsule|shuttle|\bhtv\b|window|camera|equipment|harvest|plants|crew ?mates|inside/i.test(
                text,
              ) ||
              !/earth observ|city|lights|coast|island|mountain|desert|river|lake|cloud|storm|hurricane|typhoon|volcan|glacier|sunrise|sunset|sunglint|moon|atmospher|airglow|aurora|ocean|sea\b|gulf|bay\b|delta|valley|peninsula|horizon|night/i.test(
                text,
              )
            ) {
              reject("Station hardware, people or no view of Earth");
              continue;
            }
            const folder = about.match(/folder:\s*([^."]{3,60})/i)?.[1]?.trim();
            const place =
              folder && !/earth obs/i.test(folder)
                ? subject(folder)
                : undefined;
            const short =
              (/^(iss\d|earth observ|night)/i.test(d.title)
                ? undefined
                : subject(d.title)) ??
              (place && `${place} from the space station`) ??
              subject(about) ??
              `Earth from the space station, Expedition ${Number(frame[1])}`;
            (short.startsWith("Earth from the space")
              ? plainViews
              : named
            ).push({
              key: slug(d.nasa_id),
              name: short,
              author: "NASA Johnson Space Center",
              sourceUrl: `https://images.nasa.gov/details/${encodeURIComponent(d.nasa_id)}`,
              license: "PD-NASA",
              tags: ["Earth", "Space station", ...(d.keywords ?? [])]
                .filter((t) => t.length < 40)
                .slice(0, 8),
              kind: "Earth from space",
              description: about.slice(0, 280) || undefined,
              image: "",
              files: [],
              finish: nasaFiles(hit.href),
            });
          }
      console.log("named", named.length, "plain", plainViews.length);
      // Pictures with a subject come first. Unnamed frames only fill the rest.
      return [...named, ...plainViews];
    },
  },
};

const [id, cap] = process.argv.slice(2);
const source = SOURCES[id ?? ""];
if (!source || !id)
  throw Error(`Usage: images.ts <${Object.keys(SOURCES).join("|")}> [limit]`);
const { rejected, reject: one } = tally();
const reject = (reason: string, n = 1) => {
  for (let i = 0; i < n; i++) one(reason);
};
const started = Date.now();
const drafts = await source.collect(reject);
const eligible = drafts.length;
console.log(
  id,
  "eligible",
  eligible,
  `${Math.round((Date.now() - started) / 1000)}s`,
);
type Saved = { item: ImageResource; hash: Hash } | { failed: string };
/** Pictures the publisher serves are linked. The rest get a hosted preview. */
async function linkOf(item: Pick<ImageResource, "files" | "link">) {
  if (item.link) return item.link;
  for (const { url } of item.files) {
    const wikimedia = url.match(
      /^https:\/\/upload\.wikimedia\.org\/wikipedia\/commons\/([0-9a-f]\/[0-9a-f]{2}\/[^/?#]+)$/,
    );
    if (wikimedia) return `w:${wikimedia[1]}`;
    const museum = url.match(
      /^https:\/\/openaccess-cdn\.clevelandart\.org\/([^/]+)\/\1_web\.jpg$/,
    );
    if (museum) return `c:${museum[1]}`;
    const nasa = url.match(
      /^https:\/\/images-assets\.nasa\.gov\/image\/([^/]+)\/\1~orig\.jpe?g$/i,
    );
    if (nasa) {
      const medium = previewUrl("wallpapers", { id: "", link: `n:${nasa[1]}` });
      const response = await fetch(medium, { method: "HEAD" });
      if (response.ok) return `n:${nasa[1]}`;
    }
  }
  return undefined;
}
const itemDir = join(cache, "items", id);
const known = new Map<string, Map<string, Hash>>();
function hashes(from: string) {
  const dir = join(cache, "items", from);
  const map = new Map<string, Hash>();
  if (existsSync(dir))
    for (const file of readdirSync(dir)) {
      const saved = readJson<Saved | null>(join(dir, file), null);
      if (saved && "item" in saved) map.set(saved.item.id, saved.hash);
    }
  return map;
}
const outDir = join(publicDir, source.category);
const chosen = drafts.slice(0, cap ? Number(cap) : undefined);
const results: (Saved & { key: string })[] = new Array(chosen.length);
let done = 0;
await pool(chosen, source.parallel, async (draft, i) => {
  const state = join(itemDir, `${draft.key}.json`);
  const itemId = `${slug(draft.name).slice(0, 56).replace(/-$/, "")}-${slug(draft.key)}`;
  let result = readJson<Saved | null>(state, null);
  const hosted = join(outDir, `${itemId}.webp`);
  const thumb = thumbPath(source.category, itemId);
  if (result && "item" in result && !result.item.link) {
    const link = await linkOf(result.item).catch(() => undefined);
    if (link) {
      result.item.link = link;
      result.item.preview = previewUrl(source.category, result.item, 1280);
      if (existsSync(hosted)) {
        // Kept outside the site for the manual quality check.
        mkdirSync(dirname(thumb), { recursive: true });
        renameSync(hosted, thumb);
      }
      save(state, JSON.stringify(result));
    }
  }
  // A better title also changes the address and the file name.
  if (result && "item" in result && result.item.name !== draft.name) {
    const before = thumbPath(source.category, result.item.id);
    if (result.item.link && existsSync(before)) {
      renameSync(before, thumb);
      result.item.id = itemId;
      result.item.name = draft.name;
      save(state, JSON.stringify(result));
    }
  }
  if (
    !result ||
    ("item" in result && !result.item.link && !existsSync(hosted))
  ) {
    try {
      await draft.finish?.(draft);
      const raster = await preview(
        await download(draft.image, { max: 40_000_000, keep: false }),
        source.long,
        72,
      );
      const rest = omit(draft, "key", "image", "finish");
      const link = await linkOf(draft);
      save(link ? thumb : hosted, raster.webp);
      result = {
        hash: imageHash(raster.data),
        item: {
          ...rest,
          id: itemId,
          source: id,
          ...(link && { link }),
          preview: previewUrl(
            source.category,
            { id: itemId, link, width: draft.width },
            1280,
          ),
          width: draft.width ?? raster.width,
          height: draft.height ?? raster.height,
          colors: palette(raster.data),
        },
      };
      save(state, JSON.stringify(result));
    } catch (error) {
      const message = String((error as Error).message);
      const network = /^(\d{3}|TypeError|TimeoutError|Error: |AbortError)/.test(
        message,
      );
      result = {
        failed: network
          ? "Download failed"
          : message.split(":")[0]!.slice(0, 60),
      };
      // Network failures are tried again on the next run.
      if (!network) save(state, JSON.stringify(result));
    }
  }
  results[i] = { ...result, key: draft.key };
  if (++done % 500 === 0)
    console.log(
      id,
      done,
      "/",
      chosen.length,
      `${Math.round((Date.now() - started) / 1000)}s`,
    );
});

// Observatories, NASA and Wikimedia share pictures. The first import keeps them.
const others: { item: ImageResource; hash: Hash }[] = [];
if (source.category === "wallpapers")
  for (const item of readJson<ImageResource[]>(listPath("wallpapers"), [])) {
    if (item.source === id || !SOURCES[item.source]) continue;
    const key = known.get(item.source) ?? hashes(item.source);
    known.set(item.source, key);
    const hash = key.get(item.id);
    if (hash) others.push({ item, hash });
  }
const kept: { item: ImageResource; hash: Hash }[] = [];
let duplicates = 0;
const rgb = (hex = "#000000") =>
  [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));
const refused = (r: { item: ImageResource }) =>
  Boolean(review.rejected[`${source.category}/${r.item.id}`]);
const same = (
  a: { item: ImageResource; hash: Hash },
  b: { item: ImageResource; hash: Hash },
) =>
  distance(a.hash, b.hash) <= source.near &&
  Math.hypot(
    ...rgb(a.item.colors[0]).map((v, i) => v - rgb(b.item.colors[0])[i]!),
  ) < 14;
// A refused picture is often published again under another title.
const withdrawn = results.flatMap((r) =>
  "item" in r && refused(r) ? [r] : [],
);
for (const r of results) {
  if ("failed" in r) {
    one(r.failed);
    continue;
  }
  if (refused(r) || withdrawn.some((w) => same(w, r))) {
    one("Manual review");
    continue;
  }
  if (others.some((k) => same(k, r)) || kept.some((k) => same(k, r)))
    duplicates++;
  else kept.push(r);
}
const items = kept.map((k) => k.item);
const keep = new Set(items.map((i) => `${i.id}.webp`));
for (const r of results)
  if ("item" in r && !keep.has(`${r.item.id}.webp`))
    rmSync(join(outDir, `${r.item.id}.webp`), { force: true });
saveList(source.category, id, items);
record([
  {
    id,
    name: source.name,
    category: source.category,
    url: source.url,
    method: source.method,
    license: source.license,
    evidence: source.evidence,
    version: new Date().toISOString().slice(0, 10),
    found:
      chosen.length +
      (eligible - chosen.length) +
      Object.entries(rejected).reduce((n, [, v]) => n + v, 0) -
      results.filter((r) => "failed" in r).length,
    published: items.length,
    duplicates,
    rejected,
    importedAt: new Date().toISOString(),
  },
]);
console.log(
  id,
  "published",
  items.length,
  "duplicates",
  duplicates,
  JSON.stringify(rejected),
  "files",
  readdirSync(outDir).length,
  `${Math.round((Date.now() - started) / 1000)}s`,
);
