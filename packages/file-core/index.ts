import { sha256 } from "@noble/hashes/sha2.js";
import { bytesToHex } from "@noble/hashes/utils.js";

export type FileSource =
  "browser" | "node" | "remote" | "r2" | "native" | "memory";

export type FileStorageLocation =
  | "memory"
  | "indexeddb"
  | "opfs"
  | "node-temp"
  | "r2"
  | "remote"
  | "local-filesystem";

export type FileCategory =
  | "pdf"
  | "image"
  | "video"
  | "audio"
  | "text"
  | "data"
  | "archive"
  | "document"
  | "unknown";

/**
 * Universal file reference shared by browser, Node, Workers, R2 and future
 * native adapters. `bytes` is optional: callers may keep binary content in a
 * temporary store or object storage and resolve it lazily by storageKey.
 */
export interface UniversalFileReference {
  id: string;
  name: string;
  safeName: string;
  declaredMime: string;
  mime: string;
  format: string;
  extension: string;
  category: FileCategory;
  size: number;
  lastModified?: number;
  source: FileSource;
  storage: FileStorageLocation;
  storageKey?: string;
  ownerId?: string;
  temporary: boolean;
  expiresAt?: number;
  checksum?: string;
  metadata?: Record<string, unknown>;
  bytes?: Uint8Array;
}

export type DetectInput = {
  bytes?: Uint8Array;
  name?: string;
  mime?: string;
};

export type DetectedFormat = {
  format: string;
  mime: string;
  extension: string;
  category: FileCategory;
  confidence: "signature" | "structure" | "heuristic" | "declared";
  declaredMismatch: boolean;
};

type SignatureEntry = {
  format: string;
  mime: string;
  extension: string;
  category: FileCategory;
  test: (b: Uint8Array, ascii: string) => boolean;
};

const startsWith = (b: Uint8Array, sig: number[], offset = 0) =>
  b.length >= offset + sig.length &&
  sig.every((value, index) => b[offset + index] === value);

function asciiOf(bytes: Uint8Array, limit = 4096) {
  const length = Math.min(bytes.length, limit);
  let out = "";
  for (let i = 0; i < length; i++) out += String.fromCharCode(bytes[i]!);
  return out;
}

function looksLikeText(bytes: Uint8Array) {
  const length = Math.min(bytes.length, 4096);
  if (length === 0) return true;
  let suspicious = 0;
  for (let i = 0; i < length; i++) {
    const byte = bytes[i]!;
    if (byte === 0) return false;
    if (byte < 7 || (byte > 13 && byte < 32 && byte !== 27)) suspicious++;
  }
  return suspicious / length < 0.02;
}

function isoBmffBrands(bytes: Uint8Array) {
  if (bytes.length < 16) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const size = view.getUint32(0);
  if (size < 12 || size > bytes.length) return null;
  const box = asciiOf(bytes.subarray(4, 8), 4);
  if (box !== "ftyp") return null;
  const major = asciiOf(bytes.subarray(8, 12), 4).trim();
  const brands = [major];
  for (let offset = 16; offset + 4 <= Math.min(size, bytes.length); offset += 4)
    brands.push(asciiOf(bytes.subarray(offset, offset + 4), 4).trim());
  return { major, brands };
}

const signatures: SignatureEntry[] = [
  {
    format: "pdf",
    mime: "application/pdf",
    extension: "pdf",
    category: "pdf",
    test: (b) => startsWith(b, [0x25, 0x50, 0x44, 0x46, 0x2d]),
  },
  {
    format: "png",
    mime: "image/png",
    extension: "png",
    category: "image",
    test: (b) =>
      startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  },
  {
    format: "jpeg",
    mime: "image/jpeg",
    extension: "jpg",
    category: "image",
    test: (b) => startsWith(b, [0xff, 0xd8, 0xff]),
  },
  {
    format: "gif",
    mime: "image/gif",
    extension: "gif",
    category: "image",
    test: (b, a) => a.startsWith("GIF87a") || a.startsWith("GIF89a"),
  },
  {
    format: "webp",
    mime: "image/webp",
    extension: "webp",
    category: "image",
    test: (b, a) => a.startsWith("RIFF") && a.slice(8, 12) === "WEBP",
  },
  {
    format: "bmp",
    mime: "image/bmp",
    extension: "bmp",
    category: "image",
    test: (b) => startsWith(b, [0x42, 0x4d]),
  },
  {
    format: "tiff",
    mime: "image/tiff",
    extension: "tiff",
    category: "image",
    test: (b) =>
      startsWith(b, [0x49, 0x49, 0x2a, 0x00]) ||
      startsWith(b, [0x4d, 0x4d, 0x00, 0x2a]),
  },
  {
    format: "ico",
    mime: "image/x-icon",
    extension: "ico",
    category: "image",
    test: (b) => startsWith(b, [0x00, 0x00, 0x01, 0x00]),
  },
  {
    format: "wav",
    mime: "audio/wav",
    extension: "wav",
    category: "audio",
    test: (_b, a) => a.startsWith("RIFF") && a.slice(8, 12) === "WAVE",
  },
  {
    format: "avi",
    mime: "video/x-msvideo",
    extension: "avi",
    category: "video",
    test: (_b, a) => a.startsWith("RIFF") && a.slice(8, 12) === "AVI ",
  },
  {
    format: "aiff",
    mime: "audio/aiff",
    extension: "aiff",
    category: "audio",
    test: (_b, a) => a.startsWith("FORM") && a.slice(8, 12) === "AIFF",
  },
  {
    format: "mp3",
    mime: "audio/mpeg",
    extension: "mp3",
    category: "audio",
    test: (b, a) =>
      a.startsWith("ID3") ||
      (b.length > 2 &&
        b[0] === 0xff &&
        (b[1]! & 0xe0) === 0xe0 &&
        (b[1]! & 0x06) !== 0),
  },
  {
    format: "ogg",
    mime: "audio/ogg",
    extension: "ogg",
    category: "audio",
    test: (b, a) => a.startsWith("OggS"),
  },
  {
    format: "flac",
    mime: "audio/flac",
    extension: "flac",
    category: "audio",
    test: (b, a) => a.startsWith("fLaC"),
  },
  {
    format: "webm",
    mime: "video/webm",
    extension: "webm",
    category: "video",
    test: (b) => startsWith(b, [0x1a, 0x45, 0xdf, 0xa3]),
  },
  {
    format: "zip",
    mime: "application/zip",
    extension: "zip",
    category: "archive",
    test: (b) =>
      startsWith(b, [0x50, 0x4b, 0x03, 0x04]) ||
      startsWith(b, [0x50, 0x4b, 0x05, 0x06]) ||
      startsWith(b, [0x50, 0x4b, 0x07, 0x08]),
  },
  {
    format: "gzip",
    mime: "application/gzip",
    extension: "gz",
    category: "archive",
    test: (b) => startsWith(b, [0x1f, 0x8b, 0x08]),
  },
  {
    format: "7z",
    mime: "application/x-7z-compressed",
    extension: "7z",
    category: "archive",
    test: (b) => startsWith(b, [0x37, 0x7a, 0xbc, 0xaf, 0x27, 0x1c]),
  },
  {
    format: "rar",
    mime: "application/vnd.rar",
    extension: "rar",
    category: "archive",
    test: (b, a) => a.startsWith("Rar!\u001a\u0007"),
  },
  {
    format: "bzip2",
    mime: "application/x-bzip2",
    extension: "bz2",
    category: "archive",
    test: (_b, a) => a.startsWith("BZh"),
  },
  {
    format: "ole",
    mime: "application/x-ole-storage",
    extension: "bin",
    category: "document",
    test: (b) =>
      startsWith(b, [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]),
  },
  {
    format: "wasm",
    mime: "application/wasm",
    extension: "wasm",
    category: "unknown",
    test: (b) => startsWith(b, [0x00, 0x61, 0x73, 0x6d]),
  },
];

