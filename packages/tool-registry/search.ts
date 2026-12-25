// Shared deterministic search for the canonical registry and the lightweight
// browser catalog. Pure, dependency-free and safe for client bundles.
//
// Supports exact tool/alias/category names, task tokens, common abbreviations,
// light verb/noun stemming, single-edit typo tolerance (including adjacent
// transpositions), natural-language filler removal, unit/currency conversion
// intents and a small set of high-value natural-language intents.

export type SearchableSubcategory = { id: string; name: string };

export type SearchableTool = {
  id: string;
  name: string;
  category: string;
  description: string;
  aliases: readonly string[];
  topics: readonly string[];
  platforms: readonly string[];
  status?: string;
};

export type SearchableCategory = {
  id: string;
  name: string;
  summary: string;
  description: string;
  order: number;
  published: boolean;
  subcategories: readonly SearchableSubcategory[];
};

const STOP_WORDS = new Set([
  "a",
  "an",
  "the",
  "how",
  "do",
  "does",
  "i",
  "can",
  "could",
  "you",
  "your",
  "my",
  "me",
  "please",
  "for",
  "of",
  "in",
  "on",
  "at",
  "with",
  "without",
  "from",
  "into",
  "using",
  "use",
  "to",
  "and",
  "or",
  "as",
  "by",
  "is",
  "are",
  "be",
  "this",
  "that",
  "it",
  "online",
  "free",
  "best",
  "easy",
  "quickly",
  "fast",
  "want",
  "need",
  "tool",
  "tools",
  "app",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
]);

// Canonicalise common abbreviations, spelling variants and word forms so
// "calculate" / "calculator", "photos" / "image" and "jpeg" / "jpg" meet at
// the same token.
const WORD_CANON: Record<string, string> = {
  img: "image",
  imgs: "image",
  pic: "image",
  pics: "image",
  picture: "image",
  pictures: "image",
  photo: "image",
  photos: "image",
  images: "image",
  vid: "video",
  vids: "video",
  videos: "video",
  aud: "audio",
  audios: "audio",
  songs: "audio",
  music: "audio",
  sounds: "audio",
  calc: "calculate",
  calculator: "calculate",
  calculators: "calculate",
  calculate: "calculate",
  calculates: "calculate",
  calculating: "calculate",
  calculation: "calculate",
  calculations: "calculate",
  compute: "calculate",
  conv: "convert",
  converter: "convert",
  converters: "convert",
  converting: "convert",
  conversion: "convert",
  conversions: "convert",
  convert: "convert",
  converts: "convert",
  compressor: "compress",
  compressing: "compress",
  compression: "compress",
  compress: "compress",
  compresses: "compress",
  optimizer: "optimize",
  optimizing: "optimize",
  optimization: "optimize",
  optimise: "optimize",
  optimiser: "optimize",
  optimising: "optimize",
  optimisation: "optimize",
  optimize: "optimize",
  optimizes: "optimize",
  generate: "generate",
  generates: "generate",
  generating: "generate",
  generation: "generate",
  generator: "generate",
  generators: "generate",
  generative: "generate",
  remove: "remove",
  removes: "remove",
  remover: "remove",
  removing: "remove",
  removal: "remove",
  resize: "resize",
  resizer: "resize",
  resizes: "resize",
  resizing: "resize",
  cropper: "crop",
  cropping: "crop",
  crop: "crop",
  crops: "crop",
  merger: "merge",
  merging: "merge",
  merge: "merge",
  merges: "merge",
  splitter: "split",
  splitting: "split",
  split: "split",
  splits: "split",
  compare: "compare",
  compares: "compare",
  comparing: "compare",
  comparison: "compare",
  comparator: "compare",
  editor: "edit",
  editing: "edit",
  edit: "edit",
  edits: "edit",
  extractor: "extract",
  extracting: "extract",
  extraction: "extract",
  extract: "extract",
  extracts: "extract",
  scanner: "scan",
  scanning: "scan",
  scan: "scan",
  scans: "scan",
  counter: "count",
  counting: "count",
  count: "count",
  counts: "count",
  inspector: "inspect",
  inspection: "inspect",
  inspecting: "inspect",
  inspect: "inspect",
  formatter: "format",
  formatting: "format",
  format: "format",
  formats: "format",
  formater: "format",
  validator: "validate",
  validation: "validate",
  validating: "validate",
  validate: "validate",
  transformer: "transform",
  transformation: "transform",
  transform: "transform",
  downloader: "download",
  previewer: "preview",
  sorter: "sort",
  minifier: "minify",
  minification: "minify",
  minify: "minify",
  minified: "minify",
  percentage: "percentage",
  percent: "percentage",
  pct: "percentage",
  pc: "percentage",
  bg: "background",
  pw: "password",
  pwd: "password",
  pass: "password",
  passcode: "password",
  passwords: "password",
  guid: "uuid",
  uuids: "uuid",
  colour: "color",
  colours: "color",
  color: "color",
  colors: "color",
  wifi: "wifi",
  wi: "wifi",
  fi: "wifi",
  email: "email",
  emails: "email",
  jpeg: "jpg",
  jpegs: "jpg",
  jpgs: "jpg",
  pngs: "png",
  gifs: "gif",
  webps: "webp",
  svgs: "svg",
  avifs: "avif",
  tifs: "tiff",
  tiffs: "tiff",
  pdfs: "pdf",
  txt: "text",
  texts: "text",
  doc: "word",
  docx: "word",
  docs: "word",
  xls: "excel",
  xlsx: "excel",
  ppt: "powerpoint",
  pptx: "powerpoint",
  md: "markdown",
  js: "javascript",
  ts: "typescript",
  py: "python",
  scripts: "script",
  codes: "code",
  urls: "url",
  files: "file",
  dollar: "currency",
  dollars: "currency",
  usd: "currency",
  euro: "currency",
  euros: "currency",
  eur: "currency",
  yen: "currency",
  rupee: "currency",
  rupees: "currency",
  exchange: "currency",
  currencies: "currency",
  curr: "currency",
  randomly: "random",
  randoms: "random",
  seconds: "second",
  minutes: "minute",
  hours: "hour",
  days: "day",
  weeks: "week",
  months: "month",
  month: "month",
  years: "year",
  year: "year",
  loans: "loan",
  mortgages: "mortgage",
  emi: "loan",
};

