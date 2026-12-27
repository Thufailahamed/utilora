import type { RegisteredTool } from "./index.ts";

/**
 * Tools people use one after the other, by `category/slug`. These come first
 * under "Related tools"; the rest is found by topic and by shared words.
 */
export const USED_TOGETHER: Readonly<Record<string, readonly string[]>> = {
  "pdf/merge": [
    "pdf/split",
    "pdf/compress",
    "pdf/organize",
    "pdf/jpg-to-pdf",
    "pdf/add-page-numbers",
  ],
  "pdf/split": [
    "pdf/merge",
    "pdf/extract-pages",
    "pdf/delete-pages",
    "pdf/compress",
  ],
  "pdf/compress": [
    "pdf/compress-to-size",
    "pdf/merge",
    "pdf/split",
    "image/compress",
  ],
  "pdf/compress-to-size": [
    "pdf/compress",
    "pdf/merge",
    "pdf/split",
    "image/compress-to-size",
  ],
  "pdf/jpg-to-pdf": [
    "pdf/images-to-pdf",
    "pdf/merge",
    "pdf/to-jpg",
    "pdf/compress",
    "image/heic-to-jpg",
  ],
  "pdf/images-to-pdf": [
    "pdf/jpg-to-pdf",
    "pdf/png-to-pdf",
    "pdf/merge",
    "pdf/compress",
  ],
  "pdf/to-jpg": [
    "pdf/to-png",
    "pdf/jpg-to-pdf",
    "pdf/extract-images",
    "image/compress-jpg",
  ],
  "pdf/to-word": [
    "pdf/to-text",
    "pdf/to-excel",
    "pdf/ocr",
    "pdf/edit",
    "files/docx-to-txt",
  ],
  "pdf/to-excel": [
    "pdf/to-word",
    "pdf/to-text",
    "pdf/ocr",
    "files/xlsx-to-csv",
  ],
  "pdf/to-text": ["pdf/to-word", "pdf/ocr", "image/ocr", "text/word-counter"],
  "pdf/ocr": ["pdf/to-word", "pdf/to-text", "image/ocr", "pdf/compress"],
  "pdf/edit": ["pdf/annotate", "pdf/sign", "pdf/fill-forms", "pdf/merge"],
  "pdf/sign": ["pdf/fill-forms", "pdf/edit", "pdf/protect", "pdf/merge"],
  "pdf/fill-forms": ["pdf/sign", "pdf/edit", "pdf/flatten", "pdf/compress"],
  "pdf/protect": ["pdf/unlock", "pdf/redact", "pdf/sign", "pdf/add-watermark"],
  "pdf/unlock": ["pdf/protect", "pdf/merge", "pdf/edit", "pdf/compress"],
  "image/compress": [
    "image/compress-to-size",
    "image/resize",
    "image/convert",
    "image/compress-jpg",
    "pdf/compress",
  ],
  "image/compress-jpg": [
    "image/compress-to-size",
    "image/compress-png",
    "image/resize",
    "image/jpg-to-webp",
  ],
  "image/compress-to-size": [
    "image/compress",
    "image/compress-jpg",
    "image/resize",
    "pdf/compress-to-size",
  ],
  "image/resize": [
    "image/compress",
    "image/crop",
    "image/social-media-resizer",
    "image/upscale",
    "image/bulk-resize",
  ],
  "image/crop": [
    "image/resize",
    "image/circle-crop",
    "image/aspect-ratio",
    "image/rotate",
  ],
  "image/convert": [
    "image/heic-to-jpg",
    "image/png-to-jpg",
    "image/webp-to-jpg",
    "image/jpg-to-png",
    "image/compress",
  ],
  "image/heic-to-jpg": [
    "image/heic-to-png",
    "image/compress-jpg",
    "pdf/jpg-to-pdf",
    "image/resize",
  ],
  "image/jpg-to-png": [
    "image/png-to-jpg",
    "image/remove-background",
    "image/make-transparent",
    "image/jpg-to-webp",
  ],
  "image/png-to-jpg": [
    "image/jpg-to-png",
    "image/compress-jpg",
    "image/png-to-webp",
    "pdf/png-to-pdf",
  ],
  "image/webp-to-jpg": [
    "image/webp-to-png",
    "image/jpg-to-webp",
    "image/compress-jpg",
    "image/convert",
  ],
  "image/remove-background": [
    "image/change-background",
    "image/make-transparent",
    "image/remove-object",
    "image/profile-picture",
  ],
  "image/make-transparent": [
    "image/remove-background",
    "image/change-background",
    "image/jpg-to-png",
  ],
  "image/upscale": [
    "image/sharpen",
    "image/noise-reduction",
    "image/resize",
    "image/auto-enhance",
  ],
  "image/ocr": ["pdf/ocr", "pdf/to-text", "text/word-counter", "image/convert"],
  "image/passport-photo": [
    "image/change-background",
    "image/crop",
    "image/compress-to-size",
    "image/physical-size",
  ],
  "image/metadata": ["image/remove-metadata", "image/dpi", "files/info"],
  "image/remove-metadata": [
    "image/metadata",
    "image/blur-face",
    "image/compress",
  ],
  "text/word-counter": [
    "text/character-counter",
    "text/reading-time",
    "text/case-converter",
    "text/readability",
  ],
  "text/character-counter": [
    "text/word-counter",
    "text/sentence-counter",
    "text/case-converter",
    "text/line-counter",
  ],
  "text/case-converter": [
    "text/uppercase",
    "text/lowercase",
    "text/title-case",
    "text/sentence-case",
  ],
  "text/text-diff": [
    "text/similarity",
    "pdf/compare",
    "text/remove-duplicate-lines",
    "text/sort-lines",
  ],
  "text/remove-duplicate-lines": [
    "text/sort-lines",
    "text/remove-empty-lines",
    "text/unique-words",
    "text/text-diff",
  ],
  "files/extract-zip": [
    "files/zip-creator",
    "files/zip-inspector",
    "files/targz-extract",
    "files/gzip-decompress",
  ],
  "files/zip-creator": [
    "files/extract-zip",
    "files/zip-inspector",
    "files/targz-create",
    "pdf/compress",
  ],
  "files/csv-to-json": [
    "files/json-to-csv",
    "files/csv-to-xlsx",
    "files/csv-inspector",
    "developer/json-formatter",
  ],
  "files/xlsx-to-csv": [
    "files/csv-to-xlsx",
    "files/csv-to-json",
    "files/csv-inspector",
    "pdf/to-excel",
  ],
  "files/checksum": [
    "files/verify-checksum",
    "developer/sha256",
    "files/compare",
    "files/find-duplicates",
  ],
  "developer/json-formatter": [
    "developer/json",
    "files/json-to-csv",
    "files/csv-to-json",
    "developer/code",
  ],
  "developer/json": [
    "developer/json-formatter",
    "files/json-to-csv",
    "generators/mock-data",
    "developer/code",
  ],
  "developer/base64": [
    "developer/encoding",
    "developer/url-encoder",
    "image/image-to-base64",
    "files/to-base64",
  ],
  "developer/url-encoder": [
    "developer/encoding",
    "developer/base64",
    "text/slug",
    "developer/api",
  ],
  "developer/sha256": [
    "files/checksum",
    "developer/crypto",
    "files/verify-checksum",
    "generators/random",
  ],
  "developer/encoding": [
    "developer/base64",
    "developer/url-encoder",
    "text/to-binary",
    "text/unicode-normalizer",
  ],
  "developer/crypto": [
    "developer/sha256",
    "generators/random",
    "files/checksum",
    "generators/uuid",
  ],
  "developer/code": [
    "developer/json-formatter",
    "developer/web",
    "developer/debugging",
    "text/text-diff",
  ],
  "developer/web": [
    "generators/design",
    "developer/code",
    "image/favicon-generator",
    "converters/design",
  ],
  "developer/api": [
    "developer/json-formatter",
    "developer/url-encoder",
    "generators/mock-data",
    "developer/base64",
  ],
  "developer/database": [
    "generators/mock-data",
    "files/csv-to-json",
    "developer/json",
    "developer/code",
  ],
  "developer/debugging": [
    "text/regex-replace",
    "text/text-diff",
    "developer/json-formatter",
    "developer/code",
  ],
  "developer/devops": [
    "developer/json",
    "developer/code",
    "developer/crypto",
    "generators/random",
  ],
  "generators/qr-code": [
    "generators/codes",
    "image/png-to-jpg",
    "generators/design",
    "text/slug",
  ],
  "generators/codes": [
    "generators/qr-code",
    "generators/documents",
    "generators/design",
    "image/resize",
  ],
  "generators/random": [
    "generators/uuid",
    "developer/crypto",
    "developer/sha256",
    "generators/naming",
  ],
  "generators/uuid": [
    "generators/random",
    "generators/mock-data",
    "developer/sha256",
    "developer/json-formatter",
  ],
  "generators/documents": [
    "pdf/sign",
    "pdf/merge",
    "finance/vat",
    "generators/codes",
  ],
  "generators/design": [
    "image/color-palette",
    "developer/web",
    "image/favicon-generator",
    "generators/codes",
  ],
  "generators/naming": [
    "text/lorem-ipsum",
    "text/slug",
    "generators/random",
    "generators/mock-data",
  ],
  "generators/mock-data": [
    "developer/json",
    "developer/database",
    "files/json-to-csv",
    "generators/uuid",
  ],
  "generators/education": [
    "calculators/percentage",
    "generators/everyday",
    "calculators/fractions",
    "daily/countdown-timer",
  ],
  "generators/everyday": [
    "daily/secret-santa-assignment-tool",
    "daily/random-activity-picker",
    "generators/naming",
    "daily/choice-comparison-tool",
  ],
  "audio/audio-trimmer": [
    "audio/audio-cutter",
    "audio/audio-fade",
    "audio/audio-merger",
    "audio/audio-volume-booster",
  ],
  "audio/audio-merger": [
    "audio/audio-trimmer",
    "audio/audio-fade",
    "audio/audio-normalizer",
    "audio/audio-splitter",
  ],
  "audio/universal-audio-converter": [
    "audio/audio-file-size-compressor",
    "audio/audio-trimmer",
    "audio/stereo-to-mono",
    "audio/audio-metadata-inspector",
  ],
  "video/gif-optimizer": [
    "image/compress-gif",
    "video/gif-inspector",
    "video/video-to-gif-planner",
  ],
  "image/compress-gif": [
    "video/gif-optimizer",
    "video/gif-inspector",
    "image/compress",
    "image/compress-png",
  ],
  "calculators/eigenvalue": [
    "calculators/eigenvector",
    "calculators/matrix-determinant",
    "calculators/matrix-trace",
  ],
  "calculators/percentage": [
    "calculators/percentage-increase",
    "calculators/percentage-decrease",
    "calculators/reverse-percentage",
    "finance/discount",
    "finance/tip",
  ],
  "calculators/age": [
    "calculators/days-between-dates",
    "calculators/date-difference",
    "daily/birthday-tracker",
    "calculators/leap-year",
  ],
  "finance/mortgage": [
    "finance/mortgage-affordability",
    "finance/loan-amortization",
    "finance/mortgage-overpayment",
    "finance/rent-vs-buy",
    "finance/mortgage-refinance",
  ],
  "finance/emi": [
    "finance/universal-loan",
    "finance/loan-amortization",
    "finance/personal-loan",
    "finance/loan-interest",
  ],
  "finance/compound-interest": [
    "finance/simple-interest",
    "finance/savings-growth",
    "finance/investment-growth",
    "finance/rule-of-72",
  ],
  "finance/salary": [
    "finance/hourly-to-annual-salary",
    "finance/annual-to-hourly-salary",
    "finance/gross-to-net-salary",
    "finance/overtime-pay",
  ],
  "converters/length": [
    "converters/convert",
    "converters/cooking",
    "converters/construction",
    "converters/multiple",
  ],
  "converters/currency": [
    "converters/convert",
    "finance/vat",
    "daily/travel-budget-planner",
    "finance/sales-tax",
  ],
  "converters/cooking": [
    "daily/recipe-serving-adjuster",
    "converters/length",
    "daily/ingredient-substitution-reference",
    "daily/kitchen-timer",
  ],
  "daily/pomodoro-timer": [
    "daily/countdown-timer",
    "daily/focus-session-tracker",
    "daily/to-do-list",
    "daily/time-blocking-planner",
  ],
};

