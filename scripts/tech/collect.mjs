// Downloads the sources the Utilora Tech catalogue is built from.
//   node scripts/tech/collect.mjs <cache folder> [opendb energystar wikidata lineage lensfun huggingface commons]
// Every source is an official download or a public API that allows this use.
// See docs/tech/DATA_SOURCES.md. The Blender archive (1.9 GB unpacked) is
// fetched by hand and summarised with blender.py.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const [CACHE, ...only] = process.argv.slice(2);
if (!CACHE) throw Error("Give a cache folder outside the repository.");
mkdirSync(CACHE, { recursive: true });
const AGENT = { "User-Agent": "open-data-catalog-builder/1.0" };
const wants = (s) => !only.length || only.includes(s);
const save = (f, v) => writeFileSync(join(CACHE, f), JSON.stringify(v));
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, init = {}) {
  for (let i = 0; ; i++) {
    const r = await fetch(url, {
      ...init,
      headers: { ...AGENT, ...init.headers },
      signal: AbortSignal.timeout(90_000),
    });
    if (r.ok) return r;
    if (i === 3 || (r.status !== 429 && r.status < 500))
      throw Error(`${r.status} from ${new URL(url).host}`);
    await wait((Number(r.headers.get("retry-after")) || 15 * (i + 1)) * 1000);
  }
}
const git = (dir, ...a) =>
  execFileSync("git", ["-C", dir, ...a], {
    stdio: ["ignore", "pipe", "inherit"],
  })
    .toString()
    .trim();

/** The last commit published under ODC-By 1.0. Later releases are non-commercial and must not be used. */
const OPENDB = "2ec94628fa91bcd175742da900b89d56ddcb810d";
const OPENDB_TREE = "cb63a9b4";
if (wants("opendb") && !existsSync(join(CACHE, "odc"))) {
  const dir = join(CACHE, "odc");
  mkdirSync(dir);
  git(dir, "init", "-q");
  git(
    dir,
    "fetch",
    "-q",
    "--depth",
    "1",
    "https://github.com/buildcores/buildcores-open-db.git",
    OPENDB,
  );
  if (!git(dir, "rev-parse", `${OPENDB}^{tree}`).startsWith(OPENDB_TREE))
    throw Error("OpenDB files differ from the reviewed release");
  git(dir, "checkout", "-q", OPENDB);
}
if (wants("lineage") && !existsSync(join(CACHE, "lw")))
  execFileSync("git", [
    "clone",
    "-q",
    "--depth",
    "1",
    "https://github.com/LineageOS/lineage_wiki.git",
    join(CACHE, "lw"),
  ]);
if (wants("lensfun") && !existsSync(join(CACHE, "lf")))
  execFileSync("git", [
    "clone",
    "-q",
    "--depth",
    "1",
    "https://github.com/lensfun/lensfun.git",
    join(CACHE, "lf"),
  ]);

const ENERGY = {
  comp: "rxdj-2c88",
  disp: "qbg3-d468",
  tv: "pd96-rr3d",
  img: "t2v6-g4nf",
  ups: "ifxy-2uty",
  ev: "5jwe-c8xm",
  evdc: "t3a6-mkxz",
  srv: "qifb-fcj2",
};
if (wants("energystar"))
  for (const [f, id] of Object.entries(ENERGY))
    save(
      `es_${f}.json`,
      await (
        await get(
          `https://data.energystar.gov/resource/${id}.json?$limit=50000`,
        )
      ).json(),
    );

/** Wikidata classes: smartphone model, digital camera model, smartwatch model, tablet model. */
const CLASSES = {
  phone: "Q19723451",
  camera: "Q20741022",
  watch: "Q19799938",
  tablet: "Q155972",
};
const label = (v, p) =>
  `OPTIONAL{?i wdt:${p} ?${v} . ?${v} rdfs:label ?${v}l FILTER(lang(?${v}l)='en')}`;
const size = (v, p) =>
  `OPTIONAL{?i p:${p}/psn:${p}/wikibase:quantityAmount ?${v}}`;
const joined = (v, as) =>
  `(GROUP_CONCAT(DISTINCT ?${v}l;separator='|') AS ?${as})`;