// Words that are units for pair detection. Two distinct unit words in one
// query trigger converter boosts (same-family pairs such as kg → lb included).
const UNIT_FAMILIES: Record<string, string> = {
  mm: "length",
  millimeter: "length",
  millimeters: "length",
  centimetre: "length",
  centimetres: "length",
  centimeter: "length",
  centimeters: "length",
  cm: "length",
  metre: "length",
  metres: "length",
  meter: "length",
  meters: "length",
  m: "length",
  kilometer: "length",
  kilometers: "length",
  kilometre: "length",
  kilometres: "length",
  km: "length",
  inch: "length",
  inches: "length",
  foot: "length",
  feet: "length",
  ft: "length",
  yard: "length",
  yards: "length",
  yd: "length",
  mile: "length",
  miles: "length",
  mi: "length",
  nautical: "length",
  gram: "mass",
  grams: "mass",
  g: "mass",
  kilogram: "mass",
  kilograms: "mass",
  kg: "mass",
  milligram: "mass",
  milligrams: "mass",
  mg: "mass",
  pound: "mass",
  pounds: "mass",
  lb: "mass",
  lbs: "mass",
  ounce: "mass",
  ounces: "mass",
  oz: "mass",
  ton: "mass",
  tonne: "mass",
  tonnes: "mass",
  stone: "mass",
  celsius: "temperature",
  centigrade: "temperature",
  fahrenheit: "temperature",
  kelvin: "temperature",
  liter: "volume",
  liters: "volume",
  litre: "volume",
  litres: "volume",
  ml: "volume",
  gallon: "volume",
  gallons: "volume",
  quart: "volume",
  quarts: "volume",
  pint: "volume",
  pints: "volume",
  cup: "cooking",
  cups: "cooking",
  tablespoon: "cooking",
  tablespoons: "cooking",
  tbsp: "cooking",
  teaspoon: "cooking",
  teaspoons: "cooking",
  tsp: "cooking",
  flour: "cooking",
  sugar: "cooking",
  butter: "cooking",
  acre: "area",
  acres: "area",
  hectare: "area",
  hectares: "area",
  perch: "area",
  perches: "area",
  sqft: "area",
  square: "area",
  binary: "digital",
  decimal: "digital",
  hexadecimal: "digital",
  hex: "digital",
  octal: "digital",
  base64: "digital",
  byte: "digital",
  bytes: "digital",
  kb: "digital",
  mb: "digital",
  gb: "digital",
  tb: "digital",
  kilobyte: "digital",
  kilobytes: "digital",
  megabyte: "digital",
  megabytes: "digital",
  gigabyte: "digital",
  gigabytes: "digital",
  terabyte: "digital",
  terabytes: "digital",
  kilobit: "digital",
  megabit: "digital",
  gigabit: "digital",
  mbit: "digital",
  kbit: "digital",
  gbit: "digital",
  bps: "digital",
  kbps: "digital",
  mbps: "digital",
  gbps: "digital",
  px: "design",
  pixels: "design",
  pixel: "design",
  rem: "design",
  em: "design",
  pt: "design",
  dpi: "design",
  ppi: "design",
  mpg: "fuel",
  mph: "speed",
  kmh: "speed",
  kph: "speed",
  psi: "pressure",
  bar: "pressure",
  pa: "pressure",
  kpa: "pressure",
  mpa: "pressure",
  watt: "power",
  watts: "power",
  kw: "power",
  hp: "power",
  joule: "energy",
  joules: "energy",
  calorie: "energy",
  calories: "energy",
  kcal: "energy",
  kwh: "energy",
  volt: "electricity",
  volts: "electricity",
  amp: "electricity",
  amps: "electricity",
  ampere: "electricity",
  ohm: "electricity",
  ohms: "electricity",
  farad: "electricity",
  hertz: "frequency",
  hz: "frequency",
  khz: "frequency",
  mhz: "frequency",
  ghz: "frequency",
  second: "time",
  minute: "time",
  hour: "time",
  day: "time",
  week: "time",
};

