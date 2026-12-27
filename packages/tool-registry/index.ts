// eslint-disable-next-line @typescript-eslint/triple-slash-reference -- Include ambient declarations for the browser-specific QR entry point.
/// <reference path="./qrcode-browser.d.ts" />
import { z } from "./zod-setup.ts";
import { searchCategoryList, searchToolList } from "./search.ts";

import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";
import {
  categories,
  categoryGroups,
  productCategories,
  isProductCategory,
  type CategoryDefinition,
  type CategoryId,
  type CategoryPresentation,
} from "./categories.ts";
import {
  editorialCollections,
  featuredCollections,
  type EditorialCollection,
} from "./collections.ts";
import { exampleOutputs } from "./examples.ts";
import { rankRelatedTools } from "./related.ts";
import { createPdfTools } from "./pdf-tools.ts";
import { createImageTools } from "./image-tools/index.ts";
import { createMediaTools } from "./media-tools/index.ts";
import {
  examplePdfBytes,
  examplePngBytes,
  exampleWavBytes,
  exampleZipBytes,
} from "./fixtures.ts";
export {
  categories,
  categoryGroups,
  productCategories,
  isProductCategory,
  editorialCollections,
  featuredCollections,
};
export type {
  CategoryDefinition,
  CategoryGroupId,
  CategoryId,
} from "./categories.ts";
export type { EditorialCollection };
export type Platform =
  | "web"
  | "ios"
  | "android"
  | "api"
  | "remote-mcp"
  | "local-mcp"
  | "cli"
  | "sdk";
export type Environment = "browser" | "native" | "node" | "worker";
export type Field = {
  key: string;
  label: string;
  kind: "text" | "number" | "select" | "file" | "boolean";
  options?: readonly string[];
};
const platforms: Platform[] = [
  "web",
  "ios",
  "android",
  "api",
  "remote-mcp",
  "local-mcp",
  "cli",
  "sdk",
];
const environments: Environment[] = ["browser", "native", "node", "worker"];
const MAX_INLINE_FILE_BYTES = 4_000_000;
const MAX_LOCAL_FILE_BYTES = 16 * 1024 * 1024;
const webFirstPlatforms: Platform[] = [
  "web",
  "api",
  "remote-mcp",
  "local-mcp",
  "cli",
  "sdk",
];
const processingEnvironments: Environment[] = ["browser", "node", "worker"];
const text = z.string().max(250_000);
const finite = z.number().finite();
const bytes = z.array(z.number().int().min(0).max(255)).max(1_000_000);
const outputText = z.object({ result: z.string() });
export interface StoredFileHandle {
  fileId: string;
  name: string;
  mime: string;
  size: number;
  format?: string;
}
export interface ExecutionFiles {
  readFile?(fileId: string): Promise<Uint8Array>;
  writeFile?(
    bytes: Uint8Array,
    meta: { name: string; mime?: string },
  ): Promise<StoredFileHandle>;
  /** When true, tools should emit fileId references instead of byte arrays. */
  preferReferences?: boolean;
}
export interface ExecutionContext {
  randomUUID(): string;
  signal: AbortSignal;
  progress(value: number): void;
  environment?: Environment;
  files?: ExecutionFiles;
}
export interface ProcessingHints {
  engine?: string;
  workerCompatible?: boolean;
  wasm?: boolean;
  wasmThreads?: boolean;
  localOnly?: boolean;
  progress?: boolean;
  batch?: boolean;
  complexity?: "light" | "medium" | "heavy";
  maxFileBytes?: number;
  fileInput?: boolean;
  requiresFileStorage?: boolean;
  notes?: string[];
}
export interface ToolDefinition<
  I extends z.ZodType = z.ZodType,
  O extends z.ZodType = z.ZodType,
> {
  id: string;
  name: string;
  slug: string;
  category: CategoryId;
  description: string;
  input: I;
  output: O;
  example: z.input<I>;
  fields: Field[];
  execute(
    input: z.output<I>,
    ctx: ExecutionContext,
  ): z.output<O> | Promise<z.output<O>>;
  version: string;
  agentDescription: string;
  aliases: string[];
  icon: string;
  localizationKey: string;
  related: string[];
  topics: string[];
  platforms: Platform[];
  environments: Environment[];
  timeoutMs: number;
  maxInputBytes: number;
  maxOutputBytes: number;
  status: "published";
  sideEffects: "pure" | "read-only";
  credits: number;
  ads: boolean;
  workflow: boolean;
  seo: { title: string; description: string };
  processing?: ProcessingHints;
}
function define<
  const Id extends string,
  I extends z.ZodType,
  O extends z.ZodType,
