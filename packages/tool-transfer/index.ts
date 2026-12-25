import {
  detectFileFormat,
  randomId,
  sanitizeFilename,
  toUint8Array,
} from "@utilora/file-core";
import {
  catalogTools as registry,
  getCatalogTool as getTool,
} from "@utilora/tool-registry/catalog";

export type TransferKind =
  "file" | "files" | "text" | "json" | "number" | "table";

export type TransferFile = {
  name: string;
  mime: string;
  format: string;
  bytes: Uint8Array;
  size: number;
};

export type TransferPayload =
  | { kind: "file"; file: TransferFile; label?: string }
  | { kind: "files"; files: TransferFile[]; label?: string }
  | { kind: "text"; text: string; label?: string; format?: string }
  | { kind: "json"; value: unknown; label?: string }
  | { kind: "number"; value: number; unit?: string; label?: string }
  | {
      kind: "table";
      columns: string[];
      rows: Record<string, unknown>[];
      label?: string;
    };

export type TransferRecord = {
  id: string;
  ownerId: string;
  sourceToolId: string | null;
  createdAt: number;
  expiresAt: number;
  payload: TransferPayload;
};

export class TransferError extends Error {
  code: string;
  constructor(code: string, message: string) {
    super(message);
    this.name = "TransferError";
    this.code = code;
  }
}

export type TransferStoreOptions = {
  maxEntries?: number;
  maxTotalBytes?: number;
  defaultTtlMs?: number;
  now?: () => number;
};

export type TransferStore = {
  put(input: {
    ownerId: string;
    payload: TransferPayload;
    sourceToolId?: string | null;
    ttlMs?: number;
    id?: string;
  }): TransferRecord;
  get(id: string, ownerId: string): TransferRecord | null;
  delete(id: string, ownerId: string): boolean;
  cleanup(now?: number): { removed: number; freedBytes: number };
  list(ownerId: string): Omit<TransferRecord, "payload">[];
  clearOwner(ownerId: string): number;
  stats(ownerId?: string): { count: number; bytes: number };
};

function payloadBytes(payload: TransferPayload): number {
  if (payload.kind === "file") return payload.file.bytes.length;
  if (payload.kind === "files")
    return payload.files.reduce((sum, file) => sum + file.bytes.length, 0);
  if (payload.kind === "text") return payload.text.length * 2;
  return 256;
}

/**
 * In-memory, owner-scoped, expiring transfer store. Files never receive public
 * URLs; a transfer id is only usable by the same local owner/session.
 */
export function createTransferStore(
  options: TransferStoreOptions = {},
): TransferStore {
  const maxEntries = options.maxEntries ?? 80;
  const maxTotalBytes = options.maxTotalBytes ?? 128 * 1024 * 1024;
  const defaultTtlMs = options.defaultTtlMs ?? 30 * 60 * 1000;
  const clock = options.now ?? (() => Date.now());
  const records = new Map<string, TransferRecord>();

  const cleanup = (now = clock()) => {
    let removed = 0;
    let freedBytes = 0;
    for (const [id, record] of records) {
      if (record.expiresAt <= now) {
        freedBytes += payloadBytes(record.payload);
        records.delete(id);
        removed++;
      }
    }
    return { removed, freedBytes };
  };

  return {
    put(input) {
      cleanup();
      if (records.size >= maxEntries)
        throw new TransferError(
          "TRANSFER_LIMIT",
          "Too many temporary transfers are open. Close one or wait for expiry.",
        );
      const bytes = payloadBytes(input.payload);
      const total = [...records.values()].reduce(
        (sum, record) => sum + payloadBytes(record.payload),
        0,
      );
      if (total + bytes > maxTotalBytes)
        throw new TransferError(
          "TRANSFER_QUOTA",
          "Temporary transfer storage is full.",
        );
      const now = clock();
      const record: TransferRecord = {
        id: input.id ?? randomId("transfer"),
        ownerId: input.ownerId,
        sourceToolId: input.sourceToolId ?? null,
        createdAt: now,
        expiresAt: now + (input.ttlMs ?? defaultTtlMs),
        payload: input.payload,
      };
      records.set(record.id, record);
      return record;
    },
    get(id, ownerId) {
      cleanup();
      const record = records.get(id);
      if (!record) return null;
      if (record.ownerId !== ownerId) return null;
      return record;
    },
    delete(id, ownerId) {
      const record = records.get(id);
      if (!record || record.ownerId !== ownerId) return false;
      return records.delete(id);
    },
    cleanup,
    list(ownerId) {
      cleanup();
      return [...records.values()]
        .filter((record) => record.ownerId === ownerId)
        .map((record) => {
          const meta = { ...record } as Partial<TransferRecord>;
          delete meta.payload;
          return meta as Omit<TransferRecord, "payload">;
        });
    },
    clearOwner(ownerId) {
      let removed = 0;
      for (const [id, record] of records) {
        if (record.ownerId === ownerId) {
          records.delete(id);
          removed++;
        }
      }
      return removed;
    },
    stats(ownerId) {
      cleanup();
      const owned = [...records.values()].filter(
        (record) => !ownerId || record.ownerId === ownerId,
      );
      return {
        count: owned.length,
        bytes: owned.reduce(
          (sum, record) => sum + payloadBytes(record.payload),
          0,
        ),
      };
    },
  };
}