type IndexedText = {
  norm: string;
  tokens: Set<string>;
  rawTokens: Set<string>;
};

type IndexedTool<T extends SearchableTool> = {
  tool: T;
  name: IndexedText;
  aliases: IndexedText[];
  corpus: IndexedText;
  categoryName: string;
};

type IndexedCategory<T extends SearchableCategory> = {
  category: T;
  name: string;
  corpus: string;
  tokens: Set<string>;
  rawTokens: Set<string>;
};

type SearchIndex<T extends SearchableTool> = {
  entries: IndexedTool<T>[];
  vocabulary: string[];
};

const toolIndexCache = new WeakMap<
  readonly SearchableTool[],
  SearchIndex<SearchableTool>
>();
const categoryIndexCache = new WeakMap<
  readonly SearchableCategory[],
  IndexedCategory<SearchableCategory>[]
>();

function stripPlural(token: string) {
  if (token.length <= 3) return token;
  if (token.endsWith("ies")) return `${token.slice(0, -3)}y`;
  if (/(?:ses|xes|zes|ches|shes)$/.test(token)) return token.slice(0, -2);
  if (token.endsWith("s") && !/(?:ss|us|is)$/.test(token))
    return token.slice(0, -1);
  return token;
}

function canonicalWord(word: string) {
  const direct = WORD_CANON[word];
  if (direct) return direct;
  const singular = stripPlural(word);
  return WORD_CANON[singular] ?? singular;
}