function officeFromZip(bytes: Uint8Array): DetectedFormat | null {
  const head = asciiOf(bytes, 65536);
  if (!head.includes("[Content_Types].xml")) return null;
  if (head.includes("word/")) {
    return {
      format: "docx",
      mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      extension: "docx",
      category: "document",
      confidence: "structure",
      declaredMismatch: false,
    };
  }
  if (head.includes("xl/")) {
    return {
      format: "xlsx",
      mime: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      extension: "xlsx",
      category: "document",
      confidence: "structure",
      declaredMismatch: false,
    };
  }
  if (head.includes("ppt/")) {
    return {
      format: "pptx",
      mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      extension: "pptx",
      category: "document",
      confidence: "structure",
      declaredMismatch: false,
    };
  }
  return null;
}

function describeText(bytes: Uint8Array): DetectedFormat | null {
  if (!looksLikeText(bytes)) return null;
  let text = asciiOf(bytes, 65536);
  if (startsWith(bytes, [0xef, 0xbb, 0xbf])) text = text.slice(1);
  const trimmed = text.replace(/^\s+/, "");
  const lower = trimmed.slice(0, 2048).toLowerCase();
  if (lower.startsWith("<?xml") || lower.startsWith("<svg")) {
    if (lower.includes("<svg")) {
      return {
        format: "svg",
        mime: "image/svg+xml",
        extension: "svg",
        category: "image",
        confidence: "structure",
        declaredMismatch: false,
      };
    }
    return {
      format: "xml",
      mime: "application/xml",
      extension: "xml",
      category: "data",
      confidence: "structure",
      declaredMismatch: false,
    };
  }
  if (lower.startsWith("<!doctype html") || lower.startsWith("<html")) {
    return {
      format: "html",
      mime: "text/html",
      extension: "html",
      category: "text",
      confidence: "structure",
      declaredMismatch: false,
    };
  }
  if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
    try {
      JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
      return {
        format: "json",
        mime: "application/json",
        extension: "json",
        category: "data",
        confidence: "structure",
        declaredMismatch: false,
      };
    } catch {
      // Continue to delimiter / text heuristics.
    }
  }
  const lines = trimmed.split(/\r?\n/).slice(0, 6).filter(Boolean);
  if (lines.length >= 2) {
    for (const [delimiter, format, mime, extension] of [
      [",", "csv", "text/csv", "csv"],
      ["\t", "tsv", "text/tab-separated-values", "tsv"],
    ] as const) {
      const counts = lines.map((line) => line.split(delimiter).length);
      if (
        counts[0]! > 1 &&
        counts.every((count) => count === counts[0] && count >= 2)
      ) {
        return {
          format,
          mime,
          extension,
          category: "data",
          confidence: "heuristic",
          declaredMismatch: false,
        };
      }
    }
  }
  if (trimmed.startsWith("<")) {
    return {
      format: "xml",
      mime: "application/xml",
      extension: "xml",
      category: "data",
      confidence: "heuristic",
      declaredMismatch: false,
    };
  }
  return {
    format: "txt",
    mime: "text/plain",
    extension: "txt",
    category: "text",
    confidence: "heuristic",
    declaredMismatch: false,
  };
}