>(
  tool: Omit<
    ToolDefinition<I, O>,
    | "version"
    | "agentDescription"
    | "aliases"
    | "icon"
    | "localizationKey"
    | "related"
    | "topics"
    | "platforms"
    | "environments"
    | "timeoutMs"
    | "maxInputBytes"
    | "maxOutputBytes"
    | "status"
    | "sideEffects"
    | "credits"
    | "ads"
    | "workflow"
    | "seo"
  > &
    Partial<
      Pick<
        ToolDefinition<I, O>,
        | "platforms"
        | "environments"
        | "sideEffects"
        | "topics"
        | "related"
        | "timeoutMs"
        | "maxInputBytes"
        | "maxOutputBytes"
        | "processing"
      >
    > & { id: Id },
): ToolDefinition<I, O> & { id: Id } {
  return {
    ...tool,
    version: "1.0.0",
    agentDescription: tool.description,
    aliases: [
      ...new Set([
        tool.slug.replaceAll("-", " "),
        ...(searchAliases[tool.id] ?? []),
      ]),
    ],
    icon: tool.category,
    localizationKey: `tool.${tool.id}`,
    related: tool.related ?? [],
    topics: tool.topics ?? [],
    platforms: tool.platforms ?? platforms,
    environments: tool.environments ?? environments,
    timeoutMs: tool.timeoutMs ?? 5000,
    maxInputBytes: tool.maxInputBytes ?? 4_000_000,
    maxOutputBytes: tool.maxOutputBytes ?? 4_000_000,
    status: "published",
    sideEffects: tool.sideEffects ?? "pure",
    credits: 1,
    ads: true,
    workflow: true,
    seo: { title: `${tool.name} | Utilora`, description: tool.description },
    ...(tool.processing ? { processing: tool.processing } : {}),
  };
}
const searchAliases: Record<string, string[]> = {
  percentage_calculator: [
    "percent",
    "percent change",
    "percent difference",
    "discount",
    "tip",
    "percentage increase",
  ],
  unit_converter: [
    "length converter",
    "weight converter",
    "temperature converter",
    "km to miles",
    "kg to pounds",
    "celsius to fahrenheit",
  ],
  word_counter: ["word count", "character count", "reading time", "essay"],
  json_formatter: [
    "json validator",
    "json beautifier",
    "pretty print json",
    "minify json",
  ],
  qr_generator: ["qr code", "qr maker", "qr code maker", "barcode"],
  image_inspector: [
    "image dimensions",
    "image metadata",
    "image size",
    "aspect ratio",
    "photo inspector",
  ],
  sha256_checksum: ["sha256", "sha 256", "hash", "checksum", "digest"],
  uuid_generator: ["guid", "uuid v4", "guid generator"],
  base64_converter: ["base64 encode", "base64 decode", "base64"],
  url_converter: ["url encode", "url decode", "percent encoding"],
  csv_inspector: ["csv columns", "csv rows", "csv", "comma separated"],
  text_diff: ["diff", "compare text", "text compare", "text difference"],
  pdf_inspector: [
    "pdf info",
    "pdf metadata",
    "pdf pages",
    "pdf details",
    "pdf inspector",
  ],
  pdf_page_previewer: ["preview pdf", "pdf viewer", "pdf pages preview"],
  pdf_page_extractor: [
    "split pdf",
    "extract pdf pages",
    "pdf page extractor",
    "extract pages",
  ],
  pdf_page_rotator: ["rotate pdf", "turn pdf pages", "pdf rotation"],
  pdf_merge: ["merge pdf", "combine pdf", "join pdf", "pdf merger"],
  pdf_split: ["split pdf", "pdf splitter", "separate pdf pages"],
  pdf_delete_pages: ["delete pdf pages", "remove pdf pages"],
  pdf_reorder_pages: [
    "reorder pdf",
    "rearrange pdf pages",
    "sort pdf pages",
    "organize pdf",
  ],
  pdf_reverse_pages: ["reverse pdf", "reverse page order"],
  pdf_duplicate_pages: ["duplicate pdf pages", "copy pdf pages"],
  pdf_insert_pages: [
    "insert pdf pages",
    "add pages to pdf",
    "add blank page to pdf",
  ],
  pdf_crop: ["crop pdf", "trim pdf margins"],
  pdf_resize: ["resize pdf", "change pdf page size", "a4 pdf resize"],
  pdf_organize: ["organize pdf", "pdf page organizer"],
  pdf_jpg_to_pdf: ["jpg to pdf", "jpeg to pdf", "convert jpg to pdf"],
  pdf_png_to_pdf: ["png to pdf", "convert png to pdf"],
  pdf_webp_to_pdf: ["webp to pdf", "convert webp to pdf"],
  pdf_tiff_to_pdf: ["tiff to pdf", "tif to pdf"],
  pdf_svg_to_pdf: ["svg to pdf", "convert svg to pdf"],
  pdf_images_to_pdf: ["images to pdf", "photos to pdf", "picture to pdf"],
  pdf_text_to_pdf: ["text to pdf", "txt to pdf"],
  pdf_html_to_pdf: ["html to pdf", "convert html to pdf"],
  pdf_to_jpg: ["pdf to jpg", "pdf to jpeg", "convert pdf to image"],
  pdf_to_png: ["pdf to png", "convert pdf to png"],
  pdf_to_webp: ["pdf to webp", "convert pdf to webp"],
  pdf_to_text: ["pdf to text", "extract text from pdf", "pdf to txt"],
  pdf_to_word: ["pdf to word", "pdf to docx", "convert pdf to word"],
  pdf_to_excel: ["pdf to excel", "pdf to xlsx", "extract tables from pdf"],
  pdf_to_powerpoint: ["pdf to powerpoint", "pdf to pptx", "pdf to slides"],
  pdf_extract_images: ["extract images from pdf", "pdf image extractor"],
  pdf_edit: ["edit pdf", "pdf editor", "add text to pdf"],
  pdf_add_page_numbers: ["add page numbers to pdf", "pdf page numbering"],
  pdf_add_watermark: ["add watermark to pdf", "pdf watermark"],
  pdf_add_header_footer: ["add header to pdf", "add footer to pdf"],
  pdf_annotate: ["annotate pdf", "highlight pdf", "comment pdf"],
  pdf_sign: ["sign pdf", "electronic signature pdf", "visual signature"],
  pdf_fill_forms: ["fill pdf form", "fill out pdf", "acroform filler"],
  pdf_flatten: ["flatten pdf", "flatten form fields"],
  pdf_redact: ["redact pdf", "black out pdf text", "secure redaction"],
  pdf_edit_metadata: [
    "edit pdf metadata",
    "pdf title author",
    "remove pdf metadata",
  ],
  pdf_compress: ["compress pdf", "reduce pdf size", "optimize pdf"],
  pdf_compress_to_size: [
    "compress pdf to 200kb",
    "compress pdf to 500kb",
    "pdf target size",
    "compress pdf to 1mb",
  ],
  pdf_protect: ["protect pdf", "password protect pdf", "encrypt pdf"],
  pdf_unlock: ["unlock pdf", "remove pdf password", "decrypt pdf"],
  pdf_ocr: ["ocr pdf", "scanned pdf to searchable pdf", "pdf ocr"],
  pdf_repair: ["repair pdf", "fix corrupted pdf"],
  pdf_compare: ["compare pdf", "pdf diff", "compare two pdfs"],
  image_resizer: ["resize image", "scale image", "image dimensions"],
  image_compressor: ["compress image", "reduce image size", "optimize image"],
  image_converter: [
    "convert image",
    "png to jpg",
    "jpg to png",
    "webp converter",
  ],
  image_cropper: ["crop image", "trim image", "image crop"],
  archive_zip_creator: ["create zip", "zip files", "compress files"],
  archive_zip_inspector: ["inspect zip", "zip contents", "list zip files"],
  csv_to_json: ["csv to json", "csv converter", "convert csv"],
  json_to_csv: ["json to csv", "csv export", "convert json"],
  text_encoding_converter: [
    "utf-8 converter",
    "encoding converter",
    "utf-16",
    "charset",
  ],
  media_metadata_inspector: [
    "media info",
    "video metadata",
    "audio metadata",
    "media inspector",
  ],
};
const field = (
  key: string,
  label: string,
  kind: Field["kind"] = "text",
  options?: readonly string[],
): Field => ({ key, label, kind, options });
const percentage = define({
  id: "percentage_calculator",
  name: "Percentage calculator",
  slug: "percentage",
  category: "calculators",
  description:
    "Calculate a percentage, percentage change or percentage difference.",
  topics: ["everyday", "finance"],
  input: z.object({
    mode: z.enum(["of", "change", "difference"]),
    a: finite,
    b: finite,
  }),
  output: z.object({ value: finite }),
  example: { mode: "of", a: 20, b: 150 },
  fields: [
    field("mode", "Calculation", "select", ["of", "change", "difference"]),
    field("a", "First number", "number"),
    field("b", "Second number", "number"),
  ],
  execute: ({ mode, a, b }) => ({
    value:
      mode === "of"
        ? (a / 100) * b
        : mode === "change"
          ? ((b - a) / Math.abs(a)) * 100
          : (Math.abs(a - b) / ((Math.abs(a) + Math.abs(b)) / 2)) * 100,
  }),
});
const counter = define({
  id: "word_counter",
  name: "Word and character counter",
  slug: "word-counter",
  category: "text",
  description:
    "Count words, characters, paragraphs and estimated reading time.",
  topics: ["count"],
  input: z.object({ text }),
  output: z.object({
    words: z.number(),
    characters: z.number(),
    nonWhitespace: z.number(),
    paragraphs: z.number(),
    readingMinutes: z.number(),
  }),
  example: { text: "Hello world!" },
  fields: [field("text", "Text")],
  execute: ({ text }) => {
    const words =
      text.match(/[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu)?.length ?? 0;
    return {
      words,
      characters: [...text].length,
      nonWhitespace: [...text.replace(/\s/gu, "")].length,
      paragraphs: text.trim() ? text.trim().split(/\n\s*\n/u).length : 0,
      readingMinutes: words / 200,
    };
  },
});
const json = define({
  id: "json_formatter",
  name: "JSON formatter and validator",
  slug: "json-formatter",
  category: "developer",
  description: "Validate, format or minify JSON text.",
  topics: ["format", "validate"],
  input: z.object({ text, mode: z.enum(["format", "minify", "validate"]) }),
  output: z.object({ valid: z.boolean(), result: z.string() }),
  example: { text: '{"hello":1}', mode: "format" },
  fields: [
    field("text", "JSON"),
    field("mode", "Mode", "select", ["format", "minify", "validate"]),
  ],
  execute: ({ text, mode }) => {
    const parsed: unknown = JSON.parse(text);
    return {
      valid: true,
      result:
        mode === "validate"
          ? text
          : JSON.stringify(parsed, null, mode === "format" ? 2 : 0),
    };
  },
});
const qr = define({
  id: "qr_generator",
  name: "QR code generator",
  slug: "qr-code",
  category: "generators",
  description: "Generate a QR code for text or a URL.",
  topics: ["visual"],
  input: z.object({
    text: z.string().min(1).max(1000),
    size: z.number().int().min(128).max(1024),
  }),
  output: z.object({
    svg: z.string(),
    matrix: z.array(z.string()),
    size: z.number(),
  }),
  example: { text: "https://utilora.com", size: 256 },
  fields: [field("text", "Text or URL"), field("size", "Size", "number")],
  execute: async ({ text, size }) => {
    // Loaded on demand so metadata/search routes do not ship QR encoding code.
    const { default: QRCode } = await import("qrcode/lib/browser.js");
    const code = QRCode.create(text, { errorCorrectionLevel: "M" });
    const matrix = Array.from({ length: code.modules.size }, (_, row) =>
      Array.from({ length: code.modules.size }, (_, col) =>
        code.modules.get(row, col) ? "1" : "0",
      ).join(""),
    );
    return {
      matrix,
      size,
      svg: await QRCode.toString(text, {
        type: "svg",
        width: size,
        errorCorrectionLevel: "M",
      }),
    };
  },
});
const checksum = define({
  id: "sha256_checksum",
  name: "SHA-256 checksum generator",
  slug: "sha256",
  category: "developer",
  description: "Generate SHA-256 for text or file bytes.",
  topics: ["hash"],
  input: z
    .object({
      text: text.optional(),
      bytes: bytes.optional(),
      fileId: z.string().min(8).max(120).optional(),
    })
    .refine(
      (v) =>
        [
          v.text !== undefined,
          v.bytes !== undefined,
          v.fileId !== undefined,
        ].filter(Boolean).length === 1,
      "Provide exactly one input",
    ),
  output: outputText,
  example: { text: "hello" },
  fields: [field("text", "Text"), field("bytes", "File", "file")],
  platforms: webFirstPlatforms,
  environments: processingEnvironments,
  processing: {
    engine: "noble-hashes SHA-256",
    workerCompatible: true,
    localOnly: true,
    maxFileBytes: MAX_LOCAL_FILE_BYTES,
    fileInput: true,
  },
  execute: async (v, ctx) => {
    let data: Uint8Array;
    if (v.bytes) data = Uint8Array.from(v.bytes);
    else if (v.fileId) {
      if (!ctx.files?.readFile)
        throw Object.assign(
          new Error(
            "Structured file references require an authorized file store.",
          ),
          { code: "FILE_UNAVAILABLE" },
        );
      data = await ctx.files.readFile(v.fileId);
    } else data = new TextEncoder().encode(v.text);
    return { result: bytesToHex(sha256(data)) };
  },
});
const uuid = define({
  id: "uuid_generator",
  name: "UUID generator",
  slug: "uuid",
  category: "generators",
  description: "Generate random version 4 UUIDs.",
  topics: ["identifiers"],
  input: z.object({ count: z.number().int().min(1).max(1000) }),
  output: z.object({ values: z.array(z.uuid()) }),
  example: { count: 3 },
  fields: [field("count", "Count", "number")],
  execute: ({ count }, ctx) => ({
    values: Array.from({ length: count }, () => ctx.randomUUID()),
  }),
});
const alphabet =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
function encode64(data: Uint8Array) {
  let result = "";
  for (let i = 0; i < data.length; i += 3) {
    const a = data[i]!,
      b = data[i + 1] ?? 0,
      c = data[i + 2] ?? 0,
      n = (a << 16) | (b << 8) | c;
    result +=
      alphabet[(n >> 18) & 63]! +
      alphabet[(n >> 12) & 63]! +
      (i + 1 < data.length ? alphabet[(n >> 6) & 63] : "=") +
      (i + 2 < data.length ? alphabet[n & 63] : "=");
  }
  return result;
}
function decode64(value: string) {
  if (
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      value,
    )
  )
    throw new Error("Invalid Base64");
  const out = [];
  for (let i = 0; i < value.length; i += 4) {
    const n =
      (alphabet.indexOf(value[i]!) << 18) |
      (alphabet.indexOf(value[i + 1]!) << 12) |
      (Math.max(0, alphabet.indexOf(value[i + 2]!)) << 6) |
      Math.max(0, alphabet.indexOf(value[i + 3]!));
    out.push((n >> 16) & 255);
    if (value[i + 2] !== "=") out.push((n >> 8) & 255);
    if (value[i + 3] !== "=") out.push(n & 255);
  }
  return new Uint8Array(out);
}
const base64 = define({
  id: "base64_converter",
  name: "Base64 encoder and decoder",
  slug: "base64",
  category: "developer",
  description: "Encode or decode UTF-8 and binary Base64 data.",
  topics: ["encode", "decode"],
  input: z.object({ text, mode: z.enum(["encode", "decode", "decode-bytes"]) }),
  output: z.object({ result: z.string(), bytes: bytes.optional() }),
  example: { text: "hello", mode: "encode" },
  fields: [
    field("text", "Input"),
    field("mode", "Mode", "select", ["encode", "decode", "decode-bytes"]),
  ],
  execute: ({ text, mode }) => {
    if (mode === "encode")
      return { result: encode64(new TextEncoder().encode(text)) };
    const data = decode64(text);
    return mode === "decode-bytes"
      ? { result: "", bytes: [...data] }
      : { result: new TextDecoder("utf-8", { fatal: true }).decode(data) };
  },
});
const url = define({
  id: "url_converter",
  name: "URL encoder and decoder",
  slug: "url-encoder",
  category: "developer",
  description: "Encode or decode URL components.",
  topics: ["encode", "decode"],
  input: z.object({ text, mode: z.enum(["encode", "decode"]) }),
  output: outputText,
  example: { text: "hello world", mode: "encode" },
  fields: [
    field("text", "URL component"),
    field("mode", "Mode", "select", ["encode", "decode"]),
  ],
  execute: ({ text, mode }) => ({
    result:
      mode === "encode" ? encodeURIComponent(text) : decodeURIComponent(text),
  }),
});
const csv = define({
  id: "csv_inspector",
  name: "CSV structure inspector",
  slug: "csv-inspector",
  category: "files",
  description: "Inspect CSV dimensions, headers and missing values.",
  topics: ["inspect"],
  input: z.object({ text, header: z.enum(["yes", "no", "auto"]) }),
  output: z.object({
    rows: z.number(),
    columns: z.number(),
    headers: z.array(z.string()),
    missing: z.array(z.number()),
  }),
  example: { text: "name,age\nAda,36\nLin,", header: "yes" },
  fields: [
    field("text", "CSV"),
    field("header", "Header row", "select", ["yes", "no", "auto"]),
  ],
  execute: async ({ text, header }) => {
    // CSV parsing is loaded only when this tool executes.
    const { default: Papa } = await import("papaparse");
    const parsed = Papa.parse<string[]>(text, { skipEmptyLines: true });
    if (parsed.errors.length) throw new Error("Invalid CSV");
    const rows = parsed.data;
    const columns = rows.reduce((n, r) => Math.max(n, r.length), 0);
    const top = rows[0] ?? [];
    const hasHeader =
      header === "yes" ||
      (header === "auto" &&
        rows.length > 1 &&
        top.some(
          (v, i) =>
            Number.isNaN(Number(v)) && !Number.isNaN(Number(rows[1]?.[i])),
        ));
    const data = hasHeader ? rows.slice(1) : rows;
    return {
      rows: data.length,
      columns,
      headers: hasHeader ? top : [],
      missing: Array.from(
        { length: columns },
        (_, i) => data.filter((r) => !r[i]?.trim()).length,
      ),
    };
  },
});
const difference = define({
  id: "text_diff",
  name: "Text difference analyzer",
  slug: "text-diff",
  category: "text",
  description:
    "Compare text line by line and identify additions and deletions.",
  topics: ["compare"],
  input: z.object({
    before: z.string().max(20000),
    after: z.string().max(20000),
  }),
  output: z.object({
    changes: z.array(
      z.object({
        kind: z.enum(["added", "removed", "unchanged"]),
        text: z.string(),
      }),
    ),
  }),
  example: { before: "Hello\nworld", after: "Hello\nUtilora" },
  fields: [field("before", "Original"), field("after", "Updated")],
  execute: async ({ before, after }) => {
    // Diffing is loaded only when this tool executes.
    const { diffLines } = await import("diff");
    return {
      changes: diffLines(before, after).map((c) => ({
        kind: c.added
          ? ("added" as const)
          : c.removed
            ? ("removed" as const)
            : ("unchanged" as const),
        text: c.value,
      })),
    };
  },
});
/* ---------------------------------------------------------------------------
 * Phase 2 processing reference tools
 * These tools reuse shared engines and structured file references. Heavy
 * engines are loaded with dynamic import() so metadata routes stay light.
 * ------------------------------------------------------------------------- */

