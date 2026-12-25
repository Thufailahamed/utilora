import { unzlibSync, zlibSync } from "fflate";
import { detectFileFormat, toUint8Array } from "@utilora/file-core";

export type ImageOutputFormat = "png" | "jpeg" | "webp";
export type ImageRuntimeEnvironment =
  "browser" | "node" | "worker" | "native" | "auto";

export type RasterImage = {
  width: number;
  height: number;
  /** RGBA, 4 bytes per pixel, row-major. */
  data: Uint8ClampedArray;
};

export type ImageInfo = {
  format: string;
  mime: string;
  width: number;
  height: number;
  size: number;
  aspectRatio: number;
  orientation: number;
  hasAlpha: boolean | null;
  bitDepth: number | null;
  frames: number | null;
};

export type ImageProgress = (value: number) => void;

export type ImageOptions = {
  environment?: ImageRuntimeEnvironment;
  progress?: ImageProgress;
};

export const MAX_PIXELS = 16_000_000;
export const MAX_DIMENSION = 12_000;

export function clampByte(value: number) {
  return value < 0 ? 0 : value > 255 ? 255 : Math.round(value);
}

/* CRC32 for PNG chunks */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

export function crc32(bytes: Uint8Array) {
  let crc = 0xffffffff;
  for (let i = 0; i < bytes.length; i++)
    crc = CRC_TABLE[(crc ^ bytes[i]!) & 0xff]! ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

/* Header probing */

function probePng(bytes: Uint8Array): Partial<ImageInfo> {
  if (bytes.length < 33) throw new Error("PNG data is truncated.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  const bitDepth = bytes[24]!;
  const colorType = bytes[25]!;
  const interlace = bytes[28]!;
  if (!width || !height || width > MAX_DIMENSION || height > MAX_DIMENSION)
    throw new Error("PNG dimensions are out of range.");
  if (width * height > MAX_PIXELS)
    throw new Error("Image exceeds the pixel limit.");
  // Validate IHDR chunk type + length.
  if (view.getUint32(8) !== 13) throw new Error("Invalid PNG IHDR chunk.");
  return {
    width,
    height,
    bitDepth,
    hasAlpha:
      colorType === 4 || colorType === 6 || colorType === 3
        ? true
        : colorType === 0 || colorType === 2
          ? false
          : null,
    frames: 1,
    metadata: { colorType, interlace },
  } as Partial<ImageInfo>;
}

function probeGif(bytes: Uint8Array): Partial<ImageInfo> {
  if (bytes.length < 13) throw new Error("GIF data is truncated.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  if (!width || !height) throw new Error("Invalid GIF dimensions.");
  let frames = 0;
  for (let i = 0; i + 2 < bytes.length; i++) {
    if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9) frames++;
  }
  return {
    width,
    height,
    bitDepth: 8,
    hasAlpha: true,
    frames: Math.max(1, frames),
  };
}

function probeJpeg(bytes: Uint8Array): Partial<ImageInfo> {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8)
    throw new Error("Invalid JPEG signature.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;
  let width = 0;
  let height = 0;
  let components = 0;
  let orientation = 1;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) {
      offset++;
      continue;
    }
    const marker = bytes[offset + 1]!;
    if (
      marker === 0xd8 ||
      marker === 0x01 ||
      (marker >= 0xd0 && marker <= 0xd7)
    ) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) break;
    const length = view.getUint16(offset + 2);
    if (length < 2 || offset + 2 + length > bytes.length) break;
    const segmentStart = offset + 4;
    if (marker === 0xe1) {
      const segment = bytes.subarray(segmentStart, offset + 2 + length);
      if (
        segment.length > 14 &&
        segment[0] === 0x45 &&
        segment[1] === 0x78 &&
        segment[2] === 0x69 &&
        segment[3] === 0x66
      ) {
        orientation = parseExifOrientation(segment.subarray(6)) ?? 1;
      }
    }
    if (
      [
        0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce,
        0xcf,
      ].includes(marker)
    ) {
      if (segmentStart + 6 > bytes.length) break;
      height = view.getUint16(segmentStart + 1);
      width = view.getUint16(segmentStart + 3);
      components = bytes[segmentStart + 5]!;
      break;
    }
    offset += 2 + length;
  }
  if (!width || !height) throw new Error("JPEG dimensions could not be read.");
  return {
    width,
    height,
    bitDepth: 8,
    hasAlpha: false,
    frames: 1,
    orientation,
    metadata: { components },
  } as Partial<ImageInfo>;
}