/** Sniff a format from bytes alone using magic numbers and structural checks. */
export function sniffFormat(bytes: Uint8Array): DetectedFormat | null {
  const ascii = asciiOf(bytes, 64);
  const bmff = isoBmffBrands(bytes);
  if (bmff) {
    const brands = bmff.brands.map((brand) => brand.toLowerCase());
    if (brands.some((brand) => ["avif", "avis"].includes(brand))) {
      return {
        format: "avif",
        mime: "image/avif",
        extension: "avif",
        category: "image",
        confidence: "signature",
        declaredMismatch: false,
      };
    }
    if (
      brands.some((brand) =>
        ["heic", "heix", "hevc", "hevx", "mif1", "msf1"].includes(brand),
      )
    ) {
      return {
        format: "heic",
        mime: "image/heic",
        extension: "heic",
        category: "image",
        confidence: "signature",
        declaredMismatch: false,
      };
    }
    if (brands.some((brand) => brand === "qt")) {
      return {
        format: "mov",
        mime: "video/quicktime",
        extension: "mov",
        category: "video",
        confidence: "signature",
        declaredMismatch: false,
      };
    }
    if (brands.some((brand) => ["m4a", "m4b"].includes(brand))) {
      return {
        format: "m4a",
        mime: "audio/mp4",
        extension: "m4a",
        category: "audio",
        confidence: "signature",
        declaredMismatch: false,
      };
    }
    if (
      brands.some((brand) =>
        [
          "isom",
          "iso2",
          "mp41",
          "mp42",
          "avc1",
          "dash",
          "mmp4",
          "3gp4",
        ].includes(brand),
      )
    ) {
      return {
        format: "mp4",
        mime: "video/mp4",
        extension: "mp4",
        category: "video",
        confidence: "signature",
        declaredMismatch: false,
      };
    }
  }
  for (const entry of signatures) {
    if (entry.test(bytes, ascii)) {
      if (entry.format === "zip") {
        const office = officeFromZip(bytes);
        if (office) return office;
      }
      return {
        format: entry.format,
        mime: entry.mime,
        extension: entry.extension,
        category: entry.category,
        confidence: "signature",
        declaredMismatch: false,
      };
    }
  }
  return describeText(bytes);
}

function declaredFromName(name?: string, mime?: string) {
  const ext = name?.includes(".")
    ? name.split(".").pop()!.toLowerCase()
    : undefined;
  const byExt: Record<string, [string, string, FileCategory]> = {
    pdf: ["pdf", "application/pdf", "pdf"],
    png: ["png", "image/png", "image"],
    jpg: ["jpeg", "image/jpeg", "image"],
    jpeg: ["jpeg", "image/jpeg", "image"],
    webp: ["webp", "image/webp", "image"],
    gif: ["gif", "image/gif", "image"],
    svg: ["svg", "image/svg+xml", "image"],
    bmp: ["bmp", "image/bmp", "image"],
    tif: ["tiff", "image/tiff", "image"],
    tiff: ["tiff", "image/tiff", "image"],
    avif: ["avif", "image/avif", "image"],
    heic: ["heic", "image/heic", "image"],
    txt: ["txt", "text/plain", "text"],
    csv: ["csv", "text/csv", "data"],
    tsv: ["tsv", "text/tab-separated-values", "data"],
    json: ["json", "application/json", "data"],
    xml: ["xml", "application/xml", "data"],
    zip: ["zip", "application/zip", "archive"],
    gz: ["gzip", "application/gzip", "archive"],
    mp3: ["mp3", "audio/mpeg", "audio"],
    wav: ["wav", "audio/wav", "audio"],
    ogg: ["ogg", "audio/ogg", "audio"],
    flac: ["flac", "audio/flac", "audio"],
    m4a: ["m4a", "audio/mp4", "audio"],
    mp4: ["mp4", "video/mp4", "video"],
    webm: ["webm", "video/webm", "video"],
    mov: ["mov", "video/quicktime", "video"],
    avi: ["avi", "video/x-msvideo", "video"],
    docx: [
      "docx",
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "document",
    ],
    xlsx: [
      "xlsx",
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "document",
    ],
    pptx: [
      "pptx",
      "application/vnd.openxmlformats-officedocument.presentationml.presentation",
      "document",
    ],
  };
  if (ext && byExt[ext]) {
    const [format, defaultMime, category] = byExt[ext]!;
    return {
      format,
      mime: mime?.trim() || defaultMime,
      extension: ext === "jpeg" || ext === "jpg" ? "jpg" : ext,
      category,
    };
  }
  if (mime) {
    const normalized = mime.toLowerCase().split(";")[0]!.trim();
    const map: Record<string, [string, string, FileCategory]> = {
      "application/pdf": ["pdf", "pdf", "pdf"],
      "image/png": ["png", "png", "image"],
      "image/jpeg": ["jpeg", "jpg", "image"],
      "image/webp": ["webp", "webp", "image"],
      "image/gif": ["gif", "gif", "image"],
      "image/svg+xml": ["svg", "svg", "image"],
      "text/plain": ["txt", "txt", "text"],
      "text/csv": ["csv", "csv", "data"],
      "text/tab-separated-values": ["tsv", "tsv", "data"],
      "application/json": ["json", "json", "data"],
      "application/xml": ["xml", "xml", "data"],
      "text/xml": ["xml", "xml", "data"],
      "application/zip": ["zip", "zip", "archive"],
      "application/pdf ": ["pdf", "pdf", "pdf"],
      "audio/mpeg": ["mp3", "mp3", "audio"],
      "audio/wav": ["wav", "wav", "audio"],
      "video/mp4": ["mp4", "mp4", "video"],
      "video/webm": ["webm", "webm", "video"],
    };
    const entry = map[normalized];
    if (entry) {
      return {
        format: entry[0],
        mime: normalized,
        extension: entry[1],
        category: entry[2],
      };
    }
  }
  return null;
}

function baseMime(mime?: string) {
  return mime?.toLowerCase().split(";")[0]?.trim() ?? "";
}

/**
 * Detect the actual file format. Never trusts filename or browser MIME alone;
 * declared values are used only as a hint when content is unavailable.
 */