function normalizeRawText(input: string) {
  return (
    input
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/['’]/g, "")
      .replace(/\bwi[\s-]*fi\b/g, "wifi")
      .replace(/\be[\s-]*mail\b/g, "email")
      .replace(/\bqr[\s-]*code\b/g, "qr code")
      .replace(/[^a-z0-9]+/g, " ")
      // Split only quantifier+storage units so "200KB" matches "200 kb" while
      // identifiers such as "mp4", "base64", "sha256" and "aes256" stay intact.
      .replace(/(\d+)\s*(kb|mb|gb|tb|kbit|mbit|gbit)\b/g, "$1 $2")
      .trim()
      .replace(/\s+/g, " ")
  );
}

export function normalizeSearchText(input: string) {
  const raw = normalizeRawText(input);
  if (!raw) return "";
  return raw.split(" ").map(canonicalWord).join(" ");
}

function rawTokenize(raw: string) {
  return Array.from(
    new Set(
      raw
        .split(" ")
        .filter(
          (word) =>
            word.length > 0 && !STOP_WORDS.has(word) && !/^\d+$/.test(word),
        ),
    ),
  );
}

function tokenizeNormalized(
  norm: string,
  options?: { keepStopWords?: boolean },
) {
  const tokens = norm
    .split(" ")
    .map((token) => canonicalWord(token))
    .filter(
      (token) =>
        token.length > 0 &&
        (options?.keepStopWords || !STOP_WORDS.has(token)) &&
        // Drop pure numbers: they describe quantities, not tools.
        !/^\d+$/.test(token),
    );
  return Array.from(new Set(tokens));
}

function indexText(value: string): IndexedText {
  const raw = normalizeRawText(value);
  const norm = normalizeSearchText(value);
  return {
    norm,
    tokens: new Set(tokenizeNormalized(norm, { keepStopWords: true })),
    rawTokens: new Set(rawTokenize(raw)),
  };
}

function unionTokens(parts: IndexedText[]) {
  const tokens = new Set<string>();
  const rawTokens = new Set<string>();
  for (const part of parts) {
    for (const token of part.tokens) tokens.add(token);
    for (const token of part.rawTokens) rawTokens.add(token);
  }
  return { tokens, rawTokens };
}

function getCategoryName(
  categories: readonly SearchableCategory[],
  id: string,
) {
  return normalizeSearchText(
    categories.find((category) => category.id === id)?.name ?? id,
  );
}

function buildToolIndex<T extends SearchableTool>(
  tools: readonly T[],
  categories: readonly SearchableCategory[],
): SearchIndex<T> {
  const entries = tools.map((tool) => {
    const categoryName = getCategoryName(categories, tool.category);
    const topicText = tool.topics.join(" ").replace(/[-_]/g, " ");
    const name = indexText(tool.name);
    const aliases = tool.aliases.map((alias) => indexText(alias));
    const parts = [
      name,
      ...aliases,
      indexText(tool.id.replace(/[-_]/g, " ")),
      indexText(tool.description),
      indexText(`${categoryName} ${topicText}`),
    ];
    const merged = unionTokens(parts);
    const corpus: IndexedText = {
      norm: parts.map((part) => part.norm).join(" "),
      tokens: merged.tokens,
      rawTokens: merged.rawTokens,
    };
    return { tool, name, aliases, corpus, categoryName };
  });
  const vocabulary = new Set<string>();
  for (const entry of entries)
    for (const token of entry.corpus.rawTokens)
      if (token.length >= 3 && !/^\d+$/.test(token)) vocabulary.add(token);
  return { entries, vocabulary: Array.from(vocabulary) };
}

function getToolIndex<T extends SearchableTool>(
  tools: readonly T[],
  categories: readonly SearchableCategory[],
): SearchIndex<T> {
  const cached = toolIndexCache.get(tools);
  if (cached) return cached as SearchIndex<T>;
  const built = buildToolIndex(tools, categories);
  toolIndexCache.set(tools, built as SearchIndex<SearchableTool>);
  return built;
}

function buildCategoryIndex<T extends SearchableCategory>(
  categories: readonly T[],
): IndexedCategory<T>[] {
  return categories.map((category) => {
    const name = normalizeSearchText(category.name);
    const value = [
      category.id,
      category.name,
      category.summary,
      category.description,
      ...category.subcategories.flatMap((item) => [item.id, item.name]),
    ].join(" ");
    const raw = normalizeRawText(value);
    const norm = normalizeSearchText(value);
    return {
      category,
      name,
      corpus: norm,
      tokens: new Set(tokenizeNormalized(norm, { keepStopWords: true })),
      rawTokens: new Set(rawTokenize(raw)),
    };
  });
}

function getCategoryIndex<T extends SearchableCategory>(
  categories: readonly T[],
): IndexedCategory<T>[] {
  const cached = categoryIndexCache.get(categories);
  if (cached) return cached as IndexedCategory<T>[];
  const built = buildCategoryIndex(categories);
  categoryIndexCache.set(
    categories,
    built as IndexedCategory<SearchableCategory>[],
  );
  return built;
}

/**
 * True when a and b are equal or within one edit (insertion, deletion,
 * substitution or adjacent transposition). Used for query typos only.
 */
export function withinOneEdit(a: string, b: string) {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1) return false;
  let i = 0;
  let j = 0;
  let edits = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i += 1;
      j += 1;
      continue;
    }
    // Adjacent transposition counts as one edit.
    if (
      edits === 0 &&
      i + 1 < a.length &&
      j + 1 < b.length &&
      a[i] === b[j + 1] &&
      a[i + 1] === b[j]
    ) {
      edits += 1;
      i += 2;
      j += 2;
      continue;
    }
    edits += 1;
    if (edits > 1) return false;
    if (a.length > b.length) i += 1;
    else if (b.length > a.length) j += 1;
    else {
      i += 1;
      j += 1;
    }
  }
  return edits + (a.length - i) + (b.length - j) <= 1;
}