export function transferFromFile(file: {
  name: string;
  mime?: string;
  bytes: Uint8Array;
  sourceToolId?: string | null;
}): TransferPayload {
  const bytes = toUint8Array(file.bytes);
  const detected = detectFileFormat({
    bytes,
    name: file.name,
    mime: file.mime,
  });
  return {
    kind: "file",
    file: {
      name: sanitizeFilename(file.name),
      mime: detected.mime,
      format: detected.format,
      bytes,
      size: bytes.length,
    },
    label: file.name,
  };
}

type ToolMapping = {
  accepts: TransferKind[];
  formats?: string[];
  label: string;
  /** Build input for the target tool. File bytes are placed by caller via fileRefs. */
  map: (record: TransferRecord) => {
    inputs: Record<string, unknown>;
    fileField?: "fileId" | "bytes" | "files";
    files?: TransferFile[];
    legacyBytes?: boolean;
  } | null;
};

const fileInput = (field: "fileId" | "bytes") => (record: TransferRecord) => {
  if (record.payload.kind === "file")
    return { inputs: {}, fileField: field, files: [record.payload.file] };
  if (record.payload.kind === "files" && record.payload.files[0])
    return { inputs: {}, fileField: field, files: [record.payload.files[0]] };
  return null;
};

const filesInput = (record: TransferRecord) =>
  record.payload.kind === "files"
    ? {
        inputs: {},
        fileField: "files" as const,
        files: record.payload.files,
      }
    : null;

const textInput =
  (field: string, requireFormat?: string[]) => (record: TransferRecord) => {
    if (record.payload.kind === "text")
      return { inputs: { [field]: record.payload.text } };
    if (record.payload.kind === "file") {
      const file = record.payload.file;
      if (
        file.format === "png" ||
        file.format === "jpeg" ||
        file.format === "pdf" ||
        file.format === "zip" ||
        file.format === "gzip"
      )
        return null;
      if (requireFormat && !requireFormat.includes(file.format)) return null;
      if (
        !["txt", "csv", "tsv", "json", "xml", "svg", "html"].includes(
          file.format,
        ) &&
        !requireFormat
      )
        return null;
      return {
        inputs: {
          [field]: new TextDecoder("utf-8", { fatal: false }).decode(
            file.bytes,
          ),
        },
      };
    }
    if (record.payload.kind === "json" && requireFormat?.includes("json"))
      return {
        inputs: { [field]: JSON.stringify(record.payload.value, null, 2) },
      };
    return null;
  };

/**
 * Compatibility map for reference tools. Only tool ids that exist and are
 * genuinely implemented appear; discovery filters against the live registry.
 */