export function detectFileFormat(input: DetectInput): DetectedFormat {
  const declared = declaredFromName(input.name, input.mime);
  const sniffed =
    input.bytes && input.bytes.length > 0 ? sniffFormat(input.bytes) : null;
  if (sniffed) {
    const declaredMime = baseMime(input.mime || declared?.mime);
    const mismatch = Boolean(
      declaredMime &&
      declaredMime !== "application/octet-stream" &&
      declaredMime !== sniffed.mime &&
      !(sniffed.format === "txt" && declaredMime.startsWith("text/")),
    );
    return { ...sniffed, declaredMismatch: mismatch };
  }
  if (declared) {
    return {
      format: declared.format,
      mime: declared.mime,
      extension: declared.extension,
      category: declared.category,
      confidence: "declared",
      declaredMismatch: false,
    };
  }
  return {
    format: "unknown",
    mime: baseMime(input.mime) || "application/octet-stream",
    extension: "bin",
    category: "unknown",
    confidence: "declared",
    declaredMismatch: false,
  };
}

const FORMAT_CAPABILITIES: Record<
  string,
  {
    detected: boolean;
    readable: boolean;
    editable: boolean;
    convertible: boolean;
  }
> = {
  pdf: { detected: true, readable: true, editable: true, convertible: false },
  png: { detected: true, readable: true, editable: true, convertible: true },
  jpeg: { detected: true, readable: true, editable: true, convertible: true },
  webp: { detected: true, readable: true, editable: true, convertible: true },
  gif: { detected: true, readable: true, editable: false, convertible: false },
  bmp: { detected: true, readable: false, editable: false, convertible: false },
  svg: { detected: true, readable: false, editable: false, convertible: false },
  tiff: {
    detected: true,
    readable: false,
    editable: false,
    convertible: false,
  },
  avif: {
    detected: true,
    readable: false,
    editable: false,
    convertible: false,
  },
  heic: {
    detected: true,
    readable: false,
    editable: false,
    convertible: false,
  },
  txt: { detected: true, readable: true, editable: true, convertible: true },
  csv: { detected: true, readable: true, editable: true, convertible: true },
  tsv: { detected: true, readable: true, editable: true, convertible: true },
  json: { detected: true, readable: true, editable: true, convertible: true },
  xml: { detected: true, readable: true, editable: true, convertible: true },
  zip: { detected: true, readable: true, editable: false, convertible: false },
  gzip: { detected: true, readable: true, editable: false, convertible: false },
  wav: { detected: true, readable: true, editable: true, convertible: false },
  mp3: { detected: true, readable: true, editable: false, convertible: false },
  mp4: { detected: true, readable: true, editable: false, convertible: false },
  webm: { detected: true, readable: true, editable: false, convertible: false },
  docx: {
    detected: true,
    readable: false,
    editable: false,
    convertible: false,
  },
  xlsx: {
    detected: true,
    readable: false,
    editable: false,
    convertible: false,
  },
  pptx: {
    detected: true,
    readable: false,
    editable: false,
    convertible: false,
  },
};

/** Distinguish detected / readable / editable / convertible support honestly. */
export function formatCapabilities(format: string) {
  return (
    FORMAT_CAPABILITIES[format] ?? {
      detected: true,
      readable: false,
      editable: false,
      convertible: false,
    }
  );
}

export type ValidationIssue = {
  code: string;
  severity: "error" | "warning";
  message: string;
  field?: string;
};

export type ValidationCheckSet = {
  pdfStructure?: boolean;
  imageStructure?: boolean;
  json?: boolean;
  xml?: boolean;
  svgSafety?: boolean;
  zipSafety?: boolean;
  textEncoding?: boolean;
};

export type FileValidationPolicy = {
  id: string;
  label: string;
  allowedFormats?: readonly string[];
  allowedCategories?: readonly FileCategory[];
  allowedMimeTypes?: readonly string[];
  maxBytes: number;
  minBytes?: number;
  allowEmpty?: boolean;
  maxFiles?: number;
  rejectMismatch?: boolean;
  requireMagic?: boolean;
  checks?: ValidationCheckSet;
};

export const FILE_POLICIES: Record<string, FileValidationPolicy> = {
  any: {
    id: "any",
    label: "Any file",
    maxBytes: 16 * 1024 * 1024,
    maxFiles: 20,
    checks: {},
  },
  pdf: {
    id: "pdf",
    label: "PDF document",
    allowedFormats: ["pdf"],
    allowedCategories: ["pdf"],
    maxBytes: 16 * 1024 * 1024,
    rejectMismatch: true,
    checks: { pdfStructure: true },
  },
  image: {
    id: "image",
    label: "Image file",
    allowedFormats: [
      "png",
      "jpeg",
      "webp",
      "gif",
      "bmp",
      "tiff",
      "avif",
      "heic",
    ],
    allowedCategories: ["image"],
    maxBytes: 16 * 1024 * 1024,
    rejectMismatch: true,
    checks: { imageStructure: true },
  },
  "image-raster": {
    id: "image-raster",
    label: "Raster image",
    allowedFormats: ["png", "jpeg", "webp"],
    allowedCategories: ["image"],
    maxBytes: 16 * 1024 * 1024,
    rejectMismatch: true,
    checks: { imageStructure: true },
  },
  data: {
    id: "data",
    label: "Structured data",
    allowedFormats: ["csv", "tsv", "json", "xml"],
    allowedCategories: ["data"],
    maxBytes: 16 * 1024 * 1024,
    rejectMismatch: true,
    checks: { json: true, xml: true },
  },
  text: {
    id: "text",
    label: "Text",
    allowedFormats: ["txt", "csv", "tsv", "json", "xml", "svg", "html"],
    allowedCategories: ["text", "data"],
    maxBytes: 16 * 1024 * 1024,
    checks: { textEncoding: true, svgSafety: true, xml: true },
  },
  archive: {
    id: "archive",
    label: "Archive",
    allowedFormats: ["zip", "gzip"],
    allowedCategories: ["archive"],
    maxBytes: 16 * 1024 * 1024,
    rejectMismatch: true,
    checks: { zipSafety: true },
  },
  media: {
    id: "media",
    label: "Audio or video",
    allowedFormats: [
      "wav",
      "mp3",
      "ogg",
      "flac",
      "m4a",
      "mp4",
      "webm",
      "mov",
      "avi",
    ],
    allowedCategories: ["audio", "video"],
    maxBytes: 16 * 1024 * 1024,
    rejectMismatch: true,
  },
  office: {
    id: "office",
    label: "Office document",
    allowedFormats: ["docx", "xlsx", "pptx"],
    allowedCategories: ["document"],
    maxBytes: 16 * 1024 * 1024,
    rejectMismatch: true,
    checks: { zipSafety: true },
  },
};

