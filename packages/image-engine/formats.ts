/** Multi-resolution ICO container writer (PNG-compressed entries). */

export type IcoEntry = {
  /** Square icon size in pixels (1-256). */
  size: number;
  /** PNG bytes encoded at exactly size × size. */
  pngBytes: Uint8Array;
};

function isPng(bytes: Uint8Array) {
  return (
    bytes.length > 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  );
}

/**
 * Build a valid ICO file containing PNG-compressed icon entries. This is the
 * same structure modern browsers expect for favicons; it is never a renamed
 * PNG file.
 */
export function encodeIco(entries: IcoEntry[]): Uint8Array {
  if (!entries.length) throw new Error("ICO requires at least one entry.");
  if (entries.length > 32) throw new Error("ICO supports at most 32 entries.");
  const normalized = entries.map((entry) => {
    if (!Number.isInteger(entry.size) || entry.size < 1 || entry.size > 256)
      throw new Error("ICO entry size must be between 1 and 256 pixels.");
    if (!isPng(entry.pngBytes))
      throw new Error("ICO entries must be PNG images.");
    return entry;
  });
  const headerSize = 6 + normalized.length * 16;
  const total =
    headerSize +
    normalized.reduce((sum, item) => sum + item.pngBytes.length, 0);
  const output = new Uint8Array(total);
  const view = new DataView(output.buffer);
  view.setUint16(0, 0, true); // reserved
  view.setUint16(2, 1, true); // type 1 = icon
  view.setUint16(4, normalized.length, true);
  let cursor = headerSize;
  normalized.forEach((entry, index) => {
    const base = 6 + index * 16;
    output[base] = entry.size === 256 ? 0 : entry.size;
    output[base + 1] = entry.size === 256 ? 0 : entry.size;
    output[base + 2] = 0; // palette colors
    output[base + 3] = 0;
    view.setUint16(base + 4, 1, true); // color planes
    view.setUint16(base + 6, 32, true); // bits per pixel
    view.setUint32(base + 8, entry.pngBytes.length, true);
    view.setUint32(base + 12, cursor, true);
    output.set(entry.pngBytes, cursor);
    cursor += entry.pngBytes.length;
  });
  return output;
}

/** Parse the directory of an ICO file (used by tests and inspection). */
export function inspectIco(bytes: Uint8Array): {
  valid: boolean;
  count: number;
  entries: {
    width: number;
    height: number;
    bitCount: number;
    size: number;
    offset: number;
    format: "png" | "bmp" | "unknown";
  }[];
} {
  if (bytes.length < 6) return { valid: false, count: 0, entries: [] };
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const reserved = view.getUint16(0, true);
  const type = view.getUint16(2, true);
  const count = view.getUint16(4, true);
  if (
    reserved !== 0 ||
    type !== 1 ||
    count === 0 ||
    bytes.length < 6 + count * 16
  )
    return { valid: false, count: 0, entries: [] };
  const entries = [];
  for (let i = 0; i < count; i++) {
    const base = 6 + i * 16;
    const width = bytes[base] || 256;
    const height = bytes[base + 1] || 256;
    const size = view.getUint32(base + 8, true);
    const offset = view.getUint32(base + 12, true);
    if (offset + size > bytes.length)
      return { valid: false, count, entries: [] };
    const data = bytes.subarray(offset, offset + size);
    entries.push({
      width,
      height,
      bitCount: view.getUint16(base + 6, true),
      size,
      offset,
      format: isPng(data)
        ? ("png" as const)
        : data[0] === 40
          ? ("bmp" as const)
          : ("unknown" as const),
    });
  }
  return { valid: true, count, entries };
}

const BASE64_CHUNK = 0x8000;

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += BASE64_CHUNK)
    binary += String.fromCharCode(...bytes.subarray(i, i + BASE64_CHUNK));
  if (typeof btoa === "function") return btoa(binary);
  const BufferCtor = (
    globalThis as unknown as {
      Buffer?: {
        from: (
          value: string,
          encoding: string,
        ) => { toString: (encoding: string) => string };
      };
    }
  ).Buffer;
  if (BufferCtor) return BufferCtor.from(binary, "binary").toString("base64");
  throw new Error("Base64 encoder is unavailable.");
}

