import { inspectImage, pngChunk, type RasterImage } from "./core.ts";

export type ImageMetadataReport = {
  format: string;
  mime: string;
  width: number;
  height: number;
  size: number;
  bitDepth: number | null;
  hasAlpha: boolean | null;
  orientation: number;
  frames: number;
  animated: boolean;
  progressive: boolean | null;
  colorSpace: string | null;
  channels: number | null;
  dpi: { x: number; y: number; source: string } | null;
  exif: {
    present: boolean;
    make: string | null;
    model: string | null;
    software: string | null;
    dateTime: string | null;
    dateTimeOriginal: string | null;
    artist: string | null;
    copyright: string | null;
    exposureTime: string | null;
    fNumber: string | null;
    iso: number | null;
    focalLength: string | null;
    lensModel: string | null;
    flash: string | null;
    gps: {
      latitude: number;
      longitude: number;
      altitude: number | null;
      raw: string;
    } | null;
  };
  pngText: Record<string, string>;
  iccProfile: {
    present: boolean;
    bytes: number;
    description: string | null;
  } | null;
  xmp: { present: boolean; bytes: number } | null;
  iptc: { present: boolean } | null;
  embeddedThumbnail: boolean;
  embeddedColorProfile: boolean;
  chunks: string[];
  warnings: string[];
};

type TiffValue = string | number | number[] | null;

const TYPE_SIZES: Record<number, number> = {
  1: 1,
  2: 1,
  3: 2,
  4: 4,
  5: 8,
  6: 1,
  7: 1,
  8: 2,
  9: 4,
  10: 8,
  11: 4,
  12: 8,
};

function decodeAscii(bytes: Uint8Array) {
  return new TextDecoder("utf-8", { fatal: false })
    .decode(bytes)
    .replace(/\0+$/g, "")
    .trim();
}

function readTiffTags(
  bytes: Uint8Array,
  little: boolean,
  ifdOffset: number,
): { tags: Map<number, TiffValue>; nextIfd: number } {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const tags = new Map<number, TiffValue>();
  if (ifdOffset + 2 > bytes.length) return { tags, nextIfd: 0 };
  const count = view.getUint16(ifdOffset, little);
  for (let i = 0; i < count; i++) {
    const entry = ifdOffset + 2 + i * 12;
    if (entry + 12 > bytes.length) break;
    const tag = view.getUint16(entry, little);
    const type = view.getUint16(entry + 2, little);
    const total = view.getUint32(entry + 4, little);
    const unit = TYPE_SIZES[type] ?? 1;
    const byteLength = total * unit;
    if (total > 1_000_000 || byteLength > bytes.length) continue;
    const valueOffset =
      byteLength <= 4 ? entry + 8 : view.getUint32(entry + 8, little);
    if (valueOffset + byteLength > bytes.length) continue;
    const readNumber = (offset: number): number => {
      switch (type) {
        case 1:
        case 7:
          return bytes[offset]!;
        case 3:
          return view.getUint16(offset, little);
        case 4:
          return view.getUint32(offset, little);
        case 6:
          return view.getInt8(offset);
        case 8:
          return view.getInt16(offset, little);
        case 9:
          return view.getInt32(offset, little);
        case 5: {
          const denominator = view.getUint32(offset + 4, little);
          return denominator ? view.getUint32(offset, little) / denominator : 0;
        }
        case 10: {
          const denominator = view.getInt32(offset + 4, little);
          return denominator ? view.getInt32(offset, little) / denominator : 0;
        }
        default:
          return 0;
      }
    };
    let value: TiffValue;
    if (type === 2) {
      value = decodeAscii(
        bytes.subarray(valueOffset, valueOffset + byteLength),
      );
    } else if (type === 7) {
      value = decodeAscii(
        bytes.subarray(valueOffset, valueOffset + Math.min(byteLength, 64)),
      );
    } else {
      const values: number[] = [];
      for (let n = 0; n < Math.min(total, 64); n++)
        values.push(readNumber(valueOffset + n * unit));
      value = total === 1 ? values[0]! : values;
    }
    tags.set(tag, value);
  }
  const nextIfd =
    ifdOffset + 2 + count * 12 + 4 <= bytes.length
      ? view.getUint32(ifdOffset + 2 + count * 12, little)
      : 0;
  return { tags, nextIfd };
}

function tagString(map: Map<number, TiffValue>, tag: number) {
  const value = map.get(tag);
  return typeof value === "string" && value ? value : null;
}

function tagNumber(map: Map<number, TiffValue>, tag: number) {
  const value = map.get(tag);
  if (typeof value === "number") return value;
  if (Array.isArray(value) && value.length) return value[0]!;
  return null;
}