export type ValidationResult = {
  valid: boolean;
  policyId: string;
  detected: DetectedFormat;
  issues: ValidationIssue[];
  capabilities: ReturnType<typeof formatCapabilities>;
};

const parserError = (
  code: string,
  message: string,
  field?: string,
): ValidationIssue => ({
  code,
  severity: "error",
  message,
  field,
});

function validateImageStructure(
  bytes: Uint8Array,
  format: string,
): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  if (format === "png") {
    if (
      bytes.length < 33 ||
      bytes[12] !== 0x49 ||
      bytes[13] !== 0x48 ||
      bytes[14] !== 0x44 ||
      bytes[15] !== 0x52
    ) {
      issues.push(
        parserError("CORRUPT_IMAGE", "PNG is missing a valid IHDR header."),
      );
      return issues;
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const width = view.getUint32(16);
    const height = view.getUint32(20);
    if (!width || !height || width > 100_000 || height > 100_000)
      issues.push(parserError("CORRUPT_IMAGE", "PNG dimensions are invalid."));
  } else if (format === "jpeg") {
    if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8)
      issues.push(parserError("CORRUPT_IMAGE", "JPEG signature is invalid."));
    else if (
      !bytes.some((value) => value === 0xff) ||
      bytes[bytes.length - 1] === undefined
    )
      issues.push(parserError("CORRUPT_IMAGE", "JPEG data is incomplete."));
  } else if (format === "gif") {
    if (bytes.length < 14)
      issues.push(parserError("CORRUPT_IMAGE", "GIF data is too short."));
  } else if (format === "webp") {
    if (bytes.length < 20)
      issues.push(parserError("CORRUPT_IMAGE", "WebP data is too short."));
  }
  return issues;
}

function validatePdfStructure(bytes: Uint8Array): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const head = asciiOf(bytes, 8);
  if (!head.startsWith("%PDF-"))
    issues.push(parserError("INVALID_PDF", "File does not start with %PDF-."));
  const tailLength = Math.min(bytes.length, 4096);
  const tail = asciiOf(bytes.subarray(bytes.length - tailLength), tailLength);
  if (!tail.includes("%%EOF"))
    issues.push(
      parserError(
        "INVALID_PDF",
        "PDF is truncated or missing an end-of-file marker.",
      ),
    );
  return issues;
}

function validateXmlSafety(bytes: Uint8Array): ValidationIssue[] {
  const text = new TextDecoder("utf-8", { fatal: false }).decode(
    bytes.subarray(0, Math.min(bytes.length, 512 * 1024)),
  );
  const issues: ValidationIssue[] = [];
  if (/<!DOCTYPE/i.test(text) || /<!ENTITY/i.test(text))
    issues.push(
      parserError(
        "UNSAFE_XML",
        "XML declarations with DOCTYPE or ENTITY are not allowed.",
      ),
    );
  const lower = text.slice(0, 4096).toLowerCase();
  if (lower.includes("<svg")) {
    if (/<script\b/i.test(text))
      issues.push(
        parserError("UNSAFE_SVG", "SVG files containing scripts are rejected."),
      );
    if (/\son[a-z]+\s*=/i.test(text))
      issues.push(
        parserError("UNSAFE_SVG", "SVG event-handler attributes are rejected."),
      );
    if (/javascript\s*:/i.test(text) || /data:text\/html/i.test(text))
      issues.push(
        parserError("UNSAFE_SVG", "SVG contains an unsafe URL scheme."),
      );
    if (/<!ENTITY|<!DOCTYPE/i.test(text))
      issues.push(
        parserError("UNSAFE_SVG", "SVG with DOCTYPE or ENTITY is rejected."),
      );
  }
  return issues;
}