const fileIdSchema = z
  .string()
  .min(8)
  .max(120)
  .regex(/^[A-Za-z0-9_.:-]+$/, "Invalid file reference.");
function isFileBytesValue(value: unknown): boolean {
  if (value instanceof Uint8Array)
    return value.byteLength <= MAX_LOCAL_FILE_BYTES;
  return (
    Array.isArray(value) &&
    value.length <= MAX_INLINE_FILE_BYTES &&
    value.every(
      (byte) =>
        typeof byte === "number" &&
        Number.isInteger(byte) &&
        byte >= 0 &&
        byte <= 255,
    )
  );
}
const fileBytesSchema = z
  .unknown()
  .refine(
    isFileBytesValue,
    "Provide file bytes as a Uint8Array (max 16 MB) or a byte array (max 4 MB inline).",
  );
const fileSourceShape = {
  bytes: fileBytesSchema.optional(),
  fileId: fileIdSchema.optional(),
};
const hasOneFileSource = (value: { bytes?: unknown; fileId?: string }) =>
  (value.bytes !== undefined) !== (value.fileId !== undefined);
const withFileSource = <T extends z.ZodRawShape>(shape: T) =>
  z
    .object({ ...fileSourceShape, ...shape })
    .refine(
      (value) =>
        hasOneFileSource(value as { bytes?: unknown; fileId?: string }),
      "Provide exactly one file source: bytes or fileId.",
    );