function rationalString(
  value: TiffValue | undefined,
  suffix = "",
): string | null {
  if (typeof value !== "number") return null;
  if (!Number.isFinite(value)) return null;
  const rounded =
    Math.abs(value) >= 10
      ? value.toFixed(1).replace(/\.0$/, "")
      : value.toFixed(4).replace(/0+$/, "").replace(/\.$/, "");
  return `${rounded}${suffix}`;
}

function parseExifBlock(bytes: Uint8Array): ImageMetadataReport["exif"] & {
  xResolution: number | null;
  yResolution: number | null;
  resolutionUnit: number | null;
  thumbnail: boolean;
} {
  const empty = {
    present: false,
    make: null,
    model: null,
    software: null,
    dateTime: null,
    dateTimeOriginal: null,
    artist: null,
    copyright: null,
    exposureTime: null,
    fNumber: null,
    iso: null,
    focalLength: null,
    lensModel: null,
    flash: null,
    gps: null,
    xResolution: null as number | null,
    yResolution: null as number | null,
    resolutionUnit: null as number | null,
    thumbnail: false,
  };
  if (bytes.length < 8) return empty;
  const byteOrder = String.fromCharCode(bytes[0]!, bytes[1]!);
  const little = byteOrder === "II";
  if (!little && byteOrder !== "MM") return empty;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (view.getUint16(2, little) !== 42) return empty;
  const ifd0Offset = view.getUint32(4, little);
  const { tags, nextIfd } = readTiffTags(bytes, little, ifd0Offset);
  let exifTags = new Map<number, TiffValue>();
  const exifOffset = tagNumber(tags, 0x8769);
  if (exifOffset && exifOffset < bytes.length)
    exifTags = readTiffTags(bytes, little, exifOffset).tags;
  let gpsTags = new Map<number, TiffValue>();
  const gpsOffset = tagNumber(tags, 0x8825);
  if (gpsOffset && gpsOffset < bytes.length)
    gpsTags = readTiffTags(bytes, little, gpsOffset).tags;

  const getRationalArray = (
    map: Map<number, TiffValue>,
    tag: number,
  ): number[] | null => {
    const value = map.get(tag);
    if (Array.isArray(value)) return value;
    if (typeof value === "number") return [value];
    return null;
  };
  let gps: ImageMetadataReport["exif"]["gps"] = null;
  const latValues = getRationalArray(gpsTags, 2);
  const lonValues = getRationalArray(gpsTags, 4);
  if (
    latValues &&
    lonValues &&
    latValues.length >= 3 &&
    lonValues.length >= 3
  ) {
    const latRef = tagString(gpsTags, 1) ?? "N";
    const lonRef = tagString(gpsTags, 3) ?? "E";
    let latitude = latValues[0]! + latValues[1]! / 60 + latValues[2]! / 3600;
    let longitude = lonValues[0]! + lonValues[1]! / 60 + lonValues[2]! / 3600;
    if (latRef.toUpperCase().startsWith("S")) latitude = -latitude;
    if (lonRef.toUpperCase().startsWith("W")) longitude = -longitude;
    if (
      Number.isFinite(latitude) &&
      Number.isFinite(longitude) &&
      Math.abs(latitude) <= 90 &&
      Math.abs(longitude) <= 180
    ) {
      const altitudeValue = tagNumber(gpsTags, 6);
      const altitudeRef = tagNumber(gpsTags, 5);
      gps = {
        latitude: Math.round(latitude * 1e6) / 1e6,
        longitude: Math.round(longitude * 1e6) / 1e6,
        altitude:
          altitudeValue === null
            ? null
            : Math.round(
                (altitudeRef === 1 ? -altitudeValue : altitudeValue) * 10,
              ) / 10,
        raw: `${Math.abs(latitude).toFixed(5)}° ${latRef}, ${Math.abs(longitude).toFixed(5)}° ${lonRef}`,
      };
    }
  }
  const xResolution = tagNumber(tags, 0x011a);
  const yResolution = tagNumber(tags, 0x011b);
  const resolutionUnit = tagNumber(tags, 0x0128);
  const isoValue = exifTags.get(0x8827);
  const iso =
    typeof isoValue === "number"
      ? isoValue
      : Array.isArray(isoValue) && isoValue.length
        ? isoValue[0]!
        : null;
  const flashValue = tagNumber(exifTags, 0x9209);
  return {
    present: true,
    make: tagString(tags, 0x010f),
    model: tagString(tags, 0x0110),
    software: tagString(tags, 0x0131),
    dateTime: tagString(tags, 0x0132),
    dateTimeOriginal: tagString(exifTags, 0x9003),
    artist: tagString(tags, 0x013b),
    copyright: tagString(tags, 0x8298),
    exposureTime: rationalString(exifTags.get(0x829a), " s"),
    fNumber: rationalString(exifTags.get(0x829d), ""),
    iso,
    focalLength: rationalString(exifTags.get(0x920a), " mm"),
    lensModel: tagString(exifTags, 0xa434),
    flash:
      flashValue === null ? null : flashValue & 1 ? "Fired" : "Did not fire",
    gps,
    xResolution,
    yResolution,
    resolutionUnit,
    thumbnail: Boolean(nextIfd && nextIfd < bytes.length),
  };
}