export function base64ToBytes(value: string): Uint8Array {
  const cleaned = value.replace(/^data:[^;]+;base64,/, "").replace(/\s+/g, "");
  if (
    !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(
      cleaned,
    )
  )
    throw new Error("Invalid Base64 data.");
  if (typeof atob === "function") {
    const binary = atob(cleaned);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }
  const BufferCtor = (
    globalThis as unknown as {
      Buffer?: { from: (value: string, encoding: string) => Uint8Array };
    }
  ).Buffer;
  if (BufferCtor) return new Uint8Array(BufferCtor.from(cleaned, "base64"));
  throw new Error("Base64 decoder is unavailable.");
}

export function imageToDataUrl(bytes: Uint8Array, mime: string) {
  return `data:${mime};base64,${bytesToBase64(bytes)}`;
}

/** Generate standard favicon sizes from a square source icon. */
export const FAVICON_SIZES = [16, 32, 48, 64, 180, 192, 256, 512] as const;

export type FaviconAsset = {
  name: string;
  bytes: Uint8Array;
  mime: string;
  size: number;
  role: string;
};

/**
 * Build a complete favicon package: PNG icons, a valid multi-size ICO,
 * Apple touch icon, manifest and HTML snippets.
 */
export async function createFaviconPackage(
  squareIcon: { width: number; height: number; data: Uint8ClampedArray },
  resize: (
    image: { width: number; height: number; data: Uint8ClampedArray },
    size: number,
  ) => { width: number; height: number; data: Uint8ClampedArray },
  encode: (
    image: { width: number; height: number; data: Uint8ClampedArray },
    format: "png" | "webp",
  ) => Promise<Uint8Array>,
): Promise<{
  assets: FaviconAsset[];
  icoBytes: Uint8Array;
  manifest: string;
  htmlSnippet: string;
}> {
  const assets: FaviconAsset[] = [];
  const icoEntries: IcoEntry[] = [];
  for (const size of FAVICON_SIZES) {
    const icon = resize(squareIcon, size);
    const png = await encode(icon, "png");
    const name =
      size === 180
        ? "apple-touch-icon.png"
        : size === 192
          ? "icon-192.png"
          : size === 512
            ? "icon-512.png"
            : `favicon-${size}x${size}.png`;
    const role =
      size === 180
        ? "Apple touch icon"
        : size === 192 || size === 512
          ? "Web app manifest icon"
          : "Favicon PNG";
    assets.push({ name, bytes: png, mime: "image/png", size, role });
    if ([16, 32, 48, 64].includes(size))
      icoEntries.push({ size, pngBytes: png });
  }
  const icoBytes = encodeIco(icoEntries);
  assets.unshift({
    name: "favicon.ico",
    bytes: icoBytes,
    mime: "image/x-icon",
    size: 256,
    role: "Multi-resolution ICO (16, 32, 48, 64)",
  });
  const icoWebp = await encode(resize(squareIcon, 512), "webp");
  assets.push({
    name: "icon-512.webp",
    bytes: icoWebp,
    mime: "image/webp",
    size: 512,
    role: "Optional WebP icon",
  });
  const manifest = JSON.stringify(
    {
      icons: [
        { src: "/icon-192.png", sizes: "192x192", type: "image/png" },
        { src: "/icon-512.png", sizes: "512x512", type: "image/png" },
        { src: "/icon-512.webp", sizes: "512x512", type: "image/webp" },
      ],
    },
    null,
    2,
  );
  const htmlSnippet = `<!-- Utilora favicon package -->
<link rel="icon" href="/favicon.ico" sizes="any" />
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png" />
<link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png" />
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png" />
<link rel="manifest" href="/site.webmanifest" />`;
  assets.push({
    name: "site.webmanifest",
    bytes: new TextEncoder().encode(`${manifest}\n`),
    mime: "application/manifest+json",
    size: 0,
    role: "Web app manifest snippet",
  });
  assets.push({
    name: "favicon-html.txt",
    bytes: new TextEncoder().encode(`${htmlSnippet}\n`),
    mime: "text/plain",
    size: 0,
    role: "HTML integration snippet",
  });
  return { assets, icoBytes, manifest, htmlSnippet };
}