type QueryContext = {
  raw: string;
  norm: string;
  tokens: string[];
  rawTokens: string[];
  unitFamilies: Set<string>;
  unitWords: string[];
  hasConversionWord: boolean;
};

function buildQueryContext(query: string): QueryContext {
  const raw = query.trim().toLowerCase().slice(0, 200);
  const rawNorm = normalizeRawText(raw);
  const norm = normalizeSearchText(raw);
  const tokens = tokenizeNormalized(norm);
  const rawWords = rawNorm.split(" ").filter(Boolean);
  const unitWords = Array.from(
    new Set(rawWords.map(canonicalWord).filter((word) => UNIT_FAMILIES[word])),
  );
  const unitFamilies = new Set<string>();
  for (const word of unitWords) {
    const family = UNIT_FAMILIES[word];
    if (family) unitFamilies.add(family);
  }
  const hasConversionWord = rawWords.some((word) =>
    ["convert", "conversion", "to", "as"].includes(word),
  );
  return {
    raw,
    norm,
    tokens,
    rawTokens: rawTokenize(rawNorm),
    unitFamilies,
    unitWords,
    hasConversionWord,
  };
}

function fuzzyCanonicalMatches(
  rawTokens: readonly string[],
  vocabulary: readonly string[],
) {
  const matches = new Map<string, Set<string>>();
  for (const token of rawTokens) {
    if (token.length < 3) continue;
    const queryCanonical = canonicalWord(token);
    const set = new Set<string>();
    for (const candidate of vocabulary) {
      if (Math.abs(candidate.length - token.length) > 1) continue;
      if (candidate === token) continue;
      if (!withinOneEdit(token, candidate)) continue;
      if (token.length <= 4) {
        const sortedToken = token.split("").sort().join("");
        const sortedCandidate = candidate.split("").sort().join("");
        if (sortedToken !== sortedCandidate) continue;
      }
      const candidateCanonical = canonicalWord(candidate);
      if (candidateCanonical === queryCanonical) continue;
      set.add(candidateCanonical);
    }
    if (set.size > 0) matches.set(queryCanonical, set);
  }
  return matches;
}

type IntentRule = {
  test: (context: QueryContext) => boolean;
  boosts: Record<string, number>;
};