/* PNG inspection */

type PngParsed = {
  chunks: { type: string; data: Uint8Array }[];
  text: Record<string, string>;
  dpi: { x: number; y: number } | null;
  exif: Uint8Array | null;
  icc: Uint8Array | null;
  xmp: { bytes: number } | null;
  bitDepth: number;
  colorType: number;
  animated: boolean;
  frames: number;
};

function parsePngChunks(bytes: Uint8Array): PngParsed {
  const result: PngParsed = {
    chunks: [],
    text: {},
    dpi: null,
    exif: null,
    icc: null,
    xmp: null,
    bitDepth: 8,
    colorType: 6,
    animated: false,
    frames: 1,
  };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 8;
  while (offset + 12 <= bytes.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(
      bytes[offset + 4]!,
      bytes[offset + 5]!,
      bytes[offset + 6]!,
      bytes[offset + 7]!,
    );
    if (offset + 12 + length > bytes.length) break;
    const data = bytes.subarray(offset + 8, offset + 8 + length);
    result.chunks.push({ type, data });
    if (type === "IHDR" && data.length >= 13) {
      result.bitDepth = data[8]!;
      result.colorType = data[9]!;
    } else if (type === "pHYs" && data.length >= 9) {
      const x = view.getUint32(offset + 8);
      const y = view.getUint32(offset + 12);
      const unit = bytes[offset + 16]!;
      if (unit === 1) result.dpi = { x: x * 0.0254, y: y * 0.0254 };
    } else if (type === "tEXt" || type === "iTXt") {
      const zero = data.indexOf(0);
      if (zero > 0) {
        const key = decodeAscii(data.subarray(0, zero));
        let value: string;
        if (type === "tEXt") {
          value = new TextDecoder("latin1").decode(data.subarray(zero + 1));
        } else {
          // iTXt: keyword\0 compressionFlag compressionMethod language\0 translated\0 text
          const compressed = data[zero + 1] === 1;
          let cursor = zero + 3;
          const langEnd = data.indexOf(0, cursor);
          if (langEnd < 0) continue;
          const translatedEnd = data.indexOf(0, langEnd + 1);
          if (translatedEnd < 0) continue;
          cursor = translatedEnd + 1;
          const textBytes = data.subarray(cursor);
          if (compressed) {
            value = `[compressed ${textBytes.length} bytes]`;
          } else {
            value = new TextDecoder("utf-8", { fatal: false }).decode(
              textBytes,
            );
          }
        }
        if (key)
          result.text[key] =
            value.length > 2000 ? `${value.slice(0, 2000)}…` : value;
        if (key === "XML:com.adobe.xmp" || key.toLowerCase().includes("xmp"))
          result.xmp = { bytes: value.length };
      }
    } else if (type === "eXIf") {
      result.exif = data;
    } else if (type === "iCCP") {
      result.icc = data;
    } else if (type === "acTL" && data.length >= 8) {
      result.animated = true;
      result.frames = view.getUint32(offset + 8);
    } else if (type === "IEND") {
      break;
    }
    offset += 12 + length;
  }
  return result;
}

/* JPEG inspection */

type JpegParsed = {
  markers: string[];
  exif: Uint8Array | null;
  xmp: { bytes: number } | null;
  iccBytes: number;
  iptc: boolean;
  comments: string[];
  jfifDensity: { x: number; y: number; units: number } | null;
  progressive: boolean;
  components: number;
  software: string | null;
};

