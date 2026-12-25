/** Icon containers that wrap ready-made PNG files. No pixels are re-encoded. */
export type IconPng = { size: number; bytes: Uint8Array };

function checked(images: IconPng[]) {
  if (!images.length) throw Error("An icon needs at least one PNG image.");
  for (const { bytes } of images)
    if (bytes[0] !== 0x89 || bytes[1] !== 0x50 || bytes[2] !== 0x4e)
      throw Error("Icon images must be PNG files.");
  return images;
}

/** Windows .ico, sizes 1 to 256. */
export function encodeIco(images: IconPng[]): Uint8Array<ArrayBuffer> {
  for (const { size } of checked(images))
    if (size < 1 || size > 256) throw Error("ICO images are 1 to 256 px.");
  let offset = 6 + images.length * 16;
  const out = new Uint8Array(
    images.reduce((sum, image) => sum + image.bytes.length, offset),
  );
  const view = new DataView(out.buffer);
  view.setUint16(2, 1, true);
  view.setUint16(4, images.length, true);
  images.forEach(({ size, bytes }, i) => {
    const at = 6 + i * 16;
    out[at] = out[at + 1] = size % 256;
    view.setUint16(at + 4, 1, true);
    view.setUint16(at + 6, 32, true);
    view.setUint32(at + 8, bytes.length, true);
    view.setUint32(at + 12, offset, true);
    out.set(bytes, offset);
    offset += bytes.length;
  });
  return out;
}

const ICNS_TYPES: Record<number, string[]> = {
  16: ["icp4"],
  32: ["icp5", "ic11"],
  64: ["ic12"],
  128: ["ic07"],
  256: ["ic08", "ic13"],
  512: ["ic09", "ic14"],
  1024: ["ic10"],
};

/** macOS .icns. Retina entries reuse the PNG with the same pixel size. */
export function encodeIcns(images: IconPng[]): Uint8Array<ArrayBuffer> {
  const entries = checked(images).flatMap(({ size, bytes }) => {
    const types = ICNS_TYPES[size];
    if (!types) throw Error(`ICNS has no ${size} px image type.`);
    return types.map((type) => ({ type, bytes }));
  });
  const out = new Uint8Array(
    entries.reduce((sum, entry) => sum + 8 + entry.bytes.length, 8),
  );
  const view = new DataView(out.buffer);
  const tag = (text: string, at: number) =>
    [...text].forEach((c, i) => (out[at + i] = c.charCodeAt(0)));
  tag("icns", 0);
  view.setUint32(4, out.length);
  let at = 8;
  for (const { type, bytes } of entries) {
    tag(type, at);
    view.setUint32(at + 4, bytes.length + 8);
    out.set(bytes, at + 8);
    at += 8 + bytes.length;
  }
  return out;
}