const outputFileFields = {
  fileId: fileIdSchema.optional(),
  bytes: fileBytesSchema.optional(),
  filename: z.string().min(1).max(255),
  mime: z.string().min(1).max(120),
  format: z.string().min(1).max(40),
  size: z.number().int().nonnegative(),
};
const withOutputFile = <T extends z.ZodRawShape>(shape: T) =>
  z
    .object({ ...outputFileFields, ...shape })
    .refine(
      (value) =>
        (value as { fileId?: string; bytes?: unknown }).fileId !== undefined ||
        (value as { bytes?: unknown }).bytes !== undefined,
      "Output file reference is required.",
    );
function toolError(code: string, message: string) {
  return Object.assign(new Error(message), { code });
}

async function readToolBytes(
  input: { bytes?: unknown; fileId?: string },
  ctx: ExecutionContext,
): Promise<Uint8Array> {
  if (input.bytes !== undefined) {
    if (input.bytes instanceof Uint8Array) return input.bytes;
    if (Array.isArray(input.bytes))
      return Uint8Array.from(input.bytes as number[]);
    throw toolError("INVALID_INPUT", "Provide file bytes or a file reference.");
  }
  if (!input.fileId) throw toolError("INVALID_INPUT", "A file is required.");
  if (!ctx.files?.readFile)
    throw toolError(
      "FILE_UNAVAILABLE",
      "Structured file references require an authorized file store in this environment.",
    );
  return ctx.files.readFile(input.fileId);
}

async function emitToolFile(
  ctx: ExecutionContext,
  data: Uint8Array,
  name: string,
  mime: string,
  format: string,
) {
  if (ctx.files?.preferReferences && ctx.files.writeFile) {
    const stored = await ctx.files.writeFile(data, { name, mime });
    return {
      fileId: stored.fileId,
      filename: stored.name,
      mime: stored.mime || mime,
      format: stored.format ?? format,
      size: stored.size,
    };
  }
  return {
    bytes: Array.from(data),
    filename: name,
    mime,
    format,
    size: data.length,
  };
}

