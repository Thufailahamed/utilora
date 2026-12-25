/** QR payload builders and QR/barcode rendering for Phase 9. */
import {
  assertColor,
  bytesToBase64,
  encodePng,
  escapeXml,
  parseColor,
  type Rgb,
} from "./core.ts";

export type QrOptions = {
  size?: number;
  margin?: number;
  errorCorrection?: "L" | "M" | "Q" | "H";
  foreground?: string;
  background?: string;
  logoDataUri?: string;
};

export type QrResult = {
  payload: string;
  svg: string;
  pngBase64: string;
  modules: number;
  version: number;
  errorCorrection: string;
  svgName: string;
  pngName: string;
};

/** Escape the WIFI: payload metacharacters. */
function wifiEscape(value: string): string {
  return value.replace(/([\\;,:"])/g, "\\$1");
}

export function wifiPayload(
  ssid: string,
  password: string,
  encryption: "WPA" | "WEP" | "nopass",
  hidden: boolean,
): string {
  if (!ssid.trim()) throw new Error("The network name (SSID) is required.");
  return `WIFI:T:${encryption};S:${wifiEscape(ssid)};P:${wifiEscape(password)};${hidden ? "H:true;" : ""};`;
}

export function emailPayload(
  to: string,
  subject: string,
  body: string,
): string {
  const params = new URLSearchParams();
  if (subject) params.set("subject", subject);
  if (body) params.set("body", body);
  const query = params.toString();
  return `mailto:${to.trim()}${query ? `?${query}` : ""}`;
}

export function smsPayload(phone: string, message: string): string {
  const digits = phone.replace(/[^\d+]/g, "");
  if (!digits) throw new Error("A phone number is required.");
  return `SMSTO:${digits}:${message}`;
}

export function whatsappPayload(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7)
    throw new Error("Enter a phone number with country code.");
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ""}`;
}

export type VCardInput = {
  firstName: string;
  lastName: string;
  organization: string;
  title: string;
  phone: string;
  email: string;
  website: string;
  street: string;
  city: string;
  region: string;
  postalCode: string;
  country: string;
};

function vcardLine(value: string): string {
  return value.replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n");
}

export function vcardPayload(card: VCardInput): string {
  if (!card.firstName && !card.lastName && !card.organization)
    throw new Error("Enter a name or an organization for the contact.");
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${vcardLine(card.lastName)};${vcardLine(card.firstName)};;;`,
    `FN:${vcardLine([card.firstName, card.lastName].filter(Boolean).join(" "))}`,
  ];
  if (card.organization) lines.push(`ORG:${vcardLine(card.organization)}`);
  if (card.title) lines.push(`TITLE:${vcardLine(card.title)}`);
  if (card.phone) lines.push(`TEL;TYPE=CELL:${vcardLine(card.phone)}`);
  if (card.email) lines.push(`EMAIL:${vcardLine(card.email)}`);
  if (card.website) lines.push(`URL:${vcardLine(card.website)}`);
  if (
    card.street ||
    card.city ||
    card.region ||
    card.postalCode ||
    card.country
  )
    lines.push(
      `ADR;TYPE=WORK:;;${vcardLine(card.street)};${vcardLine(card.city)};${vcardLine(card.region)};${vcardLine(card.postalCode)};${vcardLine(card.country)}`,
    );
  lines.push("END:VCARD");
  return lines.join("\n");
}

export function locationPayload(
  latitude: number,
  longitude: number,
  label: string,
): string {
  if (latitude < -90 || latitude > 90)
    throw new Error("Latitude must be -90 to 90.");
  if (longitude < -180 || longitude > 180)
    throw new Error("Longitude must be -180 to 180.");
  const rounded = `${latitude.toFixed(6)},${longitude.toFixed(6)}`;
  return label.trim()
    ? `geo:${rounded}?q=${rounded}(${encodeURIComponent(label.trim())})`
    : `geo:${rounded}`;
}

/** Format a local ISO datetime value as the UTC stamp used by iCalendar. */
export function icsStamp(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime()))
    throw new Error(`Invalid date/time: ${value}`);
  return `${date.getUTCFullYear()}${String(date.getUTCMonth() + 1).padStart(2, "0")}${String(date.getUTCDate()).padStart(2, "0")}T${String(date.getUTCHours()).padStart(2, "0")}${String(date.getUTCMinutes()).padStart(2, "0")}${String(date.getUTCSeconds()).padStart(2, "0")}Z`;
}