function validateZipSafety(bytes: Uint8Array): ValidationIssue[] {
  const issues: ValidationIssue[] = [];
  const head = asciiOf(bytes, 65536);
  if (/\.\.\//.test(head) || /\.\.\\/.test(head))
    issues.push(
      parserError(
        "UNSAFE_ARCHIVE",
        "Archive contains a parent-traversal path.",
      ),
    );
  if (/(?:^|[\s\0])\/(?:[^\0]*\.\.)/.test(head))
    issues.push(
      parserError("UNSAFE_ARCHIVE", "Archive contains an absolute path."),
    );
  return issues;
}

/**
 * Validate a file using content signatures, structure checks and a policy.
 * Never relies on the filename or browser-reported MIME type alone.
 */
export function validateFile(
  input: DetectInput,
  policy: FileValidationPolicy = FILE_POLICIES.any!,
): ValidationResult {
  const bytes = input.bytes ?? new Uint8Array();
  const detected = detectFileFormat(input);
  const issues: ValidationIssue[] = [];
  const size = input.bytes?.length ?? 0;

  if (!input.bytes)
    issues.push(
      parserError(
        "MISSING_CONTENT",
        "File content is required for validation.",
      ),
    );
  if (size > policy.maxBytes)
    issues.push(
      parserError(
        "FILE_TOO_LARGE",
        `File is ${size} bytes; maximum is ${policy.maxBytes} bytes.`,
      ),
    );
  if (size < (policy.minBytes ?? 0))
    issues.push(
      parserError(
        "FILE_TOO_SMALL",
        `File is smaller than the minimum of ${policy.minBytes} bytes.`,
      ),
    );
  if (size === 0 && !policy.allowEmpty)
    issues.push(parserError("EMPTY_FILE", "File is empty."));
  if (policy.requireMagic && detected.confidence === "declared")
    issues.push(
      parserError(
        "UNRECOGNIZED_FORMAT",
        "File content does not match a recognized format signature.",
      ),
    );
  if (detected.format === "unknown")
    issues.push(
      parserError(
        "UNSUPPORTED_FORMAT",
        "The file format could not be recognized from its contents.",
      ),
    );
  if (policy.allowedFormats && !policy.allowedFormats.includes(detected.format))
    issues.push(
      parserError(
        "UNSUPPORTED_FORMAT",
        `Format “${detected.format}” is not allowed for ${policy.label}.`,
      ),
    );
  if (
    policy.allowedCategories &&
    !policy.allowedCategories.includes(detected.category)
  )
    issues.push(
      parserError(
        "UNSUPPORTED_CATEGORY",
        `File category “${detected.category}” is not allowed for ${policy.label}.`,
      ),
    );
  if (
    policy.allowedMimeTypes &&
    !policy.allowedMimeTypes.includes(detected.mime)
  )
    issues.push(
      parserError(
        "UNSUPPORTED_MIME",
        `Detected MIME type “${detected.mime}” is not allowed.`,
      ),
    );
  if (policy.rejectMismatch && detected.declaredMismatch)
    issues.push(
      parserError(
        "MIME_MISMATCH",
        "The file contents do not match its declared name or MIME type.",
      ),
    );

  const checks = policy.checks ?? {};
  if (checks.pdfStructure && detected.format === "pdf")
    issues.push(...validatePdfStructure(bytes));
  if (
    checks.imageStructure &&
    ["png", "jpeg", "gif", "webp"].includes(detected.format)
  )
    issues.push(...validateImageStructure(bytes, detected.format));
  if (checks.json && detected.format === "json") {
    try {
      JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    } catch {
      issues.push(
        parserError("INVALID_JSON", "JSON content could not be parsed."),
      );
    }
  }
  if (
    (checks.xml || checks.svgSafety) &&
    (detected.format === "xml" || detected.format === "svg")
  )
    issues.push(...validateXmlSafety(bytes));
  if (checks.svgSafety && detected.format === "svg") {
    // Always run SVG safety even when xml flag is off.
    const extra = validateXmlSafety(bytes).filter((i) => !issues.includes(i));
    issues.push(...extra);
  }
  if (
    checks.zipSafety &&
    (detected.format === "zip" ||
      detected.format === "docx" ||
      detected.format === "xlsx" ||
      detected.format === "pptx" ||
      detected.format === "gzip")
  )
    issues.push(...validateZipSafety(bytes));
  if (checks.textEncoding && detected.category === "text") {
    try {
      new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    } catch {
      issues.push(
        parserError(
          "INVALID_ENCODING",
          "Text is not valid UTF-8. Convert the encoding first.",
        ),
      );
    }
  }

  return {
    valid: !issues.some((issue) => issue.severity === "error"),
    policyId: policy.id,
    detected,
    issues,
    capabilities: formatCapabilities(detected.format),
  };
}

/* Safe filenames */

const RESERVED_WINDOWS = /^(?:con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\..*)?$/i;

export type SafeNameOptions = {
  fallback?: string;
  maxLength?: number;
  preserveExtension?: boolean;
};

/** Produce a cross-platform safe filename without path separators or control chars. */
export function sanitizeFilename(
  name: string,
  options: SafeNameOptions = {},
): string {
  const fallback = options.fallback ?? "file";
  const maxLength = options.maxLength ?? 120;
  const preserveExtension = options.preserveExtension ?? true;
  let value = String(name ?? "")
    .normalize("NFKC")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .replace(/[\\/]/g, "-")
    .replace(/[<>:"|?*]/g, "-")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\.+/, "")
    .replace(/[. ]+$/g, "");
  if (!value) value = fallback;
  if (RESERVED_WINDOWS.test(value)) value = `file-${value}`;
  if (value.length > maxLength) {
    if (preserveExtension) {
      const dot = value.lastIndexOf(".");
      if (dot > 0 && value.length - dot <= 16) {
        const ext = value.slice(dot);
        value = `${value.slice(0, maxLength - ext.length)}${ext}`;
      } else value = value.slice(0, maxLength);
    } else value = value.slice(0, maxLength);
  }
  return value.replace(/[. ]+$/g, "") || fallback;
}

export function fileExtension(name: string, fallback = "bin") {
  const clean = sanitizeFilename(name);
  const dot = clean.lastIndexOf(".");
  if (dot <= 0 || dot === clean.length - 1) return fallback;
  return clean
    .slice(dot + 1)
    .toLowerCase()
    .slice(0, 12);
}

export function ensureExtension(filename: string, extension: string) {
  const safe = sanitizeFilename(filename);
  const normalized = extension.replace(/^\./, "").toLowerCase();
  if (!normalized) return safe;
  return safe.toLowerCase().endsWith(`.${normalized}`)
    ? safe
    : `${safe}.${normalized}`;
}

/* Byte helpers */

export function toUint8Array(
  value: Uint8Array | ArrayLike<number> | ArrayBuffer,
): Uint8Array {
  if (value instanceof Uint8Array) return value;
  if (value instanceof ArrayBuffer) return new Uint8Array(value);
  return Uint8Array.from(value);
}

export function utf8Bytes(text: string) {
  return new TextEncoder().encode(text);
}

export function decodeUtf8(bytes: Uint8Array, fatal = true) {
  return new TextDecoder("utf-8", { fatal }).decode(bytes);
}

export function checksumSha256(bytes: Uint8Array) {
  return bytesToHex(sha256(bytes));
}

export function createFileReference(input: {
  id?: string;
  name: string;
  bytes?: Uint8Array;
  mime?: string;
  source?: FileSource;
  storage?: FileStorageLocation;
  storageKey?: string;
  ownerId?: string;
  temporary?: boolean;
  expiresAt?: number;
  lastModified?: number;
  checksum?: boolean;
  metadata?: Record<string, unknown>;
}): UniversalFileReference {
  const bytes = input.bytes;
  const detected = detectFileFormat({
    bytes,
    name: input.name,
    mime: input.mime,
  });
  const size = bytes?.length ?? 0;
  return {
    id: input.id ?? randomId(),
    name: input.name,
    safeName: sanitizeFilename(input.name),
    declaredMime: input.mime ?? "application/octet-stream",
    mime: detected.mime,
    format: detected.format,
    extension: detected.extension,
    category: detected.category,
    size,
    lastModified: input.lastModified,
    source: input.source ?? "memory",
    storage: input.storage ?? (bytes ? "memory" : "remote"),
    storageKey: input.storageKey,
    ownerId: input.ownerId,
    temporary: input.temporary ?? true,
    expiresAt: input.expiresAt,
    checksum: input.checksum && bytes ? checksumSha256(bytes) : undefined,
    metadata: input.metadata,
    bytes,
  };
}

let idCounter = 0;
export function randomId(prefix = "file") {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj && typeof cryptoObj.randomUUID === "function")
    return `${prefix}_${cryptoObj.randomUUID()}`;
  idCounter += 1;
  return `${prefix}_${Date.now().toString(36)}_${idCounter.toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

/* Temporary storage contract + memory adapter */

export type TempFileRecord = {
  id: string;
  name: string;
  safeName: string;
  mime: string;
  format: string;
  size: number;
  ownerId: string;
  createdAt: number;
  expiresAt: number;
  bytes: Uint8Array;
  metadata?: Record<string, unknown>;
};

export type TempStorageAdapter = {
  put(input: {
    bytes: Uint8Array;
    name: string;
    mime?: string;
    ownerId: string;
    ttlMs?: number;
    metadata?: Record<string, unknown>;
  }): Promise<TempFileRecord>;
  get(id: string, ownerId: string): Promise<TempFileRecord | null>;
  delete(id: string, ownerId: string): Promise<boolean>;
  list(ownerId: string): Promise<Omit<TempFileRecord, "bytes">[]>;
  cleanup(now?: number): Promise<{ removed: number; freedBytes: number }>;
  stats(ownerId?: string): Promise<{
    count: number;
    bytes: number;
    maxBytes: number;
    maxEntries: number;
  }>;
  clearOwner(ownerId: string): Promise<number>;
};

export type TempStoreOptions = {
  maxTotalBytes?: number;
  maxEntryBytes?: number;
  maxEntries?: number;
  defaultTtlMs?: number;
  now?: () => number;
};

/** In-memory temporary store with ownership, quotas, TTL and cleanup. */
export function createMemoryTempStore(
  options: TempStoreOptions = {},
): TempStorageAdapter & {
  readSync(id: string, ownerId: string): Uint8Array | null;
} {
  const maxTotalBytes = options.maxTotalBytes ?? 64 * 1024 * 1024;
  const maxEntryBytes = options.maxEntryBytes ?? 16 * 1024 * 1024;
  const maxEntries = options.maxEntries ?? 200;
  const defaultTtlMs = options.defaultTtlMs ?? 30 * 60 * 1000;
  const clock = options.now ?? (() => Date.now());
  const records = new Map<string, TempFileRecord>();

  const cleanup = async (now = clock()) => {
    let removed = 0;
    let freedBytes = 0;
    for (const [id, record] of records) {
      if (record.expiresAt <= now) {
        freedBytes += record.size;
        records.delete(id);
        removed++;
      }
    }
    return { removed, freedBytes };
  };

  const occupied = () => {
    let bytes = 0;
    for (const record of records.values()) bytes += record.size;
    return bytes;
  };

  const metaOf = (record: TempFileRecord) => {
    const meta = { ...record } as Partial<TempFileRecord>;
    delete meta.bytes;
    return meta as Omit<TempFileRecord, "bytes">;
  };

  return {
    async put(input) {
      await cleanup();
      const bytes = toUint8Array(input.bytes);
      if (bytes.length > maxEntryBytes)
        throw new Error(`Temporary file exceeds ${maxEntryBytes} bytes.`);
      if (records.size >= maxEntries)
        throw new Error("Temporary storage is full.");
      if (occupied() + bytes.length > maxTotalBytes) {
        await cleanup();
        if (occupied() + bytes.length > maxTotalBytes)
          throw new Error("Temporary storage quota exceeded.");
      }
      const detected = detectFileFormat({
        bytes,
        name: input.name,
        mime: input.mime,
      });
      const now = clock();
      const id = randomId("tmp");
      const record: TempFileRecord = {
        id,
        name: input.name,
        safeName: sanitizeFilename(input.name),
        mime: detected.mime,
        format: detected.format,
        size: bytes.length,
        ownerId: input.ownerId,
        createdAt: now,
        expiresAt: now + (input.ttlMs ?? defaultTtlMs),
        bytes,
        metadata: input.metadata,
      };
      records.set(id, record);
      return record;
    },
    async get(id, ownerId) {
      await cleanup();
      const record = records.get(id);
      if (!record || record.ownerId !== ownerId) return null;
      return record;
    },
    readSync(id, ownerId) {
      const record = records.get(id);
      if (!record || record.ownerId !== ownerId) return null;
      if (record.expiresAt <= clock()) {
        records.delete(id);
        return null;
      }
      return record.bytes;
    },
    async delete(id, ownerId) {
      const record = records.get(id);
      if (!record || record.ownerId !== ownerId) return false;
      records.delete(id);
      return true;
    },
    async list(ownerId) {
      await cleanup();
      return [...records.values()]
        .filter((record) => record.ownerId === ownerId)
        .sort((a, b) => b.createdAt - a.createdAt)
        .map(metaOf);
    },
    cleanup: async (now = clock()) => cleanup(now),
    async stats(ownerId) {
      await cleanup();
      const owned = [...records.values()].filter(
        (record) => !ownerId || record.ownerId === ownerId,
      );
      return {
        count: owned.length,
        bytes: owned.reduce((sum, record) => sum + record.size, 0),
        maxBytes: maxTotalBytes,
        maxEntries,
      };
    },
    async clearOwner(ownerId) {
      let removed = 0;
      for (const [id, record] of records) {
        if (record.ownerId === ownerId) {
          records.delete(id);
          removed++;
        }
      }
      return removed;
    },
  };
}

/** Periodic cleanup helper for browser/node stores. */
export function startCleanupTimer(
  store: Pick<TempStorageAdapter, "cleanup">,
  intervalMs = 60_000,
): () => void {
  const timer = setInterval(() => {
    void store.cleanup();
  }, intervalMs);
  const unref = (timer as { unref?: () => void }).unref;
  if (typeof unref === "function") unref.call(timer);
  return () => clearInterval(timer);
}

/* Preview + export contracts */

export type PreviewKind =
  | "image"
  | "pdf"
  | "text"
  | "json"
  | "csv"
  | "audio"
  | "video"
  | "download-only";

export function previewKindForFormat(format: string): PreviewKind {
  if (["png", "jpeg", "webp", "gif", "bmp", "avif", "svg"].includes(format))
    return "image";
  if (format === "pdf") return "pdf";
  if (format === "json") return "json";
  if (format === "csv" || format === "tsv") return "csv";
  if (["mp3", "wav", "ogg", "flac", "m4a"].includes(format)) return "audio";
  if (["mp4", "webm", "mov"].includes(format)) return "video";
  if (["txt", "xml", "tsv"].includes(format)) return "text";
  return "download-only";
}

export type DownloadDescriptor = {
  id: string;
  filename: string;
  mime: string;
  size: number;
  source: "blob" | "url" | "bytes" | "remote";
  bytes?: Uint8Array;
  url?: string;
  expiresAt?: number;
};

export type DownloadManagerOptions = {
  createObjectUrl: (blob: Blob) => string;
  revokeObjectUrl: (url: string) => void;
  triggerDownload: (url: string, filename: string) => void;
  maxBatchFiles?: number;
  packageFiles?: (
    files: { name: string; bytes: Uint8Array }[],
  ) => Promise<Uint8Array>;
};

/**
 * Centralized export manager. Object URLs are always revoked after the browser
 * has started the download and never persisted or logged.
 */
export function createDownloadManager(options: DownloadManagerOptions) {
  const active = new Set<string>();
  const createdBlobs = new Set<string>();

  function downloadBytes(filename: string, mime: string, bytes: Uint8Array) {
    const blob = new Blob([bytes as unknown as BlobPart], { type: mime });
    const url = options.createObjectUrl(blob);
    active.add(url);
    createdBlobs.add(url);
    try {
      options.triggerDownload(
        url,
        ensureExtension(sanitizeFilename(filename), extensionForMime(mime)),
      );
    } finally {
      setTimeout(() => {
        if (createdBlobs.has(url)) {
          options.revokeObjectUrl(url);
          createdBlobs.delete(url);
          active.delete(url);
        }
      }, 1500);
    }
  }

  return {
    downloadBytes,
    downloadText(filename: string, mime: string, text: string) {
      downloadBytes(filename, mime, new TextEncoder().encode(text));
    },
    async downloadFiles(
      files: { name: string; bytes: Uint8Array; mime?: string }[],
      archiveName = "utilora-files",
    ) {
      if (files.length === 0) throw new Error("No files to download.");
      if (files.length === 1 && files[0]) {
        downloadBytes(
          files[0].name,
          files[0].mime ?? "application/octet-stream",
          files[0].bytes,
        );
        return { kind: "single" as const, filename: files[0].name };
      }
      if (!options.packageFiles)
        throw new Error("ZIP packaging is not configured for batch downloads.");
      if (files.length > (options.maxBatchFiles ?? 50))
        throw new Error("Too many files for a batch download.");
      const packageBytes = await options.packageFiles(
        files.map((file) => ({
          name: sanitizeFilename(file.name),
          bytes: file.bytes,
        })),
      );
      const filename = ensureExtension(archiveName, "zip");
      downloadBytes(filename, "application/zip", packageBytes);
      return { kind: "zip" as const, filename };
    },
    releaseAll() {
      for (const url of createdBlobs) options.revokeObjectUrl(url);
      createdBlobs.clear();
      active.clear();
    },
    activeCount() {
      return active.size;
    },
  };
}

const mimeExtensions: Record<string, string> = {
  "application/pdf": "pdf",
  "application/json": "json",
  "application/zip": "zip",
  "application/gzip": "gz",
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/svg+xml": "svg",
  "text/plain": "txt",
  "text/csv": "csv",
  "audio/mpeg": "mp3",
  "audio/wav": "wav",
  "video/mp4": "mp4",
};

export function extensionForMime(mime: string) {
  return mimeExtensions[mime.toLowerCase().split(";")[0]!.trim()] ?? "";
}

/** Escape CSV cells safely for spreadsheet exports (formula-injection guard). */
export function csvEscapeCell(value: unknown, neutralizeFormula = true) {
  let text = value === null || value === undefined ? "" : String(value);
  if (neutralizeFormula && /^[=+\-@\t\r]/.test(text)) text = `'${text}`;
  if (/[",\r\n]/.test(text)) text = `"${text.replace(/"/g, '""')}"`;
  return text;
}

export * from "./checksums.ts";
export * from "./binary.ts";
export * from "./icon-containers.ts";