const COMMON = new Set(
  "a an and as at by for from in into of on or the to with your you it its is are each per one two calculator converter tool online file files image text pdf audio video".split(
    " ",
  ),
);
const words = (text: string) =>
  new Set(
    (text.toLowerCase().match(/[a-z0-9]{2,}/g) ?? []).filter(
      (word) => !COMMON.has(word),
    ),
  );

type Entry = { name: Set<string>; about: Set<string> };
type Index = {
  entries: Map<string, Entry>;
  weight: Map<string, number>;
  byRoute: Map<string, RegisteredTool>;
};
const indexes = new WeakMap<readonly RegisteredTool[], Index>();

function indexOf(registry: readonly RegisteredTool[]): Index {
  const known = indexes.get(registry);
  if (known) return known;
  const entries = new Map<string, Entry>();
  const count = new Map<string, number>();
  for (const tool of registry) {
    const entry = { name: words(tool.name), about: words(tool.description) };
    entries.set(tool.id, entry);
    for (const word of new Set([...entry.name, ...entry.about]))
      count.set(word, (count.get(word) ?? 0) + 1);
  }
  const index = {
    entries,
    // A word that few tools share says more about them.
    weight: new Map(
      [...count].map(([word, n]) => [word, Math.log(registry.length / n)]),
    ),
    byRoute: new Map(
      registry.map((tool) => [`${tool.category}/${tool.slug}`, tool]),
    ),
  };
  indexes.set(registry, index);
  return index;
}