export function calendarPayload(input: {
  title: string;
  start: string;
  end: string;
  location: string;
  description: string;
}): string {
  if (!input.title.trim()) throw new Error("An event title is required.");
  const start = new Date(input.start);
  const end = new Date(input.end);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()))
    throw new Error("Start and end must be valid date/time values.");
  if (end.getTime() <= start.getTime())
    throw new Error("The event end must be after its start.");
  const clean = (value: string) =>
    value.replace(/([\\;,])/g, "\\$1").replace(/\n/g, "\\n");
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Utilora//Generator//EN",
    "BEGIN:VEVENT",
    `UID:${Date.now()}-${Math.abs(start.getTime())}@utilora.local`,
    `DTSTAMP:${icsStamp(new Date().toISOString())}`,
    `DTSTART:${icsStamp(input.start)}`,
    `DTEND:${icsStamp(input.end)}`,
    `SUMMARY:${clean(input.title)}`,
    ...(input.location ? [`LOCATION:${clean(input.location)}`] : []),
    ...(input.description ? [`DESCRIPTION:${clean(input.description)}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ].join("\r\n");
}

const LOGO_PATTERN = /^data:image\/(png|jpeg);base64,[a-z0-9+/=\s]+$/i;

/** Render a QR code as SVG and PNG with optional colours and a centre logo. */
export async function renderQr(
  payload: string,
  options: QrOptions = {},
): Promise<QrResult> {
  if (!payload.trim()) throw new Error("The QR code content is empty.");
  if (payload.length > 2500)
    throw new Error("QR content is limited to 2,500 characters.");
  const size = Math.round(options.size ?? 320);
  if (size < 96 || size > 2048) throw new Error("QR size must be 96–2048 px.");
  const margin = Math.round(options.margin ?? 4);
  if (margin < 0 || margin > 16)
    throw new Error("QR margin must be 0–16 modules.");
  const level = options.errorCorrection ?? "M";
  const foreground = assertColor(options.foreground ?? "#111111", "Foreground");
  const background = assertColor(options.background ?? "#ffffff", "Background");
  if (foreground === background)
    throw new Error("Foreground and background colours must differ.");

  const { default: QRCode } = await import("qrcode");
  let code: ReturnType<typeof QRCode.create>;
  try {
    code = QRCode.create(payload, { errorCorrectionLevel: level });
  } catch (error) {
    throw new Error(
      `This content does not fit a QR code at error correction ${level}: ${error instanceof Error ? error.message : String(error)}`,
    );
  }
  const modules = code.modules.size;
  const version = code.version;
  const total = modules + margin * 2;
  const scale = Math.max(1, Math.floor(size / total));
  const pixelSize = total * scale;
  const dark = parseColor(foreground, { r: 17, g: 17, b: 17 });
  const light = parseColor(background, { r: 255, g: 255, b: 255 });

  const logo =
    options.logoDataUri && LOGO_PATTERN.test(options.logoDataUri.trim())
      ? options.logoDataUri.trim()
      : undefined;
  if (options.logoDataUri && !logo)
    throw new Error("A logo must be a base64 PNG or JPEG data URI.");
  if (logo && options.logoDataUri && options.logoDataUri.length > 400_000)
    throw new Error("The logo data URI is limited to 400,000 characters.");

  const paths: string[] = [];
  for (let row = 0; row < modules; row++) {
    let start = -1;
    for (let col = 0; col <= modules; col++) {
      const on = col < modules && code.modules.get(row, col);
      if (on && start < 0) start = col;
      if (!on && start >= 0) {
        paths.push(
          `M${start + margin} ${row + margin}h${col - start}v1h-${col - start}z`,
        );
        start = -1;
      }
    }
  }
  const logoSize = Math.round(pixelSize * 0.2);
  const logoOffset = Math.round((pixelSize - logoSize) / 2);
  const logoMarkup = logo
    ? `<rect x="${logoOffset - 4}" y="${logoOffset - 4}" width="${logoSize + 8}" height="${logoSize + 8}" rx="6" fill="${background}"/><image href="${escapeXml(logo)}" x="${logoOffset}" y="${logoOffset}" width="${logoSize}" height="${logoSize}" preserveAspectRatio="xMidYMid meet"/>`
    : "";
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${pixelSize}" height="${pixelSize}" viewBox="0 0 ${total} ${total}" role="img" aria-label="QR code">`,
    `<rect width="${total}" height="${total}" fill="${background}"/>`,
    `<path d="${paths.join("")}" fill="${foreground}"/>`,
    logoMarkup,
    "</svg>",
  ].join("");

  // Rasterise the module matrix for a real PNG export. Stored-deflate PNGs are
  // large, so the binary artifact is capped at 512 px; the SVG keeps full size.
  const pngScale = Math.max(1, Math.min(scale, Math.floor(512 / total)));
  const pngSize = total * pngScale;
  const rgba = new Uint8Array(pngSize * pngSize * 4);
  for (let y = 0; y < pngSize; y++) {
    for (let x = 0; x < pngSize; x++) {
      const row = Math.floor(y / pngScale) - margin;
      const col = Math.floor(x / pngScale) - margin;
      const on =
        row >= 0 && col >= 0 && row < modules && col < modules
          ? code.modules.get(row, col)
          : false;
      const rgb: Rgb = on ? dark : light;
      const offset = (y * pngSize + x) * 4;
      rgba[offset] = rgb.r;
      rgba[offset + 1] = rgb.g;
      rgba[offset + 2] = rgb.b;
      rgba[offset + 3] = 255;
    }
  }
  const png = encodePng(pngSize, pngSize, rgba);
  return {
    payload,
    svg,
    pngBase64: bytesToBase64(png),
    modules,
    version,
    errorCorrection: level,
    svgName: "qr-code.svg",
    pngName: "qr-code.png",
  };
}

