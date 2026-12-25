/**
 * GIF codec: LZW encode/decode, color quantization and frame metadata.
 *
 * Pure JavaScript, so GIF work runs in Node and the browser. Video decoding
 * still needs the browser; this module handles everything after frames exist.
 */

export type GifFrame = {
  indices: Uint8Array;
  /** RGB triples, 3 bytes per color. */
  palette: Uint8Array;
  delayMs: number;
  disposal: number;
  transparentIndex: number | null;
};

export type GifImage = {
  width: number;
  height: number;
  frames: GifFrame[];
  loop: number;
  version: string;
};

export type IndexedFrame = {
  indices: Uint8Array;
  palette: Uint8Array;
};

const MAX_PIXELS = 4096 * 4096;

/* ------------------------------- quantization ------------------------------ */

/**
 * Median-cut quantization of RGBA pixels to at most `maxColors`.
 * Alpha under 128 becomes one transparent slot.
 */
export function quantizeFrame(
  rgba: Uint8Array,
  width: number,
  height: number,
  maxColors = 256,
): IndexedFrame & { transparentIndex: number | null } {
  if (rgba.length !== width * height * 4)
    throw new Error("Pixel buffer does not match its size.");
  if (width * height > MAX_PIXELS)
    throw new Error("Frame is too large to quantize.");
  const limit = Math.max(2, Math.min(256, Math.round(maxColors)));
  const histogram = new Map<number, number>();
  let hasAlpha = false;
  for (let index = 0; index < rgba.length; index += 4) {
    if (rgba[index + 3]! < 128) {
      hasAlpha = true;
      continue;
    }
    const key =
      (rgba[index]! << 16) | (rgba[index + 1]! << 8) | rgba[index + 2]!;
    histogram.set(key, (histogram.get(key) ?? 0) + 1);
  }
  if (histogram.size === 0) histogram.set(0, 1);
  const colors = [...histogram.entries()].map(([key, count]) => ({
    r: (key >> 16) & 0xff,
    g: (key >> 8) & 0xff,
    b: key & 0xff,
    count,
  }));
  type Box = { colors: typeof colors };
  const boxes: Box[] = [{ colors }];
  while (boxes.length < limit) {
    // Split the box with the widest color range.
    let bestIndex = -1;
    let bestRange = 0;
    boxes.forEach((box, index) => {
      if (box.colors.length < 2) return;
      for (const channel of ["r", "g", "b"] as const) {
        const values = box.colors.map((color) => color[channel]);
        const range = Math.max(...values) - Math.min(...values);
        if (range > bestRange) {
          bestRange = range;
          bestIndex = index;
        }
      }
    });
    if (bestIndex < 0) break;
    const box = boxes[bestIndex]!;
    const channel = (["r", "g", "b"] as const)
      .map((key) => ({
        key,
        range:
          Math.max(...box.colors.map((color) => color[key])) -
          Math.min(...box.colors.map((color) => color[key])),
      }))
      .sort((a, b) => b.range - a.range)[0]!.key;
    const sorted = [...box.colors].sort((a, b) => a[channel] - b[channel]);
    const middle = Math.floor(sorted.length / 2);
    boxes.splice(
      bestIndex,
      1,
      { colors: sorted.slice(0, middle) },
      { colors: sorted.slice(middle) },
    );
  }
  const averages = boxes.map((box) => {
    const total = box.colors.reduce((sum, color) => sum + color.count, 0) || 1;
    return {
      r: Math.round(
        box.colors.reduce((sum, color) => sum + color.r * color.count, 0) /
          total,
      ),
      g: Math.round(
        box.colors.reduce((sum, color) => sum + color.g * color.count, 0) /
          total,
      ),
      b: Math.round(
        box.colors.reduce((sum, color) => sum + color.b * color.count, 0) /
          total,
      ),
    };
  });
  const paletteSize = Math.min(256, averages.length + (hasAlpha ? 1 : 0));
  const palette = new Uint8Array(paletteSize * 3);
  averages
    .slice(0, hasAlpha ? paletteSize - 1 : paletteSize)
    .forEach((color, index) => {
      palette[index * 3] = color.r;
      palette[index * 3 + 1] = color.g;
      palette[index * 3 + 2] = color.b;
    });
  const transparentIndex = hasAlpha ? paletteSize - 1 : null;
  const indices = new Uint8Array(width * height);
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    if (rgba[pixel * 4 + 3]! < 128 && transparentIndex !== null) {
      indices[pixel] = transparentIndex;
      continue;
    }
    const r = rgba[pixel * 4]!;
    const g = rgba[pixel * 4 + 1]!;
    const b = rgba[pixel * 4 + 2]!;
    let best = 0;
    let bestDistance = Infinity;
    for (let index = 0; index < averages.length; index += 1) {
      const color = averages[index]!;
      const distance =
        (r - color.r) ** 2 + (g - color.g) ** 2 + (b - color.b) ** 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = index;
      }
    }
    indices[pixel] = best;
  }
  return { indices, palette, transparentIndex };
}