/** The closest tools: chosen by hand first, then by topic and shared words. */
export function rankRelatedTools(
  registry: readonly RegisteredTool[],
  tool: RegisteredTool,
  limit: number,
): RegisteredTool[] {
  const { entries, weight, byRoute } = indexOf(registry);
  const chosen = [
    ...(tool.related ?? []).map((id) =>
      registry.find((candidate) => candidate.id === id),
    ),
    ...(USED_TOGETHER[`${tool.category}/${tool.slug}`] ?? []).map((route) =>
      byRoute.get(route),
    ),
  ].filter((item): item is RegisteredTool => item !== undefined);
  const own = entries.get(tool.id) ?? {
    name: words(tool.name),
    about: words(tool.description),
  };
  const shared = (a: Set<string>, b: Set<string>) => {
    let sum = 0;
    for (const word of a) if (b.has(word)) sum += weight.get(word) ?? 0;
    return sum;
  };
  const scored = registry
    .filter((candidate) => candidate.id !== tool.id)
    .map((candidate) => {
      const other = entries.get(candidate.id)!;
      const topics = candidate.topics.filter((topic) =>
        tool.topics.includes(topic),
      ).length;
      const score =
        (candidate.category === tool.category ? 6 : 0) +
        topics * 3 +
        shared(own.name, other.name) * 2 +
        shared(own.about, other.about) * 0.5;
      return { candidate, score };
    })
    // Stable sort: equal scores keep the order of the registry.
    .sort((a, b) => b.score - a.score)
    .map(({ candidate }) => candidate);
  return [...new Set([...chosen, ...scored])]
    .filter((item) => item.id !== tool.id)
    .slice(0, limit);
}