/* ------------------------------------------------------------------ */
/* Barcodes                                                            */
/* ------------------------------------------------------------------ */

/** Code 128 symbol patterns (values 0–106), each six elements wide. */
const CODE128 = [
  "212222",
  "222122",
  "222221",
  "121223",
  "121322",
  "131222",
  "122213",
  "122312",
  "132212",
  "221213",
  "221312",
  "231212",
  "112232",
  "122132",
  "122231",
  "113222",
  "123122",
  "123221",
  "223211",
  "221132",
  "221231",
  "213212",
  "223112",
  "312131",
  "311222",
  "321122",
  "321221",
  "312212",
  "322112",
  "322211",
  "212123",
  "212321",
  "232121",
  "111323",
  "131123",
  "131321",
  "112313",
  "132113",
  "132311",
  "211313",
  "231113",
  "231311",
  "112133",
  "112331",
  "132131",
  "113123",
  "113321",
  "133121",
  "313121",
  "211331",
  "231131",
  "213113",
  "213311",
  "213131",
  "311123",
  "311321",
  "331121",
  "312113",
  "312311",
  "332111",
  "314111",
  "221411",
  "431111",
  "111224",
  "111422",
  "121124",
  "121421",
  "141122",
  "141221",
  "112214",
  "112412",
  "122114",
  "122411",
  "142112",
  "142211",
  "241211",
  "221114",
  "413111",
  "241112",
  "134111",
  "111242",
  "121142",
  "121241",
  "114212",
  "124112",
  "124211",
  "411212",
  "421112",
  "421211",
  "212141",
  "214121",
  "412121",
  "111143",
  "111341",
  "131141",
  "114113",
  "114311",
  "411113",
  "411311",
  "113141",
  "114131",
  "311141",
  "411131",
  "211412",
  "211214",
  "211232",
  "2331112",
];

const EAN_L = [
  "0001101",
  "0011001",
  "0010011",
  "0111101",
  "0100011",
  "0110001",
  "0101111",
  "0111011",
  "0110111",
  "0001011",
];
const EAN_G = [
  "0100111",
  "0110011",
  "0011011",
  "0100001",
  "0011101",
  "0111001",
  "0000101",
  "0010001",
  "0001001",
  "0010111",
];
const EAN_R = [
  "1110010",
  "1100110",
  "1101100",
  "1000010",
  "1011100",
  "1001110",
  "1010000",
  "1000100",
  "1001000",
  "1110100",
];
const EAN_PARITY = [
  "LLLLLL",
  "LLGLGG",
  "LLGGLG",
  "LLGGGL",
  "LGLLGG",
  "LGGLLG",
  "LGGGLL",
  "LGLGLG",
  "LGLGGL",
  "LGGLGL",
];

