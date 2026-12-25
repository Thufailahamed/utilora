export type Source = {
  id: string;
  name: string;
  url: string;
  license: string;
  licenseUrl: string;
  /** official = published by a public body from certified tests or declarations; community = edited by volunteers. */
  kind: "official" | "community" | "measured" | "derived";
  use: string;
  credit: string;
};
/** Approved sources. The build refuses a record from anywhere else. */
export const SOURCES: Source[] = [
  {
    id: "opendb",
    name: "BuildCores OpenDB",
    url: "https://github.com/buildcores/buildcores-open-db/tree/2ec94628fa91bcd175742da900b89d56ddcb810d",
    license: "ODC-By 1.0",
    licenseUrl: "https://opendatacommons.org/licenses/by/1-0/",
    kind: "community",
    use: "PC parts, monitors and peripherals. Pinned to the last release that its owner names as ODC-By. Later releases are non-commercial and are not used.",
    credit:
      "Contains information from BuildCores OpenDB, made available under the Open Data Commons Attribution License.",
  },
  {
    id: "energystar",
    name: "ENERGY STAR certified products",
    url: "https://data.energystar.gov/",
    license: "US Government data",
    licenseUrl: "https://www.usa.gov/government-works",
    kind: "official",
    use: "Laptops, desktops, displays, televisions, printers, servers, UPS systems and car chargers. Power figures are certification tests.",
    credit:
      "Certification data from the US EPA ENERGY STAR programme. Utilora is not affiliated with or endorsed by ENERGY STAR.",
  },
  {
    id: "lineage",
    name: "LineageOS device wiki",
    url: "https://github.com/LineageOS/lineage_wiki",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    kind: "community",
    use: "Phone, tablet and watch hardware.",
    credit:
      "Device data from the LineageOS wiki, CC BY-SA 3.0. Units and names were normalised.",
  },
  {
    id: "wikidata",
    name: "Wikidata",
    url: "https://www.wikidata.org/",
    license: "CC0 1.0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    kind: "community",
    use: "Release dates, sizes, weights and generation links for phones, cameras, watches and consoles.",
    credit: "Structured data from Wikidata, CC0.",
  },
  {
    id: "lensfun",
    name: "Lensfun database",
    url: "https://github.com/lensfun/lensfun/tree/master/data/db",
    license: "CC BY-SA 3.0",
    licenseUrl: "https://creativecommons.org/licenses/by-sa/3.0/",
    kind: "community",
    use: "Camera mounts, crop factors and lenses.",
    credit:
      "Camera and lens data from the Lensfun project, CC BY-SA 3.0. Focal length and aperture were read from lens names.",
  },
  {
    id: "blender",
    name: "Blender Open Data",
    url: "https://opendata.blender.org/",
    license: "CC0 1.0",
    licenseUrl: "https://creativecommons.org/publicdomain/zero/1.0/",
    kind: "measured",
    use: "CPU and GPU rendering results submitted from real machines.",
    credit: "Benchmark results from Blender Open Data, CC0.",
  },
  {
    id: "huggingface",
    name: "Hugging Face model repositories",
    url: "https://huggingface.co/models",
    license: "Facts from public model cards",
    licenseUrl: "https://huggingface.co/terms-of-service",
    kind: "official",
    use: "Parameter counts, architecture settings, licences and dates for open-weight models.",
    credit: "Model facts from each publisher's repository on Hugging Face.",
  },
  {
    id: "commons",
    name: "Wikimedia Commons",
    url: "https://commons.wikimedia.org/",
    license: "Per photo",
    licenseUrl: "https://commons.wikimedia.org/wiki/Commons:Licensing",
    kind: "community",
    use: "Product photos under CC0, CC BY and CC BY-SA. Each page names the author and licence.",
    credit:
      "Photos from Wikimedia Commons contributors, credited beside each photo.",
  },
  {
    id: "name",
    name: "Read from the product name",
    url: "/tech/about/data-sources",
    license: "Fact",
    licenseUrl: "/tech/about/data-sources",
    kind: "derived",
    use: "Values that the product's full name states, such as a wireless connection or 26,000 DPI.",
    credit: "Read by Utilora from the full product name in the source record.",
  },
  {
    id: "official",
    name: "Manufacturer's page",
    url: "/tech/about/data-sources",
    license: "Fact",
    licenseUrl: "/tech/about/data-sources",
    kind: "official",
    use: "Facts that staff typed from a page the maker published.",
    credit: "Read from the maker's own page.",
  },
  {
    id: "derived",
    name: "Calculated by Utilora",
    url: "/tech/about/data-sources",
    license: "Fact",
    licenseUrl: "/tech/about/data-sources",
    kind: "derived",
    use: "Pixel density, or a chip's shared values taken from the cards that carry it.",
    credit: "Calculated from other values on the page.",
  },
];
export const sourceById = (id: string) => SOURCES.find((s) => s.id === id);