const pdfPagePreviewer = define({
  id: "pdf_page_previewer",
  name: "PDF page previewer",
  slug: "pdf-page-previewer",
  category: "pdf",
  description:
    "Validate a PDF, list its pages and prepare browser page previews without uploading.",
  topics: ["inspect", "organize"],
  platforms: webFirstPlatforms,
  environments: processingEnvironments,
  sideEffects: "read-only",
  timeoutMs: 20_000,
  maxInputBytes: MAX_LOCAL_FILE_BYTES + 500_000,
  maxOutputBytes: 4_000_000,
  input: withFileSource({ pages: z.string().min(1).max(200).default("1") }),
  output: z.object({
    pageCount: z.number().int().nonnegative().max(500),
    pages: z
      .array(
        z.object({
          page: z.number().int().positive(),
          width: z.number(),
          height: z.number(),
          rotation: z.number().int(),
        }),
      )
      .max(500),
    filename: z.string(),
    size: z.number().int().nonnegative(),
    previewMode: z.literal("browser-native"),
  }),
  example: { bytes: examplePdfBytes, pages: "1" },
  fields: [
    field("bytes", "PDF file", "file"),
    field("pages", "Pages to preview"),
  ],
  execute: async (input, ctx) => {
    const bytes = await readToolBytes(input, ctx);
    const engine = await import("@utilora/pdf-engine");
    const info = await engine.inspectPdf(bytes, { progress: ctx.progress });
    const selected = engine.parsePageRange(input.pages, info.pageCount);
    return {
      pageCount: info.pageCount,
      pages: selected.map((pageNumber) => info.pages[pageNumber - 1]!),
      filename: "document.pdf",
      size: bytes.length,
      previewMode: "browser-native" as const,
    };
  },
  processing: {
    engine: "pdf-engine (pdf-lib) + browser-native preview",
    workerCompatible: true,
    localOnly: true,
    progress: true,
    complexity: "medium",
    maxFileBytes: MAX_LOCAL_FILE_BYTES,
    fileInput: true,
  },
});

const archiveZipCreator = define({
  id: "archive_zip_creator",
  name: "ZIP archive creator",
  slug: "zip-creator",
  category: "files",
  description:
    "Package multiple files into a safe ZIP archive with deflate or store compression.",
  topics: ["compress", "organize"],
  platforms: webFirstPlatforms,
  environments: processingEnvironments,
  timeoutMs: 30_000,
  maxInputBytes: MAX_LOCAL_FILE_BYTES + 500_000,
  maxOutputBytes: 8_000_000,
  input: z.object({
    files: z
      .array(
        z
          .object({
            name: z.string().min(1).max(255).optional(),
            bytes: fileBytesSchema.optional(),
            fileId: fileIdSchema.optional(),
          })
          .refine(hasOneFileSource, "Provide bytes or fileId for each file."),
      )
      .min(1)
      .max(20),
    compression: z.enum(["deflate", "store"]).default("deflate"),
  }),
  output: withOutputFile({
    entryCount: z.number().int().positive().max(20),
    originalSize: z.number().int().nonnegative(),
    reduction: z.number(),
    entries: z
      .array(
        z.object({ name: z.string(), size: z.number().int().nonnegative() }),
      )
      .max(20),
  }),
  example: {
    files: [
      {
        name: "hello.txt",
        bytes: Array.from(new TextEncoder().encode("hello")),
      },
    ],
    compression: "deflate",
  },
  fields: [
    field("files", "Files to archive", "file"),
    field("compression", "Compression", "select", ["deflate", "store"]),
  ],
  execute: async (input, ctx) => {
    const engine = await import("@utilora/archive-engine");
    const files: { name: string; bytes: Uint8Array }[] = [];
    for (const [index, entry] of input.files.entries()) {
      const bytes = await readToolBytes(entry, ctx);
      files.push({
        name: entry.name || `file-${index + 1}.bin`,
        bytes,
      });
      ctx.progress((index + 1) / (input.files.length * 2));
    }
    const result = engine.createZip(files, {
      level: input.compression === "store" ? 0 : 6,
    });
    ctx.progress(0.9);
    const file = await emitToolFile(
      ctx,
      result.bytes,
      "archive.zip",
      "application/zip",
      "zip",
    );
    return {
      ...file,
      entryCount: result.entryCount,
      originalSize: result.originalSize,
      reduction: result.originalSize
        ? 1 - result.size / result.originalSize
        : 0,
      entries: result.entries.map((entry) => ({
        name: entry.name,
        size: entry.size,
      })),
    };
  },
  processing: {
    engine: "archive-engine (fflate)",
    workerCompatible: true,
    localOnly: true,
    progress: true,
    complexity: "light",
    maxFileBytes: MAX_LOCAL_FILE_BYTES,
    fileInput: true,
    batch: true,
  },
});

const archiveZipInspector = define({
  id: "archive_zip_inspector",
  name: "ZIP archive inspector",
  slug: "zip-inspector",
  category: "files",
  description:
    "Inspect ZIP entries, sizes, compression ratios and safety warnings without extracting.",
  topics: ["inspect"],
  platforms: webFirstPlatforms,
  environments: processingEnvironments,
  sideEffects: "read-only",
  timeoutMs: 15_000,
  maxInputBytes: MAX_LOCAL_FILE_BYTES + 500_000,
  maxOutputBytes: 4_000_000,
  input: withFileSource({}),
  output: z.object({
    filename: z.string(),
    size: z.number().int().nonnegative(),
    valid: z.boolean(),
    entryCount: z.number().int().nonnegative(),
    totalUncompressed: z.number().int().nonnegative(),
    totalCompressed: z.number().int().nonnegative(),
    entries: z
      .array(
        z.object({
          name: z.string(),
          safeName: z.string(),
          safePath: z.string(),
          directory: z.boolean(),
          size: z.number().int().nonnegative(),
          compressedSize: z.number().int().nonnegative(),
          ratio: z.number(),
          encrypted: z.boolean(),
          nestedArchive: z.boolean(),
          method: z.number().int(),
          crc32: z.number().int(),
          unsafe: z.boolean(),
          issues: z.array(z.string()),
        }),
      )
      .max(500),
    errors: z.array(z.string()),
    warnings: z.array(z.string()),
  }),
  example: { bytes: exampleZipBytes },
  fields: [field("bytes", "ZIP file", "file")],
  execute: async (input, ctx) => {
    const bytes = await readToolBytes(input, ctx);
    const engine = await import("@utilora/archive-engine");
    const inspection = engine.inspectZip(bytes);
    ctx.progress(1);
    return {
      filename: "archive.zip",
      size: bytes.length,
      ...inspection,
      entries: inspection.entries.map((entry) => ({
        ...entry,
        ratio: Number.isFinite(entry.ratio)
          ? Math.round(entry.ratio * 100) / 100
          : 0,
      })),
    };
  },
  processing: {
    engine: "archive-engine (fflate)",
    workerCompatible: true,
    localOnly: true,
    progress: false,
    complexity: "light",
    maxFileBytes: MAX_LOCAL_FILE_BYTES,
    fileInput: true,
    notes: [
      "Never decompresses entries; flags traversal, encryption, nested archives and compression bombs.",
    ],
  },
});