const INTENT_RULES: IntentRule[] = [
  {
    test: (q) =>
      /\b(compress|reduce|shrink|make smaller)\b/.test(q.norm) &&
      /\bpdf\b/.test(q.norm) &&
      /\b\d+\s*(kb|mb|gb)\b/.test(q.norm),
    boosts: { pdf_compress_to_size: 40, pdf_compress: 8 },
  },
  {
    test: (q) =>
      /\b(compress|reduce|shrink|make smaller)\b/.test(q.norm) &&
      /\b(image|jpg|png|webp|photo|picture)\b/.test(q.norm) &&
      /\b\d+\s*(kb|mb|gb)\b/.test(q.norm),
    boosts: { image_compress_to_size: 46, image_compressor: 8 },
  },
  {
    test: (q) =>
      /\b(monthly|payment|installment|instalment|amorti[sz]ation)\b/.test(
        q.norm,
      ) &&
      /\bloan\b/.test(q.norm) &&
      !/\b(mortgage|auto|car|student|business|personal)\b/.test(q.norm),
    boosts: {
      universal_loan: 34,
      personal_loan: 26,
      loan_amortization: 16,
      loan_interest: 8,
    },
  },
  {
    test: (q) =>
      /\b(mortgage|home loan)\b/.test(q.norm) &&
      /\b(payment|monthly|calculator|calculate|cost)\b/.test(q.norm),
    boosts: { mortgage_calculator: 34, mortgage_overpayment: 10 },
  },
  {
    test: (q) =>
      /\b(auto|car|vehicle)\b/.test(q.norm) && /\bloan\b/.test(q.norm),
    boosts: { auto_loan: 34 },
  },
  {
    test: (q) =>
      /\b(student|education)\b/.test(q.norm) && /\bloan\b/.test(q.norm),
    boosts: { student_loan: 34 },
  },
  {
    test: (q) => /\bpersonal\b/.test(q.norm) && /\bloan\b/.test(q.norm),
    boosts: { personal_loan: 34 },
  },
  {
    test: (q) => q.tokens.includes("convert") && q.tokens.includes("currency"),
    boosts: { currency_converter: 28, convert_units: 4 },
  },
  {
    test: (q) =>
      /\b(remove|delete|erase|cut out)\b/.test(q.norm) &&
      /\b(background|bg)\b/.test(q.norm),
    boosts: { image_remove_background: 34 },
  },
  {
    test: (q) =>
      /\bwifi\b/.test(q.norm) && /\b(qr|barcode|code)\b/.test(q.norm),
    boosts: { generator_codes: 38, qr_generator: 16 },
  },
  {
    test: (q) => /\bheic\b/.test(q.norm) && /\bjpg\b/.test(q.norm),
    boosts: { heic_to_jpg: 34, image_converter: 6 },
  },
  {
    test: (q) => /\bheic\b/.test(q.norm) && /\bpng\b/.test(q.norm),
    boosts: { heic_to_png: 34, image_converter: 6 },
  },
  {
    test: (q) => /\bjpg\b/.test(q.norm) && /\bpng\b/.test(q.norm),
    boosts: { jpg_to_png: 24, png_to_jpg: 12, image_converter: 8 },
  },
  {
    test: (q) => /\bpdf\b/.test(q.norm) && /\b(word|docx)\b/.test(q.norm),
    boosts: { pdf_to_word: 26 },
  },
  {
    test: (q) =>
      /\bpdf\b/.test(q.norm) && /\b(excel|xlsx|spreadsheet)\b/.test(q.norm),
    boosts: { pdf_to_excel: 26 },
  },
  {
    test: (q) =>
      /\bpdf\b/.test(q.norm) && /\b(powerpoint|pptx|slides)\b/.test(q.norm),
    boosts: { pdf_to_powerpoint: 26 },
  },
  {
    test: (q) => /\bpdf\b/.test(q.norm) && /\bjpg\b/.test(q.norm),
    boosts: { pdf_to_jpg: 26 },
  },
  {
    test: (q) => /\bpdf\b/.test(q.norm) && /\bpng\b/.test(q.norm),
    boosts: { pdf_to_png: 26 },
  },
  {
    test: (q) => /\bpdf\b/.test(q.norm) && /\bmerge\b/.test(q.norm),
    boosts: { pdf_merge: 22 },
  },
  {
    test: (q) => /\bpdf\b/.test(q.norm) && /\bsplit\b/.test(q.norm),
    boosts: { pdf_split: 22 },
  },
  {
    test: (q) =>
      /\bbinary\b/.test(q.norm) && /\b(decimal|denary)\b/.test(q.norm),
    boosts: { digital_converter: 34, convert_units: 12 },
  },
  {
    test: (q) =>
      /\b(binary|decimal|hex|hexadecimal|octal|base64)\b/.test(q.norm) &&
      /\b(convert|to)\b/.test(q.norm),
    boosts: { digital_converter: 20 },
  },
  {
    test: (q) =>
      /\b(monthly|recurring|sip)\b/.test(q.norm) &&
      /\b(investment|invest|savings)\b/.test(q.norm),
    boosts: { investment_growth: 26, regular_investment_contribution: 24 },
  },
];

function detectUnitPairBoosts(q: QueryContext): Record<string, number> {
  const boosts: Record<string, number> = {};
  if (q.unitWords.length < 2) return boosts;
  const has = (family: string) => q.unitFamilies.has(family);
  if (
    has("length") ||
    has("mass") ||
    has("temperature") ||
    has("area") ||
    has("volume") ||
    has("speed") ||
    has("pressure") ||
    has("power") ||
    has("energy") ||
    has("frequency") ||
    has("electricity") ||
    has("fuel") ||
    has("time")
  ) {
    boosts.unit_converter = 60;
    boosts.convert_units = 54;
  }
  if (has("cooking")) boosts.cooking_converter = 58;
  if (has("digital")) boosts.digital_converter = 58;
  if (has("design")) boosts.design_converter = 54;
  return boosts;
}