const CODE39: Record<string, string> = {
  "0": "101001101101",
  "1": "110100101011",
  "2": "101100101011",
  "3": "110110010101",
  "4": "101001101011",
  "5": "110100110101",
  "6": "101100110101",
  "7": "101001011011",
  "8": "110100101101",
  "9": "101100101101",
  A: "110101001011",
  B: "101101001011",
  C: "110110100101",
  D: "101011001011",
  E: "110101100101",
  F: "101101100101",
  G: "101010011011",
  H: "110101001101",
  I: "101101001101",
  J: "101011001101",
  K: "110101010011",
  L: "101101010011",
  M: "110110101001",
  N: "101011010011",
  O: "110101101001",
  P: "101101101001",
  Q: "101010110011",
  R: "110101011001",
  S: "101101011001",
  T: "101011011001",
  U: "110010101011",
  V: "100110101011",
  W: "110011010101",
  X: "100101101011",
  Y: "110010110101",
  Z: "100110110101",
  "-": "100101011011",
  ".": "110010101101",
  " ": "100110101101",
  $: "100100100101",
  "/": "100100101001",
  "+": "100101001001",
  "%": "101001001001",
  "*": "100101101101",
};

export function ean13CheckDigit(first12: string): number {
  if (!/^\d{12}$/.test(first12))
    throw new Error("EAN-13 needs 12 digits before the check digit.");
  let sum = 0;
  for (let index = 0; index < 12; index++)
    sum += Number(first12[index]) * (index % 2 === 0 ? 1 : 3);
  return (10 - (sum % 10)) % 10;
}

export function upcaCheckDigit(first11: string): number {
  if (!/^\d{11}$/.test(first11))
    throw new Error("UPC-A needs 11 digits before the check digit.");
  let sum = 0;
  for (let index = 0; index < 11; index++)
    sum += Number(first11[index]) * (index % 2 === 0 ? 3 : 1);
  return (10 - (sum % 10)) % 10;
}

export function code128Modules(value: string): {
  bits: string;
  checksum: number;
} {
  if (!value) throw new Error("Code 128 content is required.");
  if (!/^[\x20-\x7e]+$/.test(value))
    throw new Error("Code 128B supports printable ASCII characters only.");
  const values = [...value].map((character) => character.charCodeAt(0) - 32);
  const checksum =
    (104 + values.reduce((sum, item, index) => sum + item * (index + 1), 0)) %
    103;
  const sequence = [104, ...values, checksum, 106];
  const bits = sequence
    .map((symbol) => {
      const pattern = CODE128[symbol];
      if (!pattern) throw new Error(`Invalid Code 128 symbol ${symbol}.`);
      let bar = true;
      let out = "";
      for (const width of pattern) {
        out += (bar ? "1" : "0").repeat(Number(width));
        bar = !bar;
      }
      return out;
    })
    .join("");
  return { bits, checksum };
}

export function ean13Modules(value: string): { bits: string; digits: string } {
  const raw = value.replace(/\D/g, "");
  let digits: string;
  if (raw.length === 12) digits = raw + ean13CheckDigit(raw);
  else if (raw.length === 13) {
    if (ean13CheckDigit(raw.slice(0, 12)) !== Number(raw[12]))
      throw new Error("The EAN-13 check digit is invalid.");
    digits = raw;
  } else
    throw new Error(
      "EAN-13 needs 12 digits (check digit computed) or 13 digits.",
    );
  const parity = EAN_PARITY[Number(digits[0])] as string;
  let bits = "101";
  for (let index = 1; index <= 6; index++) {
    const digit = Number(digits[index]);
    bits += parity[index - 1] === "L" ? EAN_L[digit] : EAN_G[digit];
  }
  bits += "01010";
  for (let index = 7; index <= 12; index++)
    bits += EAN_R[Number(digits[index])];
  return { bits: bits + "101", digits };
}

export function upcaModules(value: string): { bits: string; digits: string } {
  const raw = value.replace(/\D/g, "");
  let digits: string;
  if (raw.length === 11) digits = raw + upcaCheckDigit(raw);
  else if (raw.length === 12) {
    if (upcaCheckDigit(raw.slice(0, 11)) !== Number(raw[11]))
      throw new Error("The UPC-A check digit is invalid.");
    digits = raw;
  } else
    throw new Error(
      "UPC-A needs 11 digits (check digit computed) or 12 digits.",
    );
  // UPC-A is exactly EAN-13 with a leading zero: same 95 modules.
  const { bits } = ean13Modules(`0${digits}`);
  return { bits, digits };
}