function parseJpegSegments(bytes: Uint8Array): JpegParsed {
  const result: JpegParsed = {
    markers: [],
    exif: null,
    xmp: null,
    iccBytes: 0,
    iptc: false,
    comments: [],
    jfifDensity: null,
    progressive: false,
    components: 0,
    software: null,
  };
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8) return result;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 2;
  while (offset + 4 <= bytes.length) {
    if (bytes[offset] !== 0xff) break;
    let marker = bytes[offset + 1]!;
    while (marker === 0xff && offset + 2 < bytes.length) {
      offset++;
      marker = bytes[offset + 1]!;
    }
    if (
      marker === 0xd8 ||
      marker === 0x01 ||
      (marker >= 0xd0 && marker <= 0xd7)
    ) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9) break;
    const length = view.getUint16(offset + 2);
    if (length < 2 || offset + 2 + length > bytes.length) break;
    const start = offset + 4;
    const data = bytes.subarray(start, offset + 2 + length);
    if (marker === 0xe0 && data.length >= 14) {
      result.markers.push("APP0/JFIF");
      if (
        data[0] === 0x4a &&
        data[1] === 0x46 &&
        data[2] === 0x49 &&
        data[3] === 0x46 &&
        data[4] === 0
      ) {
        result.jfifDensity = {
          units: data[7]!,
          x: view.getUint16(start + 8),
          y: view.getUint16(start + 10),
        };
      }
    } else if (marker === 0xe1) {
      if (
        data.length > 6 &&
        data[0] === 0x45 &&
        data[1] === 0x78 &&
        data[2] === 0x69 &&
        data[3] === 0x66 &&
        data[4] === 0 &&
        data[5] === 0
      ) {
        result.markers.push("APP1/Exif");
        result.exif = data.subarray(6);
      } else if (
        data.length > 28 &&
        decodeAscii(data.subarray(0, 28)).includes("http://ns.adobe.com/xap")
      ) {
        result.markers.push("APP1/XMP");
        result.xmp = { bytes: data.length };
      }
    } else if (marker === 0xe2) {
      if (
        data.length > 12 &&
        decodeAscii(data.subarray(0, 11)).startsWith("ICC_PROFILE")
      ) {
        result.iccBytes += data.length - 14;
      }
    } else if (marker === 0xed) {
      if (
        data.length > 5 &&
        decodeAscii(data.subarray(0, 13)).includes("Photoshop")
      ) {
        result.iptc = data.length > 40;
      }
    } else if (marker === 0xfe) {
      const comment = new TextDecoder("utf-8", { fatal: false }).decode(
        data.subarray(0, 256),
      );
      result.comments.push(comment);
      result.markers.push("COM");
    } else if (
      marker === 0xc2 ||
      marker === 0xc6 ||
      marker === 0xca ||
      marker === 0xce
    ) {
      result.progressive = true;
    } else if (
      [
        0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce,
        0xcf,
      ].includes(marker)
    ) {
      if (data.length >= 6) result.components = data[5]!;
    } else if (marker === 0xda) {
      break;
    }
    offset += 2 + length;
  }
  return result;
}

/* WebP inspection */

type WebpParsed = {
  exif: Uint8Array | null;
  xmp: { bytes: number } | null;
  iccBytes: number;
  animated: boolean;
  frames: number;
  chunks: string[];
};

function parseWebpChunks(bytes: Uint8Array): WebpParsed {
  const result: WebpParsed = {
    exif: null,
    xmp: null,
    iccBytes: 0,
    animated: false,
    frames: 1,
    chunks: [],
  };
  if (bytes.length < 16) return result;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 12;
  while (offset + 8 <= bytes.length) {
    const type = String.fromCharCode(
      bytes[offset]!,
      bytes[offset + 1]!,
      bytes[offset + 2]!,
      bytes[offset + 3]!,
    );
    const size = view.getUint32(offset + 4, true);
    const start = offset + 8;
    if (start + size > bytes.length) break;
    result.chunks.push(type);
    const data = bytes.subarray(start, start + size);
    if (type === "EXIF") {
      // Some writers prefix Exif\0\0 before the TIFF header.
      const tiffStart =
        data.length > 6 &&
        data[0] === 0x45 &&
        data[1] === 0x78 &&
        data[2] === 0x69 &&
        data[3] === 0x66
          ? 6
          : 0;
      result.exif = data.subarray(tiffStart);
    } else if (type === "XMP ") {
      result.xmp = { bytes: size };
    } else if (type === "ICCP") {
      result.iccBytes = size;
    } else if (type === "ANIM") {
      result.animated = true;
    } else if (type === "ANMF") {
      result.frames++;
    }
    offset = start + size + (size % 2);
  }
  return result;
}

function describeIcc(bytes: Uint8Array | null): string | null {
  if (!bytes || bytes.length < 40) return null;
  // ICC profile header: bytes 16..19 color space signature, 20..23 PCS.
  const space = decodeAscii(bytes.subarray(16, 20));
  const pcs = decodeAscii(bytes.subarray(20, 24));
  return `${space} (${pcs})`;
}

