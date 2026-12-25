"use client";

/** Fonts every PDF reader has, with the look-alikes browsers measure alike. */
export const PDF_FONTS: Record<
  string,
  { label: string; family: string; weight: number; style: "normal" | "italic" }
> = {
  helvetica: font("Helvetica", "Arial, Helvetica, sans-serif"),
  "helvetica-bold": font("Helvetica bold", "Arial, Helvetica, sans-serif", 700),
  "helvetica-italic": font(
    "Helvetica italic",
    "Arial, Helvetica, sans-serif",
    400,
    "italic",
  ),
  times: font("Times", "'Times New Roman', Times, serif"),
  "times-bold": font("Times bold", "'Times New Roman', Times, serif", 700),
  "times-italic": font(
    "Times italic",
    "'Times New Roman', Times, serif",
    400,
    "italic",
  ),
  courier: font("Courier", "'Courier New', Courier, monospace"),
  "courier-bold": font(
    "Courier bold",
    "'Courier New', Courier, monospace",
    700,
  ),
};

function font(
  label: string,
  family: string,
  weight = 400,
  style: "normal" | "italic" = "normal",
) {
  return { label, family, weight, style };
}

export function pdfFont(id: unknown) {
  return PDF_FONTS[String(id)] ?? PDF_FONTS.helvetica!;
}

let context: CanvasRenderingContext2D | null = null;

/** Width of one line in PDF points. */
export function measureText(text: string, fontId: unknown, size: number) {
  context ??= document.createElement("canvas").getContext("2d");
  if (!context) return text.length * size * 0.5;
  const { family, weight, style } = pdfFont(fontId);
  // Measure large, then scale down: small canvas text rounds to whole pixels.
  context.font = `${style} ${weight} 100px ${family}`;
  return (context.measureText(text).width * size) / 100;
}

/** Same wrapping rule as the PDF engine, so the preview breaks where it will. */
export function wrapText(
  text: string,
  fontId: unknown,
  size: number,
  maxWidth: number,
) {
  const lines: string[] = [];
  const fits = (value: string) => measureText(value, fontId, size) <= maxWidth;
  for (const line of text.split("\n")) {
    if (fits(line)) {
      lines.push(line);
      continue;
    }
    let current = "";
    for (const word of line.split(" ")) {
      const next = current ? `${current} ${word}` : word;
      if (fits(next)) {
        current = next;
        continue;
      }
      if (current) lines.push(current);
      current = "";
      for (const char of word) {
        if (current && !fits(current + char)) {
          lines.push(current);
          current = "";
        }
        current += char;
      }
    }
    lines.push(current);
  }
  return lines;
}

const EXTRA = "€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ\n\r\t";

/** True when the built-in PDF fonts can write every character. */
export function fitsPdfFonts(text: string) {
  return Array.from(text).every((char) => {
    const code = char.codePointAt(0)!;
    return (
      (code >= 0x20 && code <= 0x7e) ||
      (code >= 0xa0 && code <= 0xff) ||
      EXTRA.includes(char)
    );
  });
}

/** Text drawn by the browser, for scripts the built-in PDF fonts lack. */
export function textAsImage(
  text: string,
  options: { css: string; size: number; color: string; lineHeight?: number },
) {
  const scale = 4;
  const lines = text.split("\n");
  const canvas = document.createElement("canvas");
  const draw = canvas.getContext("2d")!;
  const css = options.css.replace("{size}", `${options.size * scale}px`);
  draw.font = css;
  const lineHeight = options.size * (options.lineHeight ?? 1.25) * scale;
  const width = Math.max(...lines.map((line) => draw.measureText(line).width));
  // Tall and slanted scripts paint outside their measured box.
  const pad = options.size * scale * 0.18;
  canvas.width = Math.min(4000, Math.ceil(width + pad * 2));
  canvas.height = Math.min(4000, Math.ceil(lineHeight * lines.length));
  draw.font = css;
  draw.fillStyle = options.color;
  draw.textBaseline = "middle";
  lines.forEach((line, index) =>
    draw.fillText(line, pad, lineHeight * (index + 0.5)),
  );
  return {
    dataUrl: canvas.toDataURL("image/png"),
    width: canvas.width / scale,
    height: canvas.height / scale,
  };
}