if (wants("wikidata"))
  for (const [f, q] of Object.entries(CLASSES)) {
    const query = `SELECT ?i ?iLabel ${joined("mk", "maker")} ${joined("br", "brand")} ${joined("os", "osn")} (SAMPLE(?m) AS ?massg) (SAMPLE(?w) AS ?wid) (SAMPLE(?h) AS ?hei) (SAMPLE(?t) AS ?thi) (MIN(?d1) AS ?mkt) (MIN(?d2) AS ?pub) (MIN(?d3) AS ?ann) (MIN(?d4) AS ?inc) ${joined("cpu", "cpun")} (SAMPLE(?img) AS ?image) ${joined("ser", "series")} (SAMPLE(?prev) AS ?before) (SAMPLE(?next) AS ?after) ${joined("con", "conn")} WHERE { ?i wdt:P31/wdt:P279* wd:${q} . ?i rdfs:label ?iLabel FILTER(lang(?iLabel)='en') ${label("mk", "P176")} ${label("br", "P1716")} ${label("os", "P306")} ${size("m", "P2067")} ${size("w", "P2049")} ${size("h", "P2048")} ${size("t", "P2610")} OPTIONAL{?i wdt:P5204 ?d1} OPTIONAL{?i wdt:P577 ?d2} OPTIONAL{?i wdt:P6949 ?d3} OPTIONAL{?i wdt:P571 ?d4} ${label("cpu", "P880")} OPTIONAL{?i wdt:P18 ?img} ${label("ser", "P179")} OPTIONAL{?i wdt:P155 ?prev} OPTIONAL{?i wdt:P156 ?next} ${label("con", "P2935")} } GROUP BY ?i ?iLabel`;
    const r = await (
      await get("https://query.wikidata.org/sparql", {
        method: "POST",
        headers: { Accept: "application/json" },
        body: new URLSearchParams({ query }),
      })
    ).json();
    save(
      `wd_${f}.json`,
      r.results.bindings.map((b) =>
        Object.fromEntries(Object.entries(b).map(([k, v]) => [k, v.value])),
      ),
    );
    await wait(2000);
  }

const ORGS =
  "Qwen meta-llama mistralai google deepseek-ai microsoft openai ibm-granite allenai HuggingFaceTB zai-org moonshotai nvidia CohereLabs tiiuae 01-ai black-forest-labs stabilityai Wan-AI Lightricks Tongyi-MAI tencent MiniMaxAI bigcode internlm LiquidAI BAAI".split(
    " ",
  );
if (wants("huggingface")) {
  const models = [];
  for (const author of ORGS) {
    const p = new URLSearchParams([
      ["author", author],
      ["sort", "downloads"],
      ["direction", "-1"],
      ["limit", "60"],
      ...[
        "safetensors",
        "config",
        "cardData",
        "gated",
        "createdAt",
        "pipeline_tag",
        "downloads",
      ].map((e) => ["expand[]", e]),
    ]);
    models.push(
      ...(await (await get(`https://huggingface.co/api/models?${p}`)).json()),
    );
  }
  save("hf.json", models);
  const text = models.filter(
    (m) =>
      ["text-generation", "image-text-to-text", "any-to-any"].includes(
        m.pipeline_tag,
      ) &&
      m.safetensors?.total &&
      !m.gated,
  );
  const out = [];
  for (let i = 0; i < text.length; i += 6)
    out.push(
      ...(await Promise.all(
        text.slice(i, i + 6).map(async (m) => {
          try {
            const cfg = await (
              await get(
                `https://huggingface.co/${m.id}/resolve/main/config.json`,
              )
            ).text();
            return {
              ...m,
              cfg: JSON.parse(
                cfg.replace(
                  /([:,[] ?)-?(?:Infinity|NaN)(?=[,\]} ])/g,
                  "$1null",
                ),
              ),
            };
          } catch {
            return m; // No public configuration: the page then leaves the cache out.
          }
        }),
      )),
    );
  save("hf_llm.json", out);
}

/** Licence and author of every photo that Wikidata names. Images are chosen in build.mjs. */
if (wants("commons")) {
  const names = new Set();
  for (const f of Object.keys(CLASSES))
    for (const x of JSON.parse(
      readFileSync(join(CACHE, `wd_${f}.json`), "utf8"),
    ))
      if (x.image) names.add(decodeURIComponent(x.image.split("FilePath/")[1]));
  const list = [...names];
  const pages = [];
  for (let i = 0; i < list.length; i += 40) {
    const body = new URLSearchParams({
      action: "query",
      format: "json",
      titles: list
        .slice(i, i + 40)
        .map((n) => `File:${n}`)
        .join("|"),
      prop: "imageinfo",
      iiprop: "url|extmetadata|size|mime",
      iiurlwidth: "640",
      iiextmetadatafilter: "LicenseShortName|LicenseUrl|Artist",
    });
    pages.push(
      ...Object.values(
        (
          await (
            await get("https://commons.wikimedia.org/w/api.php", {
              method: "POST",
              body,
            })
          ).json()
        ).query.pages,
      ),
    );
    await wait(1500);
  }
  save("commons.json", pages);
}