function scoreTextMatch(
  entry: { name: IndexedText; aliases: IndexedText[]; corpus: IndexedText },
  q: QueryContext,
  fuzzyMatches: Map<string, Set<string>>,
) {
  const norm = q.norm;
  let score = 0;

  if (!norm) return { score: 1 };

  const isPhrase = (text: string, target: string) =>
    text === target ||
    text.startsWith(`${target} `) ||
    text.endsWith(` ${target}`) ||
    text.includes(` ${target} `);

  if (entry.name.norm === norm) score = Math.max(score, 130);
  else if (entry.name.norm.startsWith(`${norm} `)) score = Math.max(score, 96);
  else if (
    norm.startsWith(`${entry.name.norm} `) &&
    entry.name.norm.length >= 4
  )
    score = Math.max(score, 90);
  else if (entry.name.norm.includes(norm)) score = Math.max(score, 84);

  for (const alias of entry.aliases) {
    if (!alias.norm) continue;
    if (alias.norm === norm) score = Math.max(score, 122);
    else if (
      alias.norm.startsWith(`${norm} `) ||
      norm.startsWith(`${alias.norm} `)
    )
      score = Math.max(score, 98);
    else if (isPhrase(alias.norm, norm) && norm.length >= 4)
      score = Math.max(score, 92);
    else if (alias.norm.includes(norm) && norm.length >= 4)
      score = Math.max(score, 78);
  }

  if (entry.corpus.norm.includes(norm) && norm.length >= 4) {
    score = Math.max(score, 58);
  }

  if (q.tokens.length > 0) {
    let exactMatches = 0;
    let fuzzyMatchesCount = 0;
    let nameMatches = 0;
    for (const token of q.tokens) {
      if (entry.corpus.tokens.has(token)) {
        exactMatches += 1;
        continue;
      }
      let prefixMatch = false;
      if (token.length >= 4) {
        for (const candidate of entry.corpus.tokens) {
          if (candidate.startsWith(token)) {
            prefixMatch = true;
            break;
          }
        }
      }
      if (prefixMatch) {
        exactMatches += 0.8;
        continue;
      }
      if (token.length >= 3) {
        const fuzzySet = fuzzyMatches.get(token);
        if (fuzzySet) {
          for (const candidate of entry.corpus.tokens) {
            if (fuzzySet.has(candidate)) {
              fuzzyMatchesCount += 1;
              break;
            }
          }
        }
      }
    }
    for (const token of q.tokens) {
      if (entry.name.tokens.has(token)) nameMatches += 1;
      else if (token.length >= 3) {
        const fuzzySet = fuzzyMatches.get(token);
        for (const candidate of entry.name.tokens) {
          if (
            candidate.startsWith(token) &&
            Math.min(token.length, candidate.length) >= 3
          ) {
            nameMatches += 0.75;
            break;
          }
          if (fuzzySet?.has(candidate)) {
            nameMatches += 0.5;
            break;
          }
        }
      }
    }
    const total = exactMatches + fuzzyMatchesCount;
    const ratio = total / q.tokens.length;
    const nameCoverage = nameMatches / q.tokens.length;
    const allMatched = total >= q.tokens.length - 1e-9;
    if (allMatched) {
      score = Math.max(score, 40 + ratio * 12 + nameCoverage * 22);
    } else if (total >= 2 && total >= q.tokens.length * 0.6) {
      score = Math.max(score, 14 + ratio * 22 + nameCoverage * 12);
    } else if (q.tokens.length === 1 && fuzzyMatchesCount === 1) {
      score = Math.max(score, 26);
    } else if (total >= 2 && total >= q.tokens.length * 0.5) {
      score = Math.max(score, 10 + ratio * 16);
    }
    if (fuzzyMatchesCount > 0 && exactMatches === 0 && score < 24) score = 24;
    if (q.tokens.length === 1 && fuzzyMatchesCount > 0) {
      score += Math.max(0, 4 - entry.name.tokens.size) * 4;
    }
  }

  return { score };
}