/* ----------------------------------- LZW ----------------------------------- */

function lzwEncode(indices: Uint8Array, minCodeSize: number): Uint8Array {
  const clear = 1 << minCodeSize;
  const end = clear + 1;
  let dictionary = new Map<number, number>();
  let next = end + 1;
  let codeSize = minCodeSize + 1;
  const out: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;
  const emit = (code: number) => {
    bitBuffer |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      out.push(bitBuffer & 0xff);
      bitBuffer >>= 8;
      bitCount -= 8;
    }
  };
  const reset = () => {
    dictionary = new Map();
    next = end + 1;
    codeSize = minCodeSize + 1;
  };
  emit(clear);
  reset();
  let prefix = indices[0] ?? 0;
  for (let index = 1; index < indices.length; index += 1) {
    const char = indices[index]!;
    // Codes stay below 4096 and colors below 256, so both fit in one key.
    const key = (prefix << 8) | char;
    const known = dictionary.get(key);
    if (known !== undefined) {
      prefix = known;
      continue;
    }
    emit(prefix);
    dictionary.set(key, next);
    next += 1;
    if (next > 1 << codeSize && codeSize < 12) codeSize += 1;
    if (next >= 4096) {
      emit(clear);
      reset();
    }
    prefix = char;
  }
  emit(prefix);
  emit(end);
  if (bitCount > 0) out.push(bitBuffer & 0xff);
  return Uint8Array.from(out);
}

function lzwDecode(
  data: Uint8Array,
  minCodeSize: number,
  expected: number,
): Uint8Array {
  const clear = 1 << minCodeSize;
  const end = clear + 1;
  let dictionary: Uint8Array[] = [];
  let codeSize = minCodeSize + 1;
  let next = end + 1;
  const reset = () => {
    dictionary = [];
    for (let index = 0; index < clear; index += 1)
      dictionary[index] = Uint8Array.of(index);
    dictionary[clear] = new Uint8Array();
    dictionary[end] = new Uint8Array();
    next = end + 1;
    codeSize = minCodeSize + 1;
  };
  reset();
  const out = new Uint8Array(expected);
  let written = 0;
  let bitBuffer = 0;
  let bitCount = 0;
  let offset = 0;
  let previous: Uint8Array | null = null;
  while (offset <= data.length) {
    while (bitCount < codeSize && offset < data.length) {
      bitBuffer |= data[offset++]! << bitCount;
      bitCount += 8;
    }
    if (bitCount < codeSize) break;
    const code = bitBuffer & ((1 << codeSize) - 1);
    bitBuffer >>= codeSize;
    bitCount -= codeSize;
    if (code === clear) {
      reset();
      previous = null;
      continue;
    }
    if (code === end) break;
    let entry: Uint8Array;
    if (code < next && dictionary[code]) entry = dictionary[code]!;
    else if (previous) entry = Uint8Array.of(...previous, previous[0]!);
    else throw new Error("Corrupt GIF image data.");
    for (const value of entry) {
      if (written >= out.length) break;
      out[written++] = value;
    }
    if (previous) {
      dictionary[next] = Uint8Array.of(...previous, entry[0]!);
      next += 1;
      if (next === 1 << codeSize && codeSize < 12) codeSize += 1;
    }
    previous = entry;
  }
  return out.subarray(0, written);
}

/* ---------------------------------- encode --------------------------------- */