/** Read real metadata from PNG/JPEG/WebP/TIFF/GIF/AVIF/BMP headers. */
export function readImageMetadata(
  input: Uint8Array | ArrayLike<number>,
): ImageMetadataReport {
  const bytes =
    input instanceof Uint8Array
      ? input
      : Uint8Array.from(input as ArrayLike<number>);
  const info = inspectImage(bytes);
  const report: ImageMetadataReport = {
    format: info.format,
    mime: info.mime,
    width: info.width,
    height: info.height,
    size: info.size,
    bitDepth: info.bitDepth,
    hasAlpha: info.hasAlpha,
    orientation: info.orientation,
    frames: info.frames ?? 1,
    animated: (info.frames ?? 1) > 1,
    progressive: null,
    colorSpace: null,
    channels: null,
    dpi: null,
    exif: {
      present: false,
      make: null,
      model: null,
      software: null,
      dateTime: null,
      dateTimeOriginal: null,
      artist: null,
      copyright: null,
      exposureTime: null,
      fNumber: null,
      iso: null,
      focalLength: null,
      lensModel: null,
      flash: null,
      gps: null,
    },
    pngText: {},
    iccProfile: null,
    xmp: null,
    iptc: null,
    embeddedThumbnail: false,
    embeddedColorProfile: false,
    chunks: [],
    warnings: [],
  };
  let exifBlock: Uint8Array | null = null;
  if (info.format === "png") {
    const parsed = parsePngChunks(bytes);
    report.chunks = parsed.chunks.map((chunk) => chunk.type);
    report.pngText = parsed.text;
    report.bitDepth = parsed.bitDepth;
    report.frames = parsed.frames;
    report.animated = parsed.animated;
    const colorSpaces: Record<number, [string, number, boolean]> = {
      0: ["Grayscale", 1, false],
      2: ["RGB", 3, false],
      3: ["Indexed", 1, false],
      4: ["Grayscale + Alpha", 2, true],
      6: ["RGBA", 4, true],
    };
    const color = colorSpaces[parsed.colorType];
    if (color) {
      report.colorSpace = color[0];
      report.channels = color[1];
      report.hasAlpha = color[2];
    }
    if (parsed.dpi) report.dpi = { ...parsed.dpi, source: "PNG pHYs chunk" };
    exifBlock = parsed.exif;
    if (parsed.icc)
      report.iccProfile = {
        present: true,
        bytes: parsed.icc.length,
        description: describeIcc(
          parsed.icc.subarray(0, Math.min(parsed.icc.length, 200)),
        ),
      };
    if (parsed.xmp) report.xmp = { present: true, ...parsed.xmp };
    if (parsed.chunks.some((chunk) => chunk.type === "iCCP"))
      report.embeddedColorProfile = true;
  } else if (info.format === "jpeg") {
    const parsed = parseJpegSegments(bytes);
    report.chunks = parsed.markers;
    report.progressive = parsed.progressive;
    report.channels = parsed.components || null;
    report.colorSpace =
      parsed.components === 1
        ? "Grayscale"
        : parsed.components === 4
          ? "CMYK"
          : parsed.components === 3
            ? "YCbCr"
            : null;
    exifBlock = parsed.exif;
    if (parsed.jfifDensity) {
      report.dpi =
        parsed.jfifDensity.units === 1
          ? {
              x: parsed.jfifDensity.x,
              y: parsed.jfifDensity.y,
              source: "JFIF density (dots per inch)",
            }
          : parsed.jfifDensity.units === 2
            ? {
                x: parsed.jfifDensity.x * 2.54,
                y: parsed.jfifDensity.y * 2.54,
                source: "JFIF density (dots per cm)",
              }
            : null;
    }
    if (parsed.iccBytes > 0)
      report.iccProfile = {
        present: true,
        bytes: parsed.iccBytes,
        description: null,
      };
    if (parsed.xmp) report.xmp = { present: true, ...parsed.xmp };
    if (parsed.iptc) report.iptc = { present: true };
    if (parsed.comments.length)
      report.pngText.Comment = parsed.comments.join("\n");
    if (parsed.iccBytes > 0) report.embeddedColorProfile = true;
    if (parsed.progressive && !parsed.markers.includes("SOF2"))
      report.chunks.push("progressive");
  } else if (info.format === "webp") {
    const parsed = parseWebpChunks(bytes);
    report.chunks = parsed.chunks;
    report.frames = parsed.frames;
    report.animated = parsed.animated;
    exifBlock = parsed.exif;
    if (parsed.iccBytes > 0)
      report.iccProfile = {
        present: true,
        bytes: parsed.iccBytes,
        description: null,
      };
    if (parsed.xmp) report.xmp = { present: true, ...parsed.xmp };
    report.embeddedColorProfile = parsed.iccBytes > 0;
  } else if (info.format === "gif") {
    let frames = 0;
    for (let i = 0; i + 2 < bytes.length; i++)
      if (bytes[i] === 0x21 && bytes[i + 1] === 0xf9) frames++;
    report.frames = Math.max(1, frames);
    report.animated = report.frames > 1;
    report.colorSpace = "Indexed";
    report.channels = 3;
    report.hasAlpha = true;
  } else if (info.format === "tiff") {
    const little = bytes[0] === 0x49;
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const ifdOffset = view.getUint32(4, little);
    const { tags, nextIfd } = readTiffTags(bytes, little, ifdOffset);
    report.chunks = ["TIFF"];
    report.embeddedThumbnail = Boolean(nextIfd);
    report.colorSpace = "RGB";
    if (tags.has(0x010f) || tags.has(0x0110)) {
      exifBlock = bytes;
    }
    const xRes = tagNumber(tags, 0x011a);
    const yRes = tagNumber(tags, 0x011b);
    const unit = tagNumber(tags, 0x0128);
    if (xRes && yRes)
      report.dpi = {
        x: unit === 3 ? xRes * 2.54 : xRes,
        y: unit === 3 ? yRes * 2.54 : yRes,
        source:
          unit === 3
            ? "TIFF resolution (per cm)"
            : "TIFF resolution (per inch)",
      };
  } else if (info.format === "avif" || info.format === "heic") {
    report.chunks = info.format === "avif" ? ["avif"] : ["heic"];
    report.colorSpace = null;
  } else if (info.format === "bmp") {
    report.chunks = ["BMP"];
    report.colorSpace = "BGR";
  } else if (info.format === "svg") {
    report.chunks = ["SVG"];
    report.colorSpace = "Vector";
  } else if (info.format === "ico") {
    report.chunks = ["ICO"];
    report.colorSpace = "RGB(A)";
  }

  if (exifBlock) {
    const parsedExif = parseExifBlock(exifBlock);
    const { xResolution, yResolution, resolutionUnit, thumbnail, ...exif } =
      parsedExif;
    report.exif = exif;
    report.embeddedThumbnail = report.embeddedThumbnail || thumbnail;
    if (!report.dpi && xResolution && yResolution) {
      const multiplier = resolutionUnit === 3 ? 2.54 : 1;
      report.dpi = {
        x: Math.round(xResolution * multiplier * 100) / 100,
        y: Math.round(yResolution * multiplier * 100) / 100,
        source: "EXIF resolution",
      };
    }
    if (exif.gps) report.orientation = report.orientation || 1;
  }
  if (info.format === "jpeg" && report.orientation === 1) {
    // orientation is already reported by inspectImage
  }
  if ((report.frames ?? 1) > 1 && ["tiff", "gif", "webp"].includes(info.format))
    report.warnings.push(
      "This file contains multiple frames or pages. Processing tools that output a single raster use the first frame or page unless they explicitly support animation.",
    );
  return report;
}