function matchCategory(
  entry: IndexedCategory<SearchableCategory>,
  q: QueryContext,
  fuzzyMatches: Map<string, Set<string>>,
) {
  const norm = q.norm;
  if (!norm) return entry.category.published ? 1 : 0;
  const name = entry.name;
  let score = 0;
  if (name === norm) score = 100;
  else if (name.startsWith(`${norm} `)) score = 85;
  else if (entry.corpus.includes(norm)) score = 55;
  if (score === 0 && q.tokens.length > 0) {
    let matched = 0;
    for (const token of q.tokens) {
      if (entry.tokens.has(token)) {
        matched += 1;
        continue;
      }
      let found = false;
      const fuzzySet = fuzzyMatches.get(token);
      for (const candidate of entry.tokens) {
        if (token.length >= 3 && candidate.startsWith(token)) {
          found = true;
          break;
        }
        if (fuzzySet?.has(candidate)) {
          found = true;
          break;
        }
      }
      if (found) matched += 1;
    }
    if (matched >= q.tokens.length)
      score = 45 + (matched / q.tokens.length) * 15;
    else if (matched >= 2 && matched >= q.tokens.length * 0.6) score = 20;
  }
  if (score === 0) {
    for (const raw of q.rawTokens) {
      if (raw.length < 4) continue;
      for (const candidate of entry.rawTokens) {
        if (candidate.length >= 4 && withinOneEdit(raw, candidate)) {
          score = 28;
          break;
        }
      }
      if (score) break;
    }
  }
  return score;
}

export function searchToolList<T extends SearchableTool>(
  tools: readonly T[],
  categories: readonly SearchableCategory[],
  query: string,
  platform?: string,
  includeUnpublished = false,
): T[] {
  const q = buildQueryContext(query);
  const index = getToolIndex(tools, categories);
  const publishedCategories = new Set(
    categories
      .filter((category) => category.published)
      .map((category) => category.id),
  );
  const fuzzyMatches = fuzzyCanonicalMatches(q.rawTokens, index.vocabulary);
  const boosts: Record<string, number> = { ...detectUnitPairBoosts(q) };
  for (const rule of INTENT_RULES) {
    if (!rule.test(q)) continue;
    for (const [id, bonus] of Object.entries(rule.boosts)) {
      boosts[id] = (boosts[id] ?? 0) + bonus;
    }
  }
  const hasCategory = (id: string) =>
    categories.some((category) => category.id === id);
  const isPublished = (tool: T) =>
    includeUnpublished ||
    ((tool.status === undefined || tool.status === "published") &&
      (!hasCategory(tool.category) || publishedCategories.has(tool.category)));

  return index.entries
    .filter(
      (entry) =>
        (!platform || entry.tool.platforms.includes(platform)) &&
        isPublished(entry.tool),
    )
    .map((entry) => {
      const { score } = scoreTextMatch(entry, q, fuzzyMatches);
      return { tool: entry.tool, score: score + (boosts[entry.tool.id] ?? 0) };
    })
    .filter((item) => item.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.tool.name.localeCompare(b.tool.name) ||
        a.tool.id.localeCompare(b.tool.id),
    )
    .map((item) => item.tool);
}

export function searchCategoryList<T extends SearchableCategory>(
  categories: readonly T[],
  query: string,
  includeUnpublished = false,
): T[] {
  const q = buildQueryContext(query);
  const index = getCategoryIndex(categories);
  const vocabulary = new Set<string>();
  for (const entry of index)
    for (const token of entry.rawTokens) vocabulary.add(token);
  const fuzzyMatches = fuzzyCanonicalMatches(
    q.rawTokens,
    Array.from(vocabulary),
  );
  return index
    .filter((entry) => includeUnpublished || entry.category.published)
    .map((entry) => ({
      category: entry.category,
      score: matchCategory(
        entry as IndexedCategory<SearchableCategory>,
        q,
        fuzzyMatches,
      ),
    }))
    .filter((entry) => entry.score > 0)
    .sort(
      (a, b) =>
        b.score - a.score ||
        a.category.order - b.category.order ||
        a.category.id.localeCompare(b.category.id),
    )
    .map((entry) => entry.category);
}