function colorTableBits(colors: number): number {
  let bits = 1;
  while (1 << bits < colors) bits += 1;
  return Math.max(1, Math.min(8, bits));
}

export function encodeGif(options: {
  width: number;
  height: number;
  frames: readonly (IndexedFrame & {
    delayMs?: number;
    disposal?: number;
    transparentIndex?: number | null;
  })[];
  loop?: number;
}): Uint8Array {
  const { width, height, frames } = options;
  if (
    !Number.isInteger(width) ||
    !Number.isInteger(height) ||
    width < 1 ||
    height < 1
  )
    throw new Error("GIF dimensions must be positive integers.");
  if (width * height > MAX_PIXELS) throw new Error("GIF frame is too large.");
  if (frames.length === 0) throw new Error("A GIF needs at least one frame.");
  if (frames.length > 500)
    throw new Error("At most 500 GIF frames are supported.");
  const chunks: number[] = [];
  const push = (...values: number[]) => chunks.push(...values);
  const entry = (text: string) => {
    for (const char of text) push(char.charCodeAt(0));
  };
  entry("GIF89a");
  push(
    width & 0xff,
    (width >> 8) & 0xff,
    height & 0xff,
    (height >> 8) & 0xff,
    0x70,
    0,
    0,
  );
  push(0x21, 0xff, 0x0b);
  entry("NETSCAPE2.0");
  push(
    0x03,
    0x01,
    (options.loop ?? 0) & 0xff,
    ((options.loop ?? 0) >> 8) & 0xff,
    0,
  );
  for (const frame of frames) {
    if (frame.indices.length !== width * height)
      throw new Error("Every GIF frame must match the image size.");
    const colors = Math.max(2, frame.palette.length / 3);
    if (colors > 256)
      throw new Error("A GIF palette holds at most 256 colors.");
    const bits = colorTableBits(colors);
    const delay = Math.max(2, Math.round((frame.delayMs ?? 100) / 10));
    const disposal = frame.disposal ?? 1;
    const transparent = frame.transparentIndex ?? null;
    push(0x21, 0xf9, 0x04, (disposal << 2) | (transparent !== null ? 1 : 0));
    push(delay & 0xff, (delay >> 8) & 0xff);
    push(transparent ?? 0, 0);
    push(
      0x2c,
      0,
      0,
      0,
      0,
      width & 0xff,
      (width >> 8) & 0xff,
      height & 0xff,
      (height >> 8) & 0xff,
    );
    push(0x80 | (bits - 1));
    const table = new Uint8Array((1 << bits) * 3);
    table.set(frame.palette);
    for (const value of table) push(value);
    const minCodeSize = Math.max(2, bits);
    const compressed = lzwEncode(frame.indices, minCodeSize);
    push(minCodeSize);
    for (let offset = 0; offset < compressed.length; offset += 255) {
      const size = Math.min(255, compressed.length - offset);
      push(size);
      for (let index = offset; index < offset + size; index += 1)
        push(compressed[index]!);
    }
    push(0);
  }
  push(0x3b);
  return Uint8Array.from(chunks);
}

/* ---------------------------------- decode --------------------------------- */