const csvToJsonTool = define({
  id: "csv_to_json",
  name: "CSV to JSON converter",
  slug: "csv-to-json",
  category: "files",
  description:
    "Convert CSV or TSV text into structured JSON records with header and delimiter controls.",
  topics: ["convert", "extract"],
  platforms: webFirstPlatforms,
  environments: processingEnvironments,
  timeoutMs: 15_000,
  maxInputBytes: 4_500_000,
  maxOutputBytes: 4_000_000,
  input: z.object({
    text: z.string().max(2_000_000),
    delimiter: z.enum(["auto", ",", ";", "\t", "|"]).default("auto"),
    header: z.enum(["yes", "no"]).default("yes"),
    typing: z.enum(["strings", "auto"]).default("strings"),
  }),
  output: z.object({
    json: z.string(),
    rowCount: z.number().int().nonnegative(),
    columns: z.array(z.string()),
    warnings: z.array(z.string()),
  }),
  example: {
    text: "name,age\nAda,36\nLin,37",
    delimiter: "auto",
    header: "yes",
    typing: "strings",
  },
  fields: [
    field("text", "CSV or TSV text"),
    field("delimiter", "Delimiter", "select", ["auto", ",", ";", "\t", "|"]),
    field("header", "First row is a header", "select", ["yes", "no"]),
    field("typing", "Value typing", "select", ["strings", "auto"]),
  ],
  execute: async (input, ctx) => {
    const engine = await import("@utilora/data-engine");
    ctx.progress(0.2);
    const parsed = engine.csvToJson(input.text, {
      delimiter: input.delimiter === "auto" ? undefined : input.delimiter,
      dynamicTyping: input.typing === "auto",
      hasHeader: input.header === "yes",
    });
    ctx.progress(0.8);
    return {
      json: JSON.stringify(parsed.records, null, 2),
      rowCount: parsed.rowCount,
      columns: parsed.columns,
      warnings: parsed.warnings,
    };
  },
  processing: {
    engine: "data-engine + text-engine",
    workerCompatible: true,
    localOnly: true,
    progress: true,
    complexity: "light",
  },
});

const jsonToCsvTool = define({
  id: "json_to_csv",
  name: "JSON to CSV converter",
  slug: "json-to-csv",
  category: "files",
  description:
    "Convert a JSON array of objects into CSV or TSV with spreadsheet formula protection.",
  topics: ["convert"],
  platforms: webFirstPlatforms,
  environments: processingEnvironments,
  timeoutMs: 15_000,
  maxInputBytes: 4_500_000,
  maxOutputBytes: 4_000_000,
  input: z.object({
    text: z.string().max(2_000_000),
    delimiter: z.enum([",", ";", "\t", "|"]).default(","),
    flatten: z.enum(["no", "yes"]).default("no"),
    formulaProtection: z.enum(["yes", "no"]).default("yes"),
  }),
  output: z.object({
    csv: z.string(),
    rowCount: z.number().int().nonnegative(),
    columns: z.array(z.string()),
    warnings: z.array(z.string()),
  }),
  example: {
    text: '[{"name":"Ada","score":36},{"name":"Lin","score":37}]',
    delimiter: ",",
    flatten: "no",
    formulaProtection: "yes",
  },
  fields: [
    field("text", "JSON array"),
    field("delimiter", "Delimiter", "select", [",", ";", "\t", "|"]),
    field("flatten", "Flatten nested objects", "select", ["no", "yes"]),
    field("formulaProtection", "Protect spreadsheet formulas", "select", [
      "yes",
      "no",
    ]),
  ],
  execute: async (input, ctx) => {
    const engine = await import("@utilora/data-engine");
    const textEngine = await import("@utilora/text-engine");
    ctx.progress(0.2);
    const value = textEngine.parseJsonSafe(input.text);
    const result = engine.jsonToCsv(value, {
      delimiter: input.delimiter,
      flatten: input.flatten === "yes",
      neutralizeFormula: input.formulaProtection === "yes",
    });
    ctx.progress(0.8);
    return result;
  },
  processing: {
    engine: "data-engine + text-engine",
    workerCompatible: true,
    localOnly: true,
    progress: true,
    complexity: "light",
  },
});

const textEncodingConverter = define({
  id: "text_encoding_converter",
  name: "Text encoding converter",
  slug: "encoding-converter",
  category: "text",
  description:
    "Convert text between UTF-8, UTF-16 and Windows-1252 with optional BOM and preview.",
  topics: ["transform"],
  platforms: webFirstPlatforms,
  environments: processingEnvironments,
  timeoutMs: 15_000,
  maxInputBytes: MAX_LOCAL_FILE_BYTES + 500_000,
  maxOutputBytes: 8_000_000,
  input: z
    .object({
      bytes: fileBytesSchema.optional(),
      fileId: fileIdSchema.optional(),
      text: z.string().max(2_000_000).optional(),
      from: z
        .enum(["auto", "utf-8", "utf-16le", "utf-16be", "windows-1252"])
        .default("auto"),
      to: z
        .enum(["utf-8", "utf-16le", "utf-16be", "windows-1252"])
        .default("utf-8"),
      includeBom: z.enum(["auto", "yes", "no"]).default("auto"),
    })
    .refine(
      (value) =>
        [
          value.bytes !== undefined,
          value.fileId !== undefined,
          value.text !== undefined,
        ].filter(Boolean).length === 1,
      "Provide text, bytes or a fileId (exactly one).",
    ),
  output: withOutputFile({
    text: z.string(),
    sourceEncoding: z.string(),
    targetEncoding: z.string(),
    inputSize: z.number().int().nonnegative(),
    hadInvalidSequences: z.boolean(),
  }),
  example: {
    text: "café",
    from: "utf-8",
    to: "utf-16le",
    includeBom: "auto",
  },
  fields: [
    field("bytes", "Text file", "file"),
    field("text", "Text"),
    field("from", "Source encoding", "select", [
      "auto",
      "utf-8",
      "utf-16le",
      "utf-16be",
      "windows-1252",
    ]),
    field("to", "Target encoding", "select", [
      "utf-8",
      "utf-16le",
      "utf-16be",
      "windows-1252",
    ]),
    field("includeBom", "Byte-order mark", "select", ["auto", "yes", "no"]),
  ],
  execute: async (input, ctx) => {
    const textEngine = await import("@utilora/text-engine");
    let sourceBytes: Uint8Array;
    let sourceForConversion:
      "utf-8" | "utf-16le" | "utf-16be" | "windows-1252" | undefined;
    if (input.text !== undefined) {
      const from = input.from === "auto" ? "utf-8" : input.from;
      sourceBytes = textEngine.encodeText(input.text, from, false);
      sourceForConversion = from;
    } else {
      sourceBytes = await readToolBytes(input, ctx);
      sourceForConversion = input.from === "auto" ? undefined : input.from;
    }
    ctx.progress(0.4);
    const includeBom =
      input.includeBom === "yes"
        ? true
        : input.includeBom === "no"
          ? false
          : input.to !== "utf-8";
    const converted = textEngine.convertTextEncoding(
      sourceBytes,
      input.to,
      sourceForConversion,
      includeBom,
    );
    ctx.progress(0.8);
    const file = await emitToolFile(
      ctx,
      converted.bytes,
      `converted-text-${input.to}.txt`,
      "text/plain",
      "txt",
    );
    return {
      ...file,
      text: converted.document,
      sourceEncoding: converted.sourceEncoding,
      targetEncoding: converted.targetEncoding,
      inputSize: sourceBytes.length,
      hadInvalidSequences: converted.hadInvalidSequences,
    };
  },
  processing: {
    engine: "text-engine (TextDecoder/TextEncoder)",
    workerCompatible: true,
    localOnly: true,
    progress: true,
    complexity: "light",
    maxFileBytes: MAX_LOCAL_FILE_BYTES,
    fileInput: true,
  },
});

