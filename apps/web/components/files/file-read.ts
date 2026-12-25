import { inspectTar, inspectZip } from "@utilora/archive-engine";
import { detectFileFormat, shannonEntropy } from "@utilora/file-core";

/** What /files can tell about a file by reading its bytes. */

export const MAX_FILE = 16 * 1024 * 1024;
export const MAX_ALL = 64 * 1024 * 1024;
export const MAX_COUNT = 50;

export type Kind =
  | "image"
  | "pdf"
  | "audio"
  | "video"
  | "table"
  | "json"
  | "sheet"
  | "document"
  | "text"
  | "archive"
  | "other";

export type ReadFile = {
  id: string;
  name: string;
  bytes: Uint8Array;
  format: string;
  mime: string;
  extension: string;
  kind: Kind;
  /** “PNG image”. */
  label: string;
  /** Four characters at most, for the tile. */
  mark: string;
  /** The name promises another format than the bytes hold. */
  wrongName: boolean;
  /** Bits of information in each byte, 0 to 8. */
  density: number;
  sha256: string;
};

const LABELS: Record<string, [label: string, kind: Kind]> = {
  png: ["PNG image", "image"],
  jpeg: ["JPEG image", "image"],
  gif: ["GIF image", "image"],
  webp: ["WebP image", "image"],
  bmp: ["BMP image", "image"],
  avif: ["AVIF image", "image"],
  heic: ["HEIC photo", "image"],
  tiff: ["TIFF image", "image"],
  svg: ["SVG drawing", "image"],
  ico: ["Icon", "image"],
  pdf: ["PDF document", "pdf"],
  wav: ["WAV sound", "audio"],
  mp3: ["MP3 sound", "audio"],
  ogg: ["Ogg sound", "audio"],
  flac: ["FLAC sound", "audio"],
  aiff: ["AIFF sound", "audio"],
  m4a: ["M4A sound", "audio"],
  mp4: ["MP4 video", "video"],
  webm: ["WebM video", "video"],
  mov: ["QuickTime video", "video"],
  avi: ["AVI video", "video"],
  csv: ["CSV table", "table"],
  tsv: ["TSV table", "table"],
  json: ["JSON data", "json"],
  xlsx: ["Excel workbook", "sheet"],
  docx: ["Word document", "document"],
  pptx: ["PowerPoint deck", "other"],
  zip: ["ZIP archive", "archive"],
  gzip: ["GZIP archive", "archive"],
  tar: ["TAR archive", "archive"],
  "7z": ["7-Zip archive", "other"],
  rar: ["RAR archive", "other"],
  bzip2: ["BZIP2 archive", "other"],
  html: ["HTML page", "text"],
  xml: ["XML data", "text"],
  txt: ["Plain text", "text"],
  ole: ["Old Office file", "other"],
  wasm: ["WebAssembly", "other"],
  empty: ["Empty file", "other"],
  unknown: ["Unknown bytes", "other"],
};

const isTar = (bytes: Uint8Array) =>
  bytes.length > 262 &&
  String.fromCharCode(...bytes.subarray(257, 262)) === "ustar";

export async function readFile(
  name: string,
  bytes: Uint8Array,
): Promise<ReadFile> {
  const found = detectFileFormat({ bytes, name });
  const format = !bytes.length ? "empty" : isTar(bytes) ? "tar" : found.format;
  const [label, kind] = LABELS[format] ?? [
    `${format.toUpperCase()} file`,
    "other" as const,
  ];
  const digest = new Uint8Array(
    await crypto.subtle.digest("SHA-256", bytes as BufferSource),
  );
  return {
    id: crypto.randomUUID(),
    name,
    bytes,
    format,
    mime: format === "tar" ? "application/x-tar" : found.mime,
    extension: format === "tar" ? "tar" : found.extension,
    kind,
    label,
    mark:
      format === "unknown" || format === "empty"
        ? "?"
        : found.extension.slice(0, 4).toUpperCase(),
    wrongName: bytes.length > 0 && found.declaredMismatch,
    density: bytes.length ? shannonEntropy(bytes).entropy : 0,
    sha256: Array.from(digest, (byte) =>
      byte.toString(16).padStart(2, "0"),
    ).join(""),
  };
}

export const textOf = (bytes: Uint8Array) =>
  new TextDecoder().decode(bytes).replace(/^\uFEFF/, "");

export const stemOf = (name: string) =>
  name.replace(/\.(tar\.)?[^./\\]{1,8}$/i, "") || "file";

export type Listed = {
  name: string;
  size: number;
  /** Why this entry stays inside. */
  issue?: string;
};

/** Reads the table of contents. Nothing is unpacked. */
export function listArchive(file: ReadFile): Listed[] | null {
  if (file.format === "zip")
    return inspectZip(file.bytes)
      .entries.filter((entry) => !entry.directory)
      .map((entry) => ({
        name: entry.name,
        size: entry.size,
        issue: entry.encrypted ? "Locked" : entry.unsafe ? "Unsafe" : undefined,
      }));
  if (file.format === "tar")
    return inspectTar(file.bytes)
      .entries.filter((entry) => entry.type === "file")
      .map((entry) => ({
        name: entry.name,
        size: entry.size,
        issue: entry.unsafe ? "Unsafe" : undefined,
      }));
  return null;
}

/** Files to try the page with, made on the spot. */
export async function sample(kind: "photo" | "table" | "archive") {
  const encode = (text: string) => new TextEncoder().encode(text);
  const table = encode(
    "name,city,seats\nAda,Lisbon,2\nNoor,Utrecht,4\nMaya,Colombo,1\nJon,Oslo,3\nIris,Kyoto,2\n",
  );
  if (kind === "table") return { name: "guests.csv", bytes: table };
  if (kind === "archive") {
    const { createZip } = await import("@utilora/archive-engine");
    return {
      name: "event.zip",
      bytes: createZip([
        {
          name: "readme.txt",
          bytes: encode("Doors open at seven.\nBring your badge.\n"),
        },
        { name: "lists/guests.csv", bytes: table },
        {
          name: "settings.json",
          bytes: encode('{"venue":"Main hall","seats":120,"live":true}\n'),
        },
      ]).bytes,
    };
  }
  // A real PNG that calls itself a JPEG, as so many downloads do.
  const canvas = document.createElement("canvas");
  canvas.width = 480;
  canvas.height = 320;
  const pen = canvas.getContext("2d")!;
  const sky = pen.createLinearGradient(0, 0, 0, 320);
  sky.addColorStop(0, "#8cc6ff");
  sky.addColorStop(1, "#ffd2b8");
  pen.fillStyle = sky;
  pen.fillRect(0, 0, 480, 320);
  pen.fillStyle = "#ffd75e";
  pen.beginPath();
  pen.arc(340, 120, 44, 0, 7);
  pen.fill();
  for (const [color, base, height] of [
    ["#37a876", 200, 40],
    ["#171716", 260, 26],
  ] as const) {
    pen.fillStyle = color;
    pen.beginPath();
    pen.moveTo(0, 320);
    for (let x = 0; x <= 480; x += 8)
      pen.lineTo(x, base - Math.sin(x / 70 + base) * height);
    pen.lineTo(480, 320);
    pen.fill();
  }
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done));
  return {
    name: "holiday.jpg",
    bytes: new Uint8Array(await blob!.arrayBuffer()),
  };
}