export function parseExifOrientation(tiff: Uint8Array): number | null {
  if (tiff.length < 8) return null;
  const view = new DataView(tiff.buffer, tiff.byteOffset, tiff.byteLength);
  const byteOrder = String.fromCharCode(tiff[0]!, tiff[1]!);
  const little = byteOrder === "II";
  if (!little && byteOrder !== "MM") return null;
  if (view.getUint16(2, little) !== 42) return null;
  const ifdOffset = view.getUint32(4, little);
  if (ifdOffset + 2 > tiff.length) return null;
  const count = view.getUint16(ifdOffset, little);
  for (let i = 0; i < count; i++) {
    const entry = ifdOffset + 2 + i * 12;
    if (entry + 12 > tiff.length) break;
    const tag = view.getUint16(entry, little);
    if (tag === 0x0112) {
      const value = view.getUint16(entry + 8, little);
      return value >= 1 && value <= 8 ? value : 1;
    }
  }
  return 1;
}

function probeWebp(bytes: Uint8Array): Partial<ImageInfo> {
  if (bytes.length < 30) throw new Error("WebP data is truncated.");
  const chunk = String.fromCharCode(
    bytes[12]!,
    bytes[13]!,
    bytes[14]!,
    bytes[15]!,
  );
  if (chunk === "VP8X") {
    const width =
      1 + ((bytes[24]! | (bytes[25]! << 8) | (bytes[26]! << 16)) & 0xffffff);
    const height =
      1 + ((bytes[27]! | (bytes[28]! << 8) | (bytes[29]! << 16)) & 0xffffff);
    return {
      width,
      height,
      hasAlpha: Boolean(bytes[20]! & 0x10),
      frames: 1,
      bitDepth: 8,
    };
  }
  if (chunk === "VP8 ") {
    const start = bytes.findIndex(
      (value, index) =>
        index >= 20 &&
        value === 0x9d &&
        bytes[index + 1] === 0x01 &&
        bytes[index + 2] === 0x2a,
    );
    if (start > 0 && start + 7 < bytes.length) {
      const width = (bytes[start + 3]! | (bytes[start + 4]! << 8)) & 0x3fff;
      const height = (bytes[start + 5]! | (bytes[start + 6]! << 8)) & 0x3fff;
      return { width, height, hasAlpha: false, frames: 1, bitDepth: 8 };
    }
  }
  if (chunk === "VP8L" && bytes.length >= 25) {
    const bits =
      bytes[21]! | (bytes[22]! << 8) | (bytes[23]! << 16) | (bytes[24]! << 24);
    const width = (bits & 0x3fff) + 1;
    const height = ((bits >> 14) & 0x3fff) + 1;
    return {
      width,
      height,
      hasAlpha: Boolean((bits >> 28) & 1),
      frames: 1,
      bitDepth: 8,
    };
  }
  throw new Error("Unsupported WebP variant.");
}

