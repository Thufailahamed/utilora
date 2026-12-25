import { PdfEngineError } from "./core.ts";

export type RgbColor = { r: number; g: number; b: number };

export function parseHexColor(
  value: string | undefined,
  fallback: RgbColor = { r: 0, g: 0, b: 0 },
): RgbColor {
  if (!value) return fallback;
  const input = value.trim().toLowerCase();
  if (input === "black") return { r: 0, g: 0, b: 0 };
  if (input === "white") return { r: 1, g: 1, b: 1 };
  if (input === "red") return { r: 0.86, g: 0.15, b: 0.15 };
  if (input === "gray" || input === "grey") return { r: 0.5, g: 0.5, b: 0.5 };
  const match = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/.exec(input);
  if (!match)
    throw new PdfEngineError(
      "INVALID_INPUT",
      `“${value}” is not a valid hex color. Use a value such as #1f2937.`,
    );
  const hex = match[1]!;
  const full =
    hex.length === 3
      ? hex
          .split("")
          .map((c) => c + c)
          .join("")
      : hex;
  return {
    r: parseInt(full.slice(0, 2), 16) / 255,
    g: parseInt(full.slice(2, 4), 16) / 255,
    b: parseInt(full.slice(4, 6), 16) / 255,
  };
}

/** Standard PDF fonts use WinAnsi; replace unsupported code points with "?". */
export function winAnsiSafe(text: string) {
  return Array.from(text, (char) => {
    const code = char.codePointAt(0) ?? 63;
    if (char === "\n" || char === "\r" || char === "\t") return " ";
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff))
      return char;
    // Common Windows-1252 punctuation that pdf-lib's WinAnsi encoding accepts.
    if ("€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ".includes(char)) return char;
    return "?";
  }).join("");
}

export function decodeBase64(value: string): Uint8Array {
  const clean = value.includes(",")
    ? value.slice(value.indexOf(",") + 1)
    : value;
  try {
    if (typeof atob === "function") {
      const binary = atob(clean);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
      return bytes;
    }
    // Node fallback without importing node:buffer at module scope.
    const nodeBuffer = (
      globalThis as unknown as {
        Buffer?: { from: (input: string, encoding: string) => Uint8Array };
      }
    ).Buffer;
    if (nodeBuffer) return new Uint8Array(nodeBuffer.from(clean, "base64"));
  } catch {
    // Fall through to the clear error below.
  }
  throw new PdfEngineError(
    "INVALID_INPUT",
    "Embedded image data is not valid Base64.",
  );
}

export function encodeBase64(bytes: Uint8Array): string {
  if (typeof btoa === "function") {
    let binary = "";
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk)
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    return btoa(binary);
  }
  const nodeBuffer = (
    globalThis as unknown as {
      Buffer?: {
        from: (input: Uint8Array) => { toString: (encoding: string) => string };
      };
    }
  ).Buffer;
  if (nodeBuffer) return nodeBuffer.from(bytes).toString("base64");
  throw new PdfEngineError("INTERNAL_ERROR", "Base64 encoding is unavailable.");
}

export function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function escapeXmlAttribute(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}