export const TRANSFER_MAPPINGS: Record<string, ToolMapping> = {
  image_resizer: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "heic"],
    label: "Resize this image",
    map: fileInput("fileId"),
  },
  image_compressor: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp"],
    label: "Compress this image",
    map: fileInput("fileId"),
  },
  image_converter: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "heic"],
    label: "Convert this image",
    map: fileInput("fileId"),
  },
  image_cropper: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "heic"],
    label: "Crop this image",
    map: fileInput("fileId"),
  },
  compress_jpg: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Compress this JPG",
    map: fileInput("fileId"),
  },
  compress_png: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Optimize this PNG",
    map: fileInput("fileId"),
  },
  compress_webp: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Compress this WebP",
    map: fileInput("fileId"),
  },
  compress_avif: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Compress this AVIF",
    map: fileInput("fileId"),
  },
  compress_gif: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif"],
    label: "Compress this GIF",
    map: fileInput("fileId"),
  },
  progressive_jpeg: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Make a progressive JPEG",
    map: fileInput("fileId"),
  },
  image_resize_percentage: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Scale this image by percent",
    map: fileInput("fileId"),
  },
  circle_crop: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Circle-crop this image",
    map: fileInput("fileId"),
  },
  image_rotate: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Rotate this image",
    map: fileInput("fileId"),
  },
  image_flip: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Flip this image",
    map: fileInput("fileId"),
  },
  image_aspect_ratio: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Change this image aspect ratio",
    map: fileInput("fileId"),
  },
  image_physical_size: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Resize to physical dimensions",
    map: fileInput("fileId"),
  },
  add_padding: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Add padding to this image",
    map: fileInput("fileId"),
  },
  extend_image_canvas: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Extend this image canvas",
    map: fileInput("fileId"),
  },
  image_dpi: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Change DPI metadata",
    map: fileInput("fileId"),
  },
  image_brightness: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Adjust brightness",
    map: fileInput("fileId"),
  },
  image_contrast: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Adjust contrast",
    map: fileInput("fileId"),
  },
  image_saturation: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Adjust saturation",
    map: fileInput("fileId"),
  },
  image_exposure: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Adjust exposure",
    map: fileInput("fileId"),
  },
  image_temperature: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Adjust color temperature",
    map: fileInput("fileId"),
  },
  image_sharpen: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Sharpen this image",
    map: fileInput("fileId"),
  },
  image_blur: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Blur this image",
    map: fileInput("fileId"),
  },
  image_noise_reduction: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Reduce noise",
    map: fileInput("fileId"),
  },
  image_grayscale: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Convert to grayscale",
    map: fileInput("fileId"),
  },
  image_sepia: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Apply sepia tone",
    map: fileInput("fileId"),
  },
  image_invert: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Invert image colors",
    map: fileInput("fileId"),
  },
  image_auto_enhance: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Auto enhance this image",
    map: fileInput("fileId"),
  },
  image_remove_background: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Remove this image background",
    map: fileInput("fileId"),
  },
  image_change_background: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Change this image background",
    map: fileInput("fileId"),
  },
  image_make_transparent: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Make a color transparent",
    map: fileInput("fileId"),
  },
  image_upscale: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Upscale this image",
    map: fileInput("fileId"),
  },
  image_remove_object: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Remove objects from this image",
    map: fileInput("fileId"),
  },
  image_pixelate: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Pixelate this image",
    map: fileInput("fileId"),
  },
  image_blur_face: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Blur faces/regions for privacy",
    map: fileInput("fileId"),
  },
  image_ocr: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Extract text with OCR",
    map: fileInput("fileId"),
  },
  image_watermark: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Watermark this image",
    map: fileInput("fileId"),
  },
  image_add_text: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Add text to this image",
    map: fileInput("fileId"),
  },
  image_add_border: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Add a border",
    map: fileInput("fileId"),
  },
  image_rounded_corners: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Add rounded corners",
    map: fileInput("fileId"),
  },
  image_split_grid: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Split into grid tiles",
    map: fileInput("fileId"),
  },
  meme_generator: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Make a meme from this image",
    map: fileInput("fileId"),
  },
  passport_photo: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Create a passport photo",
    map: fileInput("fileId"),
  },
  youtube_thumbnail: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Make a YouTube thumbnail",
    map: fileInput("fileId"),
  },
  instagram_grid: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Create an Instagram grid",
    map: fileInput("fileId"),
  },
  profile_picture: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Make a profile picture",
    map: fileInput("fileId"),
  },
  favicon_generator: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Generate favicons from this image",
    map: fileInput("fileId"),
  },
  image_remove_metadata: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif"],
    label: "Remove image metadata",
    map: fileInput("fileId"),
  },
  image_palette: {
    accepts: ["file"],
    formats: ["png", "jpeg", "webp", "gif", "bmp", "avif", "svg", "tiff"],
    label: "Extract color palette",
    map: fileInput("fileId"),
  },
  image_inspector: {
    accepts: ["file"],
    formats: ["png", "jpeg", "gif", "webp"],
    label: "Inspect this image",
    map: (record) => {
      const result = fileInput("bytes")(record);
      return result ? { ...result, legacyBytes: true } : null;
    },
  },
  pdf_jpg_to_pdf: {
    accepts: ["file"],
    formats: ["jpeg"],
    label: "Convert this JPG to PDF",
    map: fileInput("fileId"),
  },
  pdf_png_to_pdf: {
    accepts: ["file"],
    formats: ["png"],
    label: "Convert this PNG to PDF",
    map: fileInput("fileId"),
  },
  pdf_webp_to_pdf: {
    accepts: ["file"],
    formats: ["webp"],
    label: "Convert this WebP to PDF",
    map: fileInput("fileId"),
  },
  pdf_tiff_to_pdf: {
    accepts: ["file"],
    formats: ["tiff"],
    label: "Convert this TIFF to PDF",
    map: fileInput("fileId"),
  },
  pdf_svg_to_pdf: {
    accepts: ["file"],
    formats: ["svg"],
    label: "Convert this SVG to PDF",
    map: fileInput("fileId"),
  },
  pdf_inspector: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Inspect this PDF",
    map: fileInput("fileId"),
  },
  pdf_page_previewer: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Preview PDF pages",
    map: fileInput("fileId"),
  },
  pdf_page_extractor: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Extract PDF pages",
    map: fileInput("fileId"),
  },
  pdf_page_rotator: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Rotate PDF pages",
    map: fileInput("fileId"),
  },
  pdf_split: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Split this PDF",
    map: fileInput("fileId"),
  },
  pdf_delete_pages: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Delete pages from this PDF",
    map: fileInput("fileId"),
  },
  pdf_reorder_pages: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Reorder pages in this PDF",
    map: fileInput("fileId"),
  },
  pdf_reverse_pages: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Reverse pages in this PDF",
    map: fileInput("fileId"),
  },
  pdf_duplicate_pages: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Duplicate pages in this PDF",
    map: fileInput("fileId"),
  },
  pdf_crop: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Crop this PDF",
    map: fileInput("fileId"),
  },
  pdf_resize: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Resize pages of this PDF",
    map: fileInput("fileId"),
  },
  pdf_organize: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Organize this PDF",
    map: fileInput("fileId"),
  },
  pdf_compress: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Compress this PDF",
    map: fileInput("fileId"),
  },
  pdf_compress_to_size: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Compress this PDF to a target size",
    map: fileInput("fileId"),
  },
  pdf_protect: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Protect this PDF",
    map: fileInput("fileId"),
  },
  pdf_unlock: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Unlock this PDF with a password",
    map: fileInput("fileId"),
  },
  pdf_edit: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Edit this PDF",
    map: fileInput("fileId"),
  },
  pdf_annotate: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Annotate this PDF",
    map: fileInput("fileId"),
  },
  pdf_sign: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Sign this PDF",
    map: fileInput("fileId"),
  },
  pdf_fill_forms: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Fill this PDF form",
    map: fileInput("fileId"),
  },
  pdf_flatten: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Flatten this PDF",
    map: fileInput("fileId"),
  },
  pdf_redact: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Redact this PDF",
    map: fileInput("fileId"),
  },
  pdf_edit_metadata: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Edit this PDF's metadata",
    map: fileInput("fileId"),
  },
  pdf_add_page_numbers: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Add page numbers to this PDF",
    map: fileInput("fileId"),
  },
  pdf_add_watermark: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Add a watermark to this PDF",
    map: fileInput("fileId"),
  },
  pdf_add_header_footer: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Add header and footer to this PDF",
    map: fileInput("fileId"),
  },
  pdf_repair: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Repair this PDF",
    map: fileInput("fileId"),
  },
  pdf_to_jpg: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Convert this PDF to JPG",
    map: fileInput("fileId"),
  },
  pdf_to_png: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Convert this PDF to PNG",
    map: fileInput("fileId"),
  },
  pdf_to_webp: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Convert this PDF to WebP",
    map: fileInput("fileId"),
  },
  pdf_to_text: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Extract text from this PDF",
    map: fileInput("fileId"),
  },
  pdf_to_word: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Convert this PDF to Word",
    map: fileInput("fileId"),
  },
  pdf_to_excel: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Convert this PDF to Excel",
    map: fileInput("fileId"),
  },
  pdf_to_powerpoint: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Convert this PDF to PowerPoint",
    map: fileInput("fileId"),
  },
  pdf_extract_images: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "Extract images from this PDF",
    map: fileInput("fileId"),
  },
  pdf_ocr: {
    accepts: ["file"],
    formats: ["pdf"],
    label: "OCR this scanned PDF",
    map: fileInput("fileId"),
  },
  pdf_images_to_pdf: {
    accepts: ["file", "files"],
    formats: ["png", "jpeg", "webp", "tiff", "svg", "gif", "bmp"],
    label: "Combine these images into a PDF",
    map: (record) => {
      if (record.payload.kind === "file")
        return { inputs: {}, fileField: "files", files: [record.payload.file] };
      if (record.payload.kind === "files")
        return { inputs: {}, fileField: "files", files: record.payload.files };
      return null;
    },
  },
  // These need several documents, so a single result never suggests them.
  pdf_merge: {
    accepts: ["files"],
    formats: ["pdf"],
    label: "Merge these PDFs",
    map: filesInput,
  },
  pdf_insert_pages: {
    accepts: ["files"],
    formats: ["pdf"],
    label: "Insert pages from one PDF into another",
    map: filesInput,
  },
  pdf_compare: {
    accepts: ["files"],
    formats: ["pdf"],
    label: "Compare these PDFs",
    map: filesInput,
  },
  sha256_checksum: {
    accepts: ["file", "text"],
    label: "Generate SHA-256 checksum",
    map: (record) => {
      if (record.payload.kind === "text")
        return { inputs: { text: record.payload.text } };
      const result = fileInput("bytes")(record);
      return result ? { ...result, legacyBytes: true } : null;
    },
  },
  json_formatter: {
    accepts: ["text", "file", "json"],
    formats: ["json", "txt"],
    label: "Format this JSON",
    map: (record) => {
      if (record.payload.kind === "json")
        return {
          inputs: {
            text: JSON.stringify(record.payload.value, null, 2),
            mode: "format",
          },
        };
      const mapped = textInput("text", ["json", "txt"])(record);
      return mapped ? { inputs: { ...mapped.inputs, mode: "format" } } : null;
    },
  },
  csv_inspector: {
    accepts: ["file", "text"],
    formats: ["csv", "tsv", "txt"],
    label: "Inspect this CSV",
    map: textInput("text", ["csv", "tsv", "txt"]),
  },
  csv_to_json: {
    accepts: ["file", "text"],
    formats: ["csv", "tsv", "txt"],
    label: "Convert this CSV to JSON",
    map: textInput("text", ["csv", "tsv", "txt"]),
  },
  json_to_csv: {
    accepts: ["file", "text", "json", "table"],
    formats: ["json", "txt"],
    label: "Convert this JSON to CSV",
    map: (record) => {
      if (record.payload.kind === "table")
        return { inputs: { text: JSON.stringify(record.payload.rows) } };
      return textInput("text", ["json", "txt"])(record);
    },
  },
  text_encoding_converter: {
    accepts: ["file", "text"],
    formats: ["txt", "csv", "tsv", "json", "xml", "html"],
    label: "Convert text encoding",
    map: textInput("text"),
  },
  word_counter: {
    accepts: ["file", "text"],
    formats: ["txt", "csv", "tsv", "json", "xml", "html", "svg"],
    label: "Count words in this text",
    map: textInput("text"),
  },
  media_metadata_inspector: {
    accepts: ["file"],
    formats: ["wav", "mp3", "ogg", "flac", "mp4", "m4a", "mov", "webm", "avi"],
    label: "Inspect media metadata",
    map: fileInput("fileId"),
  },
  archive_zip_creator: {
    accepts: ["file", "files"],
    label: "Add to a ZIP archive",
    map: (record) => {
      if (record.payload.kind === "file")
        return { inputs: {}, files: [record.payload.file], fileField: "files" };
      if (record.payload.kind === "files")
        return { inputs: {}, files: record.payload.files, fileField: "files" };
      return null;
    },
  },
};