/** Read DPI (dots per inch) metadata when present. */
export function readImageDpi(
  input: Uint8Array | ArrayLike<number>,
): { x: number; y: number; source: string } | null {
  return readImageMetadata(input).dpi;
}

function buildPngWithChunks(
  original: Uint8Array,
  transform: (
    type: string,
    data: Uint8Array,
    index: number,
  ) => Uint8Array[] | null,
): Uint8Array {
  const view = new DataView(
    original.buffer,
    original.byteOffset,
    original.byteLength,
  );
  const parts: Uint8Array[] = [original.subarray(0, 8)];
  let offset = 8;
  let insertedBeforeIdat = false;
  while (offset + 12 <= original.length) {
    const length = view.getUint32(offset);
    const type = String.fromCharCode(
      original[offset + 4]!,
      original[offset + 5]!,
      original[offset + 6]!,
      original[offset + 7]!,
    );
    if (offset + 12 + length > original.length) break;
    const data = original.subarray(offset + 8, offset + 8 + length);
    if (type === "IDAT" && !insertedBeforeIdat) {
      const extra = transform("__BEFORE_IDAT__", new Uint8Array(), 0);
      if (extra) parts.push(...extra);
      insertedBeforeIdat = true;
    }
    const replacement = transform(type, data, offset);
    if (replacement) parts.push(...replacement);
    else parts.push(original.subarray(offset, offset + 12 + length));
    offset += 12 + length;
  }
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(total);
  let cursor = 0;
  for (const part of parts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  return output;
}

function makePngPhysChunk(dpiX: number, dpiY: number) {
  const data = new Uint8Array(9);
  const view = new DataView(data.buffer);
  view.setUint32(0, Math.max(1, Math.round(dpiX / 0.0254)));
  view.setUint32(4, Math.max(1, Math.round(dpiY / 0.0254)));
  data[8] = 1; // pixels per meter
  return pngChunk("pHYs", data);
}

function setJpegDpi(bytes: Uint8Array, dpi: number): Uint8Array {
  if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8)
    throw new Error("Invalid JPEG file.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const dpiRounded = Math.max(1, Math.min(65535, Math.round(dpi)));
  let offset = 2;
  while (offset + 4 <= bytes.length && bytes[offset] === 0xff) {
    const marker = bytes[offset + 1]!;
    if (marker === 0xda || marker === 0xd9) break;
    const length = view.getUint16(offset + 2);
    if (length < 2 || offset + 2 + length > bytes.length) break;
    if (marker === 0xe0 && length >= 16) {
      const start = offset + 4;
      if (
        bytes[start] === 0x4a &&
        bytes[start + 1] === 0x46 &&
        bytes[start + 2] === 0x49 &&
        bytes[start + 3] === 0x46 &&
        bytes[start + 4] === 0
      ) {
        const copy = new Uint8Array(bytes);
        const copyView = new DataView(copy.buffer);
        copyView.setUint16(offset + 2 + 8, dpiRounded);
        copyView.setUint16(offset + 2 + 10, dpiRounded);
        copy[start + 7] = 1; // dots per inch
        return copy;
      }
    }
    offset += 2 + length;
  }
  // Insert a JFIF APP0 segment right after SOI.
  const payload = new Uint8Array([
    0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x01, 0x00, 0x00, 0x01, 0x00,
    0x01, 0x00, 0x00,
  ]);
  const app0 = new Uint8Array(4 + payload.length);
  app0[0] = 0xff;
  app0[1] = 0xe0;
  app0[2] = 0x00;
  app0[3] = payload.length + 2;
  app0.set(payload, 4);
  app0[10] = Math.floor(dpiRounded / 256);
  app0[9] = dpiRounded & 0xff;
  app0[12] = Math.floor(dpiRounded / 256);
  app0[11] = dpiRounded & 0xff;
  const output = new Uint8Array(bytes.length + app0.length);
  output.set(bytes.subarray(0, 2), 0);
  output.set(app0, 2);
  output.set(bytes.subarray(2), 2 + app0.length);
  return output;
}

/**
 * Rewrite DPI metadata only (no pixel changes). PNG gets a pHYs chunk and
 * JPEG gets JFIF density. WebP/GIF/BMP do not carry standard DPI metadata and
 * return an honest error.
 */
export function setImageDpiMetadata(
  input: Uint8Array | ArrayLike<number>,
  dpi: number,
): {
  bytes: Uint8Array;
  format: string;
  dpi: number;
  pixelsChanged: false;
  message: string;
} {
  const bytes =
    input instanceof Uint8Array
      ? input
      : Uint8Array.from(input as ArrayLike<number>);
  if (!(dpi > 0) || dpi > 2400)
    throw new Error("DPI must be between 1 and 2400.");
  const info = inspectImage(bytes);
  if (info.format === "png") {
    const phys = makePngPhysChunk(dpi, dpi);
    const output = buildPngWithChunks(bytes, (type) => {
      if (type === "__BEFORE_IDAT__") return [phys];
      if (type === "pHYs") return [];
      return null;
    });
    return {
      bytes: output,
      format: "png",
      dpi: Math.round(readImageDpi(output)?.x ?? dpi),
      pixelsChanged: false,
      message:
        "PNG pHYs metadata updated. Pixel dimensions and pixel data are unchanged; print size changes with DPI.",
    };
  }
  if (info.format === "jpeg") {
    const output = setJpegDpi(bytes, dpi);
    return {
      bytes: output,
      format: "jpeg",
      dpi,
      pixelsChanged: false,
      message:
        "JPEG JFIF density metadata updated. Pixel dimensions and pixel data are unchanged; print size changes with DPI.",
    };
  }
  throw new Error(
    `${info.format.toUpperCase()} does not support standard DPI metadata rewriting here. Convert to JPEG or PNG first; changing DPI never adds pixel detail.`,
  );
}

/** PNG chunk-level metadata removal without recompressing pixels. */
export function stripPngMetadataLossless(
  input: Uint8Array,
  options: { keepColorProfile?: boolean } = {},
): Uint8Array {
  const keep = new Set([
    "IHDR",
    "PLTE",
    "tRNS",
    "IDAT",
    "IEND",
    "gAMA",
    "cHRM",
    "sRGB",
    ...(options.keepColorProfile ? ["iCCP"] : []),
  ]);
  return buildPngWithChunks(input, (type) => {
    if (type === "__BEFORE_IDAT__") return [];
    return keep.has(type) ? null : [];
  });
}

/** Remove EXIF/XMP/IPTC/ICC/comments at the JPEG container level. */
export function stripJpegMetadataLossless(
  input: Uint8Array,
  options: { keepColorProfile?: boolean } = {},
): Uint8Array {
  if (input.length < 4 || input[0] !== 0xff || input[1] !== 0xd8)
    throw new Error("Invalid JPEG file.");
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const parts: Uint8Array[] = [input.subarray(0, 2)];
  let offset = 2;
  while (offset + 4 <= input.length) {
    if (input[offset] !== 0xff) {
      parts.push(input.subarray(offset));
      return concatBytes(parts);
    }
    const marker = input[offset + 1]!;
    if (marker === 0xda || marker === 0xd9) {
      parts.push(input.subarray(offset));
      return concatBytes(parts);
    }
    const length = view.getUint16(offset + 2);
    if (length < 2 || offset + 2 + length > input.length)
      throw new Error("JPEG segment is truncated.");
    const isJfifApp0 =
      marker === 0xe0 &&
      input[offset + 4] === 0x4a &&
      input[offset + 5] === 0x46 &&
      input[offset + 6] === 0x49 &&
      input[offset + 7] === 0x46;
    const isIccApp2 =
      marker === 0xe2 &&
      offset + 18 <= input.length &&
      decodeAscii(input.subarray(offset + 4, offset + 18)).startsWith(
        "ICC_PROFILE",
      );
    const isAdobeApp14 = marker === 0xee;
    const isAppSegment = marker >= 0xe0 && marker <= 0xef;
    const strip =
      marker === 0xfe ||
      (isAppSegment &&
        !isJfifApp0 &&
        !(options.keepColorProfile && isIccApp2) &&
        !isAdobeApp14);
    if (!strip) parts.push(input.subarray(offset, offset + 2 + length));
    offset += 2 + length;
  }
  parts.push(input.subarray(offset));
  return concatBytes(parts);
}

/** Remove EXIF/XMP chunks from WebP at container level without touching image data. */
export function stripWebpMetadataLossless(
  input: Uint8Array,
  options: { keepColorProfile?: boolean } = {},
): Uint8Array {
  if (input.length < 12) throw new Error("Invalid WebP file.");
  const view = new DataView(input.buffer, input.byteOffset, input.byteLength);
  const chunks: { type: string; bytes: Uint8Array }[] = [];
  let offset = 12;
  while (offset + 8 <= input.length) {
    const type = String.fromCharCode(
      input[offset]!,
      input[offset + 1]!,
      input[offset + 2]!,
      input[offset + 3]!,
    );
    const size = view.getUint32(offset + 4, true);
    const total = 8 + size + (size % 2);
    if (offset + total > input.length) break;
    const bytes = input.subarray(offset, offset + total);
    const remove =
      type === "EXIF" ||
      type === "XMP " ||
      (type === "ICCP" && !options.keepColorProfile);
    if (!remove) chunks.push({ type, bytes });
    offset += total;
  }
  const bodyLength = chunks.reduce((sum, chunk) => sum + chunk.bytes.length, 0);
  const output = new Uint8Array(12 + bodyLength);
  output.set(input.subarray(0, 12), 0);
  const outView = new DataView(output.buffer);
  outView.setUint32(4, 4 + bodyLength, true);
  let cursor = 12;
  for (const chunk of chunks) {
    output.set(chunk.bytes, cursor);
    cursor += chunk.bytes.length;
  }
  if (chunks[0]?.type === "VP8X" && chunks[0].bytes.length >= 9) {
    const flagsOffset = 12 + 8;
    // Clear EXIF/XMP flags; keep ICC flag only when preserving profile.
    let mask = 0x04 | 0x08; // EXIF (0x08) | XMP (0x04) in VP8X flags
    if (!options.keepColorProfile) mask |= 0x20;
    output[flagsOffset] = output[flagsOffset]! & ~mask;
  }
  return output;
}

function concatBytes(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(total);
  let cursor = 0;
  for (const part of parts) {
    output.set(part, cursor);
    cursor += part.length;
  }
  return output;
}

/* Validate pixel helpers used by metadata removal tests */

export function rasterOrientationSummary(image: RasterImage) {
  return {
    width: image.width,
    height: image.height,
    pixels: image.width * image.height,
  };
}