export function code39Modules(value: string): {
  bits: string;
  text: string;
  checksum: string;
} {
  const text = value.toUpperCase();
  if (!text) throw new Error("Code 39 content is required.");
  for (const character of text)
    if (!CODE39[character])
      throw new Error(
        `Code 39 does not support "${character}". Use A–Z, 0–9, space, - . $ / + %.`,
      );
  const body = `*${text}*`;
  const bits = [...body]
    .map((character, index) => {
      const pattern = CODE39[character] as string;
      return index === body.length - 1 ? pattern : `${pattern}0`;
    })
    .join("");
  // Modulo-43 check character (optional display value).
  const alphabet = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%";
  const checksum = alphabet[
    [...text].reduce((sum, character) => sum + alphabet.indexOf(character), 0) %
      43
  ] as string;
  return { bits, text, checksum };
}

export type BarcodeRender = {
  svg: string;
  pngBase64: string;
  moduleCount: number;
};

/** Render a module bit string as a barcode SVG and PNG. */
export function renderBarcode(
  bits: string,
  options: {
    height?: number;
    moduleWidth?: number;
    quietZone?: number;
    foreground?: string;
    background?: string;
    label?: string;
    showText?: boolean;
  } = {},
): BarcodeRender {
  const height = Math.round(options.height ?? 80);
  if (height < 24 || height > 400)
    throw new Error("Barcode height must be 24–400 px.");
  const moduleWidth = Math.round(options.moduleWidth ?? 2);
  if (moduleWidth < 1 || moduleWidth > 8)
    throw new Error("Module width must be 1–8.");
  const quiet = Math.round(options.quietZone ?? 10);
  if (quiet < 0 || quiet > 40)
    throw new Error("Quiet zone must be 0–40 modules.");
  const foreground = assertColor(options.foreground ?? "#111111", "Foreground");
  const background = assertColor(options.background ?? "#ffffff", "Background");
  const label = options.label ?? "";
  const showText = options.showText ?? true;
  const textHeight = showText && label ? 18 : 0;
  const totalModules = bits.length + quiet * 2;
  const width = totalModules * moduleWidth;
  const totalHeight = height + textHeight;
  const bars: string[] = [];
  for (let index = 0; index < bits.length; index++) {
    if (bits[index] !== "1") continue;
    let run = 1;
    while (bits[index + run] === "1") run++;
    bars.push(
      `M${(quiet + index) * moduleWidth} 0h${run * moduleWidth}v${height}h-${run * moduleWidth}z`,
    );
    index += run - 1;
  }
  const svg = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${totalHeight}" viewBox="0 0 ${width} ${totalHeight}" role="img" aria-label="Barcode ${escapeXml(label)}">`,
    `<rect width="${width}" height="${totalHeight}" fill="${background}"/>`,
    `<path d="${bars.join("")}" fill="${foreground}"/>`,
    showText && label
      ? `<text x="${width / 2}" y="${height + 14}" text-anchor="middle" font-family="monospace" font-size="14" fill="${foreground}">${escapeXml(label)}</text>`
      : "",
    "</svg>",
  ].join("");

  const dark = parseColor(foreground, { r: 17, g: 17, b: 17 });
  const light = parseColor(background, { r: 255, g: 255, b: 255 });
  // Keep the PNG artifact within sane dimensions for long symbols.
  const rasterModule = Math.max(
    1,
    Math.min(moduleWidth, Math.floor(2048 / totalModules)),
  );
  const rasterWidth = totalModules * rasterModule;
  const rgba = new Uint8Array(rasterWidth * totalHeight * 4);
  for (let y = 0; y < totalHeight; y++) {
    for (let x = 0; x < rasterWidth; x++) {
      const module = Math.floor(x / rasterModule) - quiet;
      const on =
        y < height &&
        module >= 0 &&
        module < bits.length &&
        bits[module] === "1";
      const rgb = on ? dark : light;
      const offset = (y * rasterWidth + x) * 4;
      rgba[offset] = rgb.r;
      rgba[offset + 1] = rgb.g;
      rgba[offset + 2] = rgb.b;
      rgba[offset + 3] = 255;
    }
  }
  const png = encodePng(rasterWidth, totalHeight, rgba);
  return { svg, pngBase64: bytesToBase64(png), moduleCount: bits.length };
}