export type CompatibleTool = {
  toolId: string;
  name: string;
  href: string;
  label: string;
  description: string;
};

/** Discover compatible next tools for a transfer using live registry metadata. */
export function findCompatibleTools(
  transfer: TransferRecord,
): CompatibleTool[] {
  const { payload } = transfer;
  const files =
    payload.kind === "file"
      ? [payload.file]
      : payload.kind === "files"
        ? payload.files
        : [];
  const candidates: CompatibleTool[] = [];
  for (const [toolId, mapping] of Object.entries(TRANSFER_MAPPINGS)) {
    const tool = getTool(toolId);
    if (!tool) continue;
    if (!mapping.accepts.includes(payload.kind)) continue;
    if (mapping.formats && files.length > 0) {
      if (!files.some((file) => mapping.formats!.includes(file.format)))
        continue;
    }
    if (mapping.formats && payload.kind === "text" && payload.format) {
      if (!mapping.formats.includes(payload.format)) continue;
    }
    const mapped = mapping.map(transfer);
    if (!mapped) continue;
    if (toolId === transfer.sourceToolId) continue;
    candidates.push({
      toolId,
      name: tool.name,
      href: `/${tool.category}/${tool.slug}`,
      label: mapping.label,
      description: tool.description,
    });
  }
  return candidates;
}