const mediaMetadataInspector = define({
  id: "media_metadata_inspector",
  name: "Audio and video metadata inspector",
  slug: "media-metadata-inspector",
  category: "video",
  description:
    "Inspect audio and video container metadata, duration, dimensions and codecs locally.",
  topics: ["inspect"],
  platforms: webFirstPlatforms,
  environments: processingEnvironments,
  sideEffects: "read-only",
  timeoutMs: 15_000,
  maxInputBytes: MAX_LOCAL_FILE_BYTES + 500_000,
  maxOutputBytes: 4_000_000,
  input: withFileSource({}),
  output: z.object({
    format: z.string(),
    mime: z.string(),
    kind: z.enum(["audio", "video", "unknown"]),
    size: z.number().int().nonnegative(),
    durationSec: z.number().nullable(),
    bitrate: z.number().nullable(),
    audio: z
      .object({
        codec: z.string(),
        sampleRate: z.number().nullable(),
        channels: z.number().nullable(),
        bitDepth: z.number().nullable(),
        bitrate: z.number().nullable(),
      })
      .nullable(),
    video: z
      .object({
        codec: z.string(),
        width: z.number(),
        height: z.number(),
        frameRate: z.number().nullable(),
      })
      .nullable(),
    metadata: z.object({
      title: z.string().optional(),
      artist: z.string().optional(),
      album: z.string().optional(),
      track: z.string().optional(),
    }),
    warnings: z.array(z.string()),
  }),
  example: { bytes: exampleWavBytes },
  fields: [field("bytes", "Audio or video file", "file")],
  execute: async (input, ctx) => {
    const bytes = await readToolBytes(input, ctx);
    const engine = await import("@utilora/media-engine");
    ctx.progress(0.5);
    const info = engine.inspectMedia(bytes);
    ctx.progress(1);
    return info;
  },
  processing: {
    engine: "media-engine (container parsers)",
    workerCompatible: true,
    localOnly: true,
    progress: true,
    complexity: "light",
    maxFileBytes: MAX_LOCAL_FILE_BYTES,
    fileInput: true,
    notes: [
      "FFmpeg.wasm is not loaded. WAV, MP3, MP4/M4A/MOV, OGG and FLAC metadata is parsed; WebM metadata falls back to browser media elements.",
    ],
  },
});

import { createTextTools } from "./text-tools/index.ts";
import type { TextDefineFn } from "./text-tools/shared.ts";
import { createFileTools } from "./file-tools/index.ts";
import type { FileDefineFn } from "./file-tools/helpers.ts";
import { createCalculatorTools } from "./calculator-tools/index.ts";
import type { CalculatorDefineFn } from "./calculator-tools/shared.ts";
import { createConverterTools } from "./converter-tools/index.ts";
import type { ConverterDefineFn } from "./converter-tools/shared.ts";
import { createDeveloperTools } from "./developer-tools/index.ts";
import type { DeveloperDefineFn } from "./developer-tools/shared.ts";
import { createGeneratorTools } from "./generator-tools/index.ts";
import type { GeneratorDefineFn } from "./generator-tools/shared.ts";

const textTools = createTextTools({
  define: define as unknown as TextDefineFn,
});

const fileTools = createFileTools({
  define: define as unknown as FileDefineFn,
});

const calculatorTools = createCalculatorTools({
  define: define as unknown as CalculatorDefineFn,
});

const converterTools = createConverterTools({
  define: define as unknown as ConverterDefineFn,
});

const developerTools = createDeveloperTools({
  define: define as unknown as DeveloperDefineFn,
});

const generatorTools = createGeneratorTools({
  define: define as unknown as GeneratorDefineFn,
});

const pdfTools = createPdfTools({
  define: define as unknown as Parameters<typeof createPdfTools>[0]["define"],
  examplePdfBytes,
  examplePngBytes,
  maxLocalFileBytes: MAX_LOCAL_FILE_BYTES,
});

const imageTools = createImageTools({
  define: define as unknown as Parameters<typeof createImageTools>[0]["define"],
  maxLocalFileBytes: MAX_LOCAL_FILE_BYTES,
});

const mediaTools = createMediaTools({
  define: define as unknown as Parameters<typeof createMediaTools>[0]["define"],
  maxLocalFileBytes: MAX_LOCAL_FILE_BYTES,
});

export const registry = [
  percentage,
  ...calculatorTools,
  ...converterTools,
  ...developerTools,
  ...generatorTools,
  counter,
  json,
  qr,
  ...imageTools,
  ...mediaTools,
  checksum,
  uuid,
  base64,
  url,
  csv,
  difference,
  ...textTools,
  ...fileTools,
  pdfPagePreviewer,
  ...pdfTools,
  archiveZipCreator,
  archiveZipInspector,
  csvToJsonTool,
  jsonToCsvTool,
  textEncodingConverter,
  mediaMetadataInspector,
] as const;
export type RegisteredTool = (typeof registry)[number];
export type ToolId = RegisteredTool["id"];
export type ToolInput<Id extends ToolId> = z.input<
  Extract<RegisteredTool, { id: Id }>["input"]
>;
export type ToolOutput<Id extends ToolId> = z.output<
  Extract<RegisteredTool, { id: Id }>["output"]