export function decodeGif(input: Uint8Array): GifImage {
  const bytes = input;
  const text = (offset: number, length: number) =>
    String.fromCharCode(...bytes.slice(offset, offset + length));
  const signature = text(0, 6);
  if (signature !== "GIF87a" && signature !== "GIF89a")
    throw new Error("This is not a GIF file.");
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const width = view.getUint16(6, true);
  const height = view.getUint16(8, true);
  if (width * height > MAX_PIXELS) throw new Error("GIF is too large.");
  const packed = bytes[10]!;
  const hasGlobal = (packed & 0x80) !== 0;
  const globalBits = (packed & 0x07) + 1;
  let offset = 13;
  let globalPalette: Uint8Array | null = null;
  if (hasGlobal) {
    globalPalette = bytes.slice(offset, offset + 3 * (1 << globalBits));
    offset += 3 * (1 << globalBits);
  }
  const frames: GifFrame[] = [];
  let loop = 0;
  let delayMs = 100;
  let disposal = 1;
  let transparentIndex: number | null = null;
  const readSubBlocks = (): Uint8Array => {
    const parts: Uint8Array[] = [];
    while (bytes[offset] !== 0) {
      const size = bytes[offset]!;
      offset += 1;
      parts.push(bytes.slice(offset, offset + size));
      offset += size;
    }
    offset += 1;
    const total = parts.reduce((sum, part) => sum + part.length, 0);
    const out = new Uint8Array(total);
    let cursor = 0;
    for (const part of parts) {
      out.set(part, cursor);
      cursor += part.length;
    }
    return out;
  };
  while (offset < bytes.length) {
    const marker = bytes[offset]!;
    offset += 1;
    if (marker === 0x3b) break;
    if (marker === 0x21) {
      const label = bytes[offset]!;
      offset += 1;
      if (label === 0xf9) {
        const size = bytes[offset]!;
        offset += 1;
        const flags = bytes[offset]!;
        disposal = (flags >> 2) & 0x07;
        delayMs = view.getUint16(offset + 1, true) * 10;
        transparentIndex = flags & 0x01 ? bytes[offset + 3]! : null;
        offset += size;
        offset += 1;
      } else if (label === 0xff) {
        const size = bytes[offset]!;
        offset += 1;
        const app = text(offset, size);
        offset += size;
        const data = readSubBlocks();
        if (app === "NETSCAPE2.0" && data.length >= 3 && data[0] === 1)
          loop = data[1]! | (data[2]! << 8);
      } else {
        offset += 1;
        readSubBlocks();
      }
      continue;
    }
    if (marker !== 0x2c) throw new Error("Corrupt GIF block.");
    const left = view.getUint16(offset, true);
    const top = view.getUint16(offset + 2, true);
    const frameWidth = view.getUint16(offset + 4, true);
    const frameHeight = view.getUint16(offset + 6, true);
    const framePacked = bytes[offset + 8]!;
    offset += 9;
    let palette = globalPalette;
    if (framePacked & 0x80) {
      const bits = (framePacked & 0x07) + 1;
      palette = bytes.slice(offset, offset + 3 * (1 << bits));
      offset += 3 * (1 << bits);
    }
    if (!palette) throw new Error("GIF frame has no color table.");
    if (
      left !== 0 ||
      top !== 0 ||
      frameWidth !== width ||
      frameHeight !== height
    )
      throw new Error(
        "GIF frames with offsets or partial sizes are not supported.",
      );
    const minCodeSize = bytes[offset]!;
    offset += 1;
    const compressed = readSubBlocks();
    const indices = lzwDecode(compressed, minCodeSize, width * height);
    frames.push({
      indices,
      palette: palette.slice(),
      delayMs,
      disposal,
      transparentIndex,
    });
  }
  if (frames.length === 0) throw new Error("GIF contains no frames.");
  return { width, height, frames, loop, version: signature };
}

/** Expand an indexed GIF frame to RGBA for previews and re-encoding. */
export function gifFrameToRgba(
  frame: GifFrame,
  width: number,
  height: number,
): Uint8Array {
  const rgba = new Uint8Array(width * height * 4);
  for (let pixel = 0; pixel < width * height; pixel += 1) {
    const index = frame.indices[pixel] ?? 0;
    const transparent = frame.transparentIndex === index;
    rgba[pixel * 4] = frame.palette[index * 3] ?? 0;
    rgba[pixel * 4 + 1] = frame.palette[index * 3 + 1] ?? 0;
    rgba[pixel * 4 + 2] = frame.palette[index * 3 + 2] ?? 0;
    rgba[pixel * 4 + 3] = transparent ? 0 : 255;
  }
  return rgba;
}

export function gifSummary(image: GifImage): {
  frames: number;
  durationSec: number;
  averageDelayMs: number;
  loop: number;
  colors: number;
} {
  const delays = image.frames.map((frame) => frame.delayMs);
  return {
    frames: image.frames.length,
    durationSec:
      Math.round((delays.reduce((sum, delay) => sum + delay, 0) / 1000) * 100) /
      100,
    averageDelayMs: Math.round(
      delays.reduce((sum, delay) => sum + delay, 0) / delays.length,
    ),
    loop: image.loop,
    colors: Math.round(
      image.frames.reduce((sum, frame) => sum + frame.palette.length / 3, 0) /
        image.frames.length,
    ),
  };
}