export type PreparedTransferInput = {
  toolId: string;
  inputs: Record<string, unknown>;
  files: { field: string; file: TransferFile; legacyBytes: boolean }[];
  href: string;
};

/**
 * Build target tool inputs from a transfer. The caller provides a storeFile
 * function for tools that consume structured file references.
 */
export async function prepareTransferInput(
  transfer: TransferRecord,
  targetToolId: string,
  storeFile?: (file: TransferFile) => Promise<string>,
): Promise<PreparedTransferInput | null> {
  const mapping = TRANSFER_MAPPINGS[targetToolId];
  const tool = getTool(targetToolId);
  if (!mapping || !tool) return null;
  if (tool.id === transfer.sourceToolId) return null;
  const mapped = mapping.map(transfer);
  if (!mapped) return null;
  const inputs: Record<string, unknown> = { ...mapped.inputs };
  const files: PreparedTransferInput["files"] = [];
  if (mapped.files?.length) {
    const field = mapped.fileField ?? "fileId";
    if (field === "files") {
      inputs.files = await Promise.all(
        mapped.files.map(async (file) => {
          if (storeFile) {
            const fileId = await storeFile(file);
            return { name: file.name, fileId };
          }
          return { name: file.name, bytes: Array.from(file.bytes) };
        }),
      );
    } else {
      const file = mapped.files[0]!;
      if (field === "bytes" || mapped.legacyBytes) {
        inputs.bytes = Array.from(file.bytes);
      } else {
        if (!storeFile)
          throw new TransferError(
            "FILE_STORE_REQUIRED",
            "A temporary file store is required for this transfer.",
          );
        const fileId = await storeFile(file);
        inputs.fileId = fileId;
      }
      files.push({ field, file, legacyBytes: Boolean(mapped.legacyBytes) });
    }
  }
  return {
    toolId: targetToolId,
    inputs,
    files,
    href: `/${tool.category}/${tool.slug}`,
  };
}

export function transferPreview(record: TransferRecord) {
  const { payload } = record;
  if (payload.kind === "file")
    return {
      kind: payload.kind,
      title: payload.file.name,
      size: payload.file.size,
      format: payload.file.format,
    };
  if (payload.kind === "files")
    return {
      kind: payload.kind,
      title: `${payload.files.length} files`,
      size: payloadBytes(payload),
    };
  if (payload.kind === "text")
    return {
      kind: payload.kind,
      title: `${payload.text.length} characters`,
      size: payloadBytes(payload),
    };
  if (payload.kind === "json")
    return {
      kind: payload.kind,
      title: "Structured JSON",
      size: payloadBytes(payload),
    };
  if (payload.kind === "number")
    return {
      kind: payload.kind,
      title: `${payload.value}${payload.unit ? ` ${payload.unit}` : ""}`,
      size: 8,
    };
  return {
    kind: payload.kind,
    title: `${payload.rows.length} rows`,
    size: payloadBytes(payload),
  };
}

export function availableTransferTargets(transfer: TransferRecord) {
  return findCompatibleTools(transfer).filter((tool) =>
    registry.some((entry) => entry.id === tool.toolId),
  );
}