>;
export function getTool(id: string) {
  return registry.find((t) => t.id === id);
}
export function getToolByRoute(category: string, slug: string) {
  return registry.find((t) => t.category === category && t.slug === slug);
}
export function getCategory(id: string) {
  return categories.find((c) => c.id === id);
}
export function getCollection(slug: string) {
  return editorialCollections.find((c) => c.slug === slug);
}
export function getToolsForCollection(slug: string): RegisteredTool[] {
  const collection = getCollection(slug);
  if (!collection) return [];
  return collection.toolIds
    .map((id) => getTool(id))
    .filter((tool): tool is RegisteredTool => Boolean(tool));
}
export type SubcategoryRoute = {
  category: CategoryDefinition;
  subcategory: CategoryPresentation;
  tools: RegisteredTool[];
};
export function getToolsForTopic(
  categoryId: string,
  topicId: string,
): RegisteredTool[] {
  return registry.filter(
    (tool) => tool.category === categoryId && tool.topics.includes(topicId),
  );
}
/** Resolve a published category subcategory that has at least one published tool. */
export function getSubcategoryRoute(
  categorySlug: string,
  topicId: string,
): SubcategoryRoute | undefined {
  const category = productCategories.find(
    (item) => item.slug === categorySlug && item.published,
  );
  if (!category) return undefined;
  const subcategory = category.subcategories.find(
    (item) => item.id === topicId,
  );
  if (!subcategory) return undefined;
  const tools = getToolsForTopic(category.id, topicId);
  if (tools.length === 0) return undefined;
  return { category, subcategory, tools };
}
/** Every indexable subcategory route, derived in one pass from the canonical registry. */
export function getSubcategoryRoutes(): SubcategoryRoute[] {
  return productCategories
    .filter((category) => category.published)
    .flatMap((category) =>
      category.subcategories.flatMap((subcategory) => {
        const tools = getToolsForTopic(category.id, subcategory.id);
        return tools.length > 0 ? [{ category, subcategory, tools }] : [];
      }),
    );
}
/** Canonical title/description pair for a category page (used by web metadata and admin audits). */
export function categorySeo(category: CategoryDefinition) {
  if (!category.published)
    return {
      title: `${category.name} — in development`,
      description: `${category.name} tools are in development. No tools are published in this division yet.`,
    };
  const text = `${category.summary} ${category.description}`;
  return (
    CATEGORY_SEO[category.id] ?? {
      title: `Free Online ${category.name} Tools`,
      description:
        text.length > 158
          ? `${text.slice(0, 157).replace(/[\s,;:]+\S*$/, "")}…`
          : text,
    }
  );
}
const CATEGORY_SEO: Partial<
  Record<string, { title: string; description: string }>
> = {
  calculators: {
    title: "Free Online Calculators — Math, Science, Building",
    description:
      "Free calculators for math, statistics, physics, chemistry, building, dates and everyday sums. Each one shows its formula and a worked example.",
  },
  finance: {
    title: "Free Finance Calculators — Loans, Savings, Tax",
    description:
      "Work out loans, mortgages, savings, investments, salary and tax with free calculators that show their formulas. Your numbers stay on your device.",
  },
  daily: {
    title: "Free Daily Tools — Timers, Planners and Lists",
    description:
      "Timers, clocks, planners, shopping lists, travel and household tools for every day. Free, with no sign-up, and your entries stay on your device.",
  },
  converters: {
    title: "Free Unit Converters — Length, Weight, Currency",
    description:
      "Convert length, weight, temperature, volume, cooking measures, data sizes and currency. Free, accurate and quick, with no sign-up.",
  },
};
/** Canonical title/description pair for a populated subcategory page. */
export function subcategorySeo({
  category,
  subcategory,
  tools,
}: SubcategoryRoute) {
  const count = tools.length;
  const names = tools.map((tool) => tool.name).join(", ");
  const base =
    subcategory.description ?? `${subcategory.name} tools in ${category.name}.`;
  const full = `${base} ${count} published ${category.name} ${count === 1 ? "tool" : "tools"} running locally in your browser: ${names}.`;
  return {
    title: `${subcategory.name} — ${category.name} tools`,
    description: full.length > 158 ? `${full.slice(0, 155).trimEnd()}…` : full,
  };
}
export function searchCategories(query: string, includeUnpublished = false) {
  return searchCategoryList(productCategories, query, includeUnpublished);
}

export function getRelatedTools(
  tool: RegisteredTool,
  limit = 4,
): RegisteredTool[] {
  return rankRelatedTools(registry, tool, limit);
}
export { toolSeo } from "./tool-seo.ts";
export function searchTools(query: string, platform?: Platform) {
  return searchToolList(registry, categories, query, platform);
}

export function metadata(t: RegisteredTool) {
  const { input, output, execute, ...rest } = t;
  void execute;
  return {
    ...rest,
    exampleOutput: exampleOutputs[t.id as keyof typeof exampleOutputs],
    processingMode: "local-or-synchronous",
    executionAdapter: t.id,
    acceptedFileTypes:
      t.id === "image_inspector"
        ? ["image/png", "image/gif", "image/jpeg"]
        : t.id === "sha256_checksum"
          ? ["application/octet-stream"]
          : [],
    outputFormats:
      t.id === "qr_generator"
        ? ["image/svg+xml", "application/json"]
        : ["application/json"],
    authentication: { local: false, remote: true },
    permissions: t.platforms.some((p) => p === "api") ? ["tools:execute"] : [],
    networkAccess: false,
    fileAccess: t.fields.some((f) => f.kind === "file")
      ? "explicit-bytes"
      : "none",
    cancellation: "cooperative",
    progress: false,
    batch: t.id === "uuid_generator",
    idempotent: t.id !== "uuid_generator",
    premium: false,
    analytics: { payloads: false },
    featureFlags: [],
    deprecated: false,
    documentationRequired: true,
    testsRequired: true,
    inputSchema: z.toJSONSchema(input, { unrepresentable: "any" }),
    outputSchema: z.toJSONSchema(output, { unrepresentable: "any" }),
  };
}
export function validateRegistry() {
  const ids = new Set<string>(),
    slugs = new Set<string>();
  for (const t of registry) {
    const route = `${t.category}/${t.slug}`;
    const category = categories.find((c) => c.id === t.category && c.published);
    if (ids.has(t.id) || slugs.has(route) || !category)
      throw new Error(`Invalid registry entry ${t.id}`);
    if (
      t.topics.some(
        (topic) =>
          !category.subcategories.some(
            (subcategory) => subcategory.id === topic,
          ),
      )
    )
      throw new Error(`Unknown topic for ${t.id}`);
    t.input.parse(t.example);
    t.output.parse(exampleOutputs[t.id as keyof typeof exampleOutputs]);
    metadata(t);
    ids.add(t.id);
    slugs.add(route);
  }
  const collectionSlugs = new Set<string>();
  for (const collection of editorialCollections) {
    if (collectionSlugs.has(collection.slug))
      throw new Error(`Duplicate collection ${collection.slug}`);
    collectionSlugs.add(collection.slug);
    if (
      collection.toolIds.length === 0 ||
      collection.toolIds.some((id) => !ids.has(id))
    )
      throw new Error(`Invalid collection ${collection.slug}`);
  }
  if (productCategories.length !== 20)
    throw new Error("Expected 20 product categories");
  const subcategoryRoutes = new Set<string>();
  for (const { category, subcategory } of getSubcategoryRoutes()) {
    const key = `${category.slug}/${subcategory.id}`;
    if (subcategoryRoutes.has(key))
      throw new Error(`Duplicate subcategory route ${key}`);
    subcategoryRoutes.add(key);
  }
}