function probeBmp(bytes: Uint8Array): Partial<ImageInfo> {
  if (bytes.length < 54) throw new Error("BMP data is truncated.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getInt32(18, true);
  const height = Math.abs(view.getInt32(22, true));
  const bitDepth = view.getUint16(28, true);
  if (width <= 0 || height <= 0) throw new Error("Invalid BMP dimensions.");
  return { width, height, bitDepth, hasAlpha: bitDepth === 32, frames: 1 };
}

function probeTiff(bytes: Uint8Array): Partial<ImageInfo> {
  if (bytes.length < 8) throw new Error("TIFF data is truncated.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const little = bytes[0] === 0x49;
  if (view.getUint16(2, little) !== 42) throw new Error("Invalid TIFF header.");
  const ifd = view.getUint32(4, little);
  if (ifd + 2 > bytes.length) throw new Error("Invalid TIFF IFD.");
  const count = view.getUint16(ifd, little);
  let width = 0;
  let height = 0;
  for (let i = 0; i < count; i++) {
    const entry = ifd + 2 + i * 12;
    if (entry + 12 > bytes.length) break;
    const tag = view.getUint16(entry, little);
    const type = view.getUint16(entry + 2, little);
    const value =
      type === 3
        ? view.getUint16(entry + 8, little)
        : view.getUint32(entry + 8, little);
    if (tag === 256) width = value;
    if (tag === 257) height = value;
  }
  if (!width || !height) throw new Error("TIFF dimensions could not be read.");
  return { width, height, frames: 1, hasAlpha: null, bitDepth: null };
}

function probeIco(bytes: Uint8Array): Partial<ImageInfo> {
  if (bytes.length < 6) throw new Error("ICO data is truncated.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const count = view.getUint16(4, true);
  if (!count || bytes.length < 6 + count * 16)
    throw new Error("Invalid ICO directory.");
  let width = 0;
  let height = 0;
  for (let i = 0; i < count; i++) {
    const offset = 6 + i * 16;
    const w = bytes[offset] || 256;
    const h = bytes[offset + 1] || 256;
    if (w * h > width * height) {
      width = w;
      height = h;
    }
  }
  if (!width || !height) throw new Error("ICO dimensions could not be read.");
  return { width, height, bitDepth: null, hasAlpha: true, frames: 1 };
}

function probeSvg(bytes: Uint8Array): Partial<ImageInfo> {
  const text = new TextDecoder("utf-8", { fatal: false }).decode(
    bytes.subarray(0, 65536),
  );
  if (!/<svg[\s>]/i.test(text)) throw new Error("Invalid SVG document.");
  const openTag = text.match(/<svg\b[^>]*>/i)?.[0] ?? "";
  const attr = (name: string) =>
    openTag.match(
      new RegExp("\\b" + name + "\\s*=\\s*[\"']([^\"']+)[\"']", "i"),
    )?.[1] ?? "";
  const parseLength = (value: string) => {
    const match = value.trim().match(/^([0-9.]+)(px)?$/i);
    return match ? Math.max(1, Math.round(Number(match[1]))) : 0;
  };
  let width = parseLength(attr("width"));
  let height = parseLength(attr("height"));
  const viewBox = attr("viewBox")
    .trim()
    .split(/[\s,]+/)
    .map(Number);
  if (viewBox.length === 4 && viewBox.every(Number.isFinite)) {
    if (!width) width = Math.max(1, Math.round(viewBox[2]!));
    if (!height) height = Math.max(1, Math.round(viewBox[3]!));
  }
  if (!width) width = 300;
  if (!height) height = 150;
  if (
    width > MAX_DIMENSION ||
    height > MAX_DIMENSION ||
    width * height > MAX_PIXELS
  )
    throw new Error("SVG dimensions exceed the supported limits.");
  return { width, height, hasAlpha: true, bitDepth: 8, frames: 1 };
}

/** Read image metadata from headers without decoding pixel data. */
export function inspectImage(input: Uint8Array | ArrayLike<number>): ImageInfo {
  const bytes = toUint8Array(input);
  const detected = detectFileFormat({ bytes });
  const format = detected.format;
  let probe: Partial<ImageInfo> & { metadata?: Record<string, unknown> } = {};
  switch (format) {
    case "png":
      probe = probePng(bytes);
      break;
    case "jpeg":
      probe = probeJpeg(bytes);
      break;
    case "gif":
      probe = probeGif(bytes);
      break;
    case "webp":
      probe = probeWebp(bytes);
      break;
    case "bmp":
      probe = probeBmp(bytes);
      break;
    case "tiff":
      probe = probeTiff(bytes);
      break;
    case "ico":
      probe = probeIco(bytes);
      break;
    case "svg":
      probe = probeSvg(bytes);
      break;
    case "avif":
    case "heic": {
      const view = new DataView(
        bytes.buffer,
        bytes.byteOffset,
        bytes.byteLength,
      );
      // ISO BMFF ispe box parse (bounded scan).
      let offset = 0;
      let width = 0;
      let height = 0;
      while (offset + 8 <= bytes.length && offset < 1024 * 1024) {
        const size = view.getUint32(offset);
        if (size < 8 || offset + size > bytes.length) break;
        const type = String.fromCharCode(
          bytes[offset + 4]!,
          bytes[offset + 5]!,
          bytes[offset + 6]!,
          bytes[offset + 7]!,
        );
        if (type === "ispe" && size >= 20) {
          width = view.getUint32(offset + 12);
          height = view.getUint32(offset + 16);
          break;
        }
        offset += size;
      }
      if (!width || !height) {
        // Some encoders place ispe inside nested meta/iprp/ipco boxes. Scan
        // the bounded header for an "ispe" box (type + version/flags + w/h).
        const limit = Math.min(bytes.length - 16, 512 * 1024);
        for (let i = 4; i < limit; i++) {
          if (
            bytes[i] === 0x69 &&
            bytes[i + 1] === 0x73 &&
            bytes[i + 2] === 0x70 &&
            bytes[i + 3] === 0x65
          ) {
            const candidateWidth = view.getUint32(i + 8);
            const candidateHeight = view.getUint32(i + 12);
            if (
              candidateWidth > 0 &&
              candidateHeight > 0 &&
              candidateWidth <= MAX_DIMENSION &&
              candidateHeight <= MAX_DIMENSION
            ) {
              width = candidateWidth;
              height = candidateHeight;
              break;
            }
          }
        }
      }
      if (!width || !height)
        throw new Error("AVIF/HEIC dimensions could not be read from headers.");
      probe = { width, height, bitDepth: null, hasAlpha: null, frames: 1 };
      break;
    }
    default:
      throw new Error("Unsupported or invalid image format.");
  }
  const width = probe.width ?? 0;
  const height = probe.height ?? 0;
  return {
    format,
    mime: detected.mime,
    width,
    height,
    size: bytes.length,
    aspectRatio: height ? width / height : 0,
    orientation: probe.orientation ?? 1,
    hasAlpha: probe.hasAlpha ?? null,
    bitDepth: probe.bitDepth ?? null,
    frames: probe.frames ?? 1,
  };
}

/* PNG codec */

type PngHeader = {
  width: number;
  height: number;
  bitDepth: number;
  colorType: number;
  interlace: number;
  palette?: Uint8Array;
  transparency?: Uint8Array;
};

function parsePngHeader(bytes: Uint8Array): PngHeader {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 33) throw new Error("PNG data is truncated.");
  const width = view.getUint32(16);
  const height = view.getUint32(20);
  if (width * height > MAX_PIXELS)
    throw new Error("PNG exceeds the pixel limit.");
  return {
    width,
    height,
    bitDepth: bytes[24]!,
    colorType: bytes[25]!,
    interlace: bytes[28]!,
  };
}

function paeth(a: number, b: number, c: number) {
  const p = a + b - c;
  const pa = Math.abs(p - a);
  const pb = Math.abs(p - b);
  const pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

export function decodePng(input: Uint8Array | ArrayLike<number>): RasterImage {
  const bytes = toUint8Array(input);
  const header = parsePngHeader(bytes);
  if (header.interlace !== 0)
    throw new Error("Interlaced PNG is not supported by the built-in codec.");
  if (![1, 2, 4, 8, 16].includes(header.bitDepth))
    throw new Error("Unsupported PNG bit depth.");
  if (![0, 2, 3, 4, 6].includes(header.colorType))
    throw new Error("Unsupported PNG color type.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  const idatChunks: Uint8Array[] = [];
  let palette: Uint8Array | undefined;
  let transparency: Uint8Array | undefined;
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(
      bytes[offset + 4]!,
      bytes[offset + 5]!,
      bytes[offset + 6]!,
      bytes[offset + 7]!,
    );
    const dataStart = offset + 8;
    if (dataStart + length + 4 > bytes.length)
      throw new Error("PNG chunk is out of bounds.");
    const data = bytes.subarray(dataStart, dataStart + length);
    if (type === "IDAT") idatChunks.push(data);
    else if (type === "PLTE") palette = data.slice();
    else if (type === "tRNS") transparency = data.slice();
    else if (type === "IEND") break;
    offset = dataStart + length + 4;
  }
  if (!idatChunks.length) throw new Error("PNG has no image data.");
  const compressed = new Uint8Array(
    idatChunks.reduce((sum, chunk) => sum + chunk.length, 0),
  );
  let cursor = 0;
  for (const chunk of idatChunks) {
    compressed.set(chunk, cursor);
    cursor += chunk.length;
  }
  let raw: Uint8Array;
  try {
    raw = unzlibSync(compressed);
  } catch {
    throw new Error("PNG image data could not be decompressed.");
  }
  const channels =
    header.colorType === 0
      ? 1
      : header.colorType === 2
        ? 3
        : header.colorType === 3
          ? 1
          : header.colorType === 4
            ? 2
            : 4;
  const bitsPerPixel = channels * header.bitDepth;
  const bytesPerPixel = Math.max(1, Math.ceil(bitsPerPixel / 8));
  const rowBytes = Math.ceil((header.width * bitsPerPixel) / 8);
  const expected = (rowBytes + 1) * header.height;
  if (raw.length < expected) throw new Error("PNG pixel data is incomplete.");
  const unfiltered = new Uint8Array(rowBytes * header.height);
  const previous = new Uint8Array(rowBytes);
  for (let row = 0; row < header.height; row++) {
    const filter = raw[row * (rowBytes + 1)]!;
    const sourceOffset = row * (rowBytes + 1) + 1;
    const line = unfiltered.subarray(row * rowBytes, (row + 1) * rowBytes);
    for (let x = 0; x < rowBytes; x++) {
      const rawByte = raw[sourceOffset + x]!;
      const left = x >= bytesPerPixel ? line[x - bytesPerPixel]! : 0;
      const up = previous[x]!;
      const upLeft = x >= bytesPerPixel ? previous[x - bytesPerPixel]! : 0;
      let value: number;
      switch (filter) {
        case 0:
          value = rawByte;
          break;
        case 1:
          value = rawByte + left;
          break;
        case 2:
          value = rawByte + up;
          break;
        case 3:
          value = rawByte + ((left + up) >> 1);
          break;
        case 4:
          value = rawByte + paeth(left, up, upLeft);
          break;
        default:
          throw new Error("PNG uses an unknown row filter.");
      }
      line[x] = value & 0xff;
    }
    previous.set(line);
  }
  const output = new Uint8ClampedArray(header.width * header.height * 4);
  const maxSample = header.bitDepth === 16 ? 65535 : (1 << header.bitDepth) - 1;
  const transparentGray =
    transparency && header.colorType === 0 && transparency.length >= 2
      ? (transparency[0]! << 8) | transparency[1]!
      : undefined;
  const transparentRgb =
    transparency && header.colorType === 2 && transparency.length >= 6
      ? [
          (transparency[0]! << 8) | transparency[1]!,
          (transparency[2]! << 8) | transparency[3]!,
          (transparency[4]! << 8) | transparency[5]!,
        ]
      : undefined;

  const readSample = (line: Uint8Array, sampleIndex: number): number => {
    if (header.bitDepth === 8) return line[sampleIndex]!;
    if (header.bitDepth === 16) {
      const hi = line[sampleIndex * 2]!;
      return (hi << 8) | line[sampleIndex * 2 + 1]!;
    }
    const bitOffset = sampleIndex * header.bitDepth;
    const byte = line[bitOffset >> 3]!;
    const shift = 8 - header.bitDepth - (bitOffset & 7);
    return (byte >> shift) & ((1 << header.bitDepth) - 1);
  };
  const to8 = (sample: number) =>
    header.bitDepth === 16
      ? sample >> 8
      : header.bitDepth === 8
        ? sample
        : Math.round((sample / maxSample) * 255);

  for (let y = 0; y < header.height; y++) {
    const line = unfiltered.subarray(y * rowBytes, (y + 1) * rowBytes);
    for (let x = 0; x < header.width; x++) {
      const out = (y * header.width + x) * 4;
      if (header.colorType === 0) {
        const sample = readSample(line, x);
        const value = to8(sample);
        output[out] = value;
        output[out + 1] = value;
        output[out + 2] = value;
        output[out + 3] =
          transparentGray !== undefined && sample === transparentGray ? 0 : 255;
      } else if (header.colorType === 2) {
        const r = readSample(line, x * 3);
        const g = readSample(line, x * 3 + 1);
        const b = readSample(line, x * 3 + 2);
        output[out] = to8(r);
        output[out + 1] = to8(g);
        output[out + 2] = to8(b);
        output[out + 3] =
          transparentRgb &&
          r === transparentRgb[0] &&
          g === transparentRgb[1] &&
          b === transparentRgb[2]
            ? 0
            : 255;
      } else if (header.colorType === 3) {
        if (!palette) throw new Error("PNG palette is missing.");
        const index = readSample(line, x);
        output[out] = palette[index * 3] ?? 0;
        output[out + 1] = palette[index * 3 + 1] ?? 0;
        output[out + 2] = palette[index * 3 + 2] ?? 0;
        output[out + 3] = transparency?.[index] ?? 255;
      } else if (header.colorType === 4) {
        const value = to8(readSample(line, x * 2));
        const alpha = to8(readSample(line, x * 2 + 1));
        output[out] = value;
        output[out + 1] = value;
        output[out + 2] = value;
        output[out + 3] = alpha;
      } else {
        output[out] = to8(readSample(line, x * 4));
        output[out + 1] = to8(readSample(line, x * 4 + 1));
        output[out + 2] = to8(readSample(line, x * 4 + 2));
        output[out + 3] = to8(readSample(line, x * 4 + 3));
      }
    }
  }
  return { width: header.width, height: header.height, data: output };
}

export function pngChunk(type: string, data: Uint8Array) {
  const chunk = new Uint8Array(12 + data.length);
  const view = new DataView(chunk.buffer);
  view.setUint32(0, data.length);
  for (let i = 0; i < 4; i++) chunk[4 + i] = type.charCodeAt(i);
  chunk.set(data, 8);
  const crc = crc32(chunk.subarray(4, 8 + data.length));
  view.setUint32(8 + data.length, crc);
  return chunk;
}

export function encodePng(
  image: RasterImage,
  options: { quality?: number; signal?: AbortSignal } = {},
): Uint8Array {
  validateRaster(image);
  if (options.signal?.aborted) throw new Error("Cancelled");
  const { width, height, data } = image;
  const rowBytes = width * 4;
  const raw = new Uint8Array((rowBytes + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (rowBytes + 1)] = 0; // filter: none
    raw.set(
      data.subarray(y * rowBytes, (y + 1) * rowBytes),
      y * (rowBytes + 1) + 1,
    );
  }
  const level = Math.max(
    0,
    Math.min(9, Math.round(((options.quality ?? 80) / 100) * 9)),
  ) as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9;
  const compressed = zlibSync(raw, { level });
  const ihdr = new Uint8Array(13);
  const view = new DataView(ihdr.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const chunks = [
    new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    pngChunk("IHDR", ihdr),
    pngChunk("IDAT", compressed),
    pngChunk("IEND", new Uint8Array()),
  ];
  const total = chunks.reduce((sum, chunk) => sum + chunk.length, 0);
  const output = new Uint8Array(total);
  let offset = 0;
  for (const chunk of chunks) {
    output.set(chunk, offset);
    offset += chunk.length;
  }
  return output;
}

export function validateRaster(image: RasterImage) {
  if (
    !Number.isInteger(image.width) ||
    !Number.isInteger(image.height) ||
    image.width < 1 ||
    image.height < 1
  )
    throw new Error("Image dimensions must be positive integers.");
  if (image.width > MAX_DIMENSION || image.height > MAX_DIMENSION)
    throw new Error("Image dimensions exceed the supported maximum.");
  if (image.width * image.height > MAX_PIXELS)
    throw new Error("Image exceeds the pixel limit.");
  if (image.data.length !== image.width * image.height * 4)
    throw new Error("Raster data length does not match dimensions.");
}

/* Raster operations */

export function flattenAlpha(
  image: RasterImage,
  r = 255,
  g = 255,
  b = 255,
): RasterImage {
  const data = new Uint8ClampedArray(image.data.length);
  for (let i = 0; i < data.length; i += 4) {
    const alpha = image.data[i + 3]! / 255;
    data[i] = clampByte(image.data[i]! * alpha + r * (1 - alpha));
    data[i + 1] = clampByte(image.data[i + 1]! * alpha + g * (1 - alpha));
    data[i + 2] = clampByte(image.data[i + 2]! * alpha + b * (1 - alpha));
    data[i + 3] = 255;
  }
  return { width: image.width, height: image.height, data };
}

export function cropImage(
  image: RasterImage,
  crop: { x: number; y: number; width: number; height: number },
): RasterImage {
  validateRaster(image);
  const x = Math.max(0, Math.round(crop.x));
  const y = Math.max(0, Math.round(crop.y));
  const width = Math.round(crop.width);
  const height = Math.round(crop.height);
  if (width < 1 || height < 1)
    throw new Error("Crop dimensions must be positive.");
  if (x + width > image.width || y + height > image.height)
    throw new Error("Crop rectangle extends outside the image.");
  const data = new Uint8ClampedArray(width * height * 4);
  for (let row = 0; row < height; row++) {
    const sourceStart = ((y + row) * image.width + x) * 4;
    data.set(
      image.data.subarray(sourceStart, sourceStart + width * 4),
      row * width * 4,
    );
  }
  return { width, height, data };
}

export function flipImage(
  image: RasterImage,
  direction: "horizontal" | "vertical",
): RasterImage {
  validateRaster(image);
  const data = new Uint8ClampedArray(image.data.length);
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      const source = (y * image.width + x) * 4;
      const targetX = direction === "horizontal" ? image.width - 1 - x : x;
      const targetY = direction === "vertical" ? image.height - 1 - y : y;
      const target = (targetY * image.width + targetX) * 4;
      data[target] = image.data[source]!;
      data[target + 1] = image.data[source + 1]!;
      data[target + 2] = image.data[source + 2]!;
      data[target + 3] = image.data[source + 3]!;
    }
  }
  return { width: image.width, height: image.height, data };
}

export function rotateImage(image: RasterImage, degrees: number): RasterImage {
  validateRaster(image);
  const normalized = (((Math.round(degrees / 90) * 90) % 360) + 360) % 360;
  if (![0, 90, 180, 270].includes(normalized))
    throw new Error("Rotation must be a multiple of 90 degrees.");
  if (normalized === 0)
    return {
      width: image.width,
      height: image.height,
      data: new Uint8ClampedArray(image.data),
    };
  const swap = normalized === 90 || normalized === 270;
  const width = swap ? image.height : image.width;
  const height = swap ? image.width : image.height;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < image.height; y++) {
    for (let x = 0; x < image.width; x++) {
      let nx: number;
      let ny: number;
      if (normalized === 90) {
        nx = image.height - 1 - y;
        ny = x;
      } else if (normalized === 180) {
        nx = image.width - 1 - x;
        ny = image.height - 1 - y;
      } else {
        nx = y;
        ny = image.width - 1 - x;
      }
      const source = (y * image.width + x) * 4;
      const target = (ny * width + nx) * 4;
      data[target] = image.data[source]!;
      data[target + 1] = image.data[source + 1]!;
      data[target + 2] = image.data[source + 2]!;
      data[target + 3] = image.data[source + 3]!;
    }
  }
  return { width, height, data };
}

export function applyExifOrientation(
  image: RasterImage,
  orientation: number,
): RasterImage {
  switch (orientation) {
    case 2:
      return flipImage(image, "horizontal");
    case 3:
      return rotateImage(image, 180);
    case 4:
      return flipImage(image, "vertical");
    case 5:
      return rotateImage(flipImage(image, "horizontal"), 270);
    case 6:
      return rotateImage(image, 90);
    case 7:
      return rotateImage(flipImage(image, "horizontal"), 90);
    case 8:
      return rotateImage(image, 270);
    default:
      return image;
  }
}

export type ResizeFit = "stretch" | "contain" | "cover";

export function computeTargetSize(
  sourceWidth: number,
  sourceHeight: number,
  options: { width?: number; height?: number; fit?: ResizeFit; scale?: number },
) {
  if (options.scale !== undefined) {
    if (!(options.scale > 0) || !Number.isFinite(options.scale))
      throw new Error("Scale must be a positive number.");
    return {
      width: Math.max(1, Math.round(sourceWidth * options.scale)),
      height: Math.max(1, Math.round(sourceHeight * options.scale)),
    };
  }
  if (!options.width && !options.height)
    throw new Error("Provide a width, height or scale.");
  const width = options.width
    ? Math.round(options.width)
    : Math.round((options.height! * sourceWidth) / sourceHeight);
  const height = options.height
    ? Math.round(options.height)
    : Math.round((options.width! * sourceHeight) / sourceWidth);
  if (width < 1 || height < 1)
    throw new Error("Target dimensions must be positive.");
  return { width, height };
}

/** Bilinear resize with fit modes. Reports real row progress when requested. */
export function resizeImage(
  image: RasterImage,
  target: { width?: number; height?: number; scale?: number; fit?: ResizeFit },
  options: { progress?: ImageProgress; signal?: AbortSignal } = {},
): RasterImage {
  validateRaster(image);
  const size = computeTargetSize(image.width, image.height, target);
  if (size.width > MAX_DIMENSION || size.height > MAX_DIMENSION)
    throw new Error("Target dimensions exceed the supported maximum.");
  if (size.width * size.height > MAX_PIXELS)
    throw new Error("Target image exceeds the pixel limit.");
  const fit = target.fit ?? "stretch";
  const output = new Uint8ClampedArray(size.width * size.height * 4);
  let sourceX = 0;
  let sourceY = 0;
  let sourceW = image.width;
  let sourceH = image.height;
  if (fit !== "stretch") {
    const sourceRatio = image.width / image.height;
    const targetRatio = size.width / size.height;
    if (fit === "cover") {
      if (sourceRatio > targetRatio) {
        sourceW = Math.round(image.height * targetRatio);
        sourceX = Math.floor((image.width - sourceW) / 2);
      } else {
        sourceH = Math.round(image.width / targetRatio);
        sourceY = Math.floor((image.height - sourceH) / 2);
      }
    }
  }
  const outW = size.width;
  const outH = size.height;
  for (let y = 0; y < outH; y++) {
    if (options.signal?.aborted) throw new Error("Cancelled");
    const sy = sourceY + ((y + 0.5) * sourceH) / outH - 0.5;
    const y0 = Math.max(0, Math.floor(sy));
    const y1 = Math.min(sourceY + sourceH - 1, y0 + 1);
    const wy = Math.max(0, Math.min(1, sy - y0));
    for (let x = 0; x < outW; x++) {
      const sx = sourceX + ((x + 0.5) * sourceW) / outW - 0.5;
      const x0 = Math.max(0, Math.floor(sx));
      const x1 = Math.min(sourceX + sourceW - 1, x0 + 1);
      const wx = Math.max(0, Math.min(1, sx - x0));
      const i00 = (y0 * image.width + x0) * 4;
      const i10 = (y0 * image.width + x1) * 4;
      const i01 = (y1 * image.width + x0) * 4;
      const i11 = (y1 * image.width + x1) * 4;
      const out = (y * outW + x) * 4;
      for (let c = 0; c < 4; c++) {
        const top = image.data[i00 + c]! * (1 - wx) + image.data[i10 + c]! * wx;
        const bottom =
          image.data[i01 + c]! * (1 - wx) + image.data[i11 + c]! * wx;
        output[out + c] = Math.round(top * (1 - wy) + bottom * wy);
      }
    }
    if (
      options.progress &&
      (y % Math.max(1, Math.floor(outH / 50)) === 0 || y === outH - 1)
    )
      options.progress((y + 1) / outH);
  }
  // "contain" leaves transparent padding when aspect ratios differ.
  if (fit === "contain") {
    const scale = Math.min(outW / image.width, outH / image.height);
    const innerW = Math.max(1, Math.round(image.width * scale));
    const innerH = Math.max(1, Math.round(image.height * scale));
    if (innerW !== outW || innerH !== outH) {
      const inner = resizeImage(
        image,
        { width: innerW, height: innerH },
        options,
      );
      const canvas = new Uint8ClampedArray(outW * outH * 4);
      const offsetX = Math.floor((outW - innerW) / 2);
      const offsetY = Math.floor((outH - innerH) / 2);
      for (let y = 0; y < innerH; y++) {
        canvas.set(
          inner.data.subarray(y * innerW * 4, (y + 1) * innerW * 4),
          ((y + offsetY) * outW + offsetX) * 4,
        );
      }
      return { width: outW, height: outH, data: canvas };
    }
  }
  return { width: outW, height: outH, data: output };
}

export function thumbnailImage(
  image: RasterImage,
  maxWidth: number,
  maxHeight: number,
) {
  const scale = Math.min(maxWidth / image.width, maxHeight / image.height, 1);
  return resizeImage(image, {
    width: Math.max(1, Math.round(image.width * scale)),
    height: Math.max(1, Math.round(image.height * scale)),
  });
}
